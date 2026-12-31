#!/usr/bin/env node
// Build các service chưa có dist rồi đóng gói Electron.
const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');

function run(cmd, args) {
  const { status } = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (status !== 0) process.exit(status ?? 1);
}

const services = ['core', 'emulate', 'profile', 'code', 'kitsu', 'recon', 'proxy'];

// Chỉ kiểm tra file entry: sửa source của service thì xóa dist của nó để build lại
for (const name of services) {
  const dir = `services/${name}`;
  const installed = existsSync(`${dir}/node_modules`);
  if (!installed) run('npm', ['install', '--prefix', dir]);
  if (!installed || !existsSync(`${dir}/${require(`../${dir}/package.json`).main}`)) run('npm', ['run', 'build', '--prefix', dir]);
}
run('npx', ['electron-vite', 'build']);
run('npx', ['electron-builder', ...process.argv.slice(2)]);
