import { useConversationStore } from '../stores/conversationStore';

export function RecentSessions() {
  const { recentSessions } = useConversationStore();

  if (recentSessions.length === 0) {
    return (
      <div className="bg-navy-900 rounded-xl p-6 border border-slate-800">
        <h3 className="text-lg font-medium mb-4">📚 Recent Sessions</h3>
        <p className="text-slate-400 text-sm">No sessions yet</p>
      </div>
    );
  }

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  return (
    <div className="bg-navy-900 rounded-xl p-6 border border-slate-800">
      <h3 className="text-lg font-medium mb-4">📚 Recent Sessions</h3>
      <div className="space-y-3">
        {recentSessions.map((session) => (
          <div
            key={session.id}
            className="bg-slate-800/30 rounded-lg p-3 cursor-pointer hover:bg-slate-700/30 transition-colors"
          >
            <p className="text-slate-200 text-sm mb-2">{session.summary}</p>
            <div className="flex justify-between text-slate-400 text-xs">
              <span>{formatTime(session.timestamp as Date)}</span>
              <span className="uppercase">{(session.language as string).charAt(0).toUpperCase() + (session.language as string).slice(1)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}