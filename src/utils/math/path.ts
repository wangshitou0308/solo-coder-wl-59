import { BezierAnchor, Contour, Point } from '../../types/glyph';

export function getContourDirection(anchors: BezierAnchor[]): 'clockwise' | 'counterclockwise' {
  let area = 0;
  const n = anchors.length;

  for (let i = 0; i < n; i++) {
    const p1 = anchors[i];
    const p2 = anchors[(i + 1) % n];
    area += p1.x * p2.y - p2.x * p1.y;
  }

  return area > 0 ? 'counterclockwise' : 'clockwise';
}

export function reverseContour(contour: Contour): Contour {
  const reversedAnchors = [...contour.anchors].reverse().map(anchor => ({
    ...anchor,
    handleIn: anchor.handleOut ? { ...anchor.handleOut } : undefined,
    handleOut: anchor.handleIn ? { ...anchor.handleIn } : undefined,
  }));

  return {
    ...contour,
    anchors: reversedAnchors,
    direction: contour.direction === 'clockwise' ? 'counterclockwise' : 'clockwise',
  };
}

export function ensureCorrectDirection(contour: Contour, isOuter: boolean): Contour {
  const direction = getContourDirection(contour.anchors);
  const desired = isOuter ? 'clockwise' : 'counterclockwise';
  return direction !== desired ? reverseContour(contour) : contour;
}

export function contourToPoints(contour: Contour, segments: number = 20): Point[] {
  const points: Point[] = [];
  const { anchors } = contour;

  for (let i = 0; i < anchors.length; i++) {
    const p0 = anchors[i];
    const p3 = anchors[(i + 1) % anchors.length];
    const p1 = p0.handleOut || p0;
    const p2 = p3.handleIn || p3;

    for (let t = 0; t < segments; t++) {
      const tt = t / segments;
      const mt = 1 - tt;
      points.push({
        x: mt * mt * mt * p0.x + 3 * mt * mt * tt * p1.x + 3 * mt * tt * tt * p2.x + tt * tt * tt * p3.x,
        y: mt * mt * mt * p0.y + 3 * mt * mt * tt * p1.y + 3 * mt * tt * tt * p2.y + tt * tt * tt * p3.y,
      });
    }
  }

  return points;
}

export function getContourArea(contour: Contour): number {
  const points = contourToPoints(contour, 30);
  let area = 0;
  const n = points.length;

  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    area += p1.x * p2.y - p2.x * p1.y;
  }

  return Math.abs(area) / 2;
}
