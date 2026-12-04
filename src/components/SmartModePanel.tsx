import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Image,
  Key,
  Loader2,
  Music,
  RefreshCw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import { AI_MOOD_THEMES, generateScenesWithAI } from '../ai/motionDirector';
import { audioEngine, suggestSceneDurationsFromAudio } from '../audio/audioEngine';
import { createId, useStudioStore } from '../store/useStudioStore';
import { AIMoodPreset } from '../types/project';

interface AttachedImage {
  id: string;
  name: string;
  url: string;
}

function formatDurationShort(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const SmartModePanel: React.FC = () => {
  const project = useStudioStore((s) => s.project);
  const replaceAllScenes = useStudioStore((s) => s.replaceAllScenes);
  const setAudioTrack = useStudioStore((s) => s.setAudioTrack);
  const updateAudioTrack = useStudioStore((s) => s.updateAudioTrack);
  const syncScenesToAudio = useStudioStore((s) => s.syncScenesToAudio);
  const setIsPlaying = useStudioStore((s) => s.setIsPlaying);
  const setCurrentTimeMs = useStudioStore((s) => s.setCurrentTimeMs);

  const [script, setScript] = useState<string>(() =>
    project.scenes
      .map((s) => s.texts[0]?.content ?? '')
      .filter(Boolean)
      .join('\n\n')
  );
  const [mood, setMood] = useState<AIMoodPreset>('dark-documentary');
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>([]);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>(() => audioEngine.getPeaks());

  const [showCloudAI, setShowCloudAI] = useState(false);
  const [customDirection, setCustomDirection] = useState('');
  const [apiKey, setApiKey] = useState<string>(() => {
    try {
      return localStorage.getItem('athar_gemini_key') ?? '';
    } catch {
      return '';
    }
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const imagesInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      if (apiKey.trim()) {
        localStorage.setItem('athar_gemini_key', apiKey.trim());
      } else {
        localStorage.removeItem('athar_gemini_key');
      }
    } catch {
      // تجاهل في حال تقييد التخزين المحلي
    }
  }, [apiKey]);

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setIsLoadingAudio(true);
    setIsPlaying(false);

    try {
      const decoded = await audioEngine.decodeAudioFile(file);
      setWaveformPeaks(decoded.peaks);
      setAudioTrack({
        id: createId('aud'),
        name: file.name,
        fileUrl: decoded.fileUrl,
        durationMs: decoded.durationMs,
        volume: 1,
        reverbMix: 0.25,
        reverbDecaySec: 2.2,
        bassBoostDb: 2,
        trimStartMs: 0,
      });
      setStatusMessage(
        `تم تجهيز الصوت بنجاح (${formatDurationShort(decoded.durationMs)}). يمكنك الآن مزامنة المشاهد معه بضغطة زر.`
      );
    } catch {
      setErrorMessage(
        'تعذّر قراءة هذا الملف الصوتي. تأكدي أنه ملف صوتي سليم (MP3 أو WAV أو M4A أو OGG).'
      );
    } finally {
      setIsLoadingAudio(false);
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  const handleRemoveAudio = () => {
    setIsPlaying(false);
    audioEngine.clearAudio();
    setWaveformPeaks([]);
    setAudioTrack(null);
    setStatusMessage('تمت إزالة الملف الصوتي.');
  };

  const handleSmartAudioPauseSync = () => {
    const buf = audioEngine.getBuffer();
    if (!buf || !project.audio || project.scenes.length === 0) return;

    const durations = suggestSceneDurationsFromAudio(
      buf,
      project.scenes.length,
      project.audio.trimStartMs
    );
    const updated = project.scenes.map((scene, i) => ({
      ...scene,
      durationMs: durations[i] ?? scene.durationMs,
    }));
    setIsPlaying(false);
    replaceAllScenes(updated);
    setStatusMessage('تمت مزامنة انتقالات المشاهد تلقائياً مع وقفات الإلقاء الصوتي.');
  };

  const handleProportionalAudioSync = () => {
    setIsPlaying(false);
    syncScenesToAudio();
    setStatusMessage('تم توزيع مدة المشاهد تلقائياً وفق طول كل نص مع مدة الصوت الكاملة.');
  };

  const handleImagesUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const added: AttachedImage[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith('image/')) continue;
      added.push({
        id: createId('img'),
        name: f.name,
        url: URL.createObjectURL(f),
      });
    }

    if (added.length > 0) {
      setAttachedImages((prev) => [...prev, ...added]);
      setStatusMessage(`تم إرفاق ${added.length} صورة وستُوزَّع تلقائياً على المشاهد عند الإخراج.`);
    }
    if (imagesInputRef.current) imagesInputRef.current.value = '';
  };

  const handleRemoveImage = (id: string) => {
    setAttachedImages((prev) => prev.filter((img) => img.id !== id));
  };

  const handleGenerate = async () => {
    if (!script.trim()) {
      setErrorMessage('اكتبي النص أو الأبيات أولاً ليقوم المخرج الذكي ببناء المشاهد.');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsGenerating(true);
    setIsPlaying(false);

    try {
      const usableAudioMs = project.audio
        ? Math.max(1500, project.audio.durationMs - project.audio.trimStartMs)
        : undefined;

      const existingImages =
        attachedImages.length > 0
          ? attachedImages.map((i) => i.url)
          : project.scenes.map((s) => s.background.imageUrl ?? '').filter(Boolean);

      const result = await generateScenesWithAI({
        script,
        mood,
        totalAudioDurationMs: usableAudioMs,
        customDirection,
        apiKey,
        existingImages,
      });

      if (result.scenes.length === 0) {
        setErrorMessage('لم يتم العثور على نص كافٍ لإنشاء المشاهد.');
      } else {
        replaceAllScenes(result.scenes);
        setCurrentTimeMs(0);
        setStatusMessage(
          `${result.note} (تم بناء ${result.scenes.length} مشاهد جاهزة للمعاينة).`
        );
      }
    } catch {
      setErrorMessage('حدث خطأ غير متوقع أثناء الإخراج. حاولي مجدداً.');
    } finally {
      setIsGenerating(false);
    }
  };

  const audio = project.audio;

  return (
    <div className="space-y-4 pb-6">
      {/* رسائل الحالة والتنبيه */}
      {statusMessage && (
        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#C8A45D]/15 border border-[#C8A45D]/35 text-xs text-[#F5F2EB]">
          <CheckCircle2 className="w-4 h-4 text-[#C8A45D] shrink-0 mt-0.5" />
          <span className="leading-relaxed">{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-200 leading-relaxed">
          {errorMessage}
        </div>
      )}

      {/* الخطوة 1: النص والصور */}
      <section className="bg-[#11131A] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#C8A45D]/20 text-[#C8A45D] text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h2 className="text-sm font-bold text-[#F5F2EB]">النص والصور الخلفية</h2>
          </div>
          <span className="text-[11px] text-[#F5F2EB]/45">افصلي كل مشهد بسطر فارغ</span>
        </div>

        <textarea
          value={script}
          onChange={(e) => setScript(e.target.value)}
          rows={5}
          placeholder="الصقي النص أو الأبيات هنا...&#10;&#10;اتركي سطراً فارغاً بين كل فكرة وأخرى ليتولى المخرج الذكي تقسيمها وإخراجها بحركات سينمائية."
          className="w-full rounded-xl bg-[#08090D] border border-white/10 focus:border-[#C8A45D]/70 focus:outline-none p-3 text-sm text-[#F5F2EB] placeholder:text-[#F5F2EB]/30 leading-relaxed resize-y"
        />

        {/* إرفاق صور اختيارية */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => imagesInputRef.current?.click()}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#F5F2EB]/85 transition"
            >
              <Image className="w-4 h-4 text-[#C8A45D]" />
              <span>إرفاق صور للخلفيات (اختياري)</span>
            </button>

            {attachedImages.length > 0 && (
              <button
                type="button"
                onClick={() => setAttachedImages([])}
                className="text-[11px] text-red-300/80 hover:text-red-300"
              >
                مسح الصور ({attachedImages.length})
              </button>
            )}
          </div>

          <input
            ref={imagesInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleImagesUpload}
            className="hidden"
          />

          {attachedImages.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto py-1">
              {attachedImages.map((img, idx) => (
                <div
                  key={img.id}
                  className="relative w-14 h-14 rounded-lg overflow-hidden border border-white/15 shrink-0 group"
                >
                  <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                  <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/75 text-[10px] text-[#C8A45D]">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(img.id)}
                    title="حذف الصورة"
                    className="absolute top-0.5 left-0.5 p-0.5 rounded bg-black/75 text-red-300 hover:bg-red-500/80 hover:text-white"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* الخطوة 2: استوديو الصوت والصدى والمزامنة */}
      <section className="bg-[#11131A] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-[#C8A45D]/20 text-[#C8A45D] text-xs font-bold flex items-center justify-center">
              2
            </span>
            <h2 className="text-sm font-bold text-[#F5F2EB]">الصوت والصدى السينمائي</h2>
          </div>
          <span className="text-[11px] text-[#F5F2EB]/45">MP3 • WAV • M4A • OGG</span>
        </div>

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.webm"
          onChange={handleAudioUpload}
          className="hidden"
        />

        {!audio ? (
          <button
            type="button"
            disabled={isLoadingAudio}
            onClick={() => audioInputRef.current?.click()}
            className="w-full flex flex-col items-center justify-center gap-2 py-5 px-4 rounded-xl border border-dashed border-white/20 hover:border-[#C8A45D]/70 bg-[#08090D]/60 hover:bg-[#C8A45D]/5 transition"
          >
            {isLoadingAudio ? (
              <Loader2 className="w-6 h-6 text-[#C8A45D] animate-spin" />
            ) : (
              <Upload className="w-6 h-6 text-[#C8A45D]" />
            )}
            <span className="text-xs font-medium text-[#F5F2EB]/85">
              {isLoadingAudio
                ? 'جاري تحليل الملف الصوتي واستخراج الموجة...'
                : 'اضغطي لإرفاق التسجيل الصوتي أو الهمهمات'}
            </span>
          </button>
        ) : (
          <div className="space-y-3">
            {/* بطاقة الملف الصوتي */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#08090D] border border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#C8A45D]/15 text-[#C8A45D] flex items-center justify-center shrink-0">
                  <Music className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F5F2EB] truncate">{audio.name}</p>
                  <p className="text-[11px] text-[#F5F2EB]/50 font-mono" dir="ltr">
                    {formatDurationShort(audio.durationMs)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-[#F5F2EB]/80"
                >
                  تغيير
                </button>
                <button
                  type="button"
                  onClick={handleRemoveAudio}
                  title="إزالة الصوت"
                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* رسم الموجة الصوتية */}
            {waveformPeaks.length > 0 && (
              <div className="h-12 px-2 py-1.5 rounded-xl bg-[#08090D] border border-white/5 flex items-center gap-[2px] overflow-hidden">
                {waveformPeaks.map((pk, idx) => (
                  <div
                    key={idx}
                    className="flex-1 rounded-full bg-gradient-to-t from-[#C8A45D]/40 to-[#C8A45D]"
                    style={{ height: `${Math.max(12, Math.round(pk * 100))}%` }}
                  />
                ))}
              </div>
            )}

            {/* أزرار المزامنة التلقائية */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSmartAudioPauseSync}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-[#C8A45D]/15 hover:bg-[#C8A45D]/25 border border-[#C8A45D]/35 text-[11px] font-semibold text-[#F5F2EB] transition"
              >
                <Wand2 className="w-3.5 h-3.5 text-[#C8A45D]" />
                <span>مزامنة مع وقفات الصوت</span>
              </button>

              <button
                type="button"
                onClick={handleProportionalAudioSync}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium text-[#F5F2EB]/85 transition"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#C8A45D]" />
                <span>توزيع حسب طول النص</span>
              </button>
            </div>

            {/* فلاتر الاستوديو: الصدى، العمق، الصوت، وقص البداية */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#F5F2EB]/75">
                  <span className="flex items-center gap-1">
                    <Sliders className="w-3 h-3 text-[#C8A45D]" />
                    الصدى السينمائي
                  </span>
                  <span className="font-mono text-[#C8A45D]">
                    {Math.round(audio.reverbMix * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audio.reverbMix}
                  onChange={(e) => updateAudioTrack({ reverbMix: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#F5F2EB]/75">
                  <span>عمق القاعة (الصدى)</span>
                  <span className="font-mono text-[#C8A45D]">{audio.reverbDecaySec.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={4.2}
                  step={0.2}
                  value={audio.reverbDecaySec}
                  onChange={(e) => updateAudioTrack({ reverbDecaySec: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#F5F2EB]/75">
                  <span>تضخيم عمق الصوت</span>
                  <span className="font-mono text-[#C8A45D]">+{audio.bassBoostDb}dB</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  step={1}
                  value={audio.bassBoostDb}
                  onChange={(e) => updateAudioTrack({ bassBoostDb: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between text-[11px] text-[#F5F2EB]/75">
                  <span className="flex items-center gap-1">
                    <Volume2 className="w-3 h-3 text-[#C8A45D]" />
                    مستوى الصوت
                  </span>
                  <span className="font-mono text-[#C8A45D]">{Math.round(audio.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={audio.volume}
                  onChange={(e) => updateAudioTrack({ volume: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            </div>
          </div>
        )}
      </section>

      {/* الخطوة 3: المزاج البصري والمخرج الذكي */}
      <section className="bg-[#11131A] border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-[#C8A45D]/20 text-[#C8A45D] text-xs font-bold flex items-center justify-center">
            3
          </span>
          <h2 className="text-sm font-bold text-[#F5F2EB]">اختر الهوية والمزاج الإخراجي</h2>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {Object.values(AI_MOOD_THEMES).map((theme) => {
            const active = mood === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setMood(theme.id)}
                className={`text-right p-3 rounded-xl border transition ${
                  active
                    ? 'bg-[#C8A45D]/15 border-[#C8A45D] shadow-sm'
                    : 'bg-[#08090D]/70 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-[#F5F2EB]">{theme.label}</span>
                  <span
                    className="w-3 h-3 rounded-full border border-white/20"
                    style={{ backgroundColor: theme.accentColor }}
                  />
                </div>
                <p className="text-[11px] text-[#F5F2EB]/55 leading-snug">{theme.description}</p>
              </button>
            );
          })}
        </div>

        {/* إعدادات اختيارية للربط السحابي بـ Gemini AI */}
        <div className="rounded-xl bg-[#08090D]/60 border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowCloudAI((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2.5 text-xs text-[#F5F2EB]/75 hover:text-[#F5F2EB]"
          >
            <span className="flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-[#C8A45D]" />
              توجيه مخصص عبر Gemini AI (اختياري)
            </span>
            {showCloudAI ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showCloudAI && (
            <div className="px-3 pb-3 space-y-2.5 border-t border-white/5 pt-2.5">
              <input
                type="text"
                value={customDirection}
                onChange={(e) => setCustomDirection(e.target.value)}
                placeholder="صف الإخراج المطلوب (مثلاً: بداية هادئة ثم تسارع في الخاتمة)"
                className="w-full rounded-lg bg-[#11131A] border border-white/10 px-3 py-2 text-xs text-[#F5F2EB] placeholder:text-[#F5F2EB]/35 focus:border-[#C8A45D] focus:outline-none"
              />
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="مفتاح Gemini API (يُحفظ محلياً في جهازك فقط)"
                dir="ltr"
                className="w-full rounded-lg bg-[#11131A] border border-white/10 px-3 py-2 text-xs text-[#F5F2EB] placeholder:text-[#F5F2EB]/35 focus:border-[#C8A45D] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* زر الإخراج الرئيسي */}
        <button
          type="button"
          disabled={isGenerating}
          onClick={handleGenerate}
          className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-l from-[#C8A45D] to-[#DFC07D] hover:brightness-110 disabled:opacity-60 text-[#08090D] font-extrabold text-sm shadow-lg shadow-[#C8A45D]/15 transition active:scale-[0.99]"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري إخراج المشاهد...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>أخرج الفيديو تلقائياً بالذكاء الاصطناعي</span>
            </>
          )}
        </button>
      </section>
    </div>
  );
};
