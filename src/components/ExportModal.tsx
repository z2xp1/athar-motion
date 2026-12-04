import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  X,
} from 'lucide-react';
import {
  ExportProgress,
  downloadMp4Blob,
  exportProjectToMp4,
} from '../export/mp4Exporter';
import { getTotalDurationMs, useStudioStore } from '../store/useStudioStore';
import { getCanvasDimensions } from '../types/project';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose }) => {
  const project = useStudioStore((s) => s.project);
  const updateProjectMeta = useStudioStore((s) => s.updateProjectMeta);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);

  const [quality, setQuality] = useState<'1080p' | '720p'>('1080p');
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportedBlob, setExportedBlob] = useState<Blob | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const totalSec = useMemo(
    () => (Math.max(1000, getTotalDurationMs(project.scenes)) / 1000).toFixed(1),
    [project.scenes]
  );

  const dims = useMemo(() => {
    const base = getCanvasDimensions(project.aspectRatio);
    const scale = quality === '720p' ? 720 / 1080 : 1;
    return {
      width: Math.floor((base.width * scale) / 2) * 2,
      height: Math.floor((base.height * scale) / 2) * 2,
    };
  }, [project.aspectRatio, quality]);

  if (!isOpen) return null;

  const handleStartExport = async () => {
    setIsPlaying(false);
    setErrorMsg(null);
    setExportedBlob(null);
    setIsExporting(true);
    setProgress({
      phase: 'preparing',
      percent: 1,
      message: 'جاري تهيئة محرك التصدير...',
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const latestProject = useStudioStore.getState().project;
      const blob = await exportProjectToMp4(latestProject, {
        quality,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      setExportedBlob(blob);
      downloadMp4Blob(blob, latestProject.name);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر تصدير الفيديو.';
      setErrorMsg(msg);
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (isExporting && abortRef.current) {
      abortRef.current.abort();
      return;
    }
    setErrorMsg(null);
    setProgress(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#11131A] border border-white/15 shadow-2xl overflow-hidden">
        {/* رأس النافذة */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C8A45D]/15 text-[#C8A45D] flex items-center justify-center">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#F5F2EB]">تصدير الفيديو (MP4 قياسي)</h2>
              <p className="text-[11px] text-[#F5F2EB]/55">
                متوافق مع CapCut وكافة منصات النشر بمدة سليمة 100%
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleCancel}
            className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-30 text-[#F5F2EB]/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* المحتوى */}
        <div className="p-5 space-y-4">
          {/* اسم المشروع والتوقيع */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-[#F5F2EB]/65">اسم الملف</span>
              <input
                type="text"
                disabled={isExporting}
                value={project.name}
                onChange={(e) => updateProjectMeta({ name: e.target.value })}
                className="w-full rounded-xl bg-[#08090D] border border-white/10 px-3 py-2 text-xs text-[#F5F2EB] focus:border-[#C8A45D] focus:outline-none"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[#F5F2EB]/65">التوقيع (اتركه فارغاً لإخفائه)</span>
              <input
                type="text"
                disabled={isExporting}
                value={project.watermarkText}
                onChange={(e) => updateProjectMeta({ watermarkText: e.target.value })}
                placeholder="بدون توقيع"
                className="w-full rounded-xl bg-[#08090D] border border-white/10 px-3 py-2 text-xs text-[#F5F2EB] focus:border-[#C8A45D] focus:outline-none"
              />
            </label>
          </div>

          {/* اختيار الدقة ومعدل الإطارات */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="text-[11px] text-[#F5F2EB]/65 block">دقة الفيديو</span>
              <div className="grid grid-cols-2 gap-1.5 bg-[#08090D] p-1 rounded-xl border border-white/10">
                {(['1080p', '720p'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setQuality(q)}
                    className={`py-1.5 rounded-lg text-xs font-bold transition ${
                      quality === q
                        ? 'bg-[#C8A45D] text-[#08090D]'
                        : 'text-[#F5F2EB]/70 hover:text-[#F5F2EB]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-[#F5F2EB]/65 block">معدل الإطارات</span>
              <div className="grid grid-cols-2 gap-1.5 bg-[#08090D] p-1 rounded-xl border border-white/10">
                {([30, 60] as const).map((fpsVal) => (
                  <button
                    key={fpsVal}
                    type="button"
                    disabled={isExporting}
                    onClick={() => updateProjectMeta({ fps: fpsVal })}
                    className={`py-1.5 rounded-lg text-xs font-bold transition ${
                      project.fps === fpsVal
                        ? 'bg-[#C8A45D] text-[#08090D]'
                        : 'text-[#F5F2EB]/70 hover:text-[#F5F2EB]'
                    }`}
                  >
                    {fpsVal}fps
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ملخص سريع لمواصفات الملف */}
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#08090D] border border-white/5 text-xs text-[#F5F2EB]/70">
            <span>المدة: <strong className="text-[#C8A45D] font-mono">{totalSec}s</strong></span>
            <span>الأبعاد: <strong className="text-[#F5F2EB] font-mono" dir="ltr">{dims.width}×{dims.height}</strong></span>
            <span>الصوت: <strong className="text-[#F5F2EB]">{project.audio ? 'مُدمج' : 'صامت'}</strong></span>
          </div>

          {/* شريط التقدم أثناء التصدير */}
          {isExporting && progress && (
            <div className="space-y-2 p-3.5 rounded-xl bg-[#08090D] border border-[#C8A45D]/30">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-[#F5F2EB]">
                  <Loader2 className="w-4 h-4 text-[#C8A45D] animate-spin" />
                  {progress.message}
                </span>
                <span className="font-mono font-bold text-[#C8A45D]">{progress.percent}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-[#C8A45D] to-[#E6C98B] transition-all duration-150"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* رسالة النجاح */}
          {exportedBlob && !isExporting && (
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                تم تصدير الفيديو وتنزيله بنجاح!
              </span>
              <button
                type="button"
                onClick={() => downloadMp4Blob(exportedBlob, project.name)}
                className="underline font-bold text-emerald-300 shrink-0"
              >
                تنزيل مجدداً
              </button>
            </div>
          )}

          {/* رسالة الخطأ */}
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-200 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* الأزرار السفلية */}
        <div className="flex items-center gap-2.5 px-5 py-4 bg-[#0B0D13] border-t border-white/10">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#F5F2EB]/80 transition"
          >
            {isExporting ? 'إلغاء التصدير' : 'إغلاق'}
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleStartExport}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-l from-[#C8A45D] to-[#DFC07D] hover:brightness-110 disabled:opacity-50 text-[#08090D] font-extrabold text-sm transition"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري التصدير...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>بدء التصدير وتحميل MP4</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
