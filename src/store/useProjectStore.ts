import { create } from 'zustand';
import { Project, ProjectMeta } from '../types/project';
import { Glyph, Layer, GuideLine } from '../types/glyph';
import { KerningPair } from '../types/font';

interface ProjectState {
  currentProjectId: string | null;
  projects: Project[];
  projectMetas: ProjectMeta[];
  isLoading: boolean;
  error: string | null;
  
  setCurrentProjectId: (id: string | null) => void;
  getCurrentProject: () => Project | undefined;
  setProjects: (projects: Project[]) => void;
  setProjectMetas: (metas: ProjectMeta[]) => void;
  
  createProject: (name: string) => Project;
  updateProject: (id: string, updates: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  loadProject: (id: string) => Promise<void>;
  saveProject: () => Promise<void>;
  
  updateProjectGlyphs: (glyphs: Glyph[]) => void;
  updateProjectLayers: (layers: Layer[]) => void;
  updateProjectGuides: (guides: GuideLine[]) => void;
  updateProjectKerning: (kerningPairs: KerningPair[]) => void;
  
  exportJSON: () => string;
  importJSON: (json: string) => Project | null;
  
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const createDefaultProject = (name: string): Project => ({
  id: crypto.randomUUID(),
  name,
  description: '',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  emUnits: 1000,
  ascender: 800,
  descender: -200,
  xHeight: 500,
  capHeight: 700,
  glyphs: [],
  layers: [
    {
      id: 'default',
      name: '默认轮廓层',
      type: 'outline',
      visible: true,
      locked: false,
      opacity: 1,
      order: 0,
    },
    {
      id: 'guide',
      name: '参考线层',
      type: 'guide',
      visible: true,
      locked: false,
      opacity: 1,
      order: 1,
    },
    {
      id: 'background',
      name: '背景模板层',
      type: 'background',
      visible: true,
      locked: false,
      opacity: 0.5,
      order: 2,
    },
  ],
  guides: [
    { id: 'baseline', type: 'horizontal', position: 0, name: '基线', color: '#ff6b6b', locked: true },
    { id: 'xheight', type: 'horizontal', position: 500, name: 'x高度', color: '#00d4ff', locked: true },
    { id: 'capheight', type: 'horizontal', position: 700, name: '大写高度', color: '#4ade80', locked: true },
    { id: 'ascender', type: 'horizontal', position: 800, name: '上升线', color: '#a855f7', locked: true },
    { id: 'descender', type: 'horizontal', position: -200, name: '下降线', color: '#f97316', locked: true },
  ],
  loadedFonts: [],
  kerningPairs: [],
  variableAxes: [],
  metrics: {
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    xHeight: 500,
    capHeight: 700,
  },
});

export const useProjectStore = create<ProjectState>((set, get) => ({
  currentProjectId: null,
  projects: [],
  projectMetas: [],
  isLoading: false,
  error: null,

  setCurrentProjectId: (id) => set({ currentProjectId: id }),

  getCurrentProject: () => get().projects.find(p => p.id === get().currentProjectId),

  setProjects: (projects) => set({ projects }),

  setProjectMetas: (projectMetas) => set({ projectMetas }),

  createProject: (name) => {
    const project = createDefaultProject(name);
    set((state) => ({
      projects: [...state.projects, project],
      currentProjectId: project.id,
    }));
    return project;
  },

  updateProject: (id, updates) => set((state) => ({
    projects: state.projects.map(p =>
      p.id === id ? { ...p, ...updates, updatedAt: Date.now() } : p
    ),
  })),

  deleteProject: (id) => set((state) => ({
    projects: state.projects.filter(p => p.id !== id),
    projectMetas: state.projectMetas.filter(m => m.id !== id),
    currentProjectId: state.currentProjectId === id ? null : state.currentProjectId,
  })),

  loadProject: async (id) => {
    set({ isLoading: true, error: null });
    try {
      set({ currentProjectId: id, isLoading: false });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '加载项目失败', isLoading: false });
    }
  },

  saveProject: async () => {
    set({ isLoading: true, error: null });
    try {
      set((state) => ({
        projects: state.projects.map(p =>
          p.id === state.currentProjectId
            ? { ...p, updatedAt: Date.now() }
            : p
        ),
        isLoading: false,
      }));
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '保存项目失败', isLoading: false });
    }
  },

  updateProjectGlyphs: (glyphs) => set((state) => ({
    projects: state.projects.map(p =>
      p.id === state.currentProjectId
        ? { ...p, glyphs, updatedAt: Date.now() }
        : p
    ),
  })),

  updateProjectLayers: (layers) => set((state) => ({
    projects: state.projects.map(p =>
      p.id === state.currentProjectId
        ? { ...p, layers, updatedAt: Date.now() }
        : p
    ),
  })),

  updateProjectGuides: (guides) => set((state) => ({
    projects: state.projects.map(p =>
      p.id === state.currentProjectId
        ? { ...p, guides, updatedAt: Date.now() }
        : p
    ),
  })),

  updateProjectKerning: (kerningPairs) => set((state) => ({
    projects: state.projects.map(p =>
      p.id === state.currentProjectId
        ? { ...p, kerningPairs, updatedAt: Date.now() }
        : p
    ),
  })),

  setLoading: (isLoading) => set({ isLoading }),

  setError: (error) => set({ error }),

  exportJSON: () => {
    const { getCurrentProject } = get();
    const project = getCurrentProject();
    if (!project) return '';
    const exportData = {
      ...project,
      loadedFonts: project.loadedFonts.map(f => ({
        ...f,
        data: Array.from(new Uint8Array(f.data)),
        font: undefined,
      })),
    };
    return JSON.stringify(exportData, null, 2);
  },

  importJSON: (json) => {
    try {
      const data = JSON.parse(json);
      const importedProject: Project = {
        ...data,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        loadedFonts: data.loadedFonts?.map((f: any) => ({
          ...f,
          data: new Uint8Array(f.data).buffer,
          font: null,
        })) || [],
      };
      set((state) => ({
        projects: [...state.projects, importedProject],
        currentProjectId: importedProject.id,
      }));
      return importedProject;
    } catch (error) {
      set({ error: '导入JSON失败：' + (error as Error).message });
      return null;
    }
  },
}));
