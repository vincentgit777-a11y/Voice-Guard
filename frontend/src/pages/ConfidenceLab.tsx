import { useConversationStore } from '../stores/conversationStore';
import { Panel, MetricCard, StatusBadge, Button, EmptyState } from '../components';

export function ConfidenceLab() {
  const { confidenceThreshold, turns } = useConversationStore();

  const metrics = [
    { label: 'High Confidence', value: '≥ 85%', color: 'green' as const, description: 'Clear recognition' },
    { label: 'Medium Confidence', value: '70-84%', color: 'yellow' as const, description: 'May need review' },
    { label: 'Low Confidence', value: '< 70%', color: 'red' as const, description: 'Needs clarification' },
  ];

  // Calculate average confidence from turns
  const validTurns = turns.filter(t => t.confidence !== null && t.confidence !== undefined);
  const avgConfidence = validTurns.length > 0
    ? validTurns.reduce((sum, t) => sum + (t.confidence || 0), 0) / validTurns.length
    : 0;

  // Count turns by confidence level
  const confidenceCounts = turns.reduce((acc, t) => {
    const conf = t.confidence || 0;
    if (conf >= 0.85) acc.high++;
    else if (conf >= 0.7) acc.medium++;
    else acc.low++;
    return acc;
  }, { high: 0, medium: 0, low: 0 });

  const totalSegments = turns.length;

  return (
    <div className="space-y-6">
      <Panel title="Recognition Confidence" subtitle="Analyze confidence distribution across all transcript segments">
        <div className="space-y-4">
          {metrics.map((metric) => {
            const count = metric.label === 'High Confidence' ? confidenceCounts.high
              : metric.label === 'Medium Confidence' ? confidenceCounts.medium
              : confidenceCounts.low;
            const percentage = totalSegments > 0 ? (count / totalSegments) * 100 : 0;

            return (
              <div key={metric.label} className="bg-panel/50 border border-border/50 rounded-lg p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-textMuted">{metric.label}</span>
                  <span className="px-2 py-0.5 rounded text-xs bg-primary/20 text-primary">
                    {metric.value}
                  </span>
                </div>
                <p className="text-xs text-textDim">{metric.description}</p>
                <div className="mt-2 overflow-hidden rounded bg-border/50">
                  <div
                    className={`h-2 ${metric.color}-500/60 transition-all duration-300`}
                    style={{ width: `${percentage}%` }}
                  ></div>
                </div>
                <div className="text-xs text-textDim mt-1">
                  {count} segments ({percentage.toFixed(1)}%)
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="Confidence Settings">
        <div className="space-y-3">
          <div>
            <label className="text-textDim text-xs block mb-1">Threshold</label>
            <input
              type="range"
              min="0.5"
              max="0.95"
              step="0.05"
              value={confidenceThreshold}
              readOnly
              className="w-full h-2 bg-border rounded-full appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-xs text-textDim">
              <span>50%</span>
              <span className="text-textPrimary">{Math.round(confidenceThreshold * 100)}%</span>
              <span>95%</span>
            </div>
          </div>

          <div className="text-xs text-textDim space-y-1">
            <p>• Transcripts below threshold will be flagged for clarification</p>
            <p>• Lower threshold = more aggressive clarification requests</p>
            <p>• Web Speech API provides real confidence scores when available</p>
          </div>
        </div>
      </Panel>

      <Panel title="Statistics">
        <div className="grid md:grid-cols-3 gap-4 text-center">
          <MetricCard
            value={totalSegments}
            label="Total Segments"
            color="secondary"
            icon="📊"
          />
          <MetricCard
            value={avgConfidence > 0 ? avgConfidence.toFixed(2) : 'N/A'}
            label="Avg Confidence"
            color="primary"
            icon="📈"
          />
          <MetricCard
            value={confidenceCounts.low}
            label="Need Review"
            color="yellow"
            icon="⚠️"
          />
        </div>
      </Panel>

      {turns.length === 0 && (
        <EmptyState
          icon="🎤"
          title="No Data Yet"
          description="Speak to see confidence metrics. Transcripts appear here after recognition."
        />
      )}
    </div>
  );
}