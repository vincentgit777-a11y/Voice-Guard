import { ReactNode, useState, useEffect } from 'react';
import { useConversationStore } from '../../stores/conversationStore';

export interface MenuItem {
  id: string;
  label: string;
  icon: string;
}

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentPage: string;
  onPageChange: (page: string) => void;
  menuItems: MenuItem[];
  className?: string;
}

export function Sidebar({
  isOpen,
  onClose,
  currentPage,
  onPageChange,
  menuItems,
  className = '',
}: SidebarProps) {
  const { currentLanguage, setLanguage, confidenceThreshold } = useConversationStore();

  const languageLabels = {
    english: 'English',
    hindi: 'हिन्दी',
    kannada: 'ಕನ್ನಡ',
  };

  return (
    <aside
      className={`sidebar transform transition-transform duration-300 ease-in-out z-50 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 ${className}`}
      role="navigation"
      aria-label="Main navigation"
    >
      {/* Logo */}
      <div className="p-4 border-b border-border">
        <h1 className="text-xl font-bold text-gradient-teal-violet">VoiceGrade</h1>
        <p className="text-xs text-textMuted mt-1">India-first Voice AI</p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto" aria-label="Main menu">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              onPageChange(item.id);
              onClose();
            }}
            className={
              currentPage === item.id
                ? 'nav-item-active'
                : 'nav-item-inactive'
            }
            aria-current={currentPage === item.id ? 'page' : undefined}
          >
            <span className="w-5 text-center text-lg">{item.icon}</span>
            <span className="flex-1 text-left">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* User section */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center space-x-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary">
            U
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-textPrimary truncate">User</p>
            <p className="text-xs text-textMuted truncate">pro@voicegrade.ai</p>
          </div>
        </div>

        {/* Language selector in sidebar */}
        <div className="space-y-2">
          <label className="form-label">Language</label>
          <select
            value={currentLanguage}
            onChange={(e) => setLanguage(e.target.value as any)}
            className="form-select"
            aria-label="Select language"
          >
            <option value="english">English</option>
            <option value="hindi">हिन्दी (Hindi)</option>
            <option value="kannada">ಕನ್ನಡ (Kannada)</option>
          </select>
        </div>

        {/* Confidence threshold */}
        <div className="mt-4 space-y-2">
          <label className="form-label">Confidence Threshold</label>
          <input
            type="range"
            min="0.5"
            max="0.95"
            step="0.05"
            value={confidenceThreshold}
            readOnly
            className="form-range"
            aria-label="Confidence threshold"
          />
          <div className="flex justify-between text-xs text-textMuted">
            <span>50%</span>
            <span>{Math.round(confidenceThreshold * 100)}%</span>
            <span>95%</span>
          </div>
        </div>
      </div>
    </aside>
  );
}