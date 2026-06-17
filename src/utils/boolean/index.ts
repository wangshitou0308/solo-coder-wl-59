import { Contour, BezierAnchor, Point } from '../../types/glyph';
import { generateId } from '../math/id';
import { contourToPoints, getContourDirection } from '../math/path';
import { pointInPolygon } from '../math/geometry';

export type BooleanOperationType = 'union' | 'difference' | 'intersection' | 'xor';

export function performBooleanOperation(
  contourA: Contour,
  contourB: Contour,
  operation: BooleanOperationType
): Contour {
  const pointsA = contourToPoints(contourA, 30);
  const pointsB = contourToPoints(contourB, 30);

  let resultPoints: Point[];

  switch (operation) {
    case 'union':
      resultPoints = union(pointsA, pointsB);
      break;
    case 'difference':
      resultPoints = difference(pointsA, pointsB);
      break;
    case 'intersection':
      resultPoints = intersection(pointsA, pointsB);
      break;
    case 'xor':
      resultPoints = xor(pointsA, pointsB);
      break;
    default:
      resultPoints = pointsA;
  }

  const anchors = resultPoints.map(p => ({
    id: generateId(),
    x: p.x,
    y: p.y,
    type: 'corner' as const,
  }));

  return {
    id: generateId(),
    anchors,
    closed: true,
    direction: getContourDirection(anchors),
  };
}

function union(a: Point[], b: Point[]): Point[] {
  const result: Point[] = [];

  for (const p of a) {
    if (!pointInPolygon(p, b)) {
      result.push(p);
    }
  }

  for (const p of b) {
    if (!pointInPolygon(p, a)) {
      result.push(p);
    }
  }

  return sortPointsClockwise(result);
}

function difference(a: Point[], b: Point[]): Point[] {
  const result: Point[] = [];

  for (const p of a) {
    if (!pointInPolygon(p, b)) {
      result.push(p);
    }
  }

  const reversedB = [...b].reverse();
  for (const p of reversedB) {
    if (pointInPolygon(p, a)) {
      result.push(p);
    }
  }

  return result;
}

function intersection(a: Point[], b: Point[]): Point[] {
  const result: Point[] = [];

  for (const p of a) {
    if (pointInPolygon(p, b)) {
      result.push(p);
    }
  }

  return sortPointsClockwise(result);
}

function xor(a: Point[], b: Point[]): Point[] {
  const result: Point[] = [];

  for (const p of a) {
    if (!pointInPolygon(p, b)) {
      result.push(p);
    }
  }

  for (const p of b) {
    if (!pointInPolygon(p, a)) {
      result.push(p);
    }
  }

  return sortPointsClockwise(result);
}

function sortPointsClockwise(points: Point[]): Point[] {
  if (points.length < 3) return points;

  const centerX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const centerY = points.reduce((sum, p) => sum + p.y, 0) / points.length;

  return [...points].sort((a, b) => {
    const angleA = Math.atan2(a.y - centerY, a.x - centerX);
    const angleB = Math.atan2(b.y - centerY, b.x - centerX);
    return angleA - angleB;
  });
}

export function mergeContours(contours: Contour[]): Contour {
  const allPoints: Point[] = [];

  for (const contour of contours) {
    allPoints.push(...contour.anchors.map(a => ({ x: a.x, y: a.y })));
  }

  const sortedPoints = sortPointsClockwise(allPoints);
  const anchors = sortedPoints.map(p => ({
    id: generateId(),
    x: p.x,
    y: p.y,
    type: 'corner' as const,
  }));

  return {
    id: generateId(),
    anchors,
    closed: true,
    direction: getContourDirection(anchors),
  };
}

export function simplifyContour(contour: Contour, tolerance: number = 1): Contour {
  const points = contour.anchors.map(a => ({ x: a.x, y: a.y }));
  const simplified = douglasPeucker(points, tolerance);

  const anchors = simplified.map(p => ({
    id: generateId(),
    x: p.x,
    y: p.y,
    type: 'corner' as const,
  }));

  return {
    ...contour,
    anchors,
  };
}

function douglasPeucker(points: Point[], tolerance: number): Point[] {
  if (points.length <= 2) return points;

  let maxDistance = 0;
  let maxIndex = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const distance = perpDistance(points[i], points[0], points[points.length - 1]);
    if (distance > maxDistance) {
      maxDistance = distance;
      maxIndex = i;
    }
  }

  if (maxDistance > tolerance) {
    const left = douglasPeucker(points.slice(0, maxIndex + 1), tolerance);
    const right = douglasPeucker(points.slice(maxIndex), tolerance);
    return [...left.slice(0, -1), ...right];
  } else {
    return [points[0], points[points.length - 1]];
  }
}

function perpDistance(point: Point, lineStart: Point, lineEnd: Point): number {
  const A = point.x - lineStart.x;
  const B = point.y - lineStart.y;
  const C = lineEnd.x - lineStart.x;
  const D = lineEnd.y - lineStart.y;

  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = lenSq !== 0 ? dot / lenSq : -1;

  let xx, yy;

  if (param < 0) {
    xx = lineStart.x;
    yy = lineStart.y;
  } else if (param > 1) {
    xx = lineEnd.x;
    yy = lineEnd.y;
  } else {
    xx = lineStart.x + param * C;
    yy = lineStart.y + param * D;
  }

  return Math.hypot(point.x - xx, point.y - yy);
}
