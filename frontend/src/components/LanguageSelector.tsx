import { useConversationStore } from '../stores/conversationStore';
import { Language } from '../types';

const languages: { code: Language; name: string; flag: string; native: string }[] = [
  { code: 'english', name: 'English', flag: '🇬🇧', native: 'English' },
  { code: 'hindi', name: 'Hindi', flag: '🇮🇳', native: 'हिन्दी' },
  { code: 'kannada', name: 'Kannada', flag: '🇮🇳', native: 'ಕನ್ನಡ' },
];

export function LanguageSelector() {
  const { currentLanguage, setLanguage } = useConversationStore();

  return (
    <div className="bg-navy-900 rounded-xl p-6 border border-slate-800">
      <h3 className="text-lg font-medium mb-4">🌐 Language Selector</h3>
      <div className="flex flex-wrap gap-2">
        {languages.map((lang) => (
          <button
            key={lang.code}
            onClick={() => setLanguage(lang.code)}
            className={`px-3 py-2 rounded-full text-sm font-medium transition-all
              flex items-center space-x-2
              ${currentLanguage === lang.code
                ? 'bg-teal-500 text-white'
                : 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300'
              }`}
            title={lang.native}
          >
            <span>{lang.flag}</span>
            <span>{lang.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}