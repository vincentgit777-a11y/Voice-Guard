import { ReactNode } from 'react';
import { useConversationStore } from '../../stores/conversationStore';

export interface HeaderProps {
  currentPage: string;
  onMenuClick: () => void;
  hasPermission: boolean;
  currentLanguage: string;
  isListening: boolean;
  backendHealth: { status: string; asr_provider: string; asr_configured: boolean } | null;
  className?: string;
  children?: ReactNode;
}

const pageTitles: Record<string, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Your voice, understood.' },
  live: { title: 'Live Voice', subtitle: 'Real-time voice recognition' },
  confidence: { title: 'Confidence Lab', subtitle: 'Analyze and improve recognition quality' },
  language: { title: 'Language Lab', subtitle: 'Configure language settings' },
  history: { title: 'Conversation History', subtitle: 'Review past conversations' },
  offline: { title: 'Offline Center', subtitle: 'Offline capabilities and models' },
  privacy: { title: 'Privacy Center', subtitle: 'Data protection and privacy controls' },
  settings: { title: 'Settings', subtitle: 'Application preferences' },
};

const languageLabels = {
  english: 'English',
  hindi: 'हिन्दी',
  kannada: 'ಕನ್ನಡ',
};

export function Header({
  currentPage,
  onMenuClick,
  hasPermission,
  currentLanguage,
  isListening,
  backendHealth,
  className = '',
  children,
}: HeaderProps) {
  const { title, subtitle } = pageTitles[currentPage] || { title: 'Dashboard', subtitle: '' };

  const getBackendStatus = () => {
    if (!backendHealth) return { label: 'Unknown', variant: 'neutral' as const };
    if (backendHealth.status === 'healthy' && backendHealth.asr_configured) {
      return { label: 'Online', variant: 'success' as const };
    }
    if (backendHealth.status === 'healthy') {
      return { label: 'Online (No ASR)', variant: 'warning' as const };
    }
    return { label: 'Offline', variant: 'error' as const };
  };

  const backendStatus = getBackendStatus();

  return (
    <header className={`header ${className}`} role="banner">
      <div className="flex items-center space-x-4">
        {/* Mobile menu button */}
        <button
          onClick={onMenuClick}
          className="btn-ghost lg:hidden p-2"
          aria-label="Open menu"
          aria-expanded="false"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        {/* Page title */}
        <div>
          <h2 className="text-lg font-medium text-textPrimary">{title}</h2>
          {subtitle && <p className="text-xs text-textMuted">{subtitle}</p>}
        </div>

        {children}
      </div>

      <div className="flex items-center space-x-4">
        {/* Backend status */}
        <div className="flex items-center space-x-2">
          <span className={`w-2 h-2 rounded-full ${
            backendStatus.variant === 'success' ? 'bg-green-500' :
            backendStatus.variant === 'warning' ? 'bg-yellow-500' :
            backendStatus.variant === 'error' ? 'bg-red-500' : 'bg-slate-500'
          }`} />
          <span className="text-sm text-textMuted hidden sm:inline">{backendStatus.label}</span>
          {backendHealth?.asr_provider && (
            <span className="text-xs text-textDim px-2 py-0.5 bg-panel rounded border border-border">
              {backendHealth.asr_provider.toUpperCase()}
            </span>
          )}
        </div>

        {/* Microphone permission */}
        <div className="flex items-center space-x-2 hidden md:flex">
          <span className={`w-2 h-2 rounded-full ${hasPermission ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm text-textMuted">
            {hasPermission ? 'Mic Ready' : 'No Mic Access'}
          </span>
        </div>

        {/* Language */}
        <div className="flex items-center space-x-2 hidden sm:flex">
          <span className="text-sm text-textMuted">Language:</span>
          <span className="text-sm text-textPrimary font-medium">
            {languageLabels[currentLanguage as keyof typeof languageLabels] || currentLanguage}
          </span>
        </div>

        {/* Listening indicator */}
        {isListening && (
          <div className="recording-indicator text-red-400">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-sm font-medium">Listening...</span>
          </div>
        )}
      </div>
    </header>
  );
}