import { setVolume, unlockAudio } from '../sound';
import { saveSettings, useStore } from '../store';

export function Controls() {
  const { volume, quality } = useStore((s) => s.settings);
  return (
    <div className="controls">
      <label>Son<input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => { unlockAudio(); saveSettings({ volume: +e.target.value }); setVolume(+e.target.value); }} /></label>
      <label>3D<select value={quality} onChange={(e) => saveSettings({ quality: e.target.value as 'haute' | 'basse' })}><option value="haute">Haute</option><option value="basse">Légère</option></select></label>
    </div>
  );
}
