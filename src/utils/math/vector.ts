import { Point } from '../../types/glyph';

export function add(a: Point, b: Point): Point {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function mul(p: Point, scalar: number): Point {
  return { x: p.x * scalar, y: p.y * scalar };
}

export function div(p: Point, scalar: number): Point {
  return { x: p.x / scalar, y: p.y / scalar };
}

export function length(p: Point): number {
  return Math.hypot(p.x, p.y);
}

export function normalize(p: Point): Point {
  const len = length(p);
  if (len === 0) return { x: 0, y: 0 };
  return div(p, len);
}

export function dot(a: Point, b: Point): number {
  return a.x * b.x + a.y * b.y;
}

export function cross(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function lerp(a: Point, b: Point, t: number): Point {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

export function reflect(p: Point, normal: Point): Point {
  const d = 2 * dot(p, normal);
  return { x: p.x - d * normal.x, y: p.y - d * normal.y };
}
