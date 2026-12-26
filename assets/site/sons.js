// Sons d'un jeu, coupés au départ et chargés seulement quand on les demande. Musique : un morceau par étape du récit, ou un pour plusieurs ; deux morceaux voisins se fondent l'un dans l'autre.
// Bruits : ceux du jeu (une carte qui se pose, un chiffre qui sonne), déclenchés par la maquette au moment où l'objet touche. Tout est décrit dans sons/table.js, écrit par fabrique/sons.py.
import { SONS } from './sons/table.js';
export class Sons {
  constructor(ctx, nom, base) {
    this.ctx = ctx; this.nom = nom; this.base = base; const m = SONS[nom] || {}; this.D = (m.d || []).map(([n, r]) => n / r); this.N = m.n || []; this.E = m.e || this.D.map((_, i) => i); this.P = {}; this.avant = this.quandAge = 0; this.g = ctx.createGain(); this.g.gain.value = 0; this.g.connect(ctx.destination); this.f = () => this._etat(); document.addEventListener('visibilitychange', this.f);
    this.B = m.b; this.V = m.v || 1; this.quand = 0; this.fini = false; if (this.B) this._bruits();
    /** nom : un des bruits du jeu ; v : force, de 0 à 1 ; h : hauteur, 1 = normale. Une rafale se met à la file, puis le surplus se tait. */
    this.bruit = (nom, v = 1, h = 1) => {
      const L = this.B && this.B[nom], c = this.ctx; if (!L || !this.planche || !this.v || this.fini || document.hidden || v < .02) return; const t = Math.max(c.currentTime + .004, this.quand + .014); if (t - c.currentTime > .3) return; this.quand = t;
      const [d, l] = L[Math.random() * L.length | 0], s = c.createBufferSource(), g = c.createGain(); s.buffer = this.planche; s.playbackRate.value = h * (L.length > 1 ? .96 + Math.random() * .08 : 1); g.gain.value = Math.min(1, v) * this.V; s.connect(g).connect(this.g); s.start(t, d, l + .02)
    }
  }
  /** Volume général : 0 coupe, puis met la carte son en veille. */
  volume(v) { if (v === this.v) return; this.v = v; const t = this.ctx.currentTime; this.g.gain.cancelScheduledValues(t); this.g.gain.setTargetAtTime(v * .7, t, v ? .5 : .16); this._etat() }
  _etat() { clearTimeout(this.t); if (this.fini) return; if (document.hidden) this.ctx.suspend(); else if (this.v) this.ctx.resume(); else this.t = setTimeout(() => this.v || this.fini || this.ctx.suspend(), 1200) }
  /** Un autre jeu prend la suite : la musique s'éteint, puis tout est libéré. */
  ferme() { this.fini = true; clearTimeout(this.t); document.removeEventListener('visibilitychange', this.f); this.g.gain.setTargetAtTime(0, this.ctx.currentTime, .16); setTimeout(() => { for (const p of Object.values(this.P)) this._rend(p); this.P = {}; this.g.disconnect() }, 1200) }
  _rend(p) { if (p.s) { p.s.stop(); p.s.disconnect(); p.s.buffer = null } p.gain && p.gain.disconnect() }
  /** a : étape affichée, de 0 au nombre d'étapes. */
  age(a) {
    if (!this.D.length) return; const E = this.E, k = Math.max(0, Math.min(E.length - 2, Math.floor(a))), f = Math.min(1, a - k), poids = d => d < .75 ? Math.cos(d / .75 * Math.PI / 2) : 0, W = {}, un = E[k], deux = E[k + 1] ?? un;
    if (un === deux) W[un] = 1; else { if (f < .9) W[un] = poids(f); if (f > .1) W[deux] = poids(1 - f) }
    const h = performance.now(), vite = Math.abs(a - this.avant) / Math.max(1, h - this.quandAge) * 1000 > 2.5; this.avant = a; this.quandAge = h; // étapes traversées en courant : leurs morceaux ne sont pas chargés
    for (let i = 0; i < this.D.length; i++) { const g = W[i] || 0, p = this.P[i]; if (i in W && !p && !vite) this._charge(i); if (p && !(i in W) && !p.v && h - (p.tu ||= h) > 2500) { this._rend(p); delete this.P[i]; continue } if (p && i in W) p.tu = 0; /* un morceau qu'on n'entend plus rend sa mémoire : décodé, il pèse vingt fois son fichier */ if (p && p.gain && Math.abs(p.v - g) > .01) { p.v = g; p.gain.gain.setTargetAtTime(g * (this.N[i] || 1), this.ctx.currentTime, .12) } }
  }
  async _lire(f) { const r = await fetch(`${this.base}${this.nom}-${f}.m4a`); if (!r.ok) throw Error(r.status); return this.ctx.decodeAudioData(await r.arrayBuffer()) }
  async _bruits() { try { this.planche = await this._lire('bruits') } catch { setTimeout(() => this.fini || this._bruits(), 4000) } }
  async _charge(i) {
    const p = this.P[i] = { v: 0 }; try { const b = await this._lire(i + 1); if (this.fini || this.P[i] !== p) return; const s = p.s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .2; s.loopEnd = .2 + this.D[i]; p.gain = this.ctx.createGain(); p.gain.gain.value = 0; s.connect(p.gain).connect(this.g); s.start(0, .2) } catch { setTimeout(() => { if (this.P[i] === p) delete this.P[i] }, 4000) }
  }
}
