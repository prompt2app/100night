// Chrome 应用商店用的包：extension/ 原样打包，只是去掉 alarms 权限。
// alarms 只用于每天检查新版本；商店版由商店自动更新，不检查（update.js 的 storeInstall），不需要这个权限。
// 用法：npm run zip:store  →  dist/100night-<版本>-store.zip
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '100night-store-'));
fs.cpSync(path.join(root, 'extension'), tmp, { recursive: true, filter: (p) => !path.basename(p).startsWith('.') });
const mf = path.join(tmp, 'manifest.json');
const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
m.permissions = m.permissions.filter((p) => p !== 'alarms');
fs.writeFileSync(mf, JSON.stringify(m, null, 2) + '\n');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', `100night-${m.version}-store.zip`);
fs.rmSync(out, { force: true });
execFileSync('zip', ['-qrX', out, '.'], { cwd: tmp });
fs.rmSync(tmp, { recursive: true, force: true });
console.log(out, 'permissions:', m.permissions.join(', '));
