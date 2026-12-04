import { createId } from '../store/useStudioStore';
import {
  AIMoodPreset,
  CameraMotionPreset,
  ParticlePreset,
  Scene,
  TextAnimationPreset,
  TransitionType,
} from '../types/project';

export interface MoodTheme {
  id: AIMoodPreset;
  label: string;
  description: string;
  fontPrimary: string;
  fontSecondary: string;
  textColor: string;
  accentColor: string;
  palettes: Array<[string, string]>;
  animations: TextAnimationPreset[];
  transitions: TransitionType[];
  cameras: CameraMotionPreset[];
  particles: ParticlePreset;
  glowIntensity: number;
  dimOpacity: number;
}

export const AI_MOOD_THEMES: Record<AIMoodPreset, MoodTheme> = {
  'dark-documentary': {
    id: 'dark-documentary',
    label: 'وثائقي داكن',
    description: 'تباين عالٍ، إضاءة خافتة، وكشف مقنّع فخم للنصوص العربية',
    fontPrimary: 'Amiri',
    fontSecondary: 'Cairo',
    textColor: '#F5F2EB',
    accentColor: '#C8A45D',
    palettes: [
      ['#08090D', '#1C1711'],
      ['#0C0E14', '#1A1614'],
      ['#090A0E', '#211912'],
    ],
    animations: ['mask-reveal-up', 'cinematic-fade', 'scale-drift'],
    transitions: ['smooth-dissolve', 'depth-blur', 'cinematic-zoom'],
    cameras: ['slow-push-in', 'gentle-pan', 'slow-pull-out'],
    particles: 'dust',
    glowIntensity: 0.4,
    dimOpacity: 0.45,
  },
  'poetic-twilight': {
    id: 'poetic-twilight',
    label: 'غسق شعري',
    description: 'مناسب للأبيات والخواطر مع جمر ذهبي دافئ وحركة هادئة',
    fontPrimary: 'Amiri',
    fontSecondary: 'Aref Ruqaa',
    textColor: '#F7F1E5',
    accentColor: '#D4A857',
    palettes: [
      ['#0D0A10', '#241815'],
      ['#110C14', '#2B1B14'],
      ['#0A090F', '#1F1512'],
    ],
    animations: ['mask-reveal-up', 'glow-pulse', 'cinematic-fade'],
    transitions: ['depth-blur', 'smooth-dissolve', 'light-flash'],
    cameras: ['breathing-handheld', 'slow-push-in', 'slow-pull-out'],
    particles: 'embers',
    glowIntensity: 0.55,
    dimOpacity: 0.42,
  },
  'bold-editorial': {
    id: 'bold-editorial',
    label: 'تحريري جريء',
    description: 'إيقاع حديث، ظهور كلمة بكلمة، وانتقالات كاميرا ديناميكية',
    fontPrimary: 'Cairo',
    fontSecondary: 'Reem Kufi',
    textColor: '#FFFFFF',
    accentColor: '#E0B45C',
    palettes: [
      ['#090C12', '#171E2E'],
      ['#0D1017', '#1E1A16'],
      ['#07090E', '#15202B'],
    ],
    animations: ['word-by-word', 'mask-reveal-right', 'scale-drift'],
    transitions: ['cinematic-zoom', 'whip-pan', 'light-flash'],
    cameras: ['slow-push-in', 'gentle-pan', 'slow-pull-out'],
    particles: 'stars',
    glowIntensity: 0.3,
    dimOpacity: 0.48,
  },
  'minimal-ivory': {
    id: 'minimal-ivory',
    label: 'عاجي كلاسيكي',
    description: 'هدوء بصري، خطوط كوفية وأميرية، وأناقة عالية الوضوح',
    fontPrimary: 'Reem Kufi',
    fontSecondary: 'Tajawal',
    textColor: '#EFECE6',
    accentColor: '#B89758',
    palettes: [
      ['#101114', '#1B1C20'],
      ['#121110', '#1E1C1A'],
      ['#0E1013', '#191B1F'],
    ],
    animations: ['cinematic-fade', 'mask-reveal-up', 'scale-drift'],
    transitions: ['smooth-dissolve', 'depth-blur'],
    cameras: ['slow-push-in', 'static', 'slow-pull-out'],
    particles: 'none',
    glowIntensity: 0.2,
    dimOpacity: 0.35,
  },
};

export interface DirectScriptOptions {
  script: string;
  mood: AIMoodPreset;
  totalAudioDurationMs?: number;
  customDirection?: string;
  apiKey?: string;
  existingImages?: string[];
}

// تقسيم ذكي للنصوص العربية (يحترم الفقرات والأبيات وعلامات الترقيم)
function splitArabicScriptSmartly(script: string): string[] {
  const cleaned = script.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  // 1. إذا فصل المستخدم المشاهد بسطر فارغ، نحترم تقسيمه تماماً
  const doubleBreakBlocks = cleaned
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (doubleBreakBlocks.length >= 2) {
    return doubleBreakBlocks;
  }

  // 2. إذا كان النص أسطراً متعددة (مثل أبيات شعرية أو نقاط)، نجمع كل سطرين أو كل سطر متزن في مشهد
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length >= 2) {
    const blocks: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const curr = lines[i];
      const next = lines[i + 1];
      // إذا كان السطر قصيراً (أقل من 34 حرفاً) نجمعه مع السطر الذي يليه لتكوين مشهد بصري متوازن
      if (next && curr.length < 34 && next.length < 34) {
        blocks.push(`${curr}\n${next}`);
        i++;
      } else {
        blocks.push(curr);
      }
    }
    return blocks;
  }

  // 3. إذا كان النص فقرة واحدة طويلة، نقسّمه عند علامات الترقيم أو كل ~10 كلمات
  const sentences = cleaned
    .split(/(?<=[.!؟،؛:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length >= 2) {
    const merged: string[] = [];
    let buffer = '';
    for (const s of sentences) {
      if (!buffer) {
        buffer = s;
      } else if ((buffer + ' ' + s).length <= 68) {
        buffer = `${buffer}\n${s}`;
      } else {
        merged.push(buffer);
        buffer = s;
      }
    }
    if (buffer) merged.push(buffer);
    return merged;
  }

  // تقسيم حسب عدد الكلمات كحل أخير للنصوص المتصلة بلا ترقيم
  const words = cleaned.split(/\s+/);
  const chunks: string[] = [];
  const step = 9;
  for (let i = 0; i < words.length; i += step) {
    chunks.push(words.slice(i, i + step).join(' '));
  }
  return chunks;
}

function pickOptimalFontSize(text: string): number {
  const len = text.replace(/\s+/g, '').length;
  if (len <= 22) return 76;
  if (len <= 45) return 64;
  if (len <= 80) return 54;
  return 46;
}

// ==========================================
// 1. المخرج الذكي المحلي (فوري ولا يتطلب إنترنت)
// ==========================================
export function buildScenesLocally(options: DirectScriptOptions): Scene[] {
  const { script, mood, totalAudioDurationMs, existingImages = [] } = options;
  const theme = AI_MOOD_THEMES[mood];
  const chunks = splitArabicScriptSmartly(script);

  if (chunks.length === 0) return [];

  // حساب مدة كل مشهد بتناسب ذكي مع عدد الحروف ومدة الصوت إن وُجد
  const weights = chunks.map((c) => Math.max(18, c.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  return chunks.map((chunk, idx) => {
    const isLast = idx === chunks.length - 1;
    const isFirst = idx === 0;
    const palette = theme.palettes[idx % theme.palettes.length];
    const animationIn = theme.animations[idx % theme.animations.length];
    const transitionOut: TransitionType = isLast
      ? 'none'
      : theme.transitions[idx % theme.transitions.length];
    const cameraMotion = theme.cameras[idx % theme.cameras.length];
    const attachedImage = existingImages[idx];

    const autoDurationMs = totalAudioDurationMs
      ? Math.max(1500, Math.round((weights[idx] / totalWeight) * totalAudioDurationMs))
      : Math.max(2800, Math.min(6800, 1800 + chunk.length * 68));

    return {
      id: createId('scene'),
      title: isFirst ? 'الافتتاحية' : isLast ? 'الخاتمة' : `المشهد ${idx + 1}`,
      durationMs: autoDurationMs,
      background: {
        type: attachedImage ? 'image' : 'gradient',
        colorA: palette[0],
        colorB: palette[1],
        imageUrl: attachedImage,
        dimOpacity: attachedImage ? Math.max(0.5, theme.dimOpacity) : theme.dimOpacity,
        blurPx: 0,
        cameraMotion,
      },
      texts: [
        {
          id: createId('txt'),
          content: chunk,
          fontFamily: isFirst || isLast ? theme.fontPrimary : theme.fontSecondary,
          fontSize: pickOptimalFontSize(chunk),
          color: isLast ? theme.accentColor : theme.textColor,
          accentColor: theme.accentColor,
          align: 'center',
          x: 50,
          y: 50,
          lineHeight: 1.58,
          animationIn,
          animationDurationMs: Math.min(1600, Math.round(autoDurationMs * 0.48)),
          glowIntensity: theme.glowIntensity,
        },
      ],
      transitionOut,
      transitionDurationMs: isLast ? 0 : 650,
      particles: theme.particles,
    };
  });
}

// ==========================================
// 2. المخرج الذكي المعزّز بـ Gemini API (اختياري)
// ==========================================
interface RawAIScene {
  title?: string;
  content: string;
  durationMs?: number;
  animationIn?: TextAnimationPreset;
  transitionOut?: TransitionType;
  cameraMotion?: CameraMotionPreset;
  fontFamily?: string;
}

const VALID_ANIMS: TextAnimationPreset[] = [
  'cinematic-fade',
  'mask-reveal-up',
  'mask-reveal-right',
  'scale-drift',
  'word-by-word',
  'glow-pulse',
];

const VALID_TRANS: TransitionType[] = [
  'none',
  'smooth-dissolve',
  'cinematic-zoom',
  'whip-pan',
  'light-flash',
  'depth-blur',
];

const VALID_CAMS: CameraMotionPreset[] = [
  'static',
  'slow-push-in',
  'slow-pull-out',
  'gentle-pan',
  'breathing-handheld',
];

const VALID_FONTS = ['Amiri', 'Cairo', 'Aref Ruqaa', 'Tajawal', 'Reem Kufi'];

export async function generateScenesWithAI(
  options: DirectScriptOptions
): Promise<{ scenes: Scene[]; usedCloudAI: boolean; note: string }> {
  const apiKey = options.apiKey?.trim();
  if (!apiKey) {
    const scenes = buildScenesLocally(options);
    return {
      scenes,
      usedCloudAI: false,
      note: 'تم الإخراج فورياً عبر محرك أَثَر الذكي المدمج.',
    };
  }

  const theme = AI_MOOD_THEMES[options.mood];
  const systemPrompt = `أنت مخرج موشن جرافيك محترف للغة العربية.
حوّل النص التالي إلى مصفوفة JSON فقط (بدون أي شرح إضافي أو علامات markdown) من المشاهد القصيرة المتوازنة بصرياً.
الصيغة المطلوبة:
[
  {
    "title": "عنوان قصير للمشهد",
    "content": "النص العربي للمشهد (سطر أو سطرين متوازنين دون تغيير كلمات المؤلف)",
    "durationMs": 3800,
    "animationIn": "mask-reveal-up | cinematic-fade | scale-drift | word-by-word | mask-reveal-right | glow-pulse",
    "transitionOut": "smooth-dissolve | cinematic-zoom | depth-blur | whip-pan | light-flash | none",
    "cameraMotion": "slow-push-in | slow-pull-out | gentle-pan | breathing-handheld | static",
    "fontFamily": "Amiri | Cairo | Aref Ruqaa | Tajawal | Reem Kufi"
  }
]
المزاج البصري المطلوب: ${theme.label} (${theme.description}).
توجيهات إضافية من المستخدم: ${options.customDirection?.trim() || 'إخراج سينمائي متزن وأنيق'}.
${options.totalAudioDurationMs ? `مجموع مدة المشاهد يجب أن يقارب ${options.totalAudioDurationMs} ملي ثانية.` : ''}
حافظ على النص العربي كما كتبه صاحبه بدقة، وقسّمه بذكاء فقط.`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\nالنص:\n${options.script}` }],
            },
          ],
          generationConfig: {
            temperature: 0.45,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty response');

    const cleanedJson = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleanedJson) as RawAIScene[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Invalid scene list');
    }

    const existingImages = options.existingImages ?? [];
    const scenes: Scene[] = parsed
      .filter((item) => item && typeof item.content === 'string' && item.content.trim())
      .map((item, idx, arr) => {
        const isLast = idx === arr.length - 1;
        const palette = theme.palettes[idx % theme.palettes.length];
        const attachedImage = existingImages[idx];
        const durationMs = Math.max(1500, Math.min(12000, Number(item.durationMs) || 3800));

        const anim = VALID_ANIMS.includes(item.animationIn as TextAnimationPreset)
          ? (item.animationIn as TextAnimationPreset)
          : theme.animations[idx % theme.animations.length];

        const trans = isLast
          ? 'none'
          : VALID_TRANS.includes(item.transitionOut as TransitionType)
            ? (item.transitionOut as TransitionType)
            : theme.transitions[idx % theme.transitions.length];

        const cam = VALID_CAMS.includes(item.cameraMotion as CameraMotionPreset)
          ? (item.cameraMotion as CameraMotionPreset)
          : theme.cameras[idx % theme.cameras.length];

        const font = VALID_FONTS.includes(item.fontFamily ?? '')
          ? (item.fontFamily as string)
          : theme.fontPrimary;

        return {
          id: createId('scene'),
          title: item.title?.trim() || `المشهد ${idx + 1}`,
          durationMs,
          background: {
            type: attachedImage ? 'image' : 'gradient',
            colorA: palette[0],
            colorB: palette[1],
            imageUrl: attachedImage,
            dimOpacity: attachedImage ? Math.max(0.5, theme.dimOpacity) : theme.dimOpacity,
            blurPx: 0,
            cameraMotion: cam,
          },
          texts: [
            {
              id: createId('txt'),
              content: item.content.trim(),
              fontFamily: font,
              fontSize: pickOptimalFontSize(item.content),
              color: isLast ? theme.accentColor : theme.textColor,
              accentColor: theme.accentColor,
              align: 'center',
              x: 50,
              y: 50,
              lineHeight: 1.58,
              animationIn: anim,
              animationDurationMs: Math.min(1600, Math.round(durationMs * 0.45)),
              glowIntensity: theme.glowIntensity,
            },
          ],
          transitionOut: trans,
          transitionDurationMs: isLast ? 0 : 650,
          particles: theme.particles,
        };
      });

    if (scenes.length === 0) throw new Error('No valid scenes');

    return {
      scenes,
      usedCloudAI: true,
      note: 'تم الإخراج السحابي بنجاح عبر Gemini AI Motion Director.',
    };
  } catch {
    const fallbackScenes = buildScenesLocally(options);
    return {
      scenes: fallbackScenes,
      usedCloudAI: false,
      note: 'تعذّر الاتصال بالسحابة حالياً، فتم الإخراج فوراً عبر محرك أَثَر المدمج.',
    };
  }
}
