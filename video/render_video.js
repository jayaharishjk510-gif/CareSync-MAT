const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('../frontend/node_modules/playwright');
const ffmpegPath = require('ffmpeg-static');

const FPS = 30;
const DURATION_SEC = 60;
const TOTAL_FRAMES = FPS * DURATION_SEC; // 1800 frames

async function main() {
  const timingsPath = path.join(__dirname, 'audio', 'voiceover_timings.json');
  const audioPath = path.join(__dirname, 'audio', 'master_audio.wav');
  const htmlPath = path.join(__dirname, 'reel_renderer.html');
  const outputMp4 = path.join(__dirname, 'CareSync_Motion_Reel_60s.mp4');

  const timings = JSON.parse(fs.readFileSync(timingsPath, 'utf8').replace(/^\uFEFF/, ''));

  console.log('Launching Chromium 1080x1920 renderer...');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1080, height: 1920 },
    deviceScaleFactor: 1
  });

  await page.goto(`file:///${htmlPath.replace(/\\/g, '/')}`, { waitUntil: 'load' });
  await page.evaluate((t) => window.setTimings(t), timings);

  console.log(`Spawning FFmpeg encoder -> ${outputMp4}`);
  const ffmpegArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-r', String(FPS),
    '-i', 'pipe:0',
    '-i', audioPath,
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-preset', 'medium',
    '-crf', '18',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-movflags', '+faststart',
    '-t', String(DURATION_SEC),
    outputMp4
  ];

  const ffmpeg = spawn(ffmpegPath, ffmpegArgs, { stdio: ['pipe', 'inherit', 'inherit'] });

  const ffmpegDone = new Promise((resolve, reject) => {
    ffmpeg.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}`));
    });
    ffmpeg.on('error', reject);
  });

  const startWall = Date.now();

  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const timeMs = (frame / FPS) * 1000;
    const dataUrl = await page.evaluate((t) => {
      window.renderFrame(t);
      return document.getElementById('stage').toDataURL('image/png');
    }, timeMs);

    const base64Data = dataUrl.slice('data:image/png;base64,'.length);
    const buf = Buffer.from(base64Data, 'base64');

    const canWrite = ffmpeg.stdin.write(buf);
    if (!canWrite) {
      await new Promise((r) => ffmpeg.stdin.once('drain', r));
    }

    if (frame % 150 === 0 || frame === TOTAL_FRAMES - 1) {
      const pct = (((frame + 1) / TOTAL_FRAMES) * 100).toFixed(1);
      const elapsed = ((Date.now() - startWall) / 1000).toFixed(1);
      console.log(`Rendered frame ${frame + 1}/${TOTAL_FRAMES} (${pct}%) [${elapsed}s]`);
    }
  }

  ffmpeg.stdin.end();
  await ffmpegDone;
  await browser.close();

  const stats = fs.statSync(outputMp4);
  console.log(`\nSUCCESS! Created ${outputMp4} (${(stats.size / (1024 * 1024)).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error('Render failed:', err);
  process.exit(1);
});
