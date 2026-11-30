import { useRef, useEffect, useState } from 'react';

interface WaveformVisualizationProps {
  isListening: boolean;
}

export function WaveformVisualization({ isListening }: WaveformVisualizationProps) {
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

    ctx.fillStyle = '#080d19';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const barWidth = (canvas.width / bufferLength) * 2.5;
    let barHeight: number;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const barHeight = dataArray[i] / 255 * canvas.height;
      const hue = (i / bufferLength) * 180 + 180;
      ctx.fillStyle = `hsl(${hue}, 80%, 60%)`;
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
        ctx.fillStyle = '#080d19';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [isListening, analyser]);

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={300}
        height={80}
        className="rounded-lg bg-slate-900"
      />
      {!isListening && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-32 h-8 bg-gradient-to-r from-teal-500 to-violet-500 rounded-full opacity-30"></div>
        </div>
      )}
    </div>
  );
}