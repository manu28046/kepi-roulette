import { EMOTES, HAUNTS, ITEMS, ITEM_IDS, MAX_HP, TURN_MS, itemRefusal, type EmoteId, type GameEvent, type GameView, type HauntId, type ItemId } from '@kepi/shared';
import { useEffect, useState } from 'react';
import { FIRE_AT } from '../director';
import { emote, haunt, leaveRoom, send } from '../net';
import { playTick, playUi } from '../sound';
import { canAct, get, set, useStore } from '../store';
import { Controls } from './Controls';
import { targetable } from './targeting';

const nameIn = (g: GameView, id: string | null | undefined, you: string) => (id === you ? 'toi' : g.players.find((p) => p.id === id)?.name ?? '?');

function Timer() {
  const deadline = useStore((s) => s.deadline), running = useStore((s) => !!s.game?.turn && !s.busy), mine = useStore(canAct);
  const [ms, setMs] = useState(TURN_MS);
  useEffect(() => {
    if (!running) return;
    const tick = () => setMs(Math.max(0, deadline - performance.now()));
    tick();
    const t = setInterval(tick, 200);
    return () => clearInterval(t);
  }, [deadline, running]);
  const sec = Math.ceil(ms / 1000);
  useEffect(() => { if (running && mine && sec <= 5 && sec > 0) playTick(); }, [sec, running, mine]);
  return <div className={`timer ${sec <= 8 && running ? 'timer-low' : ''}`} role="timer"><span style={{ transform: `scaleX(${running ? Math.min(1, ms / TURN_MS) : 1})` }} /><b>{running ? sec : '–'}</b></div>;
}

/** Commentaire de l'action en cours, en une phrase. */
function caption(e: GameEvent, g: GameView, you: string): { text: string; tone?: string } | null {
  const n = (id: string | null) => nameIn(g, id, you), N = (id: string) => (id === you ? 'Tu' : n(id));
  const v = (id: string, tu: string, il: string) => `${N(id)} ${id === you ? tu : il}`;
  switch (e.type) {
    case 'round': return { text: `Manche ${e.round}. ${e.starterId === you ? 'Tu commences.' : `${n(e.starterId)} commence.`}` };
    case 'turn': return e.forced ? { text: `Carnet de PV : ${v(e.playerId, 'dois te tirer dessus.', 'doit se tirer dessus.')}`, tone: 'bad' } : { text: e.playerId === you ? (e.replay ? 'À blanc : tu rejoues !' : 'À toi de jouer.') : `${n(e.playerId)} ${e.replay ? 'rejoue' : 'joue'}.` };
    case 'skip': return { text: `Garde à vue : ${v(e.playerId, 'passes ton tour.', 'passe son tour.')}` };
    case 'item': {
      const what = ITEMS[e.item].name;
      if (e.item === 'sandwich') return { text: `${what} : ${e.outcome === 'rotten' ? `périmé ! ${v(e.playerId, 'perds 1 PV.', 'perd 1 PV.')}` : `${v(e.playerId, 'récupères 1 PV.', 'récupère 1 PV.')}`}`, tone: e.outcome === 'rotten' ? 'bad' : 'good' };
      if (e.stolen) return { text: e.playerId === you ? `Saisi : ${ITEMS[e.stolen].name}, pris à ${n(e.targetId)}.` : `${n(e.playerId)} te confisque : ${ITEMS[e.stolen].name}.`, tone: e.playerId === you ? 'good' : 'bad' };
      return { text: `${v(e.playerId, 'utilises', 'utilise')} : ${what}${e.targetId ? `, sur ${n(e.targetId)}` : ''}.` };
    }
    case 'shot': return { text: e.aimedId === e.shooterId ? v(e.shooterId, 'te vises…', 'se vise…') : e.aimedId === you ? `${n(e.shooterId)} te vise…` : `${v(e.shooterId, 'vises', 'vise')} ${n(e.aimedId)}…` };
    case 'out': return { text: { tir: v(e.playerId, 'es hors service.', 'est hors service.'), sandwich: `Intoxication : ${v(e.playerId, 'es hors service.', 'est hors service.')}`, absence: v(e.playerId, 'es radié pour absence.', 'est radié pour absence.'), abandon: v(e.playerId, 'as démissionné.', 'a démissionné.') }[e.reason], tone: 'bad' };
    case 'over': return null;
  }
}
function Stage() {
  const cur = useStore((s) => s.current), g = useStore((s) => s.game)!, you = useStore((s) => s.you);
  const [after, setAfter] = useState<{ key: number; stage: number }>({ key: 0, stage: 0 });
  useEffect(() => {
    if (cur?.event.type !== 'shot') return;
    const e = cur.event, key = cur.key;
    const a = e.deflected ? setTimeout(() => setAfter({ key, stage: 1 }), 2100) : undefined;
    const b = setTimeout(() => setAfter({ key, stage: 2 }), FIRE_AT + 60);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [cur]);
  if (!cur) return null;
  const e = cur.event;
  if (e.type === 'round') return (
    <div className="announce" key={cur.key} role="status">
      <h2>Manche {e.round}</h2><div className="bullets" aria-hidden>{Array.from({ length: e.live }, (_, i) => <i key={`l${i}`} className="live" style={{ animationDelay: `${0.5 + i * 0.12}s` }} />)}{Array.from({ length: e.blank }, (_, i) => <i key={`b${i}`} style={{ animationDelay: `${0.5 + (e.live + i) * 0.12}s` }} />)}</div>
      <p><b className="c-live">{e.live} réelle{e.live > 1 && 's'}</b> et <b className="c-blank">{e.blank} à blanc</b>, dans le désordre.</p>
    </div>);
  const stage = e.type === 'shot' && after.key === cur.key ? after.stage : 0;
  let line = caption(e, g, you);
  if (e.type === 'shot' && stage === 1) line = { text: `Gendarme en carton ! Le tir dévie vers ${e.hitId === you ? 'toi' : nameIn(g, e.hitId, you)}…` };
  if (e.type === 'shot' && stage === 2) line = e.live ? { text: `${e.hitId === you ? 'Tu perds' : `${nameIn(g, e.hitId, you)} perd`} ${e.damage} PV.`, tone: 'bad' } : { text: e.hitId === e.shooterId ? 'Rien. Le silence est gênant.' : 'Rien. Beau geste.', tone: 'good' };
  return (
    <>
      {e.type === 'shot' && stage === 2 && <><div key={cur.key} className={`verdict ${e.live ? 'verdict-live' : ''}`}>{e.live ? 'Réelle' : 'À blanc'}</div>{e.live && <div className={`flash ${e.hitId === you ? 'flash-me' : ''}`} key={`f${cur.key}`} />}</>}
      {line && <p className={`caption ${line.tone ? `caption-${line.tone}` : ''}`} role="status" key={`${cur.key}${stage}`}>{line.text}</p>}
    </>);
}

function Intel() {
  const intel = useStore((s) => s.game?.me?.intel);
  if (!intel?.length) return null;
  return (
    <aside className="intel" aria-label="Renseignements confidentiels"><b>Confidentiel</b>
      {intel.map((i, k) => <p key={k} className={i.stale ? 'stale' : ''}>{i.item === 'lampe' ? <>Prochaine balle : <strong className={i.live ? 'c-live' : 'c-blank'}>{i.live ? 'réelle' : 'à blanc'}</strong></> : <>Au moment du test, <strong className="c-live">{i.live} réelle{i.live > 1 && 's'}</strong> sur {i.among === 1 ? 'la dernière' : `les ${i.among} prochaines`}</>}</p>)}
    </aside>);
}

function Actions() {
  const s = useStore();
  const g = s.game!, me = g.players.find((p) => p.id === s.you), act = canAct(s);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') set({ pendingItem: null, aim: null }); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  useEffect(() => { if (act && g.turn?.forced) set({ aim: s.you }); }, [act, g.turn?.forced, s.you]);
  if (!me) return null;
  if (!me.alive) return (
    <div className="dock dock-dead"><p>Tu es hors service. Il te reste à hanter la brigade.</p><div>{(Object.keys(HAUNTS) as HauntId[]).map((id) => <button type="button" key={id} className="btn" onClick={() => haunt(id)}>{HAUNTS[id]}</button>)}</div></div>);

  const items = g.me?.items ?? [], left = g.turn?.itemsLeft ?? 0, pending = s.pendingItem;
  const use = (item: ItemId) => {
    playUi();
    if (ITEMS[item].target === 'opponent') set({ pendingItem: pending === item ? null : item, aim: null });
    else { send('useItem', { item }); set({ pendingItem: null }); }
  };
  const go = () => {
    if (!s.aim) return;
    if (pending) send('useItem', { item: pending, targetId: s.aim }); else send('shoot', { targetId: s.aim });
    set({ aim: null, pendingItem: null });
  };
  const choices = [...g.players.slice(me.seat), ...g.players.slice(0, me.seat)].filter((p) => targetable(s, p) !== 'no');
  return (
    <div className="dock">
      {act && (
        <div className="aim">
          <p>{pending ? `${ITEMS[pending].name} : sur qui ?` : g.turn!.forced ? 'Amende à régler : tir sur toi obligatoire' : 'Qui vises-tu ?'}</p>
          <div className="aim-list">
            {choices.map((p) => { const why = targetable(s, p); return <button type="button" key={p.id} className={`chip ${s.aim === p.id ? 'chip-on' : ''}`} aria-pressed={s.aim === p.id} disabled={why !== 'ok'} title={why === 'ok' ? undefined : why} onClick={() => set({ aim: p.id })}>{p.id === s.you ? 'Moi-même' : p.name}</button>; })}
            <button type="button" className={`btn ${pending ? 'btn-main' : 'btn-fire'}`} disabled={!s.aim} onClick={go}>{pending ? 'Utiliser' : 'Tirer'}</button>
            {pending && <button type="button" className="link link-light" onClick={() => set({ pendingItem: null, aim: null })}>Annuler</button>}
          </div>
        </div>)}
      <div className="bottom">
        <div className="mine"><b>{me.name}</b><span className="hp hp-big" aria-label={`${me.hp} PV sur ${MAX_HP}`}>{Array.from({ length: MAX_HP }, (_, i) => <i key={i} className={i < me.hp ? 'on' : ''} />)}</span>
          <small>{[me.shield && 'protégé', me.gyro && 'prochain tir ×2', me.skip && 'en garde à vue', me.forced && 'amende en attente'].filter(Boolean).join(', ') || `${me.hp} PV`}</small></div>
        <div className="hand" aria-label="Mes objets">
          {items.length === 0 && <p className="empty">Aucun scellé en poche.</p>}
          {ITEM_IDS.filter((id) => items.includes(id)).map((id) => {
            const n = items.filter((i) => i === id).length, d = ITEMS[id];
            const foes = g.players.filter((p) => p.alive && p.id !== s.you);
            const why = !act ? '' : left <= 0 ? '2 objets maximum par tour.' : d.target === 'opponent' ? (foes.some((f) => !itemRefusal(id, me, f)) ? null : itemRefusal(id, me, foes[0]!)) : itemRefusal(id, me, null);
            return (
              <button type="button" key={id} className={`item item-${d.family.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()} ${pending === id ? 'item-on' : ''}`} disabled={why !== null} onClick={() => use(id)}>
                <img src={`${import.meta.env.BASE_URL}items/${id}.webp`} alt="" width={64} height={64} />{n > 1 && <em>×{n}</em>}<b>{d.name}</b>
                <span className="tip"><b>{d.name}</b>{d.effect}<i>{why || d.flavor}</i></span>
              </button>);
          })}
        </div>
        {act && <div className="quota"><b>{left}</b> objet{left > 1 && 's'} restant{left > 1 && 's'} ce tour</div>}
      </div>
    </div>);
}

function Emotes() {
  const [open, setOpen] = useState(false);
  return (
    <div className="emotes">
      {open && <div className="emote-list">{(Object.keys(EMOTES) as EmoteId[]).map((id) => <button type="button" key={id} onClick={() => { emote(id); setOpen(false); }}>{EMOTES[id]}</button>)}</div>}
      <button type="button" className="btn btn-dark" aria-expanded={open} onClick={() => setOpen(!open)}>Parler</button>
    </div>);
}

function Report() {
  const g = useStore((s) => s.game)!, lobby = useStore((s) => s.lobby)!, you = useStore((s) => s.you);
  const host = lobby.hostId === you, winner = g.players.find((p) => p.id === g.winnerId)!;
  return (
    <div className="report"><section className="sheet" role="dialog" aria-label="Fin de partie">
      <header><b>Procès-verbal</b><span>{g.round} manche{g.round > 1 && 's'}</span></header>
      <div className="winner"><img src={`${import.meta.env.BASE_URL}portraits/${winner.character}.webp`} alt="" width={150} height={150} /><div><h2>{winner.id === you ? 'Tu restes en service' : `${winner.name} reste en service`}</h2><p>Tous les autres sont en arrêt maladie.</p></div></div>
      {!!g.awards?.length && <ul className="awards">{g.awards.map((a) => <li key={a.title}><b>{a.title}</b><span>{g.players.find((p) => p.id === a.playerId)?.name}, {a.reason}</span></li>)}</ul>}
      <div className="report-actions">
        {host ? <><button type="button" className="btn btn-main" disabled={lobby.players.length < 2} onClick={() => send('start', {})}>Rejouer</button><button type="button" className="btn" onClick={() => send('backToLobby', {})}>Retour au salon</button></> : <p className="status">L’hôte peut relancer une partie.</p>}
        <button type="button" className="btn" onClick={leaveRoom}>Menu principal</button>
      </div>
    </section></div>);
}

export function Hud() {
  const g = useStore((s) => s.game), you = useStore((s) => s.you), busy = useStore((s) => s.busy), bubble = useStore((s) => s.bubbles[s.you]);
  const [menu, setMenu] = useState(false);
  if (!g) return null;
  const turn = g.turn, over = !!g.winnerId && !busy;
  return (
    <div className={`hud ${turn?.playerId === you && !busy ? 'hud-mine' : ''}`}>
      <div className="notice"><b>Manche {g.round || '–'}</b>{g.announced.live > 0 && <p>Au départ : <span className="c-live">{g.announced.live} réelle{g.announced.live > 1 && 's'}</span>, <span className="c-blank">{g.announced.blank} à blanc</span></p>}</div>
      {!over && <div className="whose"><b>{!turn ? 'Préparation' : turn.playerId === you ? (turn.auto ? 'Retour au prochain tour' : 'Ton tour') : `Tour de ${nameIn(g, turn.playerId, you)}`}</b><Timer /></div>}
      <div className="corner"><button type="button" className="btn btn-dark" onClick={() => set({ rules: true })}>Règles</button><button type="button" className="btn btn-dark" aria-expanded={menu} onClick={() => setMenu(!menu)}>Réglages</button>
        {menu && <div className="pop"><Controls /><button type="button" className="btn" onClick={() => { const alive = get().game?.players.find((p) => p.id === you)?.alive && !over; if (!alive || confirm('Quitter maintenant t’élimine de la partie. Continuer ?')) leaveRoom(); }}>Quitter la partie</button></div>}</div>
      <Intel /><Stage />
      {bubble && performance.now() - bubble.at < 3000 && <div className="bubble bubble-me" key={bubble.at}>{EMOTES[bubble.id]}</div>}
      {!over && <><Actions /><Emotes /></>}
      {over && <Report />}
    </div>);
}
