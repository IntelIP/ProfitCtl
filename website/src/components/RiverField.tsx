import { Warp } from "@paper-design/shaders-react";
import { useEffect, useRef, useState } from "react";

type Stops = { mist: string; lime: string; sky: string; moss: string; forest: string };

function readStops(): Stops {
  const style = getComputedStyle(document.documentElement);
  const stop = (name: string) => style.getPropertyValue(`--river-${name}`).trim();
  return { mist: stop("mist"), lime: stop("lime"), sky: stop("sky"), moss: stop("moss"), forest: stop("forest") };
}

function hasWebGL() {
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

/** The Light River gradient. Sits over a static image that remains when WebGL is unavailable. */
export default function RiverField({ rotation = 30, scale = 1 }: { rotation?: number; scale?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [stops, setStops] = useState<Stops | null>(null);
  const [moving, setMoving] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!hasWebGL()) return;
    setStops(readStops());
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMoving(!reduce.matches);
    sync();
    reduce.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (host.current) observer.observe(host.current);
    return () => {
      reduce.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={host} className="absolute inset-0" aria-hidden="true">
      {stops && (
        <Warp
          className="absolute inset-0 animate-in fade-in duration-500"
          width="100%"
          height="100%"
          colors={[stops.forest, stops.moss, stops.lime, stops.mist, stops.sky, stops.forest]}
          shape="stripes"
          proportion={0.45}
          softness={1}
          distortion={0.18}
          swirl={0.55}
          swirlIterations={8}
          shapeScale={0.15}
          speed={moving && visible ? 0.25 : 0}
          frame={3000}
          rotation={rotation}
          scale={scale}
          minPixelRatio={1}
          maxPixelCount={1_600_000}
        />
      )}
    </div>
  );
}
