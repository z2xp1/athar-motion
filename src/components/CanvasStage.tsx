import React, { useEffect, useMemo, useRef } from 'react';
import { Monitor, Pause, Play, RotateCcw, Smartphone, Square } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { preloadProjectImages, renderProjectFrame } from '../engine/renderer';
import { getTotalDurationMs, useStudioStore } from '../store/useStudioStore';
import { AspectRatio, getCanvasDimensions } from '../types/project';

function formatTime(ms: number): string {
  const safe = Math.max(0, ms);
  const totalSec = Math.floor(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const CanvasStage: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const project = useStudioStore((s) => s.project);
  const currentTimeMs = useStudioStore((s) => s.currentTimeMs);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const setCurrentTimeMs = useStudioStore((s) => s.setCurrentTimeMs);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const updateProjectMeta = useStudioStore((s) => s.updateProjectMeta);

  const totalDurationMs = useMemo(
    () => Math.max(1000, getTotalDurationMs(project.scenes)),
    [project.scenes]
  );

  const dims = useMemo(
    () => getCanvasDimensions(project.aspectRatio),
    [project.aspectRatio]
  );

  // حساب نسب بداية كل مشهد لرسم الفواصل على شريط الوقت
  const sceneMarkers = useMemo(() => {
    const markers: number[] = [];
    let acc = 0;
    for (let i = 0; i < project.scenes.length - 1; i++) {
      acc += Math.max(500, project.scenes[i].durationMs);
      markers.push((acc / totalDurationMs) * 100);
    }
    return markers;
  }, [project.scenes, totalDurationMs]);

  // تحديث المؤثرات الصوتية لحظياً أثناء التشغيل إذا عدّل المستخدم الصدى أو العمق
  useEffect(() => {
    if (project.audio && isPlaying) {
      audioEngine.updateLiveEffects(project.audio);
    }
  }, [project.audio, isPlaying]);

  // رسم الإطار الثابت عند التعديل أو تحريك شريط الوقت، وتحديثه فور تحميل الصور والخطوط
  useEffect(() => {
    if (isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    renderProjectFrame(ctx, project, currentTimeMs);

    void preloadProjectImages(project).then(() => {
      if (!cancelled && canvasRef.current) {
        const c = canvasRef.current.getContext('2d');
        if (c) renderProjectFrame(c, useStudioStore.getState().project, useStudioStore.getState().currentTimeMs);
      }
    });

    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled && canvasRef.current) {
          const c = canvasRef.current.getContext('2d');
          if (c) renderProjectFrame(c, useStudioStore.getState().project, useStudioStore.getState().currentTimeMs);
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [project, currentTimeMs, isPlaying]);

  // حلقة التشغيل السلسة (60 إطار/ثانية) المتزامنة بدقة مع محرك الصوت
  useEffect(() => {
    if (!isPlaying) {
      audioEngine.stop();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    let cancelled = false;
    const stateAtStart = useStudioStore.getState();
    const total = Math.max(1000, getTotalDurationMs(stateAtStart.project.scenes));
    let startTimeMs = stateAtStart.currentTimeMs;
    if (startTimeMs >= total - 80) {
      startTimeMs = 0;
      setCurrentTimeMs(0);
    }

    const startPlayback = async () => {
      const currentProj = useStudioStore.getState().project;
      if (currentProj.audio) {
        await audioEngine.ensureLoaded(currentProj.audio.fileUrl);
        if (cancelled) return;
        audioEngine.start(startTimeMs, currentProj.audio);
      }

      const wallStart = performance.now();

      const tick = (now: number) => {
        if (cancelled) return;
        const st = useStudioStore.getState();
        if (!st.isPlaying) return;

        const dur = Math.max(1000, getTotalDurationMs(st.project.scenes));
        const audioClockMs = audioEngine.getSyncedTimeMs();
        const nextMs =
          audioClockMs !== null ? audioClockMs : startTimeMs + (now - wallStart);

        if (nextMs >= dur) {
          const ctx = canvasRef.current?.getContext('2d');
          if (ctx) renderProjectFrame(ctx, st.project, dur - 1);
          setCurrentTimeMs(0);
          setIsPlaying(false);
          audioEngine.stop();
          return;
        }

        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          renderProjectFrame(ctx, st.project, nextMs);
        }
        setCurrentTimeMs(nextMs);
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    };

    void startPlayback();

    return () => {
      cancelled = true;
      audioEngine.stop();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, setCurrentTimeMs, setIsPlaying]);

  const handleTogglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  const handleRestart = () => {
    setIsPlaying(false);
    setCurrentTimeMs(0);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (isPlaying) setIsPlaying(false);
    setCurrentTimeMs(val);
  };

  const ratios: Array<{ id: AspectRatio; label: string; icon: React.ReactNode }> = [
    { id: '9:16', label: '9:16 ريلز', icon: <Smartphone className="w-3.5 h-3.5" /> },
    { id: '1:1', label: '1:1 مربع', icon: <Square className="w-3.5 h-3.5" /> },
    { id: '16:9', label: '16:9 عرضي', icon: <Monitor className="w-3.5 h-3.5" /> },
  ];

  // ضبط أبعاد الحاوية لتناسب التابلت والهاتف والشاشات الكبيرة دون قص
  const stageBoxClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[54vh] lg:max-h-[64vh] w-auto'
      : project.aspectRatio === '1:1'
        ? 'aspect-square max-h-[52vh] lg:max-h-[60vh] w-auto'
        : 'aspect-video w-full max-w-[680px]';

  return (
    <div className="flex flex-col items-center justify-between gap-3 w-full h-full">
      {/* شريط اختيار مقاس الشاشة */}
      <div className="flex items-center justify-between w-full max-w-[680px] px-1">
        <div className="flex items-center gap-1.5 bg-[#11131A] p-1 rounded-xl border border-white/10">
          {ratios.map((r) => {
            const active = project.aspectRatio === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => updateProjectMeta({ aspectRatio: r.id })}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-[#C8A45D] text-[#08090D] shadow-sm'
                    : 'text-[#F5F2EB]/70 hover:text-[#F5F2EB] hover:bg-white/5'
                }`}
              >
                {r.icon}
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[#F5F2EB]/50 font-mono" dir="ltr">
          {dims.width}×{dims.height} • {project.fps}fps
        </span>
      </div>

      {/* منصة العرض الرئيسية */}
      <div className="relative flex-1 w-full flex items-center justify-center min-h-[260px]">
        <div
          className={`relative ${stageBoxClass} rounded-2xl overflow-hidden bg-black border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.7)] flex items-center justify-center`}
        >
          <canvas
            ref={canvasRef}
            width={dims.width}
            height={dims.height}
            onClick={handleTogglePlay}
            className="w-full h-full object-contain cursor-pointer select-none"
          />
        </div>
      </div>

      {/* شريط التحكم بالزمن والتشغيل */}
      <div className="w-full max-w-[680px] bg-[#11131A] border border-white/10 rounded-2xl p-3 space-y-2.5">
        {/* شريط التمرير مع علامات فواصل المشاهد */}
        <div className="relative flex items-center h-6">
          <div className="absolute inset-x-0 h-1.5 bg-white/10 rounded-full pointer-events-none overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-[#C8A45D] to-[#E6C98B]"
              style={{ width: `${Math.min(100, (currentTimeMs / totalDurationMs) * 100)}%` }}
            />
          </div>
          {sceneMarkers.map((pct, idx) => (
            <div
              key={idx}
              className="absolute top-1.5 bottom-1.5 w-0.5 bg-[#08090D] pointer-events-none z-10"
              style={{ right: `${pct}%` }}
            />
          ))}
          <input
            type="range"
            min={0}
            max={totalDurationMs}
            step={20}
            value={Math.min(currentTimeMs, totalDurationMs)}
            onChange={handleScrub}
            className="relative z-20 w-full opacity-90 cursor-pointer"
            aria-label="الخط الزمني للفيديو"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C8A45D] hover:bg-[#d8b56f] text-[#08090D] font-bold text-sm transition active:scale-95"
            >
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{isPlaying ? 'إيقاف' : 'معاينة'}</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              title="إعادة من البداية"
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-[#F5F2EB]/80 transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="text-xs sm:text-sm font-mono text-[#F5F2EB]/80 bg-black/40 px-3 py-1.5 rounded-lg border border-white/5" dir="ltr">
            <span className="text-[#C8A45D]">{formatTime(currentTimeMs)}</span>
            <span className="mx-1.5 text-white/30">/</span>
            <span>{formatTime(totalDurationMs)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
