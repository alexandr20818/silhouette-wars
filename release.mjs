import { offline } from './blitz-offline.mjs';
import { readFileSync, readdirSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
let host = (process.argv[2] || process.env.GAME_HOST || '').trim();
if (host) {
  const u = new URL(host);
  if (
    !['https:', 'wss:'].includes(u.protocol) ||
    !['/', '/ws'].includes(u.pathname) ||
    u.username ||
    u.password ||
    u.search ||
    u.hash
  )
    throw Error('Use https://YOUR-SERVICE.onrender.com with no additional path');
  host = 'wss://' + u.host + '/ws';
}
const client = [
  'index.html',
  'trio.html',
  'styles.css',
  'trio.css',
  'jam.css',
  'legends.css',
  'legends.js',
  'puzzles.js',
  'engine.js',
  'classifier.js',
  'arts.js',
  'network.js',
  'bot.js',
  'sound.js',
  'board.js',
  'match.js',
  'missions.js',
  'campaign.js',
  'chronicle.js',
  'atlas.js',
  'words.js',
  'app.js',
  'trio.js',
  'trio-ui.js',
  ...readdirSync('assets')
    .filter((n) => /\.(mp3|png|jpg|woff2|txt)$/.test(n))
    .map((n) => 'assets/' + n),
];
// Small, deterministic ZIP archives with portable, relative UTF-8 paths.
function pack(out, list, web = false) {
  const blocks = [],
    directory = [];
  let offset = 0;
  for (const n of list) {
    let raw = readFileSync(n);
    if (web && n === 'network.js') {
      const src = raw
        .toString()
        .replace(/export const SERVER\s*=\s*['"][^'"]*['"]/, 'export const SERVER = ' + JSON.stringify(host));
      if (!src.includes('export const SERVER = ' + JSON.stringify(host))) throw Error('Missing host setting');
      raw = Buffer.from(src);
    }
    const name = Buffer.from(n),
      z = deflateRawSync(raw, { level: 6 });
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x800, 6);
    header.writeUInt16LE(8, 8);
    header.writeUInt16LE((46 << 9) + (12 << 5) + 26, 12);
    header.writeUInt32LE(crc32(raw), 14);
    header.writeUInt32LE(z.length, 18);
    header.writeUInt32LE(raw.length, 22);
    header.writeUInt16LE(name.length, 26);
    blocks.push(header, name, z);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    header.copy(c, 6, 4);
    c.writeUInt32LE(offset, 42);
    directory.push(c, name);
    offset += header.length + name.length + z.length;
  }
  const cd = Buffer.concat(directory),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(list.length, 8);
  end.writeUInt16LE(list.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync('dist/' + out, Buffer.concat([...blocks, cd, end]));
  console.log(out, list.length, 'files');
}
mkdirSync('dist', { recursive: true });
offline(client);
pack('Silhouette-Wars-itch.zip', client, true);
const files = readdirSync('.').filter(
  (n) =>
    statSync(n).isFile() &&
    (/\.(?:html|css|js|mjs|md|cmd|yaml|json)$/.test(n) || n === '.gitignore') &&
    n !== 'ui.js' && !n.startsWith('.env'),
);
const press = readdirSync('press').map((n) => 'press/' + n);
pack('Silhouette-Wars-source.zip', [...files, ...client.filter((n) => n.startsWith('assets/')), ...press]);
console.log(
  host
    ? 'Online server: ' + host
    : 'No hosted server set. Local modes work on itch. Online rooms use the current origin or the server entered in Duel settings.',
);
