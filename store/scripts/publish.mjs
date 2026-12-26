#!/usr/bin/env node
// Phát hành APK vào store và cập nhật public/catalog.json.
// Usage:
//   node scripts/publish.mjs app <file.apk> [--name "Tên"] [--desc "Mô tả"]
//   node scripts/publish.mjs bar <file.apk> [--desc "Mô tả"]
// Metadata (package, versionCode, versionName, label) đọc từ APK bằng aapt2 nếu có.
// Có thể ghi đè bằng --id, --code, --version, --name.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const publicDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const catalogPath = join(publicDir, 'catalog.json');

const [kind, file, ...rest] = process.argv.slice(2);
if (!['app', 'bar'].includes(kind) || !file) {
  console.error('Usage: node scripts/publish.mjs <app|bar> <file.apk> [--name "..."] [--desc "..."]');
  process.exit(1);
}
const opts = {};
for (let i = 0; i < rest.length; i += 2) opts[rest[i].replace(/^--/, '')] = rest[i + 1];

const src = resolve(file);
if (!existsSync(src)) throw new Error(`Không tìm thấy file: ${src}`);

function findAapt2() {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT
    || join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
  const bt = join(sdk, 'build-tools');
  if (!existsSync(bt)) return null;
  const latest = readdirSync(bt).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop();
  if (!latest) return null;
  const exe = join(bt, latest, process.platform === 'win32' ? 'aapt2.exe' : 'aapt2');
  return existsSync(exe) ? exe : null;
}

function readBadging(apk) {
  const aapt = findAapt2();
  if (!aapt) return {};
  const out = execFileSync(aapt, ['dump', 'badging', apk], { encoding: 'utf8' });
  const pkg = out.match(/^package: name='([^']+)' versionCode='([^']*)' versionName='([^']*)'/m);
  const label = out.match(/^application-label:'([^']*)'/m) || out.match(/^application: label='([^']*)'/m);
  if (!pkg) return {};
  return { id: pkg[1], code: Number(pkg[2]), version: pkg[3], name: label ? label[1] : undefined };
}

const info = readBadging(src);
const id = opts.id || info.id;
const code = Number(opts.code ?? info.code);
const versionName = opts.version || info.version;
const name = opts.name || info.name || id;
if (!id || !Number.isInteger(code) || !versionName) {
  throw new Error('Thiếu id/versionCode/versionName. Cài aapt2 (Android build-tools) hoặc truyền --id, --code, --version.');
}

const bytes = readFileSync(src);
const entry = {
  id,
  name,
  versionName,
  versionCode: code,
  size: statSync(src).size,
  sha256: createHash('sha256').update(bytes).digest('hex'),
  url: `${kind === 'bar' ? 'bar' : 'apps'}/${id}-${code}.apk`,
  description: opts.desc || '',
};

const catalog = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, 'utf8')) : { bar: null, apps: [] };
catalog.apps = catalog.apps || [];

// Xóa file cũ nếu entry cùng id đổi đường dẫn (tránh tồn đọng APK).
const previous = kind === 'bar' ? catalog.bar : catalog.apps.find((a) => a.id === id);
if (previous && previous.url !== entry.url) {
  const old = join(publicDir, previous.url);
  if (existsSync(old)) unlinkSync(old);
}

mkdirSync(dirname(join(publicDir, entry.url)), { recursive: true });
copyFileSync(src, join(publicDir, entry.url));

if (kind === 'bar') {
  catalog.bar = entry;
} else {
  catalog.apps = catalog.apps.filter((a) => a.id !== id).concat(entry)
    .sort((a, b) => a.name.localeCompare(b.name));
}
catalog.updated = new Date().toISOString();
writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');

console.log(`Đã phát hành ${kind}: ${name} ${versionName} (${code})`);
console.log(`  url: /${entry.url}\n  sha256: ${entry.sha256}`);
