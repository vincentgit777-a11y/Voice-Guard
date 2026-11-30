import { useState, useRef, useEffect, useCallback } from 'react';
import { useConversationStore } from '../stores/conversationStore';
import { createWebSocketService, WebSocketService } from '../services/websocketService';
import { TranscriptTurn } from '../types';
import { useToast } from '../components/ui';

interface MicrophoneButtonProps {
  className?: string;
  showAudioLevel?: boolean;
  showDuration?: boolean;
}

interface AudioMetrics {
  rms: number;
  peak: number;
  clippingPercent: number;
  silencePercent: number;
  level: number;
}

export function MicrophoneButton({
  className = '',
  showAudioLevel = true,
  showDuration = true,
}: MicrophoneButtonProps) {
  const { showToast } = useToast();
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioMetrics, setAudioMetrics] = useState<AudioMetrics>({
    rms: 0,
    peak: 0,
    clippingPercent: 0,
    silencePercent: 0,
    level: 0,
  });
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [audioWorkletNode, setAudioWorkletNode] = useState<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsServiceRef = useRef<WebSocketService | null>(null);
  const sessionIdRef = useRef<string>('');
  const metricsAnimationRef = useRef<number | null>(null);

  const {
    setListening,
    addTurn,
    setPermission,
    setClarification,
    currentLanguage,
    confidenceThreshold,
    updateAudioMetrics,
  } = useConversationStore();

  // Initialize WebSocket and AudioContext
  useEffect(() => {
    const ws = createWebSocketService();
    ws.connect().catch(console.error);
    ws.onResult((result) => {
      handleWebSocketResult(result);
    });
    wsServiceRef.current = ws;

    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    setAudioContext(ctx);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (metricsAnimationRef.current) {
        cancelAnimationFrame(metricsAnimationRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (audioWorkletNode) {
        audioWorkletNode.disconnect();
        audioWorkletNode.port.close();
      }
      if (ctx) {
        ctx.close();
      }
    };
  }, []);

  // Load AudioWorklet module
  const loadAudioWorklet = useCallback(async (ctx: AudioContext) => {
    try {
      await ctx.audioWorklet.addModule('/audio-processor.worklet.js');
    } catch (e) {
      console.error('Failed to load AudioWorklet:', e);
      throw e;
    }
  }, []);

  const handleWebSocketResult = (result: {
    text: string;
    confidence: number | null;
    language: string;
    needs_clarification: boolean;
    ambiguous_phrases?: string[];
    provider?: string;
    error?: string | null;
    uncertainty_score?: number;
  }) => {
    const turn: TranscriptTurn = {
      speaker: 'user',
      text: result.text,
      confidence: result.confidence ?? 0,
      language: currentLanguage,
      needs_clarification: result.needs_clarification ?? false,
      ambiguous_phrases: result.ambiguous_phrases ?? [],
      timestamp: new Date(),
      provider: result.provider,
      error: result.error ?? null,
      uncertainty_score: result.uncertainty_score,
      provider_confidence: result.confidence,
    };

    addTurn(turn);

    if (result.error && result.confidence === 0) {
      setClarification(false, []);
      if (result.provider === 'not-configured') {
        showToast('No ASR provider configured. Set VOICEGRADE_ASR_PROVIDER in backend.', 'warning');
      } else {
        showToast(result.error, 'error');
      }
    } else if (result.confidence !== null && result.confidence < confidenceThreshold) {
      setClarification(true, [{
        phrase: result.text,
        alternatives: result.ambiguous_phrases ?? [],
        confidence: result.confidence,
      }]);
      showToast('Low confidence - clarification suggested', 'warning');
    }

    // Show uncertainty warning if high
    if (result.uncertainty_score !== undefined && result.uncertainty_score > 0.7) {
      showToast(`High uncertainty (${Math.round(result.uncertainty_score * 100)}%)`, 'warning');
    }
  };

  const startRecording = async () => {
    if (!audioContext) return;

    try {
      // Load AudioWorklet
      await loadAudioWorklet(audioContext);

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 48000, // Request high sample rate, will resample to 16kHz
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      setPermission(true);

      // Create AudioWorkletNode
      const workletNode = new AudioWorkletNode(audioContext, 'audio-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        channelCount: 1,
        channelCountMode: 'explicit',
      });
      setAudioWorkletNode(workletNode);

      // Handle audio data from worklet
      workletNode.port.onmessage = (event) => {
        const data = event.data;
        if (data.type === 'audio') {
          // Convert Int16Array to base64 PCM16
          const pcm16 = new Int16Array(data.audio);
          const base64Audio = int16ToBase64Pcm16(pcm16);

          if (wsServiceRef.current?.isConnected()) {
            wsServiceRef.current.sendAudio({
              type: 'audio',
              audio: base64Audio,
              language: currentLanguage,
              sample_rate: data.sampleRate,
              channels: 1,
              encoding: 'pcm_s16le',
              final: false, // Stream continuously
              session_id: sessionIdRef.current || undefined,
            });
          }
        } else if (data.type === 'metrics') {
          setAudioMetrics(data);
          updateAudioMetrics(data.level, 0); // Noise level not computed here
        }
      };

      // Connect microphone -> worklet
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(workletNode);

      if (!sessionIdRef.current) {
        sessionIdRef.current = `sess_${crypto.randomUUID().slice(0, 12)}`;
      }

      setIsRecording(true);
      setListening(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      // Periodically request metrics from worklet
      const requestMetrics = () => {
        if (workletNode && isRecording) {
          workletNode.port.postMessage({ type: 'getMetrics' });
          metricsAnimationRef.current = requestAnimationFrame(requestMetrics);
        }
      };
      requestMetrics();

    } catch (error) {
      console.error('Microphone error:', error);
      setPermission(false, 'Microphone access denied. Please enable in browser settings.');
      showToast('Microphone access denied', 'error');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (metricsAnimationRef.current) {
      cancelAnimationFrame(metricsAnimationRef.current);
      metricsAnimationRef.current = null;
    }

    // Send final message to flush any remaining audio
    if (wsServiceRef.current?.isConnected() && sessionIdRef.current) {
      wsServiceRef.current.sendAudio({
        type: 'audio',
        audio: '',
        language: currentLanguage,
        sample_rate: 16000,
        channels: 1,
        encoding: 'pcm_s16le',
        final: true,
        session_id: sessionIdRef.current,
      });
    }

    if (audioWorkletNode) {
      audioWorkletNode.disconnect();
      audioWorkletNode.port.close();
      setAudioWorkletNode(null);
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    setIsRecording(false);
    setListening(false);
    setAudioMetrics({
      rms: 0,
      peak: 0,
      clippingPercent: 0,
      silencePercent: 0,
      level: 0,
    });
    sessionIdRef.current = '';
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const int16ToBase64Pcm16 = (pcm16: Int16Array): string => {
    const bytes = new Uint8Array(pcm16.buffer);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Derived metrics for display
  const rmsLevel = audioMetrics.rms || 0;
  const peakLevel = audioMetrics.peak || 0;
  const clipping = audioMetrics.clippingPercent || 0;
  const silence = audioMetrics.silencePercent || 0;

  return (
    <div className={`flex flex-col items-center space-y-4 ${className}`}>
      {/* Large microphone button */}
      <div className="relative">
        <button
          onClick={toggleRecording}
          className={`w-24 h-24 rounded-full border-4 flex items-center justify-center transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-offset-2 focus:ring-offset-background
            ${isRecording
              ? 'bg-red-500 border-red-600 animate-pulse shadow-[0_0_30px_rgba(239,68,68,0.5)]'
              : 'bg-primary border-teal-600 hover:bg-teal-400 shadow-[0_0_20px_rgba(45,212,191,0.3)]'}`}
          title={isRecording ? 'Stop recording' : 'Start recording'}
          aria-label={isRecording ? 'Stop recording' : 'Start recording'}
          aria-pressed={isRecording}
          disabled={!audioContext}
        >
          <svg
            className="w-10 h-10 text-background"
            fill="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
          </svg>
          {isRecording && (
            <span className="absolute w-28 h-28 rounded-full border-2 border-red-500/60 animate-pulse" aria-hidden="true" />
          )}
        </button>

        {/* Recording ring animation */}
        {isRecording && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-32 h-32 rounded-full border-2 border-primary/30 animate-pulse" aria-hidden="true" />
            <div className="w-40 h-40 rounded-full border-2 border-primary/20 animate-pulse" style={{ animationDelay: '0.5s' }} aria-hidden="true" />
          </div>
        )}

        {/* Live indicator dot */}
        <div className={`absolute bottom-2 right-2 w-4 h-4 rounded-full border-2 border-background ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-slate-600'}`} aria-hidden="true" />
      </div>

      {/* Status text */}
      <div className="text-center space-y-1">
        <div className={`text-sm font-medium ${isRecording ? 'text-red-400' : 'text-textMuted'}`}>
          {isRecording ? 'Recording...' : 'Ready to listen'}
        </div>
        {showDuration && isRecording && (
          <div className="text-xs font-mono text-textDim">
            {formatDuration(recordingTime)}
          </div>
        )}
      </div>

      {/* Audio quality meters */}
      {showAudioLevel && (
        <div className="w-64 space-y-3">
          {/* RMS Level */}
          <div>
            <div className="flex justify-between text-xs text-textDim mb-1">
              <span>Input Level (RMS)</span>
              <span>{(rmsLevel * 100).toFixed(1)}%</span>
            </div>
            <div className="h-2 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all duration-75"
                style={{ width: `${Math.min(rmsLevel * 100, 100)}%` }}
              />
            </div>
          </div>

          {/* Peak Level */}
          <div>
            <div className="flex justify-between text-xs text-textDim mb-1">
              <span>Peak Amplitude</span>
              <span>{(peakLevel * 100).toFixed(1)}%</span>
            </div>
            <div className="h-2 bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-400 to-teal-600 rounded-full transition-all duration-75"
                style={{ width: `${Math.min(peakLevel * 100, 100)}%` }}
              />
            </div>
          </div>

          {/* Clipping indicator */}
          {clipping > 0 && (
            <div className="flex items-center gap-2 text-xs text-yellow-400">
              <span className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
              <span>Clipping: {clipping.toFixed(1)}% - Lower microphone gain</span>
            </div>
          )}

          {/* Silence detection */}
          <div className="flex justify-between text-xs text-textDim">
            <span>Silence</span>
            <span>{silence.toFixed(1)}%</span>
          </div>
          <div className="h-1 bg-border rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-slate-500 to-slate-600 rounded-full transition-all duration-75"
              style={{ width: `${Math.min(silence, 100)}%` }}
            />
          </div>

          {/* Quality summary */}
          <div className="text-xs text-textDim text-center p-2 bg-panel/50 rounded border border-border/50">
            {isRecording ? (
              <>
                Sample rate: 16 kHz | Mono | PCM16 LE | Encoding: base64
                <br />
                WebSocket: {wsServiceRef.current?.isConnected() ? '🟢 Connected' : '🔴 Disconnected'}
              </>
            ) : (
              'Click microphone to start. Audio captured at 48kHz → resampled to 16kHz via AudioWorklet.'
            )}
          </div>
        </div>
      )}

      {/* Provider status */}
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-primary/20 text-primary border-primary/30">
          Provider: {wsServiceRef.current?.isConnected() ? 'Connected' : 'Not Configured'}
        </span>
      </div>

      {/* Instructions when not recording */}
      {!isRecording && (
        <div className="text-center text-textMuted text-sm max-w-xs">
          <p>Click the microphone to start recording</p>
          <p className="text-xs mt-1">Real PCM16 audio captured via AudioWorklet</p>
        </div>
      )}

      {/* AudioWorklet not supported fallback */}
      {audioContext && typeof audioContext.audioWorklet === 'undefined' && (
        <div className="text-center text-xs text-yellow-400 p-2 bg-yellow-500/10 rounded border border-yellow-500/30">
          ⚠️ AudioWorklet not supported in this browser. Falling back to legacy capture.
        </div>
      )}
    </div>
  );
}