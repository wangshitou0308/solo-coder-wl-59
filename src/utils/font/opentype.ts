import * as opentype from 'opentype.js';
import { LoadedFont, VariableAxis, NamedInstance, FontMetrics } from '../../types/font';
import { BezierAnchor, Contour, Glyph, Point } from '../../types/glyph';
import { generateId } from '../math/id';

export async function loadFontFile(file: File): Promise<LoadedFont> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const arrayBuffer = e.target?.result as ArrayBuffer;
        const font = (opentype as any).parse(arrayBuffer);
        const loadedFont = parseFont(font, file.name, arrayBuffer);
        resolve(loadedFont);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

export function parseFont(
  font: opentype.Font,
  fileName: string,
  data: ArrayBuffer
): LoadedFont {
  const axes = parseVariableAxes(font);
  const instances = parseNamedInstances(font);
  const metrics = getFontMetrics(font);
  const familyName = font.names.fontFamily?.en || font.names.postScriptName?.en || fileName;
  const styleName = font.names.fontSubfamily?.en || 'Regular';

  return {
    id: generateId(),
    name: familyName,
    familyName,
    styleName,
    fileName,
    data,
    font,
    axes,
    instances,
    glyphCount: font.glyphs.length,
    unitsPerEm: font.unitsPerEm,
    ascender: font.ascender,
    descender: font.descender,
  };
}

function parseVariableAxes(font: opentype.Font): VariableAxis[] {
  const fvar = font.tables.fvar;
  if (!fvar || !fvar.axes) return [];

  return (fvar.axes as any[]).map((axis) => ({
    tag: axis.tag,
    name: axis.name?.en || axis.tag,
    minValue: axis.minValue,
    maxValue: axis.maxValue,
    defaultValue: axis.defaultValue,
    currentValue: axis.defaultValue,
  }));
}

function parseNamedInstances(font: opentype.Font): NamedInstance[] {
  const fvar = font.tables.fvar;
  if (!fvar || !fvar.instances) return [];

  return (fvar.instances as any[]).map((instance) => {
    const coordinates: Record<string, number> = {};
    if (instance.coordinates) {
      for (const [tag, value] of Object.entries(instance.coordinates)) {
        coordinates[tag] = value as number;
      }
    }
    return {
      name: instance.name?.en || 'Unnamed Instance',
      coordinates,
    };
  });
}

function getFontMetrics(font: opentype.Font): FontMetrics {
  return {
    unitsPerEm: font.unitsPerEm,
    ascender: font.ascender,
    descender: font.descender,
    xHeight: font.tables.os2?.sxHeight || font.ascender * 0.5,
    capHeight: font.tables.os2?.sCapHeight || font.ascender * 0.7,
  };
}

export function getInterpolatedGlyph(
  font: opentype.Font,
  unicode: number,
  coordinates: Record<string, number>,
  x: number = 0,
  y: number = 0,
  fontSize: number = font.unitsPerEm
): Glyph | null {
  try {
    const glyph = font.glyphs.get(unicode);
    if (!glyph) return null;

    const variations = Object.entries(coordinates).map(([tag, value]) => ({
      tag,
      value,
    }));

    const path = glyph.getPath(x, y, fontSize, { variations } as any);
    const contours = convertPathToContours(path);

    return {
      id: generateId(),
      unicode,
      name: glyph.name || `glyph_${unicode.toString(16).toUpperCase()}`,
      contours,
      width: glyph.advanceWidth || 600,
      leftSideBearing: glyph.leftSideBearing || 0,
      rightSideBearing: (glyph.advanceWidth || 600) - (glyph.xMax || 0),
      layerId: 'default',
      visible: true,
      locked: false,
      advanceWidth: glyph.advanceWidth || 600,
    };
  } catch (error) {
    console.error('Error getting interpolated glyph:', error);
    return null;
  }
}

export function convertPathToContours(path: opentype.Path): Contour[] {
  const contours: Contour[] = [];
  let currentAnchors: BezierAnchor[] = [];
  let firstPoint: Point | null = null;

  for (const command of path.commands) {
    switch (command.type) {
      case 'M':
        if (currentAnchors.length > 0) {
          contours.push(createContour(currentAnchors));
        }
        firstPoint = { x: command.x, y: command.y };
        currentAnchors = [{
          id: generateId(),
          x: command.x,
          y: command.y,
          type: 'corner',
        }];
        break;

      case 'L':
        currentAnchors.push({
          id: generateId(),
          x: command.x,
          y: command.y,
          type: 'corner',
        });
        break;

      case 'Q':
        currentAnchors[currentAnchors.length - 1].handleOut = { x: command.x1, y: command.y1 };
        currentAnchors.push({
          id: generateId(),
          x: command.x,
          y: command.y,
          type: 'smooth',
          handleIn: { x: command.x1, y: command.y1 },
        });
        break;

      case 'C':
        currentAnchors[currentAnchors.length - 1].handleOut = { x: command.x1, y: command.y1 };
        currentAnchors.push({
          id: generateId(),
          x: command.x,
          y: command.y,
          type: 'smooth',
          handleIn: { x: command.x2, y: command.y2 },
        });
        break;

      case 'Z':
        if (currentAnchors.length > 0 && firstPoint) {
          contours.push(createContour(currentAnchors, true));
        }
        currentAnchors = [];
        firstPoint = null;
        break;
    }
  }

  if (currentAnchors.length > 0) {
    contours.push(createContour(currentAnchors));
  }

  return contours;
}

function createContour(anchors: BezierAnchor[], closed: boolean = true): Contour {
  return {
    id: generateId(),
    anchors,
    closed,
    direction: 'clockwise',
  };
}

export function renderTextToPaths(
  font: opentype.Font,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  coordinates: Record<string, number>,
  options?: {
    letterSpacing?: number;
    lineHeight?: number;
  }
): opentype.Path {
  const variations = Object.entries(coordinates).map(([tag, value]) => ({
    tag,
    value,
  }));

  return font.getPath(text, x, y, fontSize, {
    variations,
    letterSpacing: options?.letterSpacing,
    lineHeight: options?.lineHeight,
  } as any);
}
