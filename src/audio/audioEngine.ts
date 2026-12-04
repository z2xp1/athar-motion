import { AudioTrack } from '../types/project';

export interface DecodedAudioResult {
  buffer: AudioBuffer;
  durationMs: number;
  peaks: number[];
}

// ==========================================
// 1. توليد نبضة الصدى السينمائي رياضياً
// ==========================================
function createReverbImpulse(
  ctx: BaseAudioContext,
  decaySec: number
): AudioBuffer {
  const safeDecay = Math.max(0.4, Math.min(5, decaySec));
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * safeDecay);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      // تلاشي أسي ناعم يحاكي قاعة سينمائية دافئة
      const envelope = Math.pow(1 - progress, 2.6);
      const noise = (Math.random() * 2 - 1) * envelope;
      // تنعيم خفيف للثواني الأولى لمنع الحدة
      channelData[i] = i < sampleRate * 0.015 ? noise * (i / (sampleRate * 0.015)) : noise;
    }
  }
  return impulse;
}

// ==========================================
// 2. استخراج الموجة الصوتية للعرض والمزامنة
// ==========================================
export function extractWaveformPeaks(
  buffer: AudioBuffer,
  barCount = 120
): number[] {
  const data = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(data.length / barCount));
  const peaks: number[] = [];

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(data.length, start + blockSize);
    let maxVal = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(data[j]);
      if (abs > maxVal) maxVal = abs;
    }
    peaks.push(maxVal);
  }

  const highest = Math.max(0.01, ...peaks);
  return peaks.map((p) => Math.max(0.08, p / highest));
}

// ==========================================
// 3. تحليل وقفات الإلقاء الصوتي لتقسيم المشاهد ذكياً
// ==========================================
export function suggestSceneDurationsFromAudio(
  buffer: AudioBuffer,
  sceneCount: number,
  trimStartMs = 0
): number[] {
  const totalMs = Math.max(1000, buffer.duration * 1000 - trimStartMs);
  if (sceneCount <= 1) return [Math.round(totalMs)];

  const sampleRate = buffer.sampleRate;
  const startSample = Math.floor((trimStartMs / 1000) * sampleRate);
  const data = buffer.getChannelData(0);
  const usableSamples = Math.max(1, data.length - startSample);

  // حساب الطاقة الصوتية في نوافذ مدتها 100 ملي ثانية
  const windowSize = Math.max(1, Math.floor(sampleRate * 0.1));
  const windowCount = Math.floor(usableSamples / windowSize);
  const energies: number[] = [];

  for (let w = 0; w < windowCount; w++) {
    const offset = startSample + w * windowSize;
    let sum = 0;
    for (let i = 0; i < windowSize && offset + i < data.length; i++) {
      sum += data[offset + i] * data[offset + i];
    }
    energies.push(Math.sqrt(sum / windowSize));
  }

  // البحث عن أهدأ نقطة (وقفة تنفّس/صمت) قرب كل فاصل مثالي بين المشاهد
  const splitTimesMs: number[] = [0];
  const idealStep = totalMs / sceneCount;

  for (let s = 1; s < sceneCount; s++) {
    const targetMs = idealStep * s;
    const searchRadiusMs = idealStep * 0.32;
    const minWin = Math.max(1, Math.floor((targetMs - searchRadiusMs) / 100));
    const maxWin = Math.min(energies.length - 1, Math.floor((targetMs + searchRadiusMs) / 100));

    let bestWin = Math.floor(targetMs / 100);
    let minEnergy = Infinity;

    for (let w = minWin; w <= maxWin; w++) {
      if (energies[w] < minEnergy) {
        minEnergy = energies[w];
        bestWin = w;
      }
    }
    splitTimesMs.push(bestWin * 100);
  }
  splitTimesMs.push(totalMs);

  const durations: number[] = [];
  for (let i = 0; i < sceneCount; i++) {
    const dur = Math.max(1000, Math.round(splitTimesMs[i + 1] - splitTimesMs[i]));
    durations.push(dur);
  }
  return durations;
}

// ==========================================
// 4. محرك تشغيل ومعالجة الصوت المباشر والتصدير
// ==========================================
class AudioStudioEngine {
  private ctx: AudioContext | null = null;
  private decodedBuffer: AudioBuffer | null = null;
  private decodedUrl: string | null = null;
  private peaks: number[] = [];

  private sourceNode: AudioBufferSourceNode | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private convolver: ConvolverNode | null = null;
  private lastDecaySec = 2.0;

  private playbackStartCtxTime = 0;
  private playbackStartProjectMs = 0;
  private isPlayingAudio = false;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getBuffer(): AudioBuffer | null {
    return this.decodedBuffer;
  }

  public getPeaks(): number[] {
    return this.peaks;
  }

  public async decodeAudioFile(file: File): Promise<DecodedAudioResult & { fileUrl: string }> {
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const fileUrl = URL.createObjectURL(file);

    if (this.decodedUrl && this.decodedUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.decodedUrl);
    }

    this.decodedBuffer = buffer;
    this.decodedUrl = fileUrl;
    this.peaks = extractWaveformPeaks(buffer, 120);

    return {
      fileUrl,
      buffer,
      durationMs: Math.round(buffer.duration * 1000),
      peaks: this.peaks,
    };
  }

  public async ensureLoaded(url: string): Promise<AudioBuffer | null> {
    if (this.decodedBuffer && this.decodedUrl === url) {
      return this.decodedBuffer;
    }
    try {
      const ctx = this.ensureContext();
      const res = await fetch(url);
      const arrayBuffer = await res.arrayBuffer();
      const buffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      this.decodedBuffer = buffer;
      this.decodedUrl = url;
      this.peaks = extractWaveformPeaks(buffer, 120);
      return buffer;
    } catch {
      return null;
    }
  }

  public clearAudio(): void {
    this.stop();
    if (this.decodedUrl && this.decodedUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.decodedUrl);
    }
    this.decodedBuffer = null;
    this.decodedUrl = null;
    this.peaks = [];
  }

  public start(projectTimeMs: number, track: AudioTrack): void {
    this.stop();
    if (!this.decodedBuffer) return;

    const ctx = this.ensureContext();
    const offsetSec = (track.trimStartMs + projectTimeMs) / 1000;
    if (offsetSec >= this.decodedBuffer.duration) return;

    const source = ctx.createBufferSource();
    source.buffer = this.decodedBuffer;

    // فلتر عمق الصوت البشري (Warmth / Bass Boost)
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.value = 180;
    bassFilter.gain.value = track.bassBoostDb;

    // مسار الصوت الجاف ومسار الصدى السينمائي
    const dryGain = ctx.createGain();
    const wetGain = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = createReverbImpulse(ctx, track.reverbDecaySec);
    this.lastDecaySec = track.reverbDecaySec;

    const masterGain = ctx.createGain();

    const mix = Math.max(0, Math.min(1, track.reverbMix));
    dryGain.gain.value = 1 - mix * 0.45;
    wetGain.gain.value = mix * 0.9;
    masterGain.gain.value = Math.max(0, Math.min(1.6, track.volume));

    source.connect(bassFilter);
    bassFilter.connect(dryGain);
    bassFilter.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(masterGain);
    wetGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    source.start(0, Math.max(0, offsetSec));

    this.sourceNode = source;
    this.bassFilter = bassFilter;
    this.dryGain = dryGain;
    this.wetGain = wetGain;
    this.convolver = convolver;
    this.masterGain = masterGain;

    this.playbackStartCtxTime = ctx.currentTime;
    this.playbackStartProjectMs = projectTimeMs;
    this.isPlayingAudio = true;

    source.onended = () => {
      if (this.sourceNode === source) {
        this.isPlayingAudio = false;
      }
    };
  }

  public updateLiveEffects(track: AudioTrack): void {
    if (!this.ctx || !this.isPlayingAudio) return;
    const now = this.ctx.currentTime;
    const mix = Math.max(0, Math.min(1, track.reverbMix));

    this.masterGain?.gain.setTargetAtTime(Math.max(0, Math.min(1.6, track.volume)), now, 0.04);
    this.dryGain?.gain.setTargetAtTime(1 - mix * 0.45, now, 0.04);
    this.wetGain?.gain.setTargetAtTime(mix * 0.9, now, 0.04);
    this.bassFilter?.gain.setTargetAtTime(track.bassBoostDb, now, 0.04);

    if (this.convolver && Math.abs(this.lastDecaySec - track.reverbDecaySec) > 0.25) {
      this.convolver.buffer = createReverbImpulse(this.ctx, track.reverbDecaySec);
      this.lastDecaySec = track.reverbDecaySec;
    }
  }

  public getSyncedTimeMs(): number | null {
    if (!this.ctx || !this.isPlayingAudio) return null;
    const elapsedMs = (this.ctx.currentTime - this.playbackStartCtxTime) * 1000;
    return this.playbackStartProjectMs + elapsedMs;
  }

  public stop(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // تم إيقاف المصدر مسبقاً
      }
      this.sourceNode = null;
    }
    this.isPlayingAudio = false;
  }

  // ==========================================
  // 5. تصيير الصوت المعالَج بالكامل لتصدير MP4
  // ==========================================
  public async renderOfflineForExport(
    track: AudioTrack,
    targetDurationMs: number,
    sampleRate = 48000
  ): Promise<AudioBuffer | null> {
    const sourceBuf = await this.ensureLoaded(track.fileUrl);
    if (!sourceBuf) return null;

    const totalFrames = Math.max(1, Math.ceil((targetDurationMs / 1000) * sampleRate));
    const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

    const source = offlineCtx.createBufferSource();
    source.buffer = sourceBuf;

    const bassFilter = offlineCtx.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.value = 180;
    bassFilter.gain.value = track.bassBoostDb;

    const dryGain = offlineCtx.createGain();
    const wetGain = offlineCtx.createGain();
    const convolver = offlineCtx.createConvolver();
    convolver.buffer = createReverbImpulse(offlineCtx, track.reverbDecaySec);

    const masterGain = offlineCtx.createGain();
    const mix = Math.max(0, Math.min(1, track.reverbMix));
    dryGain.gain.value = 1 - mix * 0.45;
    wetGain.gain.value = mix * 0.9;
    masterGain.gain.value = Math.max(0, Math.min(1.6, track.volume));

    source.connect(bassFilter);
    bassFilter.connect(dryGain);
    bassFilter.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(masterGain);
    wetGain.connect(masterGain);
    masterGain.connect(offlineCtx.destination);

    const offsetSec = Math.max(0, track.trimStartMs / 1000);
    if (offsetSec < sourceBuf.duration) {
      source.start(0, offsetSec);
    }

    return await offlineCtx.startRendering();
  }
}

export const audioEngine = new AudioStudioEngine();
