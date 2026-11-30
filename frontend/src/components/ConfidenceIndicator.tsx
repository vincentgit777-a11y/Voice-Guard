import { useConversationStore } from '../stores/conversationStore';

export function ConfidenceIndicator() {
  const { confidenceThreshold } = useConversationStore();

  const getConfidenceLevel = (confidence: number) => {
    if (confidence >= 0.85) return { label: 'High', color: 'bg-green-500' };
    if (confidence >= 0.7) return { label: 'Medium', color: 'bg-yellow-500' };
    return { label: 'Low', color: 'bg-red-500' };
  };

  return (
    <div className="bg-navy-900 rounded-xl p-6 border border-slate-800">
      <h3 className="text-lg font-medium mb-4">📊 Confidence Settings</h3>

      <div className="space-y-3">
        <div>
          <label className="text-slate-300 text-xs block mb-1">Threshold</label>
          <input
            type="range"
            min="0.5"
            max="0.95"
            step="0.05"
            value={confidenceThreshold}
            readOnly
            className="w-full"
          />
          <div className="flex justify-between text-xs text-slate-400">
            <span>50%</span>
            <span>{Math.round(confidenceThreshold * 100)}%</span>
            <span>95%</span>
          </div>
        </div>

        <div className="text-xs text-slate-400 space-y-1">
          <p>Green ≥ 85% - High confidence</p>
          <p>Yellow 70-84% - Medium confidence</p>
          <p>Red &lt; 70% - Needs clarification</p>
        </div>
      </div>
    </div>
  );
}