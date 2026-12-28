#!/usr/bin/env node
// Build các server con rồi đóng gói bằng Tauri cho hệ điều hành đang chạy.
const { spawnSync } = require('node:child_process');

function run(cmd, args) {
  const { status } = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (status !== 0) process.exit(status ?? 1);
}

for (const dir of ['gateway', 'emulate', 'profile', 'code', 'kitsu', 'recon', 'proxy']) run('npm', ['run', 'build', '--prefix', `services/${dir}`]);
run('npx', ['tauri', 'build', '--config', 'src-tauri/tauri.bundle.conf.json', ...process.argv.slice(2)]);
