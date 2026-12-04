import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Film,
  Plus,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { CanvasStage } from './components/CanvasStage';
import { ExportModal } from './components/ExportModal';
import { SmartModePanel } from './components/SmartModePanel';
import { StudioModePanel } from './components/StudioModePanel';
import { getTotalDurationMs, useStudioStore } from './store/useStudioStore';

export function App() {
  const project = useStudioStore((s) => s.project);
  const selectedSceneId = useStudioStore((s) => s.selectedSceneId);
  const currentTimeMs = useStudioStore((s) => s.currentTimeMs);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const mode = useStudioStore((s) => s.mode);
  const pastCount = useStudioStore((s) => s.past.length);
  const futureCount = useStudioStore((s) => s.future.length);

  const setMode = useStudioStore((s) => s.setMode);
  const selectScene = useStudioStore((s) => s.selectScene);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const addScene = useStudioStore((s) => s.addScene);
  const resetProject = useStudioStore((s) => s.resetProject);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);

  const [isExportOpen, setIsExportOpen] = useState(false);

  const totalDurationMs = useMemo(
    () => Math.max(1000, getTotalDurationMs(project.scenes)),
    [project.scenes]
  );

  // معرفة المشهد النشط حالياً وفق موضع المؤشر الزمني
  const playingSceneId = useMemo(() => {
    let acc = 0;
    for (let i = 0; i < project.scenes.length; i++) {
      const s = project.scenes[i];
      const dur = Math.max(500, s.durationMs);
      if (currentTimeMs < acc + dur || i === project.scenes.length - 1) {
        return s.id;
      }
      acc += dur;
    }
    return project.scenes[0]?.id ?? '';
  }, [project.scenes, currentTimeMs]);

  // اختصارات لوحة المفاتيح (المسافة للتشغيل، Ctrl+Z للتراجع)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying(!useStudioStore.getState().isPlaying);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, setIsPlaying, undo]);

  const handleReset = () => {
    if (window.confirm('هل تريدين بدء مشروع جديد وإعادة الإعدادات للوضع الافتراضي؟')) {
      resetProject();
    }
  };

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F5F2EB] flex flex-col">
      {/* الشريط العلوي الرئيسي */}
      <header className="sticky top-0 z-30 bg-[#0B0D14]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-5 py-2.5">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* الشعار وهوية التطبيق */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#C8A45D] to-[#7F622A] text-[#08090D] flex items-center justify-center shadow-md shadow-[#C8A45D]/15">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-wide text-[#F5F2EB] leading-none">
                  أَثَر
                </h1>
                <span className="text-[10px] font-bold tracking-widest text-[#C8A45D] bg-[#C8A45D]/15 px-1.5 py-0.5 rounded">
                  ATHAR
                </span>
              </div>
              <p className="text-[10px] text-[#F5F2EB]/45 hidden sm:block mt-0.5">
                استوديو الموشن جرافيك الذكي
              </p>
            </div>
          </div>

          {/* مفتاح التبديل بين الوضع الذكي ووضع الاستوديو */}
          <div className="flex items-center gap-1 bg-[#141722] p-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setMode('smart')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                mode === 'smart'
                  ? 'bg-[#C8A45D] text-[#08090D] shadow-sm'
                  : 'text-[#F5F2EB]/70 hover:text-[#F5F2EB]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>الوضع الذكي</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('studio')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                mode === 'studio'
                  ? 'bg-[#C8A45D] text-[#08090D] shadow-sm'
                  : 'text-[#F5F2EB]/70 hover:text-[#F5F2EB]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>وضع الاستوديو</span>
            </button>
          </div>

          {/* أدوات التراجع وزر التصدير */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pastCount === 0}
              onClick={undo}
              title="تراجع"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-25 text-[#F5F2EB]/80 transition"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={futureCount === 0}
              onClick={redo}
              title="إعادة"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-25 text-[#F5F2EB]/80 transition"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="مشروع جديد"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-[#F5F2EB]/80 transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setIsExportOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-l from-[#C8A45D] to-[#DFC07D] hover:brightness-110 text-[#08090D] font-extrabold text-xs sm:text-sm shadow-md shadow-[#C8A45D]/15 transition active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span>تصدير MP4</span>
            </button>
          </div>
        </div>
      </header>

      {/* مساحة العمل الرئيسية */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-3 sm:p-5">
        {/* العمود الأول: شاشة العرض + الشريط المرئي للمشاهد */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="bg-[#0D1017] border border-white/10 rounded-2xl p-3 sm:p-4 flex-1 flex flex-col justify-between">
            <CanvasStage />
          </div>

          {/* الشريط الزمني المصغّر للمشاهد (سريع ومريح للمس) */}
          <div className="bg-[#11131A] border border-white/10 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5F2EB]/80">
                الخط الزمني للمشاهد ({project.scenes.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  addScene();
                  setMode('studio');
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#C8A45D]/20 text-[11px] font-semibold text-[#C8A45D] transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة مشهد</span>
              </button>
            </div>

            <div className="flex items-stretch gap-1.5 overflow-x-auto pb-1">
              {project.scenes.map((scene, idx) => {
                const isSelected = scene.id === selectedSceneId;
                const isCurrentPlaying = isPlaying && scene.id === playingSceneId;
                const widthPercent = Math.max(
                  14,
                  Math.round((scene.durationMs / totalDurationMs) * 100)
                );

                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      selectScene(scene.id);
                    }}
                    style={{ minWidth: `${Math.max(105, widthPercent * 2.2)}px` }}
                    className={`flex-1 text-right p-2 rounded-xl border transition shrink-0 ${
                      isCurrentPlaying
                        ? 'bg-[#C8A45D]/25 border-[#C8A45D] shadow-sm'
                        : isSelected
                          ? 'bg-[#C8A45D]/15 border-[#C8A45D]/70'
                          : 'bg-[#08090D] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-[#C8A45D]">
                        {idx + 1}. {scene.title}
                      </span>
                      <span className="text-[10px] font-mono text-[#F5F2EB]/45" dir="ltr">
                        {(scene.durationMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <p className="text-[11px] text-[#F5F2EB]/65 truncate mt-1">
                      {scene.texts[0]?.content.split('\n')[0] || '...'}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* العمود الثاني: لوحة التحكم (الوضع الذكي أو وضع الاستوديو) */}
        <aside className="lg:col-span-5 lg:max-h-[calc(100vh-92px)] lg:overflow-y-auto lg:pl-1">
          {mode === 'smart' ? <SmartModePanel /> : <StudioModePanel />}
        </aside>
      </main>

      {/* نافذة التصدير */}
      <ExportModal isOpen={isExportOpen} onClose={() => setIsExportOpen(false)} />
    </div>
  );
}

export default App;
