import { Point } from './glyph';

export interface CanvasState {
  zoom: number;
  panX: number;
  panY: number;
  gridDensity: number;
  showGrid: boolean;
  showRulers: boolean;
  snapToGrid: boolean;
  snapToGuides: boolean;
  activeTool: string;
}

export interface TransformMatrix {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export interface RenderOptions {
  showOutlines: boolean;
  showAnchors: boolean;
  showHandles: boolean;
  showControlPoints: boolean;
  fillOutlines: boolean;
  outlineWidth: number;
  outlineColor: string;
  fillColor: string;
  anchorColor: string;
  selectedAnchorColor: string;
  handleColor: string;
  showGrid: boolean;
  showGuides: boolean;
  showLayers: boolean;
  showFontPreview: boolean;
  snapToGrid: boolean;
  variations?: Record<string, number>;
}

export interface BezierCurve {
  p0: Point;
  p1: Point;
  p2: Point;
  p3: Point;
}
