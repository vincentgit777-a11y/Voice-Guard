import { useState, useEffect } from 'react';
import { ConfidenceLab } from './pages/ConfidenceLab';
import { LanguageLab } from './pages/LanguageLab';
import { ConversationHistory } from './pages/ConversationHistory';
import { OfflineCenter } from './pages/OfflineCenter';
import { PrivacyCenter } from './pages/PrivacyCenter';
import { Settings } from './pages/Settings';
import { PermissionError } from './components/PermissionError';
import { useConversationStore } from './stores/conversationStore';
import { MicrophoneButton } from './components/MicrophoneButton';
import { WaveformVisualization } from './components/WaveformVisualization';
import { TranscriptDisplay } from './components/TranscriptDisplay';
import { LanguageSelector } from './components/LanguageSelector';
import { RecentSessions } from './components/RecentSessions';
import { ConfidenceIndicator } from './components/ConfidenceIndicator';
import {
  AppLayout,
  Sidebar,
  Header,
  Panel,
  MetricCard,
  StatusBadge,
  EmptyState,
  Button,
  LoadingState,
} from './components';

type Page = 'dashboard' | 'live' | 'confidence' | 'language' | 'history' | 'offline' | 'privacy' | 'settings';

const pageTitles: Record<Page, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Your voice, understood.' },
  live: { title: 'Live Voice', subtitle: 'Real-time voice recognition' },
  confidence: { title: 'Confidence Lab', subtitle: 'Analyze and improve recognition quality' },
  language: { title: 'Language Lab', subtitle: 'Configure language settings' },
  history: { title: 'Conversation History', subtitle: 'Review past conversations' },
  offline: { title: 'Offline Center', subtitle: 'Offline capabilities and models' },
  privacy: { title: 'Privacy Center', subtitle: 'Data protection and privacy controls' },
  settings: { title: 'Settings', subtitle: 'Application preferences' },
};

export function App() {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const {
    hasPermission,
    currentLanguage,
    setLanguage,
    isListening,
    confidenceThreshold,
    turns,
    recentSessions,
    backendHealth,
  } = useConversationStore();

  // Calculate stats from actual data
  const totalSessions = recentSessions.length;
  const totalClarifications = turns.filter(t => t.needs_clarification).length;
  const validTurns = turns.filter(t => t.confidence !== null && t.confidence !== undefined);
  const averageConfidence = validTurns.length > 0
    ? validTurns.reduce((sum, t) => sum + (t.confidence || 0), 0) / validTurns.length
    : null;

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':
        return (
          <DashboardPage
            isListening={isListening}
            confidenceThreshold={confidenceThreshold}
            totalSessions={totalSessions}
            totalClarifications={totalClarifications}
            averageConfidence={averageConfidence}
            hasPermission={hasPermission}
            backendHealth={backendHealth}
            currentLanguage={currentLanguage}
            recentSessions={recentSessions}
            turns={turns}
          />
        );
      case 'live':
        return <LiveVoicePage isListening={isListening} hasPermission={hasPermission} />;
      case 'confidence':
        return <ConfidenceLab />;
      case 'language':
        return <LanguageLab />;
      case 'history':
        return <ConversationHistory />;
      case 'offline':
        return <OfflineCenter />;
      case 'privacy':
        return <PrivacyCenter />;
      case 'settings':
        return <Settings />;
      default:
        return <DashboardPage
          isListening={isListening}
          confidenceThreshold={confidenceThreshold}
          totalSessions={totalSessions}
          totalClarifications={totalClarifications}
          averageConfidence={averageConfidence}
          hasPermission={hasPermission}
          backendHealth={backendHealth}
          currentLanguage={currentLanguage}
          recentSessions={recentSessions}
          turns={turns}
        />;
    }
  };

  return (
    <div className="h-screen w-full bg-background overflow-hidden">
      <PermissionError />
      <AppLayout
        currentPage={currentPage}
        onNavigate={setCurrentPage}
        pageTitle={pageTitles[currentPage].title}
        pageSubtitle={pageTitles[currentPage].subtitle}
      >
        {renderPage()}
      </AppLayout>
    </div>
  );
}

interface DashboardPageProps {
  isListening: boolean;
  confidenceThreshold: number;
  totalSessions: number;
  totalClarifications: number;
  averageConfidence: number | null;
  hasPermission: boolean;
  backendHealth: { status: string; asr_provider: string; asr_configured: boolean } | null;
  currentLanguage: string;
  recentSessions: any[];
  turns: any[];
}

function DashboardPage({
  isListening,
  confidenceThreshold,
  totalSessions,
  totalClarifications,
  averageConfidence,
  hasPermission,
  backendHealth,
  currentLanguage,
  recentSessions,
  turns,
}: DashboardPageProps) {
  const languageLabels = {
    english: 'English',
    hindi: 'हिन्दी',
    kannada: 'ಕನ್ನಡ',
  };

  return (
    <div className="space-y-6">
      {/* Welcome section */}
      <div className="bg-panel border border-border rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="text-xl font-medium">Your voice, understood.</h3>
            <p className="text-textMuted mt-1">
              Real-time voice recognition for Indian languages and accents.
            </p>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <StatusBadge variant={backendHealth?.status === 'healthy' ? 'online' : 'offline'}>
              {backendHealth?.status === 'healthy' ? 'Backend Connected' : 'Backend Disconnected'}
            </StatusBadge>
            <StatusBadge variant={hasPermission ? 'online' : 'warning'}>
              {hasPermission ? 'Microphone: Granted' : 'Microphone: Pending'}
            </StatusBadge>
            <span className="text-sm text-textMuted">
              Language: <span className="text-textPrimary ml-1">{languageLabels[currentLanguage as keyof typeof languageLabels]}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Live Voice Interaction */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <Panel title="Live Voice Interaction" subtitle={isListening ? 'Listening...' : 'Ready to listen'}>
            <div className="text-center space-y-6">
              <WaveformVisualization isListening={isListening} />
              <div className="flex flex-col items-center space-y-3">
                <MicrophoneButton />
                <div className="text-sm text-textMuted">
                  {isListening ? 'Listening...' : 'Ready to listen'}
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="System Status">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-textMuted">Microphone</span>
                <StatusBadge variant={hasPermission ? 'online' : 'warning'}>
                  {hasPermission ? 'Granted' : 'Pending'}
                </StatusBadge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-textMuted">Backend API</span>
                <StatusBadge variant={backendHealth?.status === 'healthy' ? 'online' : 'offline'}>
                  {backendHealth?.status === 'healthy' ? 'Online' : 'Offline'}
                </StatusBadge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-textMuted">ASR Provider</span>
                <span className="text-textPrimary capitalize">{backendHealth?.asr_provider || 'not-configured'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-textMuted">Confidence Threshold</span>
                <span className="text-textPrimary">{Math.round(confidenceThreshold * 100)}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-textMuted">Current Language</span>
                <span className="text-textPrimary">{languageLabels[currentLanguage as keyof typeof languageLabels]}</span>
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Quick Stats">
            <div className="grid grid-cols-2 gap-4">
              <MetricCard
                value={totalSessions}
                label="Sessions"
                color="primary"
                icon="📊"
              />
              <MetricCard
                value={totalClarifications}
                label="Clarifications"
                color="secondary"
                icon="❓"
              />
              <MetricCard
                value={3}
                label="Languages"
                color="primary"
                icon="🌍"
              />
              <MetricCard
                value={averageConfidence !== null ? `${Math.round(averageConfidence * 100)}%` : 'N/A'}
                label="Avg Confidence"
                color="secondary"
                icon="📈"
              />
            </div>
          </Panel>

          <Panel title="Recent Activity">
            <RecentSessions />
          </Panel>
        </div>
      </div>

      {/* Transcript area */}
      <Panel title="Live Transcript">
        <TranscriptDisplay />
      </Panel>
    </div>
  );
}

function LiveVoicePage({ isListening, hasPermission }: { isListening: boolean; hasPermission: boolean }) {
  const { audioLevel, noiseLevel } = useConversationStore();

  return (
    <div className="space-y-6">
      <Panel title="Live Voice Interaction">
        <div className="flex flex-col items-center space-y-8">
          {/* Large microphone button */}
          <div className="relative">
            <MicrophoneButton />

            {/* Audio level visualization around mic */}
            {isListening && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-40 h-40 rounded-full border-2 border-primary/30 animate-pulse" />
                <div className="w-48 h-48 rounded-full border-2 border-primary/20 animate-pulse" style={{ animationDelay: '0.5s' }} />
              </div>
            )}
          </div>

          {/* Recording duration */}
          {isListening && (
            <div className="flex items-center gap-4 text-textMuted">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-sm font-medium">Recording...</span>
              </div>
            </div>
          )}

          {/* Audio level meter */}
          <div className="w-full max-w-md">
            <div className="flex justify-between text-xs text-textDim mb-2">
              <span>Audio Level</span>
              <span>{Math.round((audioLevel || 0) * 100)}%</span>
            </div>
            <div className="h-3 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all duration-100"
                style={{ width: `${(audioLevel || 0) * 100}%` }}
              />
            </div>
          </div>

          {/* Noise indicator */}
          <div className="w-full max-w-md">
            <div className="flex justify-between text-xs text-textDim mb-2">
              <span>Background Noise</span>
              <span>{Math.round((noiseLevel || 0) * 100)}%</span>
            </div>
            <div className="h-2 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-yellow-500 to-red-500 rounded-full transition-all duration-100"
                style={{ width: `${(noiseLevel || 0) * 100}%` }}
              />
            </div>
            {noiseLevel > 0.5 && (
              <p className="text-xs text-yellow-400 mt-1">⚠️ High background noise detected</p>
            )}
          </div>

          {/* Provider status */}
          <div className="flex items-center gap-4 text-sm text-textMuted">
            <StatusBadge variant="info">Provider: Not Configured</StatusBadge>
          </div>

          {/* Instructions */}
          {!isListening && (
            <div className="text-center text-textMuted">
              <p>Click the microphone to start recording</p>
              <p className="text-xs mt-1">Transcription will appear below</p>
            </div>
          )}
        </div>
      </Panel>

      {/* Transcript area */}
      <Panel title="Transcript">
        <TranscriptDisplay />
      </Panel>
    </div>
  );
}