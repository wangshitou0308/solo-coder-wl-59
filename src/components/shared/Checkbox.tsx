import { InputHTMLAttributes, forwardRef } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CheckboxProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, checked, ...props }, ref) => {
    return (
      <label className="flex items-center gap-2 cursor-pointer select-none">
        <div className="relative">
          <input
            ref={ref}
            type="checkbox"
            checked={checked}
            className={cn('sr-only', className)}
            {...props}
          />
          <div
            className={cn(
              'w-4 h-4 rounded-sm border flex items-center justify-center transition-all',
              checked
                ? 'bg-[var(--color-accent-blue)] border-[var(--color-accent-blue)]'
                : 'bg-[var(--color-bg-tertiary)] border-[var(--color-border)]'
            )}
          >
            {checked && <Check size={12} className="text-[var(--color-bg-primary)]" />}
          </div>
        </div>
        {label && (
          <span className="text-xs text-[var(--color-text-primary)]">{label}</span>
        )}
      </label>
    );
  }
);

Checkbox.displayName = 'Checkbox';
