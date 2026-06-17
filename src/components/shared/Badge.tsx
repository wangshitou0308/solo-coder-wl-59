import { cn } from '../../lib/utils';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'success' | 'warning' | 'error';
  className?: string;
}

export function Badge({ children, variant = 'default', className }: BadgeProps) {
  const variants = {
    default: 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]',
    accent: 'bg-[var(--color-accent-blue)] text-[var(--color-bg-primary)]',
    success: 'bg-[var(--color-success)] text-white',
    warning: 'bg-[var(--color-warning)] text-white',
    error: 'bg-[var(--color-error)] text-white',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-1.5 py-0.5',
        'text-[10px] font-medium rounded-sm',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
