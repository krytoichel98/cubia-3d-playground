/* CUBIA v6 plain-text chunk loader */
async function boot() {
  const n = 15;
  const parts = [];
  for (let i = 0; i < n; i++) {
    parts.push(await fetch(new URL('./p' + i + '.js.txt', import.meta.url)).then(r => r.text()));
  }
  let code = parts.join('');
  const base = import.meta.url.replace(/game\.js(\?.*)?$/, '');
  code = code
    .replaceAll("from './models.js'", "from '" + base + "models.js'")
    .replaceAll('from "./models.js"', "from '" + base + "models.js'")
    .replaceAll("from './postfx.js'", "from '" + base + "postfx.js'")
    .replaceAll('from "./postfx.js"', "from '" + base + "postfx.js'");
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  await import(url);
}
boot().catch(e => {
  console.error(e);
  document.body.innerHTML = '<pre style="color:#fff;padding:24px;font:14px monospace">CUBIA load error:\n' + e + '\n' + (e.stack||'') + '</pre>';
});
