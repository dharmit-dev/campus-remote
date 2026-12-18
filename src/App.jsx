import React, { useEffect, useRef, useState } from 'react';
import { buildDaikinPattern } from './daikinIr';
import { checkIrAvailable, transmitIr } from './irPlugin';

const MODES = ['COOL', 'DRY', 'FAN', 'AUTO'];
const FANS = [
  { key: 'AUTO', label: 'Auto' },
  { key: 'QUIET', label: 'Quiet' },
  { key: 'FAN_1', label: 'Low' },
  { key: 'FAN_3', label: 'Med' },
  { key: 'FAN_5', label: 'High' },
];

const QUICK_PRESETS = [
  {
    key: 'chill',
    label: 'Chill',
    sub: '20°C • High',
    state: { power: true, temp: 20, mode: 'COOL', fan: 'FAN_5', swing: true, powerful: false },
  },
  {
    key: 'comfort',
    label: 'Comfort',
    sub: '24°C • Auto',
    state: { power: true, temp: 24, mode: 'COOL', fan: 'AUTO', swing: true, powerful: false },
  },
  {
    key: 'night',
    label: 'Night',
    sub: '26°C • Quiet',
    state: { power: true, temp: 26, mode: 'COOL', fan: 'QUIET', swing: false, powerful: false },
  },
];

const TIMER_OPTIONS = [
  { label: 'Off', seconds: 0 },
  { label: '30m', seconds: 30 * 60 },
  { label: '1h', seconds: 60 * 60 },
  { label: '2h', seconds: 120 * 60 },
];

const STORAGE_KEY = 'campus_remote_ac_state_v1';

const DEFAULT_STATE = {
  power: false,
  temp: 24,
  mode: 'COOL',
  fan: 'AUTO',
  swing: false,
  powerful: false,
};

const COOLDOWN_MS = 400;

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_STATE, ...parsed };
  } catch {
    return DEFAULT_STATE;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function formatCountdown(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function App() {
  const [irAvailable, setIrAvailable] = useState(null);
  const [acState, setAcState] = useState(() => loadSavedState());
  const [toast, setToast] = useState('');
  const [debugInfo, setDebugInfo] = useState(null);
  const [debugOpen, setDebugOpen] = useState(false);
  const [sleepSeconds, setSleepSeconds] = useState(null);
  const [activeTimerMinutes, setActiveTimerMinutes] = useState(0);

  const stateRef = useRef(acState);
  const lastSendAtRef = useRef(0);
  const isSendingRef = useRef(false);

  useEffect(() => {
    checkIrAvailable().then(setIrAvailable);
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => setToast(''), 2200);
  };

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(25);
    }
  };

  const sendState = async (overrides = {}, options = {}) => {
    const now = Date.now();
    if (!options.bypassCooldown) {
      if (isSendingRef.current || now - lastSendAtRef.current < COOLDOWN_MS) {
        return;
      }
    }

    const nextState = {
      ...stateRef.current,
      ...overrides,
    };

    lastSendAtRef.current = now;
    isSendingRef.current = true;
    stateRef.current = nextState;
    setAcState(nextState);
    saveState(nextState);
    triggerHaptic();

    if (!nextState.power) {
      setSleepSeconds(null);
      setActiveTimerMinutes(0);
    }

    const { frequency, pattern, frames, frame3Hex } = buildDaikinPattern(nextState);
    setDebugInfo({
      frame3Hex,
      power: nextState.power,
      mode: nextState.mode,
      swing: nextState.swing,
      powerful: nextState.powerful,
    });

    try {
      await transmitIr(frequency, pattern, frames);
      showToast(
        nextState.power
          ? `Sent: ${nextState.mode} • ${nextState.temp}°C • ${nextState.fan}`
          : 'Sent: Power OFF'
      );
    } catch (err) {
      showToast(`IR Error (Web/No IR): ${err?.message || 'Simulated'}`);
    } finally {
      isSendingRef.current = false;
    }
  };

  useEffect(() => {
    if (sleepSeconds === null) return undefined;
    if (sleepSeconds <= 0) {
      setSleepSeconds(null);
      setActiveTimerMinutes(0);
      sendState({ power: false }, { bypassCooldown: true });
      return undefined;
    }

    const id = setInterval(() => {
      setSleepSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(id);
  }, [sleepSeconds]);

  const handleTimerSelect = (seconds) => {
    triggerHaptic();
    if (seconds === 0) {
      setSleepSeconds(null);
      setActiveTimerMinutes(0);
      showToast('Sleep timer cancelled');
      return;
    }
    setSleepSeconds(seconds);
    setActiveTimerMinutes(seconds / 60);
    showToast(`Sleep timer set for ${seconds / 60}m`);
  };

  const changeTemp = (delta) => {
    const next = Math.max(18, Math.min(30, stateRef.current.temp + delta));
    sendState({ temp: next });
  };

  const { power, temp, mode, fan, swing, powerful } = acState;

  return (
    <div>
      <div className="header">
        <div>
          <h1>CampusRemote</h1>
          <p>Daikin ARC484B32 • IR Remote</p>
        </div>
        <span
          className={`status-badge ${
            irAvailable ? 'status-ok' : 'status-warn'
          }`}
        >
          {irAvailable === null
            ? 'Checking...'
            : irAvailable
            ? 'IR Ready'
            : 'No IR / Web'}
        </span>
      </div>

      {/* Future-Ready Device Selector Bar */}
      <div className="device-bar">
        <button type="button" className="device-pill active">
          Home Daikin
        </button>
        <button type="button" className="device-pill" disabled>
          College Devices <span className="soon-tag">Soon</span>
        </button>
      </div>

      {/* LCD Display & Power Card */}
      <div className="card">
        <div className={`lcd-display ${power ? 'on' : ''}`}>
          <div className="temp-big">
            {power ? (mode === 'FAN' ? '--' : temp) : 'OFF'}
            {power && mode !== 'FAN' && <span>°C</span>}
          </div>
          <div className="lcd-meta">
            <div>MODE: {mode}</div>
            <div>FAN: {FANS.find((f) => f.key === fan)?.label}</div>
            <div>SWING: {swing ? 'ON' : 'OFF'}</div>
          </div>
        </div>

        <div className="power-row">
          <button
            className="btn btn-power-on"
            onClick={() => sendState({ power: true })}
          >
            Power ON
          </button>
          <button
            className="btn btn-power-off"
            onClick={() => sendState({ power: false })}
          >
            Power OFF
          </button>
        </div>
      </div>

      {/* One-Tap Quick Presets */}
      <div className="card">
        <div className="section-label">Quick Presets</div>
        <div className="grid-3">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.key}
              className="preset-btn"
              onClick={() => sendState(preset.state)}
            >
              {preset.label}
              <span>{preset.sub}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Temperature Controls */}
      <div className="card">
        <div className="section-label">Temperature</div>
        <div className="temp-controls">
          <button className="btn-circle" onClick={() => changeTemp(-1)}>
            −
          </button>
          <div className="temp-label">
            18°C – 30°C
            <br />
            Point phone top at AC
          </div>
          <button className="btn-circle" onClick={() => changeTemp(1)}>
            +
          </button>
        </div>
      </div>

      {/* Mode Selection */}
      <div className="card">
        <div className="section-label">Mode</div>
        <div className="grid-2">
          {MODES.map((m) => (
            <button
              key={m}
              className={`chip ${mode === m ? 'active' : ''}`}
              onClick={() => sendState({ mode: m })}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Fan & Options */}
      <div className="card">
        <div className="section-label">Fan Speed</div>
        <div className="grid-3">
          {FANS.map((f) => (
            <button
              key={f.key}
              className={`chip ${fan === f.key ? 'active' : ''}`}
              onClick={() => sendState({ fan: f.key })}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="section-label" style={{ marginTop: 14 }}>
          Options
        </div>
        <div className="grid-2">
          <button
            className={`chip ${swing ? 'active' : ''}`}
            onClick={() => sendState({ swing: !stateRef.current.swing })}
          >
            Swing {swing ? 'ON' : 'OFF'}
          </button>
          <button
            className={`chip ${powerful ? 'active' : ''}`}
            onClick={() => sendState({ powerful: !stateRef.current.powerful })}
          >
            Powerful {powerful ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* In-App Sleep / Off Timer */}
      <div className="card">
        <div className="section-header">
          <div className="section-label">Sleep Timer</div>
          {sleepSeconds !== null && (
            <span className="timer-badge">OFF in {formatCountdown(sleepSeconds)}</span>
          )}
        </div>
        <div className="grid-4">
          {TIMER_OPTIONS.map((opt) => {
            const isActive =
              opt.seconds === 0
                ? sleepSeconds === null
                : activeTimerMinutes === opt.seconds / 60 && sleepSeconds !== null;
            return (
              <button
                key={opt.label}
                className={`chip ${isActive ? 'active' : ''}`}
                onClick={() => handleTimerSelect(opt.seconds)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {toast && <div className="toast">{toast}</div>}

      {/* Footer & Hidden-by-Default Debug Toggle */}
      <div className="footer-bar">
        <button
          type="button"
          className="debug-toggle"
          onClick={() => setDebugOpen((v) => !v)}
        >
          {debugOpen ? 'Hide Debug' : '⚙ Debug'}
        </button>
      </div>

      {debugOpen && (
        <div
          className="card"
          style={{ padding: '10px 14px', fontSize: 11, color: '#475569', marginTop: 6 }}
        >
          <div style={{ fontWeight: 600 }}>IR Debug (Frame 3)</div>
          <div style={{ marginTop: 6, fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {debugInfo ? (
              <>
                <div>{debugInfo.frame3Hex}</div>
                <div style={{ marginTop: 4 }}>
                  PWR:{debugInfo.power ? 'ON' : 'OFF'} | MODE:{debugInfo.mode} |
                  SWG:{debugInfo.swing ? '1' : '0'} | PWRFUL:{debugInfo.powerful ? '1' : '0'}
                </div>
              </>
            ) : (
              <div>No IR frame sent yet</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
