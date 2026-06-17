import { useState, useCallback, useRef, useEffect } from 'react';
import { cn } from '../../lib/utils';
import { rafThrottle } from '../../utils/performance/throttle';

interface SliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  default?: number;
  onChange: (value: number) => void;
  onChangeEnd?: (value: number) => void;
  className?: string;
  showValue?: boolean;
  valueFormat?: (value: number) => string;
  disabled?: boolean;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  default: defaultValue,
  onChange,
  onChangeEnd,
  className,
  showValue = true,
  valueFormat = (v) => v.toFixed(0),
  disabled,
}: SliderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const sliderRef = useRef<HTMLDivElement>(null);

  const throttledChange = useRef(
    rafThrottle((val: number) => onChange(val))
  ).current;

  const updateValueFromEvent = useCallback(
    (clientX: number) => {
      if (!sliderRef.current || disabled) return;

      const rect = sliderRef.current.getBoundingClientRect();
      const percentage = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const newValue = min + percentage * (max - min);
      const steppedValue = Math.round(newValue / step) * step;
      const clampedValue = Math.max(min, Math.min(max, steppedValue));

      throttledChange(clampedValue);
    },
    [min, max, step, disabled, throttledChange]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (disabled) return;
      e.preventDefault();
      setIsDragging(true);
      updateValueFromEvent(e.clientX);
    },
    [disabled, updateValueFromEvent]
  );

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      updateValueFromEvent(e.clientX);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      onChangeEnd?.(value);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      
      const increment = e.shiftKey ? step * 10 : step;
      let newValue = value;

      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowUp':
          newValue = Math.min(max, value + increment);
          break;
        case 'ArrowLeft':
        case 'ArrowDown':
          newValue = Math.max(min, value - increment);
          break;
        default:
          return;
      }

      e.preventDefault();
      onChange(newValue);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDragging, value, min, max, step, disabled, onChange, onChangeEnd, updateValueFromEvent]);

  const handleDoubleClick = useCallback(() => {
    if (disabled) return;
    if (defaultValue !== undefined) {
      onChange(defaultValue);
      onChangeEnd?.(defaultValue);
    }
  }, [disabled, defaultValue, onChange, onChangeEnd]);

  const percentage = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn('slider-container', className)}>
      {label && <span className="slider-label">{label}</span>}
      <div
        ref={sliderRef}
        className={cn(
          'relative flex-1 h-6 flex items-center cursor-pointer',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
        tabIndex={disabled ? -1 : 0}
      >
        <div className="absolute w-full h-1 bg-[var(--color-border)] rounded-sm">
          <div
            className="absolute h-full bg-[var(--color-accent-blue)] rounded-sm transition-all duration-75"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <div
          className={cn(
            'absolute w-3.5 h-3.5 bg-[var(--color-accent-blue)] rounded-full shadow-md cursor-grab transition-transform',
            isDragging && 'scale-125 cursor-grabbing',
            !disabled && 'hover:scale-110'
          )}
          style={{ left: `calc(${percentage}% - 7px)` }}
        />
      </div>
      {showValue && (
        <span className="slider-value">{valueFormat(value)}</span>
      )}
    </div>
  );
}
