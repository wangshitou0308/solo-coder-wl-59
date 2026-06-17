import { useState, useRef, useCallback } from 'react';
import { Upload, X, Download, Plus, Minus, RefreshCw, Layers, SplitSquareHorizontal } from 'lucide-react';
import { IconButton, Button, Slider, Select, Badge, Tooltip, Divider } from '../shared';
import { useFontStore } from '../../store/useFontStore';
import { useAppStore } from '../../store/useAppStore';
import { loadFontFile } from '../../utils/font/opentype';
import { VariableAxis, NamedInstance } from '../../types/font';
import { generateId } from '../../utils/math/id';
import { rafThrottle } from '../../utils/performance/throttle';

const AXIS_LABELS: Record<string, string> = {
  wght: '字重',
  wdth: '字宽',
  slnt: '倾斜',
  opsz: '视觉尺寸',
  ital: '斜体',
  cntr: '对比度',
  grad: '渐变',
  xtra: '额外字宽',
  xopq: '横向字宽',
  yopq: '纵向字宽',
};

export function AxisPanel() {
  const {
    loadedFonts,
    activeFontId,
    setActiveFont,
    removeFont,
    axisValues,
    setAxisValue,
    resetAxisValues,
    applyNamedInstance,
    getAxisCoordinates,
    namedInstances,
    comparisonMode,
    setComparisonMode,
    comparisonAxisValues,
    setComparisonAxisValue,
  } = useFontStore();

  const { renderOptions, setRenderOptions } = useAppStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeFont = loadedFonts.find((f) => f.id === activeFontId);
  const currentAxisValues = comparisonMode === 'side-by-side' || comparisonMode === 'overlay'
    ? comparisonAxisValues
    : axisValues;

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (const file of Array.from(files)) {
      try {
        const font = await loadFontFile(file);
        useFontStore.getState().addFont(font);
      } catch (error) {
        console.error('Failed to load font:', error);
      }
    }

    e.target.value = '';
  }, []);

  const handleAxisChange = useCallback(
    (axisTag: string, value: number) => {
      if (comparisonMode === 'side-by-side' || comparisonMode === 'overlay') {
        setComparisonAxisValue(axisTag, value);
      } else {
        setAxisValue(activeFontId!, axisTag, value);
      }
    },
    [comparisonMode, setAxisValue, setComparisonAxisValue, activeFontId]
  );

  const throttledAxisChange = useCallback(
    rafThrottle((axisTag: string, value: number) => {
      handleAxisChange(axisTag, value);
    }),
    [handleAxisChange]
  );

  const handleApplyInstance = useCallback(
    (instance: NamedInstance) => {
      applyNamedInstance(activeFontId!, instance);
    },
    [applyNamedInstance, activeFontId]
  );

  const formatAxisValue = useCallback((axis: VariableAxis, value: number): string => {
    if (axis.tag === 'opsz') {
      return `${value.toFixed(0)}pt`;
    }
    if (axis.tag === 'slnt') {
      return `${value.toFixed(1)}°`;
    }
    if (axis.tag === 'wght') {
      return value.toFixed(0);
    }
    return value.toFixed(1);
  }, []);

  const getAxisColor = (index: number): string => {
    const colors = [
      'var(--color-accent-blue)',
      'var(--color-accent-orange)',
      'var(--color-accent-green)',
      'var(--color-accent-purple)',
      'var(--color-accent-yellow)',
    ];
    return colors[index % colors.length];
  };

  return (
    <div className="w-full h-full flex flex-col bg-[var(--color-bg-secondary)] border-l border-[var(--color-border)]">
      <div className="panel-header">
        <span>可变字体轴</span>
        <div className="flex items-center gap-0.5">
          <Tooltip content="对比模式">
            <IconButton
              size="sm"
              active={comparisonMode !== 'off'}
              onClick={() => {
                const modes: Array<'off' | 'side-by-side' | 'overlay'> = ['off', 'side-by-side', 'overlay'];
                const currentIndex = modes.indexOf(comparisonMode);
                const nextMode = modes[(currentIndex + 1) % modes.length];
                setComparisonMode(nextMode);
              }}
            >
              {comparisonMode === 'side-by-side' ? <SplitSquareHorizontal size={14} /> :
               comparisonMode === 'overlay' ? <Layers size={14} /> :
               <SplitSquareHorizontal size={14} />}
            </IconButton>
          </Tooltip>
          <Tooltip content="重置轴">
            <IconButton size="sm" onClick={resetAxisValues}>
              <RefreshCw size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip content="加载字体">
            <IconButton size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} />
            </IconButton>
          </Tooltip>
          <input
            ref={fileInputRef}
            type="file"
            accept=".otf,.ttf,.woff2,.woff"
            multiple
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>
      </div>

      {loadedFonts.length > 0 && (
        <div className="p-2 border-b border-[var(--color-border)]">
          <label className="input-label">已加载字体</label>
          <Select
            value={activeFontId || ''}
            onChange={(e) => setActiveFont(e.target.value)}
          >
            {loadedFonts.map((font) => (
              <option key={font.id} value={font.id}>
                {font.familyName} - {font.styleName}
              </option>
            ))}
          </Select>

          {loadedFonts.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {loadedFonts.map((font) => (
                <Badge
                  key={font.id}
                  variant={font.id === activeFontId ? 'accent' : 'default'}
                  className="flex items-center gap-1"
                >
                  {font.familyName}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFont(font.id);
                    }}
                    className="hover:text-[var(--color-error)]"
                  >
                    <X size={10} />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {comparisonMode !== 'off' && (
        <div className="px-3 py-2 bg-[var(--color-accent-blue)]/10 border-b border-[var(--color-accent-blue)]/30">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--color-accent-blue)] font-medium">
              {comparisonMode === 'side-by-side' ? '分屏对比模式' : '叠层对比模式'}
            </span>
            <div className="flex items-center gap-2">
              <Badge variant="default">原始</Badge>
              <span className="text-[var(--color-text-tertiary)]">vs</span>
              <Badge variant="accent">对比</Badge>
            </div>
          </div>
        </div>
      )}

      {activeFont && (
        <div className="flex-1 overflow-y-auto">
          {namedInstances.length > 0 && (
            <div className="p-2 border-b border-[var(--color-border)]">
              <div className="input-label mb-2">命名实例</div>
              <div className="flex flex-wrap gap-1">
                {namedInstances.map((instance) => (
                  <Button
                    key={instance.name}
                    size="sm"
                    variant="ghost"
                    onClick={() => handleApplyInstance(instance)}
                    className="text-[10px] px-2 py-1"
                  >
                    {instance.name}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="p-2">
            {activeFont.axes.map((axis, index) => {
              const currentValue = currentAxisValues[axis.tag] ?? axis.defaultValue;
              const isDefault = Math.abs(currentValue - axis.defaultValue) < 0.01;
              const axisColor = getAxisColor(index);

              return (
                <div key={axis.tag} className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: axisColor }}
                      />
                      <span className="text-xs font-medium text-[var(--color-text-primary)]">
                        {AXIS_LABELS[axis.tag] || axis.name || axis.tag}
                      </span>
                      <span className="text-[10px] text-[var(--color-text-tertiary)] font-mono">
                        [{axis.tag}]
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <IconButton
                        size="sm"
                        onClick={() => handleAxisChange(axis.tag, Math.max(axis.minValue, currentValue - (axis.maxValue - axis.minValue) / 100))}
                        disabled={currentValue <= axis.minValue}
                      >
                        <Minus size={10} />
                      </IconButton>
                      <input
                        type="number"
                        value={Number(currentValue.toFixed(axis.tag === 'wght' ? 0 : 1))}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val)) {
                            handleAxisChange(axis.tag, Math.max(axis.minValue, Math.min(axis.maxValue, val)));
                          }
                        }}
                        className="w-16 text-[10px] text-center px-1 py-0.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-sm font-mono"
                        min={axis.minValue}
                        max={axis.maxValue}
                        step={axis.tag === 'wght' ? 1 : 0.1}
                      />
                      <IconButton
                        size="sm"
                        onClick={() => handleAxisChange(axis.tag, Math.min(axis.maxValue, currentValue + (axis.maxValue - axis.minValue) / 100))}
                        disabled={currentValue >= axis.maxValue}
                      >
                        <Plus size={10} />
                      </IconButton>
                    </div>
                  </div>

                  <div className="relative">
                    <Slider
                      value={currentValue}
                      min={axis.minValue}
                      max={axis.maxValue}
                      step={axis.tag === 'wght' ? 1 : 0.1}
                      default={axis.defaultValue}
                      onChange={(val) => throttledAxisChange(axis.tag, val)}
                      onChangeEnd={(val) => handleAxisChange(axis.tag, val)}
                      showValue={false}
                      className="py-1"
                    />

                    <div className="flex justify-between mt-0.5 text-[9px] text-[var(--color-text-tertiary)] font-mono tabular-nums">
                      <span>{formatAxisValue(axis, axis.minValue)}</span>
                      {!isDefault && (
                        <span className="text-[var(--color-accent-orange)]">
                          {formatAxisValue(axis, axis.defaultValue)}
                        </span>
                      )}
                      <span>{formatAxisValue(axis, axis.maxValue)}</span>
                    </div>
                  </div>

                  {!isDefault && (
                    <div className="mt-1 flex justify-end">
                      <button
                        onClick={() => handleAxisChange(axis.tag, axis.defaultValue)}
                        className="text-[10px] text-[var(--color-accent-blue)] hover:underline"
                      >
                        重置为默认
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <Divider />

          <div className="p-2">
            <div className="flex items-center justify-between mb-2">
              <span className="input-label">显示选项</span>
            </div>
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={renderOptions.showFontPreview}
                  onChange={(e) => setRenderOptions({ ...renderOptions, showFontPreview: e.target.checked })}
                  className="w-3.5 h-3.5 rounded-sm accent-[var(--color-accent-blue)]"
                />
                <span className="text-xs text-[var(--color-text-secondary)]">
                  显示字体轮廓预览
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={renderOptions.showHandles}
                  onChange={(e) => setRenderOptions({ ...renderOptions, showHandles: e.target.checked })}
                  className="w-3.5 h-3.5 rounded-sm accent-[var(--color-accent-blue)]"
                />
                <span className="text-xs text-[var(--color-text-secondary)]">
                  显示控制柄
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={renderOptions.snapToGrid}
                  onChange={(e) => setRenderOptions({ ...renderOptions, snapToGrid: e.target.checked })}
                  className="w-3.5 h-3.5 rounded-sm accent-[var(--color-accent-blue)]"
                />
                <span className="text-xs text-[var(--color-text-secondary)]">
                  吸附到网格
                </span>
              </label>
            </div>
          </div>

          <Divider />

          <div className="p-2">
            <div className="input-label mb-2">坐标快照</div>
            <div className="bg-[var(--color-bg-tertiary)] rounded-sm p-2 text-[10px] font-mono">
              {activeFont.axes.map((axis) => (
                <div key={axis.tag} className="flex justify-between py-0.5">
                  <span className="text-[var(--color-text-tertiary)]">{axis.tag}</span>
                  <span className="text-[var(--color-accent-blue)] tabular-nums">
                    {formatAxisValue(axis, currentAxisValues[axis.tag] ?? axis.defaultValue)}
                  </span>
                </div>
              ))}
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="w-full mt-2 text-[10px]"
              leftIcon={<Download size={12} />}
              onClick={() => {
                const coords = getAxisCoordinates(activeFontId!);
                const json = JSON.stringify(coords, null, 2);
                navigator.clipboard.writeText(json);
              }}
            >
              复制坐标
            </Button>
          </div>
        </div>
      )}

      {!activeFont && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 mb-4 rounded-full bg-[var(--color-bg-tertiary)] flex items-center justify-center">
            <Upload size={24} className="text-[var(--color-text-tertiary)]" />
          </div>
          <p className="text-sm text-[var(--color-text-secondary)] mb-2">
            加载可变字体
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)] mb-4">
            支持 OTF、TTF、WOFF2 格式
          </p>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Upload size={14} />}
            onClick={() => fileInputRef.current?.click()}
          >
            选择字体文件
          </Button>
        </div>
      )}

      {loadedFonts.length > 0 && (
        <div className="px-3 py-2 border-t border-[var(--color-border)] text-[10px] text-[var(--color-text-tertiary)] font-mono">
          {loadedFonts.length} 个字体已加载
        </div>
      )}
    </div>
  );
}
