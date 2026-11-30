import { ASRResult } from '../types';

// Audio message interface - matches backend protocol
export interface AudioMessage {
  type: 'audio';
  session_id?: string;
  language: string;
  sample_rate: number;
  channels: 1;
  encoding: 'pcm_s16le' | 'float32le';
  audio: string; // base64 encoded
  final: boolean;
}

export interface WebSocketService {
  connect(): Promise<void>;
  disconnect(): void;
  sendAudio(message: AudioMessage): void;
  onResult(callback: (result: ASRResult) => void): void;
  onStateChange(callback: (state: 'connected' | 'disconnected' | 'error') => void): void;
  isConnected(): boolean;
}

interface PendingMessage {
  message: AudioMessage;
  resolve: () => void;
  reject: (error: Error) => void;
  timeoutId: number;
}

export class RealWebSocketService implements WebSocketService {
  private ws: WebSocket | null = null;
  private resultCallback: ((result: ASRResult) => void) | null = null;
  private stateCallback: ((state: 'connected' | 'disconnected' | 'error') => void) | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private reconnectTimer: number | null = null;
  private connectionTimeoutId: number | null = null;
  private pendingMessages: Map<string, PendingMessage> = new Map();
  private messageId = 0;
  private connectionUrl: string = '';

  isAvailable(): boolean {
    return typeof WebSocket !== 'undefined';
  }

  async connect(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.connectionUrl = this.getWebSocketUrl();
    console.log('WebSocket connecting to:', this.connectionUrl);

    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.connectionUrl);

        // Connection timeout
        this.connectionTimeoutId = window.setTimeout(() => {
          if (this.ws?.readyState !== WebSocket.OPEN) {
            this.ws?.close();
            reject(new Error('WebSocket connection timeout'));
          }
        }, 10000);

        this.ws.onopen = () => {
          if (this.connectionTimeoutId) {
            clearTimeout(this.connectionTimeoutId);
            this.connectionTimeoutId = null;
          }
          this.reconnectAttempts = 0;
          this.stateCallback?.('connected');
          console.log('WebSocket connected to', this.connectionUrl);
          resolve();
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

        this.ws.onclose = (event) => {
          if (this.connectionTimeoutId) {
            clearTimeout(this.connectionTimeoutId);
            this.connectionTimeoutId = null;
          }
          this.stateCallback?.('disconnected');
          console.log('WebSocket disconnected:', event.code, event.reason);

          // Attempt reconnection if not intentionally closed
          if (event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.scheduleReconnect();
          }
        };

        this.ws.onerror = (error) => {
          this.stateCallback?.('error');
          console.error('WebSocket error:', error);
          // Don't reject here - onclose will handle it
        };
      } catch (e) {
        if (this.connectionTimeoutId) {
          clearTimeout(this.connectionTimeoutId);
          this.connectionTimeoutId = null;
        }
        console.error('WebSocket connection failed:', e);
        this.stateCallback?.('error');
        reject(e);
      }
    });
  }

  private scheduleReconnect() {
    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts - 1), 10000);
    console.log(`WebSocket reconnect attempt ${this.reconnectAttempts} in ${delay}ms`);

    this.reconnectTimer = window.setTimeout(() => {
      this.connect().catch(console.error);
    }, delay);
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectionTimeoutId) {
      clearTimeout(this.connectionTimeoutId);
      this.connectionTimeoutId = null;
    }
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
    this.pendingMessages.clear();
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
        encoding: message.encoding,
        audio: message.audio,
        final: message.final,
      };
      this.ws.send(JSON.stringify(wsMessage));
    } else {
      console.warn('WebSocket not connected, cannot send audio');
      // Could queue message here for when connection restores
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

  private getWebSocketUrl(): string {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host || 'localhost:8000';
    return `${protocol}//${host}/ws/asr`;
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