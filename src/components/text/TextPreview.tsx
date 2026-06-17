import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { Type, AlignLeft, AlignCenter, AlignRight, Minus, Plus, Settings, Copy } from 'lucide-react';
import { IconButton, Button, Input, Select, Slider, Tooltip, Divider } from '../shared';
import { useAppStore } from '../../store/useAppStore';
import { useFontStore } from '../../store/useFontStore';
import { useGlyphStore } from '../../store/useGlyphStore';
import { useProjectStore } from '../../store/useProjectStore';
import { rafThrottle } from '../../utils/performance/throttle';
import { getOffscreenCanvas, setCachedCanvas, clearCanvasCache, getCachedCanvas } from '../../utils/performance/offscreenCanvas';
import { layoutText, getKerningValue, setKerningValue } from '../../utils/text/layout';
import { TextAlignment } from '../../types/project';

const SAMPLE_TEXTS = [
  'The quick brown fox jumps over the lazy dog',
  '敏捷的棕色狐狸跳过懒狗',
  'Hamburgefonstiv',
  '0123456789',
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  'abcdefghijklmnopqrstuvwxyz',
];

export function TextPreview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const { textSettings, setTextSettings, renderOptions } = useAppStore();
  const { loadedFonts, activeFontId, getAxisCoordinates, comparisonMode, axisValues, comparisonAxisValues } = useFontStore();
  const { activeGlyph, glyphs } = useGlyphStore();
  const { getCurrentProject, updateProjectKerning } = useProjectStore();

  const [sampleText, setSampleText] = useState(SAMPLE_TEXTS[0]);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 200 });
  const [showKerningEditor, setShowKerningEditor] = useState(false);
  const [selectedPair, setSelectedPair] = useState<{ left: number; right: number } | null>(null);

  const activeFont = loadedFonts.find((f) => f.id === activeFontId);

  const renderText = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { fontSize, letterSpacing, lineHeight, alignment } = textSettings;
    const dpr = window.devicePixelRatio;
    const cacheKey = `text_${sampleText}_${fontSize}_${letterSpacing}_${lineHeight}_${alignment}_${JSON.stringify(getAxisCoordinates(activeFontId!))}`;

    const cachedCanvas = getCachedCanvas(cacheKey);
    if (cachedCanvas) {
      ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);
      ctx.drawImage(cachedCanvas, 0, 0, canvasSize.width, canvasSize.height);
      return;
    }

    const offscreen = getOffscreenCanvas(canvasSize.width * dpr, canvasSize.height * dpr);
    const offctx = offscreen.getContext('2d');
    if (!offctx) return;

    offctx.scale(dpr, dpr);
    offctx.fillStyle = 'var(--color-bg-primary)';
    offctx.fillRect(0, 0, canvasSize.width, canvasSize.height);

    if (!activeFont?.font) {
      offctx.fillStyle = 'var(--color-text-tertiary)';
      offctx.font = '12px JetBrains Mono';
      offctx.textAlign = 'center';
      offctx.textBaseline = 'middle';
      offctx.fillText('加载字体以预览文本', canvasSize.width / 2, canvasSize.height / 2);

      ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);
      ctx.drawImage(offscreen, 0, 0, canvasSize.width, canvasSize.height);
      return;
    }

    if (comparisonMode === 'side-by-side') {
      const halfWidth = canvasSize.width / 2;

      renderTextSide(offctx, sampleText, 0, 0, halfWidth, canvasSize.height, axisValues, 'var(--color-text-primary)');
      offctx.strokeStyle = 'var(--color-border)';
      offctx.lineWidth = 1;
      offctx.beginPath();
      offctx.moveTo(halfWidth, 0);
      offctx.lineTo(halfWidth, canvasSize.height);
      offctx.stroke();

      renderTextSide(offctx, sampleText, halfWidth, 0, halfWidth, canvasSize.height, comparisonAxisValues, 'var(--color-accent-blue)');

      offctx.fillStyle = 'var(--color-text-tertiary)';
      offctx.font = '10px JetBrains Mono';
      offctx.fillText('原始', 8, 16);
      offctx.fillStyle = 'var(--color-accent-blue)';
      offctx.fillText('对比', halfWidth + 8, 16);
    } else if (comparisonMode === 'overlay') {
      offctx.globalAlpha = 0.5;
      renderTextSide(offctx, sampleText, 0, 0, canvasSize.width, canvasSize.height, axisValues, 'var(--color-text-primary)');
      offctx.globalAlpha = 0.7;
      renderTextSide(offctx, sampleText, 0, 0, canvasSize.width, canvasSize.height, comparisonAxisValues, 'var(--color-accent-blue)');
      offctx.globalAlpha = 1;

      const legendX = canvasSize.width - 120;
      offctx.fillStyle = 'var(--color-bg-secondary)';
      offctx.fillRect(legendX, 4, 116, 32);
      offctx.strokeStyle = 'var(--color-border)';
      offctx.strokeRect(legendX, 4, 116, 32);

      offctx.fillStyle = 'var(--color-text-primary)';
      offctx.fillRect(legendX + 8, 12, 12, 12);
      offctx.fillStyle = 'var(--color-text-secondary)';
      offctx.font = '10px JetBrains Mono';
      offctx.fillText('原始', legendX + 26, 22);

      offctx.fillStyle = 'var(--color-accent-blue)';
      offctx.fillRect(legendX + 8, 26, 12, 12);
      offctx.fillStyle = 'var(--color-accent-blue)';
      offctx.fillText('对比', legendX + 26, 36);
    } else {
      renderTextSide(offctx, sampleText, 0, 0, canvasSize.width, canvasSize.height, getAxisCoordinates(activeFontId!), 'var(--color-text-primary)');
    }

    setCachedCanvas(cacheKey, offscreen, canvasSize.width * window.devicePixelRatio, canvasSize.height * window.devicePixelRatio);

    ctx.clearRect(0, 0, canvasSize.width, canvasSize.height);
    ctx.drawImage(offscreen, 0, 0, canvasSize.width, canvasSize.height);
  }, [canvasSize, sampleText, textSettings, activeFont, activeFontId, getAxisCoordinates, comparisonMode, axisValues, comparisonAxisValues]);

  const renderTextSide = useCallback(
    (
      ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
      text: string,
      x: number,
      y: number,
      width: number,
      height: number,
      coordinates: Record<string, number>,
      color: string
    ) => {
      if (!activeFont?.font) return;

      const { fontSize, letterSpacing, lineHeight, alignment } = textSettings;

      try {
        const font = activeFont.font;
        const lines = layoutText(
          text,
          (unicode: number) => font.getAdvanceWidth(unicode, coordinates),
          {
            fontSize,
            letterSpacing,
            lineHeight,
            textAlign: alignment,
            maxWidth: width - 40,
            unitsPerEm: activeFont.unitsPerEm,
          }
        );

        const totalHeight = lines.length * lineHeight * fontSize;
        let startY = (height - totalHeight) / 2 + lineHeight * fontSize * 0.8;

        for (const line of lines) {
          let lineX = x + 20;

          if (alignment === 'center') {
            lineX += (width - 40 - line.width) / 2;
          } else if (alignment === 'right') {
            lineX += (width - 40 - line.width);
          }

          try {
            const path = font.getPath(
              line.text,
              lineX,
              startY,
              fontSize,
              {
                kerning: true,
                features: { liga: true, kern: true },
              }
            );

            path.fill = color;
            path.stroke = null;
            path.draw(ctx);
          } catch (e) {
            ctx.fillStyle = color;
            ctx.font = `${fontSize}px JetBrains Mono`;
            ctx.fillText(line.text, lineX, startY);
          }

          startY += lineHeight * fontSize;
        }
      } catch (e) {
        console.warn('Text rendering fallback:', e);
        ctx.fillStyle = color;
        ctx.font = `${fontSize}px JetBrains Mono`;
        ctx.textAlign = alignment as CanvasTextAlign;
        ctx.textBaseline = 'top';

        const lines = text.split('\n');
        const lineHeightPx = lineHeight * fontSize;
        let startY = (height - lines.length * lineHeightPx) / 2;

        for (let i = 0; i < lines.length; i++) {
          const lineX = alignment === 'center' ? x + width / 2 :
                        alignment === 'right' ? x + width - 20 : x + 20;
          ctx.fillText(lines[i], lineX, startY + i * lineHeightPx);
        }
      }
    },
    [activeFont, textSettings]
  );

  const throttledRender = useRef(rafThrottle(renderText)).current;

  useEffect(() => {
    throttledRender();
  }, [throttledRender, canvasSize, sampleText, textSettings, activeFont, comparisonMode, axisValues, comparisonAxisValues]);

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

    clearCanvasCache();
  }, [canvasSize]);

  const handleKerningAdjust = useCallback((delta: number) => {
    if (!selectedPair) return;

    const project = getCurrentProject();
    if (!project) return;

    const currentKerning = getKerningValue(selectedPair.left, selectedPair.right, project.kerningPairs);
    const newKerningPairs = setKerningValue(selectedPair.left, selectedPair.right, currentKerning + delta, project.kerningPairs);
    updateProjectKerning(newKerningPairs);
  }, [selectedPair, getCurrentProject, updateProjectKerning]);

  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!activeFont?.font || !showKerningEditor) return;

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    console.log('Click at:', x, y);
  }, [activeFont, showKerningEditor]);

  const glyphChars = useMemo(() => {
    return glyphs
      .slice(0, 26)
      .map((g) => String.fromCodePoint(g.unicode))
      .join('');
  }, [glyphs]);

  return (
    <div className="w-full h-full flex flex-col bg-[var(--color-bg-secondary)] border-t border-[var(--color-border)]">
      <div className="panel-header">
        <span>文本预览</span>
        <div className="flex items-center gap-0.5">
          <Tooltip content="字偶间距编辑器">
            <IconButton
              size="sm"
              active={showKerningEditor}
              onClick={() => setShowKerningEditor(!showKerningEditor)}
            >
              <Settings size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip content="复制文本">
            <IconButton
              size="sm"
              onClick={() => navigator.clipboard.writeText(sampleText)}
            >
              <Copy size={14} />
            </IconButton>
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--color-border)]">
        <div className="flex-1 flex items-center gap-2">
          <Type size={14} className="text-[var(--color-text-tertiary)] flex-shrink-0" />
          <Select
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            className="flex-1"
          >
            {SAMPLE_TEXTS.map((text) => (
              <option key={text} value={text}>
                {text.length > 30 ? text.slice(0, 30) + '...' : text}
              </option>
            ))}
            {glyphChars && (
              <option value={glyphChars}>自定义字形</option>
            )}
          </Select>
          <Input
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            placeholder="输入自定义文本..."
            className="flex-1 max-w-[200px]"
          />
        </div>

        <Divider orientation="vertical" className="mx-1" />

        <div className="flex items-center gap-1">
          <Tooltip content="左对齐">
            <IconButton
              size="sm"
              active={textSettings.alignment === 'left'}
              onClick={() => setTextSettings({ ...textSettings, alignment: 'left' })}
            >
              <AlignLeft size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip content="居中对齐">
            <IconButton
              size="sm"
              active={textSettings.alignment === 'center'}
              onClick={() => setTextSettings({ ...textSettings, alignment: 'center' })}
            >
              <AlignCenter size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip content="右对齐">
            <IconButton
              size="sm"
              active={textSettings.alignment === 'right'}
              onClick={() => setTextSettings({ ...textSettings, alignment: 'right' })}
            >
              <AlignRight size={14} />
            </IconButton>
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-4 px-3 py-2 border-b border-[var(--color-border)]">
        <div className="flex-1">
          <Slider
            label="字号"
            value={textSettings.fontSize}
            min={8}
            max={200}
            default={24}
            onChange={(val) => setTextSettings({ ...textSettings, fontSize: val })}
            valueFormat={(v) => `${v.toFixed(0)}px`}
          />
        </div>
        <div className="flex-1">
          <Slider
            label="字距"
            value={textSettings.letterSpacing}
            min={-50}
            max={100}
            default={0}
            onChange={(val) => setTextSettings({ ...textSettings, letterSpacing: val })}
            valueFormat={(v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}`}
          />
        </div>
        <div className="flex-1">
          <Slider
            label="行距"
            value={textSettings.lineHeight}
            min={0.8}
            max={3}
            default={1.2}
            step={0.05}
            onChange={(val) => setTextSettings({ ...textSettings, lineHeight: val })}
            valueFormat={(v) => `${v.toFixed(2)}x`}
          />
        </div>
      </div>

      {showKerningEditor && (
        <div className="px-3 py-2 border-b border-[var(--color-border)] bg-[var(--color-bg-tertiary)]/50">
          <div className="flex items-center gap-4">
            <span className="text-xs text-[var(--color-text-secondary)]">字偶间距调整:</span>
            {selectedPair ? (
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-[var(--color-text-primary)]">
                  {String.fromCodePoint(selectedPair.left)}
                </span>
                <span className="text-lg font-bold text-[var(--color-text-primary)]">
                  {String.fromCodePoint(selectedPair.right)}
                </span>
                <IconButton size="sm" onClick={() => handleKerningAdjust(-10)}>
                  <Minus size={12} />
                </IconButton>
                <span className="text-sm font-mono text-[var(--color-accent-blue)] min-w-[50px] text-center">
                  {getKerningValue(selectedPair.left, selectedPair.right, getCurrentProject()?.kerningPairs || [])}
                </span>
                <IconButton size="sm" onClick={() => handleKerningAdjust(10)}>
                  <Plus size={12} />
                </IconButton>
              </div>
            ) : (
              <span className="text-xs text-[var(--color-text-tertiary)]">
                点击字形对以调整字偶间距
              </span>
            )}
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 cursor-crosshair"
          onClick={handleCanvasClick}
        />

        {!activeFont && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <Type size={32} className="mx-auto mb-2 text-[var(--color-text-tertiary)]" />
              <p className="text-sm text-[var(--color-text-tertiary)]">
                加载字体以预览文本渲染效果
              </p>
            </div>
          </div>
        )}

        {activeGlyph && (
          <div className="absolute top-2 left-2 bg-[var(--color-bg-secondary)]/90 backdrop-blur border border-[var(--color-border)] rounded-sm px-2 py-1 text-[10px] font-mono">
            <span className="text-[var(--color-text-tertiary)]">当前字形: </span>
            <span className="text-[var(--color-accent-blue)]">
              U+{activeGlyph.unicode.toString(16).toUpperCase().padStart(4, '0')}
            </span>
            <span className="text-[var(--color-text-primary)] ml-1">
              {String.fromCodePoint(activeGlyph.unicode)}
            </span>
          </div>
        )}

        <div className="absolute bottom-2 right-2 bg-[var(--color-bg-secondary)]/90 backdrop-blur border border-[var(--color-border)] rounded-sm px-2 py-1 text-[10px] font-mono text-[var(--color-text-tertiary)]">
          {textSettings.fontSize}px · {textSettings.letterSpacing > 0 ? '+' : ''}{textSettings.letterSpacing} · {textSettings.lineHeight.toFixed(2)}x
        </div>
      </div>
    </div>
  );
}
