import { useConversationStore } from '../stores/conversationStore';
import { Panel, StatusBadge, Button, EmptyState } from '../components';

export function OfflineCenter() {
  const { hasPermission } = useConversationStore();

  const offlineFeatures = [
    {
      name: 'Vosk ASR Model',
      status: 'config' as const,
      description: 'Offline speech recognition via backend',
      note: 'Requires VOICEGRADE_ASR_PROVIDER=vosk and model download'
    },
    {
      name: 'SQLite Storage',
      status: 'available' as const,
      description: 'Conversation history stored locally',
      note: 'Built-in - no setup required'
    },
    {
      name: 'Web Speech API',
      status: 'browser' as const,
      description: 'Browser speech recognition (Chrome/Edge)',
      note: 'Client-side only - no network required'
    },
    {
      name: 'Audio Processing',
      status: 'available' as const,
      description: 'Local audio visualization',
      note: 'Built-in - works offline'
    },
  ];

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'online': return 'online';
      case 'available': return 'info';
      case 'config': return 'warning';
      case 'browser': return 'info';
      default: return 'offline';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'online': return 'Online';
      case 'available': return 'Available';
      case 'config': return 'Not Configured';
      case 'browser': return 'Browser';
      default: return 'Unknown';
    }
  };

  return (
    <div className="space-y-6">
      <Panel title="Offline Capabilities" subtitle="Features that work without internet connectivity">
        <div className="space-y-3">
          {offlineFeatures.map((feature) => (
            <div key={feature.name} className="bg-panel/50 border border-border/50 rounded-lg p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-textPrimary font-medium">{feature.name}</p>
                  <p className="text-xs text-textDim">{feature.description}</p>
                  {feature.note && (
                    <p className="text-xs text-textDim mt-1">ℹ️ {feature.note}</p>
                  )}
                </div>
                <StatusBadge variant={getStatusVariant(feature.status)}>
                  {getStatusLabel(feature.status)}
                </StatusBadge>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Current Status" subtitle="System configuration status">
        <div className="bg-panel/50 border border-border/50 rounded-lg p-4">
          <p className="text-textMuted mb-2">
            No speech recognition provider is currently configured.
          </p>
          <p className="text-textDim text-sm mb-3">
            The backend is running but no ASR provider is set up.
          </p>
          <div className="text-sm text-textDim">
            <p>To enable offline speech recognition, set:</p>
            <code className="bg-background px-2 py-0.5 rounded text-primary text-xs block mt-1 font-mono">
              VOICEGRADE_ASR_PROVIDER=vosk
            </code>
            <p className="mt-2">Then download the appropriate language model.</p>
          </div>
        </div>
      </Panel>

      <Panel title="Available Options">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-panel/50 border border-border/50 rounded-lg p-4">
            <h4 className="text-primary text-sm font-medium mb-2">🎤 Browser Speech API</h4>
            <p className="text-textDim text-xs">
              Uses your browser's native speech recognition.
              Works without internet but requires microphone permission.
            </p>
            {hasPermission ? (
              <StatusBadge variant="online" className="mt-3">Available</StatusBadge>
            ) : (
              <Button variant="outline" size="sm" className="mt-3">
                Enable Microphone
              </Button>
            )}
          </div>
          <div className="bg-panel/50 border border-border/50 rounded-lg p-4">
            <h4 className="text-secondary text-sm font-medium mb-2">🧠 Vosk Offline Models</h4>
            <p className="text-textDim text-xs">
              Download language models for offline processing.
              Requires backend configuration.
            </p>
            <StatusBadge variant="warning" className="mt-3">Not Configured</StatusBadge>
          </div>
        </div>
      </Panel>
    </div>
  );
}