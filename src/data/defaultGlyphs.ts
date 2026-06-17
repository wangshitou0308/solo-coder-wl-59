import { Glyph, Contour } from '../types/glyph';
import { generateId } from '../utils/math/id';
import { createRectangleContour, createEllipseContour } from '../utils/bezier/shapes';
import { ensureCorrectDirection } from '../utils/math/path';

const createLetterA = (): Contour[] => {
  const stemWidth = 100;
  const height = 700;
  const baseWidth = 600;
  const topWidth = 200;
  const crossbarY = 300;
  const crossbarHeight = 80;

  const leftStem: Contour = ensureCorrectDirection({
    id: generateId(),
    closed: true,
    direction: 'clockwise',
    anchors: [
      { id: generateId(), x: 0, y: 0, type: 'corner' },
      { id: generateId(), x: stemWidth, y: 0, type: 'corner' },
      { id: generateId(), x: (baseWidth - topWidth) / 2 + topWidth - stemWidth, y: height, type: 'corner' },
      { id: generateId(), x: (baseWidth - topWidth) / 2, y: height, type: 'corner' },
    ],
  }, true);

  const rightStem: Contour = ensureCorrectDirection({
    id: generateId(),
    closed: true,
    direction: 'clockwise',
    anchors: [
      { id: generateId(), x: baseWidth - stemWidth, y: 0, type: 'corner' },
      { id: generateId(), x: baseWidth, y: 0, type: 'corner' },
      { id: generateId(), x: (baseWidth + topWidth) / 2, y: height, type: 'corner' },
      { id: generateId(), x: (baseWidth + topWidth) / 2 - stemWidth, y: height, type: 'corner' },
    ],
  }, true);

  const crossbar: Contour = ensureCorrectDirection({
    id: generateId(),
    closed: true,
    direction: 'clockwise',
    anchors: [
      { id: generateId(), x: (baseWidth - topWidth) / 2 + stemWidth + 50, y: crossbarY, type: 'corner' },
      { id: generateId(), x: (baseWidth + topWidth) / 2 - stemWidth - 50, y: crossbarY, type: 'corner' },
      { id: generateId(), x: (baseWidth + topWidth) / 2 - stemWidth - 50, y: crossbarY + crossbarHeight, type: 'corner' },
      { id: generateId(), x: (baseWidth - topWidth) / 2 + stemWidth + 50, y: crossbarY + crossbarHeight, type: 'corner' },
    ],
  }, true);

  return [leftStem, rightStem, crossbar];
};

const createLetterB = (): Contour[] => {
  const stemWidth = 120;
  const height = 700;
  const width = 500;
  const bowlRadiusX = (width - stemWidth) / 2;
  const bowlRadiusY = height / 4 - 20;

  const stem: Contour = ensureCorrectDirection({
    id: generateId(),
    closed: true,
    direction: 'clockwise',
    anchors: [
      { id: generateId(), x: 0, y: 0, type: 'corner' },
      { id: generateId(), x: stemWidth, y: 0, type: 'corner' },
      { id: generateId(), x: stemWidth, y: height, type: 'corner' },
      { id: generateId(), x: 0, y: height, type: 'corner' },
    ],
  }, true);

  const upperBowl = createEllipseContour(
    stemWidth + bowlRadiusX,
    height * 0.75,
    bowlRadiusX,
    bowlRadiusY
  );
  upperBowl.id = generateId();
  ensureCorrectDirection(upperBowl, true);

  const lowerBowl = createEllipseContour(
    stemWidth + bowlRadiusX,
    height * 0.25,
    bowlRadiusX,
    bowlRadiusY
  );
  lowerBowl.id = generateId();
  ensureCorrectDirection(lowerBowl, true);

  const innerHole1 = createEllipseContour(
    stemWidth + bowlRadiusX,
    height * 0.75,
    bowlRadiusX - 60,
    bowlRadiusY - 60
  );
  innerHole1.id = generateId();
  innerHole1.direction = 'counterclockwise';

  const innerHole2 = createEllipseContour(
    stemWidth + bowlRadiusX,
    height * 0.25,
    bowlRadiusX - 60,
    bowlRadiusY - 60
  );
  innerHole2.id = generateId();
  innerHole2.direction = 'counterclockwise';

  return [stem, upperBowl, lowerBowl, innerHole1, innerHole2];
};

const createLetterO = (): Contour[] => {
  const width = 500;
  const height = 700;
  const thickness = 100;

  const outer = createEllipseContour(width / 2, height / 2, width / 2, height / 2);
  outer.id = generateId();
  outer.direction = 'clockwise';

  const inner = createEllipseContour(
    width / 2,
    height / 2,
    width / 2 - thickness,
    height / 2 - thickness
  );
  inner.id = generateId();
  inner.direction = 'counterclockwise';

  return [outer, inner];
};

export const createDefaultGlyph = (unicode: number): Glyph => {
  const char = String.fromCodePoint(unicode);
  let contours: Contour[] = [];

  if (char === 'A' || char === 'a') {
    contours = createLetterA();
  } else if (char === 'B' || char === 'b') {
    contours = createLetterB();
  } else if (char === 'O' || char === 'o') {
    contours = createLetterO();
  }

  return {
    id: generateId(),
    unicode,
    name: `glyph_${unicode.toString(16).toUpperCase().padStart(4, '0')}`,
    contours,
    width: 600,
    advanceWidth: 600,
    leftSideBearing: 50,
    rightSideBearing: 50,
    layerId: 'default',
    visible: true,
    locked: false,
  };
};

export const createDefaultGlyphs = (): Glyph[] => {
  const glyphs: Glyph[] = [];
  const defaultChars = [65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90];

  for (const code of defaultChars) {
    const glyph = createDefaultGlyph(code);
    if (glyph.contours.length === 0) {
      glyph.contours = [
        createRectangleContour(100, 0, 400, 700),
      ];
    }
    glyphs.push(glyph);
  }

  return glyphs;
};
