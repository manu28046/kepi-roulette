import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/special-elite/400.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// Les textures dessinées sur canvas utilisent ces polices : on les attend avant d'afficher la scène.
const fonts = Promise.all(['800 40px "Barlow Condensed"', '22px "Special Elite"'].map((f) => document.fonts.load(f, 'ÉAé')));
void Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(() => {
  const root = createRoot(document.getElementById('root')!);
  if (import.meta.env.DEV && location.search.includes('portraits')) void import('./dev/Portraits').then((m) => root.render(<m.Portraits />));
  else root.render(<App />);
});

if (import.meta.env.DEV) {
  void Promise.all([import('./store'), import('./clock')]).then(([s, c]) => Object.assign(window, { __kepi: { get: s.get, set: s.set, freeze: c.freeze } }));
}
