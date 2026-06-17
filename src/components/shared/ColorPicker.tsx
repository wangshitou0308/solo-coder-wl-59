import { useState, useRef, useEffect } from 'react';
import { cn } from '../../lib/utils';

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  className?: string;
}

const PRESET_COLORS = [
  '#00d4ff',
  '#ff6b6b',
  '#4ade80',
  '#a855f7',
  '#fbbf24',
  '#3b82f6',
  '#ef4444',
  '#10b981',
  '#ffffff',
  '#000000',
];

export function ColorPicker({ value, onChange, className }: ColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-8 h-8 rounded-sm border border-[var(--color-border)] cursor-pointer transition-transform hover:scale-105"
        style={{ backgroundColor: value }}
      />
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 p-2 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-sm shadow-lg z-50 animate-fade-in">
          <div className="grid grid-cols-5 gap-1">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                onClick={() => {
                  onChange(color);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-6 h-6 rounded-sm border transition-transform hover:scale-110',
                  color === value && 'border-[var(--color-accent-blue)] border-2'
                )}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full mt-2 h-8 cursor-pointer"
          />
        </div>
      )}
    </div>
  );
}
