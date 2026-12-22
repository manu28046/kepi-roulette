import * as THREE from 'three';

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) {
  const el = document.createElement('canvas');
  el.width = w; el.height = h;
  draw(el.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
/** Aléa déterministe : le décor est identique pour tout le monde. */
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const between = (a: number, b: number) => a + rnd() * (b - a);

/** Coups de brosse irréguliers, pour l'aspect peint à la main. */
function brush(c: CanvasRenderingContext2D, w: number, h: number, colors: string[], n: number, alpha = 0.16, len = 90, angle = 0) {
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    c.globalAlpha = alpha * between(0.4, 1); c.strokeStyle = colors[Math.floor(rnd() * colors.length)]!; c.lineWidth = between(3, 18);
    const x = rnd() * w, y = rnd() * h, a = angle + between(-0.25, 0.25), l = len * between(0.4, 1.2);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (Math.cos(a) * l) / 2 + between(-6, 6), y + (Math.sin(a) * l) / 2 + between(-6, 6), x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  c.globalAlpha = 1;
}
const lazy = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
const TYPE = '"Special Elite", "Courier New", monospace', SIGN = '"Barlow Condensed", "Arial Narrow", sans-serif';

export const wallTex = lazy(() => canvas(1024, 512, (c, w, h) => {
  c.fillStyle = '#d9c88f'; c.fillRect(0, 0, w, h);
  brush(c, w, h * 0.6, ['#f0e2ad', '#bfa868', '#cdb87c', '#9e8a55'], 240, 0.22, 120);
  const y = h * 0.58;
  c.fillStyle = '#3f7a68'; c.fillRect(0, y, w, h - y);
  c.save(); c.beginPath(); c.rect(0, y, w, h); c.clip(); c.translate(0, y); brush(c, w, h * 0.42, ['#57998a', '#2c5c50', '#36695b'], 170, 0.3, 120); c.restore();
  c.fillStyle = '#2a3a3a'; c.fillRect(0, y - 5, w, 9);
  for (let i = 0; i < 9; i++) { const x = rnd() * w, l = between(40, 190), g = c.createLinearGradient(0, 0, 0, l); g.addColorStop(0, 'rgba(70,50,20,.4)'); g.addColorStop(1, 'rgba(70,50,20,0)'); c.fillStyle = g; c.fillRect(x, 0, between(5, 26), l); }
  for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#b9a87a' : '#8f7f58'; c.beginPath(); const x = rnd() * w, yy = rnd() * h; for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28, r = between(5, 22); c.lineTo(x + Math.cos(a) * r, yy + Math.sin(a) * r); } c.fill(); }
}, [2, 1]));
export const floorTex = lazy(() => canvas(512, 512, (c, w) => {
  const n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? '#8a5a44' : '#b98d63'; c.fillRect(i * s, j * s, s, s); c.strokeStyle = '#4d3226'; c.lineWidth = 3; c.strokeRect(i * s, j * s, s, s); }
  brush(c, w, w, ['#3b251b', '#d6ad80', '#6d4433'], 200, 0.16, 70, 0.6);
}, [4, 4]));
export const woodTex = lazy(() => canvas(1024, 1024, (c, w, h) => {
  c.fillStyle = '#a8632f'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { c.fillStyle = ['#b06a33', '#9b5828', '#a96230', '#935022'][i % 4]!; c.fillRect((i * w) / 8, 0, w / 8, h); }
  brush(c, w, h, ['#d08a4a', '#6e3a18', '#85481f', '#c27a3d'], 520, 0.28, 220, Math.PI / 2);
  c.fillStyle = '#4b260f'; for (let i = 1; i < 8; i++) c.fillRect((i * w) / 8 - 3, 0, 6, h);
  c.strokeStyle = 'rgba(60,28,10,.55)'; c.lineWidth = 9;
  for (const [x, y, r] of [[300, 360, 46], [690, 640, 42], [640, 250, 50]] as const) { c.beginPath(); c.arc(x, y, r, 0.3, 6); c.stroke(); }
  c.fillStyle = 'rgba(60,28,10,.8)'; c.font = `44px ${TYPE}`; c.save(); c.translate(330, 760); c.rotate(-0.2); c.fillText('René était ici', 0, 0); c.restore();
}));

const paper = (c: CanvasRenderingContext2D, w: number, h: number, base = '#efe2bd') => { c.fillStyle = base; c.fillRect(0, 0, w, h); brush(c, w, h, ['#fff6da', '#cdb884', '#b79d66'], 60, 0.2, 80); };
const centered = (c: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color = '#26201a') => { c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.fillText(text, x, y); };
function wanted(title: string, name: string, crime: string, reward: string, draw: (c: CanvasRenderingContext2D) => void) {
  return lazy(() => canvas(320, 440, (c, w, h) => {
    paper(c, w, h);
    centered(c, title, w / 2, 62, `800 54px ${SIGN}`, '#b3261f');
    c.fillStyle = '#cfe0e0'; c.fillRect(60, 82, 200, 190); c.save(); c.translate(160, 180); draw(c); c.restore();
    c.strokeStyle = '#26201a'; c.lineWidth = 5; c.strokeRect(60, 82, 200, 190);
    centered(c, name, w / 2, 314, `800 34px ${SIGN}`); centered(c, crime, w / 2, 348, `21px ${TYPE}`); centered(c, reward, w / 2, 400, `800 30px ${SIGN}`, '#b3261f');
  }));
}
const ink = (c: CanvasRenderingContext2D, fill: string) => { c.fillStyle = fill; c.strokeStyle = '#26201a'; c.lineWidth = 5; };
const blob = (c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); c.stroke(); };
const dots = (c: CanvasRenderingContext2D, ...p: [number, number][]) => { c.fillStyle = '#26201a'; for (const [x, y] of p) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); } };
export const posters = [
  wanted('RECHERCHÉ', 'LE NAIN DE JARDIN', 'évasions répétées', '50 € ou un jambon', (c) => {
    ink(c, '#f4f0e6'); blob(c, 0, 40, 46, 50); ink(c, '#f0b08c'); blob(c, 0, -2, 34, 30);
    ink(c, '#c8322b'); c.beginPath(); c.moveTo(-42, -12); c.lineTo(6, -88); c.lineTo(42, -12); c.closePath(); c.fill(); c.stroke(); dots(c, [-12, 0], [12, 0]);
  }),
  wanted('DISPARUE', 'MARGUERITE', 'vue sur la D 932', 'Répond à « Meuh »', (c) => {
    ink(c, '#fbf7ee'); blob(c, 0, 0, 52, 62); ink(c, '#3a3029'); blob(c, -24, -20, 20, 24); ink(c, '#f0a7a0'); blob(c, 0, 42, 40, 24);
    ink(c, '#fbf7ee'); blob(c, -66, -34, 20, 10); blob(c, 66, -34, 20, 10); dots(c, [-22, -14], [22, -14], [-12, 42], [12, 42]);
  }),
  wanted('RECHERCHÉ', 'L’OIE DU MAIRE', 'outrage à agent', 'DANGEREUSE', (c) => {
    ink(c, '#fffdf5'); blob(c, 10, 60, 62, 36); c.fillStyle = '#fffdf5'; c.lineWidth = 34; c.strokeStyle = '#26201a'; c.beginPath(); c.moveTo(-22, 50); c.quadraticCurveTo(-34, 0, -8, -44); c.stroke(); c.lineWidth = 24; c.strokeStyle = '#fffdf5'; c.stroke();
    ink(c, '#fffdf5'); blob(c, -6, -52, 24, 20); ink(c, '#f09a2c'); c.beginPath(); c.moveTo(-28, -56); c.lineTo(-66, -44); c.lineTo(-26, -40); c.closePath(); c.fill(); c.stroke(); dots(c, [-10, -58]);
  }),
] as const;
export const noticeTex = lazy(() => canvas(320, 220, (c, w, h) => {
  paper(c, w, h, '#f5efdc'); centered(c, 'RAPPEL', w / 2, 46, `800 40px ${SIGN}`, '#24479c');
  c.textAlign = 'left'; c.font = `21px ${TYPE}`; c.fillStyle = '#26201a';
  ['Le pistolet du pot de départ', 'N’EST PAS un jouet.', 'Le remettre au milieu', 'de la table après usage.', '                — Le Chef'].forEach((l, i) => c.fillText(l, 20, 82 + i * 29));
}));
export const calendarTex = lazy(() => canvas(256, 340, (c, w, h) => {
  paper(c, w, h, '#fbf7ec'); c.fillStyle = '#7fc4de'; c.fillRect(14, 14, w - 28, 130); c.fillStyle = '#6da552'; c.fillRect(14, 104, w - 28, 40);
  c.fillStyle = '#d8d8d8'; c.fillRect(104, 60, 40, 64); c.fillStyle = '#333'; c.beginPath(); c.arc(124, 80, 12, 0, 7); c.fill();
  centered(c, 'Radars de nos régions', w / 2, 172, `800 24px ${SIGN}`);
  for (let i = 0; i < 31; i++) { const x = 34 + (i % 7) * 32, y = 204 + Math.floor(i / 7) * 28; centered(c, String(i + 1), x, y, `18px ${SIGN}`); if (i < 17) { c.strokeStyle = '#c8322b'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, y - 14); c.lineTo(x + 9, y + 2); c.stroke(); } }
}));
export const vendingTex = lazy(() => canvas(384, 640, (c, w, h) => {
  c.fillStyle = '#c93a2f'; c.fillRect(0, 0, w, h); brush(c, w, h, ['#e45b4a', '#8e1f1a'], 90, 0.25, 140, Math.PI / 2);
  centered(c, 'MIAM & CO', w / 2 - 10, 62, `800 58px ${SIGN}`, '#ffe9a8');
  c.fillStyle = '#173040'; c.fillRect(24, 88, 250, 440);
  const col = ['#f3c33c', '#58b368', '#e86f51', '#4aa3d8', '#e9e3d0', '#a56cc1'];
  for (let r = 0; r < 5; r++) { for (let k = 0; k < 4; k++) if (rnd() > 0.2) { c.fillStyle = col[Math.floor(rnd() * 6)]!; c.beginPath(); c.roundRect(38 + k * 59, 108 + r * 84, 44, 56, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(44 + k * 59, 124 + r * 84, 32, 12); } c.fillStyle = '#8aa'; c.fillRect(24, 166 + r * 84, 250, 7); }
  c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(60, 88); c.lineTo(140, 88); c.lineTo(50, 528); c.lineTo(24, 528); c.lineTo(24, 300); c.fill();
  c.fillStyle = '#222'; c.fillRect(296, 120, 64, 110); c.fillRect(60, 556, 180, 52); c.fillStyle = '#9fffa0'; c.font = `20px ${TYPE}`; c.textAlign = 'left'; c.fillText('HORS', 304, 150); c.fillText('SERV.', 302, 176);
  c.save(); c.translate(150, 320); c.rotate(-0.14); c.fillStyle = '#fbf3d2'; c.fillRect(-100, -30, 200, 62); centered(c, 'mange vos pièces', 0, 8, `22px ${TYPE}`); c.restore();
}));
export const coffeeTex = lazy(() => canvas(320, 512, (c, w, h) => {
  c.fillStyle = '#5b4636'; c.fillRect(0, 0, w, h); brush(c, w, h, ['#78604b', '#3b2b20'], 80, 0.3, 120, Math.PI / 2);
  c.fillStyle = '#e0a13a'; c.fillRect(18, 18, w - 36, 120); centered(c, 'CAFÉ', w / 2, 92, `800 78px ${SIGN}`, '#3b2b20'); centered(c, 'qualité administrative', w / 2, 124, `20px ${TYPE}`, '#3b2b20');
  ['court', 'long', 'froid', 'potage'].forEach((t, i) => { const y = 170 + i * 46; c.fillStyle = i === 3 ? '#ffcf5c' : '#f2ead2'; c.beginPath(); c.roundRect(176, y, 120, 34, 8); c.fill(); centered(c, t, 236, y + 24, `21px ${TYPE}`); });
  c.fillStyle = '#15100c'; c.fillRect(34, 250, 120, 160); c.fillStyle = '#b9b9b0'; c.fillRect(78, 250, 30, 34);
}));
export const minitelTex = lazy(() => canvas(256, 200, (c, w, h) => {
  c.fillStyle = '#10241b'; c.fillRect(0, 0, w, h); c.fillStyle = '#9dffb8'; c.font = `22px ${TYPE}`;
  ['3615 KEPI', '', '1. Annuaire', '2. Horoscope du chef', '3. Dénoncer', '> _'].forEach((l, i) => c.fillText(l, 14, 32 + i * 29));
  c.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1.5);
}));
export const mirrorTex = lazy(() => canvas(512, 256, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#31566b'); g.addColorStop(0.5, '#15303f'); g.addColorStop(1, '#274c5e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  // Le colonel, qui croit qu'on ne le voit pas.
  c.fillStyle = 'rgba(8,16,24,.55)'; c.beginPath(); c.ellipse(350, 236, 66, 76, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(350, 132, 30, 36, 0, 0, 7); c.fill(); c.fillRect(318, 84, 64, 28); c.fillRect(308, 108, 84, 8);
  c.fillStyle = 'rgba(255,255,255,.1)'; for (const x of [40, 120, 400]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 46, 0); c.lineTo(x - 60, h); c.lineTo(x - 106, h); c.fill(); }
  c.fillStyle = 'rgba(230,240,240,.5)'; c.font = `26px ${TYPE}`; c.fillText('sale', 60, 200);
}));
export const windowTex = lazy(() => canvas(256, 256, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#111c44'); g.addColorStop(1, '#33458a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f5edc4'; c.beginPath(); c.arc(190, 60, 20, 0, 7); c.fill();
  c.fillStyle = '#0c1330'; c.beginPath(); c.moveTo(0, 190); c.quadraticCurveTo(70, 150, 130, 186); c.quadraticCurveTo(200, 160, 256, 196); c.lineTo(256, 256); c.lineTo(0, 256); c.fill(); c.fillRect(50, 120, 22, 60); c.beginPath(); c.moveTo(46, 122); c.lineTo(61, 86); c.lineTo(76, 122); c.fill();
}));
export const cardboardTex = lazy(() => canvas(256, 512, (c, w, h) => {
  c.clearRect(0, 0, w, h); c.strokeStyle = '#a97b44'; c.lineJoin = 'round';
  const shape = () => { c.beginPath(); c.moveTo(70, 500); c.lineTo(62, 250); c.lineTo(30, 330); c.lineTo(14, 310); c.lineTo(56, 190); c.lineTo(100, 168); c.lineTo(84, 110); c.lineTo(80, 60); c.lineTo(176, 60); c.lineTo(172, 110); c.lineTo(156, 168); c.lineTo(200, 190); c.lineTo(236, 80); c.lineTo(250, 90); c.lineTo(212, 270); c.lineTo(194, 250); c.lineTo(186, 500); c.closePath(); };
  shape(); c.lineWidth = 12; c.stroke(); c.fillStyle = '#2f57b5'; c.fill();
  c.fillStyle = '#1a2748'; c.fillRect(70, 350, 118, 150); c.fillStyle = '#f0b692'; c.beginPath(); c.ellipse(128, 118, 40, 50, 0, 0, 7); c.fill();
  c.fillStyle = '#1d2d5c'; c.fillRect(82, 46, 92, 42); c.fillStyle = '#111'; c.fillRect(72, 86, 112, 9); c.fillStyle = '#fff'; c.beginPath(); c.arc(112, 116, 9, 0, 7); c.arc(144, 116, 9, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(114, 117, 4, 0, 7); c.arc(146, 117, 4, 0, 7); c.fill();
  c.strokeStyle = '#111'; c.lineWidth = 5; c.beginPath(); c.arc(128, 132, 18, 0.2, 2.9); c.stroke(); c.fillStyle = '#d8f03c'; c.fillRect(66, 262, 124, 22);
  c.beginPath(); c.ellipse(244, 72, 14, 22, 0.2, 0, 7); c.fillStyle = '#f0b692'; c.fill();
}));
export const fineTex = lazy(() => canvas(128, 160, (c, w, h) => {
  paper(c, w, h, '#f7d36a'); centered(c, 'P.V.', w / 2, 46, `800 46px ${SIGN}`, '#b3261f'); c.fillStyle = '#26201a'; for (let i = 0; i < 4; i++) c.fillRect(18, 66 + i * 17, between(50, 92), 4); centered(c, '135 €', w / 2, 152, `22px ${TYPE}`);
}));
export const bagTex = lazy(() => canvas(128, 160, (c, w, h) => {
  c.fillStyle = '#dfe8ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8322b'; c.fillRect(0, 0, w, 26); centered(c, 'SCELLÉ', w / 2, 21, `800 24px ${SIGN}`, '#fff');
  c.fillStyle = '#8fa3a8'; c.beginPath(); c.ellipse(64, 92, 36, 32, 0, 0, 7); c.fill(); centered(c, '?', 64, 110, `800 56px ${SIGN}`, '#dfe8ea');
}));
export const smokeTex = lazy(() => canvas(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(0.75, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }));
export const flashTex = lazy(() => canvas(256, 256, (c) => { c.translate(128, 128); for (const [r, col] of [[124, '#ff8a1f'], [92, '#ffd23c'], [56, '#fffbe0']] as const) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, k = i % 2 ? r * 0.5 : r * (0.8 + (i % 3) * 0.1); c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.fill(); } }));
