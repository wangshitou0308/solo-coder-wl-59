export type AnchorType = 'corner' | 'smooth' | 'asymmetric';

export interface Point {
  x: number;
  y: number;
}

export interface BezierAnchor {
  id: string;
  x: number;
  y: number;
  type: AnchorType;
  handleIn?: Point;
  handleOut?: Point;
}

export interface Contour {
  id: string;
  anchors: BezierAnchor[];
  closed: boolean;
  direction: 'clockwise' | 'counterclockwise';
  selected?: boolean;
}

export interface Glyph {
  id: string;
  unicode: number;
  name: string;
  contours: Contour[];
  width: number;
  leftSideBearing: number;
  rightSideBearing: number;
  layerId: string;
  visible: boolean;
  locked: boolean;
  advanceWidth: number;
}

export interface Layer {
  id: string;
  name: string;
  type: 'outline' | 'guide' | 'background';
  visible: boolean;
  locked: boolean;
  opacity: number;
  order: number;
  imageData?: string;
}

export interface GuideLine {
  id: string;
  type: 'horizontal' | 'vertical';
  position: number;
  name: string;
  color: string;
  locked: boolean;
}

export interface Selection {
  glyphId: string;
  contourId?: string;
  contourIds?: string[];
  anchorId?: string;
  anchorIds?: string[];
  handleType?: 'in' | 'out';
}

export type ToolType = 'select' | 'pen' | 'rectangle' | 'ellipse' | 'polygon' | 'hand';

export type BooleanOperation = 'union' | 'difference' | 'intersection' | 'xor';
