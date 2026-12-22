import { CODE_LENGTH, NAME_MAX } from '@kepi/shared';
import { useState } from 'react';
import { createRoom, forget, joinRoom, lastSession, resume } from '../net';
import { playUi } from '../sound';
import { saveSettings, set, useStore } from '../store';
import { Controls } from './Controls';

export function Menu() {
  const { status, connecting, error, settings } = useStore();
  const [code, setCode] = useState(() => (location.hash.length === CODE_LENGTH + 1 ? location.hash.slice(1).toUpperCase() : ''));
  const [last, setLast] = useState(lastSession);
  const busy = status === 'connecting', named = settings.name.trim().length > 0;
  return (
    <main className="menu">
      <h1><span>Képi</span><span>Roulette</span></h1>
      <p className="tagline">Brigade de Trifouillis-les-Oies. Pot de départ obligatoire, de 2 à 6 agents.</p>
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); if (!named || busy) return; playUi(); void (code.length === CODE_LENGTH ? joinRoom(code) : createRoom()); }}>
        <header><b>Formulaire 27 bis</b><span>Prise de service</span></header>
        <label className="field">Nom de l’agent
          <input value={settings.name} maxLength={NAME_MAX} autoComplete="nickname" autoFocus spellCheck={false} placeholder="Ton pseudo" onChange={(e) => saveSettings({ name: e.target.value })} disabled={busy} />
        </label>
        <button type="button" className="btn btn-main" disabled={!named || busy} onClick={() => { playUi(); void createRoom(); }}>Ouvrir un salon</button>
        <div className="join">
          <label className="field">Code reçu d’un collègue
            <input className="code-input" value={code} maxLength={CODE_LENGTH} autoComplete="off" spellCheck={false} placeholder="ABCD" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} disabled={busy} />
          </label>
          <button type="button" className="btn" disabled={!named || busy || code.length !== CODE_LENGTH} onClick={() => { playUi(); void joinRoom(code); }}>Rejoindre</button>
        </div>
        {last && !busy && <div className="resume"><button type="button" className="link" onClick={() => { void resume(last).then(() => setLast(lastSession())); }}>Reprendre ma place dans {last.code}</button><button type="button" className="link" onClick={() => { forget(); setLast(null); }}>Oublier</button></div>}
        {busy && <p className="status" role="status">{connecting}</p>}
        {error && !busy && <p className="status status-bad" role="alert">{error}</p>}
      </form>
      <div className="menu-foot"><button type="button" className="btn btn-dark" onClick={() => set({ rules: true })}>Règlement intérieur</button><Controls /></div>
    </main>
  );
}
