import { CHARACTERS, CHARACTER_IDS, MAX_PLAYERS, MIN_PLAYERS, SUDDEN_DEATH_ROUND } from '@kepi/shared';
import { useState } from 'react';
import { leaveRoom, send } from '../net';
import { playUi } from '../sound';
import { set, toast, useStore } from '../store';
import { Controls } from './Controls';

export const portrait = (id: string) => `${import.meta.env.BASE_URL}portraits/${id}.webp`;

export function Lobby() {
  const lobby = useStore((s) => s.lobby)!, you = useStore((s) => s.you);
  const [copied, setCopied] = useState(false);
  const host = lobby.hostId === you, me = lobby.players.find((p) => p.id === you);
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { toast(`Donne ce code : ${lobby.code}`); }
  };
  return (
    <main className="lobby">
      <section className="sheet">
        <header><b>Dossier</b><span>{lobby.players.length} sur {MAX_PLAYERS} agents</span></header>
        <div className="code-row"><strong className="code" aria-label={`Code du salon ${lobby.code}`}>{lobby.code}</strong><button type="button" className="btn" onClick={copy}>{copied ? 'Lien copié' : 'Copier le lien'}</button></div>
        <ol className="roster">
          {lobby.players.map((p) => (
            <li key={p.id} className={p.connected ? '' : 'off'}>
              <img src={portrait(p.character)} alt="" width={40} height={40} />
              <div><b>{p.name}{p.id === you && ' (toi)'}</b><span>{CHARACTERS[p.character].name}</span></div>
              {p.id === lobby.hostId && <em>hôte</em>}{!p.connected && <em>absent</em>}
              {p.isBot && (host ? <button type="button" className="link" onClick={() => send('removeBot', { id: p.id })} aria-label={`Retirer ${p.name}`}>Retirer</button> : <em>bot</em>)}
            </li>))}
        </ol>
        {host ? (
          <>
            <div className="host-row">
              <button type="button" className="btn" disabled={lobby.players.length >= MAX_PLAYERS} onClick={() => send('addBot', {})}>Ajouter un bot</button>
              <label className="check"><input type="checkbox" checked={lobby.options.suddenDeath} onChange={(e) => send('option', { suddenDeath: e.target.checked })} /><span>Mort subite : plus de soins dès la manche {SUDDEN_DEATH_ROUND}</span></label>
            </div>
            <button type="button" className="btn btn-main" disabled={lobby.players.length < MIN_PLAYERS} onClick={() => { playUi(); send('start', {}); }}>{lobby.players.length < MIN_PLAYERS ? 'Il faut au moins 2 agents' : 'Lancer la partie'}</button>
          </>
        ) : <p className="status">L’hôte lancera la partie.{lobby.options.suddenDeath && ` Mort subite activée : plus de soins dès la manche ${SUDDEN_DEATH_ROUND}.`}</p>}
      </section>
      <section className="cast" aria-label="Choix du personnage">
        {CHARACTER_IDS.map((id) => {
          const c = CHARACTERS[id], owner = lobby.players.find((p) => p.character === id), mine = me?.character === id, taken = !!owner && !owner.isBot && !mine;
          return (
            <button type="button" key={id} className={`card ${mine ? 'card-on' : ''}`} aria-pressed={mine} disabled={taken} onClick={() => { playUi(); send('character', { id }); }}>
              <img src={portrait(id)} alt="" width={150} height={150} />
              <b>{c.name}</b><span>{taken ? `Pris par ${owner.name}` : c.blurb}</span>
            </button>);
        })}
      </section>
      <div className="corner"><button type="button" className="btn btn-dark" onClick={() => set({ rules: true })}>Règles</button><Controls /><button type="button" className="btn btn-dark" onClick={leaveRoom}>Quitter</button></div>
    </main>
  );
}
