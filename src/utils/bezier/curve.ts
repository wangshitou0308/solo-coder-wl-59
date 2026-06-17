import { Point } from '../../types/glyph';

export function deCasteljau(
  p0: Point, p1: Point, p2: Point, p3: Point, t: number
): [Point, Point, Point, Point, Point, Point] {
  const q0 = { x: p0.x + t * (p1.x - p0.x), y: p0.y + t * (p1.y - p0.y) };
  const q1 = { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) };
  const q2 = { x: p2.x + t * (p3.x - p2.x), y: p2.y + t * (p3.y - p2.y) };
  const q3 = { x: q0.x + t * (q1.x - q0.x), y: q0.y + t * (q1.y - q0.y) };
  const q4 = { x: q1.x + t * (q2.x - q1.x), y: q1.y + t * (q2.y - q1.y) };
  const q5 = { x: q3.x + t * (q4.x - q3.x), y: q3.y + t * (q4.y - q3.y) };
  return [q0, q1, q2, q3, q4, q5];
}

export function bezierPoint(
  p0: Point, p1: Point, p2: Point, p3: Point, t: number
): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
  };
}

export function bezierTangent(
  p0: Point, p1: Point, p2: Point, p3: Point, t: number
): Point {
  const mt = 1 - t;
  return {
    x: 3 * mt * mt * (p1.x - p0.x) + 6 * mt * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * mt * mt * (p1.y - p0.y) + 6 * mt * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
  };
}

export function adaptiveSubdivide(
  p0: Point, p1: Point, p2: Point, p3: Point,
  tolerance: number, depth: number = 0
): Point[] {
  const mid = bezierPoint(p0, p1, p2, p3, 0.5);
  const lineMid = { x: (p0.x + p3.x) / 2, y: (p0.y + p3.y) / 2 };
  const distance = Math.hypot(mid.x - lineMid.x, mid.y - lineMid.y);

  if (distance < tolerance || depth > 10) {
    return [p0, p3];
  }

  const [q0, q1, q2, q3, q4] = deCasteljau(p0, p1, p2, p3, 0.5);
  const left = adaptiveSubdivide(p0, q0, q1, q3, tolerance, depth + 1);
  const right = adaptiveSubdivide(q3, q4, q2, p3, tolerance, depth + 1);

  return [...left.slice(0, -1), ...right];
}

export function getSubdivisionTolerance(zoom: number): number {
  const baseTolerance = 0.5;
  return Math.max(0.1, baseTolerance / zoom);
}

export function pointToBezierDistance(
  point: Point,
  p0: Point, p1: Point, p2: Point, p3: Point,
  steps: number = 20
): { distance: number; t: number; closestPoint: Point } {
  let minDistance = Infinity;
  let minT = 0;
  let closestPoint: Point = p0;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const bp = bezierPoint(p0, p1, p2, p3, t);
    const dist = Math.hypot(point.x - bp.x, point.y - bp.y);
    if (dist < minDistance) {
      minDistance = dist;
      minT = t;
      closestPoint = bp;
    }
  }

  for (let i = 0; i < 3; i++) {
    const step = 1 / (steps * Math.pow(2, i + 1));
    const center = minT;
    for (const offset of [-step, 0, step]) {
      const t = Math.max(0, Math.min(1, center + offset));
      const bp = bezierPoint(p0, p1, p2, p3, t);
      const dist = Math.hypot(point.x - bp.x, point.y - bp.y);
      if (dist < minDistance) {
        minDistance = dist;
        minT = t;
        closestPoint = bp;
      }
    }
  }

  return { distance: minDistance, t: minT, closestPoint };
}

export function splitBezier(
  p0: Point, p1: Point, p2: Point, p3: Point, t: number
): [Point[], Point[]] {
  const [q0, q1, q2, q3, q4, q5] = deCasteljau(p0, p1, p2, p3, t);
  return [
    [p0, q0, q3, q5],
    [q5, q4, q2, p3],
  ];
}
