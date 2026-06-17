import { Point } from '../../types/glyph';
import { TransformMatrix } from '../../types/canvas';

export function createIdentityMatrix(): TransformMatrix {
  return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
}

export function multiplyMatrices(m1: TransformMatrix, m2: TransformMatrix): TransformMatrix {
  return {
    a: m1.a * m2.a + m1.c * m2.b,
    b: m1.b * m2.a + m1.d * m2.b,
    c: m1.a * m2.c + m1.c * m2.d,
    d: m1.b * m2.c + m1.d * m2.d,
    e: m1.a * m2.e + m1.c * m2.f + m1.e,
    f: m1.b * m2.e + m1.d * m2.f + m1.f,
  };
}

export function transformPoint(point: Point, matrix: TransformMatrix): Point {
  return {
    x: matrix.a * point.x + matrix.c * point.y + matrix.e,
    y: matrix.b * point.x + matrix.d * point.y + matrix.f,
  };
}

export function translateMatrix(tx: number, ty: number): TransformMatrix {
  return { a: 1, b: 0, c: 0, d: 1, e: tx, f: ty };
}

export function scaleMatrix(sx: number, sy: number, cx: number = 0, cy: number = 0): TransformMatrix {
  return {
    a: sx,
    b: 0,
    c: 0,
    d: sy,
    e: cx - sx * cx,
    f: cy - sy * cy,
  };
}

export function rotateMatrix(angle: number, cx: number = 0, cy: number = 0): TransformMatrix {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    a: cos,
    b: sin,
    c: -sin,
    d: cos,
    e: cx - cos * cx + sin * cy,
    f: cy - sin * cx - cos * cy,
  };
}

export function skewMatrix(skewX: number, skewY: number): TransformMatrix {
  return {
    a: 1,
    b: Math.tan(skewY),
    c: Math.tan(skewX),
    d: 1,
    e: 0,
    f: 0,
  };
}

export function mirrorMatrix(horizontal: boolean, vertical: boolean, cx: number = 0, cy: number = 0): TransformMatrix {
  return {
    a: horizontal ? -1 : 1,
    b: 0,
    c: 0,
    d: vertical ? -1 : 1,
    e: cx * (horizontal ? 2 : 0),
    f: cy * (vertical ? 2 : 0),
  };
}

export function invertMatrix(matrix: TransformMatrix): TransformMatrix | null {
  const det = matrix.a * matrix.d - matrix.b * matrix.c;
  if (det === 0) return null;

  return {
    a: matrix.d / det,
    b: -matrix.b / det,
    c: -matrix.c / det,
    d: matrix.a / det,
    e: (matrix.c * matrix.f - matrix.d * matrix.e) / det,
    f: (matrix.b * matrix.e - matrix.a * matrix.f) / det,
  };
}
