import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { useGlyphStore } from '../../store/useGlyphStore';
import { useFontStore } from '../../store/useFontStore';
import { adaptiveSubdivide, getSubdivisionTolerance, bezierPoint, splitBezier, pointToBezierDistance } from '../../utils/bezier/curve';
import { transformPoint, createIdentityMatrix, translateMatrix, scaleMatrix, multiplyMatrices, invertMatrix } from '../../utils/transform/matrix';
import { pointToLineDistance, pointInPolygon, snapPointToGrid } from '../../utils/math/geometry';
import { getContourDirection, reverseContour, ensureCorrectDirection } from '../../utils/math/path';
import { createRectangleContour, createEllipseContour, convertToBezierContour } from '../../utils/bezier/shapes';
import { rafThrottle } from '../../utils/performance/throttle';
import { generateId } from '../../utils/math/id';
import { BezierAnchor, Contour, Point, AnchorType } from '../../types/glyph';
import { cn } from '../../lib/utils';

interface DragState {
  isDragging: boolean;
  type: 'anchor' | 'handle-in' | 'handle-out' | 'pan' | 'marquee' | 'shape' | null;
  anchorId?: string;
  contourId?: string;
  handleType?: 'in' | 'out';
  startPoint?: Point;
  lastPoint?: Point;
  originalAnchors?: Map<string, BezierAnchor>;
  shapeType?: 'rectangle' | 'ellipse' | 'polygon';
  shapeStart?: Point;
}

const ANCHOR_RADIUS = 5;
const HANDLE_RADIUS = 4;
const HIT_TOLERANCE = 8;
const EM_SQUARE = 1000;
const ASCENDER = 700;
const DESCENDER = -300;
const X_HEIGHT = 450;
const BASELINE = 0;

export function GlyphEditor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    activeTool,
    canvasState,
    setCanvasState,
    renderOptions,
    selection,
    setSelection,
    pushUndo,
  } = useAppStore();

  const {
    activeGlyph,
    activeGlyphId,
    addContour,
    addAnchor,
    moveAnchor,
    moveHandle,
    cycleAnchorType,
    setSelectedContourIds,
    selectedContours,
    updateContour,
  } = useGlyphStore();

  const { getAxisCoordinates, loadedFonts, activeFontId } = useFontStore();

  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    type: null,
  });

  const [hoveredElement, setHoveredElement] = useState<{
    type: 'anchor' | 'handle' | 'contour';
    contourId?: string;
    anchorId?: string;
    handleType?: 'in' | 'out';
  } | null>(null);

  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });

  const worldToScreen = useCallback(
    (point: Point): Point => {
      const { zoom, panX, panY } = canvasState;
      const centerX = canvasSize.width / 2;
      const centerY = canvasSize.height / 2;
      return {
        x: centerX + panX + point.x * zoom,
        y: centerY - panY - point.y * zoom,
      };
    },
    [canvasState, canvasSize]
  );

  const screenToWorld = useCallback(
    (point: Point): Point => {
      const { zoom, panX, panY } = canvasState;
      const centerX = canvasSize.width / 2;
      const centerY = canvasSize.height / 2;
      return {
        x: (point.x - centerX - panX) / zoom,
        y: (centerY - panY - point.y) / zoom,
      };
    },
    [canvasState, canvasSize]
  );

  const findAnchorAtPoint = useCallback(
    (worldPoint: Point): { contourId: string; anchorId: string; distance: number } | null => {
      if (!activeGlyph?.contours) return null;

      let closest = null;
      let minDist = HIT_TOLERANCE / canvasState.zoom;

      for (const contour of activeGlyph.contours) {
        for (const anchor of contour.anchors) {
          const dist = Math.hypot(anchor.x - worldPoint.x, anchor.y - worldPoint.y);
          if (dist < minDist) {
            minDist = dist;
            closest = { contourId: contour.id, anchorId: anchor.id, distance: dist };
          }
        }
      }

      return closest;
    },
    [activeGlyph, canvasState.zoom]
  );

  const findHandleAtPoint = useCallback(
    (worldPoint: Point): { contourId: string; anchorId: string; handleType: 'in' | 'out'; distance: number } | null => {
      if (!activeGlyph?.contours) return null;

      let closest = null;
      let minDist = HIT_TOLERANCE / canvasState.zoom;

      for (const contour of activeGlyph.contours) {
        for (const anchor of contour.anchors) {
          if (anchor.handleIn) {
            const dist = Math.hypot(anchor.handleIn.x - worldPoint.x, anchor.handleIn.y - worldPoint.y);
            if (dist < minDist) {
              minDist = dist;
              closest = { contourId: contour.id, anchorId: anchor.id, handleType: 'in' as const, distance: dist };
            }
          }
          if (anchor.handleOut) {
            const dist = Math.hypot(anchor.handleOut.x - worldPoint.x, anchor.handleOut.y - worldPoint.y);
            if (dist < minDist) {
              minDist = dist;
              closest = { contourId: contour.id, anchorId: anchor.id, handleType: 'out' as const, distance: dist };
            }
          }
        }
      }

      return closest;
    },
    [activeGlyph]
  );

  const findContourAtPoint = useCallback(
    (worldPoint: Point): { contourId: string; distance: number } | null => {
      if (!activeGlyph?.contours) return null;

      let closest = null;
      let minDist = HIT_TOLERANCE / canvasState.zoom;
      const tolerance = getSubdivisionTolerance(canvasState.zoom);

      for (const contour of activeGlyph.contours) {
        if (contour.anchors.length < 2) continue;

        for (let i = 0; i < contour.anchors.length; i++) {
          const anchor = contour.anchors[i];
          const nextIndex = (i + 1) % contour.anchors.length;
          const nextAnchor = contour.anchors[nextIndex];

          let dist = Infinity;

          if (anchor.handleOut && nextAnchor.handleIn) {
            const result = pointToBezierDistance(
              worldPoint,
              { x: anchor.x, y: anchor.y },
              anchor.handleOut,
              nextAnchor.handleIn,
              { x: nextAnchor.x, y: nextAnchor.y },
              20
            );
            dist = result.distance;
          } else if (anchor.handleOut) {
            const p0 = { x: anchor.x, y: anchor.y };
            const p1 = anchor.handleOut;
            const p2 = { x: nextAnchor.x, y: nextAnchor.y };
            const p3 = { x: nextAnchor.x, y: nextAnchor.y };
            const result = pointToBezierDistance(worldPoint, p0, p1, p2, p3, 20);
            dist = result.distance;
          } else {
            dist = pointToLineDistance(
              worldPoint,
              { x: anchor.x, y: anchor.y },
              { x: nextAnchor.x, y: nextAnchor.y }
            );
          }

          if (dist < minDist) {
            minDist = dist;
            closest = { contourId: contour.id, distance: dist };
          }
        }
      }

      return closest;
    },
    [activeGlyph, canvasState.zoom]
  );

  const renderGrid = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (!renderOptions.showGrid) return;

      const { zoom } = canvasState;
      const gridSize = 50;
      const majorInterval = 5;

      const screenGridSize = gridSize * zoom;

      const startX = Math.floor(-canvasState.panX / screenGridSize) * screenGridSize + canvasSize.width / 2;
      const startY = Math.floor(-canvasState.panY / screenGridSize) * screenGridSize + canvasSize.height / 2;

      ctx.strokeStyle = 'var(--canvas-grid-color)';
      ctx.lineWidth = 1;

      for (let x = startX; x < canvasSize.width; x += screenGridSize) {
        const gridX = Math.round((x - canvasSize.width / 2 - canvasState.panX) / zoom / gridSize);
        ctx.strokeStyle = gridX % majorInterval === 0 ? 'var(--canvas-grid-major-color)' : 'var(--canvas-grid-color)';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvasSize.height);
        ctx.stroke();
      }

      for (let y = startY; y < canvasSize.height; y += screenGridSize) {
        const gridY = Math.round((y - canvasSize.height / 2 + canvasState.panY) / zoom / gridSize);
        ctx.strokeStyle = gridY % majorInterval === 0 ? 'var(--canvas-grid-major-color)' : 'var(--canvas-grid-color)';
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvasSize.width, y);
        ctx.stroke();
      }
    },
    [renderOptions.showGrid, canvasState, canvasSize]
  );

  const renderGuides = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (!renderOptions.showGuides) return;

      const guides = [
        { y: ASCENDER, label: '上升线', color: 'var(--color-accent-purple)' },
        { y: X_HEIGHT, label: 'x高度', color: 'var(--color-accent-green)' },
        { y: BASELINE, label: '基线', color: 'var(--color-accent-blue)' },
        { y: DESCENDER, label: '下降线', color: 'var(--color-accent-orange)' },
      ];

      for (const guide of guides) {
        const screenPos = worldToScreen({ x: 0, y: guide.y });

        ctx.strokeStyle = guide.color;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(0, screenPos.y);
        ctx.lineTo(canvasSize.width, screenPos.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = guide.color;
        ctx.font = '10px JetBrains Mono';
        ctx.textAlign = 'left';
        ctx.fillText(guide.label, 8, screenPos.y - 4);
      }

      const emSquare = {
        left: worldToScreen({ x: 0, y: ASCENDER }),
        right: worldToScreen({ x: EM_SQUARE, y: ASCENDER }),
        bottom: worldToScreen({ x: 0, y: DESCENDER }),
      };

      ctx.strokeStyle = 'var(--color-text-tertiary)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.strokeRect(emSquare.left.x, emSquare.bottom.y, emSquare.right.x - emSquare.left.x, emSquare.left.y - emSquare.bottom.y);
      ctx.setLineDash([]);
    },
    [renderOptions.showGuides, worldToScreen, canvasSize]
  );

  const renderContours = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (!activeGlyph?.contours) return;

      const tolerance = getSubdivisionTolerance(canvasState.zoom);

      for (const contour of activeGlyph.contours) {
        if (contour.anchors.length < 2) continue;

        const isSelected = selectedContours.includes(contour.id);
        const direction = getContourDirection(contour.anchors);

        ctx.beginPath();

        const firstPoint = worldToScreen({ x: contour.anchors[0].x, y: contour.anchors[0].y });
        ctx.moveTo(firstPoint.x, firstPoint.y);

        for (let i = 1; i <= contour.anchors.length; i++) {
          const currentIndex = i % contour.anchors.length;
          const prevIndex = (i - 1) % contour.anchors.length;
          const currentAnchor = contour.anchors[currentIndex];
          const prevAnchor = contour.anchors[prevIndex];

          if (!contour.closed && i === contour.anchors.length) break;

          if (prevAnchor.handleOut && currentAnchor.handleIn) {
            const points = adaptiveSubdivide(
              { x: prevAnchor.x, y: prevAnchor.y },
              prevAnchor.handleOut,
              currentAnchor.handleIn,
              { x: currentAnchor.x, y: currentAnchor.y },
              tolerance
            );

            for (let j = 1; j < points.length; j++) {
              const sp = worldToScreen(points[j]);
              ctx.lineTo(sp.x, sp.y);
            }
          } else if (prevAnchor.handleOut) {
            const points = adaptiveSubdivide(
              { x: prevAnchor.x, y: prevAnchor.y },
              prevAnchor.handleOut,
              { x: currentAnchor.x, y: currentAnchor.y },
              { x: currentAnchor.x, y: currentAnchor.y },
              tolerance
            );

            for (let j = 1; j < points.length; j++) {
              const sp = worldToScreen(points[j]);
              ctx.lineTo(sp.x, sp.y);
            }
          } else {
            const sp = worldToScreen({ x: currentAnchor.x, y: currentAnchor.y });
            ctx.lineTo(sp.x, sp.y);
          }
        }

        if (contour.closed) {
          ctx.closePath();
        }

        const fillColor = direction === 'clockwise'
          ? 'rgba(74, 222, 128, 0.3)'
          : 'rgba(255, 107, 107, 0.3)';

        ctx.fillStyle = isSelected ? 'rgba(0, 212, 255, 0.2)' : fillColor;
        ctx.fill();

        ctx.strokeStyle = isSelected ? 'var(--color-accent-blue)' : 'var(--color-accent-green)';
        ctx.lineWidth = isSelected ? 2 : 1.5;
        ctx.stroke();
      }
    },
    [activeGlyph, canvasState.zoom, selectedContours, worldToScreen]
  );

  const renderAnchors = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (!activeGlyph?.contours) return;

      for (const contour of activeGlyph.contours) {
        const isContourSelected = selectedContours.includes(contour.id);

        for (const anchor of contour.anchors) {
          const isAnchorSelected = selection?.anchorIds?.includes(anchor.id) || false;
          const isHovered = hoveredElement?.anchorId === anchor.id && hoveredElement?.type === 'anchor';

          if (anchor.handleIn || anchor.handleOut) {
            const anchorScreen = worldToScreen({ x: anchor.x, y: anchor.y });

            if (anchor.handleIn) {
              const handleInScreen = worldToScreen(anchor.handleIn);
              ctx.strokeStyle = 'var(--color-accent-orange)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(anchorScreen.x, anchorScreen.y);
              ctx.lineTo(handleInScreen.x, handleInScreen.y);
              ctx.stroke();

              const isHandleHovered = hoveredElement?.anchorId === anchor.id &&
                hoveredElement?.handleType === 'in' &&
                hoveredElement?.type === 'handle';

              ctx.fillStyle = isHandleHovered ? 'var(--color-accent-blue)' : 'var(--color-accent-orange)';
              ctx.beginPath();
              ctx.arc(handleInScreen.x, handleInScreen.y, HANDLE_RADIUS * (isHandleHovered ? 1.3 : 1), 0, Math.PI * 2);
              ctx.fill();
            }

            if (anchor.handleOut) {
              const handleOutScreen = worldToScreen(anchor.handleOut);
              ctx.strokeStyle = 'var(--color-accent-orange)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(anchorScreen.x, anchorScreen.y);
              ctx.lineTo(handleOutScreen.x, handleOutScreen.y);
              ctx.stroke();

              const isHandleHovered = hoveredElement?.anchorId === anchor.id &&
                hoveredElement?.handleType === 'out' &&
                hoveredElement?.type === 'handle';

              ctx.fillStyle = isHandleHovered ? 'var(--color-accent-blue)' : 'var(--color-accent-orange)';
              ctx.beginPath();
              ctx.arc(handleOutScreen.x, handleOutScreen.y, HANDLE_RADIUS * (isHandleHovered ? 1.3 : 1), 0, Math.PI * 2);
              ctx.fill();
            }
          }

          const anchorScreen = worldToScreen({ x: anchor.x, y: anchor.y });

          let fillColor = 'var(--color-bg-secondary)';
          let strokeColor = 'var(--color-text-secondary)';
          let radius = ANCHOR_RADIUS;

          if (isAnchorSelected) {
            fillColor = 'var(--color-accent-blue)';
            strokeColor = 'var(--color-accent-blue)';
            radius = ANCHOR_RADIUS + 1;
          } else if (isHovered) {
            strokeColor = 'var(--color-accent-blue)';
            radius = ANCHOR_RADIUS + 1;
          } else if (isContourSelected) {
            strokeColor = 'var(--color-accent-blue)';
          }

          if (anchor.type === 'corner') {
            ctx.fillStyle = fillColor;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.rect(anchorScreen.x - radius, anchorScreen.y - radius, radius * 2, radius * 2);
            ctx.fill();
            ctx.stroke();
          } else if (anchor.type === 'smooth') {
            ctx.fillStyle = fillColor;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(anchorScreen.x, anchorScreen.y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = fillColor;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(anchorScreen.x, anchorScreen.y - radius);
            ctx.lineTo(anchorScreen.x + radius, anchorScreen.y);
            ctx.lineTo(anchorScreen.x, anchorScreen.y + radius);
            ctx.lineTo(anchorScreen.x - radius, anchorScreen.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
      }
    },
    [activeGlyph, selectedContours, selection?.anchorIds, hoveredElement, worldToScreen]
  );

  const renderFontPreview = useCallback(
    (ctx: CanvasRenderingContext2D) => {
      if (loadedFonts.length === 0 || !activeGlyph) return;

      const coordinates = getAxisCoordinates(activeFontId!);
      const fontGlyph = null;

      if (!fontGlyph?.contours) return;

      const tolerance = getSubdivisionTolerance(canvasState.zoom);

      ctx.save();
      ctx.globalAlpha = 0.3;

      for (const contour of fontGlyph.contours) {
        if (contour.anchors.length < 2) continue;

        ctx.beginPath();

        const firstPoint = worldToScreen({ x: contour.anchors[0].x, y: contour.anchors[0].y });
        ctx.moveTo(firstPoint.x, firstPoint.y);

        for (let i = 1; i <= contour.anchors.length; i++) {
          const currentIndex = i % contour.anchors.length;
          const prevIndex = (i - 1) % contour.anchors.length;
          const currentAnchor = contour.anchors[currentIndex];
          const prevAnchor = contour.anchors[prevIndex];

          if (!contour.closed && i === contour.anchors.length) break;

          if (prevAnchor.handleOut && currentAnchor.handleIn) {
            const points = adaptiveSubdivide(
              { x: prevAnchor.x, y: prevAnchor.y },
              prevAnchor.handleOut,
              currentAnchor.handleIn,
              { x: currentAnchor.x, y: currentAnchor.y },
              tolerance
            );

            for (let j = 1; j < points.length; j++) {
              const sp = worldToScreen(points[j]);
              ctx.lineTo(sp.x, sp.y);
            }
          } else {
            const sp = worldToScreen({ x: currentAnchor.x, y: currentAnchor.y });
            ctx.lineTo(sp.x, sp.y);
          }
        }

        if (contour.closed) {
          ctx.closePath();
        }

        ctx.strokeStyle = 'var(--color-accent-purple)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();
    },
    [loadedFonts, activeGlyph, activeFontId, getAxisCoordinates, canvasState.zoom, worldToScreen]
  );

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);

    ctx.fillStyle = 'var(--color-bg-primary)';
    ctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

    renderGrid(ctx);
    renderGuides(ctx);
    renderFontPreview(ctx);
    renderContours(ctx);
    renderAnchors(ctx);

    if (dragState.isDragging && dragState.type === 'shape' && dragState.shapeStart && dragState.lastPoint) {
      const start = worldToScreen(dragState.shapeStart);
      const end = worldToScreen(dragState.lastPoint);

      ctx.strokeStyle = 'var(--color-accent-blue)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);

      if (dragState.shapeType === 'rectangle') {
        const x = Math.min(start.x, end.x);
        const y = Math.min(start.y, end.y);
        const w = Math.abs(end.x - start.x);
        const h = Math.abs(end.y - start.y);
        ctx.strokeRect(x, y, w, h);
      } else if (dragState.shapeType === 'ellipse') {
        const cx = (start.x + end.x) / 2;
        const cy = (start.y + end.y) / 2;
        const rx = Math.abs(end.x - start.x) / 2;
        const ry = Math.abs(end.y - start.y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.setLineDash([]);
    }

    if (dragState.isDragging && dragState.type === 'marquee' && dragState.startPoint && dragState.lastPoint) {
      const start = dragState.startPoint;
      const end = dragState.lastPoint;

      ctx.fillStyle = 'rgba(0, 212, 255, 0.1)';
      ctx.strokeStyle = 'var(--color-accent-blue)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);

      const x = Math.min(start.x, end.x);
      const y = Math.min(start.y, end.y);
      const w = Math.abs(end.x - start.x);
      const h = Math.abs(end.y - start.y);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
    }
  }, [canvasSize, renderGrid, renderGuides, renderContours, renderAnchors, renderFontPreview, dragState, worldToScreen]);

  const throttledRender = useRef(rafThrottle(render)).current;

  useEffect(() => {
    throttledRender();
  }, [throttledRender, activeGlyph, canvasState, renderOptions, selection, selectedContours, hoveredElement, loadedFonts, activeGlyphId]);

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setCanvasSize({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = canvasSize.width * window.devicePixelRatio;
    canvas.height = canvasSize.height * window.devicePixelRatio;
    canvas.style.width = `${canvasSize.width}px`;
    canvas.style.height = `${canvasSize.height}px`;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }
  }, [canvasSize]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const worldPoint = screenToWorld(screenPoint);

      if (activeTool === 'hand' || e.button === 1) {
        setDragState({
          isDragging: true,
          type: 'pan',
          startPoint: screenPoint,
          lastPoint: screenPoint,
        });
        return;
      }

      if (activeTool === 'zoom' as any) {
        const newZoom = e.shiftKey
          ? Math.max(canvasState.zoom / 1.2, 0.1)
          : Math.min(canvasState.zoom * 1.2, 20);
        setCanvasState({ ...canvasState, zoom: newZoom });
        return;
      }

      if (activeTool === 'rectangle' || activeTool === 'ellipse' || activeTool === 'polygon') {
        setDragState({
          isDragging: true,
          type: 'shape',
          shapeType: activeTool as 'rectangle' | 'ellipse' | 'polygon',
          shapeStart: worldPoint,
          startPoint: screenPoint,
          lastPoint: screenPoint,
        });
        return;
      }

      const handleHit = findHandleAtPoint(worldPoint);
      if (handleHit) {
        const originalAnchors = new Map<string, BezierAnchor>();
        if (activeGlyph?.contours) {
          for (const contour of activeGlyph.contours) {
            for (const anchor of contour.anchors) {
              originalAnchors.set(anchor.id, JSON.parse(JSON.stringify(anchor)));
            }
          }
        }

        setSelection({ glyphId: activeGlyphId!, anchorIds: [handleHit.anchorId] });
        setDragState({
          isDragging: true,
          type: handleHit.handleType === 'in' ? 'handle-in' : 'handle-out',
          contourId: handleHit.contourId,
          anchorId: handleHit.anchorId,
          handleType: handleHit.handleType,
          startPoint: worldPoint,
          lastPoint: worldPoint,
          originalAnchors,
        });
        return;
      }

      const anchorHit = findAnchorAtPoint(worldPoint);
      if (anchorHit) {
        const originalAnchors = new Map<string, BezierAnchor>();
        if (activeGlyph?.contours) {
          for (const contour of activeGlyph.contours) {
            for (const anchor of contour.anchors) {
              if (selection.anchorIds.includes(anchor.id)) {
                originalAnchors.set(anchor.id, JSON.parse(JSON.stringify(anchor)));
              }
            }
          }
          if (!originalAnchors.has(anchorHit.anchorId)) {
            const anchor = activeGlyph.contours
              .flatMap((c) => c.anchors)
              .find((a) => a.id === anchorHit.anchorId);
            if (anchor) {
              originalAnchors.set(anchorHit.anchorId, JSON.parse(JSON.stringify(anchor)));
            }
          }
        }

        if (!e.shiftKey && !selection?.anchorIds?.includes(anchorHit.anchorId)) {
          setSelection({ glyphId: activeGlyphId!, contourId: anchorHit.contourId, anchorIds: [anchorHit.anchorId] });
          setSelectedContourIds([anchorHit.contourId]);
        } else if (e.shiftKey) {
          const currentAnchorIds = selection?.anchorIds || [];
          const newAnchorIds = currentAnchorIds.includes(anchorHit.anchorId)
            ? currentAnchorIds.filter((id) => id !== anchorHit.anchorId)
            : [...currentAnchorIds, anchorHit.anchorId];
          setSelection({ glyphId: activeGlyphId!, contourId: anchorHit.contourId, anchorIds: newAnchorIds });
        }

        setDragState({
          isDragging: true,
          type: 'anchor',
          contourId: anchorHit.contourId,
          anchorId: anchorHit.anchorId,
          startPoint: worldPoint,
          lastPoint: worldPoint,
          originalAnchors,
        });
        return;
      }

      const contourHit = findContourAtPoint(worldPoint);
      if (contourHit) {
        if (activeTool === 'pen') {
          const contour = activeGlyph?.contours?.find((c) => c.id === contourHit.contourId);
          if (contour) {
            let minDist = Infinity;
            let insertIndex = -1;
            let insertT = 0;
            let insertP0: Point | null = null;
            let insertP1: Point | null = null;
            let insertP2: Point | null = null;
            let insertP3: Point | null = null;

            for (let i = 0; i < contour.anchors.length; i++) {
              const anchor = contour.anchors[i];
              const nextIndex = (i + 1) % contour.anchors.length;
              const nextAnchor = contour.anchors[nextIndex];

              const p0 = { x: anchor.x, y: anchor.y };
              const p3 = { x: nextAnchor.x, y: nextAnchor.y };
              const p1 = anchor.handleOut || { x: anchor.x, y: anchor.y };
              const p2 = nextAnchor.handleIn || { x: nextAnchor.x, y: nextAnchor.y };

              const result = pointToBezierDistance(worldPoint, p0, p1, p2, p3, 20);
              if (result.distance < minDist) {
                minDist = result.distance;
                insertIndex = i;
                insertT = result.t;
                insertP0 = p0;
                insertP1 = p1;
                insertP2 = p2;
                insertP3 = p3;
              }
            }

            if (insertP0 && insertP1 && insertP2 && insertP3 && insertT > 0 && insertT < 1) {
              const [left, right] = splitBezier(insertP0, insertP1, insertP2, insertP3, insertT);

              const newAnchor: BezierAnchor = {
                id: generateId(),
                x: right[0].x,
                y: right[0].y,
                type: 'smooth',
                handleIn: left[2],
                handleOut: right[1],
              };

              pushUndo(useGlyphStore.getState());
              addAnchor(activeGlyphId!, contour.id, newAnchor, insertIndex + 1);

              if (contour.anchors[insertIndex].handleOut) {
                const anchor = contour.anchors[insertIndex];
                const delta = { x: left[1].x - anchor.handleOut.x, y: left[1].y - anchor.handleOut.y };
                moveHandle(activeGlyphId!, contour.id, anchor.id, 'out', delta);
              }
              if (contour.anchors[insertIndex + 2]?.handleIn) {
                const anchor = contour.anchors[insertIndex + 2];
                const delta = { x: right[2].x - anchor.handleIn.x, y: right[2].y - anchor.handleIn.y };
                moveHandle(activeGlyphId!, contour.id, anchor.id, 'in', delta);
              }

              setSelection({ glyphId: activeGlyphId!, contourId: contour.id, anchorIds: [newAnchor.id] });
            }
          }
          return;
        }

        if (!e.shiftKey) {
          setSelectedContourIds([contourHit.contourId]);
          setSelection({ glyphId: activeGlyphId!, contourId: contourHit.contourId, anchorIds: [] });
        } else if (e.shiftKey) {
          const newContours = selectedContours.includes(contourHit.contourId)
            ? selectedContours.filter((id) => id !== contourHit.contourId)
            : [...selectedContours, contourHit.contourId];
          setSelectedContourIds(newContours);
        }

        const originalAnchors = new Map<string, BezierAnchor>();
        if (activeGlyph?.contours) {
          for (const contour of activeGlyph.contours) {
            if (selectedContours.includes(contour.id) || contour.id === contourHit.contourId) {
              for (const anchor of contour.anchors) {
                originalAnchors.set(anchor.id, JSON.parse(JSON.stringify(anchor)));
              }
            }
          }
        }

        setDragState({
          isDragging: true,
          type: 'anchor',
          contourId: contourHit.contourId,
          startPoint: worldPoint,
          lastPoint: worldPoint,
          originalAnchors,
        });
        return;
      }

      if (activeTool === 'select') {
        setSelection({ glyphId: activeGlyphId!, anchorIds: [] });
        setSelectedContourIds([]);
        setDragState({
          isDragging: true,
          type: 'marquee',
          startPoint: screenPoint,
          lastPoint: screenPoint,
        });
        return;
      }

      if (activeTool === 'pen' && activeGlyph) {
        const newAnchor: BezierAnchor = {
          id: generateId(),
          x: worldPoint.x,
          y: worldPoint.y,
          type: 'corner',
        };

        const lastContour = activeGlyph.contours?.[activeGlyph.contours.length - 1];
        if (lastContour && !lastContour.closed && lastContour.anchors.length > 0) {
          const firstAnchor = lastContour.anchors[0];
          const dist = Math.hypot(firstAnchor.x - worldPoint.x, firstAnchor.y - worldPoint.y);

          if (dist < HIT_TOLERANCE / canvasState.zoom) {
            const updatedContour = { ...lastContour, closed: true };
          updateContour(activeGlyphId!, lastContour.id, updatedContour);
          return;
          }

          pushUndo(useGlyphStore.getState());
          addAnchor(activeGlyphId!, lastContour.id, newAnchor, lastContour.anchors.length);
        } else {
          pushUndo(useGlyphStore.getState());
          const newContour: Contour = {
            id: generateId(),
            anchors: [newAnchor],
            closed: false,
            direction: 'clockwise',
          };
          addContour(activeGlyphId!, newContour);
          setSelectedContourIds([newContour.id]);
        }

        setSelection({ glyphId: activeGlyphId!, anchorIds: [newAnchor.id] });
      }
    },
    [
      activeTool,
      canvasState,
      setCanvasState,
      screenToWorld,
      findHandleAtPoint,
      findAnchorAtPoint,
      findContourAtPoint,
      activeGlyph,
      activeGlyphId,
      selection,
      setSelection,
      selectedContours,
      setSelectedContourIds,
      addContour,
      addAnchor,
      moveHandle,
      updateContour,
      pushUndo,
    ]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const worldPoint = screenToWorld(screenPoint);

      if (dragState.isDragging) {
        if (dragState.type === 'pan' && dragState.lastPoint) {
          const dx = screenPoint.x - dragState.lastPoint.x;
          const dy = screenPoint.y - dragState.lastPoint.y;
          setCanvasState({
            ...canvasState,
            panX: canvasState.panX + dx,
            panY: canvasState.panY + dy,
          });
          setDragState({ ...dragState, lastPoint: screenPoint });
          return;
        }

        if (dragState.type === 'marquee') {
          setDragState({ ...dragState, lastPoint: screenPoint });

          if (dragState.startPoint) {
            const x1 = Math.min(dragState.startPoint.x, screenPoint.x);
            const y1 = Math.min(dragState.startPoint.y, screenPoint.y);
            const x2 = Math.max(dragState.startPoint.x, screenPoint.x);
            const y2 = Math.max(dragState.startPoint.y, screenPoint.y);

            const selectedAnchorIds: string[] = [];
            const selectedContourIds: string[] = [];

            if (activeGlyph?.contours) {
              for (const contour of activeGlyph.contours) {
                let contourSelected = true;
                for (const anchor of contour.anchors) {
                  const sp = worldToScreen({ x: anchor.x, y: anchor.y });
                  if (sp.x >= x1 && sp.x <= x2 && sp.y >= y1 && sp.y <= y2) {
                    selectedAnchorIds.push(anchor.id);
                  } else {
                    contourSelected = false;
                  }
                }
                if (contourSelected && contour.anchors.length > 0) {
                  selectedContourIds.push(contour.id);
                }
              }
            }

            setSelection({ glyphId: activeGlyphId!, anchorIds: selectedAnchorIds });
            setSelectedContourIds(selectedContourIds);
          }
          return;
        }

        if (dragState.type === 'shape' && dragState.shapeStart) {
          setDragState({ ...dragState, lastPoint: worldPoint });
          return;
        }

        if ((dragState.type === 'anchor' || dragState.type === 'handle-in' || dragState.type === 'handle-out') &&
            dragState.startPoint && dragState.originalAnchors) {
          const dx = worldPoint.x - dragState.startPoint.x;
          const dy = worldPoint.y - dragState.startPoint.y;

          if (dragState.type === 'anchor') {
            for (const [anchorId, originalAnchor] of dragState.originalAnchors) {
              let newX = originalAnchor.x + dx;
              let newY = originalAnchor.y + dy;

              if (e.shiftKey) {
                const angle = Math.atan2(dy, dx);
                const snapAngles = [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4, Math.PI, -Math.PI / 4, -Math.PI / 2, -3 * Math.PI / 4];
                let closestAngle = snapAngles[0];
                let minDiff = Math.abs(angle - closestAngle);
                for (const a of snapAngles) {
                  const diff = Math.abs(angle - a);
                  if (diff < minDiff) {
                    minDiff = diff;
                    closestAngle = a;
                  }
                }
                const dist = Math.hypot(dx, dy);
                newX = originalAnchor.x + Math.cos(closestAngle) * dist;
                newY = originalAnchor.y + Math.sin(closestAngle) * dist;
              }

              if (renderOptions.snapToGrid) {
                const snapped = snapPointToGrid({ x: newX, y: newY }, 10);
                newX = snapped.x;
                newY = snapped.y;
              }

              const delta = { x: newX - originalAnchor.x, y: newY - originalAnchor.y };
              moveAnchor(activeGlyphId!, dragState.contourId!, anchorId, delta);
            }
          } else if (dragState.type === 'handle-in' && dragState.anchorId) {
            let handlePoint = { ...worldPoint };
            if (renderOptions.snapToGrid) {
              handlePoint = snapPointToGrid(handlePoint, 10);
            }
            const originalAnchor = dragState.originalAnchors.get(dragState.anchorId);
            if (originalAnchor?.handleIn) {
              const delta = { x: handlePoint.x - originalAnchor.handleIn.x, y: handlePoint.y - originalAnchor.handleIn.y };
              moveHandle(activeGlyphId!, dragState.contourId!, dragState.anchorId, 'in', delta);
            }
          } else if (dragState.type === 'handle-out' && dragState.anchorId) {
            let handlePoint = { ...worldPoint };
            if (renderOptions.snapToGrid) {
              handlePoint = snapPointToGrid(handlePoint, 10);
            }
            const originalAnchor = dragState.originalAnchors.get(dragState.anchorId);
            if (originalAnchor?.handleOut) {
              const delta = { x: handlePoint.x - originalAnchor.handleOut.x, y: handlePoint.y - originalAnchor.handleOut.y };
              moveHandle(activeGlyphId!, dragState.contourId!, dragState.anchorId, 'out', delta);
            }
          }

          setDragState({ ...dragState, lastPoint: worldPoint });
          return;
        }
      }

      const handleHit = findHandleAtPoint(worldPoint);
      if (handleHit) {
        setHoveredElement({
          type: 'handle',
          contourId: handleHit.contourId,
          anchorId: handleHit.anchorId,
          handleType: handleHit.handleType,
        });
        canvasRef.current!.style.cursor = 'pointer';
        return;
      }

      const anchorHit = findAnchorAtPoint(worldPoint);
      if (anchorHit) {
        setHoveredElement({
          type: 'anchor',
          contourId: anchorHit.contourId,
          anchorId: anchorHit.anchorId,
        });
        canvasRef.current!.style.cursor = 'move';
        return;
      }

      const contourHit = findContourAtPoint(worldPoint);
      if (contourHit) {
        setHoveredElement({
          type: 'contour',
          contourId: contourHit.contourId,
        });
        canvasRef.current!.style.cursor = activeTool === 'pen' ? 'crosshair' : 'move';
        return;
      }

      setHoveredElement(null);
      canvasRef.current!.style.cursor = activeTool === 'hand' ? 'grab' :
        activeTool === ('zoom' as any) ? 'zoom-in' :
        activeTool === 'pen' ? 'crosshair' :
        activeTool === 'rectangle' || activeTool === 'ellipse' || activeTool === 'polygon' ? 'crosshair' :
        'default';
    },
    [
      dragState,
      screenToWorld,
      worldToScreen,
      canvasState,
      setCanvasState,
      findHandleAtPoint,
      findAnchorAtPoint,
      findContourAtPoint,
      activeGlyph,
      activeGlyphId,
      activeTool,
      moveAnchor,
      moveHandle,
      selection,
      setSelection,
      setSelectedContourIds,
      renderOptions.snapToGrid,
    ]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!dragState.isDragging) return;

      if (dragState.type === 'shape' && dragState.shapeStart && dragState.lastPoint && dragState.shapeType) {
        const x1 = Math.min(dragState.shapeStart.x, dragState.lastPoint.x);
        const y1 = Math.min(dragState.shapeStart.y, dragState.lastPoint.y);
        const x2 = Math.max(dragState.shapeStart.x, dragState.lastPoint.x);
        const y2 = Math.max(dragState.shapeStart.y, dragState.lastPoint.y);

        let newContour: Contour | null = null;

        if (dragState.shapeType === 'rectangle') {
          newContour = createRectangleContour(x1, y1, x2 - x1, y2 - y1);
        } else if (dragState.shapeType === 'ellipse') {
          const cx = (x1 + x2) / 2;
          const cy = (y1 + y2) / 2;
          const rx = (x2 - x1) / 2;
          const ry = (y2 - y1) / 2;
          newContour = createEllipseContour(cx, cy, rx, ry);
        }

        if (newContour) {
          pushUndo(useGlyphStore.getState());
          addContour(activeGlyphId!, newContour);
          setSelectedContourIds([newContour.id]);
        }
      }

      if ((dragState.type === 'anchor' || dragState.type === 'handle-in' || dragState.type === 'handle-out') &&
          dragState.originalAnchors && dragState.originalAnchors.size > 0) {
        pushUndo(useGlyphStore.getState());
      }

      setDragState({ isDragging: false, type: null });
    },
    [dragState, addContour, setSelectedContourIds, pushUndo, activeGlyphId]
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const worldPoint = screenToWorld(screenPoint);

      const anchorHit = findAnchorAtPoint(worldPoint);
      if (anchorHit) {
        pushUndo(useGlyphStore.getState());
        cycleAnchorType(activeGlyphId!, anchorHit.contourId, anchorHit.anchorId);
      }
    },
    [screenToWorld, findAnchorAtPoint, cycleAnchorType, pushUndo, activeGlyphId]
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();

      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
      const newZoom = Math.max(0.1, Math.min(20, canvasState.zoom * zoomFactor));

      const worldPoint = screenToWorld({ x: mouseX, y: mouseY });

      const centerX = canvasSize.width / 2;
      const centerY = canvasSize.height / 2;

      const newPanX = mouseX - centerX - worldPoint.x * newZoom;
      const newPanY = centerY - mouseY - worldPoint.y * newZoom;

      setCanvasState({
        ...canvasState,
        zoom: newZoom,
        panX: newPanX,
        panY: newPanY,
      });
    },
    [canvasState, setCanvasState, screenToWorld, canvasSize]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      e.preventDefault();

      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const worldPoint = screenToWorld(screenPoint);

      const anchorHit = findAnchorAtPoint(worldPoint);
      if (anchorHit) {
        setSelection({ glyphId: activeGlyphId!, contourId: anchorHit.contourId, anchorIds: [anchorHit.anchorId] });
        setSelectedContourIds([anchorHit.contourId]);
        pushUndo(useGlyphStore.getState());
        cycleAnchorType(activeGlyphId!, anchorHit.contourId, anchorHit.anchorId);
      }
    },
    [screenToWorld, findAnchorAtPoint, selection, setSelection, setSelectedContourIds, cycleAnchorType, pushUndo, activeGlyphId]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      switch (e.key.toLowerCase()) {
        case 'v':
          setCanvasState({ ...canvasState, activeTool: 'select' });
          break;
        case 'p':
          setCanvasState({ ...canvasState, activeTool: 'pen' });
          break;
        case 'h':
          setCanvasState({ ...canvasState, activeTool: 'hand' });
          break;
        case 'z':
          setCanvasState({ ...canvasState, activeTool: 'zoom' as any });
          break;
        case 'a':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const allAnchorIds = activeGlyph?.contours?.flatMap((c) => c.anchors.map((a) => a.id)) || [];
            const allContourIds = activeGlyph?.contours?.map((c) => c.id) || [];
            setSelection({ glyphId: activeGlyphId!, anchorIds: allAnchorIds });
            setSelectedContourIds(allContourIds);
          }
          break;
        case 'escape':
          setSelection({ glyphId: activeGlyphId!, anchorIds: [] });
          setSelectedContourIds([]);
          break;
        case 'delete':
        case 'backspace':
          if (selection?.anchorIds && selection.anchorIds.length > 0) {
            pushUndo(useGlyphStore.getState());
            useGlyphStore.getState().deleteSelectedAnchors();
          }
          break;
      }
    },
    [canvasState, setCanvasState, selection, setSelection, setSelectedContourIds, activeGlyph, activeGlyphId, pushUndo]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const glyphInfo = useMemo(() => {
    if (!activeGlyph) return null;

    const char = String.fromCodePoint(activeGlyph.unicode);
    const hex = `U+${activeGlyph.unicode.toString(16).toUpperCase().padStart(4, '0')}`;
    const contourCount = activeGlyph.contours?.length || 0;
    const anchorCount = activeGlyph.contours?.reduce((sum, c) => sum + c.anchors.length, 0) || 0;

    return { char, hex, contourCount, anchorCount };
  }, [activeGlyph]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full relative overflow-hidden bg-[var(--color-bg-primary)]"
    >
      <canvas
        ref={canvasRef}
        className={cn(
          'absolute inset-0',
          dragState.type === 'pan' ? 'cursor-grabbing' : '',
          dragState.type === 'marquee' ? 'cursor-crosshair' : ''
        )}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
      />

      {glyphInfo && (
        <div className="absolute top-2 left-2 bg-[var(--color-bg-secondary)]/90 backdrop-blur border border-[var(--color-border)] rounded-sm px-3 py-2 text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-[var(--color-text-primary)]">{glyphInfo.char}</span>
            <div>
              <div className="text-[var(--color-accent-blue)]">{glyphInfo.hex}</div>
              <div className="text-[var(--color-text-tertiary)] text-[10px]">
                {glyphInfo.contourCount} 轮廓 · {glyphInfo.anchorCount} 锚点
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="absolute bottom-2 left-2 bg-[var(--color-bg-secondary)]/90 backdrop-blur border border-[var(--color-border)] rounded-sm px-2 py-1 text-[10px] font-mono text-[var(--color-text-tertiary)]">
        缩放: {(canvasState.zoom * 100).toFixed(0)}% · 工具: {activeTool === ('zoom' as any) ? 'zoom' : activeTool}
      </div>

      {activeGlyph && (
        <div className="absolute top-2 right-2 bg-[var(--color-bg-secondary)]/90 backdrop-blur border border-[var(--color-border)] rounded-sm px-2 py-1.5">
          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => {
                if (activeGlyph.contours) {
                  pushUndo(useGlyphStore.getState());
                  const corrected = activeGlyph.contours.map((c, i) => ensureCorrectDirection(c, i === 0));
                  useGlyphStore.getState().setContours(activeGlyphId!, corrected);
                }
              }}
              className="text-[var(--color-text-tertiary)] hover:text-[var(--color-accent-blue)] transition-colors"
              title="修正轮廓方向"
            >
              修正方向
            </button>
            <span className="text-[var(--color-border)]">|</span>
            <button
              onClick={() => {
                if (activeGlyph.contours) {
                  pushUndo(useGlyphStore.getState());
                  const reversed = activeGlyph.contours.map((c) => ({
                    ...c,
                    anchors: [...c.anchors].reverse(),
                    direction: (c.direction === 'clockwise' ? 'counterclockwise' : 'clockwise') as 'clockwise' | 'counterclockwise',
                  }));
                  useGlyphStore.getState().setContours(activeGlyphId!, reversed);
                }
              }}
              className="text-[var(--color-text-tertiary)] hover:text-[var(--color-accent-blue)] transition-colors"
              title="反转轮廓方向"
            >
              反转方向
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
