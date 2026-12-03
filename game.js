/* CUBIA loader v6 — reconstructs game module with fixed relative imports */
async function boot() {
  const n = 4;
  const parts = [];
  for (let i = 0; i < n; i++) {
    parts.push(await fetch(new URL('./c' + i + '.txt', import.meta.url)).then(r => r.text()));
  }
  const bin = Uint8Array.from(atob(parts.join('')), c => c.charCodeAt(0));
  const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  let code = new TextDecoder().decode(await new Response(stream).arrayBuffer());
  const base = import.meta.url.replace(/game\.js(\?.*)?$/, '');
  code = code
    .replaceAll("from './models.js'", "from '" + base + "models.js'")
    .replaceAll('from \"./models.js\"', "from '" + base + "models.js'")
    .replaceAll("from './postfx.js'", "from '" + base + "postfx.js'")
    .replaceAll('from \"./postfx.js\"', "from '" + base + "postfx.js'");
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  await import(url);
}
boot().catch(e => {
  console.error(e);
  document.body.innerHTML = '<pre style="color:#fff;padding:24px;font:14px monospace">CUBIA load error:\n' + e + '\n' + (e.stack||'') + '</pre>';
});
