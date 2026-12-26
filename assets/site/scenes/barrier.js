import { lisse, lerp, borne, mod, hasard, Q, V, M4, RAD, trajet } from '../moteur.js';
export const POSE = 3.05;
const P = 6.5, L = 39, CHOC = 2.5, CONTACT = 2.28, TOUCHE = 3.34, AVANCE = .75, sin = Math.sin, cos = Math.cos, exp = Math.exp, TAU = Math.PI * 2, RANGE = -9;
const EPOQUE = [1, 2, 3, 4, 7, 11], ENNEMI = ['01', '01', '03', '04', '07', '11'];
// La route : l'appareil jaillit de la mer à gauche, saute dans l'anneau, tire, tonneau, replonge à droite. [temps, x, y, z]
const ROUTE = [[-.80, -3.30, -.30, -3.82], [-.30, -3.05, .28, -3.84], [.20, -2.74, .86, -3.85], [.80, -2.30, 1.40, -3.83], [1.40, -1.80, 1.74, -3.76], [1.90, -1.18, 1.84, -3.60], [2.22, -.52, 1.77, -3.27], [2.50, .35, 1.68, -2.50], [2.78, .98, 1.69, -1.93], [3.15, 1.52, 1.84, -1.52], [3.60, 2.00, 2.10, -1.30], [4.10, 2.42, 2.18, -1.24], [4.60, 2.78, 1.74, -1.30], [5.00, 2.98, 1.05, -1.36], [5.40, 3.06, .25, -1.38], [5.70, 3.08, -.35, -1.38]];
const ROULIS = [[-.8, 0], [.1, 6], [.8, 18], [1.4, 30], [1.95, 20], [2.4, 0], [2.6, 0], [3.0, -8], [3.35, 10], [3.8, 24], [4.1, 20], [4.8, 380], [6, 380]];
const CHEFS = [[[1.95, 3.30, 1.30, -4.30], [2.50, 3.30, 2.30, -3.60], [3.02, 3.20, 2.68, -2.10], [3.34, 3.04, 2.64, -1.02], [3.8, 2.6, 2.4, -.2]], [[2.80, 3.18, -.15, -.95], [3.35, 2.75, .74, -.80], [4.0, 1.60, 1.12, -.78], [4.8, -.10, 1.16, -.82], [5.4, -1.85, .92, -.95], [5.9, -2.75, .30, -1.20], [6.3, -3.1, -.45, -1.35]], [[3.00, 3.10, .60, -4.28], [3.60, 2.35, 1.85, -4.26], [4.3, .95, 2.35, -4.28], [5.0, -.95, 2.30, -4.28], [5.5, -2.30, 1.35, -4.28], [5.9, -2.90, .35, -4.26], [6.25, -3.15, -.45, -4.22]]];
/** Courbe lisse par des points datés : position et direction. */
function suit(K, t) {
  let i = 0; const n = K.length; while (i < n - 2 && K[i + 1][0] < t) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], h = c[0] - b[0], u = borne((t - b[0]) / h), u2 = u * u, u3 = u2 * u, p = [0, 0, 0], v = [0, 0, 0];
  for (let k = 1; k < 4; k++) { const m0 = (c[k] - a[k]) / (c[0] - a[0]) * h, m1 = (d[k] - b[k]) / (d[0] - b[0]) * h; p[k - 1] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1; v[k - 1] = (6 * u2 - 6 * u) * (b[k] - c[k]) + (3 * u2 - 4 * u + 1) * m0 + (3 * u2 - 2 * u) * m1 }
  return { p, d: V.norm(v) }
}
const paliers = (K, t) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] < t) i++; return lerp(K[i][1], K[i + 1][1], lisse(K[i][0], K[i + 1][0], t)) };
const base = (d, roulis) => { const x = V.norm(V.cross(d, [0, 1, 0])), y = V.cross(x, d), c = cos(roulis), s = sin(roulis); return [V.add(V.mul(x, c), V.mul(y, -s)), V.add(V.mul(y, c), V.mul(x, s)), V.mul(d, -1)] };
const pose = (s, nom, b, p, k = 1) => s.matrice(nom, [b[0][0] * k, b[0][1] * k, b[0][2] * k, 0, b[1][0] * k, b[1][1] * k, b[1][2] * k, 0, b[2][0] * k, b[2][1] * k, b[2][2] * k, 0, p[0], p[1], p[2], 1]);
const quat = b => { const [x, y, z] = b, t = x[0] + y[1] + z[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4] } if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s] } if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s] } const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s] };
export function debut(s) {
  const n = s.j.notes, C = n.c, f = n.phi * Math.PI / 180, N = [cos(f), 0, sin(f)], U = [sin(f), 0, -cos(f)], r = hasard(5), al = Array.from({ length: 80 }, () => [r(), r(), r(), r(), r()]);
  for (const k of [...Object.keys(s.inst).filter(k => /^(ennemi|avion|helice|nuee)/.test(k)), 'tir', 'bouffee', 'voyant', 'couronne', 'choc', 'plaque', 'dirigeable', 'station', 0, 1, 2, 3, 4, 5, 6, 7]) s.inst[typeof k === 'number' ? 'onde' + k : k].sansOmbre = true; const mer = s.j.pieces.map((p, i) => /^mer/.test(p.n) ? { i, c: s.centres[i] } : null).filter(Boolean);
  const e = { n, C, N, U, al, q: al.map(a => Q.yxz(a[0] * 360, a[1] * 360, a[2] * 90)), qa: Q.yxz(90 - n.phi, 0, 0), mer, seg: Array.from({ length: 12 }, (_, i) => s.num('segment' + i)), cible: suit(CHEFS[0], TOUCHE).p, m: 0, dec: 0, gal: true, h: 0, monde: 0, ouv: 0, cal: 0, nb: 1, file: chantiers(s) };
  if (s.recit) e.R = s.recit; return e
}
export function agir(s, e) { e.coup = e.h }
export function anime(s, t, dt, e) {
  if (t < .05 && dt > .03) reprise(e, t - dt); else if (e.rendu) e.fixe = false; e.tv = t; e.rendu = false;
  e.h = e.h === undefined ? t : e.h + dt; const h = e.h, page = e.age !== undefined, vu = (e.vu ?? t)-e.dec, u = mod(vu, L), k = Math.floor(u / P), T = u - k * P, { C, N, U, al, q, n, cible } = e, suiv = (k + 1) % 6;
  if (page && T >= 5.6 && T < 5.6 + 2 * dt + .03) e.dec += dt; e.m += ((page ? 1 : 0) - e.m) * (1 - exp(-dt * 4)); if (e.m < .002 && !page) e.m = 0;
  const g = T - CONTACT, choc = g > 0 ? exp(-g * 2.6) : 0, monte = g < 0 ? lisse(1.0, CONTACT, T) : 0, eclair = g > -.05 ? exp(-Math.abs(g) * 4.6) : 0, z0 = h - (e.coup ?? -9), coup = exp(-Math.max(0, z0) * 2.2); s.feu = 1.5 + 4.2 * choc + monte + 2 * coup;
  const plan = (nom, a, k, z, l = 1) => s.copie(nom, 0, C[0] + N[0] * z, C[1], C[2] + N[2] * z, k, Q.mul(e.qa, Q.yxz(0, 0, a * 180 / Math.PI)), [l, l, l], 0);
  // ---- surface d'énergie : nuit au bord, turquoise vers le cœur ; elle ne blanchit qu'au passage
  for (let i = 0; i < 8; i++) {
    const r = (n.rayons[i] + n.rayons[i + 1]) / 2, w = g > 0 ? exp(-(((r - g * 2.5) / .17) ** 2)) * exp(-g * .9) : 0, w2 = coup > .01 ? exp(-(((r - z0 * 1.9) / .2) ** 2)) * coup : 0, ho = .5 + .5 * sin(h * 1.5 - r * 5.6), coeur = exp(-r * r * 2.6);
    plan(`onde${i}`, h * (i % 2 ? .13 : -.17) * (1.25 - i * .06) + i * 1.3, 1, .020 * sin(h * 1.5 - r * 5.6) + .09 * w + .05 * w2 - .06 * monte * exp(-r * r * 5),
      REPOS[i] * (.72 + .56 * ho) + .30 * monte * exp(-r * r * 7) + 2.6 * eclair * coeur + 1.5 * w * (1 - .55 * r) + .9 * w2)
  }
  { const l = 1 + .9 * eclair + .3 * monte; plan('plaque', -h * .1, 1, -.12, l) } s.clarte('soleil', 2.1); s.clarte('lune', 1.25);
  const rc = lerp(.12, 1.215, borne(g / .46)), vc = g > 0 && g < .46; plan('choc', 0, vc ? rc : 0, .035, 2.2 - 1.6 * borne(g / .46));
  // ---- couronne : un cran par passage, comme un échappement
  plan('couronne', -(k + (g > 0 ? 1 - exp(-g * 7) * cos(g * 26) : 0)) * Math.PI / 6 - Math.floor(vu / L) * Math.PI, 1, 0);
  // ---- douze voyants : blanc froid jusqu'à l'époque atteinte, jaune pour la nouvelle, éteints au-delà
  const de = EPOQUE[k], a_ = EPOQUE[suiv], fin = suiv === 0;
  for (let i = 0; i < 12; i++) {
    const m = i + 1, retard = fin ? (11 - i) * .055 : Math.max(0, m - de) * .07, w = lisse(0, .12, g - retard), etat = z => m < z ? [.42, .80, 1, .30] : m === z ? [1, .62, .03, .70] : [.10, .13, .17, 0], A = etat(de), B = etat(a_), pic = g > 0 ? exp(-(((g - retard - .1) / .09) ** 2)) * (m <= Math.max(a_, fin ? 12 : 0) ? 1 : 0) : 0, ch = monte * .35 * (.5 + .5 * sin(h * 9 - i * .52));
    const H = etat2(m, e.nb, h), J = [lerp(A[0], B[0], w) + pic * .5, lerp(A[1], B[1], w) + pic * .5, lerp(A[2], B[2], w) + pic * .5, lerp(A[3], B[3], w) + 1.2 * pic + (m <= de && w < 1 ? ch : 0)];
    s.copie('voyant', i, C[0], C[1], C[2], 1, Q.mul(e.qa, Q.yxz(0, 0, -30 * i)), [lerp(J[0], H[0], e.m), lerp(J[1], H[1], e.m), lerp(J[2], H[2], e.m)], lerp(J[3], H[3], e.m)); s.eclat(e.seg[i], .55 + .25 * sin(h * 1.5 - i * .52) + 1.2 * choc + .5 * monte + coup)
  }
  // ---- les six appareils : l'ancien entre, le nouveau sort ; après le plongeon, le même rejaillit à gauche
  for (let i = 0; i < 6; i++) { s.nombre(`avion${i}`, 0); if (i < 3) s.nombre(`helice${i}`, 0) }
  const avion = (i, T, sens) => { // sens -1 : avant la surface, +1 : après, 0 : loin d'elle
    const o = suit(ROUTE, T), z = n.nez[i], b = base(V.norm(V.add(o.d, [0, .03 * sin(h * 2.7 + 1), 0])), paliers(ROULIS, T) * Math.PI / 180 + .06 * sin(h * 1.9)); let k = lisse(-.72, -.10, T) * lisse(5.42, 4.98, T), p = [o.p[0], o.p[1] + .016 * sin(h * 3.1), o.p[2]];
    if (sens && V.dot(V.sub(p, C), N) + z[0] > 0) { if (sens < 0) { k *= 1 - (T - CONTACT + .02) / .24; p = V.add(C, V.mul(b[2], z[0] * k + .02)) } } else if (sens > 0) return null; if (k < .01) return null;
    const q = quat(b), l = 1.45 + .5 * choc; s.copie(`avion${i}`, 0, p[0], p[1], p[2], k, q, [l, l, l], 0); if (i < 3) { const m = V.sub(p, V.mul(b[2], n.moyeu[i] * k)); s.copie(`helice${i}`, 0, m[0], m[1], m[2], k, Q.mul(q, Q.yxz(0, 0, h * 1375)), [1.4, 1.4, 1.4], 0) } return { p, b, k }
  };
  let vol = g < .24 ? avion(k, T, -1) : null; if (g > -.02) vol = avion(suiv, T, 1) || vol; if (T > P - AVANCE) vol = avion(suiv, T - P, 0) || vol;
  // ---- traînées blanches en bout d'aile : deux rubans qui s'affinent ; tuyères des réactés
  const quel = T > P - AVANCE || g > 0 ? suiv : k, Tr = T > P - AVANCE ? T - P : T, env = n.nez[quel][2] * .96, bouts = z => { const o = suit(ROUTE, z), b = base(o.d, paliers(ROULIS, z) * Math.PI / 180); return [V.add(o.p, V.mul(b[0], -env)), V.add(o.p, V.mul(b[0], env))] }; let A = null; const ouvert = Math.abs(s.P[e.seg[0] * 16 + 12] - 1) > .02; // scène ouverte : pas de rubans, leurs morceaux se disperseraient
  for (let j = 0; j < 20; j++) { const z = Tr - .05 - j * .025, zz = z - .025; if (!vol || ouvert || zz < (g > 0 ? CHOC + .04 : -.45) || z > 4.95) { s.poser(`trace${j}`, 0, RANGE, 0); s.poser(`trace${j + 20}`, 0, RANGE, 0); continue } A = A || bouts(z); const B = bouts(zz), w = .032 * (1 - j / 20); for (const c of [0, 1]) { const a = A[c], d = V.sub(B[c], a), b = base(V.mul(d, -1 / (V.long(d) || 1)), 0); s.matrice(`trace${j + 20 * c}`, [b[0][0] * w, b[0][1] * w, b[0][2] * w, 0, b[1][0] * w, b[1][1] * w, b[1][2] * w, 0, d[0], d[1], d[2], 0, a[0], a[1], a[2], 1]); s.clarte(`trace${j + 20 * c}`, 1.5) } A = B }
  for (let j = 0; j < 3; j++) if (vol && quel > 2) { const w = V.add(vol.p, V.mul(vol.b[2], n.nez[quel][1] + .03 + j * .09)); s.lueur(j, w[0], w[1] < .05 ? RANGE : w[1], w[2], (.13 - .03 * j) * (1 + .12 * sin(h * 41 + j)), quel === 5 ? [1.2, 3.4, 5] : [5, 2.6, 1.1], .55 * vol.k) } else s.lueur(j, 0, RANGE, 0, 0, [0, 0, 0], 0);
  // ---- machines ennemies : elles surgissent des nuages et croisent l'appareil ; celle de tête est abattue
  const type = ENNEMI[suiv]; for (const c of new Set(ENNEMI)) s.nombre(`ennemi_${c}`, 0);
  for (let i = 0; i < 3; i++) { const R = CHEFS[i], Tm = T + (i ? .24 * e.m : 0) /* page ouverte : elles descendent vers le nuage, sous le titre */, t0 = R[0][0], t1 = i ? R[R.length - 1][0] : TOUCHE; if (Tm <= t0 || Tm >= t1) { s.copie(`ennemi_${type}`, i, 0, RANGE, 0, 0); continue } const o = suit(R, Tm), o2 = suit(R, Tm + .1), v = V.dot(V.cross(o.d, o2.d), [0, 1, 0]), b = base(o.d, -v * 3 + .14 * sin(h * 2.3 + i * 2)); s.copie(`ennemi_${type}`, i, o.p[0], o.p[1], o.p[2], lisse(t0, t0 + .35, Tm) * (i ? lisse(t1 - .05, t1 - .28, Tm) : 1), quat(b), [1.5, 1.5, 1.5], 0) }
  // ---- tirs : deux rafales droit devant, la seconde touche
  for (let j = 0; j < 12; j++) { const raf = j > 5 ? 1 : 0, td = 2.72 + raf * .24 + Math.floor((j % 6) / 2) * .07, z = T - td; if (z < 0 || T > TOUCHE + .3) { s.copie('tir', j, 0, RANGE, 0, 0); continue } const o = suit(ROUTE, td), b = base(o.d, 0), or = V.add(V.add(o.p, V.mul(o.d, n.nez[suiv][0] * .7)), V.mul(b[0], (j % 2 ? 1 : -1) * .17)), ci = raf ? cible : V.add(cible, [-.05, .26, .05]), l = V.long(V.sub(ci, or)), w = z * 6.4 / l; if (w > (raf ? 1 : 1.35)) { s.copie('tir', j, 0, RANGE, 0, 0); continue } const p = V.lerp(or, ci, w); s.copie('tir', j, p[0], p[1], p[2], 1, quat(base(V.norm(V.sub(or, ci)), 0)), [.30, .88, 1], 1.3) }
  // ---- dislocation : éclats à facettes, puis fumée
  const x = T - TOUCHE; for (let j = 0; j < 26; j++) { const a = al[j], b = a[0] * TAU, ph = a[1] * 2 - 1, r = Math.sqrt(1 - ph * ph), v = 1.0 + 1.5 * a[2], w = x / (.80 + .7 * a[3]); if (x < 0 || w > 1) { s.copie('debris', j, 0, RANGE, 0, 0); continue } const f = (1 - exp(-x * 2.6)) / 2.6 * v * 1.2; s.copie('debris', j, cible[0] + cos(b) * r * f - .45 * x, cible[1] + ph * f * .9 - .75 * x * x, cible[2] + sin(b) * r * f * .8 - .25 * x, (.9 + 1.5 * a[4]) * lisse(1, .6, w), Q.mul(Q.axe([a[0] - .5, a[1] - .5, a[2] - .5], x * (300 + 500 * a[3])), q[j]), j % 5 === 0 ? [1, .62, .06] : j % 5 === 1 ? [.40, .32, 1] : j % 5 === 2 ? [.86, .84, .82] : [.10, .11, .14], j % 5 < 2 ? .35 : 0) }
  const fe = x > 0 ? exp(-x * 7) : 0; s.lueur(3, cible[0], cible[1], cible[2] + .1, .42 + .6 * (1 - fe), [6, 3.6, 1.6], fe * 1.2);
  for (let i = 0; i < 50; i++) {
    const a = al[i + 26]; let p = null, r = 0, c = [1, 1, 1];
    if (i < 10) { const feu = i < 4, y = feu ? x : x - .06, w = y / (feu ? .30 + .16 * a[0] : 1.0 + .6 * a[0]); if (y > 0 && w < 1) { const b = a[1] * TAU, f = (feu ? .05 + .20 * a[2] : .16 + .42 * a[2]) * (1 - exp(-y * 3.6)); p = [cible[0] + cos(b) * f - .30 * x, cible[1] + (a[3] - .35) * f * 1.6 + .12 * x, cible[2] + sin(b) * f - .1 * x + (feu ? .10 : 0)]; r = (feu ? .20 + .10 * a[4] : .12 + .15 * a[4]) * (1 - exp(-y * (feu ? 24 : 10))) * lisse(1, .30, w); const u = .34 + .26 * a[0]; c = feu ? [3.5, 2.2 - 1.4 * w, .9 - .8 * w] : [u, u * .92, u * 1.04] } }
    else if (i < 32) { const w = g / (.74 + .24 * a[0]); if (g > 0 && w < 1) { const b = (i - 10) / 22 * TAU + a[1] * .16, f = .36 + (.50 + .14 * a[2]) * (1 - exp(-g * 4.4)), av = .12 + (.85 + .25 * a[4]) * (1 - exp(-g * 2.2)); p = [C[0] + U[0] * cos(b) * f + N[0] * av, C[1] + sin(b) * f, C[2] + U[2] * cos(b) * f + N[2] * av]; r = (.13 + .13 * a[3]) * lisse(0, .12, w) * lisse(1, .30, w); c = [1.10, 1.10, 1.18] } }
    else { const sor = i >= 41, z = sor ? T - 4.72 - .20 * a[3] : (T > 4 ? T - P : T) + .45 - .5 * a[3], w = z / (1.0 + .5 * a[0]); if (z > 0 && w < 1) { const o = sor ? [2.98, .70, -1.20] : [-3.0, .34, -3.75], b = a[1] * TAU, f = (.25 + .50 * a[2]) * (1 - exp(-z * 3)); p = [o[0] + cos(b) * f * (sor ? .8 : 1), o[1] + .42 * a[4] * (1 - exp(-z * 4)) - .3 * z * z, o[2] + sin(b) * f]; r = (.09 + .12 * a[4]) * lisse(0, .18, w) * lisse(1, .3, w); c = [1.05, .98, 1] } }
    if (p && r > .03) s.copie('bouffee', i, p[0], p[1], p[2], r, q[i + 26], c); else s.copie('bouffee', i, 0, RANGE, 0, 0)
  }
  // ---- les deux ciels : dirigeable à gauche, station en anneau à droite
  s.copie('dirigeable', 0, -2.42 + .16 * sin(h * TAU / 39), 3.02 + .045 * sin(h * .52), -4.05, 1, Q.yxz(-62 + 5 * sin(h * TAU / 26), 0, 1.6 * sin(h * .41)), [1.6, 1.6, 1.65], 0);
  const qs = Q.mul(Q.yxz(-24, 52, 12), Q.axe([0, 1, 0], h * 9)); s.copie('station', 0, 2.16, 2.66 + .04 * sin(h * .37), -3.95, 1, qs, [1.1, 1.1, 1.1], 0);
  // ---- petits nuages qui dérivent d'un bord à l'autre
  for (let i = 0; i < 3; i++) { const w = mod(h / (L * [1, .8, 1.3][i]) + [.18, .62, .84][i], 1), k = lisse(0, .08, w) * lisse(1, .92, w); s.copie(`nuee${i}`, 0, lerp(-3.1, 3.1, w), [1.34, 2.02, 1.02][i] + .03 * sin(h * .6 + i * 2), [-4.55, -4.62, -4.50][i], k, Q.yxz(8 * i - 8), [1, 1, 1], 0) }
  // ---- éclat du passage, soleil
  s.lueur(4, C[0] + N[0] * .3, C[1], C[2] + N[2] * .3, .7 + 1.0 * (1 - eclair), [1.2, 3.0, 4.2], .42 * eclair + .08 * coup); s.lueur(5, n.soleil[0], n.soleil[1], n.soleil[2], 1.25, [2.4, 1.2, .45], .13);
  // ---- la mer respire, l'onde la pousse
  const mx = .03 * sin(h * TAU / 13), my = .014 * sin(h * TAU / 9.75); for (const m of e.mer) { const l = Math.hypot(m.c[0] - C[0], m.c[2] - C[2]), w = g > 0 ? exp(-(((l - g * 1.9) / .8) ** 2)) * exp(-g * .9) : 0; s.poser(m.i, mx, my, 0); s.clarte(m.i, 1 + .10 * w + .10 * choc * exp(-l * .6)) }
  passage(s, t, dt, e)
}
const REPOS = [.60, .40, .27, .185, .125, .085, .060, .042];
const etat1 = (m, z, h) => m < z ? [.42, .80, 1, .30 + .05 * sin(h * 2.2 - m * .52)] : m === z ? [1, .62, .03, .70] : [.10, .13, .17, 0];
const etat2 = (m, z, h) => { const i = Math.floor(z + .001), f = z - i, a = etat1(m, i, h); return f < .002 ? a : etat1(m, i + 1, h).map((v, k) => lerp(a[k], v, f)) };
// ================================================================== LE RÉCIT
// Un seul vol, douze époques. Repère de vol : x à droite, y en haut, z vers la caméra ; l'avion file vers −z.
// Deux mondes au plus : celui où se trouve la caméra, et celui qu'on voit dans l'ouverture de l'anneau. Un essai par fragment les sépare, sans rendu de plus.
const TETE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;`;
const EPOQUE_ = `layout(std140) uniform Ep{mat4 uV,uO;vec4 uCam,uSol,uSolC,uHaut,uBas,uLu,uAh,uAb,uBru,uPc,uPn,uDi,uDj,uDk;};uniform sampler2DShadow uOmbre;uniform sampler2D uGrain;
float sat(float x){return clamp(x,0.,1.);}float ca(float x){return x*x;}float pw(float x,float y){return pow(max(x,1e-6),y);}
// le rayon qui va au fragment passe-t-il dans l'ouverture ? mode 1 : ce qu'on y voit n'est pas à nous ; mode 2 : on n'existe que là
bool cache(vec3 p){if(uPn.w<.5)return false;vec3 d=p-uCam.xyz;float k=dot(d,uPn.xyz),h=dot(uPc.xyz-uCam.xyz,uPn.xyz),s=h/(abs(k)<1e-6?1e-6:k);bool t=s>0.&&s<1.;if(t){vec3 q=uCam.xyz+d*s-uPc.xyz;t=dot(q,q)<uPc.w*uPc.w;}return uPn.w<1.5?t:!t;}
vec3 ciel(vec3 d){float y=max(d.y+uDi.w,0.),s=max(dot(d,uSol.xyz),0.);return mix(uBas.rgb,uHaut.rgb,1.-exp(-y*uHaut.w))+uLu.rgb*(pw(s,uLu.w)+.45*pw(s,uLu.w*.2)*exp(-y*2.6));}
vec3 voile(vec3 c,vec3 p){vec3 d=p-uCam.xyz;float l=length(d);d/=l;float f=uBru.z*(1.-exp(-pw(max(l-uBru.x,0.)*uBru.y,1.5)));if(uBru.w>0.)f=max(f,.78*sat((1.-exp(-l*.030))*exp(-max(p.y-uAb.w,0.)*uBru.w)));return mix(c,ciel(normalize(vec3(d.x,max((d.y+uDi.w)*.5,0.)+.01-uDi.w,d.z))),f);}
float ombre(vec3 p,vec3 n){vec3 c=(uO*vec4(p+n*.05+uSol.xyz*.03,1.)).xyz;if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.))))return 1.;float e=1./float(textureSize(uOmbre,0).x),r=texture(uOmbre,c)*2.;r+=texture(uOmbre,c+vec3(e*1.3,e*.5,0.))+texture(uOmbre,c+vec3(-e*.5,e*1.3,0.))+texture(uOmbre,c+vec3(-e*1.3,-e*.5,0.))+texture(uOmbre,c+vec3(e*.5,-e*1.3,0.));float b=min(min(c.x,1.-c.x),min(c.y,1.-c.y));return mix(1.,r/6.,uSolC.w*smoothstep(0.,.05,b));}
`;
const OBJET_ = `layout(location=0) in vec3 aP;layout(location=1) in uvec2 aK;layout(location=2) in vec2 aN;layout(location=3) in vec2 aV;layout(location=4) in vec4 aC;layout(location=5) in vec4 aL;layout(location=6) in vec4 iA;layout(location=7) in vec4 iQ;layout(location=8) in vec4 iT;layout(location=9) in float iR;
uniform float uEch;uniform vec4 uBo,uAn,uLi;
vec3 oct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);return normalize(v);}
vec3 tq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 lieu(){vec3 p=aP*uEch;if(aK.y>0u){float g=float(aK.y);if(g<9.5){float a=uAn.x*(g<4.5?1.:-1.)+iA.x*.7,c=cos(a),s=sin(a);p.yz=vec2(uAn.y,uAn.z)+mat2(c,s,-s,c)*(p.yz-vec2(uAn.y,uAn.z));}}p=tq(iQ,p*iA.w)+iA.xyz;if(uBo.x>0.)p.z+=mod(iA.z+uBo.z,uBo.x)-uBo.x+uBo.y-iA.z;vec2 h=p.xz-uCam.xz;p.y-=dot(h,h)*uDi.x;return p;}
`;
const N_OBJET = TETE + EPOQUE_ + OBJET_ + `centroid out vec3 vP,vN,vC;centroid out vec4 vX;flat out vec3 vF;flat out vec4 vT;out vec3 vM;
void main(){vM=aP*uEch*iA.w;vP=lieu();vN=tq(iQ,oct(aN));vec3 c=aC.rgb*aC.rgb;c=aV.x>.75?iT.rgb*aL.g*1.992:aV.x>.25?mix(c,uLi.rgb*aL.g*1.992,uLi.a):c*(iT.a<-.5?vec3(1.):iT.rgb);vC=c;vF=c;vX=vec4(aC.a,aV.y*aV.y*16.*(iT.a<-.5?-iT.a-1.:1.)+max(iT.a,0.),aL.r,0.);vT=vec4(iT.rgb,fract(iA.x*.731+iR*.618));gl_Position=uV*vec4(vP,1.);}`;
const F_OBJET = TETE + EPOQUE_ + `centroid in vec3 vP,vN,vC;centroid in vec4 vX;flat in vec3 vF;flat in vec4 vT;in vec3 vM;out vec4 o;uniform vec4 uGe,uFaA[6],uFaB[6],uTa[8],uBo,uAn;uniform float uLibre;uniform int uNF;
float T(vec2 u){return texture(uGrain,u).a;}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float iS(float g){return (fract(g*7.3)-.5)*.12;}
// horizon d'une époque, vu par une faille : collines et arbres, îles, glaces, mésas, ville
float profil(float a,float g){float n=T(vec2(a*.021,.31)),h=.006+.018*n;if(g<.5){float i=floor(a*2.6),f=fract(a*2.6)-.5;h+=step(.45,h1(vec2(i,3.)))*(.010+.012*h1(vec2(i,5.)))*sqrt(max(0.,1.-f*f*5.));}
else if(g<2.5){float f=abs(fract(a*.16)-.5);h=.004+max(0.,.060-.30*max(f-.03,0.))+.004*n;}else if(g<3.5)h=.012+.075*abs(fract(a*.37)-.5)+.040*abs(fract(a*.93+.3)-.5);else if(g<5.5)h=.010+.018*floor(4.5*smoothstep(.35,.65,T(vec2(a*.034,.77))));else{float i=floor(a*1.9);h=.010+.075*pw(h1(vec2(i,9.)),1.6);}return h;}
vec3 cratere(vec2 p,float f,float k){vec2 u=p*f,i=floor(u),h=fract(sin(vec2(dot(i,vec2(12.7,31.1)),dot(i,vec2(26.9,18.3))))*4375.8);if(h.x>.72)return vec3(0.);float r=.09+.27*h.x;vec2 d=u-i-.5-(h.yx-.5)*(.92-2.*r*1.35);float l=length(d),q=l/r;if(q>1.35)return vec3(0.);d/=max(l,1e-4);float s=q<1.?q*q*1.5:-(1.35-q)*3.2;return vec3(d.x,0.,d.y)*s*k*smoothstep(1.35,1.2,q);}
vec3 bosses(vec3 p,float f){vec2 u=p.xz*f+p.y*f*vec2(.7,.5);const float e=.0078125;float h=T(u),a=T(u+vec2(e,0.))-h,b=T(u+vec2(0.,e))-h;return vec3(a,.7*a+.5*b,b)*64.;}
// projecteurs : part de lumière reçue au point p, somme des faisceaux (origine et largeur, direction et longueur)
float phares(vec3 p,vec3 n,out vec3 dir){float s=0.;dir=vec3(0,1,0);for(int i=0;i<uNF;i++){vec3 d=p-uFaA[i].xyz;float x=dot(d,uFaB[i].xyz),r=length(d-uFaB[i].xyz*x),R=.10+uFaA[i].w*x;float k=step(0.,x)*smoothstep(R,R*.72,r)*uFaB[i].w;if(k>s)dir=-uFaB[i].xyz;s=max(s,k);}return s;}
void main(){if(uLibre<.5&&cache(vP))discard;vec3 W=normalize(uCam.xyz-vP),N=normalize(vN);if(uGe.y>.5){N=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(N,W)<0.)N=-N;}else if(dot(N,W)<0.)N=-N;
float m=step(.501,vX.x),g=m>.5?(vX.x-.502)*2.:vX.x*2.,occ=vX.z,so=ombre(vP,N),nl=dot(N,uSol.xyz);vec3 A=uGe.y>1.5?vF:vC;float emi=vX.y,gl2=0.,M=uBo.w,K=uAn.w;
if(M>0.){vec3 B=vec3(0.);if(M<1.5){B=bosses(vM,.125)*.5+bosses(vM,.5)*.35;A*=mix(1.,(.62+.76*T(vM.xz*.125+.3))*(.80+.40*texture(uGrain,vM.xz*.75).r),K);}
else if(M<2.5){float w=1.-smoothstep(.55,.85,abs(N.y)),y=vM.y+.9*T(vM.xz*.0625)+.25*T(vM.xz*.25),s=texture(uGrain,vec2(y*.085,.31)).a*.62+texture(uGrain,vec2(y*.33,.77)).a*.38;vec3 k=mix(vec3(.60,.46,.42),vec3(1.22,1.10,.98),smoothstep(.34,.64,s));A*=mix(vec3(1.),k*(.86+.28*T(vM.zy*vec2(.25,.75)+vM.x*.13)),K*w);A*=mix(1.,.70+.60*T(vM.xz*.25+.2),K*(1.-w));B=bosses(vM,.25)*.45+vec3(0.,(texture(uGrain,vec2(y*.33+.01,.77)).a-texture(uGrain,vec2(y*.33-.01,.77)).a)*3.*w,0.);}
else if(M<3.5){float px=max(length(dFdx(vM.xz)),length(dFdy(vM.xz)));B=bosses(vM,.125)*.40+bosses(vM,.4375)*.22+cratere(vM.xz,.3125,2.6)+cratere(vM.zx+.4,.875,2.2)*smoothstep(.22,.05,px)+cratere(vM.xz+.7,2.5,1.7)*smoothstep(.08,.02,px);A*=mix(1.,(.70+.60*T(vM.xz*.0625+.6))*(.84+.32*texture(uGrain,vM.xz*.5).r),K);}
else{B=bosses(vM,.055)*.60+bosses(vM,.17)*.38+bosses(vM,.52)*.10;}
N=normalize(N-K*.22*(B-N*dot(B,N)));if(dot(N,W)<.02)N=normalize(N+W*(.02-dot(N,W)));nl=dot(N,uSol.xyz);}
if(uGe.x==3.){float w=step(abs(N.y),.5)*step(.04,vX.x)*step(vX.x,.45);if(w>.5){vec2 du=abs(dFdx(vM.xz))+abs(dFdy(vM.xz));float u=du.y>du.x?vM.z:vM.x,ru=step(fract(vT.w*7.3),.36);vec2 q=vec2(u/mix(.42,1.26,ru)+40.03,vM.y/.52),i=floor(q),f=q-i;float m0=step(mix(.22,.03,ru),f.x)*step(f.x,mix(.80,.97,ru))*step(.26,f.y)*step(f.y,.82),h=h1(i+vec2(floor(vT.w*97.),floor(abs(N.x)*2.5+.25+sign(N.x+N.z)*5.)+vT.w*31.)),px=max(fwidth(q.x),fwidth(q.y));m0=mix(m0,.33,smoothstep(.45,1.3,px));if(uGe.z>.5){float on=step(.60,h)*(1.-.85*step(.985,fract(h*7.+uCam.w*.013)));vec3 L=mix(vec3(1.,.66,.30),vec3(.72,.86,1.),step(.93,h));A=mix(A,L,m0*on);emi=m0*on*(.35+1.1*fract(h*13.));A=mix(A,vec3(.02,.024,.035),m0*(1.-on));}else{A=mix(A,vec3(.05,.10,.12)+.10*h,m0);gl2=m0*.8;}}}vec3 amb=mix(uAb.rgb,uAh.rgb,N.y*.5+.5)*occ,E;
if(uGe.x==1.){float w=sat(nl*.60+.40),b=pw(sat(dot(-W,uSol.xyz)),3.);E=amb*1.12+uSolC.rgb*(w*w*mix(.42,1.,so)+.30*b*(1.-w));}
else if(uGe.x==2.){float f=ca(1.-sat(dot(N,W))),b=sat(dot(-N,uSol.xyz)*.5+.5);E=amb+uSolC.rgb*(max(nl,0.)*so*.9+.30*b*mix(.4,1.,so));A=mix(A,A*vec3(.52,.80,1.05),.65*(1.-f)*(1.-sat(nl)));}
else E=amb+uSolC.rgb*max(nl,0.)*so*mix(1.,occ,.35);
if(uGe.x==5.){for(int i=0;i<8;i++){float d=length(vP.xz-uTa[i].xy);E*=1.-uTa[i].w*smoothstep(uTa[i].z,uTa[i].z*.86,d);}}
vec3 fd;float ph=0.;if(uNF>0){ph=phares(vP,N,fd);E+=vec3(1.5,1.38,1.1)*ph*(.35+.75*max(dot(N,fd),0.));}
vec3 R=reflect(-W,N),env=R.y>0.?ciel(R):mix(uBas.rgb,uAb.rgb*.8,sat(-R.y*4.));float nv=max(dot(N,W),0.),f5=pw(1.-nv,5.),F=mix(.04+.7*f5*g,1.,0.);vec3 sp=uSolC.rgb*pw(max(dot(R,uSol.xyz),0.),mix(10.,240.,g))*g*mix(.15,2.4,g)*so;
g=max(g,gl2);vec3 c=m>.5?A*(env*occ*1.15+E*.45)+sp*A:A*E+(env*occ*F*mix(.35,1.4,g)+sp*.5)*step(.02,g)*uGe.w;
c+=A*uLu.rgb*uGe.z*pw(1.-nv,3.)*sat(dot(N,uSol.xyz)*.5+.6);
float al=1.;if(uGe.x==4.){float r=ca(1.-nv),v=sat(ph*1.3);c=mix(vec3(.20,.27,.42)*(.55+1.1*r)+A*emi,c*1.55+A*.10,v);al=mix(.20+.62*r+step(.004,emi),1.,v);}
c=mix(c,A,step(.004,emi)*step(uGe.x,2.5))+A*emi;if(uGe.x==1.)c=mix(c,ciel(-W),.62*pw(1.-max(dot(normalize(vN),W),0.),4.)*step(uGe.y,.5));c=voile(c,vP);
if(uGe.x==6.){float b=vC.r/max(vT.r,.004),n=T(vM.xy*vec2(.33,.18)+vT.w),g=floor(vX.y+.5)-1.;vec3 d=normalize(vP-uCam.xyz),dc=normalize(vP-vM-uCam.xyz),t=vT.rgb;float y=d.y-dc.y+.020,x=d.x/-d.z-dc.x/-dc.z,nuit=step(5.5,g);vec3 h=mix(t,vec3(1.),.30-.30*nuit)*mix(1.12,.62,nuit),k;
if(y>0.){k=mix(h,t*mix(.50,.10,nuit),sat(y*5.5));float nu=smoothstep(.50,.70,T(vec2(x,1.)/(y+.07)*.045+vec2(vT.w,uDi.z*.0012)));k=mix(k,h*1.18+.06,nu*.6*(1.-nuit));float r=length(vec2(x-iS(vT.w),y-.062)),w=fwidth(y);k+=(1.-nuit)*(h+.35)*(smoothstep(.0170+w,.0170-w,r)+.35*exp(-r*30.));k+=nuit*vec3(.8,.85,1.)*step(.985,h1(floor(vec2(x,y)*420.)))*sat(y*30.);
float a=x*24.+vT.w*40.,p=profil(a,g),si=smoothstep(p+w,p-w,y);vec3 q=t*t*.26+t*.05;if(nuit>.5){vec2 z=vec2(a*13.,y*420.),j=floor(z),f=fract(z);q=t*.05+vec3(1.5,.95,.42)*step(.60,h1(j+3.))*step(.25,f.x)*step(.3,f.y);}k=mix(k,mix(q,h,.16),si);}
else{vec2 u=vec2(x,-1.)/(.005-y)*.62-vec2(0.,uDi.z*.30);float a=T(u*.06+vT.w),e=T(u*.23);k=g<.5?vec3(.16,.25,.07):g<2.5?vec3(.015,.24,.27):g<3.5?vec3(.60,.74,.87):g<5.5?vec3(.40,.135,.055):vec3(.016,.020,.042);k*=.50+1.0*a;
if(g<.5){vec2 c=floor(u*.42),f=abs(fract(u*.42)-.5);k=mix(vec3(.13,.23,.06),vec3(.52,.41,.13),step(.55,h1(c+3.)))*(.65+.7*h1(c+9.))*(1.-.55*smoothstep(.43,.48,max(f.x,f.y)));}else if(g<2.5)k+=vec3(.55,.75,.72)*smoothstep(.66,.78,e*.6+a*.4);else if(g<3.5)k=mix(k,vec3(.10,.30,.42),smoothstep(.55,.66,e));else if(g>5.5){vec2 f=abs(fract(u*.9)-.5);k+=vec3(1.,.50,.15)*(.25+.9*a)*smoothstep(.38,.50,max(f.x,f.y));}k=mix(k,h,exp(y*26.));}
float e=smoothstep(.02,.07,b+.07*(n-.5));c=mix(mix(t,vec3(1.),.45)*1.55,k,e);c+=(t+.30)*.9*exp(-b*20.);}
o=vec4(c,al);}`;
const N_OMBRE = TETE + EPOQUE_ + OBJET_ + `void main(){vec4 c=uO*vec4(lieu(),1.);gl_Position=vec4(c.xyz*2.-1.,1.);}`;
const F_OMBRE = TETE + `void main(){}`;
const N_CIEL_ = TETE + EPOQUE_ + `uniform mat4 uI;out vec3 vD;out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p;vec4 h=uI*vec4(p,1.,1.);vD=h.xyz/h.w-uCam.xyz;gl_Position=vec4(p,.99998,1.);}`;
const F_CIEL_ = TETE + EPOQUE_ + `in vec3 vD;in vec2 vU;out vec4 o;uniform vec4 uAstre;uniform float uGenre;
float gr(vec2 p){return texture(uGrain,p).a;}
float sph(vec3 n,float k){vec3 w=abs(n);w*=w;w*=w;w/=w.x+w.y+w.z;return gr(n.yz*k)*w.x+gr(n.zx*k+.37)*w.y+gr(n.xy*k+.71)*w.z;}
float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5);}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){vec3 d=normalize(vD);if(cache(uCam.xyz+d*9e3))discard;vec3 c=ciel(d);float s=dot(d,uSol.xyz);
if(uAstre.x>0.){float r=uAstre.x;c+=uSolC.rgb*uAstre.y*smoothstep(1.-r*r*.5,1.-r*r*.5*.90,s);}
if(uBas.w>0.){vec3 q=d*70.,i=floor(q);float r=h3(i);vec3 a=vec3(h3(i+7.),h3(i+13.),h3(i+29.))*.6+.2;float l=length(q-i-a);c+=uBas.w*step(.90,r)*smoothstep(.16*(r-.88)*9.,0.,l)*(.65+.35*sin(uCam.w*1.7+r*400.))*smoothstep(.02,.30,d.y+uDi.w+step(.5,uGenre));}
if(uGenre==1.){vec3 C=uDj.xyz;float R=uDj.w;vec3 oc=uCam.xyz-C;float b=dot(oc,d),q=dot(oc,oc)-R*R,D=b*b-q;float pr=sqrt(max(dot(oc,oc)-b*b,0.));vec3 at=vec3(.16,.42,1.1);float cote=dot(normalize(oc+d*max(-b,0.)),uSol.xyz),jr=smoothstep(-.18,.22,cote);
if(D>0.&&b<0.){vec3 p=oc+d*(-b-sqrt(D)),n=p/R;float a=uCam.w*.0045,co=cos(a),sa=sin(a);vec3 m=vec3(co*n.x+sa*n.z,n.y,-sa*n.x+co*n.z);float d3=sph(m,5.3),t=sph(m,.62)*.62+sph(m,1.9)*.30+d3*.08,te=smoothstep(.512,.528,t),cot=smoothstep(.470,.515,t)*(1.-te),al=sph(m+.13,2.3)*.6+d3*.4,nl=dot(n,uSol.xyz),f=max(dot(n,-d),0.);vec3 mer=mix(vec3(.010,.052,.145),vec3(.020,.150,.215),cot),ter=mix(vec3(.075,.125,.060),vec3(.265,.215,.130),smoothstep(.38,.66,al))*(.72+.56*sph(m,11.));vec3 s=mix(mer,ter,te);vec3 h=normalize(uSol.xyz-d);float sp=(1.-te)*pw(max(dot(n,h),0.),120.)*1.4;vec3 mu=vec3(m.x+.04*sin(m.y*9.+a*3.),m.y,m.z);float nu=smoothstep(.49,.70,sph(mu+vec3(a*.35,0.,0.),1.15)*.50+sph(mu,3.7)*.34+sph(mu+.31,9.3)*.16);s=mix(s,vec3(.86,.88,.92),nu*.92);float j=smoothstep(-.06,.26,nl);vec3 l=s*(uSolC.rgb*max(nl,0.)*.62+vec3(.010,.014,.026))+sp*uSolC.rgb*(1.-nu)*j;float vi=smoothstep(.62,.80,sph(m,9.))*te*(1.-nu)*(1.-j);l+=vec3(1.,.62,.26)*vi*.8;l=mix(l,at*(.10+.75*j),pw(1.-f,3.2)*.85);c=l;}
else{float h=(pr-R)/R;if(b<0.)c+=at*exp(-h*52.)*1.35*jr+vec3(.5,.7,1.)*exp(-h*260.)*.7*jr;}}
else if(uGenre==2.){float n=gr(d.xy*.42+vec2(uCam.w*.0016,0.)),n2=gr(d.xy*1.1-vec2(0.,uCam.w*.002));c+=vec3(.0075,.0070,.0125)*smoothstep(.35,.9,n*n2*1.9);}
c*=1.+(h2(gl_FragCoord.xy)-.5)*.016;o=vec4(c,1.);}`;
// l'eau : un plan, taillé en facettes au pixel, comme le reste
const N_EAU = TETE + EPOQUE_ + `out vec3 vP;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec3 p=vec3(mix(-260.,260.,c.x),uAb.w,mix(-250.,40.,c.y));vP=p;gl_Position=uV*vec4(p,1.);}`;
const F_EAU = (corps) => TETE + EPOQUE_ + `in vec3 vP;out vec4 o;uniform vec4 uIles[10];
float gr(vec2 p){return texture(uGrain,p).a;}
float vague(vec2 p,float t){return uDk.x*(sin(p.x*.55+t*1.1+sin(p.y*.31))*.5+sin(p.y*.72-t*.9+p.x*.33)*.6+sin((p.x*1.3-p.y*1.1)*.9+t*1.6)*.28+.30*sin(dot(floor(p*7.),vec2(12.9,78.2))+t*1.3));}
vec3 facette(vec2 p,float t,float c,out float id){vec2 q=vec2(p.x-p.y*.57735,p.y*1.1547)/c,i=floor(q),f=q-i;bool b=f.x+f.y>1.;vec2 a0=b?i+1.:i,a1=i+vec2(1,0),a2=i+vec2(0,1);id=fract(sin(dot(b?i+.5:i,vec2(41.3,289.1)))*4375.5);
vec2 w0=vec2(a0.x+a0.y*.5,a0.y*.866)*c,w1=vec2(a1.x+a1.y*.5,a1.y*.866)*c,w2=vec2(a2.x+a2.y*.5,a2.y*.866)*c;vec3 A=vec3(w0.x,vague(w0,t),w0.y),B=vec3(w1.x,vague(w1,t),w1.y),C=vec3(w2.x,vague(w2,t),w2.y),n=cross(C-A,B-A);return normalize(n.y<0.?-n:n);}
void main(){if(cache(vP))discard;vec3 V=uCam.xyz-vP;float l=length(V);vec3 W=V/l;vec2 p=vP.xz-vec2(0.,uDi.z);float t=uCam.w,id,id2;vec3 N=facette(p,t,uDk.y,id),N2=facette(p*1.07+3.,t*1.3,uDk.y*.42,id2);float px=max(fwidth(p.x),fwidth(p.y));N=normalize(mix(N+N2*.45*smoothstep(uDk.y*.30,uDk.y*.08,px),vec3(0.,1.45,0.),smoothstep(uDk.y*.25,uDk.y*1.6,px)));
float ec=0.;vec3 fond,emi=vec3(0.);{${corps}}
vec3 R=reflect(-W,N);R.y=abs(R.y);float f=.03+.97*pw(1.-max(dot(N,W),0.),5.);float so=ombre(vP,vec3(0,1,0)),nl=max(dot(N,uSol.xyz),0.);vec3 L=mix(uAb.rgb,uAh.rgb,.9)+uSolC.rgb*nl*so;
vec3 c=mix(fond*L,ciel(R),f*(1.-ec)*uDk.z);float sc=pw(max(dot(R,uSol.xyz),0.),uDk.w);c+=uSolC.rgb*so*(1.-ec)*min(sc*1.2+smoothstep(.95,1.,id)*smoothstep(uDk.y*.035,uDk.y*.11,px)*pw(max(dot(R,uSol.xyz),0.),uDk.w*.3)*.45,.75);c=mix(c,vec3(.96,.97,.95)*L*.92,ec)+emi;o=vec4(voile(c,vP),1.);}`;
// volutes : fumées, brumes, embruns ; des disques toujours face à la caméra, éclairés comme des boules
const N_VOLUTE = TETE + EPOQUE_ + `layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in vec4 aD;uniform vec3 uX,uY;out vec2 vU;out vec4 vB;out vec3 vP;flat out vec4 vD;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=c;vB=aB;vD=vec4(aA.w,aD.xyz);vec3 e=vec3(c.x,c.y*aD.z,0.);vec3 p=aA.xyz+(uX*e.x+uY*e.y)*aA.w;p+=normalize(uCam.xyz-aA.xyz)*aA.w*.5*step(.5,aD.y);vP=p;gl_Position=uV*vec4(p,1.);vB.a*=smoothstep(.4,2.2,gl_Position.w);}`;
const F_VOLUTE = TETE + EPOQUE_ + `in vec2 vU;in vec4 vB;in vec3 vP;flat in vec4 vD;out vec4 o;uniform vec3 uX,uY;
void main(){float d=dot(vU,vU);if(d>1.||cache(vP))discard;float k=1.-d;if(vD.z<.5){k*=k;vec3 c=vB.rgb*vB.a*k*(vD.z>.2?1.:k);o=vec4(c,0.);return;}
float g=vD.y,R=vD.x;vec2 s=vec2(g*7.13,g*3.71),q=vU*(.13+.050*min(R,4.));float a=(g-.5)*uCam.w*.16;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;float n=texture(uGrain,q+s).a,n2=texture(uGrain,q*2.6-s+vec2(0.,uCam.w*.012)).a,m=n*.60+n2*.40,r=sqrt(d),e=smoothstep(1.,.36,r+(m-.5)*1.25*min(1.,.25+1.1*r));if(e<.004)discard;
vec3 Z=cross(uX,uY),N=normalize(uX*(vU.x+(n2-.5)*1.3)+uY*(vU.y+(n-.5)*1.3)+Z*sqrt(max(k,.04)));float nl=dot(N,uSol.xyz),w=sat(nl*.55+.45),b=pw(sat(dot(-normalize(uCam.xyz-vP),uSol.xyz)),3.);vec3 E=mix(uAb.rgb,uAh.rgb,N.y*.5+.5)+uSolC.rgb*(w*w+.35*b);
e*=smoothstep(1.,.66,r);if(uAb.w>-900.)e*=smoothstep(0.,.55*R+.05,vP.y-uAb.w);float al=e*vB.a;vec3 c=vB.rgb*E*mix(.70,1.08,m);c=voile(c,vP);o=vec4(c*al,al);}`;
// traits : tirs, câbles, faisceaux, éclairs, vent ; un ruban face à la caméra entre deux points
const N_TRAIT = TETE + EPOQUE_ + `layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in vec4 aC;layout(location=3) in vec4 aD;out vec2 vU;out vec4 vC;out vec3 vP;flat out vec4 vD;out float vL;
void main(){vec2 c=vec2(gl_VertexID>>1,(gl_VertexID&1)*2-1);vec3 d=aB.xyz-aA.xyz;float l=length(d);d/=max(l,1e-5);vec3 p=mix(aA.xyz,aB.xyz,c.x);float w=mix(aA.w,aB.w,c.x);vec3 v=normalize(uCam.xyz-p),s=normalize(cross(d,v)+1e-6);float bout=aD.x<1.5&&aD.x>.5?1.:0.;p+=d*(c.x*2.-1.)*w*bout;float dis=length(uCam.xyz-p);float mn=aD.w*dis;float k=w<mn?w/mn:1.;w=max(w,mn);p+=s*c.y*w;vU=vec2(c.x,c.y);vL=(l+2.*w*bout)/max(w,1e-4);vC=aC;vC.a*=k;vP=p;vD=aD;gl_Position=uV*vec4(p,1.);}`;
const F_TRAIT = TETE + EPOQUE_ + `in vec2 vU;in vec4 vC;in vec3 vP;flat in vec4 vD;in float vL;out vec4 o;
void main(){if(cache(vP))discard;float y=abs(vU.y),x=vU.x,T=vD.x;vec3 c=vC.rgb;float a=vC.a;
if(T<.5){a*=(1.-y*y)*(1.-y*y);if(vD.y>0.)a*=smoothstep(0.,.25,x)*smoothstep(1.,.6,x);o=vec4(c*a,a*(1.-vD.z));}
else if(T<1.5){float h=max(abs(x*vL-vL*.5)-vL*.5+1.,0.),r=sqrt(h*h+y*y);if(r>1.)discard;float k=smoothstep(.74,.60,r),q=smoothstep(.42,.05,r);vec3 b=mix(c*.10,c*1.25,k);b=mix(b,vec3(1.45),q*.75);float al=a*smoothstep(1.,.90,r);o=vec4(b*al,al);}
else if(T<2.5){float g=(1.-y*y);g*=g;float n=texture(uGrain,vP.xz*.035+vec2(vP.y*.03,uCam.w*.01)).a;a*=g*pw(sat(1.-x),1.25)*smoothstep(0.,.02,x)*(.55+.9*n)*smoothstep(1.,10.,length(vP-uCam.xyz));o=vec4(c*a,0.);}
else if(T<3.5){float k=exp(-y*y*26.),q=exp(-y*y*2.6)*(1.-y);o=vec4((vec3(1.7,1.75,1.9)*k+c*q*.55)*a,0.);}
else if(T>4.5){float k=smoothstep(.80,.18,y);a*=smoothstep(1.,.72,y)*smoothstep(0.,.55,x)*smoothstep(1.,.97,x);o=vec4(mix(c*vec3(.16,.36,.52),c*1.35+.22,k)*a,a);}
else{float s=sqrt(max(1.-y*y,0.));a*=smoothstep(1.,.8,y);o=vec4(voile(c*(.35+.75*s)*(uAh.rgb+uSolC.rgb*.6),vP)*a,a);}}`;
// mer de nuages : la nappe suit la courbure de l'horizon ; le regard entre dans son relief et s'arrête sur la première bouffée
const N_NUEES = TETE + EPOQUE_ + `uniform mat4 uI;out vec3 vD;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vec4 h=uI*vec4(p,1.,1.);vD=h.xyz/h.w-uCam.xyz;gl_Position=vec4(p,.5,1.);}`;
const F_NUEES = TETE + EPOQUE_ + `in vec3 vD;out vec4 o;uniform sampler2D uNuee;
const vec3 SC=vec3(.0215,.064,.19),PO=vec3(.67,.26,.07);
float ondes(vec2 p){return textureLod(uGrain,p*.0052,1.).a;}
float haut(vec2 p,vec3 l){float L=ondes(p);return (PO.x*textureLod(uNuee,p*SC.x,l.x).r+PO.y*textureLod(uNuee,p.yx*SC.y+.3,l.y).r+PO.z*textureLod(uNuee,p*SC.z+.6,l.z).r)*(.40+.60*smoothstep(.30,.68,L))+.34*(L-.5);}
void main(){vec3 d=normalize(vD);float px=length(fwidth(d)),k=max(uDi.x,1e-6),dh=max(dot(d.xz,d.xz),1e-6),h0=uCam.y-uAb.w,q=d.y*d.y-4.*k*dh*h0;if(d.y>=0.||q<0.)discard;
float T=uDk.x,s=2.*h0/(-d.y+sqrt(q)),v=max(-(d.y+2.*k*s*dh),.03),ds=min(T/(v*15.),uDk.y*1.),de=0.,D=0.;vec2 of=vec2(0.,uDi.z);vec3 p=uCam.xyz+d*s,l=max(vec3(0.),log2(256.*SC*px*s/sqrt(v))),lm=max(l,log2(256.*SC*ds*.5));
for(int i=0;i<20;i++){p=uCam.xyz+d*s;vec2 r=p.xz-uCam.xz;de=uAb.w-k*dot(r,r)-p.y;D=T*(1.-haut(p.xz-of,lm));if(de>=D)break;s+=ds;}
for(int i=0;i<6;i++){ds*=.5;s+=de<D?ds:-ds;p=uCam.xyz+d*s;vec2 r=p.xz-uCam.xz;de=uAb.w-k*dot(r,r)-p.y;D=T*(1.-haut(p.xz-of,lm));}
if(cache(p))discard;vec2 u=p.xz-of;float h=haut(u,l);vec4 a=textureLod(uNuee,u*SC.x,l.x),b=textureLod(uNuee,u.yx*SC.y+.3,l.y),c3=textureLod(uNuee,u*SC.z+.6,l.z);vec2 g=(a.gb-.5)*1.9+(b.bg-.5)*1.1+(c3.gb-.5)*.45;vec3 N=normalize(vec3(g.x,.82,g.y));
float sh=1.,y=max(uSol.y,.10);vec2 L=uSol.xz/y;for(int i=1;i<6;i++){float e=T*(1.02-h)*float(i*i)*.04+.03;sh=min(sh,1.-sat(((haut(u+L*e,l+.5)-h)*T-e)*uDk.z));}
float nl=dot(N,uSol.xyz),w=sat(nl*.58+.42),cr=mix(.42,1.06,sat(h*1.25))*(.62+.76*a.a),bk=pw(sat(dot(d,uSol.xyz)),5.),so=ombre(p,vec3(0.,1.,0.));vec3 E=mix(uAb.rgb,uAh.rgb,N.y*.5+.5)*cr+uSolC.rgb*(w*w*mix(.16,1.,sh*so)+.30*bk*(1.-w)*sh);
vec2 q2=p.xz-uDj.xy;E+=vec3(.55,.78,1.35)*uDj.z*exp(-dot(q2,q2)/(uDj.w*uDj.w+.01))*(.35+.65*sat(N.y));vec3 c=vec3(.92,.94,.97)*E;c=mix(c,uAb.rgb*uDk.w,smoothstep(.20,.03,h)*.75);
vec4 cl=uV*vec4(p,1.);gl_FragDepth=clamp(cl.z/cl.w*.5+.5,0.,.9999);o=vec4(voile(c,p),1.);}`;
// l'ouverture : un liseré froid et l'onde laissée par le passage de l'avion
const N_MEMB = TETE + EPOQUE_ + `uniform vec3 uCx,uCy;out vec2 vU;out vec3 vP;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=c*1.06;vP=uPc.xyz+(uCx*vU.x+uCy*vU.y)*uPc.w;gl_Position=uV*vec4(vP,1.);}`;
const F_MEMB = TETE + EPOQUE_ + `in vec2 vU;in vec3 vP;out vec4 o;uniform vec4 uOnde,uCoulM;
void main(){float r=length(vU);if(r>1.03)discard;float a=atan(vU.y,vU.x),n=texture(uGrain,vec2(a*.16,r*.35-uCam.w*.05)).a,l=pw(sat(r),14.)*(.55+.8*n)+.10*pw(sat(r),3.)*n;float R=length(vU-uOnde.xy),w=exp(-ca((R-uOnde.z)/.055))+.5*exp(-ca((R-uOnde.z*.72)/.04));l+=w*uOnde.w;l*=uCoulM.a*smoothstep(1.03,.985,r);o=vec4(uCoulM.rgb*l,0.);}`;
const hex = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return v.map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4) };
/** Couleur à donner pour que l'écran montre exactement c, après la courbe de tons du moteur. */
const exact = c => { const h = Math.max(...c); if (h > .76) { const p = Math.min(1.18, .0576 / Math.max(1e-3, 1 - h) + .52), g = 1 - 1 / (.15 * (p - h) + 1); c = c.map(v => Math.max(0, (v - h * g) / (1 - g)) * p / h) } const n = Math.min(...c), k = (n < .04 ? .4 * Math.sqrt(n) : n + .04) - n; return c.map(v => v + k) };
const ec = h => exact(hex(h)), mul3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const NV = 340, NT = 420, sab = x => x * x * (3 - 2 * x), bosse = (a, b, c, d, x) => lisse(a, b, x) * lisse(d, c, x);
/** Tuile de bruit de 256 points, répétée : R grain fin, G cellules, B crêtes, A nuage. */
function grain(g) {
  const n = 256, D = new Uint8Array(n * n * 4), r = hasard(5), T = Float32Array.from({ length: 4096 }, r);
  const b = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const i0 = i % p, i1 = (i + 1) % p, j0 = j % p * 179 + o, j1 = (j + 1) % p * 179 + o, a = T[i0 * 73 + j0 & 4095], c = T[i1 * 73 + j0 & 4095], d = T[i0 * 73 + j1 & 4095], e = T[i1 * 73 + j1 & 4095]; return a + (c - a) * u + (d - a) * v + (a - c - d + e) * u * v };
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) { const u = x / n, v = y / n; let a = 0, w = .5, f = 5, c = 0; for (let i = 0; i < 5; i++) { const q = b(u * f, v * f, f, i * 29 + 3); a += w * q; c += w * (1 - Math.abs(2 * q - 1)); w *= .52; f *= 2 } D[k] = 255 * (b(u * 96, v * 96, 96, 11) * .6 + b(u * 40, v * 40, 40, 47) * .4); D[k + 1] = 255 * b(u * 16, v * 16, 16, 91); D[k + 2] = 255 * borne(c); D[k + 3] = 255 * borne(.5 + (a - .48) * 1.9) }
  const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, D); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return t
}
/** Tuile de bouffées : des boules de toutes tailles, vues de dessus. R hauteur, G et B pente, A relief local (creux sombres, bosses claires). */
function bouffees(g) {
  const n = 256, H = new Float32Array(n * n), X = new Float32Array(n * n), Z = new Float32Array(n * n), r = hasard(77), D = new Uint8Array(n * n * 4);
  const pose = (cx, cz, R, z0) => { const a = Math.ceil(R), ix = Math.round(cx), iz = Math.round(cz); for (let j = -a; j <= a; j++) for (let i = -a; i <= a; i++) { const dx = ix + i - cx, dz = iz + j - cz, q = R * R - dx * dx - dz * dz; if (q <= 0) continue; const h = z0 + Math.sqrt(q), k = ((iz + j) & 255) * n + ((ix + i) & 255); if (h > H[k]) { H[k] = h; X[k] = dx / R; Z[k] = dz / R } } };
  for (let i = 0; i < 95; i++) pose(r() * n, r() * n, 17 + 27 * r(), -12 * r()); for (const [nb, a, b] of [[260, 9, 9], [900, 4, 5], [1700, 2, 2.2]]) for (let i = 0; i < nb; i++) { const x = r() * n, y = r() * n, R = a + b * r(); pose(x, y, R, H[(y | 0) * n + (x | 0)] - R * .62) }
  let m = 0; for (const h of H) m = Math.max(m, h); const B = new Float32Array(n * n), C = new Float32Array(n * n), w = 9; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0; for (let i = -w; i <= w; i++) a += H[y * n + ((x + i) & 255)]; B[y * n + x] = a / (2 * w + 1) } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0; for (let i = -w; i <= w; i++) a += B[((y + i) & 255) * n + x]; C[y * n + x] = a / (2 * w + 1) }
  for (let k = 0; k < n * n; k++) { D[k * 4] = 255 * H[k] / m; D[k * 4 + 1] = 127.5 + 127 * X[k]; D[k * 4 + 2] = 127.5 + 127 * Z[k]; D[k * 4 + 3] = 255 * borne(.5 + (H[k] - C[k]) * .035) }
  const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, D); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return t
}
/** Copies d'un modèle cuit, dans mon propre tampon : le moteur ne les voit pas. */
/** Géométrie d'une pièce et ses copies, lues dans le tampon b : place et taille, orientation, teinte, numéro. */
const PAS = 13, copies = (g, o, nb) => { g.bindVertexArray(o.a); const v = g.getVertexAttrib(0, g.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING), i = g.getParameter(g.ELEMENT_ARRAY_BUFFER_BINDING), a = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, v); const f = (i, n, t, d) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, t, true, 20, d) }; f(0, 3, g.SHORT, 0); g.enableVertexAttribArray(1); g.vertexAttribIPointer(1, 2, g.UNSIGNED_BYTE, 20, 6); f(2, 2, g.BYTE, 8); f(3, 2, g.UNSIGNED_BYTE, 10); f(4, 4, g.UNSIGNED_BYTE, 12); f(5, 4, g.UNSIGNED_BYTE, 16); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, i); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, nb * PAS * 4, g.DYNAMIC_DRAW); for (let k = 0; k < 4; k++) { g.enableVertexAttribArray(6 + k); g.vertexAttribPointer(6 + k, k < 3 ? 4 : 1, g.FLOAT, false, PAS * 4, k * 16); g.vertexAttribDivisor(6 + k, 1) } g.bindVertexArray(null); return { a, b } };
/** La copie i du lot l peut-elle se voir ? Il faut qu'elle touche la pyramide de vue, et qu'elle ne soit pas tout entière derrière l'ouverture de l'anneau (plans np à nc). */
const voit = (l, T, i) => {
  const { P, np, nc, cam, k } = T, D = l.D, o = i * PAS, x = D[o], R = D[o + 3] * l.o.ech * 2, z = l.L > 0 ? mod(D[o + 2] + (l.def || 0), l.L) - l.L + l.zn : D[o + 2]; let y = D[o + 1], q = 0; if (k) { const a = x - cam[0], b = z - cam[2]; y -= (a * a + b * b) * k }
  for (; q < np; q += 4) if (P[q] * x + P[q + 1] * y + P[q + 2] * z + P[q + 3] < -R) return false;
  for (; q < nc; q += 4) if (P[q] * x + P[q + 1] * y + P[q + 2] * z + P[q + 3] < R) return true; return nc === np
}, AUCUNE = { n: 0 };
/** Les copies d'un lot qui peuvent se voir dans une passe (l'image, ou une carte d'ombre). */
class Choix {
  constructor(l) { Object.assign(this, copies(l.g, l.o, l.max)); this.D = new Float32Array(l.max * PAS); this.ids = new Uint16Array(l.max); this.n = -1; this.vu = -1 }
  /** T : plans (intérieur positif), œil et courbure du monde. Le tampon n'est renvoyé que si la liste ou le lot a changé. */
  trie(l, T) {
    const { n, D } = l, I = this.ids; let m = 0, neuf = this.vu !== l.tour;
    for (let i = 0; i < n; i++) if (voit(l, T, i)) { if (I[m] !== i) { I[m] = i; neuf = true } m++ }
    if (neuf || m !== this.n) { const E = this.D, g = l.g; for (let i = 0; i < m; i++) { const a = I[i] * PAS, b = i * PAS; for (let q = 0; q < PAS; q++) E[b + q] = D[a + q] } if (m) { g.bindBuffer(g.ARRAY_BUFFER, this.b); g.bufferSubData(g.ARRAY_BUFFER, 0, E, 0, m * PAS) } this.n = m; this.vu = l.tour } return this
  }
}
/** Pyramide de vue d'une matrice (min : -1 pour l'image, 0 pour une carte d'ombre). Avec l'anneau : mode 2, on regarde par l'ouverture ; mode 1, elle cache ce qui est derrière elle. */
function plans(M, min, cam, courbe, porte, mode) {
  const P = new Float32Array(56); let np = 0; const met = (a, b, c, d) => { const l = Math.hypot(a, b, c) || 1; P[np++] = a / l; P[np++] = b / l; P[np++] = c / l; P[np++] = d / l }; for (let i = 0; i < 3; i++) { met(M[i] - min * M[3], M[i + 4] - min * M[7], M[i + 8] - min * M[11], M[i + 12] - min * M[15]); if (i < 2) met(M[3] - M[i], M[7] - M[i + 4], M[11] - M[i + 8], M[15] - M[i + 12]) }
  const vue = np; if (porte && mode) { const { c, n } = porte, r = porte.r * (mode === 2 ? 1.1 : .985), v = V.sub(c, cam), h = V.dot(v, n); if (Math.abs(h) > .02) { const s = Math.sign(h), a = Math.abs(n[1]) > .9 ? [1, 0, 0] : V.norm(V.cross([0, 1, 0], n)), b = V.cross(n, a), T = i => V.add(v, V.add(V.mul(a, cos(i * TAU / 8) * r), V.mul(b, sin(i * TAU / 8) * r))); met(n[0] * s, n[1] * s, n[2] * s, -V.dot(n, c) * s); for (let i = 0; i < 8; i++) { let q = V.cross(T(i), T(i + 1)); if (V.dot(q, v) < 0) q = V.mul(q, -1); met(q[0], q[1], q[2], -V.dot(q, cam)) } } }
  return { P, np: mode === 1 ? vue : np, nc: np, cam, k: courbe }
}
class Lot {
  constructor(g, o, max, opt = {}) {
    this.g = g; this.o = o; this.max = max; this.n = this.tour = 0; this.D = new Float32Array(max * PAS); this.ge = [opt.genre || 0, opt.facettes || 0, opt.contre || 0, opt.lustre ?? 1]; this.ombre = opt.ombre !== false; /* cache : ne se voit pas, ne sert qu'à l'ombre */ this.cache = !!opt.cache; this.L = opt.bande || 0; this.zn = opt.zn ?? 16; this.k = opt.vitesse ?? 1; this.mat = opt.matiere || 0; this.an = [0, 0, 0, opt.force ?? 1]; this.li = [0, 0, 0, 0]; this.sale = true; this.c = [null, null]; Object.assign(this, copies(g, o, max))
  }
  /** Remplacé par la scène : ce qui naît pendant le dessin doit lui appartenir, sinon elle le laisse derrière elle. */
  nait(f) { return f() }
  zero() { this.n = 0; return this }
  /** Copie : position, échelle, quaternion, teinte, lumière propre (ou −2 : teinte = livrée). */
  met(x, y, z, s = 1, q, c, e = 0) { if (this.n >= this.max || s <= 0) return; const D = this.D, i = this.n++, k = i * PAS; D[k] = x; D[k + 1] = y; D[k + 2] = z; D[k + 3] = s; if (q) { D[k + 4] = q[0]; D[k + 5] = q[1]; D[k + 6] = q[2]; D[k + 7] = q[3] } else { D[k + 4] = D[k + 5] = D[k + 6] = 0; D[k + 7] = 1 } if (c) { D[k + 8] = c[0]; D[k + 9] = c[1]; D[k + 10] = c[2] } else D[k + 8] = D[k + 9] = D[k + 10] = 1; D[k + 11] = e; D[k + 12] = i; this.tour++; this.sale = true }
  envoie() { if (!this.sale || !this.n) return; const g = this.g; g.bindBuffer(g.ARRAY_BUFFER, this.b); g.bufferSubData(g.ARRAY_BUFFER, 0, this.D, 0, this.n * PAS); this.sale = false }
  /** Ce qu'il faut dessiner dans la passe p : tout, ou les seules copies visibles quand le lot en vaut la peine. */
  pour(p, T) { if (T && this.n * this.o.tri > 800 && !this.an[0]) { if (this.n > 4) return (this.c[p] || (this.c[p] = this.nait(() => new Choix(this)))).trie(this, T); let i = 0; while (i < this.n && !voit(this, T, i)) i++; if (i === this.n) return AUCUNE } this.envoie(); return this }
}
/** Un monde affiché : son époque, ses uniformes, ses volutes et ses traits. */
class Monde {
  constructor(g) { this.g = g; this.i = -1; this.U = new Float32Array(88); this.u = g.createBuffer(); g.bindBuffer(g.UNIFORM_BUFFER, this.u); g.bufferData(g.UNIFORM_BUFFER, this.U.byteLength, g.DYNAMIC_DRAW); this.V = new Float32Array(NV * 12); this.VT = new Float32Array(NV * 12); this.nv = 0; this.T = new Float32Array(NT * 16); this.nt = 0; this.ord = new Uint16Array(NV); this.prof = new Float32Array(NV); this.astre = [0, 0, 0, 0]; this.iles = new Float32Array(40); this.G = 0; this.def = 0; this.a = 0 }
  /** Volute : centre, rayon, couleur, opacité, graine, genre (1 fumée, 0 lueur vive, .3 lueur large), aplatissement. */
  volute(x, y, z, r, c, k, gr = .5, genre = 1, plat = 1) { if (this.nv >= NV || k <= .003 || r <= 0) return; const D = this.V, o = this.nv++ * 12; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = r; D[o + 4] = c[0]; D[o + 5] = c[1]; D[o + 6] = c[2]; D[o + 7] = k; D[o + 8] = gr; D[o + 9] = genre; D[o + 10] = plat; D[o + 11] = 0 }
  /** Trait : genre 0 filet doux, 1 projectile cerné, 2 faisceau, 3 éclair, 4 câble ; mini = largeur minimale à l'écran. */
  trait(ax, ay, az, wa, bx, by, bz, wb, c, k, genre = 0, fondu = 0, ajoute = 1, mini = .0011) { if (this.nt >= NT || k <= .003) return; const D = this.T, o = this.nt++ * 16; D[o] = ax; D[o + 1] = ay; D[o + 2] = az; D[o + 3] = wa; D[o + 4] = bx; D[o + 5] = by; D[o + 6] = bz; D[o + 7] = wb; D[o + 8] = c[0]; D[o + 9] = c[1]; D[o + 10] = c[2]; D[o + 11] = k; D[o + 12] = genre; D[o + 13] = fondu; D[o + 14] = ajoute; D[o + 15] = mini }
}
const CARTE = 1536, FROID = [.62, .91, 1], TIR_NOUS = [.62, .91, 1], TIR_MAGENTA = hex('#FF3D9A'), TIR_AMBRE = hex('#FFB000');
/** Programmes, tampons et ordre du dessin. Le moteur du site n'est pas modifié : cette scène remplace ses propres étapes de dessin. */
function scenographe(s, m) {
  const g = m.g, n = s.j.notes, P = {}, prog = (nom, a, b) => { const o = m.prog('barrier_' + nom, a, b), k = g.getUniformBlockIndex(o.p, 'Ep'); if (k !== g.INVALID_INDEX) g.uniformBlockBinding(o.p, k, 1); g.useProgram(o.p); if (o.u.uOmbre) g.uniform1i(o.u.uOmbre, 4); if (o.u.uGrain) g.uniform1i(o.u.uGrain, 5); if (o.u.uNuee) g.uniform1i(o.u.uNuee, 6); return P[nom] = o };
  prog('objet', N_OBJET, F_OBJET); prog('ombre', N_OMBRE, F_OMBRE); prog('ciel', N_CIEL_, F_CIEL_); prog('volute', N_VOLUTE, F_VOLUTE); prog('trait', N_TRAIT, F_TRAIT); prog('membrane', N_MEMB, F_MEMB); prog('nuees', N_NUEES, F_NUEES);
  // la galerie, percée quand la porte s'ouvre : mêmes nuanceurs que le moteur, plus l'essai du disque
  const src = nom => { m.use(nom); const L = g.getAttachedShaders(m.progs[nom].p), v = L.find(o => g.getShaderParameter(o, g.SHADER_TYPE) === g.VERTEX_SHADER); return [g.getShaderSource(v), g.getShaderSource(L.find(o => o !== v))] }, TROU = 'uniform vec4 uTrou,uTrouN;void main(){if(uTrou.w>0.){vec3 d=vS-uCam;float k=dot(d,uTrouN.xyz),h=dot(uTrou.xyz-uCam,uTrouN.xyz),s=h/(abs(k)<1e-6?1e-6:k);if(s>0.&&s<1.){vec3 q=uCam+d*s-uTrou.xyz;if(dot(q,q)<uTrou.w*uTrou.w)discard;}}';
  for (const k of ['cuit', 'inst']) { const [v, f] = src(k); if (!f.includes('void main(){')) throw new Error('motif absent'); m.prog('barrier_' + k, v, f.replace('void main(){', TROU)); P[k] = m.progs['barrier_' + k] }
  const vv = (nb, stride) => { const a = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, nb * stride * 4, g.DYNAMIC_DRAW); for (let i = 0; i < stride / 4; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, stride * 4, i * 16); g.vertexAttribDivisor(i, 1) } g.bindVertexArray(null); return { a, b } }, VV = vv(NV, 12), VT = vv(NT, 16);
  const carte = () => { const o = m.ombre(CARTE); g.bindTexture(g.TEXTURE_2D, o.t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL]]) g.texParameteri(g.TEXTURE_2D, k, v); return o };
  /** Le moteur ne note ce qu'une scène crée que pendant son animation : ce qui naît plus tard, au dessin, passe par ici pour être rendu avec elle. */
  const nait = f => { const q = m.pour; m.pour = s; try { return f() } finally { m.pour = q } };
  const O = V.add(n.c, V.mul([cosd(n.phi), 0, sind(n.phi)], -n.recul)), M = M4.trs(O[0], O[1], O[2], 90 - n.phi, 0, 0, 1), Mi = M4.inv(M), vers = p => M4.pt(Mi, p), R = { g, s, m, n, P, M, Mi, vers, grain: grain(g), bouf: bouffees(g), cartes: [carte(), carte()], W: [new Monde(g), new Monde(g)], anneau: new Monde(g), E: [], lot: (nom, max, opt) => Object.assign(new Lot(g, s.inst[nom], max, opt), { nait }), nait };
  R.boite = E => { const d = E.solD, B = E.boite, c = [(B[0] + B[1]) / 2, (B[2] + B[3]) / 2, (B[4] + B[5]) / 2], v = M4.regard(V.add(c, V.mul(d, 80)), c, [0, 1, 0]), b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (const x of [B[0], B[1]]) for (const y of [B[2], B[3]]) for (const z of [B[4], B[5]]) { const p = M4.pt(v, [x, y, z]); for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], p[k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], p[k]) } } const o = M4.mul(M4.ortho(b[0], b[1], b[2], b[3], -b[5] - 12, -b[4] + 1), v), h = M4.un(); h[0] = h[5] = h[10] = h[12] = h[13] = h[14] = .5; return M4.mul(h, o) };
  /** Uniformes d'un monde pour cette image. */
  R.remplit = (W, vpm, cam, porte, mode, t) => { W.vue = plans(vpm, -1, cam, W.E.courbe || 0, porte, mode); const E = W.E, U = W.U, a4 = (o, v, w) => { U[o] = v[0]; U[o + 1] = v[1]; U[o + 2] = v[2]; U[o + 3] = w }; U.set(vpm, 0); U.set(E.mO, 16); a4(32, cam, t); a4(36, E.solD, 0); a4(40, E.solC, E.ombre); a4(44, W.haut, E.kh); a4(48, W.bas, E.etoiles || 0); a4(52, E.lueur, E.pl); a4(56, E.ah, 0); a4(60, E.ab, W.G); U.set(E.brume, 64); if (porte) { a4(68, porte.c, porte.r); a4(72, porte.n, mode) } else a4(72, [0, 0, 1], 0); U[76] = E.courbe || 0; U[77] = W.a; U[78] = W.def; { const h = E.nuees ? 2 * Math.sqrt(Math.max(0, E.courbe * (cam[1] - W.G))) : 0; U[79] = h / Math.sqrt(1 + h * h) } if (E.dj) U.set(E.dj, 80); U.set(E.dk || [.05, 1.2, 1, 60], 84); g.bindBuffer(g.UNIFORM_BUFFER, W.u); g.bufferSubData(g.UNIFORM_BUFFER, 0, U) };
  R.lots = (L, libre, E, vue) => { const o = P.objet, u = o.u, F = E && E.phares; g.useProgram(o.p); g.uniform1f(u.uLibre, libre ? 1 : 0); g.uniform1i(u.uNF, F ? F.n : 0); if (F) { g.uniform4fv(u.uFaA, F.a); g.uniform4fv(u.uFaB, F.b) } if (E && E.taches) g.uniform4fv(u.uTa, E.taches); for (const l of L) { if (!l.n || l.cache) continue; const v = l.pour(0, vue); if (!v.n) continue; const f = l.ge[0] === 4; if (f) { g.enable(g.SAMPLE_ALPHA_TO_COVERAGE); g.colorMask(true, true, true, false) } g.uniform1f(u.uEch, l.o.ech); g.uniform4f(u.uBo, l.L, l.zn, l.def || 0, l.mat); g.uniform4fv(u.uGe, l.ge); g.uniform4fv(u.uLi, l.li); g.uniform4fv(u.uAn, l.an); g.bindVertexArray(v.a); g.drawElementsInstanced(g.TRIANGLES, l.o.tri * 3, l.o.type, 0, v.n); R.tri += l.o.tri * v.n; if (f) { g.disable(g.SAMPLE_ALPHA_TO_COVERAGE); g.colorMask(true, true, true, true) } } };
  R.lie = (W, k) => { g.bindBufferBase(g.UNIFORM_BUFFER, 1, W.u); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, R.cartes[k].t); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, R.grain); g.activeTexture(g.TEXTURE0) };
  R.carte = (W, k) => { const o = R.cartes[k]; g.bindFramebuffer(g.FRAMEBUFFER, o.f); g.viewport(0, 0, o.n, o.n); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.CULL_FACE); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.6, 3); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); g.bindBufferBase(g.UNIFORM_BUFFER, 1, W.u); g.useProgram(P.ombre.p); const u = P.ombre.u; const vue = plans(W.E.mO, 0, W.U.subarray(32, 35), W.E.courbe || 0); for (const l of W.E.lots) { if (!l.n || !l.ombre) continue; const v = l.pour(1, vue); if (!v.n) continue; g.uniform1f(u.uEch, l.o.ech); g.uniform4f(u.uBo, l.L, l.zn, l.def || 0, l.mat); g.uniform4fv(u.uAn, l.an); g.bindVertexArray(v.a); g.drawElementsInstanced(g.TRIANGLES, l.o.tri * 3, l.o.type, 0, v.n) } g.disable(g.POLYGON_OFFSET_FILL); g.bindVertexArray(null) };
  R.monde = (W, k, vpi) => { R.lie(W, k); const E = W.E; R.lots(E.lots, false, E, W.vue); if (E.nuees) { const u = P.nuees.u; g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, R.bouf); g.activeTexture(g.TEXTURE0); g.useProgram(P.nuees.p); g.uniformMatrix4fv(u.uI, false, vpi); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLES, 0, 3) } if (E.eau) { const o = R.eau(E), u = o.u; g.useProgram(o.p); if (u.uIles) g.uniform4fv(u.uIles, W.iles); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) } const u = P.ciel.u; g.useProgram(P.ciel.p); g.uniformMatrix4fv(u.uI, false, vpi); const q = E.astre || [0, 0]; g.uniform4f(u.uAstre, q[0], q[1], 0, 0); if (u.uGenre) g.uniform1f(u.uGenre, E.genreCiel || 0); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLES, 0, 3) };
  R.eau = E => { const nom = 'eau' + E.i; return P[nom] || prog(nom, N_EAU, F_EAU(E.eau)) };
  /** Ce qui est transparent : volutes triées du fond vers l'avant, puis les traits. */
  R.voiles = (W, k, X, Y) => {
    R.lie(W, k); const N = W.nv, U = W.U, V_ = W.V; if (N) { const c0 = X[1] * Y[2] - X[2] * Y[1], c1 = X[2] * Y[0] - X[0] * Y[2], c2 = X[0] * Y[1] - X[1] * Y[0], pr = W.prof, or = W.ord; for (let i = 0; i < N; i++) { pr[i] = V_[i * 12] * c0 + V_[i * 12 + 1] * c1 + V_[i * 12 + 2] * c2; or[i] = i } const L = or.subarray(0, N); L.sort((a, b) => pr[a] - pr[b]); for (let i = 0; i < N; i++) { const a = L[i] * 12, b = i * 12; for (let q = 0; q < 12; q++) W.VT[b + q] = V_[a + q] } g.bindVertexArray(VV.a); g.bindBuffer(g.ARRAY_BUFFER, VV.b); g.bufferSubData(g.ARRAY_BUFFER, 0, W.VT, 0, N * 12); const u = P.volute.u; g.useProgram(P.volute.p); g.uniform3f(u.uX, X[0], X[1], X[2]); g.uniform3f(u.uY, Y[0], Y[1], Y[2]); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, N) }
    if (W.nt) { g.bindVertexArray(VT.a); g.bindBuffer(g.ARRAY_BUFFER, VT.b); g.bufferSubData(g.ARRAY_BUFFER, 0, W.T, 0, W.nt * 16); g.useProgram(P.trait.p); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, W.nt) }
  };
  R.membrane = (W, p, onde, coul) => { const u = P.membrane.u; g.useProgram(P.membrane.p); g.bindBufferBase(g.UNIFORM_BUFFER, 1, W.u); const a = Math.abs(p.n[1]) > .9 ? [1, 0, 0] : V.norm(V.cross([0, 1, 0], p.n)), b = V.cross(p.n, a); g.uniform3f(u.uCx, a[0], a[1], a[2]); g.uniform3f(u.uCy, b[0], b[1], b[2]); g.uniform4fv(u.uOnde, onde); g.uniform4fv(u.uCoulM, coul); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) };
  return R
}
const cosd = x => Math.cos(x * RAD), sind = x => Math.sin(x * RAD);
// ------------------------------------------------------------------ ce qui sert à toutes les époques
const GENS = ['#ee7d66', '#e3a75c', '#4fb3b8', '#c5d8e6', '#7f9fb8', '#cf6440', '#141a2c', '#a4c8c0', '#2b4a7a', '#070a14', '#a7a8ad', '#0c0518'].map(ec); GENS.push(ec('#ee7d66'));
const dirSol = (az, el) => [sind(az) * cosd(el), sind(el), -cosd(az) * cosd(el)], BLANC = [1, 1, 1], q0 = [0, 0, 0, 1], LIV = -2, cyc = (t, P, d = 0) => mod(t / P + d, 1), LB = 48, EPOQUES = [];
/** Modules d'un sol qui se répète : le plus proche en détail, les lointains en version légère. */
function bande(pres, loin, L, n, def, zn, seuil, y = 0, x = 0) { pres.zero(); loin && loin.zero(); for (let j = 0; j < n; j++) { const z = mod(def + j * L, n * L) - n * L + zn; (loin && z + L < seuil ? loin : pres).met(x, y, z, 1) } }
/** Position courante d'un objet posé en z sur une bande de longueur L qui défile de d. */
const passe = (z, d, L, zn = 12) => mod(z + d, L) - L + zn;
const tourne = (q, v) => { const a = V.cross(q, V.add(V.cross(q, v), V.mul(v, q[3]))); return V.add(v, V.mul(a, 2)) };
/** Tir : traceur qui part de A vers B, u de 0 à 1. */
function tir(W, A, B, u, l, w, c, k = 1) { if (u <= 0 || u >= 1 || k < .01) return; const d = V.sub(B, A), D = V.long(d), a = u * D, b = Math.min(D, a + l), p = V.add(A, V.mul(d, a / D)), q = V.add(A, V.mul(d, b / D)); const f = w < .03; if (!f && W.oe) { const r = Math.min(1, V.long(V.sub(p, W.oe)) / 9); w *= r } W.trait(p[0], p[1], p[2], w, q[0], q[1], q[2], w, c, k, f ? 5 : 1, 0, 0, f ? .0021 : .0018) }
/** Impact : une étincelle brève au point p, x = temps depuis le choc. */
function choc_(W, p, x, c, r = .3) { if (x <= 0 || x > .35) return; const k = exp(-x * 12); W.volute(p[0], p[1], p[2], r * (.4 + 3 * x), c, k, .5, 0); }
/** Suite d'instants [u, a, b, c…] : valeurs lissées, sans à-coup, à l'instant x. */
const trace = (K, x) => { let i = 0; const n = K.length; while (i < n - 2 && K[i + 1][0] < x) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], h = c[0] - b[0], u = borne((x - b[0]) / h), u2 = u * u, u3 = u2 * u, k0 = h / Math.max(1e-6, c[0] - a[0]), k1 = h / Math.max(1e-6, d[0] - b[0]), r = []; for (let j = 1; j < b.length; j++) r.push((2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * (c[j] - a[j]) * k0 + (3 * u2 - 2 * u3) * c[j] + (u3 - u2) * (d[j] - b[j]) * k1); return r };
const JET = [1.6, .80, .32], JETB = [.35, 1.0, 1.6];
/** L'avion du joueur : même pose pour les deux époques d'un passage, chacune a le sien. A = [lot, hélice, moyeux, livrée, échelle, tuyères] */
function pilote(E, v, t, W) {
  const [lot, hel, moyeu, livree, k = 1, jets] = E.avion, q = Q.yxz(v[5], v[4], v[3]); lot.zero().met(v[0], v[1], v[2], k, q, livree || BLANC, LIV); const loc = h => { const o = tourne(q, [h[0] * k, h[1] * k, h[2] * k]); return [v[0] + o[0], v[1] + o[1], v[2] + o[2]] };
  if (hel) { hel.zero(); for (const h of moyeu) { const o = loc(h); hel.met(o[0], o[1], o[2], k, Q.mul(q, Q.axe([0, 0, 1], t * 1375 + h[0] * 50)), BLANC, 0) } }
  if (jets && W) for (const [x, y, z, r, c] of jets) for (let j = 0; j < 4; j++) { const o = loc([x, y, z + .02 + j * r * .8]); W.volute(o[0], o[1], o[2], r * (1.25 - .2 * j) * k * (1 + .10 * sin(t * 43 + j * 2)), c, .85 - .16 * j, .5, 0) } return { q, loc }
}
/** Filet d'air : un trait qui s'efface vers l'arrière. */
function filet(W, p, d, l, w, c, k) { W.trait(p[0], p[1], p[2], w, p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l, w * .3, c, k, 0, 0, .6) }
/** Une machine qui se défait : n morceaux partent de o avec la vitesse v0, x = temps depuis le choc (réversible). */
function eclats(R, lots, o, x, n, g0, force = 3, ech = .34, v0 = [0, 0, 0], g = 5) { if (x <= 0) return; for (let j = 0; j < n; j++) { const a = R.al[(j * 7 + g0) % 400], b = a[0] * TAU, ph = a[1] * 1.6 - .6, r = Math.sqrt(1 - Math.min(1, ph * ph)), f = (1 - exp(-x * 1.8)) / 1.8 * force * (.45 + a[2]), k = ech * (.5 + a[3]) * lisse(0, .04, x); lots[j % lots.length].met(o[0] + cos(b) * r * f + v0[0] * x, o[1] + ph * f + v0[1] * x - g * x * x, o[2] + sin(b) * r * f + v0[2] * x, k, Q.mul(Q.axe([a[0] - .5, a[1] - .5, a[2] - .5], x * (200 + 380 * a[4])), a.q), BLANC, 0) } }
const fumees = (W, R, o, x, n, g0, c, r, mont = 1.2, v0 = [0, 0, 0]) => { if (x <= 0) return; for (let j = 0; j < n; j++) { const a = R.al[(j * 11 + g0) % 400], y = x - a[0] * .25; if (y <= 0) continue; const f = (1 - exp(-y * 3)) * r * 1.6, b = a[1] * TAU; W.volute(o[0] + cos(b) * f * a[2] + v0[0] * y, o[1] + (a[3] - .3) * f + mont * y + v0[1] * y, o[2] + sin(b) * f * a[2] + v0[2] * y, r * (.35 + 1.1 * (1 - exp(-y * 2.2))) * (.6 + .7 * a[4]), c, .8 * lisse(0, .05, y) * exp(-y * 1.5), a[0]) } };
/** Une machine en vol sur une route datée : position, cap, roulis donné par la courbe. */
const vole = (route, u, r = 0, k = 3.2) => { const o = suit(route, u), o2 = suit(route, Math.min(route[route.length - 1][0], u + .02)), v = V.dot(V.cross(o.d, o2.d), [0, 1, 0]); return { p: o.p, d: o.d, q: quat(base(o.d, borne(-v * k * 8, -1.1, 1.1) + r * RAD)) } };
// ------------------------------------------------------------------ 1909 : le bocage à l'aube
const DEFILE = [[0, -9, 8.2, -92, 180, 0, 0], [.55, -5.5, 5.0, -34, 178, -4, 4], [.80, -4.2, 3.7, -13, 172, -5, 16], [1, -6.6, 4.4, 9, 150, 6, 40]];
EPOQUES[0] = {
  kh: 2.1, bas: ec('#ffcb92'), lueur: [.62, .30, .10], pl: 9, solD: dirSol(46, 19), solC: [2.35, 1.52, .92], ombre: .92, ah: [.47, .43, .66], ab: [.52, .40, .40], brume: [18, .0118, .97, .9], G: -5.6, v: 4.6, av: 27, astre: [.075, 1.5], boite: [-30, 30, -6.4, 3, -62, 9],
  monte(R) {
    const n = R.n, P = n.poses.bocage, G = this.G; this.sol = R.lot('bocage', 4, { matiere: 1, force: .5 }); this.loin = R.lot('bocage_loin', 4, { ombre: false, matiere: 1, force: .5 }); const T = ['chene', 'peuplier', 'maison', 'grange', 'meule'].map((k, i) => R.lot(k, P.filter(p => p[0] === i).length * 3, { bande: LB * 3, zn: 12, facettes: i < 2 ? 1 : 0 }));
    for (let j = 0; j < 3; j++) for (const p of P) T[p[0]].met(p[1], G + p[2], p[3] + j * LB, p[4], Q.yxz(p[5]), p[0] < 2 ? [.86 + .3 * mod(p[1] * 7.3, 1), .9 + .2 * mod(p[3] * 3.1, 1), .85] : BLANC);
    this.ballon = R.lot('ballon', 3); this.fort = R.lot('dirigeable', 1, { ombre: false }); this.mach = R.lot('machine0', 3); this.ec = [0, 1, 2, 3].map(i => R.lot('eclat' + i, 5, { facettes: 1 })); this.avion = [R.lot('avion0', 1), R.lot('helice0', 1), [[0, 0, -n.moyeu[0]]], hex('#2f6fb5')]; this.lots = [this.sol, this.loin, ...T, this.ballon, this.fort, this.mach, ...this.ec, this.avion[0], this.avion[1]]
  },
  vol: (a, t) => [-.50 + .16 * sin(t * .7), -.30 + .10 * sin(t * 1.1 + 1), 0, 5 * sin(t * .7 + .9), 1.5 * sin(t * 1.1), -3 * cos(t * .7)],
  vie(W, a, t, R) {
    const d = W.def, G = this.G, al = R.al, v = R.pose; bande(this.sol, this.loin, LB, 4, d, 10, -66, G);
    // ballons captifs : ils tirent sur leur câble, amarrés à un pré
    this.ballon.zero(); for (const [x, z, h, i] of [[9.6, 118, 6.9, 0], [-13.5, 62, 7.4, 1], [19, 22, 8.4, 2]]) { const zz = passe(z, d, 144, 10), b = .35 * sin(t * .5 + i * 2), y = G + h; this.ballon.met(x + b, y, zz, 1.15, Q.yxz(t * 4 + i * 90, 0, 3 * sin(t * .5 + i * 2 + .6)), BLANC, 0); W.trait(x + b, y - 2.4, zz, .02, x - .4, G + .1, zz + .5, .02, [.30, .22, .20], 1, 4) }
    // un feu de fanes au bout d'un champ
    for (const [x, z, k] of [[-7.5, 100, 1], [14, 40, .8]]) { const zz = passe(z, d, 144, 10); for (let i = 0; i < 13; i++) { const u = mod(t * .085 + i / 13, 1), b = al[i]; W.volute(x + u * 4.2 + .5 * sin(t * .4 + i) * u, G + .25 + 8.2 * Math.pow(u, .8), zz - u * 1.2, (.35 + 2.1 * u) * k, [.98, .86, .80], .62 * lisse(0, .06, u) * (1 - u) ** 1.3, b[0]) } }
    // la brume dort dans les creux
    for (let i = 0; i < 12; i++) { const b = al[i + 20], zz = passe(b[0] * 144 + i * 12, d, 144, 10); W.volute(-34 + 68 * b[1], G + .5, zz, 6 + 5 * b[2], [1.02, .86, .84], .20 * lisse(-132, -100, zz) * lisse(6, -8, zz), b[3], 1, .20) }
    // le dirigeable-forteresse, loin devant
    this.fort.zero().met(23 + 1.2 * sin(t * .05), 8.3 + .3 * sin(t * .3), -62 + 10 * a, 7.4, Q.yxz(-62, 0, 1.2 * sin(t * .4)), BLANC, 0);
    // la machine d'en face : elle serpente devant nous, penchée ; son siège est vide. Touchée, elle se défait et tombe
    this.mach.zero(); for (const l of this.ec) l.zero(); const w = t * .62, M = [2.15 + .70 * sin(w), 1.05 + .26 * sin(t * .93 + 1), -3.4 + .7 * sin(t * .41 + 2)], x = Math.max(0, a - .11) * 7; if (x < 1.6) { const p = [M[0] + .5 * x, M[1] - 3.6 * x * x, M[2] + 1.4 * x]; this.mach.met(p[0], p[1], p[2], 1.62, Q.yxz(188 + 14 * cos(w) + 70 * x, -21 + 5 * sin(t * .93) - 60 * x, 22 * sin(w) + 200 * x), BLANC, 0); fumees(W, R, p, x, 8, 30, [.44, .38, .38], .42, 1.4) } eclats(R, this.ec, M, x, 14, 25, 3.0, .30, [.4, .4, 1]); choc_(W, M, x * .4, [2.6, 1.7, .9], 1.3);
    // deux autres arrivent de face, tirent et passent au-dessus de nous
    for (let i = 0; i < 2; i++) { const u = mod(t / 8.6 + .2 + i * .5, 1), o = trace(DEFILE, u), s = i ? 1 : -1, px = i ? o[0] * -1.25 + 1.2 : o[0]; this.mach.met(px, o[1] + i * .5, o[2], 1.28, Q.yxz(o[3] * (i ? -1 : 1), o[4], o[5] * -s + 5 * sin(t * 1.3 + i)), BLANC, 0); const nez = [px, o[1] + i * .5, o[2] + 1]; for (let j = 0; j < 3; j++) { const u0 = .50 + j * .018, q = trace(DEFILE, u0), A = [i ? q[0] * -1.25 + 1.2 : q[0], q[1] + i * .5 - .1, q[2] + 1.2]; tir(W, A, [A[0] * .3 + (i ? 2.6 : -2.2), -1.8, 9], borne((u - u0) / .16), .5, .042, TIR_AMBRE) } }
    pilote(this, v, t, W); const vise = lisse(.01, .03, a) * lisse(.13, .11, a); for (let j = 0; j < 4; j++) { const y = cyc(t, 1.7) * 1.7 - (j >> 1) * .14, A = [v[0] + (j % 2 ? .16 : -.16), v[1] + .12, v[2] - 1], B = vise > .5 ? V.add(A, V.mul(V.sub(M, A), 4)) : [v[0] - 2.5, v[1] + 3.2, -44]; tir(W, A, B, borne(y / .9), 1.1, .016, TIR_NOUS, .85) }
  }
};
// ------------------------------------------------------------------ 1919 : la ligne du courrier, entre dunes et océan
const NUEES1 = [[1, 8.6, -1.0, 6, 1.0], [0, -12, -.6, 24, 1.05], [2, 15, 1.0, 44, 1.2], [1, -10, -2.6, 58, 1.0], [0, 10.4, -.8, 72, 1.0], [2, -9.5, 3.4, 88, .8], [0, 15, -1.0, 100, 1.25], [1, -8.2, -2.2, 112, .9], [2, 9.4, -3.6, 30, .8], [0, -24, 1.6, 20, 1.6], [1, 21, 3.4, 84, 1.5], [2, -19, 4.2, 104, 1.5], [0, 26, -2, 60, 1.6]], T1 = 3.4;
EPOQUES[1] = {
  kh: 1.9, bas: ec('#ffe0a6'), lueur: [.55, .34, .12], pl: 10, solD: dirSol(-40, 24), solC: [2.2, 1.58, .95], ombre: .9, ah: [.50, .47, .56], ab: [.50, .42, .40], brume: [24, .0098, .97, 0], G: -8, v: 5.2, av: 27, astre: [.07, 1.4], boite: [-30, 24, -9, 4, -60, 9], dk: [.10, 1.5, 1, 90],
  eau: `float w=.1309,sh=-9.+2.6*sin(p.y*w)+1.3*sin(2.*p.y*w+1.),dd=vP.x-sh;fond=mix(vec3(.30,.44,.34),mix(vec3(.075,.31,.36),vec3(.025,.125,.205),smoothstep(3.,15.,dd)),smoothstep(-.2,2.2,dd));float n=gr(p*.09+t*.01),v=fract(dd*.17+t*.10+n*.5);ec=smoothstep(.80,.95,v)*smoothstep(6.5,.4,dd)*step(-1.,dd)*smoothstep(.35,.6,n);ec=max(ec,smoothstep(.34,.0,abs(dd-.3*sin(t*.6+p.y*.4))-.05)*.9);ec=max(ec,.55*smoothstep(.80,.92,gr(p*vec2(.05,.12)+t*.012))*smoothstep(8.,20.,dd));ec*=.62+.6*gr(p*.7);`,
  monte(R) {
    const n = R.n; this.cote = R.lot('cote', 4, { facettes: 1, matiere: 1, force: .55 }); this.phare = R.lot('phare', 1); this.hangar = R.lot('hangar', 2); this.nu = [0, 1, 2].map(i => R.lot('cumulus' + i, 10, { genre: 1, matiere: 4 })); this.avion = [R.lot('avion1', 1), R.lot('helice1', 1), [[0, 0, -n.moyeu[1]]], hex('#2C6E60')]; this.poste = [R.lot('avion0', 1), R.lot('helice0', 1), [[0, 0, -n.moyeu[0]]], hex('#C9412A')]; this.pli = R.lot('pli', 2); this.sac = R.lot('sac', 1); this.c02 = R.lot('c02', 1, { facettes: 1 }); this.ec = [0, 1, 2, 3].map(i => R.lot('eclat' + i, 8, { facettes: 1 }));
    this.lots = [this.cote, this.phare, this.hangar, ...this.nu, this.avion[0], this.avion[1], this.poste[0], this.poste[1], this.pli, this.sac, this.c02, ...this.ec]
  },
  vol: (a, t) => [.48 + .2 * sin(t * .6), -.62 + .12 * sin(t * .9 + 1), .3, 7 * sin(t * .6 + 1), 1.4 * sin(t * .9), -3 * cos(t * .6)],
  vie(W, a, t, R) {
    const d = W.def, G = this.G; bande(this.cote, null, LB, 4, d, 10, -999, G);
    { const z = passe(70, d, 192, 10); this.phare.zero().met(-12.6, G + 1.0, z, 1.5, Q.yxz(30), BLANC, 0); const z2 = passe(150, d, 192, 10); this.hangar.zero(); this.hangar.met(-17, G + 1.2, z2, 1.5, Q.yxz(70)); this.hangar.met(-18.5, G + 1.4, z2 - 5, 1.5, Q.yxz(64)) }
    for (const l of this.nu) l.zero(); NUEES1.forEach(([k, x, y, z, s], i) => { const zz = passe(z, d, 132, 14); this.nu[k].met(x, y + .2 * sin(t * .3 + i), zz, s * lisse(-118, -96, zz), Q.yxz(i * 77), i % 2 ? [1.02, .97, .92] : BLANC, 0) });
    // le nuage où se cache la machine : il avance avec le vol, elle tire au travers ; on ne voit que ses tirs
    const X = .35 + 11 * lisse(.15, .42, a), Y = 1.35, Z = -9.4 + 10 * a + 9 * lisse(.18, .45, a); this.nu[0].met(X, Y - 1.75 + .1 * sin(t * .5), Z, .66, Q.yxz(24 + 2 * sin(t * .2)), [1.03, .98, .93], 0); this.nu[1].met(X + 2.0, Y - 1.5 + .1 * sin(t * .4 + 1), Z - 1.0, .55, Q.yxz(100), [1.03, .98, .93], 0);
    // le courrier, devant : il ondule et on le suit
    const px = -1.35 + .42 * sin(t * .52 - .7), py = 1.20 + .22 * sin(t * .74), pz = -3.6 + 1.2 * a, v0 = [px, py, pz, 15 * sin(t * .52 + .5), 3 * cos(t * .74), -7 * cos(t * .52 - .7)], { q, loc } = pilote({ avion: this.poste }, v0, t); this.pli.zero(); for (const c of [-1, 1]) { const o = loc([c * .48, .285, -.36]); this.pli.met(o[0], o[1], o[2], .95, q) } const o = loc([0, .165, .02]); this.sac.zero().met(o[0], o[1], o[2], 1, q);
    // une rafale toutes les 3,4 s : le nuage s'éclaire du dedans, les tirs en sortent et encadrent le courrier
    const ou = lisse(.20, .14, a); for (let j = 0; j < 4; j++) for (const g of [0, .5]) { const y = cyc(t, T1, g) * T1 - .35 - j * .17, c = g ? 1 : -1, A = [X - 1.3 + .2 * c, Y + .10 + .25 * c, Z + 1.5], B = [px + c * (1.15 + .1 * j) + .5, py - .35 + .55 * c, pz + 2.5], C = V.add(A, V.mul(V.sub(B, A), 1.9)); tir(W, A, C, borne(y / 1.75), .42, .058, TIR_MAGENTA, ou); if (j < 3 && y > -.14 && y < .12) W.volute(A[0] + .35, A[1], A[2] - .2, 1.15, [1.35, .42, .80], .55 * ou * exp(-Math.abs(y) * 14), .5, 0) }
    // la riposte entre dans le nuage ; quand on quitte l'époque, la machine en tombe en morceaux
    const v = R.pose; pilote(this, v, t, W); for (let j = 0; j < 4; j++) { const y = cyc(t, 2.3, .42) * 2.3 - (j >> 1) * .16; tir(W, [v[0] + (j % 2 ? .18 : -.18), v[1] + .12, v[2] - .9], [X - .5, Y, Z + .6], borne(y / .42), 1.0, .018, TIR_NOUS, .9 * ou) }
    const x = (a - .16) * 7; this.c02.zero(); for (const l of this.ec) l.zero(); if (x > 0) { const p = [.35 - 1.6 * Math.min(1, x * 1.6), Y - .3 - 2.6 * x * x, -7.8 + 10 * a + 1.2 * x]; if (x < 1.2) this.c02.met(p[0], p[1], p[2], 1.25 * lisse(0, .08, x), Q.yxz(-120 + 60 * x, 30 * x, 160 * x), BLANC, 0); eclats(R, this.ec, p, x - .15, 14, 40, 3.2, .42, [-1, -1.5, 3]); fumees(W, R, p, x - .1, 9, 60, [.52, .48, .50], .7) }
  }
};
// ------------------------------------------------------------------ 1936 : l'archipel et le porte-avions
const PONT = [[-.7, -58], [-.5, -44], [0, -15.5], [.12, -8.6], [.20, -4.2], [.30, 4], [.42, 14], [.6, 34]], courbe1 = (K, x) => trace(K, x)[0];
const ILES2 = [[-15, 18, 5.2, 0], [13.5, 52, 6.4, 1], [-22, 74, 8.5, 1], [23, 100, 9.5, 0], [-12.5, 118, 4.2, 1], [30, 26, 8, 0], [-34, 134, 11, 0], [15, 142, 4.6, 1]];
const pontA = t => ({ y: -2.15 + .20 * sin(t * 1.21 + .8), tan: 3.3 * sin(t * 1.21), rou: 1.7 * sin(t * .83 + 1) });
EPOQUES[2] = {
  kh: 2.0, bas: ec('#d9f3e8'), lueur: [.32, .30, .20], pl: 12, solD: dirSol(84, 45), solC: [2.45, 2.18, 1.72], ombre: .86, ah: [.42, .56, .66], ab: [.26, .44, .46], brume: [44, .0068, .95, 0], G: -4.95, v: 3.2, av: 30, boite: [-20, 20, -5.4, 5, -46, 9], dk: [.055, .95, 1, 90],
  eau: `float sh=0.,ri=9e3;for(int i=0;i<8;i++){vec4 q=uIles[i];if(q.z<=0.)continue;vec2 r=vP.xz-q.xy;float a=atan(r.y,r.x),b=q.z*(1.03+.10*sin(2.*a+q.w)+.07*sin(5.*a-q.w)),l=length(r);sh=max(sh,smoothstep(b*2.1+1.,b*.9,l));ri=min(ri,l-q.z*1.0);}
float n=gr(p*.045),n2=gr(p*.19+t*.006),n3=gr(p*.021+.4);float cl2=sh+.34*(n-.5);fond=mix(vec3(.010,.115,.21),vec3(.035,.34,.38),smoothstep(.02,.42,cl2+.25*(n3-.45)));fond=mix(fond,vec3(.10,.58,.55),smoothstep(.40,.70,cl2));fond=mix(fond,vec3(.55,.84,.66),smoothstep(.78,1.02,cl2));fond*=mix(1.,.45,smoothstep(.60,.72,n2)*smoothstep(.35,.6,cl2)*smoothstep(1.,.8,cl2));fond*=.88+.24*n2;
float va=.55+.45*sin(t*.8+n*8.);ec=.95*smoothstep(.75+.45*va,.10,abs(ri-.15))*step(-1.2,ri);ec=max(ec,.8*smoothstep(.30,.0,abs(cl2-.52-.02*va))*smoothstep(.62,.80,gr(p*.23-t*.01))*step(.01,sh));
vec2 s=vP.xz-uDj.xy;float ar=max(s.y-8.,0.),la=1.9+ar*.13,fr=gr(p*vec2(.33,.10)),f2=gr(p*.55+t*.05);float si=smoothstep(la,la*.35,abs(s.x))*exp(-ar*.030)*smoothstep(6.,9.,s.y);float f3=gr(p*.9-t*.03);ec=max(ec,si*clamp((.30+1.0*smoothstep(.40,.72,fr))*(.55+.9*f3),0.,1.));float et=s.y+9.;float vv=abs(abs(s.x)-(1.2+max(et,0.)*.24));ec=max(ec,smoothstep(.55+.04*max(et,0.),.05,vv)*step(-.4,et)*exp(-max(et,0.)*.055)*(.45+.8*smoothstep(.4,.7,f2))*(.5+f3));fond=mix(fond,vec3(.16,.62,.62),si*.55);`,
  monte(R) {
    const n = R.n; this.nav = R.lot('porte_avions', 1, { facettes: 1 }); this.il = [0, 1].map(i => R.lot('ile' + i, 8, { facettes: 1, matiere: 1, force: .8 })); this.pal = R.lot('palmier', 60); this.vol_ = R.lot('volcan', 2, { facettes: 1, ombre: false, matiere: 1, force: .8 }); this.nu = [0, 1, 2].map(i => R.lot('cumulus' + i, 4, { genre: 1, matiere: 4, ombre: false })); this.gens = R.lot('alpiniste', 3, { facettes: 1 }); this.avion = [R.lot('avion2', 1), R.lot('helice2', 2), [[0, 0, -n.moyeu[2]]], hex('#E9E2CF')];
    if (n.moyeu2) this.avion[2] = n.moyeu2; const r = hasard(9); this.pals = ILES2.flatMap(([x, z, s], i) => Array.from({ length: 7 }, () => { const b = r() * TAU, l = s * (.50 + .30 * r()); return [i, cos(b) * l, sin(b) * l, .85 + .7 * r(), r() * 360, l / s] })); this.lots = [this.nav, ...this.il, this.pal, this.vol_, ...this.nu, this.gens, this.avion[0], this.avion[1]]
  },
  vol(a, t) { const p = pontA(t), zc = courbe1(PONT, a), pose = lisse(.10, .17, a) * lisse(.33, .27, a), sol = p.y + zc * Math.tan(p.tan * RAD) + .34; return [-.35 * (1 - pose) + .28 * sin(t * .8) * (1 - pose), lerp(-.10 + .13 * sin(t * 1.3) + 1.1 * lisse(.28, .42, a), sol, pose), 0, lerp(4 * sin(t * .8 + 1), 0, pose), lerp(5 + 1.5 * sin(t * 1.3 + 1), p.tan, pose), -2 * cos(t * .8) * (1 - pose)] },
  vie(W, a, t, R) {
    const d = W.def, G = this.G, al = R.al, p = pontA(t), zc = courbe1(PONT, a), X0 = .15; for (const l of this.il) l.zero(); this.pal.zero(); W.iles.fill(0);
    ILES2.forEach(([x, z, s, k], i) => { const zz = passe(z, d, 168, 16), e = lisse(-152, -128, zz); this.il[k].met(x, G - .02, zz, s * e, Q.yxz(i * 63), BLANC, 0); W.iles.set([x, zz, s * e, i * 1.7], i * 4) });
    for (const [i, x, z, s, b, l] of this.pals) { const zz = passe(ILES2[i][1], d, 168, 16); if (zz > 9 || zz < -110) continue; const e = lisse(-152, -128, zz); this.pal.met(ILES2[i][0] + x * e, G + (.75 - .75 * l) * ILES2[i][2] * .75 * e, zz + z * e, s * 1.5 * e, Q.yxz(b, 0, 4 * sin(t * 1.4 + b)), BLANC, 0) }
    // le volcan ferme l'horizon ; il fume
    const vx = -34, vz = -112 + 8 * a; this.vol_.zero().met(vx, G - 1, vz, 30, Q.yxz(20), BLANC, 0); this.vol_.met(46, G - 1, vz - 26, 20, Q.yxz(140), BLANC, 0); for (let i = 0; i < 14; i++) { const u = mod(t * .035 + i / 14, 1), b = al[i]; W.volute(vx + 1 + u * 26 + 2 * sin(t * .1 + i) * u, G + 26 + 15 * Math.pow(u, .7), vz, 2.6 + 8 * u, [1.0, .97, .95], .75 * lisse(0, .08, u) * (1 - u) ** 1.2, b[0]) }
    for (const l of this.nu) l.zero(); [[0, 44, 9, -92, 2.6], [1, 10, 13, -118, 2.4], [2, -62, 12, -96, 2.6], [1, 74, 8, -80, 2.2]].forEach(([k, x, y, z, s], i) => this.nu[k].met(x + 1.5 * sin(t * .02 + i), y, z + 6 * a, s, Q.yxz(i * 60), BLANC, 0));
    // le porte-avions : il tangue, sa proue lève l'écume
    const qn = Q.yxz(0, p.tan, p.rou); this.nav.zero().met(X0, p.y, zc, 1, qn, BLANC, 0); this.dj = [X0, zc, 0, 0]; const et = -9 + zc, tape = lisse(0, -3, p.tan); for (let i = 0; i < 18; i++) { const b = al[i + 40], u = mod(t * (.55 + .2 * b[0]) + b[1], 1), c = i % 2 ? 1 : -1; W.volute(X0 + c * (.5 + 2.6 * u + b[2] * .5), G + .1 + (1.5 + 1.2 * tape) * b[3] * 4 * u * (1 - u), et + .4 + 6 * u, .32 + .85 * u, [1.05, 1.07, 1.05], .75 * lisse(0, .1, u) * (1 - u), b[4]) }
    // fumée de la cheminée
    { const o = V.add([X0, p.y, zc], tourne(qn, [2.0, 2.4, .35])); for (let i = 0; i < 9; i++) { const u = mod(t * .32 + i / 9, 1); W.volute(o[0] + .3 * u, o[1] + .3 + .8 * u, o[2] + 6 * u, .22 + .8 * u, [.55, .55, .56], .5 * lisse(0, .1, u) * (1 - u), al[i][0]) } }
    // l'officier d'appontage guide l'avion, bras levés
    const of = V.add([X0, p.y, zc], tourne(qn, [-2.05, .01, 7.2])); this.gens.zero().met(of[0], of[1], of[2], 1.15, Q.mul(qn, Q.yxz(180 + 8 * sin(t))), [1, .78, .10], LIV); this.gens.an = [.5 + .7 * sin(t * 3.4), .44, 0, 0]; const m2 = V.add([X0, p.y, zc], tourne(qn, [1.7, .01, 4.6])); this.gens.met(m2[0], m2[1], m2[2], 1.15, Q.mul(qn, Q.yxz(150)), [.20, .45, .85], LIV);
    const v = R.pose; pilote(this, v, t, W); { const x = (a - .125) * 30; for (let i = 0; i < 6; i++) if (x > 0 && x < 1.6) W.volute(v[0] + (i % 2 ? .3 : -.3), v[1] - .25 + .2 * x, v[2] + .3 + x * (1 + i * .5), .14 + .35 * x, [.85, .85, .86], .6 * (1 - x / 1.6), i / 6) }
  }
};
// ------------------------------------------------------------------ 1950 : la banquise, un mur de glace en travers du ciel
EPOQUES[3] = {
  kh: 1.8, bas: ec('#f1f7fb'), lueur: [.30, .28, .26], pl: 8, solD: dirSol(-112, 27), solC: [2.55, 2.26, 1.90], ombre: .88, ah: [.36, .48, .70], ab: [.32, .44, .58], brume: [26, .0110, .97, .5], G: -6.4, v: 6.2, av: 26, astre: [.06, 1.5], boite: [-26, 26, -7, 6, -56, 9], dk: [.03, 1.1, 1, 80],
  eau: `float n=gr(p*.11),n2=gr(p*.4+.3);fond=mix(vec3(.012,.085,.16),vec3(.05,.22,.32),smoothstep(.4,.7,n));ec=.75*smoothstep(.60,.72,n2)*smoothstep(.35,.6,n);`,
  monte(R) {
    const n = R.n, P = n.poses.banquise, G = this.G; this.sol = R.lot('banquise', 4, { facettes: 1, matiere: 1, force: .45 }); this.bl = [0, 1].map(i => R.lot('glace' + i, 260, { genre: 2, facettes: 1, bande: LB * 3, zn: 12 })); for (let j = 0; j < 3; j++) for (const p of P) this.bl[p[0]].met(p[1], G + p[2] + .15, p[3] + j * LB, p[4] * 1.3, Q.yxz(p[5], 18 * sin(p[1]), 14 * cos(p[3])), BLANC, 0);
    this.berg = R.lot('iceberg', 9, { genre: 2, facettes: 1 }); this.mur = [0, 1].map(i => R.lot('glace' + i, 60, { genre: 2, facettes: 1 })); this.con = R.lot('congere', 1, { facettes: 1 }); this.ecl = R.lot('glace0', 64, { genre: 2, facettes: 1, ombre: false }); this.mach = R.lot('ennemi_04', 2); this.avion = [R.lot('avion3', 1), null, [], hex('#B9C2CC'), 1, [[0, .02, .98, .13, JET]]]; this.avion[0].li = [...hex('#1F7F86'), 1]; const r = hasard(6); this.br = [];
    for (let j = 0; j < 6; j++) for (let i = 0; i < 17; i++) { const x = (i - 8 + (j % 2 ? .5 : 0)) * 1.62, h = 6 - 1.1 * Math.abs(x) * .16; if (j > h) continue; this.br.push({ x: x + (r() - .5) * .3, y: -4.1 + j * 1.28 + (r() - .5) * .2, z: (r() - .5) * .8, s: 1.75 + .5 * r(), q: Q.yxz(r() * 360, (r() - .5) * 26, (r() - .5) * 26), k: (r() * 2) | 0, n: j * .105 + Math.abs(x + 3) * .010 + r() * .03, c: Math.hypot(x + .4, (j - 2.6) * 1.3) * .012 + .04 * r(), a: r(), b: r(), t: mix3([.62, .80, .95], [1.04, 1.04, 1.02], lisse(-.5, 4.5, j + 1.6 * (r() - .5))) }) } this.lots = [this.sol, ...this.bl, this.berg, ...this.mur, this.con, this.ecl, this.mach, this.avion[0]]
  },
  vol: (a, t) => [.22 + .18 * sin(t * .8), -.35 + .10 * sin(t * 1.2), .1, 6 * sin(t * .8 + 1), 1.2 * sin(t * 1.2), -2.5 * cos(t * .8)],
  vie(W, a, t, R) {
    const d = W.def, G = this.G, al = R.al; bande(this.sol, null, LB, 4, d, 10, -999, G); this.berg.zero(); [[-17, 20, 5], [19, 58, 7.5], [-26, 86, 10], [30, 118, 12], [-14, 132, 4.2], [14.5, 8, 3.6]].forEach(([x, z, s], i) => { const zz = passe(z, d, 160, 14); this.berg.met(x, G - .3, zz, s * lisse(-146, -124, zz), Q.yxz(i * 71), BLANC, 0) });
    // le mur : bloc après bloc à l'arrivée, puis il cède au passage de l'avion
    const zm = -12.5 + 30 * lisse(0, .8, Math.max(0, a - .08) * 1.0) * (a > .08 ? 1 : 0); for (const l of this.mur) l.zero(); for (const b of this.br) { const u = lisse(b.n, b.n + .10, a + .80), x = Math.max(0, a - .13 - b.c) * 7, k = b.s * u * (1 + .012 * sin(t * 1.3 + b.a * 9)); if (k < .02) continue; const y = b.y + (1 - u) * 1.4 - 9 * x * x, sx = (b.x > -.4 ? 1 : -1) * (.9 + 1.6 * b.a) * x; this.mur[b.k].met(b.x + sx, y, zm + b.z + (b.b - .3) * 2.4 * x, k, Q.mul(Q.axe([b.a - .5, .3, b.b - .5], 190 * x), b.q), b.t, 0) }
    // la Congère, au-dessus, souffle le froid sur la crête
    const cx = -1.9 + 2.2 * sin(t * .42), cy = 4.85 + .16 * sin(t * 1.1) + 9 * lisse(.12, .42, a), cz = zm - .9; this.con.zero().met(cx, cy, cz, 2.1, Q.yxz(180 + 14 * cos(t * .42), -16, -9 * cos(t * .42)), BLANC, 0); const f = lisse(.16, .08, a); for (let i = 0; i < 35; i++) { const u = mod(t * .85 + i * .618, 1), b = al[i + 80], c = (i % 7 - 3) * .56; W.volute(cx + c * (1 + .35 * u) + (b[0] - .5) * .5 * u, cy - .42 - 2.3 * u, cz + .95 + .5 * u + (b[1] - .5) * .5 * u, .10 + .62 * u, [.95, 1.10, 1.24], .80 * f * lisse(0, .08, u) * (1 - u) ** .8, b[2]) }
    // les tirs des deux camps s'y arrêtent
    const v = R.pose, T = 1.3, ou = lisse(.15, .10, a); this.ecl.zero(); pilote(this, v, t, W); for (let i = 0; i < 8; i++) { const y = cyc(t, T, .02) * T - (i >> 1) * .15, m = Math.floor(t / T + .02) * 4 + (i >> 1), A = [v[0] + (i % 2 ? .3 : -.3), v[1] + .02, v[2] - 1], B = [v[0] + (i % 2 ? .3 : -.3) + 1.1 * sin(m * 2.4), v[1] + 1.1 + 1.2 * cos(m * 1.7), zm + 1.15]; tir(W, A, B, borne(y / .40), 1.5, .028, TIR_NOUS, ou); impact3(W, B, y - .40, al, i, [1.0, 1.10, 1.18], ou, this.ecl) }
    this.mach.zero(); for (let i = 0; i < 2; i++) { const p = [i ? 5.4 + .5 * sin(t * .7) : -5.6 + .5 * sin(t * .6 + 2), 6.0 + i * .5 + .3 * sin(t * .9 + i), -27 + 9 * Math.max(0, a)]; this.mach.met(p[0], p[1], p[2], 2.5, Q.yxz(180 + (i ? 10 : -10), -10, 10 * sin(t * .7 + i)), BLANC, 0); for (let j = 0; j < 4; j++) { const T2 = 2.4, y = cyc(t, T2, i * .5) * T2 - j * .24, A = [p[0], p[1] - .1, p[2] + 1.2], B = [p[0] * .40 + (j - 1.5) * .85, 3.45 - .12 * Math.abs(p[0] * .4 + (j - 1.5) * .85), zm - .1]; tir(W, A, B, borne(y / 1.05), .8, .115, TIR_MAGENTA, ou); choc_(W, [B[0], B[1] + .25, B[2] + .8], y - 1.05, [2.2, .6, 1.25], 1.5); impact3(W, [B[0], B[1] + .1, B[2] + .3], y - 1.05, al, i * 4 + j + 9, [1.0, 1.08, 1.16], ou, this.ecl, 1.5) } }
  }
};
/** Éclat de glace arraché par un tir : poudre et petits morceaux. */
function impact3(W, p, x, al, g, c, k, lot, m = 1) { if (x < 0 || x > 1 || k < .01) return; W.volute(p[0], p[1], p[2] + .1, (.30 + .9 * x) * m, c, k * exp(-x * 4), g / 16); W.volute(p[0], p[1], p[2] + .15, .6 * m, [.7, 1.2, 1.5], k * .8 * exp(-x * 14), .5, 0); for (let j = 0; j < 4; j++) { const a = al[(g * 5 + j) % 90], b = a[0] * TAU; lot.met(p[0] + cos(b) * 1.9 * x * m, p[1] + (.5 + a[1]) * 2.3 * x * m - 4.2 * x * x, p[2] + (.6 + a[2]) * 1.8 * x, (.10 + .17 * a[3]) * m * lisse(1, .75, x) * k, Q.mul(Q.axe([a[0] - .5, a[1] - .5, .4], x * 500), a.q), BLANC, 0) } }
// ------------------------------------------------------------------ 1960 : la montagne, l'avalanche, le treuil
const pente = x => 2.5 - .24 * x, P4 = 7.6, NA = 58;
EPOQUES[4] = {
  kh: 1.9, bas: ec('#e6eef1'), lueur: [.26, .24, .20], pl: 8, solD: dirSol(112, 34), solC: [2.45, 2.20, 1.85], ombre: .90, ah: [.36, .48, .72], ab: [.30, .37, .48], brume: [20, .0128, .94, 0], G: -999, v: 0, av: 7, boite: [-22, 34, -12, 9, -46, 9],
  monte(R) {
    const S = R.n.poses.sapins; this.sol = R.lot('montagne', 1, { facettes: 2, matiere: 1, force: .5 }); this.aig = R.lot('aiguille', 1, { facettes: 2, matiere: 1, force: .4 }); this.gens = R.lot('alpiniste', 4, { facettes: 1 }); this.heli = [R.lot('heli', 1, { facettes: 1 }), R.lot('rotor', 1), R.lot('rotorq', 1)]; this.croc = R.lot('crochet', 1); this.bl = R.lot('glace0', 30, { facettes: 1 }); this.pin = R.lot('sapin', S.length, { facettes: 1 }); this.S = S; this.lots = [this.sol, this.aig, this.gens, ...this.heli, this.croc, this.bl, this.pin]
  },
  vol: (a, t) => { const r = sin(t * .9) * .6 + sin(t * 2.3 + 1) * .4; const f = lisse(.16, .39, a); return [.30 - .70 * f + .20 * sin(t * .9 + .6), .55 + .30 * f + .12 * sin(t * 1.4), 0, 6 * r, 3 + 2.5 * sin(t * 1.1 + 2), 5 * sin(t * .6)] },
  vie(W, a, t, R) {
    const d = W.def, al = R.al; this.sol.zero().met(0, 0, d, 1); this.pin.zero(); this.S.forEach(([x, y, z, s], i) => this.pin.met(x, y - .15, z + d, s, Q.yxz(i * 57), [.8 + .4 * al[i % 400][0], 1, .9], 0));
    // l'hélicoptère, bousculé par les rafales
    const v = R.pose, q = Q.yxz(v[5], v[4], v[3]), pt = h => { const o = tourne(q, h); return [v[0] + o[0], v[1] + o[1], v[2] + o[2]] }, k = 1.3; this.heli[0].zero().met(v[0], v[1], v[2], k, q, BLANC, 0); const m = pt([0, 0, -.02 * k]); this.heli[1].zero().met(m[0], m[1], m[2], k, Q.mul(q, Q.axe([0, 1, 0], t * 1130)), BLANC, 0); const mq = pt([0, .17 * k, 1.02 * k]), qq = Q.mul(q, Q.axe([1, 0, 0], t * 1700)), dq = tourne(qq, [0, -.17 * k, -1.02 * k]); this.heli[2].zero().met(mq[0] + dq[0], mq[1] + dq[1], mq[2] + dq[2], k, qq, BLANC, 0); { const c = pt([0, .31 * k, 0]); W.volute(c[0], c[1], c[2], 1.14 * k, [.75, .82, .90], .10, .4, .3, .22) }
    // l'aiguille et la cordée ; l'un d'eux monte au bout du câble
    const X = 1.75, Y = -2.75, Z = -1.5 + d; this.aig.zero().met(X, Y, Z, 1.15, Q.yxz(40), BLANC, 0); const y0 = Y + .16, monte = lisse(.06, .32, a), P = [[X + .10, y0, Z + .30], [X + .62, y0 - .02, Z - .18], [X - .52, y0 - .01, Z - .34]], T = [[.95, .42, .08], [.10, .42, .62], [.12, .52, .30]]; this.gens.zero(); this.gens.an = [.55 + .55 * sin(t * 4.2), .44, 0, 0];
    const tr = pt([.38, -.05, -.1]), bas = lisse(-.55, -.08, a), li = P[0], so = [li[0], li[1] + .82, li[2]], bal = .10 * sin(t * 1.7) * (1 - bas * .6) + .16 * sin(t * 1.5) * monte * (1 - monte) * 3, haut_ = [tr[0] + bal, tr[1] - .85 + .62 * lisse(.26, .38, a), tr[2] + .05], cr = V.lerp(V.lerp([tr[0] + bal, tr[1] - .3, tr[2]], so, bas), haut_, monte); W.trait(tr[0], tr[1], tr[2], .013, cr[0], cr[1], cr[2], .013, [.16, .17, .20], 1, 4, 0, 0, .0010); this.croc.zero().met(cr[0], cr[1] + .02, cr[2], 1.25, q0, BLANC, 0);
    this.gens.met(...V.lerp(li, V.sub(cr, [0, .82, 0]), lisse(-.02, .06, a)), 1.12, Q.yxz(200 + 40 * sin(t * .7) * monte, 0, 5 * sin(t * 1.7) * monte), T[0], LIV); for (let i = 1; i < 3; i++) this.gens.met(P[i][0], P[i][1], P[i][2], 1.12, Q.yxz(150 + i * 70 + 12 * sin(t * .8 + i), 0, 2 * sin(t * 2 + i)), T[i], LIV);
    { const c = P.map((p, i) => i ? [p[0], p[1] + .30, p[2]] : [p[0], p[1] + .28, p[2]]), corde = (A, B, f) => { for (let i = 0; i < 6; i++) { const g = u => { const p = V.lerp(A, B, u); p[1] -= f * 4 * u * (1 - u); return p }, p = g(i / 6), r = g((i + 1) / 6); W.trait(p[0], p[1], p[2], .012, r[0], r[1], r[2], .012, [.80, .16, .10], 1, 4, 0, 0, .0009) } }; corde(c[1], c[2], .16); if (a < .03) corde(c[0], c[1], .10) }
    // le souffle du rotor chasse la neige du sommet
    for (let i = 0; i < 12; i++) { const b = al[i + 300], u = cyc(t, .8 + .4 * b[0], b[1]), g = b[2] * TAU; W.volute(X + cos(g) * (.5 + 1.3 * u), Y + .22 + .25 * u, Z + sin(g) * (.5 + 1.3 * u), .10 + .38 * u, [1, 1.02, 1.06], .55 * lisse(0, .15, u) * (1 - u), b[3]) }
    // l'avalanche : deux vagues se relaient ; chacune court d'un bord à l'autre du cadre, sa poudre monte, roule et retombe
    this.bl.zero(); const X0 = -14, L = 74, dur = 4.9, zl = x => -24 - .10 * x + d; for (let w = 0; w < 2; w++) {
      const T0 = cyc(t + 4.2 * a + .9, P4, w * .5) * P4, fr = X0 + L * T0 / dur;
      for (let i = 0; i < NA; i++) { const b = al[i + w * 60], x0 = X0 + L * (i + b[4]) / NA, y = T0 - (x0 - X0) / L * dur; if (y <= 0 || y > 3.4) continue; const e = 1 - exp(-1.5 * y), r = (1.3 + 2.3 * b[1]) * (.42 + 1.25 * e), x = x0 + 5.5 * e + .5 * sin(t * 1.3 + b[0] * 20), yy = pente(x) + r * .32 + (.4 + 2.4 * b[2]) * e - .35 * y; W.volute(x, yy, zl(x) + (b[3] - .42) * 11, r, [1.0, 1.02, 1.06], .95 * lisse(0, .12, y) * lisse(3.4, 1.7, y), b[3]) }
      if (T0 < dur + .4) for (let i = 0; i < 15; i++) { const b = al[i + 120 + w * 20], u = cyc(t, .6 + .5 * b[0], b[1]), x = fr + 1.8 - 7 * b[2] + 4 * u, y = pente(x) + .3 + (.8 + 2.4 * b[3]) * 4 * u * (1 - u); this.bl.met(x, y, zl(x) + 3.4 * (b[4] - .2) * 2, .35 + .9 * b[3], Q.mul(Q.axe([1, .4, -1], t * 260 + i * 50), b.q), BLANC, 0) }
    }
    // rafales de neige
    for (let i = 0; i < 40; i++) { const b = al[i + 160], u = cyc(t, .9 + .5 * b[0], b[1]), x = lerp(-9, 9, u), y = -4.5 + 8 * b[2] - 1.3 * u, z = -9 + 14 * b[3]; W.trait(x, y, z, .010 + .012 * b[4], x + .55 + .4 * b[4], y - .09, z + .05, .004, [1, 1.02, 1.05], .55 * lisse(0, .15, u) * lisse(1, .85, u), 0, 1, .3, .0008) }
  }
};
// ------------------------------------------------------------------ 1970 : le canyon à deux fois la vitesse du son
// Le Dépasseur : une passe toutes les T5 secondes, dans la colonne où vole l'avion. Son ombre court devant lui, il surgit de derrière, l'avion s'écarte, il file devant en tirant vers l'arrière ; la passe suivante vient de l'autre côté.
const T5 = 3.3, A5 = 1.02, X5 = .73, F5 = 1.727, K5 = 1.5, RIV = z => 1.9 * sin(.1309 * z + .4) + .9 * sin(.2618 * z + 1.9), passe5 = t => { const u = t / T5 + F5, n = Math.floor(u); return [(u - n) * T5, mod(n, 2) ? -1 : 1] };
const ROUTE5 = [[0, 17, .9], [.6, 7.5, .55], [1.05, .6, .12], [1.32, -3.7, .28], [1.95, -10.6, .95], [2.65, -17.5, 1.5], [3.15, -33, 2.5], [3.65, -72, 4.6], [4.4, -190, 10]], OMBRE5 = [[0, -4], [.3, -7.8], [.7, -11], [1.05, -13], [1.32, -16], [1.95, -22], [2.65, -28], [3.15, -44], [3.65, -84], [4.4, -200]];
EPOQUES[5] = {
  kh: 1.7, bas: ec('#ffc890'), lueur: [.95, .50, .18], pl: 9, solD: dirSol(172, 28), solC: [2.35, 1.50, .92], ombre: .88, ah: [.46, .36, .46], ab: [.50, .30, .23], brume: [7, .0165, .97, 0], G: -6.05, v: 17, av: 44, astre: [.085, 1.8], boite: [-24, 24, -7, 11, -46, 9], dk: [.02, .8, .9, 60],
  eau: `float n=gr(p*vec2(.35,.10)),x=vP.x-1.9*sin(.1309*p.y+.4)-.9*sin(.2618*p.y+1.9);fond=mix(vec3(.10,.30,.26),vec3(.03,.17,.18),smoothstep(1.3,.2,abs(x)));ec=.6*smoothstep(.62,.76,n)*smoothstep(.5,1.1,abs(x))*(.4+gr(p*.9));emi=-vec3(.050,.075,.065)*(1.-ombre(vP,vec3(0,1,0)));`,
  monte(R) {
    const G = this.G + .32; this.sol = R.lot('canyon', 4, { facettes: 1, matiere: 2 }); this.but = R.lot('butte', 24, { facettes: 1, bande: LB * 3, zn: 12, matiere: 2, force: .7 }); this.pin = R.lot('pin', 60, { facettes: 1, bande: LB * 3, zn: 12 }); const r = hasard(12), lit = z => 1.9 * sin(.1309 * z + .4) + .9 * sin(.2618 * z + 1.9);
    for (let j = 0; j < 3; j++) { for (const [d, z, s] of [[24, 6, 3.4], [-27, 17, 4.2], [31, 30, 3.8], [-22, 38, 3], [-40, 5, 5], [44, 20, 5.4]]) this.but.met(lit(z) + d, G + 13.6, z + j * LB, s, Q.yxz(z * 20), BLANC, 0); for (let i = 0; i < 20; i++) { const z = (i + r()) * LB / 20, c = r() < .5 ? -1 : 1; this.pin.met(lit(z) + c * (1.9 + 1.5 * r()), G + .06, z + j * LB, .55 + .6 * r(), Q.yxz(r() * 360), BLANC, 0) } }
    this.dep = R.lot('depasseur', 2, { facettes: 1, contre: 3, ombre: false }); this.omb = R.lot('depasseur', 2, { cache: true });
    this.avion = [R.lot('avion3', 1), null, [], hex('#2A2F38'), 1, [[0, .02, .98, .16, [2.2, 1.0, .40]]]]; this.avion[0].li = [...hex('#F2F4F7'), 1]; this.lots = [this.sol, this.but, this.pin, this.dep, this.omb, this.avion[0]]
  },
  // l'avion quitte la colonne à l'approche de l'ombre, se couche, se redresse de l'autre côté, puis encaisse le sillage
  vol(a, t, calme) {
    const f = calme ? 0 : lisse(.34, .14, Math.abs(a)), [x, c] = passe5(t), y = x - 1.04, r = 62 * bosse(.40, .76, .98, 1.32, x) - 20 * bosse(1.12, 1.38, 1.5, 1.95, x);
    return [(A5 + c * X5 * (1 - 2 * lisse(.48, 1.24, x))) * f, -.42 + f * (.03 * sin(t * 2.3) - .12 * bosse(.45, .85, 1.0, 1.5, x)), .1, f * (c * r + (y > 0 ? 6 * sin(y * 27) * exp(-y * 4.2) : 0)), f * (1.2 * sin(t * 1.9) + 5 * bosse(.5, .8, .9, 1.3, x)), -2 + f * c * 10 * bosse(.42, .78, .95, 1.36, x)]
  },
  vie(W, a, t, R) {
    const d = W.def, G = this.G + .32, al = R.al, f = lisse(.34, .14, Math.abs(a)); bande(this.sol, null, LB, 4, d, 10, -999, G); this.dep.zero(); this.omb.zero();
    const [x0, c0] = passe5(t), ou = (x, c) => { const [z, y] = trace(ROUTE5, x); return [A5 + c * (X5 + 9 * (1 - f)) + .05 * sin(x * 5 + c), y + 16 * (1 - f), z] };
    for (let j = 0; j < 2; j++) {
      const x = x0 + j * T5, c = j ? -c0 : c0; if (x > 4.4) continue; const p = ou(x, c), p2 = ou(x + .03, c), q = Q.yxz(0, borne(Math.atan2(p2[1] - p[1], p[2] - p2[2]) / RAD, -20, 26) + 34 * (1 - f), -c * 16 * bosse(.8, 1.15, 1.35, 1.9, x)); this.dep.met(p[0], p[1], p[2], K5, q, BLANC, 0);
      // son ombre l'annonce : elle remonte la rivière avant qu'il paraisse, puis court devant lui
      const zs = trace(OMBRE5, x)[0] - 60 * (1 - f), h = 2.2 / this.solD[1]; this.omb.met(RIV(zs - d - 10) + this.solD[0] * h, this.G + this.solD[1] * h, zs + this.solD[2] * h, K5 * 1.2, q, BLANC, 0);
      // deux longues flammes blanc-bleu, plus longues quand il pousse
      const pousse = 1 + .5 * lisse(1.5, .9, x) + 1.3 * lisse(2.5, 2.95, x), loc = h => { const o = tourne(q, [h[0] * K5, h[1] * K5, h[2] * K5]); return [p[0] + o[0], p[1] + o[1], p[2] + o[2]] };
      for (const s of [-1, 1]) { const l = .62 * pousse * (1 + .10 * sin(t * 47 + s * 2 + j)), A = loc([s * .34, 0, .60]), B = loc([s * .34, 0, .60 + l]), F = loc([s * .34, 0, .6 + l * 5.5]); W.trait(...A, .13, ...B, .02, [1.5, 2.5, 3.6], .95, 0, 0, 1, .0012); W.trait(...B, .05, ...F, .012, [.9, 1.05, 1.2], .30, 0, 0, .7, .0008); W.volute(A[0], A[1], A[2] + .05, .19, [.5, 1.2, 1.9], .95, .5, 0); W.volute((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, .14, [.4, 1.1, 1.8], .7, .5, 0) }
      // dépassé, on est sous le feu de ses deux canons de queue
      for (let i = 0; i < 5; i++) { const x1 = 1.42 + i * .24, y = x - x1; if (y <= 0 || f < .02) continue; const o = ou(x1, c), e = (i % 3 - 1) * .34; for (const s of [-1, 1]) tir(W, [o[0] + s * .12, o[1] - .06, o[2] + .8], [A5 + c * X5 + e + s * .12, -.62, 9], y * 23 / (9 - o[2]), .46, .055, TIR_MAGENTA, f) }
    }
    const v = R.pose, { loc } = pilote(this, v, t, W); for (const c of [-1, 1]) filet(W, loc([c * .93, .02, .35]), [0, .02, 1], 2.2, .018, [1.5, 1.35, 1.2], .45); for (let i = 0; i < 26; i++) { const b = al[i + 230], w = cyc(t, .34 + .2 * b[0], b[1]), x = (b[2] < .5 ? -1 : 1) * (2.2 + 4 * b[3]), yy = -3.6 + 7 * b[4]; W.trait(x, yy, lerp(-40, 8, w), .012, x, yy, lerp(-40, 8, w) + 3.2, .006, [1.3, 1.05, .85], .26 * lisse(0, .2, w), 0, 1, .4, .0008) }
  }
};
// ------------------------------------------------------------------ 1985 : la nuit, une ville, des projecteurs
const VILLE = (R, L, rang, pas, f) => { const r = hasard(rang); for (let j = 0; j < Math.round(L / pas); j++) for (let i = -6; i <= 8; i++) f(i * pas, j * pas, r, i, j) }, BATI = ['tour0', 'tour1', 'imm0', 'imm1'];
/** Feux de bord : rouge à gauche, vert à droite, éclat blanc au milieu. */
const feux = (W, loc, t, x, y, z, k = 1) => { for (const s of [-1, 1]) { const o = loc([s * x, y, z]); W.volute(o[0], o[1], o[2], .13 * k, s < 0 ? [2.4, .22, .12] : [.15, 2.0, .7], .95, .5, 0) } const o = loc([0, y + .12, z * .6]), u = cyc(t, 1.3); W.volute(o[0], o[1], o[2], .26 * k, [2, 2.1, 2.4], exp(-u * 16), .5, 0) };
EPOQUES[6] = {
  kh: 3.4, bas: ec('#3c4257'), lueur: [.10, .06, .05], pl: 4, solD: dirSol(-60, 44), solC: [.40, .50, .78], ombre: .75, ah: [.080, .105, .19], ab: [.13, .095, .080], brume: [22, .0105, .95, .20], G: -9.4, v: 5.4, av: 30, etoiles: .9, boite: [-26, 26, -9.6, 4, -60, 9], dk: [0, 2, .35, 60],
  // les rues : chaussée, réverbères au sodium, phares des voitures
  eau: `vec2 q=vec2(vP.x+4.,p.y)/8.,c=abs(fract(q)-.5)*8.,i=floor(q);float ru=max(smoothstep(2.75,3.0,c.x),smoothstep(2.75,3.0,c.y)),av=step(.5,mod(i.x,3.));fond=mix(vec3(.030,.034,.050),vec3(.052,.050,.056),ru);N=vec3(0,1,0);float px=max(fwidth(vP.x),fwidth(p.y));vec2 e=vec2(4.-c.x,4.-c.y);
vec2 l=vec2(e.x-.95,mod(p.y,2.667)-1.333),m=vec2(e.y-.95,mod(vP.x+4.,2.667)-1.333);float a1=exp(-dot(l,l)*1.5)*step(e.x,1.6),a2=exp(-dot(m,m)*1.5)*step(e.y,1.6);emi+=vec3(1.,.50,.16)*(a1+a2)*.55;emi+=vec3(1.6,1.0,.45)*(smoothstep(.16+px*.6,.0,length(l))+smoothstep(.16+px*.6,0.,length(m)))*.9;
for(int k=0;k<2;k++){float s=k==0?1.:-1.;float x=e.x*sign(fract(q.x)-.5);float vx=floor(q.x+.5);float d=abs(x-s*.38),z=p.y*.16+s*t*(.62+.2*fract(vx*.37))+vx*3.7+float(k)*.5,id=floor(z),f=fract(z);float on=step(.45,fract(sin(id*12.9+vx*78.2)*437.5));emi+=(k==0?vec3(1.7,1.6,1.3):vec3(1.7,.10,.06))*on*smoothstep(.10+px*.5,.02,d-.04)*smoothstep(.10,.0,abs(f-.5)-.02-px*.05)*step(e.x,1.2)*1.2;}
emi*=.86+.14*sin(t*3.+i.x*5.+i.y*9.);ec=0.;`,
  monte(R) {
    const G = this.G, L = 144, H = [9.27, 5.33, 3.09, 4.23], toits = []; this.bat = BATI.map(k => R.lot(k, 150, { genre: 3, facettes: 1, contre: 1, bande: L, zn: 14 })); VILLE(R, L, 21, 8, (x, z, r, i) => { const n = r() < .55 ? 2 : 1, c = !i ? 0 : Math.abs(i) < 2 ? .45 : 1; for (let k = 0; k < n; k++) { const h = r(), t_ = h < .22 * c ? 0 : h < .5 * c + .1 ? 1 : h < .75 ? 2 : 3, s = (.86 + .34 * r()) * (n > 1 ? .92 : 1.18), X = x + (n > 1 ? (k ? 1.35 : -1.35) : 0) + (r() - .5) * .4, Z = z + 4 + (n > 1 ? (k ? 1.3 : -1.3) : 0) + (r() - .5) * .4; if (t_ && H[t_] * s < 5.6) toits.push([X, H[t_] * s, Z]); this.bat[t_].met(X, G, Z, s, Q.yxz(90 * Math.floor(r() * 4)), [.6 + .5 * r(), .6 + .45 * r(), .62 + .45 * r()], 0) } });
    this.toits = Array.from({ length: 9 }, (_, i) => { const c = [-6, 7.5, -12, 12, -4.5, 9, -8, 5, -14][i], z = 16 * i + 8; return toits.reduce((a, b) => Math.hypot(b[0] - c, b[2] - z) < Math.hypot(a[0] - c, a[2] - z) ? b : a) });
    this.pro = R.lot('projecteur', 9, { facettes: 1 }); this.spe = R.lot('spectre', 1, { genre: 4, facettes: 1, ombre: false }); this.phares = { n: 6, a: new Float32Array(24), b: new Float32Array(24) }; this.avion = [R.lot('avion4', 1, { contre: 9 }), null, [], hex('#66738A'), 1, [[0, .06, .70, .13, [1.7, .85, .36]]]]; this.lots = [...this.bat, this.pro, this.spe, this.avion[0]]
  },
  vol: (a, t) => [-.45 + .24 * sin(t * .55), -.28 + .10 * sin(t * .9), -.9, 9 * sin(t * .55 + 1), 1.2 * sin(t * .9), -4 * cos(t * .55)],
  vie(W, a, t, R) {
    const d = W.def, G = this.G, F = this.phares, S = [3.6 + 1.5 * sin(t * .33), 1.75 + .22 * sin(t * .7), -13 + 6 * a, 8 * sin(t * .33 + 1.4)], v = R.pose; this.spe.zero().met(S[0], S[1], S[2], 1.45, Q.yxz(180 - 6 * cos(t * .33), -9, -S[3]), BLANC, 0);
    // un projecteur tous les deux pâtés de maisons : deux fouillent autour du Spectre, le troisième nous cherche
    this.pro.zero(); let nf = 0; this.toits.forEach(([x, h, z0], i) => { const z = passe(z0, d, 144, 14), y = G + h, o = [x, y + .55, z], e = lisse(-100, -74, z) * lisse(5, -4, z); this.pro.met(x, y - .05, z, 1.35, Q.yxz(((i * 77) % 360) + 30 * sin(t * .6 + i)), BLANC, 0); if (e < .01 || nf >= 6) return; const j = i * 1.9, nous = i % 3 === 2, q = nous ? v : S, w = nous ? 1.7 : 3.4, c = [q[0] + w * sin(t * .62 + j) + .5 * sin(t * 1.7 + j), q[1] + .8 * sin(t * .9 + j), q[2] + 1.4 * cos(t * .5 + j)], D_ = V.norm(V.sub(c, o)); F.a.set([...o, .045], nf * 4); F.b.set([...D_, e], nf++ * 4); const l = 52, b = V.add(o, V.mul(D_, l)); W.trait(...o, .14, ...b, .14 + .045 * l, [.98, .93, .76], (nous ? .40 : .62) * e, 2); W.volute(...o, .8, [1.8, 1.65, 1.25], .9 * e, .5, 0) }); F.n = nf;
    // le Spectre tire, l'avion répond : ses balles ne portent que dans la lumière
    for (let i = 0; i < 4; i++) { const y = cyc(t, 2.9, .1) * 2.9 - (i >> 1) * .28, c = i % 2 ? 1 : -1, A = [S[0] + c * 2.2, S[1], S[2] + 1]; tir(W, A, [v[0] + c * 2.4 + .8, v[1] - 1.2, 8], borne(y / 1.9), .42, .062, TIR_MAGENTA) } for (let i = 0; i < 4; i++) { const y = cyc(t, 1.7) * 1.7 - (i >> 1) * .14, c = i % 2 ? .22 : -.22, B = [S[0] + c * 3, S[1] - .05, S[2] + 1]; tir(W, [v[0] + c, v[1], v[2] - .9], B, borne(y / .42), 1.1, .017, TIR_NOUS, .95); choc_(W, B, y - .42, [.9, 1.3, 1.6], .5) }
    const { loc } = pilote(this, v, t, W); feux(W, loc, t, 1.0, .06, .35)
  }
};
// ------------------------------------------------------------------ 2010 : la ville noyée, des éoliennes, une nuée tenue par un relais
const N7 = 76;
EPOQUES[7] = {
  kh: 2.4, bas: ec('#cde4df'), lueur: [.24, .27, .22], pl: 9, solD: dirSol(-34, 21), solC: [1.95, 1.80, 1.50], ombre: .86, ah: [.36, .50, .55], ab: [.27, .37, .37], brume: [14, .0155, .97, .40], G: -6.3, v: 4.4, av: 28, astre: [.075, 1.4], boite: [-26, 26, -6.6, 7, -52, 9], dk: [.022, 1.0, 1, 90],
  eau: `float n=gr(p*.06+t*.004),n2=gr(p*.22);fond=mix(vec3(.030,.095,.090),vec3(.070,.135,.100),n);fond=mix(fond,vec3(.12,.125,.085),.5*smoothstep(.55,.8,n2));ec=.28*smoothstep(.74,.86,gr(p*vec2(.12,.3)+t*.02));`,
  monte(R) {
    const G = this.G, L = 144; this.bat = BATI.map(k => R.lot(k, 60, { genre: 3, facettes: 1, bande: L, zn: 14 })); this.mai = R.lot('maison', 60, { bande: L, zn: 14 }); this.cim = R.lot('cime', 60, { facettes: 1, bande: L, zn: 14 }); const r = hasard(33), C = [[1.5, 1.4, 1.25], [1.55, 1.35, 1.1], [1.3, 1.4, 1.45], [1.6, 1.5, 1.35]];
    for (let j = 0; j < 18; j++) for (let i = -6; i <= 6; i++) { const x = i * 8.2 + (r() - .5) * 2, z = j * 8 + r() * 3, h = r(); if (Math.abs(i) < 1 && h < .8) { if (h < .3) this.cim.met(x + 2, G - .1, z, .8 + .5 * r(), Q.yxz(r() * 360), BLANC, 0); continue } if (h < .26) { const k = (r() * 4) | 0; this.bat[k].met(x, G - 1.6 - 1.6 * r(), z, 1.0 + .3 * r(), Q.yxz(90 * ((r() * 4) | 0) + 12 * (r() - .5)), C[(r() * 4) | 0], 0) } else if (h < .62) this.mai.met(x, G - .35 - .5 * r(), z, 1.7 + .6 * r(), Q.yxz(r() * 360, 3 * (r() - .5), 5 * (r() - .5)), BLANC, 0); else if (h < .88) this.cim.met(x, G - .15, z, .8 + .8 * r(), Q.yxz(r() * 360), [.85 + .3 * r(), .9 + .2 * r(), .8], 0) }
    this.mat = R.lot('eolienne', 8, { facettes: 1 }); this.pal = R.lot('pales', 8, { facettes: 1 }); this.rel = R.lot('relais', 1, { facettes: 1 }); this.dro = R.lot('drone', N7, { facettes: 1 }); this.eto = R.lot('etourneau', 5, { facettes: 1 }); this.ec = [0, 1, 2, 3].map(i => R.lot('eclat' + i, 6, { facettes: 1 })); this.avion = [R.lot('essaimeur', 1, { facettes: 1 }), null, [], null, .95, [[-.42, .05, .66, .10, JET], [.42, .05, .66, .10, JET]]];
    this.P = Array.from({ length: N7 }, (_, i) => { const y = 1 - 2 * (i + .5) / N7, b = i * 2.39996; return [cos(b) * Math.sqrt(1 - y * y), y, sin(b) * Math.sqrt(1 - y * y)] }); this.lots = [...this.bat, this.mai, this.cim, this.mat, this.pal, this.rel, this.dro, this.eto, ...this.ec, this.avion[0]]
  },
  vol: (a, t) => [.42 + .2 * sin(t * .62), -.52 + .1 * sin(t), -.9, 7 * sin(t * .62 + 1), 1.4 * sin(t), -3 * cos(t * .62)],
  vie(W, a, t, R) {
    const d = W.def, G = this.G, al = R.al, v = R.pose; this.mat.zero(); this.pal.zero(); [[-14, 24, 1.25], [15, 48, 1.4], [-21, 74, 1.6], [25, 92, 1.7], [-11, 112, 1.35], [12.5, 132, 1.3], [-33, 40, 1.7], [36, 12, 1.6]].forEach(([x, z, s], i) => { const zz = passe(z, d, 150, 14), e = lisse(-136, -112, zz), qe = Q.yxz(150), o = tourne(qe, [0, 9.11 * s * e, -.38 * s * e]); this.mat.met(x, G - .5, zz, s * e, qe, BLANC, 0); this.pal.met(x + o[0], G - .5 + o[1], zz + o[2], s * e, Q.mul(qe, Q.axe([0, 0, 1], t * (42 + i * 3) + i * 40)), BLANC, 0) });
    for (let i = 0; i < 16; i++) { const b = al[i + 20], zz = passe(b[0] * 150, d, 150, 12); W.volute(-36 + 72 * b[1], G + .7, zz, 6 + 6 * b[2], [.98, 1.04, 1.0], .30 * lisse(-138, -104, zz) * lisse(8, -7, zz), b[3], 1, .22) }
    // le relais tient la nuée ; touché, il tombe et chacun part de son côté
    const x = Math.max(0, a - .10) * 6.2, o = [-.75 + .7 * sin(t * .4), 1.45 + .25 * sin(t * .8), -9.8 + 3 * a], tombe = [o[0] + .8 * x, o[1] - 4.2 * x * x, o[2] + 2.2 * x]; this.rel.zero(); if (tombe[1] > G - 2) this.rel.met(...tombe, 1.75, Q.yxz(t * 24, 70 * x, 110 * x), BLANC, 0); for (const l of this.ec) l.zero(); eclats(R, this.ec, o, x, 12, 15, 3.2, .34, [.4, .5, 1]); fumees(W, R, tombe, x, 10, 33, [.36, .37, .38], .6, 1.6); choc_(W, o, x * .4, [2.6, 1.9, 1.1], 1.6);
    this.dro.zero(); const lien = 1 - lisse(0, .22, x), an = t * .55, ca = cos(an), sa = sin(an), f = lisse(0, .5, x), fu = 1 - exp(-x * 1.4); for (let i = 0; i < N7; i++) { const p = this.P[i], b = al[i + 40], rr = 3.1 + .45 * b[0] + .30 * sin(t * 1.3 + p[1] * 4), q0_ = p[0] * ca + p[2] * sa, q1 = p[1] * .74, q2 = -p[0] * sa + p[2] * ca, e = fu * (7 + 9 * b[0]), x_ = o[0] + q0_ * (rr + e) + f * 2.2 * sin(x * 3 + b[1] * 9), y_ = o[1] + q1 * (rr + e * .8) + f * (b[2] - .62) * 5 * x, z_ = o[2] + q2 * (rr + e) + f * 4 * x * b[3]; if (z_ > 6 || y_ < G) continue; const cap = lerp(180 - an / RAD + p[1] * 40, b[4] * 720 - 360, f); this.dro.met(x_, y_, z_, .92, Q.yxz(cap, 12 * sin(t * 2 + i) + 30 * f * sin(t * 7 + i), 16 * sin(t * 1.7 + i * 2) + 90 * f * (b[1] - .5) * Math.min(1, x)), [.55, .58, .64], 0); if (lien > .01 && i % 3 === 0) { const g = .34 + .40 * Math.max(0, sin(t * 5 - i)); W.trait(o[0], o[1] + .8, o[2], .020, x_, y_, z_, .016, [1.0, .10, .46], 1.25 * g * lien, 0, 0, 0, .0012) } }
    if (lien > .01) W.volute(o[0], o[1] + 1.80, o[2] + .2, .5 + .10 * sin(t * 9), [2.4, .9, .35], .8 * lien, .5, 0);
    // les tirs : l'avion vise le relais ; la nuée tire un peu
    for (let i = 0; i < 4; i++) { const y = cyc(t, 1.5) * 1.5 - (i >> 1) * .16, c = i % 2 ? .3 : -.3, B = [o[0] + c * .6, o[1] + .5, o[2] + .8]; tir(W, [v[0] + c, v[1] + .05, v[2] - .7], B, borne(y / .36), 1.0, .018, TIR_NOUS, .95 * lien); choc_(W, B, y - .36, [1.0, 1.3, 1.5], .55 * lien) } for (let i = 0; i < 3; i++) { const y = cyc(t, 3.1, .3) * 3.1 - i * .3, A = [o[0] - 1.5 + 1.5 * i, o[1] - 1, o[2] + 3]; tir(W, A, [v[0] - 2.4 + i * 2.3, -1.6, 8], borne(y / 1.8), .4, .055, TIR_MAGENTA, lien) }
    this.eto.zero(); for (let i = 0; i < 5; i++) { const b = t * 1.1 + i * TAU / 5; this.eto.met(v[0] + 1.75 * cos(b), v[1] + .25 + .22 * sin(b * 2 + i), v[2] + .3 + 1.05 * sin(b), 1.05, Q.yxz(8 * sin(t + i), 0, 10 * sin(b)), BLANC, 0) } pilote(this, v, t, W)
  }
};
// ------------------------------------------------------------------ 2040 : au-dessus des nuages, à Mach 5
const T8 = 4.4;
EPOQUES[8] = {
  kh: 8.5, bas: ec('#b9d6ef'), lueur: [.34, .36, .40], pl: 40, nuees: true, dk: [5.2, 2.1, 1.3, .55], dj: [0, 0, 0, 1], solD: dirSol(-58, 22), solC: [2.35, 2.16, 1.92], ombre: .86, ah: [.24, .36, .66], ab: [.12, .21, .44], brume: [60, .0072, .94, 0], G: -9.5, v: 15, av: 46, etoiles: 1.3, courbe: .0024, astre: [.045, 2.2], boite: [-28, 28, -10, 6, -60, 9],
  monte(R) { this.mach = R.lot('c09', 2, { facettes: 1 }); this.avion = [R.lot('avion5', 1), null, [], hex('#1B1E26'), 1, [[0, .05, .98, .16, JETB]]]; this.avion[0].li = [...hex('#F2F4F7'), 1]; this.dj = [0, 0, 0, 1]; this.lots = [this.mach, this.avion[0]] },
  // l'avion quitte la colonne juste avant l'éclair
  vol(a, t) { const u = t / T8, n = Math.floor(u), f = u - n, c = n % 2 ? 1 : -1, k = lisse(.34, .62, f), x = c * lerp(-1, 1, k), r = bosse(.30, .42, .50, .66, f); return [.15 + 1.2 * x, -.30 + .08 * sin(t * 1.3), -.7, -c * 40 * r + 2 * sin(t * .9), 1 + .8 * sin(t * 1.3), -c * 6 * r] },
  vie(W, a, t, R) {
    const G = this.G, al = R.al;
    // la colonne d'air : elle luit, l'avion s'écarte, l'éclair tombe où il était ; le trait claque, la grande lueur monte en quatre images et ne clignote pas
    const col = (ph, X, z, e, B, H) => {
      const u = t / T8 + ph, n = Math.floor(u), f = u - n, x = X(n % 2 ? 1 : -1, n), lu = lisse(.08, .50, f) * lisse(.665, .64, f), y = (f - .64) * T8, ec_ = y > 0 ? exp(-y * 4.2) : 0, tr = y > .07 && y < .12 ? .4 : 1, ecl = ec_ * Math.min(1, Math.max(0, y) / .075);
      if (lu > .01) {
        const l = lu * (.80 + .20 * sin(t * 31)); W.trait(x, H, z, .66 * e, x, B - 1, z, .66 * e, [.26, .62, 1.25], .62 * l); W.trait(x, H, z, .11 * e, x, B - 1, z, .11 * e, [1.0, 1.35, 1.7], .80 * l); for (const s of [-1, 1]) W.trait(x + s * .58 * e, H, z, .035 * e, x + s * .58 * e, B - 1, z, .035 * e, [.7, 1.1, 1.5], .85 * l); W.volute(x, B + .3, z, 3.2 * e, [.35, .75, 1.3], .6 * l, .5, .3);
        for (let i = 0; i < (e > 1 ? 7 : 18); i++) { const b = al[i], w = cyc(t, .5 + .4 * b[0], b[1]), xx = x + (b[2] - .5) * e, yy = lerp(-6, 7, w) * e, zz = z + (b[3] - .5) * e; W.trait(xx, yy, zz, .016 * e, xx, yy + .5 * e, zz, .008 * e, [1.2, 1.5, 1.8], l, 0, 1, 1) }
      }
      if (ec_ > .015) {
        const r = hasard(n * 7 + 3 + Math.round(ph * 90)), pt = []; let p = [x, H + 2, z]; while (p[1] > B) { pt.push(p); const s = (.28 + .42 * r()) * e; p = [x + (.9 * sin(p[1] / e * 1.3 + n * 2) * r() + (r() - .5)) * e, p[1] - s, z + (r() - .5) * .6 * e] } pt.push([x, B, z]); const k = ec_ * tr;
        for (let i = 0; i < pt.length - 1; i++) { W.trait(...pt[i], .15 * e, ...pt[i + 1], .15 * e, [.65, .85, 1.5], 1.7 * k, 3, 0, 1, .0036); if (i % 3 === 0) W.volute(pt[i][0], pt[i][1], pt[i][2], 1.5 * e, [.42, .62, 1.25], .40 * k, .5, .3); if (i % 9 === 4) { const q = V.add(pt[i], [(r() - .5) * 4 * e, (-1.6 - r()) * e, (r() - .5) * 2 * e]), q2 = V.add(q, [(r() - .5) * 2.4 * e, (-1 - r()) * e, 0]); W.trait(...pt[i], .12 * e, ...q, .10 * e, [.6, .8, 1.4], .9 * k, 3, 0, 1, .002); W.trait(...q, .10 * e, ...q2, .04 * e, [.6, .8, 1.4], .7 * k, 3, 0, 1, .002) } }
        W.volute(x, 2, z, 9 * e, [.45, .60, 1.0], (e > 1 ? .25 : .50) * ecl, .5, .3); W.volute(x, B + .4, z, 7.5 * e, [.9, 1.10, 1.6], (e > 1 ? .7 : 1.0) * ecl, .5, .3)
      }
      return [x, z, 2.6 * ecl + .75 * lu, 5 + 9 * ecl]
    };
    col(.5, (c, n) => 11 + 7.5 * c + 2 * sin(n * 2.4), -34, 2.2, G - 4.5, 30); const p = col(0, c => .15 - 1.2 * c, -1.4, 1, G, 16); for (let i = 0; i < 4; i++) this.dj[i] = p[i];
    // deux chasseurs de l'époque ouvrent la route, chacun au bout de son sillage
    this.mach.zero(); for (let i = 0; i < 2; i++) {
      const lieu = T => { const w = T * (.62 + .05 * i) + i * 2.3, x = (i ? 5.8 : -1.0) + 2.1 * sin(w), z = -21 - 5 * i + 10 * a + 1.2 * sin(w * .7); return [x, 2.9 + 1.0 * i + .5 * sin(T * .8 + i * 2) + this.courbe * ((x - W.oe[0]) ** 2 + (z - W.oe[2]) ** 2), z, w] }, q = lieu(t), r = Q.yxz(-14 * cos(q[3]), 6, -58 * cos(q[3])); this.mach.met(q[0], q[1], q[2], 2.1, r, BLANC, 0);
      // son sillage suit le chemin parcouru
      let p = null; const bas = this.courbe * ((q[0] - W.oe[0]) ** 2 + (q[2] - W.oe[2]) ** 2), o = tourne(r, [0, .15, 1.12]); for (let k = 0; k < 9; k++) { const g = lieu(t - k * .07), y = [g[0] + o[0], g[1] - bas + o[1], g[2] + o[2] + k * 1.3]; if (p) W.trait(...p, .05 + .012 * k, ...y, .05 + .012 * (k + 1), [1.35, 1.42, 1.55], .50 * (1 - k / 9), 0, 0, .5); p = y } W.volute(q[0] + o[0], q[1] - bas + o[1], q[2] + o[2], .40, [2.0, 1.25, .7], .95, .5, 0)
    }
    const v = R.pose, { loc } = pilote(this, v, t, W); for (const s of [-1, 1]) filet(W, loc([s * .86, .05, .62]), [0, 0, 1], 5, .022, [1.3, 1.45, 1.6], .55); { const o = loc([0, -.01, -1.31]); for (let k = 0; k < 9; k++) { const g = (k / 9) * 360 * RAD; W.trait(...o, .02, o[0] + cos(g) * 1.25, o[1] + sin(g) * .85, o[2] + 2.6, .05, [1.0, .72, .55], .16 + .05 * sin(t * 23 + k * 2), 0, 1, 1) } W.volute(o[0], o[1], o[2], .24, [1.7, .9, .5], .5 + .1 * sin(t * 37), .5, 0) }
    for (let i = 0; i < 20; i++) { const b = al[i + 60], w = cyc(t, .4 + .25 * b[0], b[1]), xx = -9 + 18 * b[2], yy = -5 + 10 * b[3]; if (Math.abs(xx) < 1.8 && Math.abs(yy) < 1.4) continue; W.trait(xx, yy, lerp(-46, 8, w), .010, xx, yy, lerp(-46, 8, w) + 4, .005, [1.2, 1.35, 1.5], .30 * lisse(0, .2, w), 0, 1, 1, .0008) }
  }
};
// ------------------------------------------------------------------ 2150 : l'orbite, le Moissonneur, l'anneau de débris
const N9 = 150;
EPOQUES[9] = {
  kh: 1.2, bas: ec('#0b1120'), lueur: [.10, .10, .11], pl: 40, solD: dirSol(-62, 30), solC: [3.1, 2.95, 2.75], ombre: .94, ah: [.040, .055, .10], ab: [.10, .19, .36], brume: [1e4, 0, 0, 0], G: -999, v: 0, av: 6, etoiles: 2.2, genreCiel: 1, dj: [-26, -128, -96, 128], astre: [.030, 7], boite: [-15, 17, -8, 12, -40, 9],
  monte(R) { this.sta = R.lot('station', 1); this.fx = R.lot('faux', 6, { facettes: 1, contre: 3 }); this.deb = [0, 1, 2, 3].map(i => R.lot('eclat' + i, 46, { facettes: 1 })); this.pan = R.lot('panneau', 14, { facettes: 1 }); this.avion = [R.lot('avion5', 1), null, [], hex('#2F5FA8'), 1, [[0, .05, .98, .16, JETB]]]; this.avion[0].li = [...hex('#14161B'), 1]; this.inc2 = Q.yxz(-16, 9, -13); this.c1 = [-1, 0, 0, 0]; this.c2 = Array.from({ length: 6 }, () => [-1, 0]); this.lots = [this.sta, this.fx, ...this.deb, this.pan, this.avion[0]] },
  vol: (a, t) => [.10 + .2 * sin(t * .5), -.28 + .12 * sin(t * .8), -1.0, 10 * sin(t * .5 + 1), 1.6 * sin(t * .8), -4 * cos(t * .5)],
  /** Place du débris i à l'instant t, dans l'anneau. */
  ou(R, i, t, a) { const b = R.al[i], g = b[0] * TAU + t * (.10 + .025 * b[1]), rr = 9.4 + 3.6 * b[2] + .4 * sin(b[3] * 30), p = tourne(this.inc2, [cos(g) * rr, (b[3] - .5) * 1.5, sin(g) * rr * .9]); p[0] += .2; p[1] += .35; p[2] += -14.5 + 11 * a; return p },
  /** Le débris le plus proche du trait A→B à l'instant t. */
  proche(R, A, B, t, a) { let m = 1e9, k = 0; const D = V.norm(V.sub(B, A)); for (let i = 0; i < N9; i++) { const p = this.ou(R, i, t, a), e = V.sub(p, A), s = V.dot(e, D); if (s < 2 || p[2] > -2.5) continue; const l = V.long(V.sub(e, V.mul(D, s))) + s * .02; if (l < m) { m = l; k = i } } return k },
  vie(W, a, t, R) {
    const al = R.al, v = R.pose, C = [-.9 - 12 * lisse(.03, .34, a), 3.3 - 1.4 * a, -23 + 15 * a], inc = Q.yxz(18, 62, 0), k = 4.9, qs = Q.mul(inc, Q.axe([0, 1, 0], t * 7)); this.sta.zero().met(...C, k, qs, [1.15, 1.15, 1.18], 0);
    // six faux tournent autour de la station et tirent ; l'anneau de débris passe entre elle et nous : il arrête tout
    this.fx.zero(); const tir_ = lisse(.3, .2, Math.abs(a)); for (let i = 0; i < 6; i++) {
      const g = -t * 30 * RAD + i * TAU / 6, p = V.add(C, tourne(inc, [cos(g) * 5.7, .1, sin(g) * 5.7])); this.fx.met(...p, 2.3, Q.mul(inc, Q.yxz(-g / RAD + 90, 0, 0)), BLANC, 0);
      const T = 2.7, x = t / T + i / 6, n = Math.floor(x), y = (x - n) * T, M = this.c2[i], t0 = (n - i / 6) * T; if (M[0] !== n) { M[0] = n; M[1] = this.proche(R, p, [v[0] + 2 * sin(n * 2.3 + i), v[1] + 1.2 * cos(n * 1.7 + i), v[2]], t0 + .8, 0) }
      const g0 = -t0 * 30 * RAD + i * TAU / 6, A = V.add(C, tourne(inc, [cos(g0) * 5.7, .1, sin(g0) * 5.7])), B = this.ou(R, M[1], t0 + .8, a); tir(W, A, B, borne(y / .8), .55, .085, TIR_AMBRE, tir_); choc_(W, B, y - .8, [2.0, 1.25, .45], 1.0); if (y > .8 && y < 1.5) for (let j = 0; j < 4; j++) { const b = al[(n * 5 + j + i * 7) % 300], h = b[0] * TAU, q = (y - .8) * 3.2; W.trait(B[0] + cos(h) * q, B[1] + sin(h) * q, B[2] + q * .4, .018, B[0] + cos(h) * q * .7, B[1] + sin(h) * q * .7, B[2] + q * .3, .01, [2, 1.3, .6], (1.5 - y) * 1.3 * tir_, 0, 0, 1) }
    }
    for (const l of this.deb) l.zero(); this.pan.zero(); for (let i = 0; i < N9; i++) { const b = al[i], p = this.ou(R, i, t, a); if (p[2] > 5.5) continue; const q = Q.mul(Q.axe([b[0] - .5, b[1] - .5, b[2] - .5], t * (10 + 40 * b[4]) + i * 40), b.q); if (i % 11 === 0) this.pan.met(...p, .75, q, BLANC, 0); else this.deb[i % 4].met(...p, .30 + .75 * b[4] ** 2, q, i % 5 ? [1.0, 1.0, 1.05] : [1.2, 1.0, .75], 0) }
    { const T = 1.7, n = Math.floor(t / T), y = t - n * T, M = this.c1; if (M[0] !== n) { M[0] = n; const A = [v[0], v[1], v[2] - 1]; M[1] = this.proche(R, A, [A[0] + 3 * sin(n * 2.1), A[1] + 1.6 + 1.6 * cos(n * 1.3), -14], n * T + .3, 0) } const B = this.ou(R, M[1], n * T + .3, a); for (let i = 0; i < 4; i++) { const c = i % 2 ? .24 : -.24, yy = y - (i >> 1) * .16; tir(W, [v[0] + c, v[1] + .05, v[2] - 1], B, borne(yy / .3), .9, .018, TIR_NOUS, tir_) } choc_(W, B, y - .3, [1.2, 1.7, 2.1], .8); choc_(W, B, y - .46, [1.2, 1.7, 2.1], .7) }
    pilote(this, v, t, W)
  }
};
// ------------------------------------------------------------------ 2300 : la Lune, des catapultes, des rochers
const T10 = 5.4;
EPOQUES[10] = {
  kh: 9, bas: ec('#08090c'), haut: ec('#0a0b0e'), lueur: [.05, .05, .05], pl: 30, solD: dirSol(-58, 24), solC: [2.25, 2.20, 2.12], ombre: .97, ah: [.10, .105, .12], ab: [.20, .20, .205], brume: [46, .0085, .50, 0], G: -7, v: 4.6, av: 24, etoiles: 1.6, courbe: .0018, astre: [.03, 6], boite: [-22, 22, -9, 4, -48, 9],
  monte(R) { this.sol = R.lot('lune', 4, { genre: 5, matiere: 3 }); this.cat = R.lot('catapulte', 9, { facettes: 1, bande: LB * 3, zn: 12 }); for (let j = 0; j < 3; j++) R.n.poses.lune.forEach(([x, y, z], i) => this.cat.met(x, this.G + y - .05, z + j * LB, 2.3, Q.yxz([12, -30, 24][i]), BLANC, 0)); this.roc = R.lot('roche', 40, { facettes: 1, matiere: 1, force: .8 }); this.vol_ = R.lot('roche', 30, { facettes: 1, ombre: false, matiere: 1, force: .8 }); this.taches = new Float32Array(32); this.avion = [R.lot('avion5', 1), null, [], hex('#A8402E'), 1, [[0, .05, .98, .16, JETB]]]; this.avion[0].li = [...hex('#14161B'), 1]; const r = hasard(8); this.pi = Array.from({ length: 38 }, () => [-26 + 52 * r(), r() * 144, .10 + .35 * r() ** 2, r() * 360]); this.lots = [this.sol, this.cat, this.roc, this.vol_, this.avion[0]] },
  vol: (a, t) => [-.55 + .25 * sin(t * .6), -.35 + .1 * sin(t * .9), -.6, 9 * sin(t * .6 + 1), 1.2 * sin(t * .9), -4 * cos(t * .6)],
  vie(W, a, t, R) {
    const d = W.def, G = this.G, al = R.al; bande(this.sol, null, LB, 4, d, 10, -999, G); this.roc.zero(); this.vol_.zero(); for (const [x, z, s, b] of this.pi) { const zz = passe(z, d, 144, 10); this.roc.met(x, G + .05, zz, s, Q.yxz(b, b), [.9, .9, .92], 0) }
    // rochers : l'ombre d'abord, au point de chute ; elle grandit, puis le rocher tombe dedans
    this.taches.fill(0); for (let i = 0; i < 6; i++) { const u = cyc(t, T10, i / 6), n = Math.floor(t / T10 + i / 6), r = hasard(n * 13 + i * 5 + 1), cz = -5.5 - 14 * r(), cx = .6 - cz * .30 + (r() - .5) * 7, cy = G + .1, dx = cx + (r() - .5) * 14, dz = cz - 26, y = borne(u / .72), s = .75 + .35 * r(), om = lisse(.02, .70, u) * (u < .72 ? 1 : lisse(.80, .72, u)); this.taches.set([cx, cz, s * (.55 + 1.15 * lisse(0, .72, u)), .94 * om], i * 4);
      if (u < .72) { this.vol_.met(lerp(dx, cx, y), G + .4 + 38 * y * (1 - y) - .3 * y, lerp(dz, cz, y), s, Q.axe([1, .3, .5], t * 90 + i * 70), [1.05, 1.03, 1], 0); if (u < .10) for (let k = 0; k < 3; k++) W.volute(dx, G + .9, dz, .9 * (1 - u * 8), [1.5, .7, .3], .7 * (1 - u * 10), .5, 0) } else { const x = (u - .72) * T10; for (let k = 0; k < 10; k++) { const b = al[k + i * 9], g = b[0] * TAU, f = 2.8 * x * (.5 + b[1]), h = (2.2 + 2.2 * b[2]) * x - 1.9 * x * x; if (h < -.1) continue; W.volute(cx + cos(g) * f, G + .1 + h, cz + sin(g) * f, .24 + .6 * x * (.6 + b[3]), [.86, .86, .88], .80 * exp(-x * 1.7), b[4]) } for (let k = 0; k < 4; k++) { const b = al[k + 60 + i * 4], g = b[0] * TAU, f = 3.4 * x * (.4 + b[1]), h = (2.6 + 2 * b[2]) * x - 2.1 * x * x; if (h > 0) this.vol_.met(cx + cos(g) * f, G + h, cz + sin(g) * f, .20 + .14 * b[3], Q.axe([1, 1, 0], t * 200 + k * 90), [.95, .95, .97], 0) } } }
    const v = R.pose; pilote(this, v, t, W); for (let i = 0; i < 4; i++) { const y = cyc(t, 2.2) * 2.2 - (i >> 1) * .16, c = i % 2 ? .24 : -.24; tir(W, [v[0] + c, v[1], v[2] - 1], [v[0] + c * 3 + .6, G + 1, -34], borne(y / .9), 1.0, .018, TIR_NOUS, .9) }
  }
};
// ------------------------------------------------------------------ 2450 : la Source ; une mosaïque d'époques brisées, des failles, le Maelström au fond
const FAILLES = [[-6.2, 1.6, -12.5, 2.9, -10, '#e8743c', 0], [-3.5, -1.2, -9.0, 1.9, 8, '#2fb0b8', 2], [3.7, 1.3, -14.5, 3.0, 9, '#7fb6e6', 3], [2.7, -1.5, -8.6, 1.7, -12, '#c2512c', 5], [-1.9, 5.7, -21, 2.7, 38, '#3f62c8', 6]];
const ROUTES11 = FAILLES.map(([x, y, z], i) => { const s = Math.sign(x) || 1; return [[0, x, y, z - 1], [.16, x + .3 * s, y, z + 1.4], [.45, x + 1.2 * s, y + .5, z + 5.5], [.75, x * 1.05 + 1.6 * s, y + .3 * (i % 2 ? 1 : -1), z + 11], [1, x * 1.5 + 2.4 * s, y - .4, 10]] });
const SOLS = [['#8fa552', 'chene', 3, .62], ['#e6bf7c', null, 0, 0], ['#1f7d92', null, 0, 0], ['#e3eef7', 'glace0', 3, .55], ['#5d6a52', 'cime', 2, .5], ['#c06a3c', 'pin', 3, .75], ['#3b3f4c', 'imm1', 1, .42], ['#8d9f58', 'maison', 1, .75], ['#a3a5aa', 'roche', 3, .22], ['#4a4f5e', 'tour1', 1, .36]];
EPOQUES[11] = {
  kh: 1.4, bas: ec('#0a0612'), lueur: [.02, .02, .025], pl: 6, solD: dirSol(-38, 46), solC: [1.30, 1.24, 1.22], ombre: .88, ah: [.075, .088, .125], ab: [.04, .045, .065], brume: [14, .0230, .975, 0], G: -999, v: 2.6, av: 16, genreCiel: 2, etoiles: .35, boite: [-17, 17, -8, 8, -40, 9],
  monte(R) {
    this.fl = R.lot('faille', 6, { genre: 6, facettes: 0, contre: -.03, ombre: false }); this.ma = R.lot('maelstrom', 1, { facettes: 1, contre: 6 }); this.br = R.lot('bras', 8, { facettes: 1, contre: 6 }); this.fort = R.lot('dirigeable', 1, { contre: 7 }); this.mach = [R.lot('machine0', 1), R.lot('ennemi_03', 1), R.lot('ennemi_04', 1), R.lot('depasseur', 1, { facettes: 1 }), R.lot('ennemi_07', 1)];
    // la mosaïque : des éclats de sol, un par époque, posés bord à bord au-dessus du vide
    const L = 60, r = hasard(14), pose = {}; this.da = R.lot('dalle', 210, { facettes: 1, bande: L, zn: 10, matiere: 1, force: .7 }); this.flot = R.lot('dalle', 9, { facettes: 1, matiere: 1, force: .7 }); for (const [, k, n] of SOLS) if (k) pose[k] = R.lot(k, 110, { facettes: 1, bande: L, zn: 10 }); this.deco = {}; for (const [, k] of SOLS) if (k) this.deco[k] = R.lot(k, 6, { facettes: 1 });
    for (let j = 0; j < 20; j++) for (let i = -6; i <= 6; i++) { if (r() < .13) continue; const t = SOLS[(r() * SOLS.length) | 0], x = (i + (j & 1) * .5) * 3.55 + (r() - .5) * .5, z = j * 3 + r() * .4, y = -4.9 + (r() - .5) * .9 + .012 * x * x, s = 1.62 + .3 * r(), q = Q.yxz(r() * 360, (r() - .5) * 9, (r() - .5) * 9); this.da.met(x, y, z, s, q, mul3(hex(t[0]), .36 + .20 * r()), LIV); for (let k = 0; k < t[2]; k++) { const g = r() * TAU, l = s * (t[2] > 1 ? .25 + .45 * r() : 0), p = tourne(q, [cos(g) * l, .02, sin(g) * l]); pose[t[1]].met(x + p[0], y + p[1], z + p[2], t[3] * (.8 + .5 * r()), Q.mul(q, Q.yxz(r() * 360)), t[1] === 'imm1' || t[1] === 'tour1' ? [.8, .85, 1] : BLANC, 0) } }
    this.D = Array.from({ length: 7 }, (_, i) => { const c = i % 2 ? 1 : -1, t = SOLS[[0, 3, 7, 5, 9, 8, 4][i]]; return { x: c * (4.6 + 4.2 * r()), y: -2.6 + 5.6 * r(), z: i * 7.4 + r() * 2, s: 1.0 + .9 * r(), t, c: mul3(hex(t[0]), .46), b: r() * 360, d: Array.from({ length: Math.max(1, t[2]) }, () => [(r() - .5) * .9, (r() - .5) * .9, .8 + .4 * r(), r() * 360]) } });
    this.avion = [R.lot('avion5', 1, { contre: 5 }), null, [], hex('#F2F4F7'), 1, [[0, .05, .98, .16, JETB]]]; this.avion[0].li = [...hex('#14161B'), 1]; this.lots = [this.fl, this.fort, this.ma, this.br, this.da, this.flot, ...this.mach, ...Object.values(pose), ...Object.values(this.deco), this.avion[0]]
  },
  vol: (a, t) => [.15 + .2 * sin(t * .55), -.35 + .12 * sin(t * .85), -1.0, 8 * sin(t * .55 + 1), 1.4 * sin(t * .85), -3 * cos(t * .55)],
  vie(W, a, t, R) {
    const d = W.def, al = R.al, v = R.pose, fin = lisse(.35, .95, a); for (const l of this.mach) l.zero(); for (const k in this.deco) this.deco[k].zero(); this.flot.zero(); this.fl.zero(); this.br.zero();
    // le Maelström : ses bras tournent, tout tombe vers lui
    const C = [-3.9 + .4 * sin(t * .21), 3.9 + .25 * sin(t * .5), -33 + 3 * a], k = 4.4 * (1 + .012 * sin(t * 1.9)); this.ma.zero().met(...C, k, Q.yxz(-6 + 8 * sin(t * .3), 4, t * 6), BLANC, -1.22); for (let i = 0; i < 8; i++) { const g = t * 13 + i * 45, r = 8.3 + .5 * sin(t * .8 + i), q = Q.yxz(0, 0, g), o = tourne(q, [r, 0, 0]); this.br.met(C[0] + o[0], C[1] + o[1], C[2] + o[2], 3.3, Q.mul(q, Q.yxz(0, 90, 10 * sin(t * .8 + i))), BLANC, -1.5) }
    W.volute(C[0], C[1], C[2] - 2, 14, [.10, .16, .26], .42 + .08 * sin(t * 1.9), .5, .3); W.volute(C[0], C[1], C[2] + 5.4, 1.5, [.55, .85, 1.3], .55 + .15 * sin(t * 1.9), .5, .3); W.volute(C[0], C[1], C[2] + 5.5, .42, [1.5, 1.9, 2.4], .9 + .1 * sin(t * 1.9), .5, 0); for (let i = 0; i < 46; i++) { const b = al[i], u = cyc(t, 5 + 4 * b[0], b[1]), g = b[2] * TAU + t * .35 + u * 2.6, r = lerp(21, 3.4, u ** .75), g2 = g + .16, r2 = r - .5, h = hex(FAILLES[i % 5][5]); W.trait(C[0] + cos(g) * r, C[1] + sin(g) * r * .92, C[2] + 1, .05, C[0] + cos(g2) * r2, C[1] + sin(g2) * r2 * .92, C[2] + 1, .02, [h[0] * 2.4 + .1, h[1] * 2.4 + .1, h[2] * 2.4 + .1], .75 * lisse(0, .15, u) * lisse(1, .85, u), 0, 0, 1, .0011) }
    // les failles : chacune ouvre sur le ciel d'une époque ; une machine en sort, puis une autre
    FAILLES.forEach(([x, y, z, s, rot, c], i) => { const o = lisse(-.62 + i * .06, -.30 + i * .06, a), h = hex(c), pz = z + 5 * a, py = y + .15 * sin(t * .6 + i), kk = s * o * (1 + .025 * sin(t * 1.4 + i * 2)); if (o < .02) return; this.fl.met(x, py, pz, kk, Q.yxz(-x * 1.6, 0, rot + 2 * sin(t * .5 + i)), h, FAILLES[i][6] + 1); W.volute(x, py, pz - .1, s * 1.35, h, .24 * o, .5, .3); W.volute(x, -4.4, pz + 1, s * 1.6, h, .15 * o, .5, .3, .35);
      for (let j = 0; j < 2; j++) { const u = cyc(t, 8.4, i * .23 + j * .5); if (u < .02 || u > .98 || (j && i !== 4)) continue; const w = vole(ROUTES11[i], u, 0, 2); this.mach[i].met(w.p[0], w.p[1], w.p[2] + 5 * a, [1.7, 1.8, 1.8, 1.7, 1.9][i] * lisse(.01, .10, u), w.q, BLANC, 0) }
      const u = cyc(t, 8.4, i * .23); if (u > .42 && u < .8 && i < 4) { const w = vole(ROUTES11[i], .45); for (let j = 0; j < 2; j++) tir(W, V.add(w.p, [0, 0, 1 + 5 * a]), [v[0] + (i - 1.5) * 1.7, v[1] + (i % 2 ? 1.3 : -1.2), 9], borne((u - .45 - j * .03) / .2), .42, .055, i % 2 ? TIR_MAGENTA : TIR_AMBRE, 1 - fin) } });
    // un boss déjà vaincu revient : le dirigeable-forteresse sort de la faille de 1909
    { const u = lisse(-.35, .10, a); this.fort.zero().met(-10.4 + 1.6 * u + .5 * sin(t * .13), 3.6 + .2 * sin(t * .3), -21 + 5 * a + 3 * u, 3.4 * u, Q.yxz(-128 + 4 * sin(t * .17), 0, 1.2 * sin(t * .4)), BLANC, 0) }
    // quelques morceaux d'époques dérivent plus haut
    for (const D of this.D) { const z = passe(D.z, d * 1.15, 52, 6), e = lisse(-46, -34, z) * lisse(6, 1, z); if (e < .02) continue; const q = Q.yxz(D.b + t * 2, 5 * sin(t * .3 + D.z), 5 * cos(t * .26 + D.z)), y = D.y + .2 * sin(t * .5 + D.z), s = D.s * e; this.flot.met(D.x, y, z, s, q, D.c, LIV); for (const [x, zz, h, b] of D.d) { const p = tourne(q, [x * s, .02 * s, zz * s]); this.deco[D.t[1]].met(D.x + p[0], y + p[1], z + p[2], s * h * D.t[3] * .62, Q.mul(q, Q.yxz(b)), BLANC, 0) } }
    pilote(this, v, t, W); for (let i = 0; i < 4; i++) { const y = cyc(t, 1.9) * 1.9 - (i >> 1) * .16, c = i % 2 ? .24 : -.24; tir(W, [v[0] + c, v[1], v[2] - 1], [C[0] + c * 4, C[1], C[2] + 2], borne(y / .8), 1.0, .018, TIR_NOUS, .9 * (1 - fin)) }
  }
};
// ------------------------------------------------------------------ au-delà : le jour se lève, l'avion s'éloigne
EPOQUES[12] = {
  kh: 5.5, bas: ec('#ffb384'), lueur: [1.0, .46, .16], pl: 34, solD: dirSol(-3, -3.6), solC: [2.5, 1.50, .92], ombre: .7, ah: [.50, .38, .56], ab: [.40, .24, .34], brume: [40, .0088, .96, 0], G: -6.4, v: 3, av: 20, courbe: .0004, nuees: true, dk: [4.2, 1.9, .9, .9], dj: [0, 0, 0, 1], astre: [.044, 5], boite: [-24, 24, -8, 3, -60, 2],
  monte(R) { this.nu = [0, 1, 2].map(i => R.lot('cumulus' + i, 6, { genre: 1, matiere: 4 })); this.avion = [R.lot('avion5', 1, { contre: 3 }), null, [], hex('#76809A'), 1, [[0, .05, .98, .16, JETB]]]; this.avion[0].li = [...hex('#14161B'), 1]; this.lots = [...this.nu, this.avion[0]] },
  vol: (a, t) => { const u = lisse(-.62, 0, a); return [.25 * sin(t * .4) + .55 * u, -.2 + .85 * u + .1 * sin(t * .7), -6.2 * u, 7 * sin(t * .4 + 1) - 13 * u, 3 + 15 * u, -3 * cos(t * .4) - 6 * u] },
  vie(W, a, t, R) { const d = W.def, G = this.G; for (const l of this.nu) l.zero(); [[0, -11, 30, 1.6], [1, 12, 60, 1.6], [2, -20, 96, 2.2], [0, 22, 120, 2.2]].forEach(([k, x, z, s], i) => { const zz = passe(z, d, 150, 0); this.nu[k].met(x, G - 1.7, zz, s * lisse(-134, -110, zz), Q.yxz(i * 57), BLANC, 0) }); const v = R.pose, { loc } = pilote(this, v, t, W); for (const s of [-1, 1]) filet(W, loc([s * .86, .05, .62]), [0, -.03, 1], 7, .026, [1.7, 1.45, 1.25], .75) }
};
// ------------------------------------------------------------------ la régie : quel monde, quelle porte, quel avion
const PLAN = .15, XA = 1.7, RO = 1.285 * XA, FRANCHI = .405, loin = a => { const x = (.5 - a) / .4; return 30 * x + 80 * x * x * x }, loinFin = a => { const x = (1 - a) / .85; return 8.6 + 200 * x * x * x };
const CV = { la: [.30, .66, 1, .85], neuf: [1, .55, .03, 1.5], non: [.030, .042, .06, 0] };
/** Prépare le récit : programmes, mondes, anneau voyageur ; remplace les trois étapes de dessin de la scène. */
function recit(s, e) {
  const m = s.m, g = m.g, n = s.j.notes, R = scenographe(s, m), D0 = s._dessine, L0 = s._lueurs, O0 = s._ombres, P = R.P, F0 = s.j.fond.map(c => [...c]);
  R.al = Array.from({ length: 400 }, ((r) => () => { const a = [r(), r(), r(), r(), r()]; a.q = Q.yxz(a[0] * 360, a[1] * 360, a[2] * 90); return a })(hasard(23))); R.E = EPOQUES.map((E, i) => Object.assign(Object.create(E), { i }));
  R.epoque = i => { const E = R.E[i]; if (!E.pret) { R.nait(() => E.monte(R)); E.mO = R.boite(E); E.pret = true } return E };
  /** Point de vue du récit à l'âge montré ; d'un grand saut, il glisse du trajet du monde quitté à celui du monde d'arrivée. */
  const regard = (b, de) => { const v = trajet(n.ages, b); if (de === undefined) return v; const a = b - Math.min(11, Math.floor(b)), u = trajet(n.ages, de + a), w = lisse(.06, .5, a); return { oeil: V.lerp(u.oeil, v.oeil, w), cible: V.lerp(u.cible, v.cible, w), fov: lerp(u.fov, v.fov, w) } };
  /** Pose de l'avion sans ses balancements : c'est elle que vise l'anneau. */
  const visee = (k, N, a, w) => { const p = R.epoque(k).vol(a, 1.2, true), q = R.epoque(N).vol(a - 1, 1.2, true); return p.map((v, i) => lerp(v, q[i], w)) };
  // l'anneau naît dans le ciel, descend se centrer sur l'avion quand celui-ci le franchit, puis glisse jusqu'à l'œil
  const place = (k, ci, co, L, v) => {
    const dz = Math.max(1, co[2] - ci[2]), ax = [(ci[0] - co[0]) / dz + .035, (ci[1] - co[1]) / dz + .125]; if (k === 11) { const s = .5 * lisse(9, 44, L); return [lerp(0, co[0] + ax[0] * L, s), lerp(.45, co[1] + ax[1] * L, s), co[2] - L] }
    const Lp = co[2] - v[2], s = .92 * lisse(Lp * 1.02, Lp * 1.9, L); return [co[0] + lerp((v[0] - co[0]) / Lp, ax[0], s) * L, co[1] + lerp((v[1] + .12 - co[1]) / Lp, ax[1], s) * L, co[2] - L]
  };
  const A = R.anneau; A.E = { ombre: 0, lots: [R.lot('maillon', 12), R.lot('couronne', 1), R.lot('voyant', 12)], mO: new Float32Array(16), courbe: 0 }; const [LM, LC, LV] = A.E.lots;
  /** Tout ce qui dépend de l'âge et du temps ; aucune mémoire d'une image à l'autre. L'anneau relie le monde k au monde N : le suivant ou, d'un grand saut, l'époque demandée (`de` est alors le monde quitté). */
  R.regle = (age, t, de) => {
    const N = Math.min(11, Math.floor(age)) + 1, k = de ?? N - 1, a = age - N + 1, avant = k === 11 || a < .5, porte = avant && a > .03, vue = regard(age, de), co = R.vers(vue.oeil); R.age = age; R.k = k; R.a = a;
    const E0 = R.epoque(k), E1 = R.epoque(N), p0 = E0.vol(a, t), p1 = E1.vol(a - 1, t), w = lisse(.2, de === undefined ? .8 : .5, a), vi = visee(k, N, a, w), al = k === 11 ? 0 : .88 * lisse(.16, .37, a) * lisse(.72, .48, a); R.pose = p0.map((v, i) => lerp(lerp(v, p1[i], w), vi[i], al)); R.t = t;
    R.porte = porte ? { c: place(k, R.vers(vue.cible), co, k === 11 ? loinFin(a) : loin(a), vi), n: [0, 0, 1], r: RO * lisse(.03, .12, a) } : null; R.vus = porte ? [N, k] : [avant ? k : N];
    R.mondes = R.vus.map(i => { const f = i === k ? k & 1 : 1 - (k & 1), W = R.W[f], E = R.epoque(i); W.f = f; W.E = E; W.i = i; W.a = i === k ? a : a - 1; W.oe = co; W.def = E.v * t + E.av * W.a; W.nv = W.nt = 0; W.G = E.G ?? -999; W.haut = E.haut || GENS[i]; W.bas = E.bas; for (const l of E.lots) if (l.L) l.def = mod(W.def * l.k, l.L); E.vie(W, W.a, t, R); return W });
    if (porte) {
      const p = R.porte, q = lisse(.03, .12, a) * XA, u = k === 11 ? 0 : lisse(FRANCHI - .05, FRANCHI + .02, a), z = -30 * (k + (k === 11 ? 0 : N - k) * lisse(FRANCHI - .1, FRANCHI + .06, a)), tour = 1.6 * sin(t * .5); LM.zero(); LC.zero(); LV.zero(); LC.met(...p.c, q, Q.yxz(0, 0, -z + tour));
      for (let i = 0; i < 12; i++) { const qi = Q.yxz(0, 0, -30 * i + tour), v0 = i < k ? CV.la : i === k ? CV.neuf : CV.non, v1 = i < N ? CV.la : i === N ? CV.neuf : CV.non, ec = i > k && i <= N ? 5 * bosse(FRANCHI - .04, FRANCHI, FRANCHI + .01, FRANCHI + .08, a) : 0; LM.met(...p.c, q, qi); LV.met(...p.c, q, qi, mix3(v0, v1, u), lerp(v0[3], v1[3], u) * (1 + .12 * sin(t * 2.2 - i * .52)) + ec) }
      const F = R.epoque(k), H = R.epoque(N), B = A.E; for (const c of ['solC', 'ah', 'ab', 'lueur']) B[c] = mix3(F[c], H[c], .35); B.solD = F.solD; B.pl = F.pl; B.kh = F.kh; B.brume = F.brume; B.dk = F.dk; A.haut = F.haut || GENS[k]; A.bas = F.bas; A.G = F.G ?? -999; A.def = 0; A.a = a
    }
  };
  /** Qu'y a-t-il devant la caméra ? La galerie (haut de page, sortie) ou le récit. */
  const loinDe = cam => V.dot(V.sub(cam, n.c), e.N);
  const vp3 = (vp, mod_) => M4.mul(M4.mul(vp, mod_), R.M), cam3 = (mod_, cam) => { const C = M4.pt(M4.inv(mod_), cam); return [C, R.vers(C)] };
  R.e = e; R.actif = () => e.m > .003; R.besoin = () => { if (e.gal) return e.monde; const b = borne(e.b ?? 0, 0, 12); if (!R.sort) return b; const k = Math.min(11, Math.floor(b)); return lerp(b, b - k < FRANCHI ? k : Math.min(11, k + 1), lisse(.05, 5, R.sort)) };
  /* le monde quitté ne compte plus une fois l'anneau loin derrière */ const lien = b => !e.gal && b - Math.floor(e.b ?? 0) < .8 ? e.de : undefined; R.prepare = () => { const b = R.besoin(); R.regle(b, e.h, lien(b)) };
  /** La caméra de la page va au rythme du défilement, celle du récit au rythme de la scène : la seconde remplace la première, tant que la page ne l'emmène pas ailleurs. */
  const corrige = C => {
    const a = trajet(n.ages, e.age), s = lisse(2.5, .05, V.long(V.sub(C, a.oeil))); if (e.b === e.age && e.de === undefined || !(s > 0)) return null;
    const v = regard(borne(e.b ?? 0, 0, 12), e.de), tg = f => Math.tan(f * RAD / 2), Z = M4.un(), A1 = M4.inv(M4.regard(a.oeil, a.cible)), B1 = M4.regard(V.lerp(a.oeil, v.oeil, s), V.lerp(a.cible, v.cible, s)); Z[0] = Z[5] = tg(a.fov) / tg(lerp(a.fov, v.fov, s)); return { vue: M4.mul(A1, B1), champ: M4.mul(A1, M4.mul(Z, B1)) }
  };
  const cartes = () => { for (const W of R.mondes) { R.remplit(W, R.vpm || M4.un(), R.cam || [0, 2, 8], null, 0, R.t); R.carte(W, W.f) } };
  s._ombres = function (t) { O0.call(this, t); if (R.actif()) { R.prepare(); cartes() } };
  s._dessine = function (vp, mod_, cam, t, opt) {
    if (!R.actif()) return D0.apply(this, arguments); let [C, c] = cam3(mod_, cam); const z = loinDe(C), gal = z > PLAN + .01 /* juste devant le trou, jamais entre lui et la surface de l'anneau */, fin = gal && e.age !== undefined && V.long(V.sub(C, n.fin.oeil)) < .3, saut = e.fixe && fin !== e.finVu; e.finVu = fin; if (saut) { e.rendu = false; anime(s, e.tv, 0, e); anime(s, e.tv, 0, e); O0.call(this, t) } e.rendu = true; R.tri = 0; if (!gal || z < R.z - .02) e.clos = false;
    // la page se ferme en plein récit : l'âge ne bouge plus et la caméra quitte sa course
    R.sort = !gal && e.age !== undefined && e.age === R.ap && e.age > .02 ? V.long(V.sub(C, trajet(n.ages, e.age).oeil)) : 0; if (R.sort < .05) R.sort = 0; R.ap = e.age;
    if (gal !== e.gal) {
      if (gal && !fin && R.C) { const X = V.sub(V.lerp(R.C, C, R.z / (R.z - z)), n.c); { const b = R.besoin(), i = Math.min(11, Math.floor(b)); e.monde = b - i < .5 ? lien(b) ?? i : i + 1 } if (V.long(X) > .75) { e.vol = { X, h: e.h }; e.D = X; deplace(s, e, X); O0.call(this, t) } }
      e.gal = gal; R.prepare(); cartes(); g.bindFramebuffer(g.FRAMEBUFFER, m.ms.f); g.viewport(0, 0, m.l, m.h) }
    const K = R.K = gal || e.age === undefined ? null : corrige(C), vpm = vp3(vp, K ? M4.mul(mod_, K.champ) : mod_), vpi = M4.inv(vpm); if (K) c = cam3(M4.mul(mod_, K.vue), cam)[1]; R.vpm = vpm; R.cam = c; R.C = C; R.z = z; R.trou = gal && !fin ? 1.22 * lisse(0, 1, Math.min(e.m, e.ouv)) : 0;
    if (gal) { if (R.trou > 0) { let d = V.add(n.c, V.mul(e.N, PLAN)); if (e.D) d = V.add(d, e.D); for (const k of ['cuit', 'inst']) { g.useProgram(P[k].p); g.uniform4f(P[k].u.uTrou, ...d, R.trou); g.uniform4f(P[k].u.uTrouN, ...e.N, 0) } const p = {}; for (const k of ['cuit', 'inst']) { p[k] = m.progs[k]; m.progs[k] = P[k] } try { D0.apply(this, arguments) } finally { for (const k in p) m.progs[k] = p[k] } const q = R.vers(d); R.trouP = { c: q, n: [0, 0, 1], r: R.trou } } else D0.apply(this, arguments) }
    g.disable(g.CULL_FACE); g.depthFunc(g.LEQUAL); if (gal) { const y = e.vol ? lisse(0, .8, (e.h - e.vol.h) / VOL) : 1, V0 = R.mondes[0]; s.j.fond[0] = y < 1 ? mix3(V0.haut, F0[0], y) : F0[0]; s.j.fond[1] = y < 1 ? mix3(V0.bas, F0[1], y) : F0[1]; if (R.trou > 0) { const W = V0; R.remplit(W, vpm, c, R.trouP, 2, t); R.monde(W, W.f, vpi) } g.bindVertexArray(null); g.enable(g.CULL_FACE); return }
    for (const W of R.mondes) R.remplit(W, vpm, c, R.porte, !R.porte ? 0 : W.i === R.k ? 1 : 2, t); const dev = R.mondes[R.mondes.length - 1]; s.j.fond[0] = dev.haut; s.j.fond[1] = dev.bas;
    R.monde(dev, dev.f, vpi); if (R.porte) { R.remplit(A, vpm, c, R.porte, 0, t); R.lie(A, dev.f); R.lots(A.E.lots, true); R.monde(R.mondes[0], R.mondes[0].f, vpi) } g.bindVertexArray(null); g.enable(g.CULL_FACE)
  };
  s._lueurs = function (vp, mod_, vue, opt) {
    if (!R.actif()) return L0.apply(this, arguments); const w = M4.mul(M4.mul(vue, R.K ? M4.mul(mod_, R.K.vue) : mod_), R.M), X = [w[0], w[4], w[8]], Y = [w[1], w[5], w[9]];
    if (e.gal) { if (R.trou > 0) { const W = R.mondes[0]; R.voiles(W, W.f, X, Y); const b = 1 - R.trou / 1.22; R.membrane(W, { ...R.trouP, r: R.trou * 1.012 }, [0, 0, 0, 0], [.45, 1.0, 1.25, .8 + 5 * b]) } return L0.apply(this, arguments) }
    if (R.porte) { const W = R.mondes[0], p = R.porte, x = R.a - FRANCHI, v = R.pose; R.voiles(W, W.f, X, Y); g.bindBufferBase(g.UNIFORM_BUFFER, 1, A.u); R.membrane(A, p, [(v[0] - p.c[0]) / p.r, (v[1] - p.c[1]) / p.r, x > 0 ? x * 13 : 0, x > 0 && R.k < 11 ? 1.6 * exp(-x * 20) : 0], [.55, 1.05, 1.3, .55 + 1.2 * exp(-Math.abs(x) * 30)]) }
    const W = R.mondes[R.mondes.length - 1]; R.voiles(W, W.f, X, Y); g.bindVertexArray(null)
  };
  R.fini = () => { s.j.fond[0] = F0[0]; s.j.fond[1] = F0[1] }; return R
}
// ------------------------------------------------------------------ l'entrée dans la page
/** Programmes à préparer un par un, pendant que la galerie tourne : l'ouverture de la page ne saccade pas. */
const chantiers = s => { const m = s.m; return [['objet', N_OBJET, F_OBJET], ['ombre', N_OMBRE, F_OMBRE], ['ciel', N_CIEL_, F_CIEL_], ['volute', N_VOLUTE, F_VOLUTE], ['trait', N_TRAIT, F_TRAIT], ['membrane', N_MEMB, F_MEMB], ['nuees', N_NUEES, F_NUEES], ...EPOQUES.map((E, i) => E.eau && ['eau' + i, N_EAU, F_EAU(E.eau)]).filter(Boolean)].map(([k, a, b]) => () => m.prog('barrier_' + k, a, b)) };
const VOL = .62, YB = .42, BLOC = ['onde0', 'onde1', 'onde2', 'onde3', 'onde4', 'onde5', 'onde6', 'onde7', 'plaque', 'choc', 'couronne', 'voyant'], RIEN = [0, 0, 0];
/** L'anneau de la galerie d'un seul bloc : couronne, segments, voyants et surface d'énergie. */
function deplace(s, e, D) { for (const nom of BLOC) { const o = s.inst[nom]; for (let i = 0; i < o.n; i++) for (let k = 0; k < 3; k++) o.D[i * 12 + k] += D[k] } for (const i of e.blocs || (e.blocs = [...e.seg, s.num('verrous'), s.num('fond_onde')])) { s.P[i * 16 + 3] = D[0]; s.P[i * 16 + 7] = D[1]; s.P[i * 16 + 11] = D[2] } }
/** Tant que l'anneau n'est pas revenu, un bourrelet de nuage comble l'entaille où il repose ; il s'écarte quand l'anneau s'y pose, puis retombe. */
function bourrelet(s, e, x) { const { C, U, N } = e, o = lisse(.74, 1.30, x), k = lisse(2.5, 1.15, x); for (let i = 0; i < 44; i++) { const a = e.al[i + 30], r = .115 + .15 * a[3] * a[3], u = -1.14 + 2.28 * (i + a[4]) / 44, z = (a[0] - .5) * .22 + (a[0] < .5 ? -1 : 1) * o * (.22 + .34 * a[1]); s.copie('bouffee', i, C[0] + U[0] * u + N[0] * z, YB - .50 * r - .10 * u + .13 * o * (1 - o) * 4 * a[2] - .14 * o, C[2] + U[2] * u + N[2] * z, r * k, e.q[i], [1.04, .98, 1.02]) } }
/** Bas de page : ciel dégagé, un seul avion, qui franchit l'anneau et s'éloigne jusqu'à se perdre dans la brume. */
function auLoin(s, e, dt) {
  const c = e.cal, n = e.n, F = n.fin; for (const [nom, x, y] of [['dirigeable', -13, 3], ['station', 12, 3]]) { const D = s.inst[nom].D; D[0] += x * c; D[1] += y * c }
  if (e.finVu) { for (let i = 0; i < 6; i++) { s.nombre(`avion${i}`, 0); if (i < 3) s.nombre(`helice${i}`, 0) } for (const k in s.inst) if (/^ennemi/.test(k)) s.nombre(k, 0); for (const k of ['tir', 'debris', 'bouffee']) s.nombre(k, 0); for (let j = 0; j < 40; j++) s.poser(`trace${j}`, 0, RANGE, 0); for (let i = 0; i < 5; i++) s.lueur(i, 0, RANGE, 0, 0, RIEN, 0) }
  if (c < .06) return;
  const z = V.norm(V.sub(F.cible, F.oeil)), x = V.norm(V.cross(z, [0, 1, 0])), y = V.cross(x, z), u = q => { const l = -.5 + 1.1 * exp(q * .115), w = lisse(.3, 5.4, l), a = lerp(.02, -.075, lisse(12, 30, q)) + .010 * sin(q * .5), b = lerp(-.05, .115, lisse(10, 28, q)) + .005 * sin(q * .8); return V.add(F.oeil, V.add(V.mul(z, l), V.add(V.mul(x, lerp(1.05, a * l, w)), V.mul(y, lerp(-.72, b * l, w))))) }, q = mod(e.h - (e.debutFin ?? 0) + 11, 36) + 16 * (1 - c), p = u(q), d = V.norm(V.sub(u(q + .3), p)), b = base(d, .30 * bosse(10, 16, 20, 30, q) + .07 * sin(q * .7)), k = .72;
  s.copie('avion5', 0, p[0], p[1], p[2], k, quat(b), [1.5, 1.5, 1.5], 0); const w = V.add(p, V.mul(b[2], (n.nez[5][1] + .03) * k)); s.lueur(0, w[0], w[1], w[2], .10 * k, [1.2, 3.4, 5], .6)
}
// [âge du contact, bruit, force, hauteur] : machine touchée (1909, 1919), roues sur le pont, mur qui cède, relais abattu, entrées du Moissonneur et du Maëlstrom
const COUPS = [[.115, 'explosion', .7, 1.1], [1.165, 'explosion', .6, .95], [2.155, 'impact', .4, 1.2], [3.15, 'impact', .9, .7], [7.10, 'explosion', .8, 1], [8.62, 'boss', .55, 1.1], [10.62, 'boss', .8, .9]];
/** Les bruits du jeu, au contact même, dans les deux sens de lecture ; rien si la lecture saute (plus de quatre étapes par seconde). */
function bruits(e) {
  const a1 = e.b === undefined ? undefined : reel(e), a0 = e.a0, t = e.h, t0 = e.t0; e.a0 = a1; e.t0 = t; if (!e.bruit || a0 === undefined || a1 === undefined || e.gal || Math.abs(a1 - a0) > Math.min(.5, 4 * (t - t0))) return;
  if (a1 !== a0) { const av = a1 > a0, k = Math.floor(Math.min(a0, a1)) + FRANCHI; if (k < 11 && a0 < k !== a1 < k) e.bruit('signal', .8, av ? 1 : .82); for (const [z, nom, f, h] of COUPS) if (a0 < z !== a1 < z) e.bruit(nom, f, av ? h : h * .85) }
  // étape posée : le Dépasseur passe puis tire, l'éclair frappe, un rocher proche touche le sol
  const k = Math.round(a1), bat = (P, d) => Math.floor(t / P + d) > Math.floor(t0 / P + d); if (Math.abs(a1 - k) > .08 || !(t - t0 < .2)) return;
  if (k === 5) { if (bat(T5, F5 - .98 / T5)) e.bruit('roquette', .5, .9); if (bat(T5, F5 - 1.42 / T5)) e.bruit('tir', .4, 1) } else if (k === 8) { if (bat(T8, .36)) e.bruit('explosion', .55, .8) } else if (k === 10) for (let i = 0; i < 6; i++) if (bat(T10, i / 6 + .28)) { const z = 14 * hasard(Math.floor(t / T10 + i / 6) * 13 + i * 5 + 1)(); if (z < 4.5) e.bruit('impact', .7 - .08 * z, .85) }
}
/** « Réduire les animations » : la page rejoue trois secondes de scène à chaque étape, puis fige l'image. Chaque rejeu repart du même point et finit à l'instant de l'image fixe de l'étape. */
const reprise = (e, t) => { e.fixe = true; e.finVu = false; e.dec = 0; e.vol = e.D = null; e.coup = e.tv = undefined; e.h = e.age === undefined ? t : 5 + 2.2 * Math.round(e.age) - POSE + t };
/** La scène suit la lecture à son propre rythme (`e.b`, l'âge montré) : un geste vif n'escamote pas la traversée de l'anneau. D'un grand saut, on n'en fait qu'une : l'anneau s'ouvre droit sur l'époque demandée, et `e.de` garde le monde quitté. */
function suivre(e, dt) {
  const T = e.age; if (T === undefined || e.b === undefined || e.fixe || e.gal && (T < .5 || T > 11.5)) { e.b = e.T = T; e.de = undefined; return } if (!dt) return;
  // la page rejoint la position lue de 7 par seconde : on sait d'avance où elle va (sauf si l'âge a été posé d'un coup)
  const g = exp(-7 * dt), q = T - e.T, C = borne(T + (Math.abs(q) > 12.5 * (1 - g) ? 0 : q * g / (1 - g)), 0, 11), n = Math.min(11, Math.floor(e.b)), a = e.b - n; e.T = T; const sort = e.R && e.R.sort > 0; let N = n + 1, p = e.de ?? n; e.elan = lerp(e.elan || 0, Math.min(12, Math.abs(C - (e.vise ?? C)) / dt), 1 - exp(-12 * dt)); e.vise = C;
  // l'autre côté de l'anneau ne se choisit que tant qu'on ne le voit pas
  if (n < 11 && !sort) { if (a < .06) N = C - p > 1.5 ? Math.round(C) : p + 1; else if (a > (e.de === undefined ? .8 : .52)) p = N - C > 1.5 ? Math.round(C) : e.de === undefined || a > .8 ? n : p }
  const de = p === N - 1 ? undefined : p; let x = N - 1 + a, y = T;
  if (sort) y = n > 10 || a < FRANCHI ? n : N; // la page se ferme : on finit dans le monde le plus proche, sans plus en changer
  // pendant un grand saut : franchir si l'époque visée est plus loin que le monde quitté, sinon reculer ; si elle est entre les deux, franchir puis choisir un autre anneau
  else if (de !== undefined) { const plus = C > p + .5; y = a < .5 ? plus ? Math.max(C, N - .4) : N - 1 + borne(T - p, 0, .02) : plus ? Math.max(T, N - .15) : Math.min(N - 1 + T - p, N - .6) }
  // en remontant loin, on attend juste derrière l'anneau que le geste se calme, au plus une demi-seconde : il s'ouvrira du premier coup sur la bonne époque
  if (!sort && de !== undefined && a > .52 && e.elan > 2.5 && (e.tenu = (e.tenu || 0) + dt) < .5) y = Math.max(y, N - .44); else if (a < .5) e.tenu = 0;
  const d = y - x, v = lerp(2.4, .54, N > 11 ? 0 : bosse(.10, .22, .47, .58, a)) * Math.min(1.8, 1 + 1.2 * Math.max(0, Math.abs(d) - .8));
  x = Math.abs(d) < 6e-4 ? y : x + Math.sign(d) * Math.min(Math.abs(d) * (1 - exp(-dt * 10)), v * dt); e.b = de === undefined ? x : borne(x, N - 1, N - 1e-6); e.de = de
}
/** L'époque où l'on est vraiment, pendant un grand saut aussi. */
const reel = e => { const n = Math.min(11, Math.floor(e.b)), a = e.b - n; return e.de !== undefined && a < .5 ? e.de + a : e.b };
function passage(s, t, dt, e) {
  suivre(e, dt); const page = e.age !== undefined, f = k => e.fixe && !dt ? 1 : 1 - exp(-dt * k); if (!page && e.m <= .003) { if (e.R) e.R.fini(); if (e.vol) { e.vol = e.D = null; deplace(s, e, RIEN) } if (e.file.length && (e.pas = (e.pas || 0) + 1) % 9 === 0) e.file.shift()(); e.gal = true; e.clos = false; e.monde = e.ouv = e.cal = 0; e.nb = 1; return }
  if (!e.R) e.R = s.recit = recit(s, e); const R = e.R;
  // les époques suivantes se préparent une à une, bien avant qu'on y arrive
  if ((e.pas = (e.pas || 0) + 1) % 5 === 0) { const i = R.E.findIndex(E => !E.pret); if (i >= 0) R.epoque(i) }
  bruits(e);
  // l'anneau de la galerie : il accompagne la caméra qui sort, se repose sur les nuages, puis se referme sur l'époque quittée
  if (e.vol) { const x = (e.h - e.vol.h) / VOL, g = 1 - lisse(0, 1, x), y = Math.max(0, x - 1); if (y > 1.6) { e.vol = e.D = null; deplace(s, e, RIEN) } else { const X = e.vol.X; bourrelet(s, e, x); e.D = [X[0] * g, X[1] * g - .06 * exp(-y * 4) * sin(y * 11), X[2] * g]; deplace(s, e, e.D) } }
  if (e.finVu) { if (!e.clos) e.debutFin = e.h - (e.fixe ? 4 : 0); e.clos = true; e.cal = 1; e.monde = e.ouv = 0; e.nb = 12 } else { e.cal *= 1 - f(2.6); if (e.cal < .002) e.cal = 0; e.nb += (e.monde + 1 - e.nb) * f(7) }
  if (!e.gal) e.ouv = 1; else { const veut = page && !e.clos && (!e.monde || e.vol && e.h - e.vol.h < VOL * 1.15); e.ouv += ((veut ? 1 : 0) - e.ouv) * f(veut ? 4 : 6); if (!veut && e.ouv < .01) e.monde = e.ouv = 0 }
  if (e.cal > 0) { const k = 1 - e.cal; for (let i = 0; i < 8; i++) { const o = s.inst[`onde${i}`]; if (k < .01) o.n = 0; else o.D[3] = k } if (k < .01) { s.nombre('plaque', 0); s.nombre('choc', 0) } else s.inst.plaque.D[3] = k; auLoin(s, e, dt) }
}
