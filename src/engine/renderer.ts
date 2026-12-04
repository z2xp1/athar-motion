import {
  CameraMotionPreset,
  MotionProject,
  ParticlePreset,
  Scene,
  TextLayer,
  TransitionType,
  getCanvasDimensions,
} from '../types/project';

// ==========================================
// 1. منحنيات الفيزياء الحركية (Easing Math)
// ==========================================
export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.35;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

// ==========================================
// 2. ذاكرة مؤقتة للصور ولوحات الانتقال
// ==========================================
const imageCache = new Map<string, HTMLImageElement>();

export function getCachedImage(url?: string): HTMLImageElement | null {
  if (!url) return null;
  const existing = imageCache.get(url);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  imageCache.set(url, img);
  return null;
}

export async function preloadProjectImages(project: MotionProject): Promise<void> {
  const urls = project.scenes
    .map((s) => s.background.imageUrl)
    .filter((u): u is string => Boolean(u));

  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const existing = imageCache.get(url);
          if (existing && existing.complete && existing.naturalWidth > 0) {
            resolve();
            return;
          }
          const img = existing ?? new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve();
          img.onerror = () => resolve();
          if (!existing) {
            img.src = url;
            imageCache.set(url, img);
          }
        })
    )
  );
}

// لوحتان معاد استخدامهما لتفادي بطء الذاكرة أثناء الانتقالات
let bufferA: HTMLCanvasElement | null = null;
let bufferB: HTMLCanvasElement | null = null;

function ensureBuffers(width: number, height: number) {
  if (!bufferA) bufferA = document.createElement('canvas');
  if (!bufferB) bufferB = document.createElement('canvas');
  if (bufferA.width !== width || bufferA.height !== height) {
    bufferA.width = width;
    bufferA.height = height;
  }
  if (bufferB.width !== width || bufferB.height !== height) {
    bufferB.width = width;
    bufferB.height = height;
  }
  return { bufferA, bufferB };
}

// ==========================================
// 3. حركة الكاميرا والخلفية
// ==========================================
function getCameraTransform(
  preset: CameraMotionPreset,
  progress: number,
  timeSec: number,
  width: number,
  height: number
) {
  const p = clamp01(progress);
  switch (preset) {
    case 'slow-push-in':
      return { scale: 1.0 + p * 0.12, tx: 0, ty: 0, rot: 0 };
    case 'slow-pull-out':
      return { scale: 1.14 - p * 0.12, tx: 0, ty: 0, rot: 0 };
    case 'gentle-pan':
      return {
        scale: 1.12,
        tx: (p - 0.5) * width * 0.06,
        ty: Math.sin(p * Math.PI) * height * 0.015,
        rot: 0,
      };
    case 'breathing-handheld':
      return {
        scale: 1.06 + Math.sin(timeSec * 0.9) * 0.02,
        tx: Math.sin(timeSec * 0.7) * width * 0.012,
        ty: Math.cos(timeSec * 0.55) * height * 0.012,
        rot: Math.sin(timeSec * 0.45) * 0.008,
      };
    case 'static':
    default:
      return { scale: 1, tx: 0, ty: 0, rot: 0 };
  }
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = (w - drawW) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = (h - drawH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  progress: number,
  timeSec: number,
  w: number,
  h: number
) {
  const bg = scene.background;
  const cam = getCameraTransform(bg.cameraMotion, progress, timeSec, w, h);

  ctx.save();
  ctx.translate(w / 2 + cam.tx, h / 2 + cam.ty);
  ctx.rotate(cam.rot);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-w / 2, -h / 2);

  if (bg.type === 'image' && bg.imageUrl) {
    const img = getCachedImage(bg.imageUrl);
    if (img) {
      if (bg.blurPx > 0) {
        ctx.filter = `blur(${bg.blurPx}px)`;
      }
      drawImageCover(ctx, img, w, h);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = bg.colorA;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (bg.type === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, w * 0.65, h);
    grad.addColorStop(0, bg.colorA);
    grad.addColorStop(1, bg.colorB || '#1A1612');
    ctx.fillStyle = grad;
    ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, h * 1.4);

    // وهج سينمائي خافت يتحرك بنعومة
    const accent = scene.texts[0]?.accentColor || '#C8A45D';
    const glowX = w * (0.5 + Math.sin(timeSec * 0.4) * 0.16);
    const glowY = h * (0.42 + Math.cos(timeSec * 0.35) * 0.12);
    const radial = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, Math.max(w, h) * 0.6);
    radial.addColorStop(0, `${accent}26`);
    radial.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = bg.colorA;
    ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, h * 1.4);
  }

  ctx.restore();

  // طبقة تعتيم لإبراز النص العربي بوضوح
  if (bg.dimOpacity > 0) {
    ctx.fillStyle = `rgba(6, 7, 10, ${clamp01(bg.dimOpacity)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // إطار سينمائي خفيف للأطراف (Vignette)
  const vig = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.28,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.78
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

// ==========================================
// 4. الجسيمات الحتمية (بلا اهتزاز عند التصدير)
// ==========================================
function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  preset: ParticlePreset,
  timeSec: number,
  w: number,
  h: number,
  accentColor: string
) {
  if (preset === 'none') return;

  const count = preset === 'stars' ? 65 : 38;
  ctx.save();

  for (let i = 0; i < count; i++) {
    const r1 = seededRandom(i * 3 + 1);
    const r2 = seededRandom(i * 3 + 2);
    const r3 = seededRandom(i * 3 + 3);

    if (preset === 'dust') {
      const speed = 12 + r3 * 22;
      const x = ((r1 * w + Math.sin(timeSec * 0.6 + i) * 35) % w + w) % w;
      const y = ((r2 * h - timeSec * speed) % h + h) % h;
      const radius = 1.5 + r3 * 3.2;
      const alpha = (0.14 + r3 * 0.3) * (0.65 + 0.35 * Math.sin(timeSec * 1.4 + i));
      ctx.fillStyle = `rgba(245, 242, 235, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (preset === 'embers') {
      const speed = 35 + r3 * 65;
      const x = ((r1 * w + Math.sin(timeSec * 1.4 + i * 2) * 55) % w + w) % w;
      const y = ((r2 * h - timeSec * speed) % h + h) % h;
      const radius = 1.8 + r3 * 4;
      const alpha = (0.25 + r3 * 0.55) * (0.6 + 0.4 * Math.sin(timeSec * 3.2 + i));
      ctx.save();
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = `rgba(225, 168, 82, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (preset === 'stars') {
      const x = r1 * w;
      const y = r2 * h;
      const radius = 1 + r3 * 2.2;
      const twinkle = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * (1.2 + r3 * 2.5) + i), 2);
      ctx.fillStyle = `rgba(255, 250, 238, ${(twinkle * 0.65).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

// ==========================================
// 5. محرك التايبوغرافي العربي المتقدم
// ==========================================
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const result: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      result.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
      const testLine = `${currentLine} ${words[i]}`;
      if (ctx.measureText(testLine).width <= maxWidth) {
        currentLine = testLine;
      } else {
        result.push(currentLine);
        currentLine = words[i];
      }
    }
    result.push(currentLine);
  }
  return result;
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  localTimeMs: number,
  sceneDurationMs: number,
  w: number,
  h: number
) {
  if (!layer.content.trim()) return;

  // تحجيم ذكي يتناسب مع دقة اللوحة (9:16 أو 16:9)
  const scaleFactor = Math.min(w, h) / 1080;
  const fontSize = Math.round(layer.fontSize * scaleFactor);
  const lineHeightPx = fontSize * layer.lineHeight;
  const maxWidth = w * 0.84;

  ctx.save();
  ctx.font = `700 ${fontSize}px "${layer.fontFamily}", "Cairo", sans-serif`;
  ctx.direction = 'rtl';
  ctx.textBaseline = 'middle';

  const lines = wrapTextLines(ctx, layer.content, maxWidth);
  const totalHeight = lines.length * lineHeightPx;

  const anchorX = (layer.x / 100) * w;
  const anchorY = (layer.y / 100) * h;
  const startY = anchorY - totalHeight / 2 + lineHeightPx / 2;

  const animDur = Math.max(250, Math.min(layer.animationDurationMs, sceneDurationMs * 0.85));
  const rawP = clamp01(localTimeMs / animDur);

  // تلاشي ناعم جداً في آخر 220 ملي ثانية إذا لم يوجد انتقال
  const exitFade =
    localTimeMs > sceneDurationMs - 220
      ? clamp01((sceneDurationMs - localTimeMs) / 220)
      : 1;

  // إعداد الظل والوهج الذهبي/اللوني
  if (layer.glowIntensity > 0) {
    ctx.shadowColor = layer.accentColor || '#C8A45D';
    ctx.shadowBlur = 28 * layer.glowIntensity * scaleFactor;
    ctx.shadowOffsetY = 4 * scaleFactor;
  } else {
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 14 * scaleFactor;
    ctx.shadowOffsetY = 4 * scaleFactor;
  }

  ctx.fillStyle = layer.color;

  // نمط الظهور كلمةً بكلمة (مضبوط للعربية من اليمين إلى اليسار دون اهتزاز)
  if (layer.animationIn === 'word-by-word') {
    const allWordCounts = lines.map((l) => (l ? l.split(/\s+/).length : 0));
    const totalWords = Math.max(1, allWordCounts.reduce((a, b) => a + b, 0));
    let wordIndex = 0;

    lines.forEach((line, lineIdx) => {
      if (!line) return;
      const words = line.split(/\s+/);
      const y = startY + lineIdx * lineHeightPx;
      const spaceW = ctx.measureText(' ').width;
      const wordWidths = words.map((wd) => ctx.measureText(wd).width);
      const fullLineWidth =
        wordWidths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, words.length - 1);

      let rightEdge = anchorX + fullLineWidth / 2;
      if (layer.align === 'right') rightEdge = anchorX;
      if (layer.align === 'left') rightEdge = anchorX + fullLineWidth;

      ctx.textAlign = 'right';
      let cursorX = rightEdge;

      words.forEach((word, wi) => {
        const wordStart = (wordIndex / totalWords) * animDur * 0.72;
        const wordWindow = Math.max(240, animDur * 0.35);
        const wp = easeOutCubic((localTimeMs - wordStart) / wordWindow);

        ctx.save();
        ctx.globalAlpha = wp * exitFade;
        const offsetY = (1 - wp) * 26 * scaleFactor;
        ctx.fillText(word, cursorX, y + offsetY);
        ctx.restore();

        cursorX -= wordWidths[wi] + spaceW;
        wordIndex++;
      });
    });

    ctx.restore();
    return;
  }

  // بقية أنماط الحركة السينمائية
  ctx.textAlign = layer.align;

  lines.forEach((line, idx) => {
    if (!line) return;
    const y = startY + idx * lineHeightPx;
    const staggerMs = idx * 110;
    const lineP = clamp01((localTimeMs - staggerMs) / Math.max(220, animDur - staggerMs * 0.5));
    const eased = easeOutExpo(lineP);

    ctx.save();

    if (layer.animationIn === 'mask-reveal-up') {
      // كشف عبر قناع خفي صاعد (أسلوب وثائقي فخم)
      const clipTop = y - lineHeightPx * 0.58;
      ctx.beginPath();
      ctx.rect(0, clipTop, w, lineHeightPx * 1.16);
      ctx.clip();
      ctx.globalAlpha = clamp01(lineP * 1.4) * exitFade;
      const offsetY = (1 - eased) * lineHeightPx * 0.95;
      ctx.fillText(line, anchorX, y + offsetY);
    } else if (layer.animationIn === 'mask-reveal-right') {
      const revealW = w * eased;
      ctx.beginPath();
      ctx.rect(w - revealW, y - lineHeightPx * 0.65, revealW, lineHeightPx * 1.3);
      ctx.clip();
      ctx.globalAlpha = clamp01(lineP * 1.5) * exitFade;
      const offsetX = (1 - eased) * 40 * scaleFactor;
      ctx.fillText(line, anchorX + offsetX, y);
    } else if (layer.animationIn === 'scale-drift') {
      const s = 0.86 + 0.14 * easeOutBack(lineP);
      const drift = (localTimeMs / sceneDurationMs) * 0.04;
      ctx.translate(anchorX, y);
      ctx.scale(s + drift, s + drift);
      ctx.globalAlpha = eased * exitFade;
      ctx.fillText(line, 0, 0);
    } else if (layer.animationIn === 'glow-pulse') {
      const pulse = 0.65 + 0.35 * Math.sin((localTimeMs / 1000) * 3.2 + idx);
      ctx.shadowBlur = (20 + 28 * pulse) * scaleFactor;
      ctx.globalAlpha = eased * exitFade;
      ctx.fillText(line, anchorX, y);
    } else {
      // cinematic-fade
      ctx.globalAlpha = easeInOutCubic(lineP) * exitFade;
      const offsetY = (1 - eased) * 18 * scaleFactor;
      ctx.fillText(line, anchorX, y + offsetY);
    }

    ctx.restore();
  });

  // خط زخرفي ذهبي رفيع أسفل النص لإضفاء هوية تحريرية
  if (rawP > 0.15) {
    const barP = easeOutExpo((rawP - 0.15) / 0.85);
    const barW = 110 * scaleFactor * barP;
    const barY = startY + totalHeight + 18 * scaleFactor;
    ctx.save();
    ctx.globalAlpha = 0.75 * barP * exitFade;
    ctx.fillStyle = layer.accentColor || '#C8A45D';
    ctx.fillRect(anchorX - barW / 2, barY, barW, 3 * scaleFactor);
    ctx.restore();
  }

  ctx.restore();
}

// ==========================================
// 6. رسم مشهد منفرد بالكامل
// ==========================================
function renderSingleScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  localTimeMs: number,
  globalTimeSec: number,
  w: number,
  h: number
) {
  const duration = Math.max(500, scene.durationMs);
  const progress = clamp01(localTimeMs / duration);
  const accent = scene.texts[0]?.accentColor || '#C8A45D';

  ctx.clearRect(0, 0, w, h);
  drawBackground(ctx, scene, progress, globalTimeSec, w, h);
  drawParticles(ctx, scene.particles, globalTimeSec, w, h, accent);

  for (const textLayer of scene.texts) {
    drawTextLayer(ctx, textLayer, localTimeMs, duration, w, h);
  }
}

// ==========================================
// 7. دمج الانتقالات السينمائية بين مشهدين
// ==========================================
function renderTransition(
  ctx: CanvasRenderingContext2D,
  fromCanvas: HTMLCanvasElement,
  toCanvas: HTMLCanvasElement,
  type: TransitionType,
  rawProgress: number,
  w: number,
  h: number
) {
  const p = easeInOutCubic(rawProgress);
  ctx.clearRect(0, 0, w, h);

  switch (type) {
    case 'cinematic-zoom': {
      // تكبير متسارع للمشهد الأول مع دخول ناعم للمشهد الثاني
      ctx.save();
      ctx.globalAlpha = 1 - p;
      const scaleA = 1 + p * 0.35;
      ctx.translate(w / 2, h / 2);
      ctx.scale(scaleA, scaleA);
      ctx.drawImage(fromCanvas, -w / 2, -h / 2);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = p;
      const scaleB = 0.88 + p * 0.12;
      ctx.translate(w / 2, h / 2);
      ctx.scale(scaleB, scaleB);
      ctx.drawImage(toCanvas, -w / 2, -h / 2);
      ctx.restore();
      break;
    }

    case 'whip-pan': {
      const shift = p * w;
      ctx.drawImage(fromCanvas, -shift, 0);
      ctx.drawImage(toCanvas, w - shift, 0);
      break;
    }

    case 'light-flash': {
      if (p < 0.5) {
        ctx.drawImage(fromCanvas, 0, 0);
      } else {
        ctx.drawImage(toCanvas, 0, 0);
      }
      const flashAlpha = Math.sin(p * Math.PI) * 0.85;
      ctx.fillStyle = `rgba(248, 236, 208, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'depth-blur': {
      const blurAmt = Math.sin(p * Math.PI) * 18;
      ctx.save();
      ctx.filter = `blur(${blurAmt.toFixed(1)}px)`;
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(fromCanvas, 0, 0);
      ctx.globalAlpha = p;
      ctx.drawImage(toCanvas, 0, 0);
      ctx.restore();
      break;
    }

    case 'smooth-dissolve':
    default: {
      ctx.drawImage(fromCanvas, 0, 0);
      ctx.save();
      ctx.globalAlpha = p;
      ctx.drawImage(toCanvas, 0, 0);
      ctx.restore();
      break;
    }
  }
}

// ==========================================
// 8. الدالة الرئيسية لرسم أي لحظة زمنية (t)
// ==========================================
export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  project: MotionProject,
  timeMs: number
) {
  const { width: w, height: h } = getCanvasDimensions(project.aspectRatio);
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
    ctx.canvas.width = w;
    ctx.canvas.height = h;
  }

  const scenes = project.scenes;
  if (scenes.length === 0) {
    ctx.fillStyle = '#08090D';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  let acc = 0;
  let activeIdx = scenes.length - 1;
  let localTimeMs = 0;

  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(500, scenes[i].durationMs);
    if (timeMs < acc + dur || i === scenes.length - 1) {
      activeIdx = i;
      localTimeMs = Math.max(0, Math.min(timeMs - acc, dur));
      break;
    }
    acc += dur;
  }

  const currentScene = scenes[activeIdx];
  const nextScene = scenes[activeIdx + 1];
  const globalTimeSec = timeMs / 1000;

  const transDur =
    nextScene && currentScene.transitionOut !== 'none'
      ? Math.min(
          currentScene.transitionDurationMs,
          currentScene.durationMs * 0.45,
          nextScene.durationMs * 0.45
        )
      : 0;

  if (nextScene && transDur > 50 && localTimeMs >= currentScene.durationMs - transDur) {
    const transProgress = clamp01(
      (localTimeMs - (currentScene.durationMs - transDur)) / transDur
    );
    const { bufferA: cA, bufferB: cB } = ensureBuffers(w, h);
    const ctxA = cA.getContext('2d');
    const ctxB = cB.getContext('2d');

    if (ctxA && ctxB) {
      renderSingleScene(ctxA, currentScene, localTimeMs, globalTimeSec, w, h);
      renderSingleScene(ctxB, nextScene, transProgress * transDur, globalTimeSec, w, h);
      renderTransition(ctx, cA, cB, currentScene.transitionOut, transProgress, w, h);
    }
  } else {
    renderSingleScene(ctx, currentScene, localTimeMs, globalTimeSec, w, h);
  }

  // توقيع خفيف أنيق في الأسفل (يمكن تغييره أو إخفاؤه من الإعدادات)
  if (project.watermarkText.trim()) {
    const scaleFactor = Math.min(w, h) / 1080;
    ctx.save();
    ctx.font = `600 ${Math.round(24 * scaleFactor)}px "Cairo", sans-serif`;
    ctx.fillStyle = 'rgba(245, 242, 235, 0.32)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(project.watermarkText.trim(), w / 2, h - 38 * scaleFactor);
    ctx.restore();
  }
}
