import { useConversationStore } from '../stores/conversationStore';
import { Panel, StatusBadge, Button, EmptyState } from '../components';

export function PrivacyCenter() {
  const { hasPermission } = useConversationStore();

  const privacySettings = [
    {
      name: 'Voice Data Encryption',
      enabled: true,
      description: 'Data encrypted in transit and at rest',
      status: 'Active'
    },
    {
      name: 'Local First Processing',
      enabled: true,
      description: 'Audio stays local when possible',
      status: 'Active'
    },
    {
      name: 'Cloud Sync',
      enabled: false,
      description: 'No remote data transmission by default',
      status: 'Disabled'
    },
    {
      name: 'Conversation History',
      enabled: true,
      description: 'Stored locally in SQLite database',
      status: 'Active'
    },
    {
      name: 'Audio Buffer Only',
      enabled: true,
      description: 'Audio not stored on disk',
      status: 'Active'
    },
  ];

  return (
    <div className="space-y-6">
      <Panel title="Privacy Controls" subtitle="Manage your data protection preferences">
        <div className="space-y-3">
          {privacySettings.map((setting) => (
            <div key={setting.name} className="bg-panel/50 border border-border/50 rounded-lg p-4 flex items-center justify-between">
              <div className="flex-1">
                <p className="text-textPrimary font-medium">{setting.name}</p>
                <p className="text-xs text-textDim">{setting.description}</p>
                <p className="text-xs text-primary mt-1">{setting.enabled ? '✅ Active' : '🚫 Disabled'}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={setting.enabled}
                  readOnly
                  className="sr-only"
                />
                <div className={`w-11 h-6 rounded-full transition-colors ${setting.enabled ? 'bg-primary' : 'bg-border'}`}>
                  <div className={`w-4 h-4 bg-white rounded-full transition-transform ${setting.enabled ? 'translate-x-5' : 'translate-x-1'}`}></div>
                </div>
              </label>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Data Protection Status">
        <div className="bg-panel/50 border border-border/50 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <span className="text-2xl">🔒</span>
            <div className="text-sm text-textMuted">
              <p className="font-medium mb-1">Your privacy is protected</p>
              <ul className="text-textDim text-xs space-y-1">
                <li>• Voice audio is processed in memory only</li>
                <li>• Transcripts stored locally in SQLite</li>
                <li>• No data is sent to external services</li>
                <li>• Export available at any time</li>
              </ul>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="Export Data">
        <div className="flex justify-center space-x-4 flex-wrap">
          <Button variant="outline">
            Export Conversation History
          </Button>
          <Button variant="outline">
            Download Audio Recordings
          </Button>
        </div>
      </Panel>
    </div>
  );
}