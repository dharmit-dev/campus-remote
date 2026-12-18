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

const INITIAL_STATE = {
  power: false,
  temp: 24,
  mode: 'COOL',
  fan: 'AUTO',
  swing: false,
  powerful: false,
};

const COOLDOWN_MS = 400;

export default function App() {
  const [irAvailable, setIrAvailable] = useState(null);
  const [acState, setAcState] = useState(INITIAL_STATE);
  const [toast, setToast] = useState('');
  const [debugInfo, setDebugInfo] = useState(null);
  const [debugOpen, setDebugOpen] = useState(true);

  const stateRef = useRef(INITIAL_STATE);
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

  const sendState = async (overrides = {}) => {
    const now = Date.now();
    if (isSendingRef.current || now - lastSendAtRef.current < COOLDOWN_MS) {
      return;
    }

    const nextState = {
      ...stateRef.current,
      ...overrides,
    };

    lastSendAtRef.current = now;
    isSendingRef.current = true;
    stateRef.current = nextState;
    setAcState(nextState);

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
          <p>Daikin ARC484B32 • Home Test</p>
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

      {/* LCD Display Card */}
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

      {/* Fan & Extra */}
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

      {/* Quick Presets */}
      <div className="card">
        <div className="section-label">One-Tap Presets</div>
        <div className="grid-2">
          <button
            className="preset-btn"
            onClick={() =>
              sendState({
                power: true,
                temp: 24,
                mode: 'COOL',
                fan: 'AUTO',
                swing: true,
                powerful: false,
              })
            }
          >
            Comfort Cool
            <span>24°C • Cool • Auto</span>
          </button>
          <button
            className="preset-btn"
            onClick={() =>
              sendState({
                power: true,
                temp: 20,
                mode: 'COOL',
                fan: 'FAN_5',
                swing: true,
                powerful: true,
              })
            }
          >
            Fast Chill
            <span>20°C • High • Powerful</span>
          </button>
        </div>
      </div>

      {/* Debug Line */}
      <div
        className="card"
        style={{ padding: '10px 14px', fontSize: 11, color: '#475569' }}
      >
        <div
          onClick={() => setDebugOpen((v) => !v)}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span>IR Debug (Frame 3)</span>
          <span>{debugOpen ? 'Hide' : 'Show'}</span>
        </div>
        {debugOpen && (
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
        )}
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
