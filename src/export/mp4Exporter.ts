import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { audioEngine } from '../audio/audioEngine';
import { preloadProjectImages, renderProjectFrame } from '../engine/renderer';
import { getTotalDurationMs } from '../store/useStudioStore';
import { MotionProject, getCanvasDimensions } from '../types/project';

export interface ExportProgress {
  phase: 'preparing' | 'video' | 'audio' | 'finalizing';
  percent: number; // 0..100
  message: string;
}

export interface ExportOptions {
  quality: '1080p' | '720p';
  onProgress?: (progress: ExportProgress) => void;
  signal?: AbortSignal;
}

async function pickSupportedVideoConfig(
  width: number,
  height: number,
  fps: number,
  bitrate: number
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;

  const codecs = [
    'avc1.64002a', // High Profile 4.2 (مثالي لـ 1080p حتى 60 إطار)
    'avc1.640028', // High Profile 4.0
    'avc1.4d0028', // Main Profile 4.0
    'avc1.420028', // Baseline Profile 4.0
    'avc1.42e01f', // Baseline Profile 3.1 (توافق واسع مع الأجهزة اللوحية)
  ];

  for (const codec of codecs) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      hardwareAcceleration: 'prefer-hardware',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return config;
    } catch {
      // تجربة الترميز التالي
    }

    // محاولة ثانية عبر المعالج إذا لم يدعم الجهاز التسريع العتادي
    const softwareConfig: VideoEncoderConfig = {
      ...config,
      hardwareAcceleration: 'no-preference',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(softwareConfig);
      if (support.supported) return softwareConfig;
    } catch {
      // تجاهل
    }
  }
  return null;
}

async function pickSupportedAudioConfig(
  sampleRate: number,
  numberOfChannels: number
): Promise<{ muxCodec: 'aac' | 'opus'; config: AudioEncoderConfig } | null> {
  if (typeof AudioEncoder === 'undefined') return null;

  const candidates: Array<{ muxCodec: 'aac' | 'opus'; codec: string; bitrate: number }> = [
    { muxCodec: 'aac', codec: 'mp4a.40.2', bitrate: 192_000 },
    { muxCodec: 'aac', codec: 'mp4a.40.2', bitrate: 128_000 },
    { muxCodec: 'opus', codec: 'opus', bitrate: 128_000 },
  ];

  for (const item of candidates) {
    const config: AudioEncoderConfig = {
      codec: item.codec,
      sampleRate,
      numberOfChannels,
      bitrate: item.bitrate,
    };
    try {
      const support = await AudioEncoder.isConfigSupported(config);
      if (support.supported) {
        return { muxCodec: item.muxCodec, config };
      }
    } catch {
      // تجربة الترميز التالي
    }
  }
  return null;
}

export async function exportProjectToMp4(
  project: MotionProject,
  options: ExportOptions
): Promise<Blob> {
  const { quality, onProgress, signal } = options;

  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error(
      'هذا المتصفح لا يدعم محرك التصدير الاحترافي (WebCodecs). يُنصح بفتح التطبيق عبر متصفح Chrome أو Edge المحدّث.'
    );
  }

  onProgress?.({
    phase: 'preparing',
    percent: 2,
    message: 'جاري تجهيز الخطوط والصور والملف الصوتي...',
  });

  // انتظار جاهزية الخطوط العربية والصور قبل بدء التصيير
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await preloadProjectImages(project);

  const totalDurationMs = Math.max(1000, getTotalDurationMs(project.scenes));
  const fps = project.fps;
  const totalFrames = Math.max(1, Math.ceil((totalDurationMs / 1000) * fps));

  const fullDims = getCanvasDimensions(project.aspectRatio);
  const scale = quality === '720p' ? 720 / 1080 : 1;
  // ترميز H.264 يشترط أن يكون العرض والارتفاع أعداداً زوجية
  const outWidth = Math.max(2, Math.floor((fullDims.width * scale) / 2) * 2);
  const outHeight = Math.max(2, Math.floor((fullDims.height * scale) / 2) * 2);
  const bitrate = quality === '720p' ? 4_500_000 : 8_000_000;

  const videoConfig = await pickSupportedVideoConfig(outWidth, outHeight, fps, bitrate);
  if (!videoConfig) {
    throw new Error('لم يتمكن الجهاز من تهيئة ترميز الفيديو H.264 بهذه الدقة. جرّب دقة 720p.');
  }

  // تجهيز الصوت المعالَج (مع الصدى وتضخيم العمق) إن وُجد
  let renderedAudio: AudioBuffer | null = null;
  let audioSetup: { muxCodec: 'aac' | 'opus'; config: AudioEncoderConfig } | null = null;

  if (project.audio) {
    renderedAudio = await audioEngine.renderOfflineForExport(
      project.audio,
      totalDurationMs,
      48000
    );
    if (renderedAudio) {
      audioSetup = await pickSupportedAudioConfig(
        renderedAudio.sampleRate,
        renderedAudio.numberOfChannels
      );
    }
  }

  // تهيئة حاوية MP4 مع وضع البيانات الوصفية في البداية (fastStart) لتوافق CapCut
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width: outWidth,
      height: outHeight,
    },
    audio:
      renderedAudio && audioSetup
        ? {
            codec: audioSetup.muxCodec,
            numberOfChannels: renderedAudio.numberOfChannels,
            sampleRate: renderedAudio.sampleRate,
          }
        : undefined,
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encoderError: Error | null = null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      muxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error(String(err));
    },
  });
  videoEncoder.configure(videoConfig);

  // لوحة الرسم الكاملة + لوحة التحجيم إن كان التصدير 720p
  const renderCanvas = document.createElement('canvas');
  renderCanvas.width = fullDims.width;
  renderCanvas.height = fullDims.height;
  const renderCtx = renderCanvas.getContext('2d', { alpha: false });
  if (!renderCtx) {
    throw new Error('تعذّر تهيئة لوحة الرسم للتصدير.');
  }

  let outputCanvas = renderCanvas;
  let outputCtx: CanvasRenderingContext2D | null = null;
  if (outWidth !== fullDims.width || outHeight !== fullDims.height) {
    outputCanvas = document.createElement('canvas');
    outputCanvas.width = outWidth;
    outputCanvas.height = outHeight;
    outputCtx = outputCanvas.getContext('2d', { alpha: false });
  }

  const frameDurationUs = Math.round(1_000_000 / fps);
  const keyFrameInterval = fps * 2; // إطار مفتاحي كل ثانيتين لتسهيل التقديم والترجيع في المونتاج

  // 1. تصيير الفيديو إطاراً تلو الآخر
  for (let i = 0; i < totalFrames; i++) {
    if (signal?.aborted) {
      videoEncoder.close();
      throw new Error('تم إلغاء التصدير.');
    }
    if (encoderError) {
      throw encoderError;
    }

    const timeMs = (i / fps) * 1000;
    renderProjectFrame(renderCtx, project, timeMs);

    if (outputCtx) {
      outputCtx.drawImage(renderCanvas, 0, 0, outWidth, outHeight);
    }

    const timestampUs = Math.round((i * 1_000_000) / fps);
    const frame = new VideoFrame(outputCanvas, {
      timestamp: timestampUs,
      duration: frameDurationUs,
    });

    videoEncoder.encode(frame, { keyFrame: i % keyFrameInterval === 0 });
    frame.close();

    // حماية ذاكرة الجهاز اللوحي من الامتلاء عبر تنظيم طابور الترميز
    while (videoEncoder.encodeQueueSize > 8) {
      await new Promise((r) => setTimeout(r, 8));
    }

    if (i % 4 === 0 || i === totalFrames - 1) {
      const videoShare = renderedAudio && audioSetup ? 82 : 92;
      const percent = Math.min(94, Math.round(4 + ((i + 1) / totalFrames) * videoShare));
      onProgress?.({
        phase: 'video',
        percent,
        message: `جاري تصيير الإطار ${i + 1} من ${totalFrames}...`,
      });
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  await videoEncoder.flush();
  videoEncoder.close();

  if (encoderError) {
    throw encoderError;
  }

  // 2. ترميز الصوت المعالَج ودمجه داخل ملف MP4
  if (renderedAudio && audioSetup && typeof AudioData !== 'undefined') {
    onProgress?.({
      phase: 'audio',
      percent: 88,
      message: 'جاري دمج الصوت والصدى السينمائي...',
    });

    const audioEncoder = new AudioEncoder({
      output: (chunk, meta) => {
        muxer.addAudioChunk(chunk, meta);
      },
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });
    audioEncoder.configure(audioSetup.config);

    const numChannels = renderedAudio.numberOfChannels;
    const sampleRate = renderedAudio.sampleRate;
    const totalSamples = renderedAudio.length;
    const chunkSize = 4800; // 0.1 ثانية لكل دفعة صوتية

    const channelArrays: Float32Array[] = [];
    for (let ch = 0; ch < numChannels; ch++) {
      channelArrays.push(renderedAudio.getChannelData(ch));
    }

    for (let offset = 0; offset < totalSamples; offset += chunkSize) {
      if (signal?.aborted) {
        audioEncoder.close();
        throw new Error('تم إلغاء التصدير.');
      }
      if (encoderError) throw encoderError;

      const frames = Math.min(chunkSize, totalSamples - offset);
      const planarData = new Float32Array(frames * numChannels);
      for (let ch = 0; ch < numChannels; ch++) {
        planarData.set(channelArrays[ch].subarray(offset, offset + frames), ch * frames);
      }

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate,
        numberOfFrames: frames,
        numberOfChannels: numChannels,
        timestamp: Math.round((offset / sampleRate) * 1_000_000),
        data: planarData,
      });

      audioEncoder.encode(audioData);
      audioData.close();

      while (audioEncoder.encodeQueueSize > 10) {
        await new Promise((r) => setTimeout(r, 4));
      }
    }

    await audioEncoder.flush();
    audioEncoder.close();
  }

  onProgress?.({
    phase: 'finalizing',
    percent: 98,
    message: 'جاري إنهاء ملف MP4 القياسي...',
  });

  muxer.finalize();

  onProgress?.({
    phase: 'finalizing',
    percent: 100,
    message: 'اكتمل التصدير بنجاح!',
  });

  return new Blob([target.buffer], { type: 'video/mp4' });
}

export function downloadMp4Blob(blob: Blob, projectName: string) {
  const safeName =
    projectName
      .trim()
      .replace(/[^\u0600-\u06FFa-zA-Z0-9\s_-]/g, '')
      .replace(/\s+/g, '_') || 'athar_video';

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.mp4`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
