import { useConversationStore } from '../stores/conversationStore';
import { Language } from '../types';
import { Panel, MetricCard, StatusBadge, Button } from '../components';

export function LanguageLab() {
  const { currentLanguage, setLanguage, turns } = useConversationStore();

  const languages: { code: Language; name: string; native: string; flag: string; }[] = [
    { code: 'english', name: 'English', native: 'English', flag: '🇬🇧' },
    { code: 'hindi', name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳' },
    { code: 'kannada', name: 'Kannada', native: 'ಕನ್ನಡ', flag: '🇮🇳' },
  ];

  const languageStats = turns.reduce((acc, turn) => {
    acc[turn.language] = (acc[turn.language] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      <Panel title="Supported Languages" subtitle="Select your preferred recognition language">
        <div className="space-y-3">
          {languages.map((lang) => (
            <div key={lang.code} className="bg-panel/50 border border-border/50 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">{lang.flag}</span>
                  <div>
                    <div className="font-medium text-textPrimary">{lang.name}</div>
                    <div className="text-xs text-textDim">{lang.native}</div>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <span className="text-xs text-textDim">{languageStats[lang.code] || 0} uses</span>
                  <button
                    onClick={() => setLanguage(lang.code)}
                    className={`px-3 py-1 rounded-full text-sm font-medium transition-all ${
                      currentLanguage === lang.code
                        ? 'bg-primary text-background'
                        : 'bg-panel border border-border text-textMuted hover:bg-border'
                    }`}
                  >
                    {currentLanguage === lang.code ? 'Active' : 'Select'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Language Statistics">
        <div className="grid md:grid-cols-3 gap-4 text-center">
          {languages.map((lang) => (
            <MetricCard
              key={lang.code}
              value={languageStats[lang.code] || 0}
              label={lang.name}
              color={currentLanguage === lang.code ? 'primary' : 'secondary'}
              icon={lang.flag}
            />
          ))}
        </div>
      </Panel>

      <Panel title="Indian Language Support">
        <div className="space-y-2 text-sm text-textMuted">
          <p className="text-textPrimary">VoiceGrade is designed for Indian languages and accents.</p>
          <div className="mt-3 space-y-2">
            <div className="flex items-start space-x-2">
              <StatusBadge variant="online">✓</StatusBadge>
              <span>English (US/India accents)</span>
            </div>
            <div className="flex items-start space-x-2">
              <StatusBadge variant="online">✓</StatusBadge>
              <span>Hindi (with regional variants)</span>
            </div>
            <div className="flex items-start space-x-2">
              <StatusBadge variant="online">✓</StatusBadge>
              <span>Kannada (Bangalore, Mysore dialects)</span>
            </div>
          </div>
          <p className="text-xs text-textDim mt-4">
            Real transcription requires a configured ASR provider (Vosk or AI4Bharat).
          </p>
        </div>
      </Panel>
    </div>
  );
}