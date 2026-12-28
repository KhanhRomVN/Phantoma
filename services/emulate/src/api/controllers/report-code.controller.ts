import fs from 'fs';
import path from 'path';
import { asyncHandler } from '../middleware/async-handler.middleware';
import { AppError } from '../../errors/app.error';
import { getTargetDir } from '../../config/paths.config';
import { json } from '../../utils/http-response.util';

const FILE_NAME = /^[^/\\]+\.(html|css|js|json)$/i;
const SAFE_ID = /^(?!.*\.\.)[^/\\]+$/;

function codeDir(targetId: string, reportId: string): string {
  if (!SAFE_ID.test(targetId) || !SAFE_ID.test(reportId)) throw new AppError('invalid id', 400);
  return path.join(getTargetDir(targetId), 'reports', `report:${reportId}`, 'code');
}

function filePath(targetId: string, reportId: string, name: string): string {
  if (!FILE_NAME.test(name) || name.includes('..')) throw new AppError('invalid file name', 400);
  return path.join(codeDir(targetId, reportId), name);
}

export const reportCodeController = {
  list: asyncHandler((req, res) => {
    const dir = codeDir(req.params.targetId, req.params.reportId);
    const entries = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [];
    const files = entries
      .filter((e) => e.isFile() && FILE_NAME.test(e.name))
      .map((e) => ({ name: e.name, type: 'file', size: fs.statSync(path.join(dir, e.name)).size }));
    json(res, 200, files);
  }),

  read: asyncHandler((req, res) => {
    const file = filePath(req.params.targetId, req.params.reportId, req.params.name);
    if (!fs.existsSync(file)) throw new AppError('file not found', 404);
    json(res, 200, { content: fs.readFileSync(file, 'utf8') });
  }),

  write: asyncHandler((req, res) => {
    const file = filePath(req.params.targetId, req.params.reportId, req.params.name);
    if (typeof req.body?.content !== 'string') throw new AppError('content is required', 400);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, req.body.content, 'utf8');
    json(res, 200, { saved: true });
  }),

  remove: asyncHandler((req, res) => {
    const file = filePath(req.params.targetId, req.params.reportId, req.params.name);
    if (!fs.existsSync(file)) throw new AppError('file not found', 404);
    fs.unlinkSync(file);
    json(res, 200, { deleted: true });
  }),

  dir: asyncHandler((req, res) => {
    const dir = codeDir(req.params.targetId, req.params.reportId);
    fs.mkdirSync(dir, { recursive: true });
    json(res, 200, { path: dir });
  }),
};