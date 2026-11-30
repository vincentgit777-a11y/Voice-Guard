import { useConversationStore } from '../stores/conversationStore';
import { Panel, MetricCard, StatusBadge, Button, EmptyState, ErrorState } from '../components';

export function ConversationHistory() {
  const { recentSessions, clearConversation, turns } = useConversationStore();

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

  return (
    <div className="space-y-6">
      <Panel title="Conversation History" subtitle={`${recentSessions.length} sessions recorded`}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium">Conversation History</h3>
          {recentSessions.length > 0 && (
            <Button variant="danger" size="sm" onClick={clearConversation}>
              Clear All
            </Button>
          )}
        </div>

        {recentSessions.length === 0 ? (
          <EmptyState
            icon="💬"
            title="No Conversation History"
            description="Start speaking to see recent sessions"
          />
        ) : (
          <div className="space-y-3">
            {recentSessions.map((session) => (
              <div
                key={session.id}
                className="bg-panel/50 border border-border/50 rounded-lg p-4 hover:bg-border/30 transition-colors cursor-pointer"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-textPrimary text-sm truncate">{session.summary}</p>
                    <p className="text-xs text-textDim mt-1">
                      {formatTime(session.timestamp)} • {session.language.charAt(0).toUpperCase() + (session.language as string).slice(1)}
                      {session.provider && ` • ${session.provider}`}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-textDim">
                  {session.turn_count ? `${session.turn_count} turns` : '0 turns'}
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