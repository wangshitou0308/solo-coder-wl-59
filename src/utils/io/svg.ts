import { Glyph, Contour, BezierAnchor } from '../../types/glyph';
import { ensureCorrectDirection } from '../math/path';

export function exportGlyphToSVG(glyph: Glyph, emUnits: number = 1000): string {
  const width = glyph.width;
  const height = emUnits;
  const viewBox = `0 0 ${width} ${height}`;

  const paths = glyph.contours
    .map((contour, index) => {
      const isOuter = index === 0;
      const correctedContour = ensureCorrectDirection(contour, isOuter);
      return contourToSVGPath(correctedContour);
    })
    .join(' ');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}">
  <g transform="matrix(1, 0, 0, -1, 0, ${height})">
    <path d="${paths}" fill="currentColor" />
  </g>
</svg>`;

  return svg;
}

function contourToSVGPath(contour: Contour): string {
  if (contour.anchors.length === 0) return '';

  const [first, ...rest] = contour.anchors;
  const parts: string[] = [`M ${first.x} ${first.y}`];

  for (let i = 0; i < rest.length; i++) {
    const prev = i === 0 ? first : rest[i - 1];
    const curr = rest[i];

    if (prev.handleOut || curr.handleIn) {
      const p1 = prev.handleOut || prev;
      const p2 = curr.handleIn || curr;
      parts.push(`C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${curr.x} ${curr.y}`);
    } else {
      parts.push(`L ${curr.x} ${curr.y}`);
    }
  }

  if (contour.closed) {
    const last = rest[rest.length - 1] || first;
    if (last.handleOut || first.handleIn) {
      const p1 = last.handleOut || last;
      const p2 = first.handleIn || first;
      parts.push(`C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${first.x} ${first.y}`);
    }
    parts.push('Z');
  }

  return parts.join(' ');
}

export function exportProjectToSVG(project: { glyphs: Glyph[]; emUnits: number }): string {
  const glyphs = project.glyphs.sort((a, b) => a.unicode - b.unicode);
  const maxWidth = Math.max(...glyphs.map(g => g.width));
  const height = project.emUnits;
  const spacing = 100;
  const totalWidth = glyphs.reduce((sum, g) => sum + g.width + spacing, -spacing);

  const paths: string[] = [];
  let xOffset = 0;

  for (const glyph of glyphs) {
    const contourPaths = glyph.contours
      .map((contour, index) => {
        const isOuter = index === 0;
        const correctedContour = ensureCorrectDirection(contour, isOuter);
        const d = contourToSVGPath(correctedContour);
        return `<path d="${d}" transform="translate(${xOffset}, 0)" />`;
      })
      .join('\n      ');
    paths.push(contourPaths);
    xOffset += glyph.width + spacing;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${height}" width="${totalWidth}" height="${height}">
  <g transform="matrix(1, 0, 0, -1, 0, ${height})">
    ${paths.join('\n    ')}
  </g>
</svg>`;
}

export function downloadSVG(svgContent: string, fileName: string): void {
  const blob = new Blob([svgContent], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.svg') ? fileName : `${fileName}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
