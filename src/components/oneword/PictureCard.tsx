import { useRef, useState } from "react";
import type { Picture } from "@/lib/oneword/api";
import type { Me } from "@/lib/oneword/session";
import { Words } from "./Words";

const SWIPE_AT = 90;

/** One picture, Bumble-style: drag left for next, right for back. */
export function PictureCard({
  pic,
  me,
  banned,
  onNext,
  onBack,
}: {
  pic: Picture;
  me: Me;
  banned: boolean;
  onNext: () => void;
  onBack?: (() => void) | undefined;
}) {
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<"left" | "right" | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const [loaded, setLoaded] = useState(false);
  const tilt = useRef((pic.id.charCodeAt(0) % 5) - 2).current;

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!start.current || start.current.id !== e.pointerId) return;
    const x = e.clientX - start.current.x;
    const y = e.clientY - start.current.y;
    if (Math.abs(x) > 8 && Math.abs(x) > Math.abs(y)) {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setDx(x);
    }
  }
  function onPointerUp() {
    if (!start.current) return;
    start.current = null;
    if (dx < -SWIPE_AT) fly("left");
    else if (dx > SWIPE_AT && onBack) fly("right");
    else setDx(0);
  }
  function fly(dir: "left" | "right") {
    setLeaving(dir);
    setDx(dir === "left" ? -600 : 600);
    setTimeout(() => (dir === "left" ? onNext() : onBack?.()), 220);
  }

  const mine = pic.user_id === me.id;

  return (
    <article
      className="chunky animate-pop touch-pan-y rounded-3xl bg-card p-3 select-none"
      style={{
        ["--tilt" as string]: `${tilt}deg`,
        transform: `translateX(${dx}px) rotate(${tilt + dx / 25}deg)`,
        transition: start.current && !leaving ? "none" : "transform 350ms var(--ease-spring)",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="relative overflow-hidden rounded-2xl border-3 border-foreground bg-muted">
        <div className="aspect-[4/5] w-full">
          {!loaded && <div className="absolute inset-0 animate-pulse bg-muted" />}
          <img
            src={pic.url}
            alt={pic.caption ?? `Picture by ${pic.username}`}
            draggable={false}
            onLoad={() => setLoaded(true)}
            className={`h-full w-full object-contain transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          />
        </div>
        {mine && (
          <span className="chunky absolute top-3 left-3 -rotate-6 rounded-full bg-secondary px-3 py-1 text-sm font-bold">
            Your picture
          </span>
        )}
        {dx < -40 && <span className="chunky absolute top-6 right-4 rotate-12 rounded-xl bg-grape px-3 py-1 font-bold text-grape-foreground">NEXT</span>}
        {dx > 40 && onBack && <span className="chunky absolute top-6 left-4 -rotate-12 rounded-xl bg-accent px-3 py-1 font-bold">BACK</span>}
      </div>
      <div className="mt-3 px-1">
        {pic.caption && <p className="text-lg leading-snug font-semibold break-words">“{pic.caption}”</p>}
        <p className="text-sm text-muted-foreground">by @{pic.username}</p>
      </div>
      <Words imageId={pic.id} me={me} banned={banned} onNext={onNext} />
    </article>
  );
}
