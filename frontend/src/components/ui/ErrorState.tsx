import { ReactNode, ButtonHTMLAttributes } from 'react';

export interface ErrorStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function ErrorState({
  icon,
  title,
  description,
  action,
  className = '',
}: ErrorStateProps) {
  return (
    <div className={`error-state ${className}`}>
      {icon && <div className="error-state-icon">{icon}</div>}
      <h3 className="error-state-title">{title}</h3>
      {description && <p className="error-state-description">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}