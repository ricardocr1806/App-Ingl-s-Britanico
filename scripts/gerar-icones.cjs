/* eslint-disable @typescript-eslint/no-require-imports */
// Gera os ícones PNG do PWA a partir de um SVG (usa o Chromium do Playwright).
// Uso: node scripts/gerar-icones.cjs (precisa do pacote playwright)
const { chromium } = require("playwright");
const path = require("node:path");

const raiz = path.resolve(__dirname, "..");
const fs = require("node:fs");
const fonteArquivo = path.join(raiz, "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2");
const fonte = "data:font/woff2;base64," + fs.readFileSync(fonteArquivo).toString("base64");

function html(tamanho, mascaravel) {
  const raio = mascaravel ? 0 : Math.round(tamanho * 0.22);
  const escala = mascaravel ? 0.78 : 1;
  return `<!doctype html><html><head><style>
  @font-face { font-family: SG; src: url("${fonte}"); font-weight: 700; }
  html,body{margin:0;background:transparent}
  .i{width:${tamanho}px;height:${tamanho}px;border-radius:${raio}px;background:#14213D;display:flex;align-items:center;justify-content:center}
  .c{transform:scale(${escala});display:flex;flex-direction:column;align-items:center;gap:${tamanho * 0.03}px}
  .t{font-family:SG;font-weight:700;color:#fff;font-size:${tamanho * 0.42}px;line-height:1;letter-spacing:-0.02em}
  .b{width:${tamanho * 0.36}px;height:${tamanho * 0.06}px;border-radius:${tamanho}px;background:#C8102E}
  </style></head><body><div class="i"><div class="c"><div class="t">En</div><div class="b"></div></div></div></body></html>`;
}

(async () => {
const browser = await chromium.launch();
const page = await browser.newPage();
const alvos = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
];
for (const [nome, t, m] of alvos) {
  await page.setViewportSize({ width: t, height: t });
  await page.setContent(html(t, m));
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".i").screenshot({ path: path.join(raiz, "public/icons", nome), omitBackground: true });
}
await browser.close();
console.log("ícones gerados");
})();
