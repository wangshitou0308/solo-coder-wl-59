import { BezierAnchor, Contour, Glyph, Point } from '../../types/glyph';
import { transformPoint, translateMatrix, scaleMatrix, rotateMatrix, skewMatrix, mirrorMatrix, multiplyMatrices } from './matrix';

function transformAnchor(anchor: BezierAnchor, transform: (p: Point) => Point): BezierAnchor {
  const newAnchor = {
    ...anchor,
    x: transform(anchor).x,
    y: transform(anchor).y,
  };

  if (anchor.handleIn) {
    newAnchor.handleIn = transform(anchor.handleIn);
  }
  if (anchor.handleOut) {
    newAnchor.handleOut = transform(anchor.handleOut);
  }

  return newAnchor;
}

function transformContour(contour: Contour, transform: (p: Point) => Point): Contour {
  return {
    ...contour,
    anchors: contour.anchors.map(a => transformAnchor(a, transform)),
  };
}

export function translateGlyph(glyph: Glyph, dx: number, dy: number): Glyph {
  const matrix = translateMatrix(dx, dy);
  const transform = (p: Point) => transformPoint(p, matrix);
  return {
    ...glyph,
    contours: glyph.contours.map(c => transformContour(c, transform)),
  };
}

export function scaleGlyph(
  glyph: Glyph, sx: number, sy: number, cx: number = 0, cy: number = 0
): Glyph {
  const matrix = scaleMatrix(sx, sy, cx, cy);
  const transform = (p: Point) => transformPoint(p, matrix);
  return {
    ...glyph,
    contours: glyph.contours.map(c => transformContour(c, transform)),
    width: glyph.width * sx,
  };
}

export function rotateGlyph(
  glyph: Glyph, angle: number, cx: number = 0, cy: number = 0
): Glyph {
  const matrix = rotateMatrix(angle, cx, cy);
  const transform = (p: Point) => transformPoint(p, matrix);
  return {
    ...glyph,
    contours: glyph.contours.map(c => transformContour(c, transform)),
  };
}

export function skewGlyph(glyph: Glyph, skewX: number, skewY: number): Glyph {
  const matrix = skewMatrix(skewX, skewY);
  const transform = (p: Point) => transformPoint(p, matrix);
  return {
    ...glyph,
    contours: glyph.contours.map(c => transformContour(c, transform)),
  };
}

export function mirrorGlyph(
  glyph: Glyph, horizontal: boolean, vertical: boolean, cx: number = 0, cy: number = 0
): Glyph {
  const matrix = mirrorMatrix(horizontal, vertical, cx, cy);
  const transform = (p: Point) => transformPoint(p, matrix);
  return {
    ...glyph,
    contours: glyph.contours.map(c => transformContour(c, transform)),
  };
}

export function transformGlyph(
  glyph: Glyph,
  transforms: Array<{ type: 'translate' | 'scale' | 'rotate' | 'skew' | 'mirror'; params: unknown[] }>
): Glyph {
  let result = glyph;

  for (const t of transforms) {
    switch (t.type) {
      case 'translate':
        result = translateGlyph(result, t.params[0] as number, t.params[1] as number);
        break;
      case 'scale':
        result = scaleGlyph(result, t.params[0] as number, t.params[1] as number, t.params[2] as number, t.params[3] as number);
        break;
      case 'rotate':
        result = rotateGlyph(result, t.params[0] as number, t.params[1] as number, t.params[2] as number);
        break;
      case 'skew':
        result = skewGlyph(result, t.params[0] as number, t.params[1] as number);
        break;
      case 'mirror':
        result = mirrorGlyph(result, t.params[0] as boolean, t.params[1] as boolean, t.params[2] as number, t.params[3] as number);
        break;
    }
  }

  return result;
}

export function getContourCenter(contour: Contour): Point {
  let sumX = 0, sumY = 0;
  for (const anchor of contour.anchors) {
    sumX += anchor.x;
    sumY += anchor.y;
  }
  return {
    x: sumX / contour.anchors.length,
    y: sumY / contour.anchors.length,
  };
}

export function getGlyphCenter(glyph: Glyph): Point {
  let sumX = 0, sumY = 0, count = 0;
  for (const contour of glyph.contours) {
    for (const anchor of contour.anchors) {
      sumX += anchor.x;
      sumY += anchor.y;
      count++;
    }
  }
  return {
    x: count > 0 ? sumX / count : 0,
    y: count > 0 ? sumY / count : 0,
  };
}
