import { create } from 'zustand';
import {
  AudioTrack,
  MediaBackground,
  MotionProject,
  Scene,
  TextLayer,
} from '../types/project';

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getTotalDurationMs(scenes: Scene[]): number {
  return scenes.reduce((sum, s) => sum + Math.max(500, s.durationMs), 0);
}

export function getSceneStartTimeMs(scenes: Scene[], sceneId: string): number {
  let acc = 0;
  for (const s of scenes) {
    if (s.id === sceneId) return acc;
    acc += Math.max(500, s.durationMs);
  }
  return 0;
}

export function createDefaultScene(index: number, overrides?: Partial<Scene>): Scene {
  return {
    id: createId('scene'),
    title: `المشهد ${index + 1}`,
    durationMs: 4000,
    background: {
      type: 'gradient',
      colorA: '#0B0D14',
      colorB: '#1A1612',
      dimOpacity: 0.45,
      blurPx: 0,
      cameraMotion: 'slow-push-in',
    },
    texts: [
      {
        id: createId('txt'),
        content: 'اكتب نص المشهد هنا\nليظهر بإخراج سينمائي سلس',
        fontFamily: 'Amiri',
        fontSize: 64,
        color: '#F5F2EB',
        accentColor: '#C8A45D',
        align: 'center',
        x: 50,
        y: 50,
        lineHeight: 1.55,
        animationIn: 'mask-reveal-up',
        animationDurationMs: 1100,
        glowIntensity: 0.35,
      },
    ],
    transitionOut: 'smooth-dissolve',
    transitionDurationMs: 650,
    particles: 'dust',
    ...overrides,
  };
}

function createInitialProject(): MotionProject {
  const scene1 = createDefaultScene(0, {
    title: 'الافتتاحية',
    durationMs: 4000,
    background: {
      type: 'gradient',
      colorA: '#08090D',
      colorB: '#1E1912',
      dimOpacity: 0.35,
      blurPx: 0,
      cameraMotion: 'slow-push-in',
    },
    texts: [
      {
        id: createId('txt'),
        content: 'لِكُلِّ فِكرَةٍ صَدًى\nيَبقَى أَثَرُهُ فِي الذَّاكِرَة',
        fontFamily: 'Amiri',
        fontSize: 72,
        color: '#F5F2EB',
        accentColor: '#C8A45D',
        align: 'center',
        x: 50,
        y: 50,
        lineHeight: 1.6,
        animationIn: 'mask-reveal-up',
        animationDurationMs: 1200,
        glowIntensity: 0.45,
      },
    ],
    transitionOut: 'cinematic-zoom',
    transitionDurationMs: 700,
    particles: 'dust',
  });

  const scene2 = createDefaultScene(1, {
    title: 'الجوهر',
    durationMs: 4200,
    background: {
      type: 'gradient',
      colorA: '#121016',
      colorB: '#221A14',
      dimOpacity: 0.4,
      blurPx: 0,
      cameraMotion: 'gentle-pan',
    },
    texts: [
      {
        id: createId('txt'),
        content: 'حرّك كلماتك بذكاء\nوبسلاسة تُغنيك عن التعقيد',
        fontFamily: 'Cairo',
        fontSize: 60,
        color: '#F5F2EB',
        accentColor: '#C8A45D',
        align: 'center',
        x: 50,
        y: 50,
        lineHeight: 1.55,
        animationIn: 'word-by-word',
        animationDurationMs: 1800,
        glowIntensity: 0.3,
      },
    ],
    transitionOut: 'depth-blur',
    transitionDurationMs: 650,
    particles: 'embers',
  });

  const scene3 = createDefaultScene(2, {
    title: 'الخاتمة',
    durationMs: 3800,
    background: {
      type: 'gradient',
      colorA: '#090A0F',
      colorB: '#19140E',
      dimOpacity: 0.35,
      blurPx: 0,
      cameraMotion: 'slow-pull-out',
    },
    texts: [
      {
        id: createId('txt'),
        content: 'أَثَر\nاستوديو الموشن الذكي',
        fontFamily: 'Reem Kufi',
        fontSize: 68,
        color: '#C8A45D',
        accentColor: '#F5F2EB',
        align: 'center',
        x: 50,
        y: 50,
        lineHeight: 1.6,
        animationIn: 'scale-drift',
        animationDurationMs: 1200,
        glowIntensity: 0.55,
      },
    ],
    transitionOut: 'none',
    transitionDurationMs: 0,
    particles: 'stars',
  });

  return {
    id: createId('proj'),
    name: 'مشروع أثر الأول',
    aspectRatio: '9:16',
    fps: 30,
    scenes: [scene1, scene2, scene3],
    audio: null,
    watermarkText: 'ATHAR',
    updatedAt: Date.now(),
  };
}

interface StudioState {
  project: MotionProject;
  selectedSceneId: string;
  currentTimeMs: number;
  isPlaying: boolean;
  mode: 'smart' | 'studio';
  past: MotionProject[];
  future: MotionProject[];

  setMode: (mode: 'smart' | 'studio') => void;
  selectScene: (sceneId: string) => void;
  setCurrentTimeMs: (ms: number) => void;
  setIsPlaying: (playing: boolean) => void;
  loadProject: (project: MotionProject) => void;
  resetProject: () => void;

  updateProjectMeta: (
    partial: Partial<Pick<MotionProject, 'name' | 'aspectRatio' | 'fps' | 'watermarkText'>>
  ) => void;

  addScene: (overrides?: Partial<Scene>) => void;
  updateScene: (sceneId: string, partial: Partial<Scene>) => void;
  updateSceneBackground: (sceneId: string, partial: Partial<MediaBackground>) => void;
  updatePrimaryText: (sceneId: string, partial: Partial<TextLayer>) => void;
  duplicateScene: (sceneId: string) => void;
  deleteScene: (sceneId: string) => void;
  moveScene: (sceneId: string, direction: 'up' | 'down') => void;
  replaceAllScenes: (scenes: Scene[]) => void;

  setAudioTrack: (audio: AudioTrack | null) => void;
  updateAudioTrack: (partial: Partial<AudioTrack>) => void;
  syncScenesToAudio: () => void;

  undo: () => void;
  redo: () => void;
}

const initialProject = createInitialProject();

function pushHistory(state: StudioState, nextProject: MotionProject) {
  const past = [...state.past.slice(-24), state.project];
  return {
    project: { ...nextProject, updatedAt: Date.now() },
    past,
    future: [],
  };
}

export const useStudioStore = create<StudioState>((set) => ({
  project: initialProject,
  selectedSceneId: initialProject.scenes[0].id,
  currentTimeMs: 0,
  isPlaying: false,
  mode: 'smart',
  past: [],
  future: [],

  setMode: (mode) => set({ mode }),

  selectScene: (sceneId) =>
    set((state) => ({
      selectedSceneId: sceneId,
      currentTimeMs: getSceneStartTimeMs(state.project.scenes, sceneId),
    })),

  setCurrentTimeMs: (ms) =>
    set((state) => {
      const total = getTotalDurationMs(state.project.scenes);
      const clamped = Math.max(0, Math.min(ms, Math.max(0, total - 1)));
      return { currentTimeMs: clamped };
    }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  loadProject: (project) =>
    set({
      project,
      selectedSceneId: project.scenes[0]?.id ?? '',
      currentTimeMs: 0,
      isPlaying: false,
      past: [],
      future: [],
    }),

  resetProject: () => {
    const fresh = createInitialProject();
    set({
      project: fresh,
      selectedSceneId: fresh.scenes[0].id,
      currentTimeMs: 0,
      isPlaying: false,
      past: [],
      future: [],
    });
  },

  updateProjectMeta: (partial) =>
    set((state) => pushHistory(state, { ...state.project, ...partial })),

  addScene: (overrides) =>
    set((state) => {
      const newScene = createDefaultScene(state.project.scenes.length, overrides);
      const nextProject: MotionProject = {
        ...state.project,
        scenes: [...state.project.scenes, newScene],
      };
      return {
        ...pushHistory(state, nextProject),
        selectedSceneId: newScene.id,
        currentTimeMs: getSceneStartTimeMs(nextProject.scenes, newScene.id),
      };
    }),

  updateScene: (sceneId, partial) =>
    set((state) => {
      const scenes = state.project.scenes.map((s) =>
        s.id === sceneId ? { ...s, ...partial } : s
      );
      return pushHistory(state, { ...state.project, scenes });
    }),

  updateSceneBackground: (sceneId, partial) =>
    set((state) => {
      const scenes = state.project.scenes.map((s) =>
        s.id === sceneId ? { ...s, background: { ...s.background, ...partial } } : s
      );
      return pushHistory(state, { ...state.project, scenes });
    }),

  updatePrimaryText: (sceneId, partial) =>
    set((state) => {
      const scenes = state.project.scenes.map((s) => {
        if (s.id !== sceneId) return s;
        const texts =
          s.texts.length > 0
            ? [{ ...s.texts[0], ...partial }, ...s.texts.slice(1)]
            : [
                {
                  ...createDefaultScene(0).texts[0],
                  ...partial,
                },
              ];
        return { ...s, texts };
      });
      return pushHistory(state, { ...state.project, scenes });
    }),

  duplicateScene: (sceneId) =>
    set((state) => {
      const idx = state.project.scenes.findIndex((s) => s.id === sceneId);
      if (idx === -1) return state;
      const original = state.project.scenes[idx];
      const copy: Scene = {
        ...structuredClone(original),
        id: createId('scene'),
        title: `${original.title} (نسخة)`,
        texts: original.texts.map((t) => ({ ...t, id: createId('txt') })),
      };
      const scenes = [
        ...state.project.scenes.slice(0, idx + 1),
        copy,
        ...state.project.scenes.slice(idx + 1),
      ];
      return {
        ...pushHistory(state, { ...state.project, scenes }),
        selectedSceneId: copy.id,
      };
    }),

  deleteScene: (sceneId) =>
    set((state) => {
      if (state.project.scenes.length <= 1) return state;
      const scenes = state.project.scenes.filter((s) => s.id !== sceneId);
      const nextSelected =
        state.selectedSceneId === sceneId ? scenes[0].id : state.selectedSceneId;
      return {
        ...pushHistory(state, { ...state.project, scenes }),
        selectedSceneId: nextSelected,
        currentTimeMs: 0,
      };
    }),

  moveScene: (sceneId, direction) =>
    set((state) => {
      const idx = state.project.scenes.findIndex((s) => s.id === sceneId);
      if (idx === -1) return state;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= state.project.scenes.length) return state;
      const scenes = [...state.project.scenes];
      const [item] = scenes.splice(idx, 1);
      scenes.splice(targetIdx, 0, item);
      return pushHistory(state, { ...state.project, scenes });
    }),

  replaceAllScenes: (scenes) =>
    set((state) => {
      if (scenes.length === 0) return state;
      return {
        ...pushHistory(state, { ...state.project, scenes }),
        selectedSceneId: scenes[0].id,
        currentTimeMs: 0,
        isPlaying: false,
      };
    }),

  setAudioTrack: (audio) =>
    set((state) => pushHistory(state, { ...state.project, audio })),

  updateAudioTrack: (partial) =>
    set((state) => {
      if (!state.project.audio) return state;
      return pushHistory(state, {
        ...state.project,
        audio: { ...state.project.audio, ...partial },
      });
    }),

  syncScenesToAudio: () =>
    set((state) => {
      const audio = state.project.audio;
      if (!audio || state.project.scenes.length === 0) return state;
      const usableMs = Math.max(1500, audio.durationMs - audio.trimStartMs);
      // توزيع مدة كل مشهد بحسب طول نصه لتكون المزامنة طبيعية ومريحة
      const weights = state.project.scenes.map((s) => {
        const len = s.texts[0]?.content.trim().length ?? 10;
        return Math.max(12, len);
      });
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      const scenes = state.project.scenes.map((s, i) => ({
        ...s,
        durationMs: Math.max(1200, Math.round((weights[i] / totalWeight) * usableMs)),
      }));
      return pushHistory(state, { ...state.project, scenes });
    }),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const past = state.past.slice(0, -1);
      return {
        project: previous,
        past,
        future: [state.project, ...state.future],
        selectedSceneId: previous.scenes[0]?.id ?? '',
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const next = state.future[0];
      const future = state.future.slice(1);
      return {
        project: next,
        past: [...state.past, state.project],
        future,
        selectedSceneId: next.scenes[0]?.id ?? '',
      };
    }),
}));
