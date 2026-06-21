import { useEffect, useRef } from "react";

export function BackgroundGrid() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    let frame: number;
    let time = 0;

    const resize = () => {
      c.width = window.innerWidth;
      c.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const dotSpacing = 40;
    const dotRadius = 1;

    const draw = () => {
      time += 0.003;
      ctx.clearRect(0, 0, c.width, c.height);

      const cols = Math.ceil(c.width / dotSpacing);
      const rows = Math.ceil(c.height / dotSpacing);

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const cx = x * dotSpacing;
          const cy = y * dotSpacing;

          // Subtle wave effect
          const wave =
            Math.sin(cx * 0.005 + time * 2) * Math.cos(cy * 0.005 + time) * 0.3;
          const alpha = 0.08 + wave;

          ctx.beginPath();
          ctx.arc(cx, cy, dotRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(34, 211, 238, ${alpha})`;
          ctx.fill();
        }
      }

      // Occasional bright dot "scan"
      if (Math.sin(time * 0.7) > 0.95) {
        const scanY = (time * 80) % c.height;
        ctx.fillStyle = "rgba(34, 211, 238, 0.10)";
        ctx.fillRect(0, scanY, c.width, 1);
      }

      frame = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 0, opacity: 0.6 }}
    />
  );
}
