import { useEffect } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { useAppStore } from './store/useAppStore';
import { useGlyphStore } from './store/useGlyphStore';
import { useProjectStore } from './store/useProjectStore';
import { useFontStore } from './store/useFontStore';
import { createDefaultProject } from './data/defaultProject';
import { openDB, getAllProjects, saveProject as saveProjectToDB } from './utils/io/indexedDB';
import { getSystemTheme } from './lib/utils';

function App() {
  const { theme, setTheme, clearHistory } = useAppStore();
  const { setGlyphs, setActiveGlyph } = useGlyphStore();
  const { getCurrentProject, saveProject, loadProject, setProjects, createProject, updateProject } = useProjectStore();
  const { setActiveFont } = useFontStore();

  useEffect(() => {
    const init = async () => {
      try {
        await openDB();
      } catch (e) {
        console.warn('IndexedDB not available, using in-memory storage');
      }

      const storedTheme = localStorage.getItem('typelab-theme') as 'dark' | 'light' | null;
      if (storedTheme) {
        setTheme(storedTheme);
      } else {
        setTheme(getSystemTheme());
      }

      clearHistory();

      try {
        const projects = await getAllProjects();
        if (projects && projects.length > 0) {
          const lastProjectId = localStorage.getItem('typelab-last-project');
          const projectToLoad = lastProjectId
            ? projects.find((p) => p.id === lastProjectId) || projects[0]
            : projects[0];
          await loadProject(projectToLoad.id);
        } else {
          const defaultProject = createDefaultProject();
          setProjects([defaultProject]);
          updateProject(defaultProject.id, defaultProject);
          setGlyphs(defaultProject.glyphs);
          if (defaultProject.glyphs.length > 0) {
            setActiveGlyph(defaultProject.glyphs[0].id);
          }
          try {
            await saveProjectToDB(defaultProject);
            localStorage.setItem('typelab-last-project', defaultProject.id);
          } catch (e) {
            console.warn('Failed to save default project to IndexedDB');
          }
        }
      } catch (e) {
        console.warn('Failed to load projects, using default project');
        const defaultProject = createDefaultProject();
        setProjects([defaultProject]);
        updateProject(defaultProject.id, defaultProject);
        setGlyphs(defaultProject.glyphs);
        if (defaultProject.glyphs.length > 0) {
          setActiveGlyph(defaultProject.glyphs[0].id);
        }
      }
    };

    init();
  }, [setTheme, setProjects, updateProject, setGlyphs, setActiveGlyph, loadProject, clearHistory, setActiveFont]);

  useEffect(() => {
    localStorage.setItem('typelab-theme', theme);
  }, [theme]);

  useEffect(() => {
    const currentProject = getCurrentProject();
    if (currentProject) {
      localStorage.setItem('typelab-last-project', currentProject.id);
    }
  }, [getCurrentProject]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const currentProject = getCurrentProject();
      if (currentProject) {
        saveProject();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [getCurrentProject, saveProject]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 's') {
          e.preventDefault();
          saveProject();
        }
        if (e.key === 'z' && e.shiftKey) {
          e.preventDefault();
          useAppStore.getState().redo();
        }
        if (e.key === 'z' && !e.shiftKey) {
          e.preventDefault();
          useAppStore.getState().undo();
        }
        if (e.key === 'c') {
          e.preventDefault();
          useGlyphStore.getState().copySelected();
        }
        if (e.key === 'v') {
          e.preventDefault();
        }
        if (e.key === 'a') {
          e.preventDefault();
          const state = useGlyphStore.getState();
          const allContourIds = state.activeGlyph?.contours?.map((c) => c.id) || [];
          const allAnchorIds = state.activeGlyph?.contours?.flatMap((c) => c.anchors.map((a) => a.id)) || [];
          useAppStore.getState().setSelection({ glyphId: state.activeGlyphId!, anchorIds: allAnchorIds });
          state.setSelectedContourIds(allContourIds);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [saveProject]);

  return (
    <div className="w-full h-full overflow-hidden">
      <AppLayout />
    </div>
  );
}

export default App;
