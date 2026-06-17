import { Glyph, Layer, GuideLine } from './glyph';
import { LoadedFont, KerningPair, VariableAxis, FontMetrics } from './font';

export type TextAlignment = 'left' | 'center' | 'right' | 'justify';

export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  emUnits: number;
  ascender: number;
  descender: number;
  xHeight: number;
  capHeight: number;
  glyphs: Glyph[];
  layers: Layer[];
  guides: GuideLine[];
  loadedFonts: LoadedFont[];
  kerningPairs: KerningPair[];
  variableAxes: VariableAxis[];
  metrics: FontMetrics;
}

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  glyphCount: number;
  fontCount: number;
}

export interface TextSettings {
  fontSize: number;
  letterSpacing: number;
  lineHeight: number;
  alignment: TextAlignment;
  previewText: string;
  compareMode: 'side-by-side' | 'overlay' | 'off';
  compareCoordinates: Record<string, number>;
}

export type Theme = 'dark' | 'light';

export interface GridSettings {
  enabled: boolean;
  size: number;
  subdivisions: number;
  dotMode: boolean;
}
