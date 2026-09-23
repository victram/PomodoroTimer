import { useCallback, useEffect, useRef, useState } from 'react';
import SettingsPanel from './components/SettingsPanel.jsx';
import TimerRing from './components/TimerRing.jsx';
import { useTimerEngine } from './hooks/useTimerEngine.js';
import { useWindowDrag } from './hooks/useWindowDrag.js';
import { notify, quitApp, readAudioFile, resizeWindow } from './lib/electronBridge.js';
import {
  playBeep,
  playBreakStartChime,
  playWorkStartChime,
  setNoiseEQ,
  setNoiseVolume,
  startNoise,
  stopNoise,
} from './lib/sound.js';
import { loadSettings, saveSettings } from './lib/storage.js';
import './App.css';

const FINAL_COUNTDOWN_SECONDS = 5;

const TIMER_SIZE = { width: 200, height: 200 };
const SETTINGS_SIZE = { width: 500, height: 700 };

function buildTransitionMessage(transition, settings) {
  const total = settings.blocksBeforeLongBreak;

  if (transition.finishedPhase === 'work') {
    if (transition.nextPhase === 'longBreak') {
      return {
        title: 'Sesión completa',
        body: transition.autoContinue
          ? `Descanso largo de ${settings.longBreakMinutes} min en marcha.`
          : `Descanso largo de ${settings.longBreakMinutes} min. Pulsa play para empezar.`,
      };
    }
    return {
      title: `Bloque ${transition.finishedCompletedBlocks} de ${total} completado`,
      body: transition.autoContinue
        ? `Descanso corto de ${settings.shortBreakMinutes} min en marcha.`
        : `Descanso corto de ${settings.shortBreakMinutes} min. Pulsa play para empezar.`,
    };
  }

  if (transition.finishedPhase === 'shortBreak') {
    return {
      title: 'Descanso terminado',
      body: transition.autoContinue
        ? `Bloque ${transition.completedBlocks + 1} de ${total} en marcha.`
        : `Pulsa play para el bloque ${transition.completedBlocks + 1} de ${total}.`,
    };
  }

  return {
    title: 'Descanso largo terminado',
    body: transition.autoContinue ? 'Nuevo ciclo en marcha.' : 'Pulsa play para iniciar un nuevo ciclo.',
  };
}

function App() {
  const [settings, setSettings] = useState(() => loadSettings());
  const [view, setView] = useState('timer');

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  const handlePhaseComplete = useCallback(
    (transition) => {
      const { title, body } = buildTransitionMessage(transition, settings);
      if (settings.notificationsEnabled) notify(title, body);
      if (settings.soundEnabled) {
        if (transition.nextPhase === 'work') {
          playWorkStartChime(settings.soundVolume);
        } else {
          playBreakStartChime(settings.soundVolume);
        }
      }
    },
    [settings],
  );

  const timer = useTimerEngine(settings, handlePhaseComplete);
  const onDragHandleMouseDown = useWindowDrag();

  // One "pip" per second for the last few seconds of *any* phase — work or
  // break alike — plus the full-screen orange countdown flash in TimerRing.
  const lastBeepSecondRef = useRef(null);
  useEffect(() => {
    if (!timer.isRunning) {
      lastBeepSecondRef.current = null;
      return;
    }
    const seconds = timer.remainingSeconds;
    if (seconds >= 1 && seconds <= FINAL_COUNTDOWN_SECONDS) {
      if (lastBeepSecondRef.current !== seconds) {
        lastBeepSecondRef.current = seconds;
        if (settings.soundEnabled) playBeep(settings.soundVolume);
      }
    } else {
      lastBeepSecondRef.current = null;
    }
  }, [timer.remainingSeconds, timer.isRunning, settings.soundEnabled, settings.soundVolume]);

  // Background study noise plays only while a work block is actually
  // running — it stops on pause, on break, and in settings (which pauses
  // the timer anyway). Volume is applied live, without restarting the loop.
  useEffect(() => {
    const shouldPlay = settings.noiseType !== 'none' && timer.isRunning && timer.phase === 'work';
    if (shouldPlay) {
      startNoise(settings.noiseType, settings.noiseVolume, {
        customPath: settings.customAudioPath,
        fetchBytes: readAudioFile,
      });
    } else {
      stopNoise();
    }
    return () => stopNoise();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.noiseType, settings.customAudioPath, timer.isRunning, timer.phase]);

  useEffect(() => {
    setNoiseVolume(settings.noiseVolume);
  }, [settings.noiseVolume]);

  // Each noise color keeps its own EQ, so this re-applies whenever either
  // the active type or that type's own bands change.
  useEffect(() => {
    const eq = settings.noiseEq[settings.noiseType] ?? { bass: 0, mid: 0, treble: 0 };
    setNoiseEQ(eq);
  }, [settings.noiseType, settings.noiseEq]);

  const toggleTheme = () => {
    setSettings((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  };

  const openSettings = () => {
    if (timer.isRunning) timer.toggle();
    resizeWindow(SETTINGS_SIZE.width, SETTINGS_SIZE.height);
    setView('settings');
  };

  const closeSettings = () => {
    resizeWindow(TIMER_SIZE.width, TIMER_SIZE.height);
    setView('timer');
  };

  return (
    <div className="app-shell" onMouseDown={onDragHandleMouseDown}>
      {view === 'timer' ? (
        <TimerRing
          phase={timer.phase}
          completedBlocks={timer.completedBlocks}
          totalBlocks={settings.blocksBeforeLongBreak}
          progress={timer.progress}
          isRunning={timer.isRunning}
          remainingSeconds={timer.remainingSeconds}
          showTime={settings.showTime}
          theme={settings.theme}
          onToggle={timer.toggle}
          onOpenSettings={openSettings}
          onReset={timer.reset}
          onClose={quitApp}
          onToggleTheme={toggleTheme}
        />
      ) : (
        <SettingsPanel settings={settings} onChange={setSettings} onClose={closeSettings} />
      )}
    </div>
  );
}

export default App;
