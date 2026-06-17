import { forwardRef, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger' | 'ghost' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  active?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', active, leftIcon, rightIcon, children, ...props }, ref) => {
    const variants = {
      default: 'btn',
      primary: 'btn btn-primary',
      danger: 'btn btn-danger',
      ghost: 'btn btn-ghost',
      icon: 'btn-icon',
    };

    const sizes = {
      sm: 'text-[10px] px-2 py-1',
      md: '',
      lg: 'text-sm px-4 py-2',
    };

    return (
      <button
        ref={ref}
        className={cn(
          variants[variant],
          sizes[size],
          active && variant === 'icon' && 'btn-icon-active',
          className
        )}
        {...props}
      >
        {leftIcon}
        {children}
        {rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
