import { ASRResult } from '../types';

// Audio message interface
export interface AudioMessage {
  audio: string;
  language: string;
  sample_rate: number;
  channels: number;
  final: boolean;
  session_id?: string;
}

export interface WebSocketService {
  connect(): Promise<void>;
  disconnect(): void;
  sendAudio(message: AudioMessage): void;
  onResult(callback: (result: ASRResult) => void): void;
  onStateChange(callback: (state: 'connected' | 'disconnected' | 'error') => void): void;
  isConnected(): boolean;
}

export class RealWebSocketService implements WebSocketService {
  private ws: WebSocket | null = null;
  private resultCallback: ((result: ASRResult) => void) | null = null;
  private stateCallback: ((state: 'connected' | 'disconnected' | 'error') => void) | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private reconnectTimer: number | null = null;

  isAvailable(): boolean {
    return true;
  }

  async connect(): Promise<void> {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host || 'localhost:8000';
      const wsUrl = `${protocol}//${host}/ws/asr`;
      
      this.ws = new WebSocket(wsUrl);
      
      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.stateCallback?.('connected');
        console.log('WebSocket connected to', wsUrl);
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'result') {
            this.resultCallback?.({
              text: data.text || '',
              confidence: data.confidence,
              language: data.language,
              needs_clarification: data.needs_clarification ?? false,
              ambiguous_phrases: data.ambiguous_phrases ?? [],
              provider: data.provider,
              error: null,
            });
          } else if (data.type === 'error') {
            this.resultCallback?.({
              text: '',
              confidence: 0,
              language: 'english',
              needs_clarification: false,
              provider: data.provider || 'not-configured',
              error: data.message,
            });
          }
        } catch (e) {
          console.error('WebSocket message parse error:', e);
        }
      };

      this.ws.onclose = () => {
        this.stateCallback?.('disconnected');
        console.log('WebSocket disconnected');
      };

      this.ws.onerror = (error) => {
        this.stateCallback?.('error');
        console.error('WebSocket error:', error);
      };
    } catch (e) {
      console.error('WebSocket connection failed:', e);
      this.stateCallback?.('error');
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.stateCallback?.('disconnected');
  }

  sendAudio(message: AudioMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      const wsMessage = {
        type: 'audio',
        session_id: message.session_id,
        language: message.language,
        sample_rate: message.sample_rate,
        channels: message.channels,
        audio: message.audio,
        final: message.final,
      };
      this.ws.send(JSON.stringify(wsMessage));
    } else {
      console.warn('WebSocket not connected, cannot send audio');
    }
  }

  onResult(callback: (result: ASRResult) => void): void {
    this.resultCallback = callback;
  }

  onStateChange(callback: (state: 'connected' | 'disconnected' | 'error') => void): void {
    this.stateCallback = callback;
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }
}

export class MockWebSocketService implements WebSocketService {
  private isConnectedFlag = false;
  private resultCallback: ((result: ASRResult) => void) | null = null;
  private stateCallback: ((state: 'connected' | 'disconnected' | 'error') => void) | null = null;

  isAvailable(): boolean {
    return true;
  }

  async connect(): Promise<void> {
    this.isConnectedFlag = true;
    this.stateCallback?.('connected');
  }

  disconnect(): void {
    this.isConnectedFlag = false;
    this.stateCallback?.('disconnected');
  }

  sendAudio(_message: AudioMessage): void {
    // Always return an error for mock service to indicate no real ASR
    setTimeout(() => {
      if (this.resultCallback) {
        this.resultCallback({
          text: '',
          confidence: 0,
          language: 'english',
          needs_clarification: false,
          provider: 'mock',
          error: 'Mock service - no real ASR provider configured',
        });
      }
    }, 100);
  }

  onResult(callback: (result: ASRResult) => void): void {
    this.resultCallback = callback;
  }

  onStateChange(callback: (state: 'connected' | 'disconnected' | 'error') => void): void {
    this.stateCallback = callback;
  }

  isConnected(): boolean {
    return this.isConnectedFlag;
  }
}

export function createWebSocketService(): WebSocketService {
  // In development, try real connection first
  if (typeof window !== 'undefined') {
    try {
      return new RealWebSocketService();
    } catch (e) {
      console.warn('Real WebSocket service creation failed, falling back to mock');
    }
  }
  return new MockWebSocketService();
}