const fs = require('fs');
const path = require('path');
const { chromium } = require('../frontend/node_modules/playwright');

async function main() {
  const timings = JSON.parse(fs.readFileSync(path.join(__dirname, 'audio', 'voiceover_timings.json'), 'utf8').replace(/^\uFEFF/, ''));
  const htmlPath = path.join(__dirname, 'reel_renderer.html');
  const previewDir = path.join(__dirname, 'previews');
  fs.mkdirSync(previewDir, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(`file:///${htmlPath.replace(/\\/g, '/')}`, { waitUntil: 'load' });
  await page.evaluate((t) => window.setTimings(t), timings);

  const sampleTimes = [4200, 11200, 16500, 25000, 35500, 38200, 46000, 54000];
  for (const ms of sampleTimes) {
    const dataUrl = await page.evaluate((t) => {
      window.renderFrame(t);
      return document.getElementById('stage').toDataURL('image/png');
    }, ms);
    const buf = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
    fs.writeFileSync(path.join(previewDir, `preview_${ms}ms.png`), buf);
  }
  await browser.close();
  console.log('Generated 8 preview keyframes.');
}
main().catch((e) => { console.error(e); process.exit(1); });
