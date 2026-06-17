import { KerningPair } from '../../types/font';

export interface TextLayoutOptions {
  fontSize: number;
  letterSpacing: number;
  lineHeight: number;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  maxWidth?: number;
  unitsPerEm: number;
}

export interface GlyphPosition {
  unicode: number;
  x: number;
  y: number;
  advanceWidth: number;
}

export interface LineLayout {
  text: string;
  glyphs: GlyphPosition[];
  width: number;
  height: number;
  xOffset: number;
}

export function layoutText(
  text: string,
  getAdvanceWidth: (unicode: number) => number,
  options: TextLayoutOptions,
  kerningPairs: KerningPair[] = []
): LineLayout[] {
  const { fontSize, letterSpacing, lineHeight, textAlign, maxWidth, unitsPerEm } = options;
  const scale = fontSize / unitsPerEm;

  const kerningMap = new Map<string, number>();
  for (const pair of kerningPairs) {
    kerningMap.set(`${pair.first}-${pair.second}`, pair.value);
  }

  const lines: LineLayout[] = [];
  const paragraphs = text.split('\n');

  for (const paragraph of paragraphs) {
    let currentLine: GlyphPosition[] = [];
    let currentWidth = 0;

    for (let i = 0; i < paragraph.length; i++) {
      const char = paragraph[i];
      const unicode = char.charCodeAt(0);
      const advanceWidth = getAdvanceWidth(unicode) * scale;
      
      let kerning = 0;
      if (i > 0) {
        const prevUnicode = paragraph.charCodeAt(i - 1);
        kerning = (kerningMap.get(`${prevUnicode}-${unicode}`) || 0) * scale;
      }

      const totalAdvance = advanceWidth + letterSpacing + kerning;

      if (maxWidth && currentWidth + totalAdvance > maxWidth && currentLine.length > 0) {
        const lineWidth = currentWidth;
        lines.push({
          text: currentLine.map(g => String.fromCharCode(g.unicode)).join(''),
          glyphs: currentLine,
          width: lineWidth,
          height: fontSize * lineHeight,
          xOffset: getTextAlignOffset(lineWidth, maxWidth, textAlign),
        });
        currentLine = [];
        currentWidth = 0;
      }

      currentLine.push({
        unicode,
        x: currentWidth,
        y: 0,
        advanceWidth: totalAdvance,
      });
      currentWidth += totalAdvance;
    }

    if (currentLine.length > 0 || paragraph.length === 0) {
      const lineWidth = currentWidth;
      lines.push({
        text: currentLine.map(g => String.fromCharCode(g.unicode)).join(''),
        glyphs: currentLine,
        width: lineWidth,
        height: fontSize * lineHeight,
        xOffset: getTextAlignOffset(lineWidth, maxWidth, textAlign),
      });
    }
  }

  return lines;
}

function getTextAlignOffset(
  lineWidth: number,
  maxWidth: number | undefined,
  textAlign: string
): number {
  if (!maxWidth) return 0;
  
  switch (textAlign) {
    case 'center':
      return (maxWidth - lineWidth) / 2;
    case 'right':
      return maxWidth - lineWidth;
    default:
      return 0;
  }
}

export function getKerningValue(
  first: number,
  second: number,
  kerningPairs: KerningPair[]
): number {
  const pair = kerningPairs.find(p => p.first === first && p.second === second);
  return pair?.value || 0;
}

export function setKerningValue(
  first: number,
  second: number,
  value: number,
  kerningPairs: KerningPair[]
): KerningPair[] {
  const existingIndex = kerningPairs.findIndex(p => p.first === first && p.second === second);
  
  if (existingIndex >= 0) {
    if (value === 0) {
      return kerningPairs.filter((_, i) => i !== existingIndex);
    }
    const newPairs = [...kerningPairs];
    newPairs[existingIndex] = { ...newPairs[existingIndex], value };
    return newPairs;
  } else if (value !== 0) {
    return [...kerningPairs, { first, second, value }];
  }
  
  return kerningPairs;
}

export function measureTextWidth(
  text: string,
  getAdvanceWidth: (unicode: number) => number,
  options: {
    fontSize: number;
    letterSpacing: number;
    unitsPerEm: number;
  },
  kerningPairs: KerningPair[] = []
): number {
  const { fontSize, letterSpacing, unitsPerEm } = options;
  const scale = fontSize / unitsPerEm;
  let width = 0;

  for (let i = 0; i < text.length; i++) {
    const unicode = text.charCodeAt(i);
    width += getAdvanceWidth(unicode) * scale + letterSpacing;
    
    if (i > 0) {
      const prevUnicode = text.charCodeAt(i - 1);
      const kerning = getKerningValue(prevUnicode, unicode, kerningPairs);
      width += kerning * scale;
    }
  }

  return width;
}
