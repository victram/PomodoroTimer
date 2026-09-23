import { useEffect, useRef, useState } from 'react';
import { getPathForFile, readAudioFile } from '../lib/electronBridge.js';
import { ensureCustomTrack, isNoisePlaying, playWorkStartChime, startNoise, stopNoise } from '../lib/sound.js';
import { CheckIcon, PauseIcon, PlayIcon, SpeakerIcon } from './icons.jsx';

const NOISE_OPTIONS = [
  { value: 'none', label: 'Ninguno' },
  { value: 'white', label: 'Blanco' },
  { value: 'pink', label: 'Rosa' },
  { value: 'brown', label: 'Marrón' },
  { value: 'lofi', label: 'Lofi' },
  { value: 'custom', label: 'Propio' },
];

function EqSlider({ label, value, onChange }) {
  return (
    <div className="field-row eq-row">
      <span className="field-label eq-label">{label}</span>
      <input
        type="range"
        className="volume-slider"
        min="-12"
        max="12"
        step="1"
        value={value}
        onChange={(e) => onChange(Number.parseFloat(e.target.value))}
        aria-label={`Ecualizador — ${label}`}
      />
      <span className="eq-value">{value > 0 ? `+${value}` : value} dB</span>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="settings-section">
      <h3 className="section-title">{title}</h3>
      <div className="section-body">{children}</div>
    </section>
  );
}

function NumberField({ label, value, onChange, min, max, step = 1, suffix = 'min' }) {
  const clamp = (v) => Math.min(max, Math.max(min, v));
  return (
    <div className="field-row">
      <span className="field-label">{label}</span>
      <div className="stepper">
        <button type="button" onClick={() => onChange(clamp(value - step))} aria-label={`Disminuir ${label}`}>
          −
        </button>
        <span className="stepper-value">
          {value}
          {suffix && <small>{suffix}</small>}
        </span>
        <button type="button" onClick={() => onChange(clamp(value + step))} aria-label={`Aumentar ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

function ToggleSwitch({ checked, onChange, ariaLabel }) {
  return (
    <label className="toggle-switch" aria-label={ariaLabel}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track">
        <span className="toggle-thumb" />
      </span>
    </label>
  );
}

function SegmentedControl({ options, value, onChange }) {
  return (
    <div className="segmented-control">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={`segmented-option${option.value === value ? ' active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function ToggleField({ label, hint, checked, onChange }) {
  return (
    <div className="field-row">
      <span className="field-label">
        {label}
        {hint && <small className="hint">{hint}</small>}
      </span>
      <ToggleSwitch checked={checked} onChange={onChange} ariaLabel={label} />
    </div>
  );
}

export default function SettingsPanel({ settings, onChange, onClose }) {
  const update = (patch) => onChange({ ...settings, ...patch });
  const [previewingNoise, setPreviewingNoise] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);
  const fileInputRef = useRef(null);

  // Never leave the preview noise looping if the panel closes some other way.
  useEffect(() => () => stopNoise(), []);

  const customAudioOptions = { customPath: settings.customAudioPath, fetchBytes: readAudioFile };
  const hasPlayableNoise = settings.noiseType !== 'none' && !(settings.noiseType === 'custom' && !settings.customAudioPath);

  // Each noise color keeps its own EQ — these read/write whichever one is
  // currently selected in the segmented control above.
  const currentEq = settings.noiseEq[settings.noiseType] ?? { bass: 0, mid: 0, treble: 0 };
  const updateEq = (band, value) =>
    update({ noiseEq: { ...settings.noiseEq, [settings.noiseType]: { ...currentEq, [band]: value } } });

  const handleNoiseTypeChange = (value) => {
    update({ noiseType: value });
    if (isNoisePlaying()) {
      if (value === 'none' || (value === 'custom' && !settings.customAudioPath)) {
        stopNoise();
        setPreviewingNoise(false);
      } else {
        startNoise(value, settings.noiseVolume, customAudioOptions);
      }
    }
  };

  const toggleNoisePreview = () => {
    if (previewingNoise) {
      stopNoise();
      setPreviewingNoise(false);
    } else {
      startNoise(settings.noiseType, settings.noiseVolume, customAudioOptions);
      setPreviewingNoise(true);
    }
  };

  const handlePickFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow picking the same file again later
    if (!file) return;
    const path = getPathForFile(file);
    if (!path) return;
    setLoadingFile(true);
    try {
      const buffer = await ensureCustomTrack(path, readAudioFile);
      if (!buffer) return;
      update({ noiseType: 'custom', customAudioPath: path, customAudioName: file.name });
      if (previewingNoise || isNoisePlaying()) {
        startNoise('custom', settings.noiseVolume, { customPath: path, fetchBytes: readAudioFile });
      }
    } catch {
      // Unreadable/undecodable file — silently leave the previous selection.
    } finally {
      setLoadingFile(false);
    }
  };

  return (
    <div className="settings-panel">
      <header className="settings-header">
        <span>Ajustes</span>
        <button type="button" className="close-button" onClick={onClose} aria-label="Cerrar ajustes">
          <CheckIcon />
          <span>Listo</span>
        </button>
      </header>

      <div className="settings-body">
        <Section title="Tiempos">
          <NumberField
            label="Actividad"
            value={settings.workMinutes}
            min={1}
            max={180}
            onChange={(v) => update({ workMinutes: v })}
          />
          <NumberField
            label="Descanso corto"
            value={settings.shortBreakMinutes}
            min={1}
            max={60}
            onChange={(v) => update({ shortBreakMinutes: v })}
          />
          <NumberField
            label="Descanso largo"
            value={settings.longBreakMinutes}
            min={1}
            max={120}
            onChange={(v) => update({ longBreakMinutes: v })}
          />
          <NumberField
            label="Bloques hasta descanso largo"
            value={settings.blocksBeforeLongBreak}
            min={1}
            max={12}
            suffix=""
            onChange={(v) => update({ blocksBeforeLongBreak: v })}
          />
        </Section>

        <Section title="Comportamiento">
          <ToggleField
            label="Continuar automático"
            hint="Si no, hay que pulsar play entre bloques"
            checked={settings.autoContinue}
            onChange={(v) => update({ autoContinue: v })}
          />
          <ToggleField
            label="Mostrar tiempo"
            hint="Oculta los dígitos, deja solo el círculo"
            checked={settings.showTime}
            onChange={(v) => update({ showTime: v })}
          />
          <ToggleField
            label="Notificaciones"
            hint="Avisos del sistema al cambiar de bloque"
            checked={settings.notificationsEnabled}
            onChange={(v) => update({ notificationsEnabled: v })}
          />
        </Section>

        <Section title="Sonido">
          <div className="field-row">
            <span className="field-label">Activar sonido</span>
            <div className="sound-controls">
              <button
                type="button"
                className="test-sound-button"
                onClick={() => playWorkStartChime(settings.soundVolume)}
                aria-label="Probar sonido"
              >
                <SpeakerIcon />
              </button>
              <ToggleSwitch
                checked={settings.soundEnabled}
                onChange={(v) => update({ soundEnabled: v })}
                ariaLabel="Activar sonido"
              />
            </div>
          </div>
          {settings.soundEnabled && (
            <div className="field-row volume-row">
              <span className="field-label">Volumen</span>
              <input
                type="range"
                className="volume-slider"
                min="0"
                max="1"
                step="0.05"
                value={settings.soundVolume}
                onChange={(e) => update({ soundVolume: Number.parseFloat(e.target.value) })}
                aria-label="Volumen del sonido"
              />
            </div>
          )}
        </Section>

        <Section title="Ruido para estudiar">
          <div className="field-row">
            <span className="field-label">
              Tipo de ruido
              <small className="hint">Suena de fondo mientras corre un bloque de actividad</small>
            </span>
          </div>
          <SegmentedControl options={NOISE_OPTIONS} value={settings.noiseType} onChange={handleNoiseTypeChange} />

          {settings.noiseType === 'custom' && (
            <div className="field-row">
              <span className="field-label">
                Archivo
                <small className="hint">{settings.customAudioName || 'Elige tu lofi o cualquier pista'}</small>
              </span>
              <button
                type="button"
                className="file-picker-button"
                onClick={() => fileInputRef.current?.click()}
                disabled={loadingFile}
              >
                {loadingFile ? 'Cargando…' : settings.customAudioPath ? 'Cambiar' : 'Elegir archivo'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="file-input-hidden"
                onChange={handlePickFile}
              />
            </div>
          )}

          {hasPlayableNoise && (
            <>
              <div className="field-row volume-row">
                <span className="field-label">Volumen</span>
                <div className="sound-controls">
                  <button
                    type="button"
                    className="test-sound-button"
                    onClick={toggleNoisePreview}
                    aria-label={previewingNoise ? 'Detener previsualización' : 'Probar ruido'}
                  >
                    {previewingNoise ? <PauseIcon /> : <PlayIcon />}
                  </button>
                  <input
                    type="range"
                    className="volume-slider"
                    min="0"
                    max="1"
                    step="0.05"
                    value={settings.noiseVolume}
                    onChange={(e) => update({ noiseVolume: Number.parseFloat(e.target.value) })}
                    aria-label="Volumen del ruido"
                  />
                </div>
              </div>

              <div className="eq-block">
                <span className="field-label">
                  Ecualizador
                  <small className="hint">
                    Propio de {NOISE_OPTIONS.find((o) => o.value === settings.noiseType)?.label} — pensado para
                    estudiar, ajústalo a tu gusto
                  </small>
                </span>
                <EqSlider label="Graves" value={currentEq.bass} onChange={(v) => updateEq('bass', v)} />
                <EqSlider label="Medios" value={currentEq.mid} onChange={(v) => updateEq('mid', v)} />
                <EqSlider label="Agudos" value={currentEq.treble} onChange={(v) => updateEq('treble', v)} />
              </div>
            </>
          )}
        </Section>
      </div>
    </div>
  );
}
