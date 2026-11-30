import { useRef, useEffect, useState } from 'react';

interface WaveformVisualizationProps {
  isListening: boolean;
  audioLevel?: number;
}

export function WaveformVisualization({ isListening, audioLevel = 0 }: WaveformVisualizationProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (audioContext) {
        audioContext.close();
      }
    };
  }, [audioContext]);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    ctx.fillStyle = '#080D19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const barWidth = (canvas.width / bufferLength) * 2.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const barHeight = (dataArray[i] / 255) * canvas.height;
      const hue = (i / bufferLength) * 60 + 160; // Teal to violet range
      ctx.fillStyle = `hsl(${hue}, 80%, 55%)`;
      ctx.fillRect(x, canvas.height - barHeight / 2, barWidth, barHeight / 2);
      x += barWidth + 1;
    }

    animationRef.current = requestAnimationFrame(draw);
  };

  useEffect(() => {
    if (isListening && canvasRef.current && analyser) {
      draw();
    } else if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = 0;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        ctx.fillStyle = '#080D19';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [isListening, analyser]);

  return (
    <div className="relative w-full max-w-md mx-auto">
      <canvas
        ref={canvasRef}
        width={300}
        height={80}
        className="rounded-lg bg-background border border-border"
      />
      {!isListening && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-32 h-8 bg-gradient-to-r from-primary to-secondary rounded-full opacity-30" />
        </div>
      )}
      {/* Static audio level indicator when not listening */}
      {!isListening && audioLevel > 0 && (
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 transform translate-y-1/2">
          <div className="flex items-center gap-2 bg-background/90 backdrop-blur-sm px-3 py-1 rounded-full border border-border">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-xs text-textMuted font-mono">{Math.round(audioLevel * 100)}%</span>
          </div>
        </div>
      )}
    </div>
  );
}