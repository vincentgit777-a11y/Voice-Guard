import { useConversationStore } from '../stores/conversationStore';

export function TranscriptDisplay() {
  const { turns, needsClarification, proposedClarifications } = useConversationStore();

  const getSpeakerColor = (speaker: 'user' | 'assistant') => {
    return speaker === 'user' ? 'text-teal-400' : 'text-violet-400';
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.85) return 'bg-green-500';
    if (confidence >= 0.7) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  if (turns.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-500">
        <div className="text-center">
          <p className="text-lg mb-2">🎤 Ready to listen</p>
          <p className="text-sm opacity-70">Click the microphone to start speaking</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {turns.map((turn, index) => (
        <div key={index} className="group">
          <div className="flex items-start space-x-3">
            <span className={`text-xl ${getSpeakerColor(turn.speaker)}`}>
              {turn.speaker === 'user' ? '🗣️' : '🤖'}
            </span>
            <div className="flex-1">
              <p className="text-slate-200 text-lg leading-relaxed">
                {turn.text || '[No transcript available]'}
              </p>
              {turn.error && (
                <p className="text-xs text-red-400 mt-1">{turn.error}</p>
              )}
              <div className="flex items-center space-x-2 mt-1">
                <div className={`h-1 w-16 rounded-full ${getConfidenceColor(turn.confidence)}`}></div>
                <span className="text-xs text-slate-400">
                  {turn.provider === 'not-configured' ? 'N/A' : `${Math.round((turn.confidence || 0) * 100)}%`}
                </span>
                {turn.needs_clarification && (
                  <span className="text-xs text-red-400" title="Needs clarification">⚠️</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ))}

      {needsClarification && (
        <div className="border border-violet-500 bg-violet-900/20 rounded-lg p-3 mt-4">
          <p className="text-violet-300 font-medium mb-2">❓ Clarification needed</p>
          {proposedClarifications.map((proposal, idx) => (
            <div key={idx} className="mt-2">
              <p className="text-slate-200 text-sm">"{proposal.phrase}"</p>
              {proposal.alternatives.length > 0 && (
                <p className="text-slate-400 text-xs mt-1">
                  Alternatives: {proposal.alternatives.map((a, i) => (
                    <span key={i}>{i > 0 ? ', ' : ''}"{a}"</span>
                  ))}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}