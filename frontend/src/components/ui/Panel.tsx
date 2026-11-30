import { ReactNode, forwardRef, HTMLAttributes } from 'react';

export interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'sm' | 'lg';
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  headerAction?: ReactNode;
}

export const Panel = forwardRef<HTMLDivElement, PanelProps>(
  ({ variant = 'default', title, subtitle, children, headerAction, className = '', ...props }, ref) => {
    const variantClasses = {
      default: 'panel',
      sm: 'panel-sm',
      lg: 'panel-lg',
    };

    return (
      <div ref={ref} className={`${variantClasses[variant]} ${className}`} {...props}>
        {(title || headerAction) && (
          <div className="panel-header">
            <div className="flex-1">
              {title && <h3 className="section-title">{title}</h3>}
              {subtitle && <p className="section-subtitle">{subtitle}</p>}
            </div>
            {headerAction && <div>{headerAction}</div>}
          </div>
        )}
        <div className="panel-body">{children}</div>
      </div>
    );
  }
);

Panel.displayName = 'Panel';

export interface PanelHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

export const PanelHeader = forwardRef<HTMLDivElement, PanelHeaderProps>(
  ({ children, className = '', ...props }, ref) => {
    return (
      <div ref={ref} className={`panel-header ${className}`} {...props}>
        {children}
      </div>
    );
  }
);

PanelHeader.displayName = 'PanelHeader';

export interface PanelBodyProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

export const PanelBody = forwardRef<HTMLDivElement, PanelBodyProps>(
  ({ children, className = '', ...props }, ref) => {
    return (
      <div ref={ref} className={`panel-body ${className}`} {...props}>
        {children}
      </div>
    );
  }
);

PanelBody.displayName = 'PanelBody';