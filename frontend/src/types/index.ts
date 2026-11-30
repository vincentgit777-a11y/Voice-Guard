export interface TranscriptTurn {
  speaker: 'user' | 'assistant';
  text: string;
  confidence: number;
  language: string;
  timestamp: Date;
  needs_clarification?: boolean;
  ambiguous_phrases?: string[];
  provider?: string;
  error?: string | null;
  // New fields from backend
  alternatives?: Array<{ text: string; confidence: number }>;
  uncertainty_score?: number;
  provider_confidence?: number | null;
}

export interface ConversationState {
  turns: TranscriptTurn[];
  currentLanguage: Language;
  isListening: boolean;
  hasPermission: boolean;
  permissionError: string | null;
  confidenceThreshold: number;
  recentSessions: ConversationSession[];
  needsClarification: boolean;
  proposedClarifications: ClarifiedPhrase[];
  // Backend connection state
  backendHealth: { status: string; asr_provider: string; asr_configured: boolean } | null;
  audioLevel: number;
  noiseLevel: number;
  // Computed values
  segmentsNeedingClarification: number;
  avgConfidence: number | null;
  // Actions
  setLanguage: (language: Language) => void;
  setPermission: (hasPermission: boolean, error?: string | null) => void;
  addTurn: (turn: TranscriptTurn) => void;
  setListening: (listening: boolean) => void;
  addRecentSession: (session: ConversationSession) => void;
  setClarification: (needsClarification: boolean, proposals?: ClarifiedPhrase[]) => void;
  clearConversation: () => void;
  updateBackendHealth: (health: { status: string; asr_provider: string; asr_configured: boolean }) => void;
  updateAudioMetrics: (level: number, noise: number) => void;
  loadSessions: (sessions: ConversationSession[]) => void;
  selectClarification: (phrase: string, alternatives: string[]) => void;
  resetConversation: () => void;
}

export interface ClarifiedPhrase {
  phrase: string;
  alternatives: string[];
  confidence: number;
}

export type Language = 'kannada' | 'hindi' | 'english';

export interface ConversationSession {
  id: string;
  timestamp: Date;
  transcript: string;
  language: Language;
  summary: string;
  provider?: string;
  turn_count?: number;
}

export interface ASRResult {
  text: string;
  confidence: number | null;
  language: string;
  needs_clarification: boolean;
  ambiguous_phrases?: string[];
  provider?: string;
  error?: string | null;
  ok?: boolean;
  // New fields
  alternatives?: Array<{ text: string; confidence: number }>;
  uncertainty_score?: number;
  provider_confidence?: number | null;
}

export interface BackendHealth {
  status: string;
  timestamp: string;
  version: string;
  database: string;
  asr_provider: string;
  asr_available: boolean;
  asr_configured: boolean;
}

export interface LanguageInfo {
  code: string;
  name: string;
  native: string;
  locale: string;
  implemented: boolean;
  provider_support: boolean;
  note: string;
}