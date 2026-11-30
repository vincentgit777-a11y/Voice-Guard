import { useState, useEffect, useCallback } from 'react';
import { useConversationStore } from '../stores/conversationStore';
import { Panel, Button, StatusBadge } from '../components';
import { useToast } from '../components/ui';

interface SettingsState {
  darkMode: boolean;
  autoStart: boolean;
  voiceResponses: boolean;
  volume: number;
  storeHistory: boolean;
  autoDelete: boolean;
  defaultLanguage: 'english' | 'hindi' | 'kannada';
  confidenceThreshold: number;
}

const SETTINGS_KEY = 'voicegrade-settings';

const defaultSettings: SettingsState = {
  darkMode: true,
  autoStart: false,
  voiceResponses: false,
  volume: 80,
  storeHistory: true,
  autoDelete: false,
  defaultLanguage: 'english',
  confidenceThreshold: 0.7,
};

function loadSettings(): SettingsState {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) {
      return { ...defaultSettings, ...JSON.parse(stored) };
    }
  } catch {}
  return defaultSettings;
}

function saveSettings(settings: SettingsState) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
}

export function Settings() {
  const { confidenceThreshold, setLanguage, currentLanguage } = useConversationStore();
  const { showToast } = useToast();
  const [settings, setSettings] = useState<SettingsState>(() => loadSettings());

  // Load settings on mount
  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    setLanguage(loaded.defaultLanguage);
  }, [setLanguage]);

  const updateSetting = useCallback(<K extends keyof SettingsState>(key: K, value: SettingsState[K]) => {
    setSettings(prev => {
      const next = { ...prev, [key]: value };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleConfidenceThresholdChange = useCallback((value: number) => {
    updateSetting('confidenceThreshold', value / 100);
    // Also update the store
    // The store's confidenceThreshold is separate - we could sync it here
  }, [updateSetting]);

  const handleLanguageChange = useCallback((value: 'english' | 'hindi' | 'kannada') => {
    updateSetting('defaultLanguage', value);
    setLanguage(value);
  }, [updateSetting, setLanguage]);

  const handleResetSettings = useCallback(() => {
    saveSettings(defaultSettings);
    setSettings(defaultSettings);
    setLanguage(defaultSettings.defaultLanguage);
    showToast('Settings reset to defaults', 'success');
  }, [setLanguage, showToast]);

  const handleExportSettings = useCallback(() => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voicegrade-settings-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Settings exported', 'success');
  }, [settings, showToast]);

  const handleImportSettings = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string);
        const validated = { ...defaultSettings, ...imported };
        saveSettings(validated);
        setSettings(validated);
        setLanguage(validated.defaultLanguage);
        showToast('Settings imported', 'success');
      } catch {
        showToast('Invalid settings file', 'error');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }, [setLanguage, showToast]);

  return (
    <div className="space-y-6">
      <Panel title="General" subtitle="Application preferences">
        <div className="space-y-4">
          <SettingItem
            label="Dark Mode"
            description="Dark navy theme with teal/violet accents"
            type="toggle"
            value={settings.darkMode}
            onChange={(v) => updateSetting('darkMode', v)}
          />
          <SettingItem
            label="Auto-start on boot"
            description="Launch VoiceGrade on system startup (requires OS integration)"
            type="toggle"
            value={settings.autoStart}
            onChange={(v) => updateSetting('autoStart', v)}
            disabled
          />
        </div>
      </Panel>

      <Panel title="Voice" subtitle="Speech output and input preferences">
        <div className="space-y-4">
          <SettingItem
            label="Enable voice responses"
            description="AI responds with voice (requires backend TTS integration)"
            type="toggle"
            value={settings.voiceResponses}
            onChange={(v) => updateSetting('voiceResponses', v)}
            disabled
          />
          <SettingItem
            label="Volume level"
            description="Output volume for voice responses"
            type="slider"
            value={settings.volume}
            onChange={(v) => updateSetting('volume', v)}
            min={0}
            max={100}
            disabled
          />
          <SettingItem
            label="Default language"
            description="Language used when starting a new session"
            type="select"
            value={settings.defaultLanguage}
            onChange={(v) => handleLanguageChange(v)}
            options={[
              { value: 'english', label: 'English' },
              { value: 'hindi', label: 'हिन्दी (Hindi)' },
              { value: 'kannada', label: 'ಕನ್ನಡ (Kannada)' },
            ]}
          />
          <SettingItem
            label="Confidence threshold"
            description="Below this, transcriptions are flagged for clarification"
            type="slider"
            value={Math.round(settings.confidenceThreshold * 100)}
            onChange={handleConfidenceThresholdChange}
            min={50}
            max={95}
            step={5}
            unit="%"
          />
        </div>
      </Panel>

      <Panel title="Privacy" subtitle="Data protection preferences">
        <div className="space-y-4">
          <SettingItem
            label="Store conversation history"
            description="Save to local SQLite database"
            type="toggle"
            value={settings.storeHistory}
            onChange={(v) => updateSetting('storeHistory', v)}
          />
          <SettingItem
            label="Auto-delete after 30 days"
            description="Automatically delete old conversations"
            type="toggle"
            value={settings.autoDelete}
            onChange={(v) => updateSetting('autoDelete', v)}
          />
        </div>
      </Panel>

      <Panel title="ASR Configuration" subtitle="Speech recognition provider settings">
        <div className="space-y-4">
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

      <Panel title="App Information" subtitle="Version and system status">
        <div className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4 text-center">
            <div className="bg-panel/50 border border-border/50 rounded-lg p-4">
              <p className="text-textDim text-xs">Version</p>
              <p className="text-textPrimary font-mono">0.1.0</p>
            </div>
            <div className="bg-panel/50 border border-border/50 rounded-lg p-4">
              <p className="text-textDim text-xs">Languages Supported</p>
              <p className="text-textPrimary font-mono">3</p>
            </div>
            <div className="bg-panel/50 border border-border/50 rounded-lg p-4">
              <p className="text-textDim text-xs">Build</p>
              <p className="text-textPrimary font-mono">development</p>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title="Settings Management" subtitle="Backup and restore your preferences">
        <div className="flex flex-wrap gap-4">
          <Button variant="outline" onClick={handleExportSettings}>
            Export Settings
          </Button>
          <label className="flex items-center gap-2 cursor-pointer">
            <Button variant="outline">Import Settings</Button>
            <input
              type="file"
              accept=".json"
              className="sr-only"
              onChange={handleImportSettings}
            />
          </label>
          <Button variant="danger" onClick={handleResetSettings}>
            Reset to Defaults
          </Button>
        </div>
      </Panel>
    </div>
  );
}

interface SettingItemProps {
  label: string;
  description?: string;
  type: 'toggle' | 'slider' | 'select';
  value: any;
  onChange: (value: any) => void;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: Array<{ value: string; label: string }>;
}

function SettingItem({
  label,
  description,
  type,
  value,
  onChange,
  disabled,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  options = [],
}: SettingItemProps) {
  return (
    <div className="flex items-center justify-between py-2">
      <div className="flex-1 min-w-0">
        <span className="text-sm text-textPrimary block">{label}</span>
        {description && (
          <span className="text-xs text-textDim block">{description}</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        {type === 'toggle' && (
          <label className="relative inline-flex items-center cursor-pointer" aria-disabled={disabled}>
            <input
              type="checkbox"
              checked={value}
              onChange={(e) => onChange(e.target.checked)}
              disabled={disabled}
              className="sr-only"
            />
            <div className={`w-11 h-6 rounded-full transition-colors ${disabled ? 'bg-border opacity-50' : value ? 'bg-primary' : 'bg-border'}`}>
              <div className={`w-4 h-4 bg-white rounded-full transition-transform ${value ? 'translate-x-5' : 'translate-x-1'}`}></div>
            </div>
          </label>
        )}
        {type === 'slider' && (
          <div className="flex items-center gap-2 min-w-[200px]">
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(e) => onChange(parseInt(e.target.value, 10))}
              disabled={disabled}
              className="w-40 h-2 bg-border rounded-full appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <span className="text-sm text-textMuted w-12 text-right">{value}{unit}</span>
          </div>
        )}
        {type === 'select' && (
          <select
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            className="px-3 py-1 bg-background border border-border rounded text-sm text-textPrimary focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
          >
            {options.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}