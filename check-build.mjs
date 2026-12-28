import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { crc32, inflateRawSync } from 'node:zlib';

// Verify the local headers emitted by release.mjs, including every compressed payload.
function unpack(name) {
  const zip = readFileSync('dist/Silhouette-Wars-' + name + '.zip');
  const files = new Map();
  let i = 0;
  while (zip.readUInt32LE(i) === 0x04034b50) {
    const n = i + 30;
    const end = n + zip.readUInt16LE(i + 26);
    const path = zip.toString('utf8', n, end);
    assert(!files.has(path) && !path.includes('..') && !path.startsWith('/'), path);
    const start = end + zip.readUInt16LE(i + 28);
    const next = start + zip.readUInt32LE(i + 18);
    const data = inflateRawSync(zip.subarray(start, next));
    assert.equal(crc32(data), zip.readUInt32LE(i + 14), path);
    files.set(path, data);
    i = next;
  }
  assert.equal(zip.readUInt32LE(i), 0x02014b50);
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length - 12), files.size);
  return files;
}
for (const path of readdirSync('.').filter(p => /\.m?js$/.test(p))) {
  const result = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
  assert.equal(result.status, 0, path + ' ' + result.stderr);
}
const web = unpack('itch');
const src = unpack('source');
for (const path of ['index.html','trio.html','app.js','atlas.js','chronicle.js','campaign.js','assets/cast-5.jpg','trio-ui.js','assets/spirits.png','assets/battle.mp3']) assert(web.has(path),path);
for (const path of ['server.js','check-build.mjs','render.yaml','README.md','CONTRIBUTING.md']) {
  assert(!web.has(path),path);
  assert(src.has(path),path);
}
for (const [path, data] of web) {
  assert(!/^(?:\.git|\.env|press\/)|\.mjs$/.test(path),path);
  if (!/\.(?:html|css|js)$/.test(path)) continue;
  const refs = data.toString().matchAll(/(?:from\s+|src=|href=|url\()["']?(?:\.\/)?([\w./-]+\.(?:js|css|html|woff2|png|txt))["')]/g);
  for(const [,file] of refs) assert(web.has(file), path+' → '+file);
}
const offline = readFileSync('dist/Silhouette-Wars.html','utf8');
for(const key of ['importmap','data:image/png;base64,','data:audio/mpeg;base64,','sw/app.js','sw/trio-ui.js'])assert(offline.includes(key),key);
for (let n=1;n<=5;n++) {
  const path='assets/cast-'+n+'.jpg';
  assert.deepEqual(web.get(path),src.get(path));
  assert(offline.includes('data:image/jpeg;base64,'+web.get(path).toString('base64')));
}
for (const name of ['battle', 'menu', 'win', 'loss']) {
  const path = 'assets/' + name + '.mp3';
  const track = readFileSync(path);
  assert.deepEqual(web.get(path), track, path);
  assert.deepEqual(src.get(path), track, path);
  assert(offline.includes('data:audio/mpeg;base64,' + track.toString('base64')), path);
}
console.log('Проверены обе сборки ZIP и автономная версия.');
