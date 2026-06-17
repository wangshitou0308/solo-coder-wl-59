import { Project } from '../types/project';
import { generateId } from '../utils/math/id';
import { createDefaultGlyphs } from './defaultGlyphs';

export const createDefaultProject = (): Project => {
  const glyphs = createDefaultGlyphs();

  return {
    id: generateId(),
    name: '未命名项目',
    description: '我的第一个字体设计项目',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    emUnits: 1000,
    ascender: 800,
    descender: -200,
    xHeight: 500,
    capHeight: 700,
    glyphs,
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
  };
};
