import { useState, useMemo } from 'react';
import { Search, Plus, Trash2, Copy, Download, Upload } from 'lucide-react';
import { IconButton, Input, Tooltip } from '../shared';
import { useGlyphStore } from '../../store/useGlyphStore';
import { useAppStore } from '../../store/useAppStore';
import { Glyph } from '../../types/glyph';
import { exportGlyphToSVG, downloadSVG } from '../../utils/io/svg';

export function GlyphList() {
  const { glyphs, activeGlyphId, setActiveGlyph, addGlyph, deleteGlyph, duplicateGlyph } = useGlyphStore();
  const { renderOptions } = useAppStore();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredGlyphs = useMemo(() => {
    if (!searchQuery.trim()) return glyphs;

    const query = searchQuery.toLowerCase();
    return glyphs.filter((glyph) => {
      const char = String.fromCodePoint(glyph.unicode);
      const hex = `U+${glyph.unicode.toString(16).toUpperCase().padStart(4, '0')}`;
      const name = glyph.name?.toLowerCase() || '';
      return (
        char.includes(query) ||
        hex.toLowerCase().includes(query) ||
        name.includes(query)
      );
    });
  }, [glyphs, searchQuery]);

  const sortedGlyphs = useMemo(() => {
    return [...filteredGlyphs].sort((a, b) => a.unicode - b.unicode);
  }, [filteredGlyphs]);

  const handleAddGlyph = () => {
    const usedUnicodes = new Set(glyphs.map((g) => g.unicode));
    let unicode = 65;
    while (usedUnicodes.has(unicode)) {
      unicode++;
    }
    addGlyph({ unicode });
  };

  const handleDeleteGlyph = (id: string) => {
    if (glyphs.length <= 1) return;
    deleteGlyph(id);
  };

  const handleDuplicateGlyph = (glyph: Glyph) => {
    duplicateGlyph(glyph.id);
  };

  const handleExportSVG = (glyph: Glyph) => {
    const svg = exportGlyphToSVG(glyph);
    downloadSVG(svg, `${glyph.name || `glyph_${glyph.unicode}`}.svg`);
  };

  const handleImportSVG = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.svg';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const svgContent = event.target?.result as string;
          // TODO: Implement SVG import
          console.log('Import SVG:', svgContent);
        };
        reader.readAsText(file);
      }
    };
    input.click();
  };

  const renderGlyphPreview = (glyph: Glyph) => {
    const width = 48;
    const height = 48;
    const emSquare = 1000;
    const scale = (width - 8) / emSquare;

    const contours = glyph.contours || [];

    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
      >
        <g transform={`translate(4, ${height - 4}) scale(${scale}, ${-scale})`}>
          {contours.map((contour) => {
            if (contour.anchors.length < 2) return null;

            let pathData = `M ${contour.anchors[0].x} ${contour.anchors[0].y}`;

            for (let i = 1; i < contour.anchors.length; i++) {
              const anchor = contour.anchors[i];
              const prevAnchor = contour.anchors[i - 1];

              if (prevAnchor.handleOut && anchor.handleIn) {
                pathData += ` C ${prevAnchor.handleOut.x} ${prevAnchor.handleOut.y}, ${anchor.handleIn.x} ${anchor.handleIn.y}, ${anchor.x} ${anchor.y}`;
              } else if (prevAnchor.handleOut) {
                pathData += ` Q ${prevAnchor.handleOut.x} ${prevAnchor.handleOut.y}, ${anchor.x} ${anchor.y}`;
              } else {
                pathData += ` L ${anchor.x} ${anchor.y}`;
              }
            }

            if (contour.closed && contour.anchors.length > 2) {
              const firstAnchor = contour.anchors[0];
              const lastAnchor = contour.anchors[contour.anchors.length - 1];

              if (lastAnchor.handleOut && firstAnchor.handleIn) {
                pathData += ` C ${lastAnchor.handleOut.x} ${lastAnchor.handleOut.y}, ${firstAnchor.handleIn.x} ${firstAnchor.handleIn.y}, ${firstAnchor.x} ${firstAnchor.y}`;
              } else if (lastAnchor.handleOut) {
                pathData += ` Q ${lastAnchor.handleOut.x} ${lastAnchor.handleOut.y}, ${firstAnchor.x} ${firstAnchor.y}`;
              } else {
                pathData += ` L ${firstAnchor.x} ${firstAnchor.y}`;
              }
              pathData += ' Z';
            }

            return (
              <path
                key={contour.id}
                d={pathData}
                fill="currentColor"
                className="text-[var(--color-text-primary)]"
              />
            );
          })}
        </g>
      </svg>
    );
  };

  return (
    <div className="w-full h-full flex flex-col bg-[var(--color-bg-secondary)] border-r border-[var(--color-border)]">
      <div className="panel-header">
        <span>字形列表</span>
        <div className="flex items-center gap-0.5">
          <Tooltip content="导入SVG">
            <IconButton size="sm" onClick={handleImportSVG}>
              <Upload size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip content="添加字形">
            <IconButton size="sm" onClick={handleAddGlyph}>
              <Plus size={14} />
            </IconButton>
          </Tooltip>
        </div>
      </div>

      <div className="p-2 border-b border-[var(--color-border)]">
        <div className="relative">
          <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--color-text-tertiary)]" />
          <Input
            placeholder="搜索字形..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-7 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1">
        <div className="grid grid-cols-4 gap-1">
          {sortedGlyphs.map((glyph) => {
            const char = String.fromCodePoint(glyph.unicode);
            const hex = `U+${glyph.unicode.toString(16).toUpperCase().padStart(4, '0')}`;
            const isActive = activeGlyphId === glyph.id;

            return (
              <div
                key={glyph.id}
                className={`
                  relative group cursor-pointer rounded-sm border overflow-hidden
                  flex flex-col items-center justify-center p-1
                  transition-all duration-100
                  ${isActive
                    ? 'border-[var(--color-accent-blue)] bg-[var(--color-accent-blue)]/10'
                    : 'border-[var(--color-border)] hover:border-[var(--color-border-light)] hover:bg-[var(--color-bg-hover)]'
                  }
                `}
                onClick={() => setActiveGlyph(glyph.id)}
              >
                <div className="w-full aspect-square flex items-center justify-center">
                  {glyph.contours && glyph.contours.length > 0 ? (
                    renderGlyphPreview(glyph)
                  ) : (
                    <span className="text-lg font-medium text-[var(--color-text-secondary)]">
                      {char}
                    </span>
                  )}
                </div>
                <span className="text-[9px] text-[var(--color-text-tertiary)] font-mono mt-0.5 tabular-nums">
                  {hex}
                </span>

                <div className="absolute top-0.5 right-0.5 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Tooltip content="导出SVG">
                    <IconButton
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportSVG(glyph);
                      }}
                    >
                      <Download size={10} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content="复制">
                    <IconButton
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDuplicateGlyph(glyph);
                      }}
                    >
                      <Copy size={10} />
                    </IconButton>
                  </Tooltip>
                  <Tooltip content="删除">
                    <IconButton
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteGlyph(glyph.id);
                      }}
                      disabled={glyphs.length <= 1}
                    >
                      <Trash2 size={10} />
                    </IconButton>
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>

        {sortedGlyphs.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-[var(--color-text-tertiary)]">
            <p className="text-xs">没有找到匹配的字形</p>
          </div>
        )}
      </div>

      <div className="px-2 py-1.5 border-t border-[var(--color-border)] text-[10px] text-[var(--color-text-tertiary)] font-mono">
        {glyphs.length} 个字形
      </div>
    </div>
  );
}
