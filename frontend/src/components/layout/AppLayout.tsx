import { ReactNode, useState, useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useConversationStore } from '../../stores/conversationStore';

export interface AppLayoutProps {
  children: ReactNode;
  currentPage: string;
  onPageChange: (page: string) => void;
}

export function AppLayout({ children, currentPage, onPageChange }: AppLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { hasPermission, currentLanguage, isListening, backendHealth } = useConversationStore();

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'live', label: 'Live Voice', icon: '🔴' },
    { id: 'confidence', label: 'Confidence Lab', icon: '🧪' },
    { id: 'language', label: 'Language Lab', icon: '🌐' },
    { id: 'history', label: 'History', icon: '💬' },
    { id: 'offline', label: 'Offline', icon: '📴' },
    { id: 'privacy', label: 'Privacy', icon: '🔒' },
    { id: 'settings', label: 'Settings', icon: '⚙️' },
  ];

  // Close sidebar on mobile when navigating
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, [currentPage]);

  return (
    <div className="app-layout">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        currentPage={currentPage}
        onPageChange={onPageChange}
        menuItems={menuItems}
      />

      {/* Main content */}
      <main className="main-content lg:ml-0">
        {/* Header */}
        <Header
          currentPage={currentPage}
          onMenuClick={() => setSidebarOpen(true)}
          hasPermission={hasPermission}
          currentLanguage={currentLanguage}
          isListening={isListening}
          backendHealth={backendHealth}
        />

        {/* Page content */}
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}