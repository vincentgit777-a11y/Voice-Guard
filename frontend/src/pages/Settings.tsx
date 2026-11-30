import { useConversationStore } from '../stores/conversationStore';
import { Panel, Button, StatusBadge } from '../components';

interface SettingItemProps {
  label: string;
  type: 'toggle' | 'slider' | 'select';
  value: any;
  onChange: () => void;
  disabled?: boolean;
  description?: string;
}

const settingsCategories = [
  { category: 'General', settings: [
    { label: 'Dark Mode', type: 'toggle' as const, value: true, onChange: () => {}, description: 'Dark navy theme with teal/violet accents' },
    { label: 'Auto-start on boot', type: 'toggle' as const, value: false, onChange: () => {}, description: 'Launch VoiceGrade on system startup' },
  ]},
  { category: 'Voice', settings: [
    { label: 'Enable voice responses', type: 'toggle' as const, value: false, onChange: () => {}, description: 'AI responds with voice (requires backend)' },
    { label: 'Volume level', type: 'slider' as const, value: 80, onChange: () => {}, description: 'Output volume for voice responses' },
  ]},
  { category: 'Privacy', settings: [
    { label: 'Store conversation history', type: 'toggle' as const, value: true, onChange: () => {}, description: 'Save to local SQLite database' },
    { label: 'Auto-delete after 30 days', type: 'toggle' as const, value: false, onChange: () => {}, description: 'Automatically delete old conversations' },
  ]},
];

export function Settings() {
  const { confidenceThreshold } = useConversationStore();

  return (
    <div className="space-y-6">
      <Panel title="Settings" subtitle="Application preferences and configuration">
        <div className="space-y-6">
          {settingsCategories.map((category) => (
            <div key={category.category} className="bg-panel/50 border border-border/50 rounded-lg p-4">
              <h4 className="text-sm font-medium text-textMuted mb-3 uppercase tracking-wide">{category.category}</h4>
              <div className="space-y-4">
                {category.settings.map((setting, idx) => (
                  <SettingItem
                    key={idx}
                    label={setting.label}
                    type={setting.type}
                    value={setting.value}
                    onChange={setting.onChange}
                    description={setting.description}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="ASR Configuration" subtitle="Speech recognition provider settings">
        <div className="bg-panel/50 border border-border/50 rounded-lg p-4 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-textMuted">Current ASR Provider</span>
            <StatusBadge variant="warning">Not Configured</StatusBadge>
          </div>
          <p className="text-xs text-textDim">
            Speech recognition is not configured. Set{' '}
            <code className="bg-background px-1 rounded text-primary font-mono text-xs">VOICEGRADE_ASR_PROVIDER</code>
            {' '}to "vosk" or "ai4bharat" to enable real-time transcription.
          </p>
        </div>
      </Panel>

      <Panel title="App Information">
        <div className="text-sm text-textDim">
          <p className="font-medium text-textPrimary mb-2">VoiceGrade v0.1.0</p>
          <div className="grid md:grid-cols-3 gap-4 text-center">
            <div className="pt-2">
              <p className="text-textDim text-xs">Languages</p>
              <p className="text-textPrimary font-mono">3</p>
            </div>
            <div className="pt-2">
              <p className="text-textDim text-xs">Errors</p>
              <p className="text-red-400 font-mono">0</p>
            </div>
            <div className="pt-2">
              <p className="text-textDim text-xs">Backend Status</p>
              <StatusBadge variant="offline">Offline</StatusBadge>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function SettingItem({ label, type, value, onChange, disabled, description }: SettingItemProps) {
  return (
    <div className="flex items-center justify-between py-2">
      <div>
        <span className="text-sm text-textPrimary block">{label}</span>
        {description && (
          <span className="text-xs text-textDim block">{description}</span>
        )}
      </div>
      {type === 'toggle' && (
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={value}
            onChange={onChange}
            disabled={disabled}
            className="sr-only"
          />
          <div className={`w-11 h-6 rounded-full transition-colors ${disabled ? 'bg-border' : value ? 'bg-primary' : 'bg-border'}`}>
            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${value ? 'translate-x-5' : 'translate-x-1'}`}></div>
          </div>
        </label>
      )}
      {type === 'slider' && (
        <input
          type="range"
          min="0"
          max="100"
          value={value}
          onChange={onChange}
          disabled={disabled}
          className="w-24 h-2 bg-border rounded-full appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        />
      )}
      {type === 'select' && (
        <select
          value={value}
          onChange={onChange}
          disabled={disabled}
          className="px-3 py-1 bg-background border border-border rounded text-sm text-textPrimary focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
        >
          <option>Option 1</option>
          <option>Option 2</option>
          <option>Option 3</option>
        </select>
      )}
    </div>
  );
}