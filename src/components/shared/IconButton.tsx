import { forwardRef, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md' | 'lg';
  tooltip?: string;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, active, size = 'md', tooltip, children, ...props }, ref) => {
    const sizes = {
      sm: 'p-1',
      md: 'p-1.5',
      lg: 'p-2',
    };

    return (
      <button
        ref={ref}
        title={tooltip}
        className={cn(
          'btn-icon rounded-sm',
          'text-[var(--color-text-primary)]',
          'hover:bg-[var(--color-bg-hover)]',
          'active:bg-[var(--color-bg-active)]',
          'transition-colors duration-100',
          'flex items-center justify-center',
          sizes[size],
          active && 'bg-[var(--color-accent-blue)] text-[var(--color-bg-primary)] hover:bg-[var(--color-accent-blue)]',
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
