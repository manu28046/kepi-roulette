import { EMOTES, MAX_HP } from '@kepi/shared';
import { get, set, useStore } from '../store';
import { targetable } from './targeting';

/** Éléments HTML positionnés à chaque image par la scène 3D. */
export const tagEls = new Map<string, HTMLElement>();

export function pickTarget(id: string) {
  const s = get(), p = s.game?.players.find((x) => x.id === id);
  if (p && targetable(s, p) === 'ok') set({ aim: id });
}

function Tag({ id, name }: { id: string; name: string }) {
  const p = useStore((s) => s.game?.players.find((x) => x.id === id));
  const turn = useStore((s) => s.game?.turn?.playerId === id);
  const bubble = useStore((s) => s.bubbles[id]);
  const mode = useStore((s) => (p ? targetable(s, p) : 'no'));
  const aimed = useStore((s) => s.aim === id || s.hover === id);
  return (
    <div className="tag-wrap" ref={(el) => { if (el) tagEls.set(id, el); return () => { tagEls.delete(id); }; }}>
      {bubble && performance.now() - bubble.at < 3000 && <div key={bubble.at} className="bubble">{EMOTES[bubble.id]}</div>}
      <button type="button" tabIndex={-1} disabled={mode !== 'ok'} onClick={() => pickTarget(id)} aria-label={`Viser ${name}`}
        className={`tag ${turn ? 'tag-turn' : ''} ${mode === 'ok' ? 'tag-target' : ''} ${aimed ? 'tag-aimed' : ''} ${p && !p.alive ? 'tag-dead' : ''}`}
        onPointerEnter={() => set({ hover: id })} onPointerLeave={() => set({ hover: null })}>
        <span className="tag-name">{name}</span>
        {p && (p.alive
          ? <span className="tag-row"><span className="hp" aria-label={`${p.hp} PV`}>{Array.from({ length: MAX_HP }, (_, i) => <i key={i} className={i < p.hp ? 'on' : ''} />)}</span><span>{p.itemCount} obj.</span></span>
          : <span className="tag-row">hors service</span>)}
        {p?.alive && !p.connected && <span className="tag-off">absent</span>}
        {mode !== 'ok' && mode !== 'no' && <span className="tag-off">{mode}</span>}
      </button>
    </div>
  );
}

export function Tags() {
  const game = useStore((s) => s.game), lobby = useStore((s) => s.lobby), you = useStore((s) => s.you);
  const list = game ? game.players.filter((p) => p.id !== you) : lobby?.players ?? [];
  return <div className="tags">{list.map((p) => <Tag key={p.id} id={p.id} name={p.name} />)}</div>;
}
