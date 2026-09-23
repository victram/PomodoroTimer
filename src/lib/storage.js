const STORAGE_KEY = 'pomodoro-settings-v1';

// Study-oriented starting points per noise color, based on how each one's
// spectrum is usually shaped for focus/background listening (not a single
// universal number — the qualitative direction from audio-engineering and
// focus-noise guidance, translated to our 3-band shelf/peak EQ):
//  - White: flat/bright by nature — treble cut tames the hiss that causes
//    fatigue over a long study session.
//  - Pink: already balanced (−3dB/octave) — left close to neutral, just a
//    touch of warmth and a softer top end.
//  - Brown: deep rumble — low end pushed up for that characteristic depth,
//    low-mid tamed so it doesn't turn muddy, highs cut hard (it has almost
//    none to begin with).
//  - Lofi: warmth from a low-mid lift, a little mid presence, highs rolled
//    off for the mellow/vintage character.
//  - Custom: left flat — it's the user's own file, no genre assumption.
export const DEFAULT_NOISE_EQ = {
  white: { bass: 0, mid: -2, treble: -6 },
  pink: { bass: 1, mid: 0, treble: -3 },
  brown: { bass: 4, mid: -3, treble: -8 },
  lofi: { bass: 2, mid: 2, treble: -5 },
  custom: { bass: 0, mid: 0, treble: 0 },
};

export const DEFAULT_SETTINGS = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  blocksBeforeLongBreak: 4,
  autoContinue: true,
  showTime: true,
  soundEnabled: true,
  soundVolume: 0.6,
  notificationsEnabled: true,
  noiseType: 'none',
  noiseVolume: 0.3,
  customAudioPath: null,
  customAudioName: '',
  noiseEq: DEFAULT_NOISE_EQ,
  theme: 'dark',
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const stored = raw ? JSON.parse(raw) : {};
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      // Merge per-type, not just top-level, so a stored settings blob from
      // before a new noise type existed still gets a sane default for it.
      noiseEq: { ...DEFAULT_NOISE_EQ, ...(stored.noiseEq || {}) },
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // storage unavailable (e.g. private mode) — settings just won't persist
  }
}
