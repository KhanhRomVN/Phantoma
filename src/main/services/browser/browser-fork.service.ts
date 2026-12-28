/**
 * ------------------------------------------------------------------
 * Browser Fork Service
 * ------------------------------------------------------------------
 * Quản lý chromium fork: tìm bản đã cài (<dataDir>/binaries/<id>/ và thư mục
 * hệ thống), đọc version, kiểm tra bản mới, tải & cài (tar.xz).
 * Job cài đặt chạy nền; client poll `status()` để lấy tiến độ.
 * ------------------------------------------------------------------
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import {
  ERROR_TTL_MS,
  EXE_NAME,
  FORK_DEFS,
  LATEST_TTL_MS,
  VERSION_RE,
} from '../../constants/browser.constant';
import { AppError } from '../../errors/app.error';
import type {
  BrowserFork,
  ForkDef,
  ForkUpdateInfo,
  ForkVersion,
  InstallJob,
  InstalledBuild,
  LatestVersionEntry,
} from '../../types/browser.type';
import { errorMessage } from '../../utils/error.util';
import { createLogger } from '../../utils/logger.util';
import { downloadFile, fetchText } from '../../utils/network.util';
import { execFileAsync } from '../../utils/process.util';
import { compareVersions } from '../../utils/version.util';

const logger = createLogger('BrowserFork');

export class BrowserForkService {
  private readonly jobs = new Map<string, InstallJob>();
  private readonly latestCache = new Map<string, LatestVersionEntry>();

  constructor(private readonly dataDir: string) {}

  /** Thư mục chứa các bản build tải về của 1 fork. */
  binariesDir(id: string): string {
    return path.join(this.dataDir, 'binaries', id);
  }

  getDef(id: string): ForkDef | undefined {
    return FORK_DEFS.find((f) => f.id === id);
  }

  /** Tất cả build tìm thấy, mới nhất đứng đầu. */
  listBuilds(def: ForkDef): InstalledBuild[] {
    return [this.binariesDir(def.id), ...def.systemDirs]
      .flatMap((root) => this.scanRoot(root, def.dirPrefix))
      .sort((a, b) => compareVersions(b.version ?? '0', a.version ?? '0'));
  }

  findPath(id: string): string | null {
    const def = this.getDef(id);
    return def ? this.locate(def) : null;
  }

  list(): Promise<BrowserFork[]> {
    return Promise.all(
      FORK_DEFS.map(async (def): Promise<BrowserFork> => {
        const exe = this.locate(def);
        const { dirPrefix: _p, systemDirs: _s, source: _src, ...meta } = def;
        return {
          ...meta,
          path: exe,
          installed: exe !== null,
          version: exe ? await this.readVersion(exe) : null,
        };
      }),
    );
  }

  readVersion(exe: string): Promise<string | null> {
    return new Promise((resolve) => {
      execFile(exe, ['--version'], { timeout: 4000, windowsHide: true }, (err, stdout) => {
        if (err) return resolve(null);
        resolve(/(\d+\.\d+\.\d+\.\d+)/.exec(stdout)?.[1] ?? null);
      });
    });
  }

  status(force = false): Promise<ForkUpdateInfo[]> {
    return Promise.all(FORK_DEFS.map((d) => this.buildInfo(d, force)));
  }

  async install(id: string, version?: string): Promise<ForkUpdateInfo> {
    const def = this.getDef(id);
    if (!def) throw new AppError('fork not found', 404);
    if (!this.isSupported(def)) throw new AppError('this platform is not supported', 400);
    if (version !== undefined && !VERSION_RE.test(version)) {
      throw new AppError('invalid version', 400);
    }
    const running = this.jobs.get(id);
    if (running && running.phase !== 'error') return this.buildInfo(def);

    const job: InstallJob = { version: version ?? '', phase: 'checking', progress: 0, error: null };
    this.jobs.set(id, job);
    try {
      if (!version) {
        const latest = await this.getLatest(def, true);
        if (!latest.version) throw new Error(latest.error ?? 'Cannot determine the latest version');
        job.version = latest.version;
      }
      job.phase = 'downloading';
      void this.runInstall(def, job);
    } catch (err) {
      job.phase = 'error';
      job.error = errorMessage(err);
    }
    return this.buildInfo(def);
  }

  /** Chưa có build nào của fork (cả binaries dir lẫn system dirs) → cài bản mới nhất, không hỏi. */
  async autoInstallIfMissing(): Promise<void> {
    for (const def of FORK_DEFS) {
      if (!this.isSupported(def) || this.listBuilds(def).length > 0) continue;
      await this.install(def.id);
    }
  }

  // ─── Internals ────────────────────────────────────────────────────────

  private locate(def: ForkDef): string | null {
    return this.listBuilds(def)[0]?.path ?? null;
  }

  private dirVersion(name: string, prefix: string): string | null {
    return /^(\d+\.\d+\.\d+\.\d+(?:-\d+)?)/.exec(name.slice(prefix.length + 1))?.[1] ?? null;
  }

  private scanRoot(root: string, prefix: string): InstalledBuild[] {
    if (!fs.existsSync(root)) return [];
    const builds: InstalledBuild[] = [];
    const direct = path.join(root, EXE_NAME);
    if (fs.existsSync(direct)) builds.push({ version: null, path: direct });
    try {
      for (const name of fs.readdirSync(root)) {
        if (!name.startsWith(`${prefix}-`)) continue;
        const exe = path.join(root, name, EXE_NAME);
        if (fs.existsSync(exe)) builds.push({ version: this.dirVersion(name, prefix), path: exe });
      }
    } catch {
      // thư mục không đọc được → bỏ qua
    }
    return builds;
  }

  // ASSUMED: nguồn tải hiện chỉ là bản portable Linux x64
  private isSupported(def: ForkDef): boolean {
    return process.platform === 'linux' && process.arch === 'x64' && !!def.source;
  }

  private parseVersions(html: string): string[] {
    const found = new Set<string>();
    for (const m of html.matchAll(/href="[^"]*?(\d+\.\d+\.\d+\.\d+-\d+)\/?"/g)) found.add(m[1]);
    return [...found].sort((a, b) => compareVersions(b, a));
  }

  private async getLatest({ id, source }: ForkDef, force: boolean): Promise<LatestVersionEntry> {
    const hit = this.latestCache.get(id);
    if (hit && !force && Date.now() - hit.at < (hit.version ? LATEST_TTL_MS : ERROR_TTL_MS)) {
      return hit;
    }
    let entry: LatestVersionEntry;
    try {
      const versions = this.parseVersions(await fetchText(source!.listUrl));
      entry = versions.length
        ? { at: Date.now(), version: versions[0], error: null }
        : { at: Date.now(), version: null, error: 'No version found on the release page' };
    } catch (err) {
      entry = { at: Date.now(), version: null, error: errorMessage(err) };
    }
    this.latestCache.set(id, entry);
    return entry;
  }

  private async buildInfo(def: ForkDef, force = false): Promise<ForkUpdateInfo> {
    const supported = this.isSupported(def);
    const versions = await Promise.all(
      this.listBuilds(def).map(async (b, i): Promise<ForkVersion> => ({
        version: b.version ?? (await this.readVersion(b.path)),
        path: b.path,
        current: i === 0,
      })),
    );
    const current = versions[0]?.version ?? null;
    const latest = supported ? await this.getLatest(def, force) : null;
    return {
      id: def.id,
      name: def.name,
      supported,
      versions,
      current,
      latest: latest?.version ?? null,
      hasUpdate: !!(latest?.version && (!current || compareVersions(latest.version, current) > 0)),
      checkError: latest?.error ?? null,
      job: this.jobs.get(def.id) ?? null,
    };
  }

  private async runInstall(def: ForkDef, job: InstallJob): Promise<void> {
    const root = this.binariesDir(def.id);
    const finalDir = path.join(root, `${def.dirPrefix}-${job.version}`);
    const stagingDir = path.join(root, `.partial-${job.version}`);
    const tmpFile = path.join(os.tmpdir(), `${def.dirPrefix}-${job.version}.tar.xz`);
    let ok = false;
    try {
      if (!fs.existsSync(path.join(finalDir, EXE_NAME))) {
        await downloadFile(def.source!.downloadUrl(job.version), tmpFile, (r) => {
          job.progress = r;
        });
        job.phase = 'extracting';
        fs.rmSync(stagingDir, { recursive: true, force: true });
        fs.mkdirSync(stagingDir, { recursive: true });
        await execFileAsync('tar', ['-xJf', tmpFile, '-C', stagingDir, '--strip-components=1']);
        if (!fs.existsSync(path.join(stagingDir, EXE_NAME))) {
          throw new Error('Archive has no chrome executable');
        }
        fs.rmSync(finalDir, { recursive: true, force: true });
        fs.renameSync(stagingDir, finalDir);
      }
      ok = true;
    } catch (err) {
      job.phase = 'error';
      job.error = errorMessage(err);
      logger.warn(`Install ${def.id} ${job.version} failed: ${job.error}`);
    } finally {
      fs.rmSync(tmpFile, { force: true });
      fs.rmSync(stagingDir, { recursive: true, force: true });
      if (ok) this.jobs.delete(def.id);
    }
  }
}
