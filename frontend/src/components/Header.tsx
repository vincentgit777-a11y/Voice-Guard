import { useState } from 'react';
import { useConversationStore } from '../stores/conversationStore';
import { Button } from './Button';

interface HeaderProps {
  title: string;
  subtitle?: string;
  onMenuClick?: () => void;
  showMobileMenu?: boolean;
}

export function Header({ title, subtitle, onMenuClick, showMobileMenu = false }: HeaderProps) {
  const { backendHealth, currentLanguage, isListening } = useConversationStore();

  const languageLabels = {
    english: 'English',
    hindi: 'हिन्दी',
    kannada: 'ಕನ್ನಡ',
  };

  return (
    <header className="flex-shrink-0 px-4 border-b border-border flex items-center justify-between bg-background h-16">
      <div className="flex items-center gap-4">
        {showMobileMenu && onMenuClick && (
          <Button variant="ghost" size="sm" onClick={onMenuClick} aria-label="Open menu">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </Button>
        )}
        <div>
          <h2 className="text-lg font-medium">{title}</h2>
          {subtitle && <p className="text-xs text-textMuted">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center space-x-4">
        {/* Backend status */}
        <div className="flex items-center space-x-2 text-sm hidden sm:flex">
          <span className={`w-2 h-2 rounded-full ${backendHealth?.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'}`}></span>
          <span className="text-textMuted">{backendHealth?.status === 'healthy' ? 'Online' : 'Offline'}</span>
        </div>

        {/* Language display */}
        <div className="text-sm text-textMuted hidden md:flex">
          Language: <span className="text-textPrimary">{languageLabels[currentLanguage]}</span>
        </div>

        {/* Listening indicator */}
        {isListening && (
          <div className="flex items-center space-x-2 text-sm text-red-400 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-red-500"></span>
            <span>Listening</span>
          </div>
        )}

        {/* ASR Provider status */}
        <div className="flex items-center space-x-2 text-xs text-textDim hidden lg:flex">
          <span>Provider:</span>
          <span className="text-textMuted capitalize">{backendHealth?.asr_provider || 'not-configured'}</span>
        </div>
      </div>
    </header>
  );
}