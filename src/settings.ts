import type { Keymap } from "./actions";
import type { ImportFormat, Sort } from "./types";

export interface Settings {
  volume: number;
  normalise: boolean;
  autoplay: boolean;
  shuffle: boolean;
  loop: boolean;
  similarGate: boolean;
  sort: Sort;
  desc: boolean;
  keymap: Keymap;
  importFormat: ImportFormat;
  importPlaylist: boolean;
  /** Absolute import folder, per profile id. */
  importDest: Record<string, string>;
}

export const DEFAULTS: Settings = {
  volume: 1,
  normalise: true,
  autoplay: false,
  shuffle: false,
  loop: false,
  similarGate: true,
  sort: "relevance",
  desc: false,
  keymap: {},
  importFormat: "original",
  importPlaylist: false,
  importDest: {},
};

const KEY = "soundbox.settings";

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    // Merge over defaults so a setting added in a later version is not missing.
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

let pending: number | undefined;

/** Debounced: dragging the volume slider would otherwise write on every frame. */
export function saveSettings(s: Partial<Settings>) {
  const merged = { ...loadSettings(), ...s };
  clearTimeout(pending);
  pending = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(merged));
    } catch {
      // Storage being unavailable must not break playback.
    }
  }, 150) as unknown as number;
}
