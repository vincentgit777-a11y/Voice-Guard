import { ReactNode } from 'react';
import { Button } from './Button';

interface ErrorStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({ title, description, icon, onRetry, retryLabel = 'Try Again', className = '' }: ErrorStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center py-12 px-4 text-center bg-red-500/10 border border-red-500/20 rounded-xl ${className}`}>
      {icon || <span className="text-4xl mb-3">⚠️</span>}
      <h3 className="text-red-400 font-medium mb-1">{title}</h3>
      <p className="text-textMuted text-sm mb-4 max-w-xs">{description}</p>
      {onRetry && (
        <Button variant="danger" onClick={onRetry} size="sm">
          {retryLabel}
        </Button>
      )}
    </div>
  );
}