import { createGame } from './sim/game.js';
import { View } from './render/scene.js';
const q = new URLSearchParams(location.search);
document.body.style.cssText = 'margin:0;overflow:hidden;background:#000';
const g = createGame(); const n = +(q.get('h') ?? 1); g.open = 9; if (n > 1) g.enter(n);
const v = new View(document.getElementById('view'), q.get('q') ?? 'medium'); v.load(g);
window.g = g; window.v = v; window.cam = { pitch: -0.12, lean: 0, dx: 0, dy: 0, fov: 72, using: false };
window.shot = (dt = 0.03) => { v.frame(dt, g, window.cam); g.events.length = 0; };
window.ready = true;
