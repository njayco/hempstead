import { useEffect, useRef, useState } from "react";

const SPLASH_SESSION_KEY = "hempstead_splash_shown";
const DURATION_MS = 1800;

export function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(SPLASH_SESSION_KEY);
    } catch {
      return false;
    }
  });
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (!visible) return;

    const animate = (timestamp: number) => {
      if (startRef.current === null) startRef.current = timestamp;
      const elapsed = timestamp - startRef.current;
      const pct = Math.min((elapsed / DURATION_MS) * 100, 100);
      setProgress(pct);

      if (pct < 100) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setFading(true);
        try {
          sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
        } catch {}
        setTimeout(() => setVisible(false), 500);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [visible]);

  if (!visible) return null;

  const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white"
      style={{
        transition: "opacity 0.5s ease",
        opacity: fading ? 0 : 1,
        pointerEvents: fading ? "none" : "all",
      }}
    >
      <img
        src={`${basePath}/logo.png`}
        alt="Hempstead.co"
        className="w-auto max-w-[75vw]"
        style={{
          height: "clamp(5rem, 22vw, 7rem)",
          marginBottom: "clamp(1.5rem, 5vw, 2.5rem)",
        }}
      />
      <div className="w-full max-w-[672px] px-4">
        <div className="flex justify-between text-xs text-slate-400 mb-2">
          <span>Loading…</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${progress}%`, transition: "width 50ms linear" }}
          />
        </div>
      </div>
    </div>
  );
}
