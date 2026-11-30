import { useState, useCallback } from 'react';
import { useConversationStore } from '../stores/conversationStore';
import { Panel, MetricCard, StatusBadge, Button, EmptyState } from '../components';
import { useToast } from '../components/ui';

export function ConversationHistory() {
  const { recentSessions, clearConversation, turns, loadSessions } = useConversationStore();
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'language' | 'turns'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      month: 'short',
      day: 'numeric',
    }).format(new Date(date));
  };

  // Calculate stats from actual turns
  const totalSegments = turns.length;
  const segmentsNeedingClarification = turns.filter(t => t.needs_clarification).length;
  const validTurns = turns.filter(t => t.confidence !== null && t.confidence !== undefined);
  const avgConfidence = validTurns.length > 0
    ? (validTurns.reduce((sum, t) => sum + (t.confidence || 0), 0) / validTurns.length)
    : 0;

  // Filter and sort sessions
  const filteredSessions = recentSessions
    .filter(session => {
      if (languageFilter !== 'all' && session.language !== languageFilter) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          session.summary.toLowerCase().includes(query) ||
          session.language.toLowerCase().includes(query) ||
          (session.provider?.toLowerCase().includes(query) ?? false)
        );
      }
      return true;
    })
    .sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'date':
          comparison = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
          break;
        case 'language':
          comparison = a.language.localeCompare(b.language);
          break;
        case 'turns':
          comparison = (a.turn_count ?? 0) - (b.turn_count ?? 0);
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

  const handleExport = useCallback((format: 'json' | 'txt') => {
    if (recentSessions.length === 0) {
      showToast('No sessions to export', 'warning');
      return;
    }

    const data = recentSessions.map(session => ({
      id: session.id,
      timestamp: session.timestamp,
      language: session.language,
      summary: session.summary,
      turn_count: session.turn_count ?? 0,
      provider: session.provider,
    }));

    let content: string;
    let filename: string;
    let mimeType: string;

    if (format === 'json') {
      content = JSON.stringify(data, null, 2);
      filename = `voicegrade-conversations-${Date.now()}.json`;
      mimeType = 'application/json';
    } else {
      content = data.map(s =>
        `[${s.timestamp}] ${s.language.toUpperCase()} - ${s.summary} (${s.turn_count} turns)`
      ).join('\n');
      filename = `voicegrade-conversations-${Date.now()}.txt`;
      mimeType = 'text/plain';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${data.length} sessions as ${format.toUpperCase()}`, 'success');
  }, [recentSessions, showToast]);

  const handleClearAll = useCallback(() => {
    clearConversation();
    showToast('All conversations cleared', 'success');
  }, [clearConversation, showToast]);

  const handleDeleteSession = useCallback((sessionId: string) => {
    // This would call the backend API
    showToast('Delete session - backend integration needed', 'info');
  }, [showToast]);

  const languages = ['english', 'hindi', 'kannada'];

  return (
    <div className="space-y-6">
      <Panel title="Conversation History" subtitle={`${recentSessions.length} sessions recorded`}>
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row gap-4 mb-4">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search sessions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-textPrimary placeholder:text-textDim focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              aria-label="Search conversations"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="px-3 py-2 bg-background border border-border rounded-lg text-textPrimary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              aria-label="Filter by language"
            >
              <option value="all">All Languages</option>
              {languages.map(lang => (
                <option key={lang} value={lang}>{lang.charAt(0).toUpperCase() + lang.slice(1)}</option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'language' | 'turns')}
              className="px-3 py-2 bg-background border border-border rounded-lg text-textPrimary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              aria-label="Sort by"
            >
              <option value="date">Sort by Date</option>
              <option value="language">Sort by Language</option>
              <option value="turns">Sort by Turns</option>
            </select>
            <button
              onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="px-3 py-2 bg-background border border-border rounded-lg text-textPrimary hover:bg-border focus:outline-none focus:ring-2 focus:ring-primary"
              aria-label={sortOrder === 'asc' ? 'Sort ascending' : 'Sort descending'}
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </button>
          </div>
        </div>

        {/* Export buttons */}
        {recentSessions.length > 0 && (
          <div className="flex gap-2 mb-4">
            <Button variant="outline" size="sm" onClick={() => handleExport('json')}>
              Export JSON
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('txt')}>
              Export TXT
            </Button>
            <Button variant="danger" size="sm" onClick={handleClearAll}>
              Clear All
            </Button>
          </div>
        )}

        {/* Sessions list */}
        {filteredSessions.length === 0 ? (
          <EmptyState
            icon="💬"
            title={searchQuery || languageFilter !== 'all' ? 'No matching sessions' : 'No Conversation History'}
            description={searchQuery || languageFilter !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Start speaking to see recent sessions'}
          />
        ) : (
          <div className="space-y-3">
            {filteredSessions.map((session) => (
              <div
                key={session.id}
                className="bg-panel/50 border border-border/50 rounded-lg p-4 hover:bg-border/30 transition-colors"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-textPrimary text-sm truncate">{session.summary}</p>
                    <p className="text-xs text-textDim mt-1 flex flex-wrap gap-2">
                      <span>{formatTime(session.timestamp)}</span>
                      <span>•</span>
                      <span className="capitalize">{session.language}</span>
                      {session.provider && (
                        <>
                          <span>•</span>
                          <span className="px-2 py-0.5 bg-primary/20 text-primary text-xs rounded border border-primary/30">
                            {session.provider.toUpperCase()}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <span className="text-xs text-textDim">
                      {session.turn_count ? `${session.turn_count} turns` : '0 turns'}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => handleDeleteSession(session.id)}>
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Statistics">
        <div className="grid md:grid-cols-3 gap-4 text-center">
          <MetricCard
            value={recentSessions.length}
            label="Total Sessions"
            color="primary"
            icon="📊"
          />
          <MetricCard
            value={segmentsNeedingClarification}
            label="Need Clarification"
            color="yellow"
            icon="❓"
          />
          <MetricCard
            value={avgConfidence > 0 ? `${Math.round(avgConfidence * 100)}%` : 'N/A'}
            label="Avg Confidence"
            color={avgConfidence > 0 ? 'secondary' : 'primary'}
            icon="📈"
          />
        </div>
      </Panel>
    </div>
  );
}