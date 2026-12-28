import { readFileSync, writeFileSync } from 'node:fs';
// Embed local assets once and let the browser load ES modules from one import map.
export function offline(files) {
  const text = (f) => readFileSync(f, 'utf8');
  const assets = {},
    js = {},
    pages = {};
  const mime = { jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', mp3: 'audio/mpeg', txt: 'text/plain' };
  for (const f of files) {
    if (f.startsWith('assets/'))
      assets[f.slice(7)] = 'data:' + mime[f.split('.').at(-1)] + ';base64,' + readFileSync(f).toString('base64');
    if (f.endsWith('.js')) js[f] = text(f).replace(/from\s+['"]\.\//g, (x) => x.slice(0, -2) + 'sw/');
    if (f.endsWith('.html'))
      pages[f] = text(f)
        .replace(/<link[^>]*rel="preload"[^>]*>/g, '')
        .replace(
          /<link rel="stylesheet" href="(?:\.\/)?([^"]+)"\s*\/?\s*>/g,
          (_, name) => '<style>' + text(name) + '</style>',
        )
        .replace(/<script type="module"[^<]*<\/script>/g, '')
        .replaceAll('./index.html', '?main')
        .replaceAll('./trio.html', '?trio');
  }
  function boot({ assets, js, pages }) {
    const trio = new URLSearchParams(location.search).has('trio');
    globalThis.offlineAssets = assets;
    function urls(src) {
      return src.replace(/(?:\.\/)?assets\/([\w.-]+)/g, (all, k) => assets[k] || all);
    }
    const imports = {};
    for (let [f, source] of Object.entries(js)) {
      source = source.replace(/\.\/assets\/([\w-]+\.txt)/g, (_, k) =>
        URL.createObjectURL(new Blob([atob(assets[k].split(',')[1])], { type: 'text/plain;charset=utf-8' })),
      );
      imports['sw/' + f] = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    }
    const doc = new DOMParser().parseFromString(pages[trio ? 'trio.html' : 'index.html'], 'text/html');
    for (const node of doc.querySelectorAll('style')) node.textContent = urls(node.textContent);
    document.head.replaceChildren(...doc.head.children);
    document.body.replaceChildren(...doc.body.children);
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports });
    document.head.append(map);
    import(trio ? 'sw/trio-ui.js' : 'sw/app.js');
  }
  const data = JSON.stringify({ assets, js, pages }).replaceAll('<', '\\u003c');
  writeFileSync(
    'dist/Silhouette-Wars.html',
    '<!doctype html><meta charset="utf-8"><body><script>(' + boot.toString() + ')(' + data + ')</script>',
  );
}
