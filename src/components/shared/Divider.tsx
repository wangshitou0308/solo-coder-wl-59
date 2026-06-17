import { cn } from '../../lib/utils';

interface DividerProps {
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}

export function Divider({ className, orientation = 'horizontal' }: DividerProps) {
  return (
    <div
      className={cn(
        orientation === 'horizontal'
          ? 'h-px w-full bg-[var(--color-border)] my-2'
          : 'w-px h-full bg-[var(--color-border)] mx-2',
        className
      )}
    />
  );
}
