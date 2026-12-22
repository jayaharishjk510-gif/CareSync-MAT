const fs = require('fs');
const path = require('path');

const SAMPLE_RATE = 44100;
const DURATION_SEC = 60;
const TOTAL_SAMPLES = SAMPLE_RATE * DURATION_SEC;

const audioDir = path.join(__dirname, 'audio');
const timings = JSON.parse(
  fs.readFileSync(path.join(audioDir, 'voiceover_timings.json'), 'utf8').replace(/^\uFEFF/, '')
);

// Parse PCM WAV file (handles variable RIFF headers and sample rates)
function readWavMonoFloat(filePath) {
  const buf = fs.readFileSync(filePath);
  let offset = 12;
  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 22050;
  let bitsPerSample = 16;
  let dataOffset = 44;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'fmt ') {
      audioFormat = buf.readUInt16LE(offset + 8);
      numChannels = buf.readUInt16LE(offset + 10);
      sampleRate = buf.readUInt32LE(offset + 12);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (id === 'data') {
      dataOffset = offset + 8;
      dataSize = size;
      break;
    }
    offset += 8 + size + (size % 2);
  }

  const bytesPerSample = bitsPerSample / 8;
  const frameCount = Math.floor(dataSize / (bytesPerSample * numChannels));
  const rawSamples = new Float32Array(frameCount);

  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      const pos = dataOffset + (i * numChannels + ch) * bytesPerSample;
      if (pos + 1 < buf.length) {
        sum += buf.readInt16LE(pos) / 32768.0;
      }
    }
    rawSamples[i] = sum / numChannels;
  }

  // Resample to 44100 Hz via linear interpolation
  if (sampleRate === SAMPLE_RATE) return rawSamples;
  const outCount = Math.floor((frameCount * SAMPLE_RATE) / sampleRate);
  const resampled = new Float32Array(outCount);
  const ratio = sampleRate / SAMPLE_RATE;
  for (let i = 0; i < outCount; i++) {
    const srcIdx = i * ratio;
    const i0 = Math.floor(srcIdx);
    const i1 = Math.min(frameCount - 1, i0 + 1);
    const frac = srcIdx - i0;
    resampled[i] = rawSamples[i0] * (1 - frac) + rawSamples[i1] * frac;
  }
  return resampled;
}

const left = new Float32Array(TOTAL_SAMPLES);
const right = new Float32Array(TOTAL_SAMPLES);

function addSample(idx, l, r = l) {
  if (idx >= 0 && idx < TOTAL_SAMPLES) {
    left[idx] += l;
    right[idx] += r;
  }
}

// 1. Mix Calm Cinematic Ambient Bed (warm minor -> major resolution chord progression, -22dB)
console.log('Synthesizing ambient underscore...');
const chordProgression = [
  // [startSec, endSec, freqsHz]
  [0, 10, [130.81, 155.56, 196.00]],   // C minor (Hook / Tension)
  [10, 20, [116.54, 146.83, 174.61]],  // Bb major / Gm feel (Problem)
  [20, 34, [130.81, 164.81, 196.00]],  // C major (Enter CareSync - clarity)
  [34, 42, [146.83, 174.61, 220.00]],  // D minor 7 warm (Active schedules)
  [42, 50, [174.61, 220.00, 261.63]],  // F major (QR sync lift)
  [50, 60, [130.81, 164.81, 196.00, 246.94]] // C maj7 (Peace of mind)
];

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const t = i / SAMPLE_RATE;
  // Envelope fades cleanly at start and end
  let masterEnv = 1.0;
  if (t < 1.2) masterEnv = t / 1.2;
  if (t > 57.5) masterEnv = Math.max(0, (60 - t) / 2.5);

  let pad = 0;
  for (const [s, e, freqs] of chordProgression) {
    if (t >= s - 0.5 && t <= e + 0.5) {
      let cEnv = 1.0;
      if (t < s + 0.6) cEnv = Math.max(0, (t - (s - 0.5)) / 1.1);
      if (t > e - 0.5) cEnv = Math.max(0, ((e + 0.5) - t) / 1.0);
      for (const f of freqs) {
        pad += Math.sin(2 * Math.PI * f * t) * 0.28 * cEnv;
        pad += Math.sin(2 * Math.PI * (f * 2) * t) * 0.08 * cEnv;
      }
    }
  }

  // Soft low pulse every 1.0s during first 20s (heartbeat/clock tension), warmer after
  const beatPhase = t % 1.0;
  const pulse = Math.exp(-beatPhase * 14) * Math.sin(2 * Math.PI * 58 * t) * (t < 20 ? 0.065 : 0.035);

  const bedLevel = 0.055 * masterEnv;
  left[i] += pad * bedLevel + pulse * masterEnv;
  right[i] += pad * bedLevel + pulse * masterEnv;
}

// 2. Synthesize Crisp Motion-Reel SFX Helpers
function addWhoosh(startMs, durMs = 360, vol = 0.16, pan = 0) {
  const startIdx = Math.floor((startMs / 1000) * SAMPLE_RATE);
  const len = Math.floor((durMs / 1000) * SAMPLE_RATE);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const env = Math.sin(Math.PI * p) ** 1.5;
    const noise = Math.random() * 2 - 1;
    const cutoff = 0.02 + 0.18 * Math.sin(Math.PI * p);
    lp = lp + cutoff * (noise - lp);
    const val = lp * env * vol;
    addSample(startIdx + i, val * (1 - Math.max(0, pan)), val * (1 + Math.min(0, pan) === 0 ? 1 : 1));
  }
}

function addImpactBoom(startMs, freqStart = 120, freqEnd = 38, durMs = 450, vol = 0.26) {
  const startIdx = Math.floor((startMs / 1000) * SAMPLE_RATE);
  const len = Math.floor((durMs / 1000) * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SAMPLE_RATE;
    const p = i / len;
    const f = freqStart * Math.pow(freqEnd / freqStart, p);
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const env = Math.exp(-p * 6.5);
    const val = Math.sin(phase) * env * vol;
    addSample(startIdx + i, val, val);
  }
}

function addChime(startMs, notesHz = [587.33, 880], stepMs = 150, vol = 0.22) {
  notesHz.forEach((freq, idx) => {
    const sIdx = Math.floor(((startMs + idx * stepMs) / 1000) * SAMPLE_RATE);
    const len = Math.floor(0.55 * SAMPLE_RATE);
    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 6.2);
      const val = (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 2 * t)) * env * vol;
      addSample(sIdx + i, val, val);
    }
  });
}

function addPop(startMs, freq = 620, vol = 0.22) {
  const sIdx = Math.floor((startMs / 1000) * SAMPLE_RATE);
  const len = Math.floor(0.12 * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const p = i / len;
    const f = freq * (1 + 0.8 * (1 - p));
    phase += (2 * Math.PI * f) / SAMPLE_RATE;
    const val = Math.sin(phase) * Math.exp(-p * 12) * vol;
    addSample(sIdx + i, val, val);
  }
}

// Trigger SFX aligned to storyboard events
addImpactBoom(150, 110, 36, 480, 0.26);      // Hook slam
addChime(3950, [293.66, 277.18], 220, 0.14);   // Subtle tension alert ("Until tomorrow")
addWhoosh(6900, 380, 0.18);                    // Whip-pan to Act 1 comic split
addImpactBoom(10800, 130, 48, 320, 0.20);      // Question clash ("Before food? Or after?")
addWhoosh(14600, 360, 0.16);                   // Split panel slide (Caregiver)
addWhoosh(19600, 420, 0.20);                   // Flash swell into CareSync
addImpactBoom(20000, 140, 44, 520, 0.28);      // Brand reveal boom
addChime(20050, [523.25, 659.25, 783.99], 90, 0.16); // Bright reveal shimmer
addWhoosh(27200, 340, 0.15);                   // Slide schedules cards
addPop(28200, 560, 0.15);                      // Emerald card pop
addPop(29400, 640, 0.15);                      // Amber card pop
addChime(34100, [587.33, 880.0], 150, 0.26);   // CareSync real dose alarm chime!
addPop(37500, 740, 0.22);                      // "One tap" confirmation click
addChime(37800, [659.25, 987.77], 90, 0.15);   // Stock logged sparkle
addWhoosh(42100, 380, 0.18);                   // Diagonal comic split whip
addChime(44600, [523.25, 659.25, 1046.5], 85, 0.22); // QR lock sync chime
addWhoosh(50200, 400, 0.17);                   // Outro transition
addChime(50500, [392.0, 523.25, 659.25, 783.99], 110, 0.16); // Warm resolution chord

// 3. Mix Voiceover Cues Cleanly Over Underscore (clear, crisp narration)
console.log('Mixing voiceover cues...');
for (const cue of timings.cues) {
  const wavPath = path.join(audioDir, cue.wavFile);
  const samples = readWavMonoFloat(wavPath);
  const startIdx = Math.floor((cue.startMs / 1000) * SAMPLE_RATE);

  for (let i = 0; i < samples.length; i++) {
    const outIdx = startIdx + i;
    if (outIdx >= 0 && outIdx < TOTAL_SAMPLES) {
      // Gentle ducking of bed during speech (-35%)
      left[outIdx] = left[outIdx] * 0.65 + samples[i] * 0.92;
      right[outIdx] = right[outIdx] * 0.65 + samples[i] * 0.92;
    }
  }
}

// 4. Soft Limiter & Write 16-bit Stereo Master WAV
const outWavPath = path.join(audioDir, 'master_audio.wav');
const headerSize = 44;
const dataByteLen = TOTAL_SAMPLES * 4; // 2 channels * 2 bytes
const outBuf = Buffer.alloc(headerSize + dataByteLen);

outBuf.write('RIFF', 0);
outBuf.writeUInt32LE(36 + dataByteLen, 4);
outBuf.write('WAVE', 8);
outBuf.write('fmt ', 12);
outBuf.writeUInt32LE(16, 16); // PCM chunk size
outBuf.writeUInt16LE(1, 20);  // PCM format
outBuf.writeUInt16LE(2, 22);  // Stereo
outBuf.writeUInt32LE(SAMPLE_RATE, 24);
outBuf.writeUInt32LE(SAMPLE_RATE * 4, 28); // Byte rate
outBuf.writeUInt16LE(4, 32);  // Block align
outBuf.writeUInt16LE(16, 34); // Bits per sample
outBuf.write('data', 36);
outBuf.writeUInt32LE(dataByteLen, 40);

for (let i = 0; i < TOTAL_SAMPLES; i++) {
  const lClamped = Math.max(-0.98, Math.min(0.98, Math.tanh(left[i])));
  const rClamped = Math.max(-0.98, Math.min(0.98, Math.tanh(right[i])));
  outBuf.writeInt16LE(Math.round(lClamped * 32767), headerSize + i * 4);
  outBuf.writeInt16LE(Math.round(rClamped * 32767), headerSize + i * 4 + 2);
}

fs.writeFileSync(outWavPath, outBuf);
console.log(`Master audio written to ${outWavPath} (${(outBuf.length / (1024 * 1024)).toFixed(2)} MB, 60.0s Stereo 44.1kHz)`);
