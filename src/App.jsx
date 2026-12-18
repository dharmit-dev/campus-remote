import React, { useEffect, useState } from 'react';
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

export default function App() {
  const [irAvailable, setIrAvailable] = useState(null);
  const [power, setPower] = useState(false);
  const [temp, setTemp] = useState(24);
  const [mode, setMode] = useState('COOL');
  const [fan, setFan] = useState('AUTO');
  const [swing, setSwing] = useState(false);
  const [powerful, setPowerful] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    checkIrAvailable().then(setIrAvailable);
  }, []);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => setToast(''), 2200);
  };

  const sendState = async (overrides = {}) => {
    const nextState = {
      power,
      temp,
      mode,
      fan,
      swing,
      powerful,
      ...overrides,
    };

    setPower(nextState.power);
    setTemp(nextState.temp);
    setMode(nextState.mode);
    setFan(nextState.fan);
    setSwing(nextState.swing);
    setPowerful(nextState.powerful);

    const { frequency, pattern } = buildDaikinPattern(nextState);

    try {
      await transmitIr(frequency, pattern);
      showToast(
        nextState.power
          ? `Sent: ${nextState.mode} • ${nextState.temp}°C • ${nextState.fan}`
          : 'Sent: Power OFF'
      );
    } catch (err) {
      showToast(`IR Error (Web/No IR): ${err?.message || 'Simulated'}`);
    }
  };

  const changeTemp = (delta) => {
    const next = Math.max(18, Math.min(30, temp + delta));
    sendState({ power: true, temp: next });
  };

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
              onClick={() => sendState({ power: true, mode: m })}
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
              onClick={() => sendState({ power: true, fan: f.key })}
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
            onClick={() => sendState({ power: true, swing: !swing })}
          >
            Swing {swing ? 'ON' : 'OFF'}
          </button>
          <button
            className={`chip ${powerful ? 'active' : ''}`}
            onClick={() => sendState({ power: true, powerful: !powerful })}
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

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
