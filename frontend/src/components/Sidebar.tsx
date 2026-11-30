import { useState } from 'react';
import { useConversationStore } from '../stores/conversationStore';
import { Button } from './Button';

type Page = 'dashboard' | 'live' | 'confidence' | 'language' | 'history' | 'offline' | 'privacy' | 'settings';

interface SidebarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  isMobile?: boolean;
  onClose?: () => void;
}

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'live', label: 'Live Voice', icon: '🎙️' },
  { id: 'confidence', label: 'Confidence Lab', icon: '🧪' },
  { id: 'language', label: 'Language Lab', icon: '🌍' },
  { id: 'history', label: 'History', icon: '💬' },
  { id: 'offline', label: 'Offline', icon: '📴' },
  { id: 'privacy', label: 'Privacy', icon: '🔒' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
] as const;

const languageLabels = {
  english: 'English',
  hindi: 'हिन्दी',
  kannada: 'ಕನ್ನಡ',
};

export function Sidebar({ currentPage, onNavigate, isMobile = false, onClose }: SidebarProps) {
  const { hasPermission, currentLanguage, setLanguage, isListening, backendHealth } = useConversationStore();

  const handleLanguageSwitch = () => {
    const languages = ['english', 'hindi', 'kannada'] as const;
    const currentIndex = languages.indexOf(currentLanguage);
    const nextIndex = (currentIndex + 1) % languages.length;
    setLanguage(languages[nextIndex]);
  };

  return (
    <aside className={`w-64 bg-sidebar border-r border-border flex flex-col transition-transform duration-300 ${isMobile ? 'fixed left-0 top-0 z-40 h-full' : ''}`}>
      <div className="p-4 border-b border-border">
        <h1 className="text-xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
          VoiceGrade
        </h1>
        <p className="text-xs text-textMuted mt-1">India-first Voice AI</p>
      </div>

      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              onNavigate(item.id);
              onClose?.();
            }}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
              currentPage === item.id
                ? 'bg-primary/20 text-primary'
                : 'text-textMuted hover:bg-panel hover:text-textPrimary'
            }`}
          >
            <span className="w-5 text-center text-lg">{item.icon}</span>
            <span className="flex-1 text-left">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-border space-y-4">
        {/* User info */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary">
            U
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-textPrimary truncate">User</p>
            <p className="text-xs text-textMuted truncate">pro@voicegrade.ai</p>
          </div>
        </div>

        {/* Backend status */}
        <div className="flex items-center space-x-2 text-xs">
          <span className={`w-2 h-2 rounded-full ${backendHealth?.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'}`}></span>
          <span className="text-textMuted">{backendHealth?.status === 'healthy' ? 'Backend Connected' : 'Backend Disconnected'}</span>
        </div>

        {/* Language switcher */}
        <button
          onClick={handleLanguageSwitch}
          className="w-full text-left text-xs text-textMuted hover:text-primary transition-colors flex items-center justify-between"
        >
          <span>Language: {languageLabels[currentLanguage]}</span>
          <svg className="w-4 h-4 text-textDim" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h16M4 8h16M4 12h16M4 16h16" />
          </svg>
        </button>

        {/* Microphone permission */}
        <div className="flex items-center space-x-2 text-xs">
          <span className={`w-2 h-2 rounded-full ${hasPermission ? 'bg-green-500' : 'bg-yellow-500'}`}></span>
          <span className="text-textMuted">{hasPermission ? 'Mic: Granted' : 'Mic: Pending'}</span>
        </div>

        {/* Listening indicator */}
        {isListening && (
          <div className="flex items-center space-x-2 text-xs text-red-400 animate-pulse">
            <span className="w-2 h-2 rounded-full bg-red-500"></span>
            <span>Listening...</span>
          </div>
        )}
      </div>
    </aside>
  );
}