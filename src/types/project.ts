export type AspectRatio = '9:16' | '16:9' | '1:1';

export type TextAnimationPreset =
  | 'cinematic-fade'
  | 'mask-reveal-up'
  | 'mask-reveal-right'
  | 'scale-drift'
  | 'word-by-word'
  | 'glow-pulse';

export type TransitionType =
  | 'none'
  | 'smooth-dissolve'
  | 'cinematic-zoom'
  | 'whip-pan'
  | 'light-flash'
  | 'depth-blur';

export type CameraMotionPreset =
  | 'static'
  | 'slow-push-in'
  | 'slow-pull-out'
  | 'gentle-pan'
  | 'breathing-handheld';

export type ParticlePreset = 'none' | 'dust' | 'embers' | 'stars';

export type AIMoodPreset =
  | 'dark-documentary'
  | 'poetic-twilight'
  | 'bold-editorial'
  | 'minimal-ivory';

export interface TextLayer {
  id: string;
  content: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  accentColor: string;
  align: 'center' | 'right' | 'left';
  x: number; // نسبة مئوية 0..100
  y: number; // نسبة مئوية 0..100
  lineHeight: number;
  animationIn: TextAnimationPreset;
  animationDurationMs: number;
  glowIntensity: number; // 0..1
}

export interface MediaBackground {
  type: 'solid' | 'gradient' | 'image';
  colorA: string;
  colorB: string;
  imageUrl?: string;
  dimOpacity: number; // تعتيم الخلفية لإبراز النص (0..1)
  blurPx: number;
  cameraMotion: CameraMotionPreset;
}

export interface Scene {
  id: string;
  title: string;
  durationMs: number;
  background: MediaBackground;
  texts: TextLayer[];
  transitionOut: TransitionType;
  transitionDurationMs: number;
  particles: ParticlePreset;
}

export interface AudioTrack {
  id: string;
  name: string;
  fileUrl: string;
  durationMs: number;
  volume: number; // 0..1.5
  reverbMix: number; // 0..1 (صدى سينمائي)
  reverbDecaySec: number; // 0.5..4.5
  bassBoostDb: number; // 0..12
  trimStartMs: number;
}

export interface MotionProject {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  fps: 30 | 60;
  scenes: Scene[];
  audio: AudioTrack | null;
  watermarkText: string;
  updatedAt: number;
}

export interface CanvasDimensions {
  width: number;
  height: number;
}

export function getCanvasDimensions(ratio: AspectRatio): CanvasDimensions {
  switch (ratio) {
    case '16:9':
      return { width: 1920, height: 1080 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '9:16':
    default:
      return { width: 1080, height: 1920 };
  }
}
