import React, { useRef } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Camera,
  Clock,
  Copy,
  Image,
  Layers,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  CameraMotionPreset,
  ParticlePreset,
  TextAnimationPreset,
  TransitionType,
} from '../types/project';

const FONT_OPTIONS = [
  { id: 'Amiri', label: 'أميري (أدبي كلاسيكي)' },
  { id: 'Cairo', label: 'كايرو (عصري واضح)' },
  { id: 'Aref Ruqaa', label: 'عارف رقعة (خط عربي)' },
  { id: 'Reem Kufi', label: 'ريم كوفي (هندسي فخم)' },
  { id: 'Tajawal', label: 'تجوال (هادئ وناعم)' },
];

const TEXT_ANIMATIONS: Array<{ id: TextAnimationPreset; label: string }> = [
  { id: 'mask-reveal-up', label: 'كشف مقنّع صاعد (وثائقي)' },
  { id: 'word-by-word', label: 'ظهور كلمةً بكلمة' },
  { id: 'cinematic-fade', label: 'تلاشي سينمائي ناعم' },
  { id: 'mask-reveal-right', label: 'كشف جانبي من اليمين' },
  { id: 'scale-drift', label: 'تقريب وتمدّد هادئ' },
  { id: 'glow-pulse', label: 'نبض ضوئي شعري' },
];

const TRANSITIONS: Array<{ id: TransitionType; label: string }> = [
  { id: 'smooth-dissolve', label: 'ذوبان ناعم (Dissolve)' },
  { id: 'cinematic-zoom', label: 'اندفاع كاميرا (Zoom)' },
  { id: 'depth-blur', label: 'ضبابية عمق (Depth Blur)' },
  { id: 'whip-pan', label: 'سحب سريع (Whip Pan)' },
  { id: 'light-flash', label: 'وميض ضوئي دافئ' },
  { id: 'none', label: 'بدون انتقال (قطع مباشر)' },
];

const CAMERA_MOTIONS: Array<{ id: CameraMotionPreset; label: string }> = [
  { id: 'slow-push-in', label: 'تقريب بطيء (Push In)' },
  { id: 'slow-pull-out', label: 'تبعيد بطيء (Pull Out)' },
  { id: 'gentle-pan', label: 'انسياب جانبي (Pan)' },
  { id: 'breathing-handheld', label: 'حركة كاميرا حيّة (Handheld)' },
  { id: 'static', label: 'ثابتة' },
];

const PARTICLES: Array<{ id: ParticlePreset; label: string }> = [
  { id: 'dust', label: 'غبار ضوئي' },
  { id: 'embers', label: 'جمر ذهبي' },
  { id: 'stars', label: 'نجوم هادئة' },
  { id: 'none', label: 'بدون جسيمات' },
];

export const StudioModePanel: React.FC = () => {
  const project = useStudioStore((s) => s.project);
  const selectedSceneId = useStudioStore((s) => s.selectedSceneId);
  const selectScene = useStudioStore((s) => s.selectScene);
  const addScene = useStudioStore((s) => s.addScene);
  const updateScene = useStudioStore((s) => s.updateScene);
  const updateSceneBackground = useStudioStore((s) => s.updateSceneBackground);
  const updatePrimaryText = useStudioStore((s) => s.updatePrimaryText);
  const duplicateScene = useStudioStore((s) => s.duplicateScene);
  const deleteScene = useStudioStore((s) => s.deleteScene);
  const moveScene = useStudioStore((s) => s.moveScene);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);

  const bgImageInputRef = useRef<HTMLInputElement | null>(null);

  const activeScene =
    project.scenes.find((s) => s.id === selectedSceneId) ?? project.scenes[0];

  if (!activeScene) return null;

  const primaryText = activeScene.texts[0];

  const handleSceneImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    updateSceneBackground(activeScene.id, {
      type: 'image',
      imageUrl: url,
      dimOpacity: Math.max(0.45, activeScene.background.dimOpacity),
    });
    if (bgImageInputRef.current) bgImageInputRef.current.value = '';
  };

  return (
    <div className="space-y-4 pb-6">
      {/* 1. إدارة وترتيب المشاهد */}
      <section className="bg-[#11131A] border border-white/10 rounded-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#C8A45D]" />
            <h2 className="text-sm font-bold text-[#F5F2EB]">
              المشاهد ({project.scenes.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              addScene();
            }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C8A45D] hover:bg-[#d8b56f] text-[#08090D] text-xs font-bold transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>مشهد جديد</span>
          </button>
        </div>

        <div className="space-y-1.5 max-h-48 overflow-y-auto pl-1">
          {project.scenes.map((scene, idx) => {
            const isSelected = scene.id === activeScene.id;
            const previewText = scene.texts[0]?.content.split('\n')[0] || 'مشهد فارغ';
            return (
              <div
                key={scene.id}
                onClick={() => {
                  setIsPlaying(false);
                  selectScene(scene.id);
                }}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border cursor-pointer transition ${
                  isSelected
                    ? 'bg-[#C8A45D]/15 border-[#C8A45D]/70'
                    : 'bg-[#08090D]/70 border-white/5 hover:border-white/20'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-[#C8A45D]">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-semibold text-[#F5F2EB] truncate">
                      {scene.title}
                    </span>
                    <span className="text-[10px] font-mono text-[#F5F2EB]/45" dir="ltr">
                      {(scene.durationMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                  <p className="text-[11px] text-[#F5F2EB]/55 truncate mt-0.5">
                    {previewText}
                  </p>
                </div>

                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveScene(scene.id, 'up')}
                    title="تحريك للأعلى"
                    className="p-1 rounded-md hover:bg-white/10 disabled:opacity-25 text-[#F5F2EB]/70"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === project.scenes.length - 1}
                    onClick={() => moveScene(scene.id, 'down')}
                    title="تحريك للأسفل"
                    className="p-1 rounded-md hover:bg-white/10 disabled:opacity-25 text-[#F5F2EB]/70"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateScene(scene.id)}
                    title="نسخ المشهد"
                    className="p-1 rounded-md hover:bg-white/10 text-[#F5F2EB]/70"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={project.scenes.length <= 1}
                    onClick={() => deleteScene(scene.id)}
                    title="حذف المشهد"
                    className="p-1 rounded-md hover:bg-red-500/20 disabled:opacity-25 text-red-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. تحرير النص والخط والحركة */}
      {primaryText && (
        <section className="bg-[#11131A] border border-white/10 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Type className="w-4 h-4 text-[#C8A45D]" />
            <h3 className="text-sm font-bold text-[#F5F2EB]">النص والتحريك العربي</h3>
          </div>

          <textarea
            value={primaryText.content}
            onChange={(e) => updatePrimaryText(activeScene.id, { content: e.target.value })}
            rows={3}
            placeholder="اكتب نص هذا المشهد..."
            className="w-full rounded-xl bg-[#08090D] border border-white/10 focus:border-[#C8A45D] focus:outline-none p-2.5 text-sm text-[#F5F2EB] leading-relaxed"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-[#F5F2EB]/65">نوع الخط</span>
              <select
                value={primaryText.fontFamily}
                onChange={(e) =>
                  updatePrimaryText(activeScene.id, { fontFamily: e.target.value })
                }
                className="w-full rounded-lg bg-[#08090D] border border-white/10 px-2.5 py-2 text-xs text-[#F5F2EB] focus:border-[#C8A45D] focus:outline-none"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[#F5F2EB]/65">حركة دخول النص</span>
              <select
                value={primaryText.animationIn}
                onChange={(e) =>
                  updatePrimaryText(activeScene.id, {
                    animationIn: e.target.value as TextAnimationPreset,
                  })
                }
                className="w-full rounded-lg bg-[#08090D] border border-white/10 px-2.5 py-2 text-xs text-[#F5F2EB] focus:border-[#C8A45D] focus:outline-none"
              >
                {TEXT_ANIMATIONS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* حجم الخط والمحاذاة والألوان */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-[#F5F2EB]/70">
                <span>حجم الخط</span>
                <span className="font-mono text-[#C8A45D]">{primaryText.fontSize}px</span>
              </div>
              <input
                type="range"
                min={32}
                max={120}
                step={2}
                value={primaryText.fontSize}
                onChange={(e) =>
                  updatePrimaryText(activeScene.id, { fontSize: Number(e.target.value) })
                }
                className="w-full"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-[#F5F2EB]/70">
                <span>وهج النص</span>
                <span className="font-mono text-[#C8A45D]">
                  {Math.round(primaryText.glowIntensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={primaryText.glowIntensity}
                onChange={(e) =>
                  updatePrimaryText(activeScene.id, {
                    glowIntensity: Number(e.target.value),
                  })
                }
                className="w-full"
              />
            </label>
          </div>

          {/* موضع النص العمودي والأفقي */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px] text-[#F5F2EB]/70">
                <span>الموضع العمودي</span>
                <span className="font-mono text-[#C8A45D]">{primaryText.y}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={85}
                step={1}
                value={primaryText.y}
                onChange={(e) =>
                  updatePrimaryText(activeScene.id, { y: Number(e.target.value) })
                }
                className="w-full"
              />
            </label>

            <div className="space-y-1">
              <span className="text-[11px] text-[#F5F2EB]/70 block">المحاذاة والألوان</span>
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 bg-[#08090D] p-1 rounded-lg border border-white/10">
                  {(
                    [
                      { id: 'right', icon: <AlignRight className="w-3.5 h-3.5" /> },
                      { id: 'center', icon: <AlignCenter className="w-3.5 h-3.5" /> },
                      { id: 'left', icon: <AlignLeft className="w-3.5 h-3.5" /> },
                    ] as const
                  ).map((al) => (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => updatePrimaryText(activeScene.id, { align: al.id })}
                      className={`p-1 rounded ${
                        primaryText.align === al.id
                          ? 'bg-[#C8A45D] text-[#08090D]'
                          : 'text-[#F5F2EB]/60 hover:text-[#F5F2EB]'
                      }`}
                    >
                      {al.icon}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={primaryText.color}
                    onChange={(e) =>
                      updatePrimaryText(activeScene.id, { color: e.target.value })
                    }
                    title="لون النص"
                    className="w-7 h-7 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                  />
                  <input
                    type="color"
                    value={primaryText.accentColor}
                    onChange={(e) =>
                      updatePrimaryText(activeScene.id, { accentColor: e.target.value })
                    }
                    title="لون الوهج والزخرفة"
                    className="w-7 h-7 rounded-lg bg-transparent border border-white/20 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. الخلفية والكاميرا والجسيمات */}
      <section className="bg-[#11131A] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 text-[#C8A45D]" />
          <h3 className="text-sm font-bold text-[#F5F2EB]">الخلفية والكاميرا والأجواء</h3>
        </div>

        <input
          ref={bgImageInputRef}
          type="file"
          accept="image/*"
          onChange={handleSceneImageUpload}
          className="hidden"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => bgImageInputRef.current?.click()}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#F5F2EB]"
          >
            <Image className="w-4 h-4 text-[#C8A45D]" />
            <span>
              {activeScene.background.type === 'image' ? 'تغيير صورة المشهد' : 'إرفاق صورة خلفية'}
            </span>
          </button>

          {activeScene.background.type === 'image' && (
            <button
              type="button"
              onClick={() =>
                updateSceneBackground(activeScene.id, {
                  type: 'gradient',
                  imageUrl: undefined,
                })
              }
              className="px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-xs text-red-300"
            >
              إزالة الصورة
            </button>
          )}
        </div>

        {activeScene.background.type !== 'image' && (
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-[#F5F2EB]/75">
              <span>لون 1</span>
              <input
                type="color"
                value={activeScene.background.colorA}
                onChange={(e) =>
                  updateSceneBackground(activeScene.id, { colorA: e.target.value })
                }
                className="w-8 h-7 rounded bg-transparent border border-white/20 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-[#F5F2EB]/75">
              <span>لون 2</span>
              <input
                type="color"
                value={activeScene.background.colorB}
                onChange={(e) =>
                  updateSceneBackground(activeScene.id, {
                    type: 'gradient',
                    colorB: e.target.value,
                  })
                }
                className="w-8 h-7 rounded bg-transparent border border-white/20 cursor-pointer"
              />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="flex items-center gap-1 text-[11px] text-[#F5F2EB]/65">
              <Camera className="w-3 h-3 text-[#C8A45D]" />
              حركة الكاميرا
            </span>
            <select
              value={activeScene.background.cameraMotion}
              onChange={(e) =>
                updateSceneBackground(activeScene.id, {
                  cameraMotion: e.target.value as CameraMotionPreset,
                })
              }
              className="w-full rounded-lg bg-[#08090D] border border-white/10 px-2.5 py-2 text-xs text-[#F5F2EB] focus:border-[#C8A45D] focus:outline-none"
            >
              {CAMERA_MOTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="flex items-center gap-1 text-[11px] text-[#F5F2EB]/65">
              <Sparkles className="w-3 h-3 text-[#C8A45D]" />
              الجسيمات الضوئية
            </span>
            <select
              value={activeScene.particles}
              onChange={(e) =>
                updateScene(activeScene.id, {
                  particles: e.target.value as ParticlePreset,
                })
              }
              className="w-full rounded-lg bg-[#08090D] border border-white/10 px-2.5 py-2 text-xs text-[#F5F2EB] focus:border-[#C8A45D] focus:outline-none"
            >
              {PARTICLES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#F5F2EB]/70">
              <span>تعتيم الخلفية</span>
              <span className="font-mono text-[#C8A45D]">
                {Math.round(activeScene.background.dimOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={activeScene.background.dimOpacity}
              onChange={(e) =>
                updateSceneBackground(activeScene.id, {
                  dimOpacity: Number(e.target.value),
                })
              }
              className="w-full"
            />
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#F5F2EB]/70">
              <span>ضبابية الصورة</span>
              <span className="font-mono text-[#C8A45D]">{activeScene.background.blurPx}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={activeScene.background.blurPx}
              onChange={(e) =>
                updateSceneBackground(activeScene.id, {
                  blurPx: Number(e.target.value),
                })
              }
              className="w-full"
            />
          </label>
        </div>
      </section>

      {/* 4. التوقيت والانتقال للمشهد التالي */}
      <section className="bg-[#11131A] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#C8A45D]" />
          <h3 className="text-sm font-bold text-[#F5F2EB]">التوقيت والانتقال السينمائي</h3>
        </div>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[11px] text-[#F5F2EB]/75">
            <span>مدة المشهد</span>
            <span className="font-mono text-[#C8A45D]" dir="ltr">
              {(activeScene.durationMs / 1000).toFixed(1)} sec
            </span>
          </div>
          <input
            type="range"
            min={1000}
            max={15000}
            step={200}
            value={activeScene.durationMs}
            onChange={(e) =>
              updateScene(activeScene.id, { durationMs: Number(e.target.value) })
            }
            className="w-full"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1">
            <span className="flex items-center gap-1 text-[11px] text-[#F5F2EB]/65">
              <Wand2 className="w-3 h-3 text-[#C8A45D]" />
              الانتقال للمشهد التالي
            </span>
            <select
              value={activeScene.transitionOut}
              onChange={(e) =>
                updateScene(activeScene.id, {
                  transitionOut: e.target.value as TransitionType,
                })
              }
              className="w-full rounded-lg bg-[#08090D] border border-white/10 px-2.5 py-2 text-xs text-[#F5F2EB] focus:border-[#C8A45D] focus:outline-none"
            >
              {TRANSITIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#F5F2EB]/65">
              <span>سرعة الانتقال</span>
              <span className="font-mono text-[#C8A45D]" dir="ltr">
                {(activeScene.transitionDurationMs / 1000).toFixed(2)}s
              </span>
            </div>
            <input
              type="range"
              min={250}
              max={1500}
              step={50}
              value={activeScene.transitionDurationMs}
              onChange={(e) =>
                updateScene(activeScene.id, {
                  transitionDurationMs: Number(e.target.value),
                })
              }
              className="w-full mt-2"
            />
          </label>
        </div>
      </section>
    </div>
  );
};
