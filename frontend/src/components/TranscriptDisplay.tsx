import { useConversationStore } from '../stores/conversationStore';

export function TranscriptDisplay() {
  const { turns, needsClarification, proposedClarifications } = useConversationStore();

  const getSpeakerColor = (speaker: 'user' | 'assistant') => {
    return speaker === 'user' ? 'text-teal-400' : 'text-violet-400';
  };

  const getConfidenceColor = (confidence: number | null) => {
    if (confidence === null) return 'bg-slate-500';
    if (confidence >= 0.85) return 'bg-green-500';
    if (confidence >= 0.7) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getUncertaintyColor = (uncertainty: number | undefined) => {
    if (uncertainty === undefined) return 'bg-slate-500';
    if (uncertainty < 0.3) return 'bg-green-500';
    if (uncertainty < 0.6) return 'bg-yellow-500';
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
            <div className="flex-1 min-w-0">
              <p className="text-slate-200 text-lg leading-relaxed break-words">
                {turn.text || '[No transcript available]'}
              </p>
              {turn.error && (
                <p className="text-xs text-red-400 mt-1">{turn.error}</p>
              )}
              <div className="flex flex-wrap items-center gap-2 mt-1">
                {/* Provider confidence */}
                <div className={`h-1.5 w-16 rounded-full ${getConfidenceColor(turn.confidence)}`} title="Provider confidence" />
                <span className="text-xs text-slate-400">
                  {turn.provider_confidence !== null && turn.provider_confidence !== undefined
                    ? `${Math.round(turn.provider_confidence * 100)}%`
                    : turn.provider === 'not-configured'
                    ? 'N/A'
                    : `${Math.round((turn.confidence || 0) * 100)}%`}
                </span>

                {/* Uncertainty score */}
                {turn.uncertainty_score !== undefined && (
                  <>
                    <div className={`h-1.5 w-16 rounded-full ${getUncertaintyColor(turn.uncertainty_score)}`} title="VoiceGrade uncertainty" />
                    <span className="text-xs text-slate-400">
                      U: {Math.round(turn.uncertainty_score * 100)}%
                    </span>
                  </>
                )}

                {/* Provider name */}
                <span className="text-xs text-slate-500 px-2 py-0.5 bg-panel/50 rounded border border-border/50">
                  {turn.provider || 'unknown'}
                </span>

                {turn.needs_clarification && (
                  <span className="text-xs text-yellow-400 flex items-center gap-1" title="Needs clarification">
                    ⚠️ Clarify
                  </span>
                )}
              </div>

              {/* Alternatives from provider */}
              {turn.alternatives && turn.alternatives.length > 0 && (
                <details className="mt-2 text-xs">
                  <summary className="text-slate-400 cursor-pointer hover:text-slate-300">
                    Show {turn.alternatives.length} alternative{turn.alternatives.length > 1 ? 's' : ''}
                  </summary>
                  <div className="mt-1 space-y-1 ml-6">
                    {turn.alternatives.slice(0, 5).map((alt, i) => (
                      <div key={i} className="flex items-center gap-1 text-slate-300">
                        <span className="text-slate-500">{i + 1}.</span>
                        <span className="font-mono">"{alt.text}"</span>
                        <span className="text-slate-500">({Math.round((alt.confidence || 0) * 100)}%)</span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      ))}

      {needsClarification && (
        <div className="border border-yellow-500 bg-yellow-900/20 rounded-lg p-3 mt-4 animate-slide-up">
          <p className="text-yellow-300 font-medium mb-2">❓ Clarification needed</p>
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