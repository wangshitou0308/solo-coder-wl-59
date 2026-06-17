import { BezierAnchor, Contour, Point } from '../../types/glyph';
import { generateId } from '../math/id';
import { getContourDirection } from '../math/path';

export function createRectangleContour(
  x: number, y: number, width: number, height: number
): Contour {
  const anchors: BezierAnchor[] = [
    { id: generateId(), x, y, type: 'corner' },
    { id: generateId(), x: x + width, y, type: 'corner' },
    { id: generateId(), x: x + width, y: y + height, type: 'corner' },
    { id: generateId(), x, y: y + height, type: 'corner' },
  ];

  return {
    id: generateId(),
    anchors,
    closed: true,
    direction: getContourDirection(anchors),
  };
}

export function createEllipseContour(
  cx: number, cy: number, rx: number, ry: number, segments: number = 8
): Contour {
  const anchors: BezierAnchor[] = [];
  const kappa = 0.5522847498;

  for (let i = 0; i < segments; i++) {
    const angle1 = (i / segments) * Math.PI * 2;
    const angle2 = ((i + 1) / segments) * Math.PI * 2;

    const x1 = cx + rx * Math.cos(angle1);
    const y1 = cy + ry * Math.sin(angle1);
    const x2 = cx + rx * Math.cos(angle2);
    const y2 = cy + ry * Math.sin(angle2);

    const handleLength = kappa * Math.min(rx, ry);
    const handleAngle1 = angle1 + Math.PI / 2;
    const handleAngle2 = angle2 - Math.PI / 2;

    anchors.push({
      id: generateId(),
      x: x1,
      y: y1,
      type: 'smooth',
      handleOut: {
        x: x1 + handleLength * Math.cos(handleAngle1),
        y: y1 + handleLength * Math.sin(handleAngle1),
      },
      handleIn: {
        x: x1 - handleLength * Math.cos(handleAngle1),
        y: y1 - handleLength * Math.sin(handleAngle1),
      },
    });

    if (i === segments - 1) {
      anchors[0].handleIn = {
        x: x2 + handleLength * Math.cos(handleAngle2),
        y: y2 + handleLength * Math.sin(handleAngle2),
      };
    }
  }

  return {
    id: generateId(),
    anchors,
    closed: true,
    direction: getContourDirection(anchors),
  };
}

export function createPolygonContour(
  points: Point[]
): Contour {
  const anchors: BezierAnchor[] = points.map(p => ({
    id: generateId(),
    x: p.x,
    y: p.y,
    type: 'corner',
  }));

  return {
    id: generateId(),
    anchors,
    closed: true,
    direction: getContourDirection(anchors),
  };
}

export function createRegularPolygonContour(
  cx: number, cy: number, radius: number, sides: number, rotation: number = 0
): Contour {
  const points: Point[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    points.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return createPolygonContour(points);
}

export function createStarContour(
  cx: number, cy: number, outerRadius: number, innerRadius: number,
  points: number, rotation: number = 0
): Contour {
  const pts: Point[] = [];
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = rotation + (i / (points * 2)) * Math.PI * 2;
    pts.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return createPolygonContour(pts);
}

export function convertToBezierContour(contour: Contour): Contour {
  const newAnchors = contour.anchors.map(anchor => {
    if (anchor.type === 'corner') {
      const prev = getPreviousAnchor(contour.anchors, anchor);
      const next = getNextAnchor(contour.anchors, anchor);
      
      const dx1 = anchor.x - prev.x;
      const dy1 = anchor.y - prev.y;
      const dx2 = next.x - anchor.x;
      const dy2 = next.y - anchor.y;
      
      const len1 = Math.hypot(dx1, dy1);
      const len2 = Math.hypot(dx2, dy2);
      
      const handleLength = Math.min(len1, len2) * 0.3;
      const angle1 = Math.atan2(dy1, dx1);
      const angle2 = Math.atan2(dy2, dx2);
      
      return {
        ...anchor,
        type: 'smooth' as const,
        handleIn: {
          x: anchor.x - handleLength * Math.cos(angle1),
          y: anchor.y - handleLength * Math.sin(angle1),
        },
        handleOut: {
          x: anchor.x + handleLength * Math.cos(angle2),
          y: anchor.y + handleLength * Math.sin(angle2),
        },
      };
    }
    return anchor;
  });

  return {
    ...contour,
    anchors: newAnchors,
  };
}

function getPreviousAnchor(anchors: BezierAnchor[], anchor: BezierAnchor): BezierAnchor {
  const index = anchors.findIndex(a => a.id === anchor.id);
  return anchors[(index - 1 + anchors.length) % anchors.length];
}

function getNextAnchor(anchors: BezierAnchor[], anchor: BezierAnchor): BezierAnchor {
  const index = anchors.findIndex(a => a.id === anchor.id);
  return anchors[(index + 1) % anchors.length];
}
