import { ReactNode } from 'react';

interface MetricCardProps {
  value: string | number;
  label: string;
  icon?: ReactNode;
  color?: 'primary' | 'secondary' | 'green' | 'red' | 'yellow';
  trend?: { value: string; positive: boolean };
  className?: string;
}

export function MetricCard({ value, label, icon, color = 'primary', trend, className = '' }: MetricCardProps) {
  const colorClasses = {
    primary: 'text-primary',
    secondary: 'text-secondary',
    green: 'text-green-400',
    red: 'text-red-400',
    yellow: 'text-yellow-400',
  };

  return (
    <div className={`bg-panel border border-border rounded-xl p-6 ${className}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className={`text-3xl font-bold ${colorClasses[color]}`}>{value}</p>
          <p className="text-xs text-textMuted mt-1">{label}</p>
        </div>
        {icon && <div className="text-2xl opacity-50">{icon}</div>}
      </div>
      {trend && (
        <div className="mt-3 flex items-center gap-1">
          <span className={`text-xs font-medium ${trend.positive ? 'text-green-400' : 'text-red-400'}`}>
            {trend.positive ? '↑' : '↓'} {trend.value}
          </span>
          <span className="text-xs text-textDim">vs last period</span>
        </div>
      )}
    </div>
  );
}