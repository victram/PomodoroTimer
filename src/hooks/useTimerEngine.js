import { useEffect, useReducer, useRef } from 'react';

export const PHASES = {
  WORK: 'work',
  SHORT_BREAK: 'shortBreak',
  LONG_BREAK: 'longBreak',
};

function phaseDurationMs(settings, phase) {
  const minutes =
    phase === PHASES.WORK
      ? settings.workMinutes
      : phase === PHASES.SHORT_BREAK
        ? settings.shortBreakMinutes
        : settings.longBreakMinutes;
  return Math.max(1, minutes) * 60 * 1000;
}

function nextPhaseAfter(phase, completedBlocks, settings) {
  if (phase === PHASES.WORK) {
    const completed = completedBlocks + 1;
    if (completed >= settings.blocksBeforeLongBreak) {
      return { phase: PHASES.LONG_BREAK, completedBlocks: completed };
    }
    return { phase: PHASES.SHORT_BREAK, completedBlocks: completed };
  }
  if (phase === PHASES.SHORT_BREAK) {
    return { phase: PHASES.WORK, completedBlocks };
  }
  // A long break closes out the cycle — segments light back up from empty.
  return { phase: PHASES.WORK, completedBlocks: 0 };
}

function createInitialState(settings) {
  const totalMs = phaseDurationMs(settings, PHASES.WORK);
  return {
    phase: PHASES.WORK,
    completedBlocks: 0,
    isRunning: false,
    remainingMs: totalMs,
    totalMs,
    endAt: null,
    lastTransition: null,
  };
}

function reducer(state, action) {
  switch (action.type) {
    case 'TOGGLE': {
      if (state.remainingMs <= 0) return state;
      if (state.isRunning) {
        const remainingMs = Math.max(0, state.endAt - action.now);
        return { ...state, isRunning: false, endAt: null, remainingMs };
      }
      return { ...state, isRunning: true, endAt: action.now + state.remainingMs };
    }
    case 'TICK': {
      if (!state.isRunning || state.endAt == null) return state;
      const remainingMs = state.endAt - action.now;
      if (remainingMs > 0) {
        return { ...state, remainingMs };
      }

      const finishedPhase = state.phase;
      const finishedCompletedBlocks = state.completedBlocks;
      const { phase: nextPhase, completedBlocks } = nextPhaseAfter(
        state.phase,
        state.completedBlocks,
        action.settings,
      );
      const totalMs = phaseDurationMs(action.settings, nextPhase);
      const autoContinue = action.settings.autoContinue;

      return {
        phase: nextPhase,
        completedBlocks,
        isRunning: autoContinue,
        remainingMs: totalMs,
        totalMs,
        endAt: autoContinue ? action.now + totalMs : null,
        lastTransition: {
          id: `${action.now}-${Math.random()}`,
          finishedPhase,
          finishedCompletedBlocks,
          nextPhase,
          completedBlocks,
          autoContinue,
        },
      };
    }
    case 'SYNC_DURATION': {
      if (state.isRunning) return state;
      const totalMs = phaseDurationMs(action.settings, state.phase);
      return { ...state, totalMs, remainingMs: totalMs };
    }
    case 'RESET': {
      return createInitialState(action.settings);
    }
    default:
      return state;
  }
}

export function useTimerEngine(settings, onPhaseComplete) {
  const [state, dispatch] = useReducer(reducer, settings, createInitialState);
  const settingsRef = useRef(settings);
  const startedOnceRef = useRef(false);
  const handledTransitionRef = useRef(null);
  const onPhaseCompleteRef = useRef(onPhaseComplete);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    onPhaseCompleteRef.current = onPhaseComplete;
  }, [onPhaseComplete]);

  useEffect(() => {
    if (state.isRunning) startedOnceRef.current = true;
  }, [state.isRunning]);

  // Only resync the displayed countdown while the current phase has never
  // been touched — once it's been started (and maybe paused), settings
  // edits apply to the *next* phase instead of yanking the current one.
  useEffect(() => {
    if (!startedOnceRef.current && !state.isRunning) {
      dispatch({ type: 'SYNC_DURATION', settings });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.workMinutes, settings.shortBreakMinutes, settings.longBreakMinutes]);

  useEffect(() => {
    if (!state.isRunning) return undefined;
    const interval = setInterval(() => {
      dispatch({ type: 'TICK', now: Date.now(), settings: settingsRef.current });
    }, 200);
    return () => clearInterval(interval);
  }, [state.isRunning]);

  useEffect(() => {
    const transition = state.lastTransition;
    if (transition && handledTransitionRef.current !== transition.id) {
      handledTransitionRef.current = transition.id;
      onPhaseCompleteRef.current?.(transition);
    }
  }, [state.lastTransition]);

  const toggle = () => dispatch({ type: 'TOGGLE', now: Date.now() });

  const reset = () => {
    startedOnceRef.current = false;
    handledTransitionRef.current = null;
    dispatch({ type: 'RESET', settings: settingsRef.current });
  };

  const progress = state.totalMs > 0 ? 1 - state.remainingMs / state.totalMs : 0;

  return {
    phase: state.phase,
    completedBlocks: state.completedBlocks,
    isRunning: state.isRunning,
    remainingSeconds: Math.max(0, Math.ceil(state.remainingMs / 1000)),
    progress: Math.min(1, Math.max(0, progress)),
    toggle,
    reset,
  };
}
