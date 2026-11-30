import { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { ReactNode } from 'react';

type Page = 'dashboard' | 'live' | 'confidence' | 'language' | 'history' | 'offline' | 'privacy' | 'settings';

interface AppLayoutProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  children: ReactNode;
  pageTitle: string;
  pageSubtitle?: string;
}

export function AppLayout({ currentPage, onNavigate, children, pageTitle, pageSubtitle }: AppLayoutProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div className="app-layout">
      {/* Mobile overlay */}
      {isMobile && isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-background/50 z-30"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <Sidebar
        currentPage={currentPage}
        onNavigate={onNavigate}
        isMobile={isMobile}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main content */}
      <main className="main-content flex-1">
        <Header
          title={pageTitle}
          subtitle={pageSubtitle}
          onMenuClick={() => setIsMobileMenuOpen(true)}
          showMobileMenu={isMobile}
        />
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}