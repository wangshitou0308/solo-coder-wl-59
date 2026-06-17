import { create } from 'zustand';
import { Glyph, Contour, BezierAnchor, Point, AnchorType, BooleanOperation } from '../types/glyph';
import { generateId } from '../utils/math/id';

interface GlyphState {
  currentGlyphId: string | null;
  activeGlyphId: string | null;
  glyphs: Glyph[];
  searchQuery: string;
  selectedContours: string[];
  
  setCurrentGlyphId: (id: string | null) => void;
  setActiveGlyph: (id: string | null) => void;
  getCurrentGlyph: () => Glyph | undefined;
  activeGlyph: Glyph | undefined;
  setGlyphs: (glyphs: Glyph[]) => void;
  setContours: (glyphId: string, contours: Contour[]) => void;
  setSelectedContourIds: (ids: string[]) => void;
  addGlyph: (glyph: Partial<Glyph>) => Glyph;
  updateGlyph: (id: string, updates: Partial<Glyph>) => void;
  deleteGlyph: (id: string) => void;
  duplicateGlyph: (id: string) => void;
  setSearchQuery: (query: string) => void;
  getFilteredGlyphs: () => Glyph[];
  
  addContour: (glyphId: string, contour?: Partial<Contour>) => Contour;
  updateContour: (glyphId: string, contourId: string, updates: Partial<Contour>) => void;
  deleteContour: (glyphId: string, contourId: string) => void;
  duplicateContour: (glyphId: string, contourId: string) => void;
  deleteSelected: () => void;
  copySelected: () => void;
  nudgeSelected: (delta: Point) => void;
  deleteSelectedAnchors: () => void;
  performBooleanOperation: (operation: BooleanOperation) => void;
  
  addAnchor: (glyphId: string, contourId: string, anchor: Partial<BezierAnchor>, index?: number) => BezierAnchor;
  updateAnchor: (glyphId: string, contourId: string, anchorId: string, updates: Partial<BezierAnchor>) => void;
  deleteAnchor: (glyphId: string, contourId: string, anchorId: string) => void;
  moveAnchor: (glyphId: string, contourId: string, anchorId: string, delta: Point) => void;
  moveHandle: (glyphId: string, contourId: string, anchorId: string, handleType: 'in' | 'out', delta: Point) => void;
  cycleAnchorType: (glyphId: string, contourId: string, anchorId: string) => void;
  
  updateGlyphWidth: (glyphId: string, width: number) => void;
}

export const useGlyphStore = create<GlyphState>((set, get) => ({
  currentGlyphId: null,
  activeGlyphId: null,
  glyphs: [],
  searchQuery: '',
  selectedContours: [],
  activeGlyph: undefined,

  setCurrentGlyphId: (id) => set({ currentGlyphId: id }),
  setActiveGlyph: (id) => set((state) => ({ 
    activeGlyphId: id,
    activeGlyph: state.glyphs.find(g => g.id === id)
  })),
  getCurrentGlyph: () => get().glyphs.find(g => g.id === get().currentGlyphId),
  setGlyphs: (glyphs) => set((state) => ({ 
    glyphs,
    activeGlyph: glyphs.find(g => g.id === state.activeGlyphId)
  })),
  setContours: (glyphId, contours) => set((state) => ({
    glyphs: state.glyphs.map(g => 
      g.id === glyphId ? { ...g, contours } : g
    ),
  })),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setSelectedContourIds: (selectedContours) => set({ selectedContours }),

  addGlyph: (glyph) => {
    const newGlyph: Glyph = {
      id: generateId(),
      unicode: glyph.unicode || 65,
      name: glyph.name || `glyph_${(glyph.unicode || 65).toString(16).toUpperCase()}`,
      contours: glyph.contours || [],
      width: glyph.width || 600,
      leftSideBearing: glyph.leftSideBearing || 50,
      rightSideBearing: glyph.rightSideBearing || 50,
      layerId: glyph.layerId || 'default',
      visible: true,
      locked: false,
      advanceWidth: glyph.advanceWidth || 600,
    };
    set((state) => ({ 
      glyphs: [...state.glyphs, newGlyph],
      activeGlyph: state.activeGlyphId === newGlyph.id ? newGlyph : state.activeGlyph
    }));
    return newGlyph;
  },

  updateGlyph: (id, updates) => set((state) => ({
    glyphs: state.glyphs.map(g => g.id === id ? { ...g, ...updates } : g),
  })),

  deleteGlyph: (id) => set((state) => ({
    glyphs: state.glyphs.filter(g => g.id !== id),
    currentGlyphId: state.currentGlyphId === id ? null : state.currentGlyphId,
  })),

  duplicateGlyph: (id) => {
    const glyph = get().glyphs.find(g => g.id === id);
    if (!glyph) return;
    const newGlyph: Glyph = {
      ...glyph,
      id: generateId(),
      unicode: glyph.unicode + 1,
      name: `${glyph.name}_copy`,
    };
    set((state) => ({ glyphs: [...state.glyphs, newGlyph] }));
  },

  getFilteredGlyphs: () => {
    const { glyphs, searchQuery } = get();
    if (!searchQuery) return glyphs;
    const query = searchQuery.toLowerCase();
    return glyphs.filter(g =>
      g.name.toLowerCase().includes(query) ||
      g.unicode.toString(16).toUpperCase().includes(query.toUpperCase()) ||
      String.fromCharCode(g.unicode).toLowerCase().includes(query)
    ).sort((a, b) => a.unicode - b.unicode);
  },

  addContour: (glyphId, contour) => {
    const newContour: Contour = {
      id: generateId(),
      anchors: contour?.anchors || [],
      closed: contour?.closed ?? true,
      direction: contour?.direction || 'clockwise',
    };
    set((state) => {
      const newGlyphs = state.glyphs.map(g =>
        g.id === glyphId
          ? { ...g, contours: [...g.contours, newContour] }
          : g
      );
      return {
        glyphs: newGlyphs,
        activeGlyph: state.activeGlyphId === glyphId
          ? newGlyphs.find(g => g.id === glyphId)
          : state.activeGlyph,
      };
    });
    return newContour;
  },

  updateContour: (glyphId, contourId, updates) => set((state) => {
    const newGlyphs = state.glyphs.map(g =>
      g.id === glyphId
        ? {
            ...g,
            contours: g.contours.map(c =>
              c.id === contourId ? { ...c, ...updates } : c
            ),
          }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === glyphId
        ? newGlyphs.find(g => g.id === glyphId)
        : state.activeGlyph,
    };
  }),

  deleteContour: (glyphId, contourId) => set((state) => {
    const newGlyphs = state.glyphs.map(g =>
      g.id === glyphId
        ? { ...g, contours: g.contours.filter(c => c.id !== contourId) }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === glyphId
        ? newGlyphs.find(g => g.id === glyphId)
        : state.activeGlyph,
    };
  }),

  duplicateContour: (glyphId, contourId) => {
    const glyph = get().glyphs.find(g => g.id === glyphId);
    const contour = glyph?.contours.find(c => c.id === contourId);
    if (!contour) return;
    const newContour: Contour = {
      ...contour,
      id: generateId(),
      anchors: contour.anchors.map(a => ({ ...a, id: generateId() })),
    };
    set((state) => {
      const newGlyphs = state.glyphs.map(g =>
        g.id === glyphId
          ? { ...g, contours: [...g.contours, newContour] }
          : g
      );
      return {
        glyphs: newGlyphs,
        activeGlyph: state.activeGlyphId === glyphId
          ? newGlyphs.find(g => g.id === glyphId)
          : state.activeGlyph,
      };
    });
  },

  addAnchor: (glyphId, contourId, anchor, index) => {
    const newAnchor: BezierAnchor = {
      id: generateId(),
      x: anchor.x || 0,
      y: anchor.y || 0,
      type: anchor.type || 'corner',
      handleIn: anchor.handleIn,
      handleOut: anchor.handleOut,
    };
    set((state) => {
      const newGlyphs = state.glyphs.map(g =>
        g.id === glyphId
          ? {
              ...g,
              contours: g.contours.map(c => {
                if (c.id !== contourId) return c;
                const newAnchors = [...c.anchors];
                if (index !== undefined && index >= 0 && index <= newAnchors.length) {
                  newAnchors.splice(index, 0, newAnchor);
                } else {
                  newAnchors.push(newAnchor);
                }
                return { ...c, anchors: newAnchors };
              }),
            }
          : g
      );
      return {
        glyphs: newGlyphs,
        activeGlyph: state.activeGlyphId === glyphId
          ? newGlyphs.find(g => g.id === glyphId)
          : state.activeGlyph,
      };
    });
    return newAnchor;
  },

  updateAnchor: (glyphId, contourId, anchorId, updates) => set((state) => {
    const newGlyphs = state.glyphs.map(g =>
      g.id === glyphId
        ? {
            ...g,
            contours: g.contours.map(c =>
              c.id === contourId
                ? {
                    ...c,
                    anchors: c.anchors.map(a =>
                      a.id === anchorId ? { ...a, ...updates } : a
                    ),
                  }
                : c
            ),
          }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === glyphId
        ? newGlyphs.find(g => g.id === glyphId)
        : state.activeGlyph,
    };
  }),

  deleteAnchor: (glyphId, contourId, anchorId) => set((state) => {
    const newGlyphs = state.glyphs.map(g =>
      g.id === glyphId
        ? {
            ...g,
            contours: g.contours.map(c =>
              c.id === contourId
                ? { ...c, anchors: c.anchors.filter(a => a.id !== anchorId) }
                : c
            ),
          }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === glyphId
        ? newGlyphs.find(g => g.id === glyphId)
        : state.activeGlyph,
    };
  }),

  moveAnchor: (glyphId, contourId, anchorId, delta) => {
    const state = get();
    const glyph = state.glyphs.find(g => g.id === glyphId);
    const contour = glyph?.contours.find(c => c.id === contourId);
    const anchor = contour?.anchors.find(a => a.id === anchorId);
    if (!anchor) return;

    set((state) => {
      const newGlyphs = state.glyphs.map(g =>
        g.id === glyphId
          ? {
              ...g,
              contours: g.contours.map(c =>
                c.id === contourId
                  ? {
                      ...c,
                      anchors: c.anchors.map(a => {
                        if (a.id !== anchorId) return a;
                        const newAnchor = {
                          ...a,
                          x: a.x + delta.x,
                          y: a.y + delta.y,
                        };
                        if (a.handleIn) {
                          newAnchor.handleIn = {
                            x: a.handleIn.x + delta.x,
                            y: a.handleIn.y + delta.y,
                          };
                        }
                        if (a.handleOut) {
                          newAnchor.handleOut = {
                            x: a.handleOut.x + delta.x,
                            y: a.handleOut.y + delta.y,
                          };
                        }
                        return newAnchor;
                      }),
                    }
                  : c
              ),
            }
          : g
      );
      return {
        glyphs: newGlyphs,
        activeGlyph: state.activeGlyphId === glyphId
          ? newGlyphs.find(g => g.id === glyphId)
          : state.activeGlyph,
      };
    });
  },

  moveHandle: (glyphId, contourId, anchorId, handleType, delta) => set((state) => {
    const newGlyphs = state.glyphs.map(g =>
      g.id === glyphId
        ? {
            ...g,
            contours: g.contours.map(c =>
              c.id === contourId
                ? {
                    ...c,
                    anchors: c.anchors.map(a => {
                      if (a.id !== anchorId) return a;
                      const handleKey = handleType === 'in' ? 'handleIn' : 'handleOut';
                      const otherHandleKey = handleType === 'in' ? 'handleOut' : 'handleIn';
                      const currentHandle = a[handleKey];
                      if (!currentHandle) return a;

                      const newHandle = {
                        x: currentHandle.x + delta.x,
                        y: currentHandle.y + delta.y,
                      };

                      if (a.type === 'smooth') {
                        const dx = newHandle.x - a.x;
                        const dy = newHandle.y - a.y;
                        const length = Math.hypot(dx, dy);
                        const otherHandle = a[otherHandleKey];
                        if (otherHandle && length > 0) {
                          const otherLength = Math.hypot(otherHandle.x - a.x, otherHandle.y - a.y);
                          return {
                            ...a,
                            [handleKey]: newHandle,
                            [otherHandleKey]: {
                              x: a.x - (dx / length) * otherLength,
                              y: a.y - (dy / length) * otherLength,
                            },
                          };
                        }
                      }

                      return { ...a, [handleKey]: newHandle };
                    }),
                  }
                : c
            ),
          }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === glyphId
        ? newGlyphs.find(g => g.id === glyphId)
        : state.activeGlyph,
    };
  }),

  cycleAnchorType: (glyphId, contourId, anchorId) => {
    const types: AnchorType[] = ['corner', 'smooth', 'asymmetric'];
    set((state) => {
      const newGlyphs = state.glyphs.map(g =>
        g.id === glyphId
          ? {
              ...g,
              contours: g.contours.map(c =>
                c.id === contourId
                  ? {
                      ...c,
                      anchors: c.anchors.map(a => {
                        if (a.id !== anchorId) return a;
                        const currentIndex = types.indexOf(a.type);
                        const nextType = types[(currentIndex + 1) % types.length];
                        let newAnchor = { ...a, type: nextType };

                        if (nextType === 'smooth' || nextType === 'asymmetric') {
                          if (!newAnchor.handleIn) {
                            newAnchor.handleIn = { x: a.x - 50, y: a.y };
                          }
                          if (!newAnchor.handleOut) {
                            newAnchor.handleOut = { x: a.x + 50, y: a.y };
                          }
                        } else if (nextType === 'corner') {
                          delete newAnchor.handleIn;
                          delete newAnchor.handleOut;
                        }

                        return newAnchor;
                      }),
                    }
                  : c
              ),
            }
          : g
      );
      return {
        glyphs: newGlyphs,
        activeGlyph: state.activeGlyphId === glyphId
          ? newGlyphs.find(g => g.id === glyphId)
          : state.activeGlyph,
      };
    });
  },

  updateGlyphWidth: (glyphId, width) => set((state) => {
    const newGlyphs = state.glyphs.map(g =>
      g.id === glyphId ? { ...g, width } : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === glyphId
        ? newGlyphs.find(g => g.id === glyphId)
        : state.activeGlyph,
    };
  }),

  deleteSelected: () => set((state) => {
    const { selectedContours, activeGlyphId } = state;
    if (!activeGlyphId || selectedContours.length === 0) return state;
    const newGlyphs = state.glyphs.map(g =>
      g.id === activeGlyphId
        ? { ...g, contours: g.contours.filter(c => !selectedContours.includes(c.id)) }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === activeGlyphId
        ? newGlyphs.find(g => g.id === activeGlyphId)
        : state.activeGlyph,
      selectedContours: [],
    };
  }),

  copySelected: () => set((state) => {
    const { selectedContours, activeGlyphId, glyphs } = state;
    if (!activeGlyphId || selectedContours.length === 0) return state;
    const glyph = glyphs.find(g => g.id === activeGlyphId);
    if (!glyph) return state;
    const newContours = glyph.contours
      .filter(c => selectedContours.includes(c.id))
      .map(c => ({
        ...c,
        id: generateId(),
        anchors: c.anchors.map(a => ({ ...a, id: generateId() })),
      }));
    const newGlyphs = state.glyphs.map(g =>
      g.id === activeGlyphId
        ? { ...g, contours: [...g.contours, ...newContours] }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === activeGlyphId
        ? newGlyphs.find(g => g.id === activeGlyphId)
        : state.activeGlyph,
      selectedContours: newContours.map(c => c.id),
    };
  }),

  nudgeSelected: (delta) => set((state) => {
    const { selectedContours, activeGlyphId } = state;
    if (!activeGlyphId || selectedContours.length === 0) return state;
    const newGlyphs = state.glyphs.map(g =>
      g.id === activeGlyphId
        ? {
            ...g,
            contours: g.contours.map(c => {
              if (!selectedContours.includes(c.id)) return c;
              return {
                ...c,
                anchors: c.anchors.map(a => ({
                  ...a,
                  x: a.x + delta.x,
                  y: a.y + delta.y,
                  handleIn: a.handleIn ? { x: a.handleIn.x + delta.x, y: a.handleIn.y + delta.y } : undefined,
                  handleOut: a.handleOut ? { x: a.handleOut.x + delta.x, y: a.handleOut.y + delta.y } : undefined,
                })),
              };
            }),
          }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === activeGlyphId
        ? newGlyphs.find(g => g.id === activeGlyphId)
        : state.activeGlyph,
    };
  }),

  deleteSelectedAnchors: () => set((state) => {
    const selection = useAppStore.getState().selection;
    if (!selection?.glyphId || !selection.anchorIds) return state;
    const glyphId = selection.glyphId;
    const newGlyphs = state.glyphs.map(g =>
      g.id === glyphId
        ? {
            ...g,
            contours: g.contours.map(c => {
              if (c.id !== selection.contourId) return c;
              return {
                ...c,
                anchors: c.anchors.filter(a => !selection.anchorIds!.includes(a.id)),
              };
            }),
          }
        : g
    );
    return {
      glyphs: newGlyphs,
      activeGlyph: state.activeGlyphId === glyphId
        ? newGlyphs.find(g => g.id === glyphId)
        : state.activeGlyph,
    };
  }),

  performBooleanOperation: (operation) => {
    const { performBooleanOperation } = require('../utils/boolean');
    const { activeGlyphId, selectedContours, glyphs } = get();
    if (!activeGlyphId || selectedContours.length < 2) return;
    const glyph = glyphs.find(g => g.id === activeGlyphId);
    if (!glyph) return;
    const contours = glyph.contours.filter(c => selectedContours.includes(c.id));
    const result = performBooleanOperation(contours, operation);
    set((state) => {
      const newGlyphs = state.glyphs.map(g =>
        g.id === activeGlyphId
          ? {
              ...g,
              contours: [
                ...g.contours.filter(c => !selectedContours.includes(c.id)),
                result,
              ],
            }
          : g
      );
      return {
        glyphs: newGlyphs,
        activeGlyph: state.activeGlyphId === activeGlyphId
          ? newGlyphs.find(g => g.id === activeGlyphId)
          : state.activeGlyph,
        selectedContours: [result.id],
      };
    });
  },
}));

import { useAppStore } from './useAppStore';
