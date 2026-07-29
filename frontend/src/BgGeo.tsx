import { useEffect, useRef } from "react";

// Full-page animated geometric background (canvas-2D, renders everywhere,
// reduced-motion safe). Finalsay variant: a slow vector field of rotating ticks
// on a grid + a few large drifting polygon outlines, in lime/violet on dark.
const LIME = "198,242,78";
const VIOLET = "155,140,255";

export function BgGeo() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0, H = 0, raf = 0, t = 0;
    const resize = () => { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener("resize", resize);
    const polys = [
      { n: 3, r: 360, x: 0.18, y: 0.78, c: VIOLET, sp: 0.05 },
      { n: 6, r: 300, x: 0.86, y: 0.2, c: LIME, sp: -0.04 },
      { n: 4, r: 240, x: 0.7, y: 0.85, c: LIME, sp: 0.07 },
    ];
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      // grid of rotating ticks
      const gap = 64;
      ctx.lineWidth = 1;
      for (let x = gap; x < W; x += gap) {
        for (let y = gap; y < H; y += gap) {
          const a = t * 0.4 + (x + y) * 0.004;
          const len = 7;
          ctx.strokeStyle = `rgba(${LIME},0.06)`;
          ctx.beginPath();
          ctx.moveTo(x - Math.cos(a) * len, y - Math.sin(a) * len);
          ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
          ctx.stroke();
        }
      }
      // large drifting polygon outlines
      for (const p of polys) {
        const cx = p.x * W, cy = p.y * H, rot = t * p.sp;
        ctx.strokeStyle = `rgba(${p.c},0.09)`; ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i <= p.n; i++) { const ang = rot + (i / p.n) * Math.PI * 2; const px = cx + Math.cos(ang) * p.r, py = cy + Math.sin(ang) * p.r; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
      }
      if (!reduce) { t += 0.01; raf = requestAnimationFrame(draw); }
    };
    draw();
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} className="bg-geo" aria-hidden="true" />;
}
