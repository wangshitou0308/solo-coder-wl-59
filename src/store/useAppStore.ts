import { create } from 'zustand';
import { Theme, TextSettings, GridSettings } from '../types/project';
import { ToolType, Selection, BooleanOperation } from '../types/glyph';
import { CanvasState, RenderOptions } from '../types/canvas';

interface AppState {
  theme: Theme;
  activeTool: ToolType;
  booleanOperation: BooleanOperation;
  canvasState: CanvasState;
  renderOptions: RenderOptions;
  textSettings: TextSettings;
  gridSettings: GridSettings;
  selection: Selection | null;
  selectedContourIds: string[];
  isDragging: boolean;
  isSpacePressed: boolean;
  undoStack: unknown[];
  redoStack: unknown[];
  canUndo: boolean;
  canRedo: boolean;
  
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setActiveTool: (tool: ToolType) => void;
  setBooleanOperation: (op: BooleanOperation) => void;
  setCanvasState: (state: Partial<CanvasState>) => void;
  setRenderOptions: (options: Partial<RenderOptions>) => void;
  setTextSettings: (settings: Partial<TextSettings>) => void;
  setGridSettings: (settings: Partial<GridSettings>) => void;
  setSelection: (selection: Selection | null) => void;
  setSelectedContourIds: (ids: string[]) => void;
  setIsDragging: (dragging: boolean) => void;
  setIsSpacePressed: (pressed: boolean) => void;
  
  undo: () => void;
  redo: () => void;
  pushUndo: (state: unknown) => void;
  clearHistory: () => void;
}

const defaultCanvasState: CanvasState = {
  zoom: 1,
  panX: 0,
  panY: 0,
  gridDensity: 100,
  showGrid: true,
  showRulers: true,
  snapToGrid: false,
  snapToGuides: true,
  activeTool: 'select',
};

const defaultRenderOptions: RenderOptions = {
  showOutlines: true,
  showAnchors: true,
  showHandles: true,
  showControlPoints: false,
  fillOutlines: true,
  outlineWidth: 1.5,
  outlineColor: '#4ade80',
  fillColor: 'rgba(74, 222, 128, 0.3)',
  anchorColor: '#ffffff',
  selectedAnchorColor: '#00d4ff',
  handleColor: '#ff6b6b',
  showGrid: true,
  showGuides: true,
  showLayers: true,
  showFontPreview: false,
  snapToGrid: false,
};

const defaultTextSettings: TextSettings = {
  fontSize: 72,
  letterSpacing: 0,
  lineHeight: 1.2,
  alignment: 'left',
  previewText: 'The quick brown fox jumps over the lazy dog',
  compareMode: 'off',
  compareCoordinates: {},
};

const defaultGridSettings: GridSettings = {
  enabled: true,
  size: 100,
  subdivisions: 4,
  dotMode: false,
};

export const useAppStore = create<AppState>((set, get) => ({
  theme: 'dark',
  activeTool: 'select',
  booleanOperation: 'union',
  canvasState: defaultCanvasState,
  renderOptions: defaultRenderOptions,
  textSettings: defaultTextSettings,
  gridSettings: defaultGridSettings,
  selection: null,
  selectedContourIds: [],
  isDragging: false,
  isSpacePressed: false,
  undoStack: [],
  redoStack: [],
  canUndo: false,
  canRedo: false,

  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
  setActiveTool: (activeTool) => set({ activeTool }),
  setBooleanOperation: (booleanOperation) => set({ booleanOperation }),
  setCanvasState: (state) => set((prev) => ({
    canvasState: { ...prev.canvasState, ...state },
  })),
  setRenderOptions: (options) => set((prev) => ({
    renderOptions: { ...prev.renderOptions, ...options },
  })),
  setTextSettings: (settings) => set((prev) => ({
    textSettings: { ...prev.textSettings, ...settings },
  })),
  setGridSettings: (settings) => set((prev) => ({
    gridSettings: { ...prev.gridSettings, ...settings },
  })),
  setSelection: (selection) => set({ selection }),
  setSelectedContourIds: (selectedContourIds) => set({ selectedContourIds }),
  setIsDragging: (isDragging) => set({ isDragging }),
  setIsSpacePressed: (isSpacePressed) => set({ isSpacePressed }),

  undo: () => {
    const { undoStack, redoStack } = get();
    if (undoStack.length === 0) return;
    const prevState = undoStack[undoStack.length - 1];
    const newUndoStack = undoStack.slice(0, -1);
    const newRedoStack = [...redoStack, prevState];
    set({
      undoStack: newUndoStack,
      redoStack: newRedoStack,
      canUndo: newUndoStack.length > 0,
      canRedo: newRedoStack.length > 0,
    });
  },

  redo: () => {
    const { undoStack, redoStack } = get();
    if (redoStack.length === 0) return;
    const nextState = redoStack[redoStack.length - 1];
    const newUndoStack = [...undoStack, nextState];
    const newRedoStack = redoStack.slice(0, -1);
    set({
      undoStack: newUndoStack,
      redoStack: newRedoStack,
      canUndo: newUndoStack.length > 0,
      canRedo: newRedoStack.length > 0,
    });
  },

  pushUndo: (state) => set((prev) => {
    const newUndoStack = [...prev.undoStack, state];
    return {
      undoStack: newUndoStack,
      redoStack: [],
      canUndo: newUndoStack.length > 0,
      canRedo: false,
    };
  }),

  clearHistory: () => set({ undoStack: [], redoStack: [], canUndo: false, canRedo: false }),
}));
