import { useCallback } from 'react';
import {
  MousePointer2,
  PenTool,
  Move,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  Square,
  Circle,
  Hexagon,
  Minus,
  Plus,
  Shapes,
  Scissors,
  Layers,
  Undo2,
  Redo2,
  Copy,
  Trash2,
  Moon,
  Sun,
  Grid3X3,
  Download,
  Upload,
  Save,
  FolderOpen,
  Type,
  Sparkles,
  AlignLeft,
  AlignCenter,
  AlignRight,
  FlipHorizontal,
  FlipVertical,
  Maximize2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { IconButton, Button, Tooltip } from '../shared';
import { useAppStore } from '../../store/useAppStore';
import { useGlyphStore } from '../../store/useGlyphStore';
import { useProjectStore } from '../../store/useProjectStore';
import { BooleanOperation } from '../../types/glyph';

const TOOL_GROUPS = [
  {
    name: '选择',
    tools: [
      { id: 'select', icon: MousePointer2, label: '选择 (V)' },
      { id: 'pen', icon: PenTool, label: '钢笔 (P)' },
      { id: 'hand', icon: Move, label: '抓手 (H)' },
      { id: 'zoom', icon: ZoomIn, label: '缩放 (Z)' },
    ],
  },
  {
    name: '形状',
    tools: [
      { id: 'rectangle', icon: Square, label: '矩形' },
      { id: 'ellipse', icon: Circle, label: '椭圆' },
      { id: 'polygon', icon: Hexagon, label: '多边形' },
    ],
  },
  {
    name: '布尔',
    tools: [
      { id: 'union', icon: Shapes, label: '并集', operation: 'union' as BooleanOperation },
      { id: 'difference', icon: Minus, label: '差集', operation: 'difference' as BooleanOperation },
      { id: 'intersection', icon: Plus, label: '交集', operation: 'intersection' as BooleanOperation },
      { id: 'xor', icon: Scissors, label: '排除', operation: 'xor' as BooleanOperation },
    ],
  },
  {
    name: '变换',
    tools: [
      { id: 'rotate-left', icon: RotateCcw, label: '逆时针旋转' },
      { id: 'rotate-right', icon: RotateCw, label: '顺时针旋转' },
      { id: 'flip-h', icon: FlipHorizontal, label: '水平翻转' },
      { id: 'flip-v', icon: FlipVertical, label: '垂直翻转' },
    ],
  },
];

export function Toolbar() {
  const {
    activeTool,
    setActiveTool,
    theme,
    toggleTheme,
    renderOptions,
    setRenderOptions,
    canvasState,
    setCanvasState,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useAppStore();

  const { selectedContours, deleteSelected, copySelected } = useGlyphStore();
  const { saveProject, exportJSON, importJSON } = useProjectStore();

  const handleImportJSON = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const json = event.target?.result as string;
          importJSON(json);
        };
        reader.readAsText(file);
      }
    };
    input.click();
  }, [importJSON]);

  const handleToolClick = (toolId: string, operation?: BooleanOperation) => {
    if (operation) {
      useGlyphStore.getState().performBooleanOperation(operation);
    } else {
      if (toolId === 'zoom') {
        setActiveTool('select');
      } else {
        setActiveTool(toolId as any);
      }
    }
  };

  const handleZoomIn = () => {
    const newZoom = Math.min(canvasState.zoom * 1.2, 20);
    setCanvasState({ ...canvasState, zoom: newZoom });
  };

  const handleZoomOut = () => {
    const newZoom = Math.max(canvasState.zoom / 1.2, 0.1);
    setCanvasState({ ...canvasState, zoom: newZoom });
  };

  const handleResetZoom = () => {
    setCanvasState({ ...canvasState, zoom: 1, panX: 0, panY: 0 });
  };

  const handleNudge = (dx: number, dy: number) => {
    if (selectedContours.length > 0) {
      useGlyphStore.getState().nudgeSelected({ x: dx, y: dy });
    }
  };

  return (
    <div className="h-12 bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] flex items-center px-2 gap-1">
      <div className="flex items-center gap-1 mr-2">
        <Sparkles size={18} className="text-[var(--color-accent-blue)]" />
        <span className="text-sm font-bold text-[var(--color-text-primary)] ml-1">TypeLab</span>
      </div>

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      {TOOL_GROUPS.map((group, groupIndex) => (
        <div key={group.name} className="flex items-center gap-0.5">
          {group.tools.map((tool) => (
            <Tooltip key={tool.id} content={tool.label} position="bottom">
              <IconButton
                active={activeTool === tool.id || (tool.id === 'zoom' && false)}
                onClick={() => handleToolClick(tool.id, tool.operation)}
                size="md"
              >
                <tool.icon size={16} />
              </IconButton>
            </Tooltip>
          ))}
          {groupIndex < TOOL_GROUPS.length - 1 && (
            <div className="h-6 w-px bg-[var(--color-border)] mx-1" />
          )}
        </div>
      ))}

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip content="撤销 (Ctrl+Z)">
          <IconButton onClick={undo} disabled={!canUndo} size="md">
            <Undo2 size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="重做 (Ctrl+Shift+Z)">
          <IconButton onClick={redo} disabled={!canRedo} size="md">
            <Redo2 size={16} />
          </IconButton>
        </Tooltip>
      </div>

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip content="复制 (Ctrl+C)">
          <IconButton onClick={copySelected} disabled={selectedContours.length === 0} size="md">
            <Copy size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="删除 (Delete)">
          <IconButton onClick={deleteSelected} disabled={selectedContours.length === 0} size="md">
            <Trash2 size={16} />
          </IconButton>
        </Tooltip>
      </div>

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip content="左移 (←)">
          <IconButton onClick={() => handleNudge(-1, 0)} size="md">
            <ChevronLeft size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="右移 (→)">
          <IconButton onClick={() => handleNudge(1, 0)} size="md">
            <ChevronRight size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="上移 (↑)">
          <IconButton onClick={() => handleNudge(0, 1)} size="md">
            <ChevronUp size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="下移 (↓)">
          <IconButton onClick={() => handleNudge(0, -1)} size="md">
            <ChevronDown size={16} />
          </IconButton>
        </Tooltip>
      </div>

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip content="缩小 (-)">
          <IconButton onClick={handleZoomOut} size="md">
            <ZoomOut size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="重置缩放">
          <IconButton onClick={handleResetZoom} size="md">
            <Maximize2 size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="放大 (+)">
          <IconButton onClick={handleZoomIn} size="md">
            <ZoomIn size={16} />
          </IconButton>
        </Tooltip>
        <span className="text-xs text-[var(--color-text-secondary)] min-w-[50px] text-center font-mono">
          {(canvasState.zoom * 100).toFixed(0)}%
        </span>
      </div>

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip content="切换网格">
          <IconButton
            active={renderOptions.showGrid}
            onClick={() => setRenderOptions({ ...renderOptions, showGrid: !renderOptions.showGrid })}
            size="md"
          >
            <Grid3X3 size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="切换图层">
          <IconButton
            active={renderOptions.showLayers}
            onClick={() => setRenderOptions({ ...renderOptions, showLayers: !renderOptions.showLayers })}
            size="md"
          >
            <Layers size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="切换参考线">
          <IconButton
            active={renderOptions.showGuides}
            onClick={() => setRenderOptions({ ...renderOptions, showGuides: !renderOptions.showGuides })}
            size="md"
          >
            <Type size={16} />
          </IconButton>
        </Tooltip>
      </div>

      <div className="flex-1" />

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip content="对齐左">
          <IconButton size="md">
            <AlignLeft size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="对齐中">
          <IconButton size="md">
            <AlignCenter size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="对齐右">
          <IconButton size="md">
            <AlignRight size={16} />
          </IconButton>
        </Tooltip>
      </div>

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <div className="flex items-center gap-0.5">
        <Tooltip content="打开项目">
          <IconButton onClick={handleImportJSON} size="md">
            <FolderOpen size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="保存项目">
          <IconButton onClick={saveProject} size="md">
            <Save size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="导入JSON">
          <IconButton onClick={handleImportJSON} size="md">
            <Upload size={16} />
          </IconButton>
        </Tooltip>
        <Tooltip content="导出JSON">
          <IconButton
            onClick={() => {
              const json = exportJSON();
              const blob = new Blob([json], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'project.json';
              a.click();
              URL.revokeObjectURL(url);
            }}
            size="md"
          >
            <Download size={16} />
          </IconButton>
        </Tooltip>
      </div>

      <div className="h-6 w-px bg-[var(--color-border)] mx-1" />

      <Tooltip content={theme === 'dark' ? '切换亮色主题' : '切换暗色主题'}>
        <IconButton onClick={toggleTheme} size="md">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </IconButton>
      </Tooltip>
    </div>
  );
}
