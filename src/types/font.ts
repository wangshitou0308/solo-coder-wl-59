export interface VariableAxis {
  tag: string;
  name: string;
  minValue: number;
  maxValue: number;
  defaultValue: number;
  currentValue: number;
}

export interface NamedInstance {
  name: string;
  coordinates: Record<string, number>;
}

export interface LoadedFont {
  id: string;
  name: string;
  familyName: string;
  styleName: string;
  fileName: string;
  data: ArrayBuffer;
  font: any;
  axes: VariableAxis[];
  instances: NamedInstance[];
  glyphCount: number;
  unitsPerEm: number;
  ascender: number;
  descender: number;
}

export interface KerningPair {
  first: number;
  second: number;
  value: number;
}

export interface FontMetrics {
  unitsPerEm: number;
  ascender: number;
  descender: number;
  xHeight: number;
  capHeight: number;
}
