import { PHASES } from '../hooks/useTimerEngine.js';
import { GearIcon, HomeIcon, MoonIcon, PauseIcon, PlayIcon, ResetIcon, SunIcon } from './icons.jsx';

const CENTER = 100;
const OUTER_R = 82;
const INNER_R = 64;
const RING_STROKE = 8;
const INNER_CIRCUMFERENCE = 2 * Math.PI * INNER_R;
// The gap between segments should read as wide as the ring is thick: convert
// that linear stroke width into the angular gap that gives it the same arc
// length at the outer radius, instead of picking a degree value by eye.
const GAP_DEG = (RING_STROKE / OUTER_R) * (180 / Math.PI);
const FINAL_COUNTDOWN_SECONDS = 5;

function polarToCartesian(cx, cy, r, angleDeg) {
  const angleRad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function TimerRing({
  phase,
  completedBlocks,
  totalBlocks,
  progress,
  isRunning,
  remainingSeconds,
  showTime,
  theme,
  onToggle,
  onOpenSettings,
  onReset,
  onClose,
  onToggleTheme,
}) {
  const blocks = Math.max(1, totalBlocks);
  const clampedCompleted = Math.min(completedBlocks, blocks);
  const segmentSpan = 360 / blocks;
  const gap = blocks > 1 ? GAP_DEG : 0;
  const showCountdownFlash = isRunning && remainingSeconds >= 1 && remainingSeconds <= FINAL_COUNTDOWN_SECONDS;

  return (
    <div className="timer-shell">
      <button
        type="button"
        className="settings-button"
        onClick={onOpenSettings}
        aria-label="Ajustes"
      >
        <GearIcon />
      </button>

      <button
        type="button"
        className="reset-button"
        onClick={onReset}
        aria-label="Reiniciar"
      >
        <ResetIcon />
      </button>

      <button
        type="button"
        className="close-app-button"
        onClick={onClose}
        aria-label="Cerrar aplicación"
      >
        <HomeIcon />
      </button>

      <button
        type="button"
        className="theme-button"
        onClick={onToggleTheme}
        aria-label={theme === 'light' ? 'Modo noche' : 'Modo día'}
      >
        {theme === 'light' ? <MoonIcon /> : <SunIcon />}
      </button>

      <svg
        className="timer-svg"
        width="200"
        height="200"
        viewBox="0 0 200 200"
        aria-hidden="true"
      >
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER_R}
          className="ring-track"
          strokeWidth={RING_STROKE}
          fill="none"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={INNER_R}
          className={`ring-progress phase-${phase}`}
          strokeWidth={RING_STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={INNER_CIRCUMFERENCE}
          strokeDashoffset={INNER_CIRCUMFERENCE * (1 - progress)}
          transform={`rotate(-90 ${CENTER} ${CENTER})`}
        />

        {Array.from({ length: blocks }).map((_, i) => {
          const start = -90 + i * segmentSpan + gap / 2;
          const end = -90 + (i + 1) * segmentSpan - gap / 2;
          const status =
            i < clampedCompleted ? 'done' : phase === PHASES.WORK && i === clampedCompleted ? 'active' : 'pending';
          return (
            <path
              key={i}
              d={describeArc(CENTER, CENTER, OUTER_R, start, end)}
              className={`segment segment-${status}`}
              strokeWidth={RING_STROKE}
              fill="none"
              strokeLinecap="round"
            />
          );
        })}
      </svg>

      <div className="center-content">
        <button
          type="button"
          className="play-button"
          onClick={onToggle}
          aria-label={isRunning ? 'Pausar' : 'Iniciar'}
        >
          {isRunning ? <PauseIcon /> : <PlayIcon />}
        </button>
        {showTime && <div className="time-label">{formatTime(remainingSeconds)}</div>}
      </div>

      {showCountdownFlash && (
        <div className="countdown-flash">
          <span key={remainingSeconds} className="countdown-flash-number">
            {remainingSeconds}
          </span>
        </div>
      )}
    </div>
  );
}
