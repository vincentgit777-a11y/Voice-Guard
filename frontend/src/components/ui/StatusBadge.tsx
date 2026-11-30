import { HTMLAttributes, forwardRef } from 'react';

export type StatusBadgeVariant =
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'teal'
  | 'violet'
  | 'neutral';

export interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: StatusBadgeVariant;
  children: React.ReactNode;
  className?: string;
}

export const StatusBadge = forwardRef<HTMLSpanElement, StatusBadgeProps>(
  ({ variant = 'neutral', children, className = '', ...props }, ref) => {
    const variantClasses = {
      success: 'status-badge-success',
      warning: 'status-badge-warning',
      error: 'status-badge-error',
      info: 'status-badge-info',
      teal: 'status-badge-teal',
      violet: 'status-badge-violet',
      neutral: 'status-badge-neutral',
    };

    return (
      <span
        ref={ref}
        className={`${variantClasses[variant]} ${className}`}
        {...props}
      >
        {children}
      </span>
    );
  }
);

StatusBadge.displayName = 'StatusBadge';