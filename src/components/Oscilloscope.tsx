import { useEffect, useRef } from 'react';
import { synthEngine } from '../audio/synthEngine';

export function Oscilloscope() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const buffer = new Uint8Array(new ArrayBuffer(1024));
    let rafId = 0;

    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.fillStyle = '#111215';
      ctx.fillRect(0, 0, width, height);

      // Subtle center grid line
      ctx.strokeStyle = '#232730';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();

      const hasSignal = synthEngine.getWaveformData(buffer);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.75;
      ctx.beginPath();

      if (!hasSignal) {
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
      } else {
        const sliceWidth = width / buffer.length;
        let x = 0;
        for (let i = 0; i < buffer.length; i++) {
          const v = buffer[i] / 128.0;
          const y = (v * height) / 2;
          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
          x += sliceWidth;
        }
      }
      ctx.stroke();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="overflow-hidden rounded-md border border-[#2A2E37] bg-[#111215]">
      <canvas
        ref={canvasRef}
        data-testid="oscilloscope-canvas"
        width={180}
        height={36}
        aria-label="Live audio waveform oscilloscope"
        className="block h-[36px] w-[140px] sm:w-[180px]"
      />
    </div>
  );
}
