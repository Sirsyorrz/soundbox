import { useState } from "react";
import { useStore } from "../state/store";
import { bindingsFor, prettyCombo } from "../actions";

const ICONS = {
  play: "M7 4.5v15l12.5-7.5z",
  pause: "M6.5 5h4v14h-4zM13.5 5h4v14h-4z",
  previous: "M5.5 5h2.5v14H5.5zM19 5v14L9 12z",
  next: "M16 5h2.5v14H16zM5 5v14l10-7z",
};

const LINE_ICONS = {
  shuffle: "M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c1.8 0 3-1.300 4-3M13.500 10c1-1.700 2.200-3 4-3H21M18.500 4.500L21 7l-2.500 2.500M18.500 14.500L21 17l-2.500 2.500",
  loop: "M4 11V9.500A2.500 2.500 0 0 1 6.500 7H20M17 4l3 3-3 3M20 13v1.500a2.500 2.500 0 0 1-2.500 2.500H4M7 20l-3-3 3-3",
};

function Icon({ name }: { name: keyof typeof ICONS | keyof typeof LINE_ICONS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {name in ICONS ? (
        <path d={ICONS[name as keyof typeof ICONS]} fill="currentColor" />
      ) : (
        <path
          d={LINE_ICONS[name as keyof typeof LINE_ICONS]}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/** Sounds under a minute get decimals, as in the list: most are shorter than a second. */
function clock(seconds: number, total: number) {
  if (total < 60) return seconds.toFixed(2);
  const s = Math.floor(seconds);
  const mm = Math.floor(s / 60) % 60;
  const ss = String(s % 60).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return h ? `${h}:${String(mm).padStart(2, "0")}:${ss}` : `${mm}:${ss}`;
}

function Seek() {
  const current = useStore((s) => s.current);
  const pos = useStore((s) => s.pos);
  const playFrom = useStore((s) => s.playFrom);
  // Only the release seeks. Restarting playback on every move would stutter.
  const [drag, setDrag] = useState<number | null>(null);

  const frames = current?.frames ?? 0;
  const at = drag ?? (frames ? Math.min(1, pos / frames) : 0);
  const seconds = current ? frames / current.sample_rate : 0;

  const fraction = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };

  return (
    <div className="seek">
      <span className="time">{clock(at * seconds, seconds)}</span>
      <div
        className={"seekbar" + (current ? "" : " off")}
        onPointerDown={(e) => {
          if (!current || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag(fraction(e));
        }}
        onPointerMove={(e) => drag != null && setDrag(fraction(e))}
        onPointerUp={(e) => {
          if (drag == null) return;
          setDrag(null);
          playFrom(fraction(e) * frames);
        }}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="seek-track">
          <div className="seek-fill" style={{ width: `${at * 100}%` }} />
        </div>
        {current && <div className="seek-knob" style={{ left: `${at * 100}%` }} />}
      </div>
      <span className="time">{clock(seconds, seconds)}</span>
    </div>
  );
}

export function Player() {
  const current = useStore((s) => s.current);
  const filename = useStore((s) => s.currentItem()?.filename);
  const playing = useStore((s) => s.playing);
  const empty = useStore((s) => s.hits.length === 0);
  const autoplay = useStore((s) => s.autoplay);
  const shuffle = useStore((s) => s.shuffle);
  const loop = useStore((s) => s.loop);
  const normalise = useStore((s) => s.normalise);
  const volume = useStore((s) => s.volume);
  const keymap = useStore((s) => s.keymap);
  const s = useStore.getState();

  const title = filename ?? current?.path.split(/[/\\]/).pop();
  const hint = (text: string, action: string) => {
    const keys = bindingsFor(keymap, action).map(prettyCombo).join(", ");
    return keys ? `${text}  ( ${keys} )` : text;
  };

  return (
    <div className="player">
      <div className="now" title={current?.path}>
        {title ?? <span className="dim">nothing playing</span>}
      </div>

      {/* Focus stays off the buttons, so Space keeps meaning play / pause. */}
      <div className="transport" onMouseDown={(e) => e.preventDefault()}>
        <button
          className={shuffle ? "on" : ""}
          aria-pressed={shuffle}
          aria-label="Shuffle"
          title={hint("Shuffle", "transport.shuffle")}
          onClick={() => s.setShuffle(!shuffle)}
        >
          <Icon name="shuffle" />
        </button>
        <button
          aria-label="Previous"
          title={hint("Previous", "transport.previous")}
          disabled={!current}
          onClick={() => void s.previous()}
        >
          <Icon name="previous" />
        </button>
        <button
          className="main"
          aria-label={playing ? "Pause" : "Play"}
          title={hint(playing ? "Pause" : "Play", "transport.playPause")}
          disabled={!current && !playing && empty}
          onClick={s.toggle}
        >
          <Icon name={playing ? "pause" : "play"} />
        </button>
        <button
          aria-label="Next"
          title={hint("Next", "transport.next")}
          disabled={empty}
          onClick={() => void s.next()}
        >
          <Icon name="next" />
        </button>
        <button
          className={loop ? "on" : ""}
          aria-pressed={loop}
          aria-label="Loop"
          title={hint("Loop this sound", "transport.loop")}
          onClick={() => s.setLoop(!loop)}
        >
          <Icon name="loop" />
        </button>
      </div>

      <Seek />

      <div className="player-opts">
        <button
          className={"autoplay" + (autoplay ? " on" : "")}
          aria-pressed={autoplay}
          title={hint("Play the next sound when this one ends", "transport.autoplay")}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => s.setAutoplay(!autoplay)}
        >
          Autoplay
        </button>
        <label title="Match preview level to -18 LUFS">
          <input
            type="checkbox"
            checked={normalise}
            onChange={(e) => void s.setNormalise(e.target.checked)}
          />
          normalise
        </label>
        <label className="vol" title={`Volume ${Math.round(volume * 100)}%`}>
          vol
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.01}
            value={volume}
            onChange={(e) => s.setVolume(Number(e.target.value))}
          />
        </label>
      </div>
    </div>
  );
}
