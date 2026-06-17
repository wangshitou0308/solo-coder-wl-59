import { useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface ResizablePanelProps {
  direction: 'horizontal' | 'vertical';
  initialSize: number;
  minSize?: number;
  maxSize?: number;
  firstPanel: ReactNode;
  secondPanel: ReactNode;
  className?: string;
}

export function ResizablePanel({
  direction,
  initialSize,
  minSize = 100,
  maxSize = 800,
  firstPanel,
  secondPanel,
  className,
}: ResizablePanelProps) {
  const [size, setSize] = useState(initialSize);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      let newSize: number;

      if (direction === 'horizontal') {
        newSize = e.clientX - rect.left;
      } else {
        newSize = e.clientY - rect.top;
      }

      setSize(Math.max(minSize, Math.min(maxSize, newSize)));
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
    };
  }, [isDragging, direction, minSize, maxSize]);

  const isHorizontal = direction === 'horizontal';

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex w-full h-full overflow-hidden',
        isHorizontal ? 'flex-row' : 'flex-col',
        className
      )}
    >
      <div
        className="overflow-hidden"
        style={{
          [isHorizontal ? 'width' : 'height']: size,
          [isHorizontal ? 'height' : 'width']: '100%',
        }}
      >
        {firstPanel}
      </div>
      <div
        className={cn(
          'resizer flex-shrink-0 flex items-center justify-center',
          isHorizontal ? 'resizer-horizontal' : 'resizer-vertical'
        )}
        onMouseDown={handleMouseDown}
      >
        <div
          className={cn(
            'bg-[var(--color-border)] rounded transition-colors',
            isHorizontal ? 'w-0.5 h-8' : 'h-0.5 w-8',
            isDragging && 'bg-[var(--color-accent-blue)]'
          )}
        />
      </div>
      <div className="flex-1 overflow-hidden">{secondPanel}</div>
    </div>
  );
}
