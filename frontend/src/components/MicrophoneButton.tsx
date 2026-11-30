import { useState, useRef, useEffect } from 'react';
import { useConversationStore } from '../stores/conversationStore';
import { createWebSocketService, WebSocketService } from '../services/websocketService';
import { TranscriptTurn } from '../types';

// Audio message interface for WebSocket
interface AudioMessage {
  audio: string;
  language: string;
  sample_rate: number;
  channels: number;
  final: boolean;
  session_id?: string;
}

export function MicrophoneButton() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsServiceRef = useRef<WebSocketService | null>(null);
  const sessionIdRef = useRef<string>('');
  const audioChunksRef = useRef<Blob[]>([]);
  const audioQueueRef = useRef<Array<{ leftChannel: Float32Array, rightChannel: Float32Array | null }>>([]);
  const [audioLevel, setAudioLevel] = useState(0.1);

  const {
    setListening,
    addTurn,
    setPermission,
    setClarification,
    currentLanguage,
    confidenceThreshold,
    updateAudioMetrics,
  } = useConversationStore();

  useEffect(() => {
    // Initialize WebSocket service
    const ws = createWebSocketService();
    ws.connect().catch(console.error);
    ws.onResult((result) => {
      handleWebSocketResult(result);
    });
    wsServiceRef.current = ws;
    setAudioContext(new (window.AudioContext || (window as any).webkitAudioContext)());

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (audioContext) {
        audioContext.close();
      }
    };
  }, []);

  const handleWebSocketResult = (result: { 
    text: string; 
    confidence: number | null; 
    language: string; 
    needs_clarification: boolean; 
    ambiguous_phrases?: string[];
    provider?: string;
    error?: string | null;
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
    };

    addTurn(turn);

    if (result.error && result.confidence === 0) {
      setClarification(false, []);
    } else if (result.confidence !== null && result.confidence < confidenceThreshold) {
      setClarification(true, [{
        phrase: result.text,
        alternatives: result.ambiguous_phrases ?? [],
        confidence: result.confidence,
      }]);
    }
  };

  // Convert Float32 samples to base64 PCM16
  const float32ToBase64Pcm16 = (samples: Float32Array): string => {
    const pcm16 = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      pcm16[i] = Math.max(-1, Math.min(1, samples[i])) * 32767;
    }
    const bytes = new Uint8Array(pcm16.buffer);
    const binary = String.fromCharCode(...bytes);
    return btoa(binary);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setPermission(true);

      // Create MediaRecorder with raw audio mode if available
      const options = navigator.userAgent.includes('Chrome') 
        ? { mimeType: 'audio/webm;codecs=opus' }
        : undefined;

      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        await processAndSendAudio();
      };

      recorder.start(100); // Collect audio in 100ms chunks
      setIsRecording(true);
      setListening(true);
      setRecordingTime(0);

      // Generate session ID if not exists
      if (!sessionIdRef.current) {
        sessionIdRef.current = `sess_${crypto.randomUUID().slice(0, 12)}`;
      }

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      // Start audio level monitoring
      startAudioMonitoring();

    } catch (error) {
      console.error('Microphone error:', error);
      setPermission(false, 'Microphone access denied. Please enable in browser settings.');
    }
  };

  const processAndSendAudio = async () => {
    try {
      // Combine all audio chunks
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      const arrayBuffer = await audioBlob.arrayBuffer();
      
      // Decode WebM/Opus to PCM using AudioContext
      const audioCtx = audioContext || new (window.AudioContext || (window as any).webkitAudioContext)();
      const audio = new Audio();
      audio.src = URL.createObjectURL(audioBlob);
      
      await new Promise<void>((resolve) => {
        audio.onloadedmetadata = () => resolve();
        audio.load();
      });
      
      // Create a MediaElementSource from the audio
      const source = audioCtx.createMediaElementSource(audio);
      const destination = audioCtx.createMediaStreamDestination();
      
      source.connect(destination);
      
      // Get the raw audio data from the destination stream
      const track = destination.stream.getAudioTracks()[0];
      if (!track) {
        handleAudioError();
        return;
      }
      
      // Use ScriptProcessorNode to capture audio
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);
      const leftChannel = new Float32Array(4096);
      
      processor.onaudioprocess = (e) => {
        leftChannel.set(e.inputBuffer.getChannelData(0));
        audioQueueRef.current.push({ leftChannel, rightChannel: null });
      };
      
      source.disconnect();
      source.connect(processor);
      processor.connect(audioCtx.destination);
      
      // Play the audio to trigger processing
      audio.play();
      
      // Wait a bit for audio to play through
      await new Promise(r => setTimeout(r, Math.min(arrayBuffer.byteLength / 48000 * 1000, 5000) + 100));
      
      processor.disconnect();
      
      // Process the queued audio
      while (audioQueueRef.current.length > 0) {
        const chunk = audioQueueRef.current.shift();
        if (chunk && chunk.leftChannel) {
          const avgLevel = chunk.leftChannel.reduce((a, v) => a + Math.abs(v), 0) / chunk.leftChannel.length;
          const noiseLevel = chunk.leftChannel.slice(0, 10).reduce((a, v) => a + Math.abs(v), 0) / 10;
          
          if (wsServiceRef.current?.isConnected()) {
            wsServiceRef.current.sendAudio({
              audio: float32ToBase64Pcm16(chunk.leftChannel),
              language: currentLanguage,
              sample_rate: 16000,
              channels: 1,
              final: true,
              session_id: sessionIdRef.current || undefined,
            });
          } else {
            handleNoASRProvider();
          }
        }
      }
      
      URL.revokeObjectURL(audio.src as any);
    } catch (err) {
      console.error('Audio processing error:', err);
      handleAudioError();
    }
  };

  const handleAudioError = () => {
    // No real ASR provider configured - show honest state
    const turn: TranscriptTurn = {
      speaker: 'user',
      text: '',
      confidence: 0,
      language: currentLanguage,
      needs_clarification: false,
      timestamp: new Date(),
      provider: 'not-configured',
      error: 'Speech recognition provider not configured. Start the backend with VOICEGRADE_ASR_PROVIDER=vosk or ai4bharat, or use the browser Web Speech API.',
    };
    addTurn(turn);
  };

  const handleNoASRProvider = () => {
    const turn: TranscriptTurn = {
      speaker: 'user',
      text: '',
      confidence: 0,
      language: currentLanguage,
      needs_clarification: false,
      timestamp: new Date(),
      provider: 'not-configured',
      error: 'Speech recognition provider not configured. The backend is running but no ASR provider is set up.',
    };
    addTurn(turn);
  };

  const startAudioMonitoring = () => {
    if (!streamRef.current || !audioContext) return;

    try {
      const source = audioContext.createMediaStreamSource(streamRef.current);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      setAnalyser(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateLevel = () => {
        if (!isRecording || !analyser) {
          analyser.disconnect();
          return;
        }

        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length / 255;

        // Calculate noise floor (lower frequencies)
        let noiseSum = 0;
        const noiseSamples = Math.min(10, dataArray.length);
        for (let i = 0; i < noiseSamples; i++) {
          noiseSum += dataArray[i];
        }
        const noiseLevel = noiseSum / noiseSamples / 255;

        updateAudioMetrics(avg, noiseLevel);

        requestAnimationFrame(updateLevel);
      };

      updateLevel();
    } catch (e) {
      console.warn('Audio monitoring not available:', e);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    setIsRecording(false);
    setListening(false);
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      <button
        onClick={toggleRecording}
        className={`w-20 h-20 rounded-full border-4 transition-all duration-300 flex items-center justify-center
          ${isRecording ? 'bg-red-500 border-red-600 animate-pulse' : 'bg-teal-500 border-teal-600 hover:bg-teal-600'}`}
        title={isRecording ? 'Stop recording' : 'Start recording'}
        aria-label={isRecording ? 'Stop recording' : 'Start recording'}
      >
        <div className="w-8 h-8 bg-white rounded-full"></div>
        {isRecording && (
          <span className="absolute w-24 h-24 rounded-full border-2 border-red-500/60 animate-pulse"></span>
        )}
      </button>

      <div className="text-center space-y-2">
        <div className="text-sm text-slate-400">
          {isRecording ? 'Listening...' : 'Ready to listen'}
        </div>
        {isRecording && (
          <div className="text-xs text-slate-500">
            Recording: {recordingTime}s
          </div>
        )}
      </div>

      {/* Audio level indicator */}
      {!isRecording && (
        <div className="w-32">
          <div className="h-1 bg-slate-700 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-teal-500 to-violet-500 rounded-full transition-all duration-100"
              style={{ width: `${(audioLevel || 0.1) * 100}%` }}
            ></div>
          </div>
        </div>
      )}
    </div>
  );
}