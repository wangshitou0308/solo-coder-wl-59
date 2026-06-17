import { create } from 'zustand';
import { LoadedFont, VariableAxis, NamedInstance } from '../types/font';

interface FontState {
  loadedFonts: LoadedFont[];
  selectedFontId: string | null;
  activeFontId: string | null;
  axisCoordinates: Record<string, Record<string, number>>;
  axisValues: Record<string, number>;
  comparisonAxisValues: Record<string, number>;
  namedInstances: NamedInstance[];
  comparisonMode: 'off' | 'side-by-side' | 'overlay';
  
  setLoadedFonts: (fonts: LoadedFont[]) => void;
  addFont: (font: LoadedFont) => void;
  removeFont: (fontId: string) => void;
  setSelectedFontId: (id: string | null) => void;
  setActiveFont: (id: string | null) => void;
  getSelectedFont: () => LoadedFont | undefined;
  
  setAxisValue: (fontId: string, axisTag: string, value: number) => void;
  setComparisonAxisValue: (axisTag: string, value: number) => void;
  resetAxis: (fontId: string, axisTag: string) => void;
  resetAllAxes: (fontId: string) => void;
  resetAxisValues: () => void;
  
  applyNamedInstance: (fontId: string, instance: NamedInstance) => void;
  getAxisCoordinates: (fontId: string) => Record<string, number>;
  setComparisonMode: (mode: 'off' | 'side-by-side' | 'overlay') => void;
}

export const useFontStore = create<FontState>((set, get) => ({
  loadedFonts: [],
  selectedFontId: null,
  activeFontId: null,
  axisCoordinates: {},
  axisValues: {},
  comparisonAxisValues: {},
  namedInstances: [],
  comparisonMode: 'off',

  setLoadedFonts: (loadedFonts) => set({ loadedFonts }),

  setActiveFont: (id) => set((state) => {
    const font = state.loadedFonts.find(f => f.id === id);
    return {
      activeFontId: id,
      namedInstances: font?.instances || [],
      axisValues: font?.axes.reduce((acc, axis) => ({
        ...acc,
        [axis.tag]: axis.defaultValue,
      }), {}) || {},
      comparisonAxisValues: font?.axes.reduce((acc, axis) => ({
        ...acc,
        [axis.tag]: axis.defaultValue,
      }), {}) || {},
    };
  }),

  addFont: (font) => set((state) => ({
    loadedFonts: [...state.loadedFonts, font],
    axisCoordinates: {
      ...state.axisCoordinates,
      [font.id]: font.axes.reduce((acc, axis) => ({
        ...acc,
        [axis.tag]: axis.defaultValue,
      }), {}),
    },
  })),

  removeFont: (fontId) => set((state) => ({
    loadedFonts: state.loadedFonts.filter(f => f.id !== fontId),
    selectedFontId: state.selectedFontId === fontId ? null : state.selectedFontId,
    axisCoordinates: Object.fromEntries(
      Object.entries(state.axisCoordinates).filter(([id]) => id !== fontId)
    ),
  })),

  setSelectedFontId: (selectedFontId) => set({ selectedFontId }),

  getSelectedFont: () => get().loadedFonts.find(f => f.id === get().selectedFontId),

  resetAxis: (fontId, axisTag) => {
    const font = get().loadedFonts.find(f => f.id === fontId);
    const axis = font?.axes.find(a => a.tag === axisTag);
    if (!axis) return;
    set((state) => ({
      axisCoordinates: {
        ...state.axisCoordinates,
        [fontId]: {
          ...state.axisCoordinates[fontId],
          [axisTag]: axis.defaultValue,
        },
      },
      axisValues: {
        ...state.axisValues,
        [axisTag]: axis.defaultValue,
      },
    }));
  },

  resetAllAxes: (fontId) => {
    const font = get().loadedFonts.find(f => f.id === fontId);
    if (!font) return;
    const defaultValues = font.axes.reduce((acc, axis) => ({
      ...acc,
      [axis.tag]: axis.defaultValue,
    }), {});
    set((state) => ({
      axisCoordinates: {
        ...state.axisCoordinates,
        [fontId]: defaultValues,
      },
      axisValues: defaultValues,
      comparisonAxisValues: defaultValues,
    }));
  },

  resetAxisValues: () => {
    const { activeFontId, loadedFonts } = get();
    const font = loadedFonts.find(f => f.id === activeFontId);
    if (!font) return;
    const defaultValues = font.axes.reduce((acc, axis) => ({
      ...acc,
      [axis.tag]: axis.defaultValue,
    }), {});
    set({
      axisValues: defaultValues,
      comparisonAxisValues: defaultValues,
    });
  },

  setComparisonAxisValue: (axisTag, value) => set((state) => ({
    comparisonAxisValues: {
      ...state.comparisonAxisValues,
      [axisTag]: value,
    },
  })),

  setComparisonMode: (mode) => set({ comparisonMode: mode }),

  applyNamedInstance: (fontId, instance) => set((state) => ({
    axisCoordinates: {
      ...state.axisCoordinates,
      [fontId]: { ...instance.coordinates },
    },
    axisValues: { ...instance.coordinates },
  })),

  setAxisValue: (fontId, axisTag, value) => set((state) => ({
    axisCoordinates: {
      ...state.axisCoordinates,
      [fontId]: {
        ...state.axisCoordinates[fontId],
        [axisTag]: value,
      },
    },
    axisValues: {
      ...state.axisValues,
      [axisTag]: value,
    },
  })),

  getAxisCoordinates: (fontId) => get().axisCoordinates[fontId] || {},
}));
