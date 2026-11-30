import { ReactNode } from 'react';

export interface MetricCardProps {
  value: string | number;
  label: string;
  color?: 'teal' | 'violet' | 'green' | 'yellow' | 'red' | 'blue';
  icon?: ReactNode;
  trend?: { value: number; label: string };
  className?: string;
}

export function MetricCard({
  value,
  label,
  color = 'teal',
  icon,
  trend,
  className = '',
}: MetricCardProps) {
  const colorClasses = {
    teal: 'text-teal-400',
    violet: 'text-violet-400',
    green: 'text-green-400',
    yellow: 'text-yellow-400',
    red: 'text-red-400',
    blue: 'text-blue-400',
  };

  return (
    <div className={`metric-card ${className}`}>
      {icon && <div className="mb-2">{icon}</div>}
      <p className={`metric-value ${colorClasses[color]}`}>{value}</p>
      <p className="metric-label">{label}</p>
      {trend && (
        <div className="mt-2 flex items-center justify-center gap-1">
          <span className={`${trend.value >= 0 ? 'text-green-400' : 'text-red-400'} text-xs font-medium`}>
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}%
          </span>
          <span className="text-textMuted text-xs">{trend.label}</span>
        </div>
      )}
    </div>
  );
}