// Outils du site : page, couleurs, caméras, chargement des scènes, fil à plomb.
import { M4, V, RAD, lerp, borne, lisse } from './moteur.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild };
export const REDUIT = matchMedia('(prefers-reduced-motion: reduce)'), PARAMS = new URLSearchParams(location.search);

// ------------------------------------------------------------------ couleurs
export const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }) };
/** Couleur à donner au moteur pour obtenir exactement celle-ci à l'écran (inverse de la courbe « ton » du moteur ; le haut est borné pour ne pas déclencher le halo). */
export const exact = c => { const h = Math.max(...c); if (h > .76) { const p = Math.min(1.18, .0576 / Math.max(1e-3, 1 - h) + .52), g = 1 - 1 / (.15 * (p - h) + 1); c = c.map(v => Math.max(0, (v - h * g) / (1 - g)) * p / h) } const n = Math.min(...c), k = (n < .04 ? .4 * Math.sqrt(n) : n + .04) - n; return c.map(v => v + k) };
/** Couleur de la scène (linéaire) vers une couleur CSS. */
export const css = c => 'rgb(' + c.map(v => Math.round(255 * borne(v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055))).join(' ') + ')';
/** Couleur vraiment affichée par le moteur (même courbe que « ton »). */
export const affichee = c => { const x = Math.min(...c), f = x < .08 ? x - 6.25 * x * x : .04, q = c.map(v => v - f), p = Math.max(...q), a = .76; if (p < a) return q; const e = 1 - a, n = 1 - e * e / (p + e - a), g = 1 - 1 / (.15 * (p - n) + 1); return q.map(v => lerp(v * n / p, n, g)) };
/** Logo et liens du haut : la couleur du texte devant une maquette ; dans une page, foncés sur ciel clair, blancs sur ciel sombre. La brume qui passe derrière eux, page ouverte, prend la couleur du ciel. */
const contraste = (v, avant) => .2126 * v[0] + .7152 * v[1] + .0722 * v[2] > (avant === '#101a24' ? .16 : .2) ? '#101a24' : '#fff';
export function entete(haut, encre, droite) { // droite : sur ordinateur, les liens passent devant le ciel de la scène, le logo devant la page
  const v = affichee(haut), z = encre || contraste(v, entete.z), s = document.body.style, c = css(v), d = droite ? contraste(affichee(droite), entete.d) : z; if (d !== entete.d) { entete.d = d; s.setProperty('--ciel-d', d) }
  if (z !== entete.z) { entete.z = z; s.setProperty('--ciel', z) } if (c !== entete.c) { entete.c = c; s.setProperty('--brume', c); const [r, v, b] = c.match(/\d+/g), f = Math.hypot(r - 201, v - 162, b - 39) < 90; if (f !== entete.f) { entete.f = f; s.setProperty('--laiton', f ? '#6a4b00' : '#C9A227') } }
}
/** Bords du téléphone : Safari peint lui-même sous l'heure et sous la barre d'adresse, avec la couleur des bandeaux collés en haut et en bas. Il ne la relit que lorsqu'un bandeau apparaît : on les remplace donc à chaque changement, au plus toutes les 130 ms, puis une fois de plus à la fin. Deux conditions, vérifiées dans Safari 27 : un bandeau de plus de 10 points, et rien d'autre de « fixe » contre ces bords. Dans une page, les bandeaux passent devant le texte, sinon Safari ne les voit pas. */
const _b = { haut: '', bas: '', pose: '', t: 0, h: 0, fin: 0 };
function poserBords(encore) {
  _b.t = 0; const a = _b.haut, z = _b.bas, cle = a + z; if (cle === _b.pose && encore !== 1) return; _b.pose = cle; clearTimeout(_b.fin); if (encore !== 1) _b.fin = setTimeout(poserBords, 320, 1); _b.h = performance.now();
  $$('.bord').forEach(e => e.remove()); document.body.style.backgroundColor = scrollY < innerHeight * .5 ? a : z; const c = $('meta[name=theme-color]'); if (c) c.content = a; barre(z); document.body.append(el(`<i class="bord" aria-hidden="true" style="top:0;background-color:${a}"></i>`), el(`<i class="bord" aria-hidden="true" style="bottom:0;background-color:${z}"></i>`))
}
/** Retour aux images fixes : plus de bandeau, ni posé, ni en attente. */
export const finBords = () => { clearTimeout(_b.t); clearTimeout(_b.fin); _b.t = 0; $$('.bord').forEach(e => e.remove()); document.documentElement.style.scrollbarColor = '' };
/** Barre de défilement visible en permanence (souris branchée) : aux couleurs de la page. */
export const barre = c => { if (c === barre.c) return; barre.c = c; document.documentElement.style.scrollbarColor = `color-mix(in srgb, ${c} 62%, ${contraste(c.match(/\d+/g).slice(0, 3).map(v => (v / 255) ** 2.2))}) ${c}` };
export function bords(haut, bas) { const h = css(affichee(haut)); if (h !== _b.haut || bas !== _b.bas) { _b.haut = h; _b.bas = bas; if (!_b.t) _b.t = setTimeout(poserBords, Math.max(0, 130 - performance.now() + _b.h)) } }

// ------------------------------------------------------------------ caméras
/** Cadre une vue dans une région de l'écran (pixels CSS). large : rapport largeur/hauteur que la vue doit contenir. */
export function cadrer(toile, vue, r = {}, large = 1.45) {
  const L = toile.clientWidth, H = toile.clientHeight, x0 = r.x0 ?? 0, x1 = r.x1 ?? L, y0 = r.y0 ?? 0, y1 = r.y1 ?? H, h = Math.max(1, y1 - y0), asp = (x1 - x0) / h, tr = Math.tan(vue.fov * RAD / 2) * Math.max(1, large / asp) * (r.marge ?? 1);
  return { oeil: vue.oeil, cible: vue.cible, fov: 2 * Math.atan(tr * H / h) / RAD, dx: -((x0 + x1) / L - 1), dy: -(1 - (y0 + y1) / H) }
}
/** Passe d'une caméra à l'autre en suivant un arc (la distance au sujet ne s'écrase pas). */
export function entre(a, b, t) {
  const c = V.lerp(a.cible, b.cible, t), u = V.sub(a.oeil, a.cible), v = V.sub(b.oeil, b.cible), lu = V.long(u), lv = V.long(v), d = V.norm(V.lerp(V.norm(u), V.norm(v), t)), l = Math.exp(lerp(Math.log(lu), Math.log(lv), t)), T = f => Math.tan(f * RAD / 2);
  return { oeil: V.add(c, V.mul(d, l)), cible: c, fov: 2 * Math.atan(Math.exp(lerp(Math.log(T(a.fov)), Math.log(T(b.fov)), t))) / RAD, dx: lerp(a.dx || 0, b.dx || 0, t), dy: lerp(a.dy || 0, b.dy || 0, t) }
}
/** Rayon de la caméra passant par un point de l'écran (coordonnées −1..1). */
export function rayon(cam, asp, u, v) { const z = V.norm(V.sub(cam.oeil, cam.cible)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x), t = Math.tan(cam.fov * RAD / 2), a = (u + (cam.dx || 0)) * t * asp, b = (v + (cam.dy || 0)) * t; return V.norm([x[0] * a + y[0] * b - z[0], x[1] * a + y[1] * b - z[1], x[2] * a + y[2] * b - z[2]]) }
/** Replace dans le monde une caméra écrite dans le repère d'une scène. */
export const camMonde = (m, c) => ({ ...c, oeil: M4.pt(m, c.oeil), cible: M4.pt(m, c.cible) });

// ------------------------------------------------------------------ scènes
/** Scènes chargées à la demande, dans l'ordre d'utilité, une seule à la fois ; les plus anciennes sont libérées. */
export class Reserve {
  constructor(m, max = 5) { this.m = m; this.S = {}; this.file = []; this.max = max; this.h = 0; this.voulu = [] }
  veut(cles) { this.h++; this.voulu = cles; for (const c of cles) { const o = this.S[c] || (this.S[c] = { cle: c, scene: null, mod: null, etat: null, vu: 0, app: 0, rate: 0 }); o.h = this.h } this.file = cles.filter(c => { const o = this.S[c]; return c !== this.enCours && !o.scene && o.rate < 5 && performance.now() >= (o.apres || 0) }); this._suite() }
  /** Le réseau est revenu : on oublie les essais ratés. */
  reprend() { for (const o of Object.values(this.S)) o.rate = o.apres = 0; if (this.voulu.length) this.veut(this.voulu) }
  async _suite() {
    if (this.enCours || !this.file.length) return; const c = this.file.shift(), o = this.S[c]; if (!o || o.scene) return this._suite(); this.enCours = c;
    try { const B = new URL('scenes/', import.meta.url).href, [A, Z] = await Promise.allSettled([this.m.charger(c, B), import(`./scenes/${c}.js${o.rate ? '?' + o.rate : ''}`), this._effets(B + c + '.json')]), s = A.value, a = Z.value; if (!s || !a) { s && s.liberer(); throw A.reason || Z.reason } o.mod = a; o.etat = {}; try { o.etat = (a.parEtapes || a.debut) && await this._debut(a, s) || {} } catch (e) { o.panne = true; console.error(e) } o.scene = s; o.rate = 0; this.vecu = true; this.arrive && this.arrive(o) }
    catch (e) { o.rate++; if (o.rate > 1 && this.abandon && (!this.vecu || this.voulu[0] === c && Object.keys(this.S).length < 5)) return this.abandon(); /* aucune scène n'a pu s'afficher : images fixes */ o.apres = performance.now() + 1200 * o.rate; if (!/absente|fetch|import/.test(e.message)) console.error(e); setTimeout(() => { if (this.voulu.includes(c)) this.veut(this.voulu) }, 1250 * o.rate) } // réseau coupé : nouvel essai, cinq au plus
    this.enCours = null; const L = Object.values(this.S).filter(x => x.scene).sort((a, b) => a.h - b.h); while (L.length > this.max && L[0].h < this.h) { const x = L.shift(); x.scene.liberer(); delete this.S[x.cle] } this._suite()
  }
  /** Les effets de la scène, fabriqués et réglés pendant qu'elle se télécharge. Sans cette liste, ou si elle tarde trop, la scène les fabrique elle-même. */
  _effets(u) { return Promise.race([fetch(u).then(r => r.ok && r.json()).then(async L => { await this.m.epreuve; if (L) { await this.m.prepare(L); await this.m.chauffe(L) } }).catch(() => { }), new Promise(ok => setTimeout(ok, 8000))]) }
  /** Début d'une scène, d'un trait, ou par étapes entre deux images quand elle le propose. */
  async _debut(a, s) { const m = this.m, tour = f => { m.pour = s; try { return f() } finally { m.pour = null } }, e = tour(() => (a.parEtapes || a.debut)(s, m)); if (!a.parEtapes) return e; for (;;) { await m.repit(); const r = tour(() => e.next()); if (r.done) return r.value } }
  get(c) { const o = this.S[c]; return o && o.scene ? o : null }
  /** Fait vivre la scène ; devant : le visiteur la regarde. Tant qu'il n'est pas arrivé, elle tourne au ralenti, pour qu'il en voie le début. */
  anime(o, dt, devant = true) {
    o.app = REDUIT.matches ? 1 : Math.min(1, o.app + dt * (o.lent || 1.4)); const g = o.mod && o.mod.anime; if (!g || o.panne) return; const f = (...a) => { if (!o.panne) { this.m.pour = o.scene; try { g(...a) } catch (e) { o.panne = true; console.error(e) } this.m.pour = null } }; if (devant) o.deja = true; else if (!o.deja && o.vu > 1) dt *= .12; o.vu += dt; o.etat.vu = o.vu;
    if (REDUIT.matches) { const cle = o.etat.age === undefined ? 'fixe' : 'a' + Math.round(o.etat.age); if (o.fige !== cle) { const p = o.mod.POSE ?? 8; for (let k = 1; k <= p * 30; k++) { o.etat.vu = k / 30; f(o.scene, k / 30, 1 / 30, o.etat) } o.fige = cle } return }
    f(o.scene, o.vu, dt, o.etat)
  }
}
/** Boucle d'affichage : en pause quand l'onglet est caché. panne : appelée si le dessin échoue trente images de suite. __avance(n) fait défiler n images pour les contrôles.
 *  m.double : l'image est dessinée en coulisse juste après l'affichage de la précédente, et montrée au rafraîchissement suivant. Safari n'affiche une image qu'une fois son dessin fini, dans le rafraîchissement où il est demandé : la carte graphique n'a alors qu'une partie du temps. Ainsi elle l'a en entier. Mesuré sur iPhone 14 : de 46-54 à 60 images par seconde, à netteté égale. */
export function boucle(m, f, panne) {
  let ratees = 0; const dessine = (t, dt) => { try { f(t, dt); ratees = 0 } catch (e) { if (!ratees) console.error(e); if (++ratees > 30) panne() } };
  let d = 0, t = 0, n = 0, s = 0, du = -1; const C = m.double && new MessageChannel; if (C) C.port1.onmessage = () => { const e = du; du = -1; if (e < 0 || m.perdu || document.hidden || window.__pause) return; m.enCoulisse = true; dessine(t, e); m.enCoulisse = false };
  const compteur = PARAMS.has('mesure') && document.body.appendChild(Object.assign(document.createElement('div'), { id: 'mesure' }));
  const pas = h => { if (m.perdu) return; requestAnimationFrame(pas); if (document.hidden) { d = 0; return } if (!d) d = h; const dt = Math.min(.05, (h - d) / 1000); if (window.__pause) { d = h; return } s += h - d; d = h; t += dt; if (++n === 60) { window.__ips = 6e4 / s; n = s = 0; if (compteur) compteur.textContent = Math.round(window.__ips) + ' images/s, netteté ' + m.dpr.toFixed(2).replace('.', ',') } if (dt > 0) m.regule(dt); if (!C) return dessine(t, dt); m.montre(); if (du < 0) { du = dt; C.port2.postMessage(0) } else du = Math.min(.05, du + dt) /* l'image demandée n'est pas encore dessinée */ }; requestAnimationFrame(pas);
  window.__avance = (n, dt = 1 / 60) => { window.__pause = true; for (let i = 0; i < n; i++) { t += dt; f(t, dt) } return t }
}

// ------------------------------------------------------------------ fil à plomb
/** Corde simulée (Verlet, pas fixe) accrochée en haut, plomb lourd en bas. */
export class Corde {
  constructor(n = 14, long = 6, g = 60) { this.n = n; this.l = long; this.g = g; this.P = []; this.O = []; for (let i = 0; i <= n; i++) { this.P.push([0, -long * i / n, 0]); this.O.push([0, -long * i / n, 0]) } this.r = 0 }
  place(h, l = this.l) { this.l = l; for (let i = 0; i <= this.n; i++) { this.P[i] = [h[0], h[1] - l * i / this.n, h[2]]; this.O[i] = [...this.P[i]] } this.h = [...h] }
  /** h : point d'accroche ; l : longueur ; tenu : position imposée du plomb (doigt) ou rien. */
  pas(h, l, dt, tenu, frein = .55) {
    if (REDUIT.matches) { const b = tenu || [h[0], h[1] - l, h[2]]; for (let i = 0; i <= this.n; i++) { this.P[i] = V.lerp(h, b, i / this.n); this.O[i] = [...this.P[i]] } this.r = 0; this.h = [...h]; this.l = l; return this.P } // animations réduites : le fil pend droit
    this.r = Math.min(this.r + dt, .06); const h0 = this.h || h, l0 = this.l, H = 1 / 240, N = Math.floor(this.r / H); this.r -= N * H; const n = this.n, k = Math.pow(frein, H);
    for (let z = 1; z <= N; z++) {
      const a = V.lerp(h0, h, z / N), L = lerp(l0, l, z / N) / n;
      for (let i = 1; i <= n; i++) { const p = this.P[i], o = this.O[i], x = (p[0] - o[0]) * k, y = (p[1] - o[1]) * k, w = (p[2] - o[2]) * k; o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; p[0] += x; p[1] += y - this.g * H * H; p[2] += w }
      for (let q = 0; q < 16; q++) { this.P[0][0] = a[0]; this.P[0][1] = a[1]; this.P[0][2] = a[2]; if (tenu) { const b = this.P[n]; b[0] = tenu[0]; b[1] = tenu[1]; b[2] = tenu[2] } for (let i = 0; i < n; i++) { const A = this.P[i], B = this.P[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], m = Math.hypot(dx, dy, dz) || 1e-6, wa = i ? 1 : 0, wb = i === n - 1 ? (tenu ? 0 : .05) : 1, e = (m - L) / m / (wa + wb || 1); if (tenu && m < L && i === n - 1) continue; A[0] += dx * e * wa; A[1] += dy * e * wa; A[2] += dz * e * wa; B[0] -= dx * e * wb; B[1] -= dy * e * wb; B[2] -= dz * e * wb } }
    }
    this.h = [...h]; this.l = l; return this.P
  }
  pousse(vx, vz = 0) { for (let i = 1; i <= this.n; i++) { this.O[i][0] -= vx * i / this.n / 240; this.O[i][2] -= vz * i / this.n / 240 } }
  get bas() { return this.P[this.n] }
  /** Écart du plomb à la verticale, en radians. */
  get angle() { const a = this.P[0], b = this.P[this.n]; return Math.atan2(b[0] - a[0], a[1] - b[1]) }
  /** Orientation du dernier brin, en degrés : le plomb pend dans l'axe du fil. */
  get bout() { const a = this.P[this.n - 1], b = this.P[this.n]; return Math.atan2(b[0] - a[0], a[1] - b[1]) / RAD }
}
