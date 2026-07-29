import { useEffect, useRef } from "react";
import Zdog from "zdog";

// A bespoke pseudo-3D hero object: two crossed orbit rings around a tumbling
// twin-prism (the binary SIDE_A / SIDE_B of the market). Drawn with zdog on a
// 2D canvas so it renders everywhere (incl. headless) and stays light. The
// canvas is meant to BLEED out of the hero, never boxed.
const LIME = "#c6f24e";
const VIOLET = "#9b8cff";
const WHITE = "#eef1f6";
const DIM = "#3b4250";

export function Hero3D() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const illo = new Zdog.Illustration({ element: el, zoom: 1, resize: true });

    // orbit ring A
    const ringA = new Zdog.Ellipse({ addTo: illo, diameter: 260, stroke: 5, color: DIM });
    new Zdog.Ellipse({ addTo: illo, diameter: 200, stroke: 4, color: VIOLET, rotate: { x: Zdog.TAU / 4 } });

    // central twin prism (two cones tip-to-tip)
    const core = new Zdog.Anchor({ addTo: illo });
    new Zdog.Cone({ addTo: core, diameter: 70, length: 80, stroke: false, color: LIME, fill: true, translate: { y: -2 } });
    new Zdog.Cone({ addTo: core, diameter: 70, length: 80, stroke: false, color: "#8fb838", fill: true, rotate: { z: Zdog.TAU / 2 }, translate: { y: 2 } });
    // sparks orbiting the core
    for (let i = 0; i < 6; i++) {
      new Zdog.Shape({ addTo: ringA, path: [{}], stroke: 9, color: i % 2 ? WHITE : LIME, translate: { x: 130 }, rotate: { z: (Zdog.TAU / 6) * i } });
    }

    illo.rotate.x = -0.5;
    let raf = 0;
    const tick = () => {
      illo.rotate.y += 0.012;
      core.rotate.x += 0.02;
      core.rotate.z += 0.014;
      illo.updateRenderGraph();
      if (!reduce) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="hero3d" aria-hidden="true" />;
}
