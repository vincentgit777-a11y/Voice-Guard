import { ReactNode } from 'react';

export interface LoadingStateProps {
  text?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function LoadingState({
  text = 'Loading...',
  size = 'md',
  className = '',
}: LoadingStateProps) {
  const sizeClasses = {
    sm: 'w-5 h-5 border',
    md: 'w-8 h-8 border-2',
    lg: 'w-12 h-12 border-3',
  };

  return (
    <div className={`loading-state ${className}`}>
      <div className={`${sizeClasses[size]} border-border border-t-primary rounded-full animate-spin`} />
      <p className="loading-text">{text}</p>
    </div>
  );
}