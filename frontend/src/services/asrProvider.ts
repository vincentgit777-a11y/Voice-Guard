import { ASRResult } from '../types';

export interface ASRProvider {
  transcribe(audioData: Float32Array, language: string): Promise<ASRResult>;
  isAvailable(): boolean;
}

// Honest provider - never invents transcripts or confidence values
export class NotConfiguredASRProvider implements ASRProvider {
  isAvailable(): boolean {
    return true; // Available but not configured - shows honest state
  }

  async transcribe(_audioData: Float32Array, language: string): Promise<ASRResult> {
    // Always return not configured state - never invent values
    return {
      text: '',
      confidence: 0,
      language,
      needs_clarification: false,
      provider: 'not-configured',
      error: 'Speech recognition provider not configured. Start the backend with VOICEGRADE_ASR_PROVIDER=vosk or ai4bharat, or use the browser Web Speech API.',
      ok: false,
    };
  }
}

export class MockASRProvider implements ASRProvider {
  private isAvailableFlag = true;

  isAvailable(): boolean {
    return this.isAvailableFlag;
  }

  async transcribe(audioData: Float32Array, language: string): Promise<ASRResult> {
    await new Promise(resolve => setTimeout(resolve, 500));

    const phrases = {
      english: ['Hello', 'How are you?', 'What is your name?', 'Thank you', 'Goodbye'],
      hindi: ['नमस्ते', 'आप कैसे हैं?', 'आपका नाम क्या है?', 'धन्यवाद', 'अलविदा'],
      kannada: ['ನಮಸ್ಕಾರ', 'ನೀವು ಹೇಗಿದ್ದೀರೆ?', 'ನಿಮ್ಮ ಹೆಸರು ಏನು?', 'ಧನ್ಯವಾದ', 'ಮಾತನಾಡಿ'],
    };

    const phrasesByType = phrases[language as keyof typeof phrases] || phrases.english;
    const randomPhrase = phrasesByType[Math.floor(Math.random() * phrasesByType.length)];

    return {
      text: randomPhrase,
      confidence: 0.85,
      language,
      needs_clarification: false,
      provider: 'mock',
      ok: true,
    };
  }
}

export class BrowserASRProvider implements ASRProvider {
  private isAvailableFlag = false;

  isAvailable(): boolean {
    return this.isAvailableFlag && 'SpeechRecognition' in window;
  }

  async transcribe(audioData: Float32Array, language: string): Promise<ASRResult> {
    return new Promise((resolve) => {
      if (!this.isAvailable()) {
        resolve({
          text: '',
          confidence: 0,
          language,
          needs_clarification: false,
          provider: 'unavailable',
          error: 'Browser Speech Recognition not available in this context',
          ok: false,
        });
        return;
      }

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        resolve({
          text: '',
          confidence: 0,
          language,
          needs_clarification: false,
          provider: 'unavailable',
          error: 'SpeechRecognition API not supported',
          ok: false,
        });
        return;
      }

      const recognition = new SpeechRecognition();
      const langCode = this.getLanguageCode(language);

      recognition.lang = langCode;
      recognition.interimResults = true;
      recognition.maxAlternatives = 5;

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        const confidence = event.results[0][0].confidence || 0.8;
        const alternatives = Array.from(event.results[1] || []);

        resolve({
          text: transcript,
          confidence,
          language,
          needs_clarification: confidence < 0.7,
          ambiguous_phrases: alternatives.length > 0 ? alternatives.map((a: any) => a.transcript) : [],
          provider: 'web-speech',
          ok: true,
        });
      };

      recognition.onerror = () => {
        resolve({
          text: '',
          confidence: 0,
          language,
          needs_clarification: false,
          provider: 'error',
          error: 'Speech recognition error',
          ok: false,
        });
      };

      recognition.start();
    });
  }

  private getLanguageCode(language: string): string {
    const codes: Record<string, string> = {
      english: 'en-US',
      hindi: 'hi-IN',
      kannada: 'kn-IN',
    };
    return codes[language] || 'en-US';
  }
}

export function createASRProvider(): ASRProvider {
  // Always use NotConfiguredASRProvider by default - honest state
  // Real ASR providers should be configured via environment variables
  return new NotConfiguredASRProvider();
}