import { create } from 'zustand';
import { ConversationState, Language, TranscriptTurn, ConversationSession, ClarifiedPhrase } from '../types';

export const useConversationStore = create<ConversationState>((set, get) => ({
  // Core state
  turns: [],
  currentLanguage: 'english',
  isListening: false,
  hasPermission: false,
  permissionError: null,
  confidenceThreshold: 0.7,
  recentSessions: [],
  needsClarification: false,
  proposedClarifications: [],

  // Backend connection state
  backendHealth: null as { status: string; asr_provider: string; asr_configured: boolean } | null,
  audioLevel: 0,
  noiseLevel: 0,

  // Computed values
  segmentsNeedingClarification: 0,
  avgConfidence: null,

  // Actions
  setLanguage: (language: Language) => set({ currentLanguage: language }),

  setPermission: (hasPermission: boolean, error: string | null = null) =>
    set({ hasPermission, permissionError: error }),

  addTurn: (turn: TranscriptTurn) =>
    set((state) => {
      const newTurns = [...state.turns, turn];
      const validTurns = newTurns.filter(t => t.confidence !== null && t.confidence !== undefined);
      const avgConf = validTurns.length > 0
        ? validTurns.reduce((sum, t) => sum + (t.confidence || 0), 0) / validTurns.length
        : null;
      const clarifications = newTurns.filter(t => t.needs_clarification).length;
      return {
        turns: newTurns,
        segmentsNeedingClarification: clarifications,
        avgConfidence: avgConf,
      };
    }),

  setListening: (listening: boolean) => set({ isListening: listening }),

  addRecentSession: (session: ConversationSession) =>
    set((state) => {
      const newSessions = [session, ...state.recentSessions.slice(0, 9)];
      return {
        recentSessions: newSessions,
      };
    }),

  setClarification: (needsClarification: boolean, proposals: ClarifiedPhrase[] = []) =>
    set({ needsClarification, proposedClarifications: proposals }),

  clearConversation: () => set({ turns: [], needsClarification: false, proposedClarifications: [], segmentsNeedingClarification: 0, avgConfidence: null }),

  // Backend health update
  updateBackendHealth: (health: { status: string; asr_provider: string; asr_configured: boolean }) =>
    set({ backendHealth: health }),

  // Audio quality metrics
  updateAudioMetrics: (level: number, noise: number) =>
    set({ audioLevel: level, noiseLevel: noise }),

  // Load conversations from backend
  loadSessions: async (sessions: ConversationSession[]) =>
    set({ recentSessions: sessions }),

  // Select correct clarification
  selectClarification: (phrase: string, alternatives: string[]) =>
    set((state) => {
      const lastTurn = state.turns[state.turns.length - 1];
      if (lastTurn) {
        const updatedTurn = {
          ...lastTurn,
          text: phrase,
          needs_clarification: false,
          ambiguous_phrases: alternatives,
        };
        const newTurns = [...state.turns.slice(0, -1), updatedTurn];
        const validTurns = newTurns.filter(t => t.confidence !== null && t.confidence !== undefined);
        const avgConf = validTurns.length > 0
          ? validTurns.reduce((sum, t) => sum + (t.confidence || 0), 0) / validTurns.length
          : null;
        return {
          turns: newTurns,
          needsClarification: false,
          proposedClarifications: [],
          segmentsNeedingClarification: newTurns.filter(t => t.needs_clarification).length,
          avgConfidence: avgConf,
        };
      }
      return {};
    }),

  // Repeat last phrase (clears turns for new recording)
  resetConversation: () => set({ turns: [], needsClarification: false, proposedClarifications: [], segmentsNeedingClarification: 0, avgConfidence: null }),
}));