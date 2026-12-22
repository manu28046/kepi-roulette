import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react';
import { joinRoom, resume, tabSession } from './net';
import { unlockAudio } from './sound';
import { get, set, useStore } from './store';
import { Hud } from './ui/Hud';
import { Lobby } from './ui/Lobby';
import { Menu } from './ui/Menu';
import { Rules } from './ui/Rules';
import { Tags } from './ui/Tags';

const Scene = lazy(() => import('./scene/Scene').then((m) => ({ default: m.Scene })));

class SceneGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p className="nogl">La 3D n’a pas pu démarrer. Active l’accélération matérielle dans les réglages de ton navigateur, puis recharge la page.</p>
      : this.props.children;
  }
}
let booted = false;

export function App() {
  const status = useStore((s) => s.status), phase = useStore((s) => s.lobby?.phase), rules = useStore((s) => s.rules), dropped = useStore((s) => s.dropped), toast = useStore((s) => s.toast);
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    const s = tabSession();
    if (!booted && s) void resume(s);
    else if (!booted && location.hash.length === 5 && get().settings.name) void joinRoom(location.hash.slice(1));
    booted = true;
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => set({ toast: null }), 2800); return () => clearTimeout(t); }, [toast]);
  return (
    <>
      <div className="stage"><SceneGuard><Suspense fallback={null}><Scene /></Suspense></SceneGuard></div>
      <div className="vignette" />
      <Tags />
      {status !== 'room' ? <Menu /> : phase === 'lobby' ? <Lobby /> : <Hud />}
      {rules && <Rules />}
      {dropped && <div className="curtain" role="alert"><p>Liaison radio coupée</p><span>Reconnexion en cours. Ta place est gardée 2 minutes.</span></div>}
      {toast && <div className="toast" role="status" key={toast.at}>{toast.text}</div>}
    </>
  );
}
