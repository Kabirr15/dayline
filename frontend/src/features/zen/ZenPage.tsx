import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Pause, Play, Waves, X } from "lucide-react";
import "./zen.css";

function PondVideo({ moving }: { moving: boolean }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current!;
    const sync = () => {
      if (moving && !document.hidden) void element.play().catch(() => {});
      else element.pause();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [moving]);

  return (
    <video
      ref={video}
      muted
      playsInline
      loop
      preload="none"
      poster="/zen/pond.webp"
      src="/zen/pond.webm"
      aria-hidden="true"
    />
  );
}

export function ZenPage() {
  const enter = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const pausedTime = useRef(0);
  const [minutes, setMinutes] = useState("25");
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [active, setActive] = useState(false);
  const [moving, setMoving] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setDeadline(null);
    };
    const interval = window.setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMoving(!preference.matches);
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, []);

  function start() {
    const seconds = Number(minutes) * 60;
    setRemaining(seconds);
    setDeadline(Date.now() + seconds * 1000);
    setActive(true);
    dialog.current?.showModal();
    void scene.current?.requestFullscreen?.().catch(() => {});
  }

  function toggleTimer() {
    if (deadline === null) {
      setDeadline(Date.now() + pausedTime.current);
    } else {
      pausedTime.current = Math.max(0, deadline - Date.now());
      setRemaining(Math.ceil(pausedTime.current / 1000));
      setDeadline(null);
    }
  }

  async function leave() {
    if (document.fullscreenElement === scene.current) {
      await document.exitFullscreen().catch(() => {});
    }
    dialog.current?.close();
    enter.current?.focus();
    setDeadline(null);
    setActive(false);
  }

  const time = [Math.floor(remaining / 60), remaining % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  const pondControl = (
    <button
      type="button"
      onClick={() => setMoving(!moving)}
      aria-pressed={moving}
      title={moving ? "Pause pond animation" : "Play pond animation"}
      aria-label={moving ? "Pause pond animation" : "Play pond animation"}
    >
      <Waves />
    </button>
  );

  return (
    <>
      <section className="zen-entry" aria-labelledby="zen-title">
        {!active && <PondVideo moving={moving} />}
        <div className="zen-controls">{pondControl}</div>
        <div className="zen-intro">
          <h1 id="zen-title">Zen</h1>
          <p>Start a timer and lock in on one task by the pond.</p>
          <form onSubmit={(event) => { event.preventDefault(); start(); }}>
            <label htmlFor="zen-minutes">Focus duration in minutes</label>
            <div className="zen-start">
              <input
                id="zen-minutes" type="number" min="1" max="1440" step="1" required
                value={minutes} onChange={(event) => setMinutes(event.target.value)}
              />
              <button ref={enter} className="primary">
                Enter Zen <ArrowUpRight size={17} />
              </button>
            </div>
          </form>
        </div>
      </section>
      <dialog
        className="zen-dialog"
        ref={dialog}
        aria-label="Zen focus session"
        onCancel={(event) => { event.preventDefault(); void leave(); }}
      >
        <div ref={scene} className="zen-scene">
          {active && <PondVideo moving={moving} />}
          <div className="zen-controls">
            {pondControl}
            {remaining > 0 && (
              <button onClick={toggleTimer} title={deadline === null ? "Resume timer" : "Pause timer"} aria-label={deadline === null ? "Resume timer" : "Pause timer"}>
                {deadline === null ? <Play /> : <Pause />}
              </button>
            )}
            <button onClick={leave} aria-label="Leave Zen"><X /></button>
          </div>
          <div className="zen-clock" role="timer" aria-label={time}>{time}</div>
          {active && remaining === 0 && (
            <p role="status" className="zen-finished">Session complete</p>
          )}
        </div>
      </dialog>
    </>
  );
}
