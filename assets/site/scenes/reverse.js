// FULL REVERSE — un derby de foire, deux mises en scène dans la même arène.
// Accueil : une manche libre, six voitures simulées à pas fixe (moteur, adhérence, suspension, chocs entre boîtes orientées) ; elles reculent pour frapper du coffre, fument, s'arrêtent, puis regagnent leur place.
// Page : un seul derby, de huit voitures à une, calculé d'avance par reverse.py et relu selon l'âge du récit, dans les deux sens. La voiture k+1 s'éteint à l'âge k+½, quand le nombre affiché change.
// La tôle plie pour de bon : un champ d'enfoncement par choc déplace les sommets, le même calcul fait suivre les roues ; les plis fins, l'usure et la terre sont rendus au point près.
import { hasard, borne, lisse, lerp, M4, Q, V, RAD, Ressort, trajet as trajetPage, dUnTrait } from '../moteur.js';
export const POSE = 2.98;
const H = 1 / 120, G = 1.766, BOUCLE = 30, FIN = 21, PLAN = 21.75, GARE = 22.4, RANGE = 28.9, GRAINE = 243, EV = .18;
const MU = .86, ACC = 1.42, VMAX = 2.05, BRAQUE = .62, TAU = Math.PI * 2;
// places de départ à l'accueil : dos à dos, trois à gauche, trois à droite [x du nez, z, sens] ; les deux autres voitures attendent au parc
const PLACES = [[-2.86, -1.02, -1], [-2.90, -1.88, -1], [-2.86, -2.74, -1], [2.86, -1.02, 1], [2.90, -1.88, 1], [2.86, -2.74, 1]], RANG = [0, 1, 2, 3, 4, 5], PARC = [[-3.18, -.58, -1.12], [-3.61, -.53, -1.16]];
const sol = (x, z) => .42 * Math.min(1, Math.max(0, (-z - .7) / 2.95)) ** 1.7 + .10 * Math.min(1, Math.abs(x) / 3.4) ** 4;
const pente = (x, z, o) => { const u = Math.min(1, Math.max(0, (-z - .7) / 2.95)), w = Math.min(1, Math.abs(x) / 3.4); o[0] = w < 1 ? .4 * w * w * w / 3.4 * Math.sign(x) : 0; o[1] = u > 0 && u < 1 ? -.714 * u ** .7 / 2.95 : 0; return o };
const cale = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a };
const lin = h => [0, 2, 4].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 });
/** couleur à calculer pour que l'écran montre exactement celle de la page (inverse de la courbe finale du moteur) */
const exact = c => { const h = Math.max(...c); if (h > .76) { const p = Math.min(1.18, .0576 / Math.max(1e-3, 1 - h) + .52), g = 1 - 1 / (.15 * (p - h) + 1); c = c.map(v => Math.max(0, (v - h * g) / (1 - g)) * p / h) } const n = Math.min(...c), k = (n < .04 ? .4 * Math.sqrt(n) : n + .04) - n; return c.map(v => v + k) };
const CHEMISES = ['3E8F6A', '4C7FB8', 'C9483B', 'E0B23A', '7A5BB0', '8A8F98', '5FA8A0', 'EDE3C8', '2B2B31', '8C2F39', 'B8743A', '9FB34A'].map(h => [0, 2, 4].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.6 * 1.05)), PEAUX = [[1, 1, 1], [.80, .72, .66], [.52, .44, .38], [.30, .26, .23]];
const NACELLES = [[.58, .065, .044], [.07, .21, .48], [.74, .44, .04], [.05, .27, .14], [.19, .1, .43], [.85, .77, .58]], OR = [1, 1, 1];
const NP = 106, NF = 122, NC = 6, NE = 70, NM = 60, NL = 240;

// ------------------------------------------------------------------ état
export const debut = (s, m) => dUnTrait(parEtapes(s, m));
export function* parEtapes(s, m) {
  const n = s.j.notes; if (n.roue[1] > .1) n.roue = n.roue.map(v => v * EV); const r = hasard(3), [X0, ZB, ZF, C] = n.arene, q = Math.SQRT1_2, dc = (X0 - C - ZB) * q, da = (X0 - C + ZF) * q;
  const e = { n, murs: [[1, 0, X0], [-1, 0, X0], [0, -1, -ZB], [0, 1, ZF], [q, -q, dc], [-q, -q, dc], [q, q, da], [-q, q, da]].map(m => Float64Array.from(m)), boucle: -1, pas: 0, V: [], joies: [], jr: 0, chocs: [], feu: -9, ff: 0, r: null };
  e.V = n.auto.slice(0, 6).map(a => ({ ...a, xa: a.xa * EV, xr: a.xr * EV })).map((a, i) => ({
    a, i, m: a.m, I: a.m * ((a.av + a.ar) ** 2 + 4 * a.l * a.l) / 12 * 1.12, x: 0, z: 0, h: 0, vx: 0, vz: 0, w: 0, y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, d: 0, dv: 0, gaz: 0, sp: new Float64Array(4), al: 0, at: 0,
    fx: 1, fz: 0, rx: 0, rz: 1, hl: 0, hw: 0, bx: 0, bz: 0, vl: 0
  }));
  // le public : places relevées dans la composition
  const P = e.P = []; for (const [x, y, z, dx, dz, px, pz, cap, k, rg, f] of n.public) for (let j = 0; j < rg; j++) for (let i = 0; i < k; i++) if (r() < f) { const c = cap + (r() - .5) * 30, X = x + dx * i + px * j, Z = z + dz * i + pz * j; P.push({ x: X, y: y + .072 * j, z: Z, q: Q.yxz(c), q2: Q.yxz(c, -5), c: CHEMISES[r() * 12 | 0], p: PEAUX[r() * 4 | 0], e: .92 + r() * .14, f: r() * TAU, a: Math.atan2(X, -Z - .4) / Math.PI + .5, k: .55 + .45 * r(), t: r() * .16 }) }
  e.po = { b: new Float64Array(NP + NF).fill(-99), D: new Float32Array((NP + NF) * 12), i: 0, j: 0 };
  e.ec = new Float32Array(NE * 14); e.ie = 0; e.mo = new Float32Array(NM * 14); e.im = 0; for (let i = 0; i < NE; i++) e.ec[i * 14] = -1; for (let i = 0; i < NM; i++) e.mo[i * 14] = -1;
  for (const c of ['corps_a', 'tete_a', 'corps_l', 'tete_l']) { s.inst[c].sansOmbre = true; while (P.length > s.inst[c].max) P.splice(P.length * .37 | 0, 1) }
  depart(e, 0); e.dec = 0; e.sim = 0; yield; yield* recit(s, m, e); return e;
}
function depart(e, T0) {
  e.r = hasard(GRAINE); e.f = hasard(5); e.pas = 0; e.T0 = T0; e.plan = null; e.chocs.length = 0;
  for (const c of e.V) {
    const [nx, z, sg] = PLACES[RANG[c.i]]; c.x = nx - sg * c.a.av; c.z = z; c.h = sg > 0 ? 0 : Math.PI; if (!T0) c.y = c.vy = c.p = c.vp = c.r = c.vr = 0; c.vx = c.vz = c.w = c.d = c.dv = c.gaz = c.al = c.at = c.vl = 0;
    c.pv = 100; c.hors = false; c.mode = 0; c.tm = 0; c.att = [0, .19, .43][c.i % 3] + .04 * (c.i > 2); c.cible = null; c.dern = null; c.el = [0, -2]; c.bute = 0; c.but = null; c.tc = -9; c.cr = c.cf = c.sr = c.sf = 0; c.kr = c.kf = 1; c.br = c.bf = 0; c.ar_ = c.af_ = 0; c.cap = c.vcap = 0; c.cof = c.vcof = 0; c.fan = 0; c.vfan = 0; c.pend = 0; c.qui = null; c.rep = 0; boite(c);
  }
  for (const c of e.V) c.cible = e.V[RANG.indexOf((RANG[c.i] + 3) % 6)]; // la première charge : celle d'en face
}
function boite(c) {
  const a = c.a; c.fx = Math.cos(c.h); c.fz = -Math.sin(c.h); c.rx = -c.fz; c.rz = c.fx;
  const av = a.xa + (a.av - a.xa) * c.kf, ar = -a.xr + (a.ar + a.xr) * c.kr, o = (av - ar) / 2; c.hl = (av + ar) / 2; c.hw = a.l * .98; c.bx = c.x + c.fx * o; c.bz = c.z + c.fz * o; c.lav = av; c.lar = ar;
}

// ------------------------------------------------------------------ poussière, fumée, éclats (trajectoires calculées depuis leur naissance)
/** nouvelle bouffée, à la place de la plus usée des suivantes */
function bouffee(e, T, g, x, y, z, vx, vy, vz, r0, r1, vie, f) { // g : 0 poussière, 1 vapeur, 2 fumée noire, 3 étincelle
  const o = e.po, D = o.D, a = g ? NP : 0, n = g ? NF : NP, d = g ? o.j : o.i; let i = a + d, m = -1; for (let q = 0; q < 14; q++) { const c = a + (d + q) % n, u = (T - o.b[c]) / (D[c * 12 + 8] || 1); if (u > m) { m = u; i = c } if (u >= 1) break } if (g) o.j = (i - a + 1) % n; else o.i = (i - a + 1) % n; const k = i * 12; o.b[i] = T; D[k] = x; D[k + 1] = y; D[k + 2] = z; D[k + 3] = vx; D[k + 4] = vy; D[k + 5] = vz; D[k + 6] = r0; D[k + 7] = r1; D[k + 8] = vie; D[k + 9] = f; D[k + 10] = g; D[k + 11] = g ? 1 : .55 + .62 * e.f();
}
function eclats(e, T, x, y, z, vx, vz, c, n, motte) {
  const r = e.f, D = motte ? e.mo : e.ec, N = motte ? NM : NE; for (let q = 0; q < n; q++) { const i = motte ? e.im : e.ie; if (motte) e.im = (i + 1) % N; else e.ie = (i + 1) % N; const k = i * 14, a = r() * TAU, v = .25 + r() * .75; D[k] = T; D[k + 1] = x + (r() - .5) * .1; D[k + 2] = y; D[k + 3] = z + (r() - .5) * .1; D[k + 4] = vx * (.3 + r() * .6) + Math.cos(a) * v; D[k + 5] = .5 + r() * .9; D[k + 6] = vz * (.3 + r() * .6) + Math.sin(a) * v; D[k + 7] = r() * TAU; D[k + 8] = (r() - .5) * 26; D[k + 9] = motte ? .5 + r() * .9 : .45 + r() * .8; const g = r() < .22 ? null : c; D[k + 10] = g ? g[0] : .42; D[k + 11] = g ? g[1] : .42; D[k + 12] = g ? g[2] : .40; D[k + 13] = r() * TAU }
}
function volent(D, N) { for (let i = 0; i < N; i++) { const k = i * 14; if (D[k] < 0 || D[k + 5] === 0 && D[k + 4] === 0) continue; D[k + 5] -= G * H; D[k + 1] += D[k + 4] * H; D[k + 2] += D[k + 5] * H; D[k + 3] += D[k + 6] * H; D[k + 7] += D[k + 8] * H; if (D[k + 1] > 3.18 && D[k + 4] > 0 || D[k + 1] < -3.18 && D[k + 4] < 0) D[k + 4] *= -.4; if (D[k + 3] > -.34 && D[k + 6] > 0 || D[k + 3] < -3.46 && D[k + 6] < 0) D[k + 6] *= -.4; const y = sol(D[k + 1], D[k + 3]) + .006; if (D[k + 2] < y) { D[k + 2] = y; if (D[k + 5] < -.18) { D[k + 5] *= -.34; D[k + 4] *= .62; D[k + 6] *= .62; D[k + 8] *= .5 } else D[k + 4] = D[k + 5] = D[k + 6] = D[k + 8] = 0 } } }

// ------------------------------------------------------------------ dynamique d'une voiture
const GR = [0, 0];
function roule(e, c, T) {
  const a = c.a, m = c.m, vl = c.vx * c.fx + c.vz * c.fz, vt = c.vx * c.rx + c.vz * c.rz, N = m * G / 2; let Fl = 0, Ft = 0, M = 0;
  c.d += borne(c.dv - c.d, -4.5 * H, 4.5 * H); const cd = Math.cos(c.d), sd = Math.sin(c.d), frein = c.hors || c.mode === 9;
  for (let k = 0; k < 2; k++) { // essieu avant (k=0, braqué), essieu arrière
    const b = k ? -a.e : a.e, lat = vt - c.w * b, lo = k ? vl : vl * cd - lat * sd, la = k ? lat : vl * sd + lat * cd; let fm = frein ? -MU * N * Math.tanh(lo * 9) : c.gaz * m * ACC * .5 * Math.max(0, 1 - Math.abs(vl) / VMAX * (Math.sign(vl) === Math.sign(c.gaz) ? 1 : -1)) - lo * m * .06; const mx = MU * N; fm = borne(fm, -mx, mx);
    const fy = -Math.sqrt(Math.max(.16, 1 - (fm / mx) ** 2)) * mx * Math.tanh(la / (Math.abs(lo) + .22) * (frein ? 3 : 5.5)), l = k ? fm : fm * cd + fy * sd, t = k ? fy : -fm * sd + fy * cd; Fl += l; Ft += t; M -= t * b; // couple autour de y : f avant pousse à droite → cap diminue
    if (Math.abs(la) > .42 && Math.abs(la) + Math.abs(lo) > .5 && e.f() < .11 * Math.abs(la)) for (const g of [-1, 1]) if (e.f() < .5) poudre(e, T, c, b, g * a.v, .13, .6);
    if (k && Math.abs(c.gaz) > .5 && Math.abs(vl) < 1.1 && e.f() < .038) poudre(e, T, c, b, (e.f() < .5 ? -1 : 1) * a.v, .12, .55);
  }
  pente(c.x, c.z, GR); const pf = c.hors ? 0 : .55; c.vx += (c.fx * Fl + c.rx * Ft) / m * H - G * GR[0] * pf * H; c.vz += (c.fz * Fl + c.rz * Ft) / m * H - G * GR[1] * pf * H; c.w += M / c.I * H; c.w *= 1 - .6 * H;
  if (frein && c.vx * c.vx + c.vz * c.vz < .0009 && Math.abs(c.w) < .06) { c.vx *= .8; c.vz *= .8; c.w *= .8 }
  c.x += c.vx * H; c.z += c.vz * H; c.h = cale(c.h + c.w * H); const r = e.n.roue[1]; for (let i = 0; i < 4; i++) c.sp[i] += (frein ? 0 : vl / r + (i < 2 || !c.gaz ? 0 : c.gaz * 14 * Math.max(0, 1 - Math.abs(vl) * 1.2))) * H;
  c.al = Fl / m; c.at = Ft / m;
}
function poudre(e, T, c, lx, lz, r, f) { const r_ = e.f, x = c.x + c.fx * lx + c.rx * lz, z = c.z + c.fz * lx + c.rz * lz; bouffee(e, T, 0, x, sol(x, z) + .02, z, c.vx * .25 + (r_() - .5) * .2, .10 + r_() * .12, c.vz * .25 + (r_() - .5) * .2, r * .5, r * (2.0 + 1.4 * r_()), 1.0 + r_() * .9, f) }
/** caisse sur ses quatre ressorts : pompage, tangage (nez levé > 0), roulis (toit vers la droite > 0) */
function suspend(c, e, T) {
  const a = c.a, m = c.m, K = m * 128 / 4, D = m * 8.6 / 4; let F = -m * G, Mp = c.al * m * .085, Mr = -c.at * m * .085;
  for (let i = 0; i < 4; i++) { const x = i < 2 ? a.e : -a.e, z = i & 1 ? a.v : -a.v, y = c.y + c.p * x - c.r * z, v = c.vy + c.vp * x - c.vr * z, f = Math.max(0, m * G / 4 - K * y - D * v); F += f; Mp += f * x; Mr -= f * z }
  const av = c.vy; c.vy += F / m * H; c.vp += Mp / (m * .072) * H; c.vr += Mr / (m * .026) * H; c.y += c.vy * H; c.p += c.vp * H; c.r += c.vr * H;
  if (c.p > .5) { c.p = .5; c.vp = Math.min(0, c.vp) } if (c.p < -.5) { c.p = -.5; c.vp = Math.max(0, c.vp) } if (c.r > .5) { c.r = .5; c.vr = Math.min(0, c.vr) } if (c.r < -.5) { c.r = -.5; c.vr = Math.max(0, c.vr) } if (c.y < -.03) { c.y = -.03; c.vy = Math.max(0, c.vy) }
  // tôle : longueur du tronçon, pli, capot et coffre qui battent, fanion
  const R = (v, d, but, k, am) => d + ((but - v) * k - d * am) * H; c.sr = R(c.kr, c.sr, 1 - .46 * c.cr, 900, 26); c.kr += c.sr * H; c.sf = R(c.kf, c.sf, 1 - .44 * c.cf, 900, 26); c.kf += c.sf * H;
  const ha = c.hors ? .95 : c.cf * .38, ho = c.cr > .62 ? .9 : c.cr * .34; c.vcap += ((ha - c.cap) * 210 - c.vcap * 7 - (c.vy - av) * 160) * H; c.cap += c.vcap * H; if (c.cap < ha * .6) { c.cap = ha * .6; c.vcap *= -.35 } if (c.cap > 1.5) { c.cap = 1.5; c.vcap *= -.3 }
  c.vcof += ((ho - c.cof) * 210 - c.vcof * 7 - (c.vy - av) * 160) * H; c.cof += c.vcof * H; if (c.cof < ho * .6) { c.cof = ho * .6; c.vcof *= -.35 } if (c.cof > 1.7) { c.cof = 1.7; c.vcof *= -.3 }
  c.vfan += (((c.hors ? 1.75 : 0) - c.fan) * 60 - c.vfan * 5) * H; c.fan += c.vfan * H;
}

// ------------------------------------------------------------------ chocs : boîtes orientées, axes séparateurs, face découpée, impulsions et frottement
const CO = [{ x: 0, z: 0, d: 0, j: 0, f: 0 }, { x: 0, z: 0, d: 0, j: 0, f: 0 }], NN = [0, 0];
function contacts(A, B) {
  const dx = B.bx - A.bx, dz = B.bz - A.bz; if (dx * dx + dz * dz > (A.hl + B.hl + .2) ** 2) return 0; let best = 1e9, ref = 0, nx = 0, nz = 0;
  for (let k = 0; k < 4; k++) { const R = k < 2 ? A : B, ax = k & 1 ? R.rx : R.fx, az = k & 1 ? R.rz : R.fz, s = dx * ax + dz * az, o = A.hl * Math.abs(A.fx * ax + A.fz * az) + A.hw * Math.abs(A.rx * ax + A.rz * az) + B.hl * Math.abs(B.fx * ax + B.fz * az) + B.hw * Math.abs(B.rx * ax + B.rz * az) - Math.abs(s); if (o <= 0) return 0; if (o < best - 1e-4) { best = o; ref = k; nx = s < 0 ? -ax : ax; nz = s < 0 ? -az : az } }
  const R = ref < 2 ? A : B, I = ref < 2 ? B : A, sg = ref < 2 ? 1 : -1, ux = nx * sg, uz = nz * sg, lon = !(ref & 1), hN = lon ? R.hl : R.hw, hT = lon ? R.hw : R.hl, tx = lon ? R.rx : R.fx, tz = lon ? R.rz : R.fz, df = I.fx * ux + I.fz * uz, dr = I.rx * ux + I.rz * uz; let mx, mz, qx, qz, h;
  if (Math.abs(df) > Math.abs(dr)) { const s = -Math.sign(df); mx = I.bx + I.fx * s * I.hl; mz = I.bz + I.fz * s * I.hl; qx = I.rx; qz = I.rz; h = I.hw } else { const s = -Math.sign(dr); mx = I.bx + I.rx * s * I.hw; mz = I.bz + I.rz * s * I.hw; qx = I.fx; qz = I.fz; h = I.hl }
  const m0 = (mx - R.bx) * tx + (mz - R.bz) * tz, qt = qx * tx + qz * tz; let a = -h, b = h; if (Math.abs(qt) > 1e-6) { let u = (-hT - m0) / qt, v = (hT - m0) / qt; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v) } if (a > b) return 0; let n = 0;
  for (const w of [a, b]) { const x = mx + qx * w, z = mz + qz * w, d = hN - ((x - R.bx) * ux + (z - R.bz) * uz); if (d > 0) { const c = CO[n++]; c.x = x; c.z = z; c.d = d; c.j = c.f = 0 } } NN[0] = nx; NN[1] = nz; return n;
}
const cx = (c, k) => c.vx + c.w * (k.z - c.z), cz = (c, k) => c.vz - c.w * (k.x - c.x);
function choque(e, A, B, T) {
  const n = contacts(A, B); if (!n) return; const [nx, nz] = NN, tx = -nz, tz = nx; let v0 = 0, ex = 0, ez = 0; for (let i = 0; i < n; i++) { const k = CO[i]; k.v = (cx(B, k) - cx(A, k)) * nx + (cz(B, k) - cz(A, k)) * nz; v0 = Math.min(v0, k.v); ex += k.x / n; ez += k.z / n }
  for (let it = 0; it < 5; it++) for (let i = 0; i < n; i++) {
    const k = CO[i], ra = (k.z - A.z) * nx - (k.x - A.x) * nz, rb = (k.z - B.z) * nx - (k.x - B.x) * nz, kn = 1 / A.m + 1 / B.m + ra * ra / A.I + rb * rb / B.I, vn = (cx(B, k) - cx(A, k)) * nx + (cz(B, k) - cz(A, k)) * nz; let j = -(vn + (k.v < -.35 ? .16 * k.v : 0)) / kn; const jo = k.j; k.j = Math.max(0, jo + j); j = k.j - jo; pousse(A, -j * nx, -j * nz, -ra * j); pousse(B, j * nx, j * nz, rb * j);
    const qa = (k.z - A.z) * tx - (k.x - A.x) * tz, qb = (k.z - B.z) * tx - (k.x - B.x) * tz, kt = 1 / A.m + 1 / B.m + qa * qa / A.I + qb * qb / B.I, vt = (cx(B, k) - cx(A, k)) * tx + (cz(B, k) - cz(A, k)) * tz; let f = -vt / kt; const fo = k.f; k.f = borne(fo + f, -.38 * k.j, .38 * k.j); f = k.f - fo; pousse(A, -f * tx, -f * tz, -qa * f); pousse(B, f * tx, f * tz, qb * f);
  }
  let d = 0; for (let i = 0; i < n; i++) d = Math.max(d, CO[i].d); const c = Math.max(0, d - .004) * .35, s = 1 / (1 / A.m + 1 / B.m); A.x -= nx * c * s / A.m; A.z -= nz * c * s / A.m; B.x += nx * c * s / B.m; B.z += nz * c * s / B.m; boite(A); boite(B); if (v0 < -.32 && !(A.qui === B && T - A.tq < .16)) heurt(e, A, B, ex, ez, nx, nz, -v0, T); A.con = T; B.con = T;
}
function pousse(c, jx, jz, q) { c.vx += jx / c.m; c.vz += jz / c.m; c.w += q / c.I }
function mure(e, c, T) {
  if (Math.abs(c.x) < 2.35 && c.z > -2.9 && c.z < -.9) return;
  for (const m of e.murs) for (let i = 0; i < 4; i++) { const a = i < 2 ? c.hl : -c.hl, b = i & 1 ? c.hw : -c.hw, x = c.bx + c.fx * a + c.rx * b, z = c.bz + c.fz * a + c.rz * b, d = m[0] * x + m[1] * z - m[2]; if (d <= 0) continue; const k = CO[0]; k.x = x; k.z = z; const nx = -m[0], nz = -m[1], vn = cx(c, k) * nx + cz(c, k) * nz, ra = (z - c.z) * nx - (x - c.x) * nz, j = Math.max(0, -vn * (vn < -.4 ? 1.12 : 1) / (1 / c.m + ra * ra / c.I)); pousse(c, j * nx, j * nz, ra * j); const tx = -nz, tz = nx, qa = (z - c.z) * tx - (x - c.x) * tz, vt = cx(c, k) * tx + cz(c, k) * tz, f = borne(-vt / (1 / c.m + qa * qa / c.I), -.35 * j, .35 * j); pousse(c, f * tx, f * tz, qa * f); c.x += nx * d * .5; c.z += nz * d * .5; boite(c); c.con = T; if (vn < -.5 && T - c.tc > .2) { cogne(e, c, x, z, -vn * .7, nx, nz, T, true); eclats(e, T, x, sol(x, z) + .05, z, 0, 0, OR, 4, true); for (let k = 0; k < 5; k++) { const v = e.f() * .5; bouffee(e, T, 0, x, sol(x, z) + .04, z, nx * v + (e.f() - .5) * .5, .12 + e.f() * .2, nz * v + (e.f() - .5) * .5, .06, .22 + e.f() * .14, 1 + e.f() * .8, .75) } } }
}
const portiere = (c, x, z) => { const a = (x - c.x) * c.fx + (z - c.z) * c.fz, b = (x - c.x) * c.rx + (z - c.z) * c.rz; return b < -c.a.l * .7 && a > -.02 && a < .15 }; // côté gauche, la portière orange du pilote
/** un choc franc entre deux voitures */
function heurt(e, A, B, x, z, nx, nz, v, T) {
  A.qui = B; B.qui = A; A.tq = B.tq = T; const za = cogne(e, A, x, z, v * 2 * B.m / (A.m + B.m), -nx, -nz, T), zb = cogne(e, B, x, z, v * 2 * A.m / (A.m + B.m), nx, nz, T), y = sol(x, z), r = e.f, f = borne(v / 2.2, .15, 1.3); e.chocs.push({ t: T - e.T0, a: A.i, b: B.i, za, zb, v, x, z, porte: portiere(A, x, z) || portiere(B, x, z) });
  for (let i = 0, n = 4 + f * 10 | 0; i < n; i++) { const a = r() * TAU, w = .25 + r() * .55; bouffee(e, T, 0, x + Math.cos(a) * .08, y + .03 + r() * .06, z + Math.sin(a) * .08, Math.cos(a) * w * f, .16 + r() * .34 * f, Math.sin(a) * w * f, .11, .25 + r() * .28 * f, 1.1 + r() * 1.2, .85) }
  if (v > .7) for (let i = 0; i < 4 + f * 7; i++) bouffee(e, T, 3, x + (r() - .5) * .1, y + .08 + r() * .05, z + (r() - .5) * .1, (r() - .5) * 2.8, .6 + r() * 1.5, (r() - .5) * 2.8, .034, .012, .22 + r() * .38, 1.5); eclats(e, T, x, y + .10, z, (A.vx + B.vx) / 2, (A.vz + B.vz) / 2, r() < .5 ? A.a.c : B.a.c, f * 7 | 0, false); eclats(e, T, x, y + .02, z, 0, 0, OR, f * 6 | 0, true);
  if (v > .55) { e.feu = T; e.ff = f; e.joies[e.jr] = { t: T, x, z, f: Math.min(1, v / 1.8) ** 2, d: 1 }; e.jr = (e.jr + 1) % 4 }
}
function cogne(e, c, x, z, dv, nx, nz, T, mur) { // zone touchée, dégâts, froissement, cabrage ; (nx, nz) : sens de la poussée reçue
  const lx = (x - c.x) * c.fx + (z - c.z) * c.fz, lz = (x - c.x) * c.rx + (z - c.z) * c.rz, pf = nx * c.fx + nz * c.fz, pr = nx * c.rx + nz * c.rz; let zo = lx > c.lav * .72 && pf < -.35 ? 1 : lx < -c.lar * .72 && pf > .35 ? 2 : lz < 0 ? 3 : 4; c.tc = T; const u = borne(dv, 0, 2.6), k = mur ? .45 : 1;
  if (zo === 1) { c.cf = Math.min(1, c.cf + .27 * u * k); c.pv -= 17 * u * k } else if (zo === 2) { c.cr = Math.min(1, c.cr + .21 * u * k); c.pv -= 6.5 * u * k } else c.pv -= 11 * u * k;
  c.bf = borne(c.bf + (lx > 0 ? 1 : .35) * pr * u * .085 * k, -.30, .30); c.br = borne(c.br - (lx > 0 ? .35 : 1) * pr * u * .085 * k, -.30, .30); if (zo === 1) c.af_ = borne(c.af_ + (e.r() - .35) * .16 * u, -.12, .26); if (zo === 2) c.ar_ = borne(c.ar_ + (e.r() - .3) * .18 * u, -.10, .32);
  const s = Math.min(.42, .24 * u * k); c.vy += s * .42; c.vp += s * (zo === 1 ? 3.7 : zo === 2 ? -3.7 : lx * 5); c.vr += -s * 4.4 * pr; if (c.cr > .5 && !c.pend && zo === 2) c.pend = e.r() < .5 ? -1 : 1; if (zo !== 1) c.vcap += u * 2.2; if (zo !== 2) c.vcof += u * 2.2; return zo;
}

// ------------------------------------------------------------------ conduite
function place(e, c, x, z) { let d = 9; for (const m of e.murs) d = Math.min(d, m[2] - m[0] * x - m[1] * z); return d }
function vise(e, c) { // la meilleure cible : proche, dans l'axe du coffre, pas par la portière du pilote
  let b = null, s = 1e9; for (const o of e.V) { if (o === c || o.hors) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), ec = Math.abs(cale(Math.atan2(dz, -dx) - c.h)), lx = -(dx * o.fx + dz * o.fz), lz = -(dx * o.rx + dz * o.rz), k = d + .62 * ec + (lz < -.1 && lx > -.15 ? .7 : 0) + (o === c.dern ? 1.1 : 0) + e.r() * .8 + Math.hypot(o.x, o.z + 1.9) * .18; if (k < s) { s = k; b = o } } return b;
}
/** où reprendre de l'élan : un point libre, en marche avant, d'où le coffre regardera la cible */
function elan(e, c, o) {
  const r = e.r; let b = null, s = 1e9; for (let q = 0; q < 16; q++) {
    const a = (r() - .5) * 3.3, d = .45 + r() * 1.05, x = c.x + Math.cos(c.h + a) * d, z = c.z - Math.sin(c.h + a) * d, p = place(e, c, x, z); let k = Math.abs(a) * .22 + (p < .5 ? (.5 - p) * 6 : 0);
    if (o) { const g = Math.hypot(o.x - x, o.z - z); k += Math.abs(g - 1.5) * .7 + Math.abs(cale(Math.atan2(o.z - z, x - o.x) - c.h - 2 * a)) * .45 } for (const v of e.V) if (v !== c) { const f = Math.hypot(v.x - x, v.z - z), m = Math.hypot(v.x - (x + c.x) / 2, v.z - (z + c.z) / 2); if (f < .75) k += (.75 - f) * 2.4; if (m < .5) k += (.5 - m) * 2.4 } if (k < s) { s = k; b = [x, z] }
  } return b;
}
function conduit(e, c, T) {
  if (c.hors) { c.gaz = 0; c.dv = 0; return } const t = T - c.tm; if (c.att > 0) { c.att -= 4 * H; c.gaz = 0; return }
  if (!c.cible || c.cible.hors) c.cible = vise(e, c); const o = c.cible, vl = c.vx * c.fx + c.vz * c.fz; if (!o && !c.but) { c.gaz = 0; c.mode = 9; return }
  if (c.vx * c.vx + c.vz * c.vz < .02) c.bute += 4 * H; else c.bute = 0;
  if (c.mode === 0) { // recule vers la cible, en visant là où elle sera
    let bx, bz; if (c.but) { bx = c.but[0]; bz = c.but[1]; if (Math.hypot(bx - c.x, bz - c.z) < .42 || T > c.but[2]) c.but = null } else { const g = -((o.x - c.x) * o.rx + (o.z - c.z) * o.rz) < -.05 ? .30 : .12, q = Math.min(.55, Math.hypot(o.x - c.x, o.z - c.z) / 1.9); bx = o.x - o.fx * g + o.vx * q; bz = o.z - o.fz * g + o.vz * q }
    const er = cale(Math.atan2(bz - c.z, c.x - bx) - c.h), mur = place(e, c, c.x - c.fx * (c.lar + .16), c.z - c.fz * (c.lar + .16)); c.dv = borne(-er * 1.5, -BRAQUE, BRAQUE) * (vl > .1 ? -1 : 1); c.gaz = Math.abs(er) > .9 ? -.7 : -1;
    if (Math.abs(er) > 1.7 || c.bute > .42 && t > .5 || T - c.tc < .30 && T - c.tc > .08 && t > .35 || mur < .03 && t > .5) { c.mode = 1; c.tm = T; c.dern = c.cible; if (!c.but) c.cible = vise(e, c); c.el = elan(e, c, c.but ? { x: c.but[0], z: c.but[1] } : c.cible); c.bute = 0 }
  } else { // se dégage en marche avant vers son point d'élan
    const [x, z] = c.el, dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), er = cale(Math.atan2(-dz, dx) - c.h), p = .08 + Math.max(0, vl) * .24, mur = place(e, c, c.x + c.fx * (c.lav + p), c.z + c.fz * (c.lav + p)); c.gaz = d < .45 ? .55 : .95; c.dv = borne(er * 1.5, -BRAQUE, BRAQUE) * (vl < -.1 ? -1 : 1);
    let nez = false; for (const q of e.V) if (q !== c) { for (let k = 0; k < 3; k++) { const u = k * .16, x = q.x + (q.vx - c.vx) * u - c.x, z = q.z + (q.vz - c.vz) * u - c.z, a = x * c.fx + z * c.fz, b = Math.abs(x * c.rx + z * c.rz); if (a > 0 && a < c.lav + .30 + (k ? 0 : Math.max(0, vl) * .22) && b < .32) nez = true } }
    if (d < .22 || Math.abs(er) > 1.75 && t > .3 || t > 2.1 || (mur < .02 || nez) && t > .12 || c.bute > .35 && t > .4) { c.mode = 0; c.tm = T; c.bute = 0; if (!c.but) c.cible = vise(e, c) }
  }
}
function etat(e, c, T) { // vapeur du radiateur, moteur mort, épave
  const r = e.f, cx_ = c.x + c.fx * c.lav * .72, cz_ = c.z + c.fz * c.lav * .72, y = sol(c.x, c.z) + .19; if (!c.hors && c.pv <= 0 && T - e.T0 < FIN - 1) { c.hors = true; c.vcap += 9; c.gaz = 0; e.joies[e.jr] = { t: T + .1, x: c.x, z: c.z, f: 1, d: 1.2 }; e.jr = (e.jr + 1) % 4; for (let i = 0; i < 5; i++) bouffee(e, T, 2, cx_, y, cz_, (r() - .5) * .3, .25 + r() * .3, (r() - .5) * .3, .06, .24, 1.6, .8) }
  if (c.hors) { if (r() < 11 * H) { const g = r(); bouffee(e, T, 2, cx_ + (r() - .5) * .12, y, cz_ + (r() - .5) * .12, .02 + r() * .14, .27 + r() * .28, -.05 + (r() - .5) * .10, .06, .22 + g * g * .46, 2.2 + r() * 1.4, .96 - .40 * g) } }
  else if (c.pv < 55 && r() < (c.pv < 28 ? 11 : 7) * H) bouffee(e, T, 1, cx_ + (r() - .5) * .07, y - .03, cz_ + (r() - .5) * .07, c.vx * .3 + .05 + (r() - .5) * .08, .30 + r() * .16, c.vz * .3 + (r() - .5) * .08, .035, .13 + r() * .10, .8 + r() * .5, c.pv < 28 ? .40 : .26);
  if (c.pend && !c.hors && Math.abs(c.vx) + Math.abs(c.vz) > .5 && r() < 16 * H) { const x = c.x - c.fx * c.lar + c.rx * c.pend * c.a.l, z = c.z - c.fz * c.lar + c.rz * c.pend * c.a.l; bouffee(e, T, 3, x, sol(x, z) + .012, z, c.vx * .4 + (r() - .5) * .5, .2 + r() * .4, c.vz * .4 + (r() - .5) * .5, .012, .006, .22 + r() * .15, 1) }
}

// ------------------------------------------------------------------ fin de manche : chacun regagne sa place, trajets choisis sans croisement
const bez = (a, b, c, d, u) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d }, dbez = (a, b, c, d, u) => { const v = 1 - u; return 3 * v * v * (b - a) + 6 * v * u * (c - b) + 3 * u * u * (d - c) };
const trajet = n => ({ x: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n), s: new Float32Array(n), k: new Float32Array(n), L: [0, 0], w: [0, 0], n: 1, N: 0, l: 0, dep: 0, dur: 1 });
/** trajet en un ou deux temps, S = [x0,z0,x1,z1,x2,z2,x3,z3,sens] par temps → positions, caps, longueurs cumulées */
function trace(S, n, nt, o) {
  let i = 0, l = 0; o.n = n; for (let q = 0; q < n; q++) { const p = S[q], l0 = l; for (let j = i ? 1 : 0; j <= nt; j++) { const u = j / nt, x = bez(p[0], p[2], p[4], p[6], u), z = bez(p[1], p[3], p[5], p[7], u), g = Math.min(.999, Math.max(.001, u)), c = Math.atan2(-dbez(p[1], p[3], p[5], p[7], g) * p[8], dbez(p[0], p[2], p[4], p[6], g) * p[8]); if (i) l += Math.hypot(x - o.x[i - 1], z - o.z[i - 1]); o.x[i] = x; o.z[i] = z; o.h[i] = i ? o.h[i - 1] + cale(c - o.h[i - 1]) : c; o.s[i] = l; i++ } o.L[q] = l - l0; o.w[q] = Math.sqrt(l - l0 + .12) }
  o.N = i; o.l = l; o.k[0] = o.k[i - 1] = 0; for (let j = 1; j < i - 1; j++) { const d = o.s[j + 1] - o.s[j - 1]; o.k[j] = d > 1e-4 ? (o.h[j + 1] - o.h[j - 1]) / d : 0 } return o;
}
/** chemin parcouru à l'avancement q (0..1) : départ et arrivée en douceur, arrêt au changement de sens */
function chemin(o, q) { const W = o.n > 1 ? o.w[0] + o.w[1] : o.w[0]; q = borne(q) * W; const i = o.n > 1 && q > o.w[0] ? 1 : 0, u = borne((q - (i ? o.w[0] : 0)) / o.w[i]); return (i ? o.L[0] : 0) + o.L[i] * (u * u * u * (u * (u * 6 - 15) + 10) * .5 + u * u * (3 - 2 * u) * .5) }
function lire(o, s, R) { let a = 0, b = o.N - 1; while (b - a > 1) { const m = a + b >> 1; if (o.s[m] <= s) a = m; else b = m } const d = o.s[b] - o.s[a], u = d > 1e-6 ? borne((s - o.s[a]) / d) : 0; R[0] = o.x[a] + (o.x[b] - o.x[a]) * u; R[1] = o.z[a] + (o.z[b] - o.z[a]) * u; R[2] = o.h[a] + (o.h[b] - o.h[a]) * u; R[3] = o.k[a] + (o.k[b] - o.k[a]) * u; return R }
const R4 = [0, 0, 0, 0], NQ = 32, DT = (RANGE - GARE) / NQ, PASSES = 4, ESSAIS = 40, TOURS = 3;
function releve(c, o) { for (let q = 0; q <= NQ; q++) { lire(o, chemin(o, (q * DT - o.dep) / o.dur), R4); c.ti[q * 4] = R4[0]; c.ti[q * 4 + 1] = R4[1]; c.ti[q * 4 + 2] = Math.cos(R4[2]); c.ti[q * 4 + 3] = -Math.sin(R4[2]) } }
function planifie(e) { // quelques essais à chaque pas : une voiture après l'autre, puis on recommence en tenant compte des autres
  if (!e.plan) { e.plan = { V: [...e.V].sort((a, b) => Math.abs(b.x) - Math.abs(a.x)), i: 0, k: 0, r: hasard(11), S: [new Float64Array(9), new Float64Array(9)], o: trajet(32) }; for (const c of e.V) { c.co = 1e9; c.tr = c.tr || trajet(96); c.ti = c.ti || new Float32Array((NQ + 1) * 4); c.pret = false } } const P = e.plan; if (P.i >= 6 * PASSES) return;
  const c = P.V[P.i % 6], [nx, z1, sg] = PLACES[RANG[c.i]], x1 = nx - sg * c.a.av, h1 = sg > 0 ? 0 : Math.PI, r = P.r, S = P.S; if (P.k === 0 && c.pret) { c.co = juge(e, c, c.tr, 1e9) }
  for (let q = 0; q < ESSAIS; q++) {
    const deux = r() < .75, d0 = r() < .5 ? 1 : -1; let hx = c.x, hz = c.z, hh = c.h, n = 0; if (deux) { const mx = borne(c.x + (r() - .5) * 2.6, -2.6, 2.6), mz = -.72 - r() * 2.36, mh = h1 + (r() - .5) * 2.8, l = Math.hypot(mx - hx, mz - hz), a = l * (.2 + r() * .4), b = l * (.2 + r() * .4), p = S[n++]; p[0] = hx; p[1] = hz; p[2] = hx + Math.cos(hh) * a * d0; p[3] = hz - Math.sin(hh) * a * d0; p[4] = mx - Math.cos(mh) * b * d0; p[5] = mz + Math.sin(mh) * b * d0; p[6] = mx; p[7] = mz; p[8] = d0; hx = mx; hz = mz; hh = mh }
    const l = Math.hypot(x1 - hx, z1 - hz), a = l * (.2 + r() * .45), b = l * (.25 + r() * .55), p = S[n++]; p[0] = hx; p[1] = hz; p[2] = hx + Math.cos(hh) * a; p[3] = hz - Math.sin(hh) * a; p[4] = x1 - Math.cos(h1) * b; p[5] = z1 + Math.sin(h1) * b; p[6] = x1; p[7] = z1; p[8] = 1;
    const o = trace(S, n, 14, P.o); o.dep = (c.hors ? 1.1 : 0) + r() * r() * 2.4; o.dur = Math.min(RANGE - GARE - o.dep, 2.9 + o.l * .55 + r() * .8); const co = juge(e, c, o, c.co); if (co < c.co) { c.co = co; const d = o.dep, u = o.dur; trace(S, n, 40, c.tr); c.tr.dep = d; c.tr.dur = u; c.pret = true; c.neuf = true }
  }
  if (++P.k >= TOURS) { if (c.neuf) releve(c, c.tr); c.neuf = false; P.i++; P.k = 0 }
}
function juge(e, c, o, max) {
  let C = o.l * .30 + (o.n - 1) * .2 + o.dep * .12 + Math.max(0, o.l / o.dur - 1.15) * 2; for (let i = 1; i < o.N - 1; i++) { const k = Math.abs(o.k[i]); if (k > 1.3) C += Math.min(3, k - 1.3) * 7 / o.N } if (C > max) return C;
  for (let q = 0; q <= NQ; q++) {
    const t = q * DT; lire(o, chemin(o, (t - o.dep) / o.dur), R4); const x = R4[0], z = R4[1], fx = Math.cos(R4[2]), fz = -Math.sin(R4[2]); for (let s = -.33; s < .4; s += .66) { const d = place(e, c, x + fx * s, z + fz * s); if (d < .17) C += (.17 - d) * 8 }
    for (const v of e.V) { if (v === c) continue; let vx = v.x, vz = v.z, gx = v.fx, gz = v.fz; if (v.pret) { const T = v.ti, k = q * 4; vx = T[k]; vz = T[k + 1]; gx = T[k + 2]; gz = T[k + 3] } else if (t > 1.2) continue; const ex = vx - x, ez = vz - z; if (ex * ex + ez * ez > 1.0) continue; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const d = Math.hypot(ex + gx * b * .28 - fx * a * .28, ez + gz * b * .28 - fz * a * .28); if (d < .42) C += (.42 - d) * 6 } }
    if (C > max) return C;
  } return C;
}
function range(e, c, T, t) { // suit son trajet ; la caisse vit sur ses ressorts, les bosses ressortent une à une
  const o = c.tr; if (!o) return; const u = t - GARE, q = (u - o.dep) / o.dur; lire(o, chemin(o, q), R4); const vx = (R4[0] - c.x) / H, vz = (R4[1] - c.z) / H, w = cale(R4[2] - c.h) / H, vl = vx * Math.cos(R4[2]) - vz * Math.sin(R4[2]), ov = c.vl; c.al = borne((vl - ov) / H, -2.4, 2.4) * .9; c.at = borne(-vl * w, -2, 2); c.vl = vl; c.vx = vx; c.vz = vz; c.w = w; c.x = R4[0]; c.z = R4[1]; c.h = cale(R4[2]);
  c.d += borne(borne(Math.atan(R4[3] * 2 * c.a.e) * 1.0, -BRAQUE, BRAQUE) * (q > 0 && q < 1 ? 1 : 0) - c.d, -3.5 * H, 3.5 * H); for (let i = 0; i < 4; i++) c.sp[i] += vl / e.n.roue[1] * H; const a = Math.abs(vl); if (e.f() < a * .05) poudre(e, T, c, (vl > 0 ? -1 : 1) * c.a.e, (e.f() < .5 ? -1 : 1) * c.a.v, .10, .45); boite(c);
  const p = c.rep, seuil = (p ? o.dep + .35 + p * .7 : Math.max(.15, o.dep - .45)) + (c.i % 3) * .12; if (u > seuil && p < 4) { c.rep++; const s = .34; if (p === 0 && c.hors) { c.hors = false; c.vfan -= 6 } if (p === 0) { c.bf *= .3; c.br *= .3; c.vr += s * 3 } if (p === 1) { c.cr = 0; c.ar_ = 0; c.pend = 0; c.vp -= s * 3; c.vy += s * .5 } if (p === 2) { c.cf = 0; c.af_ = 0; c.vp += s * 3; c.vy += s * .5 } if (p === 3) { c.bf = c.br = 0; c.pv = 100; c.vcap -= 4; c.vcof -= 4 } for (let i = 0; i < 3; i++) poudre(e, T, c, (p === 1 ? -1 : 1) * c.a.e * (p ? 1 : 0), (e.f() - .5) * .3, .10, .5) }
}

// ------------------------------------------------------------------ un pas de 1/120 s
function pas(e) {
  const t = e.pas * H, T = e.T0 + t; e.pas++;
  if (t < GARE) {
    if (t >= FIN && !e.fin) { e.fin = true; for (const c of e.V) { c.mode = 9; c.gaz = 0; c.but = null } e.joies[e.jr] = { t: T, x: 0, z: -2, f: 1.4, d: 1.7 }; e.jr = (e.jr + 1) % 4; e.feu = T; e.ff = 1 } if (t < FIN) { e.fin = false; if (!(e.pas & 3)) for (const c of e.V) conduit(e, c, T) }
    for (const c of e.V) { roule(e, c, T); boite(c) } for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) choque(e, e.V[i], e.V[j], T); for (const c of e.V) mure(e, c, T); if (t >= PLAN) planifie(e);
  } else for (const c of e.V) range(e, c, T, t);
  for (const c of e.V) { suspend(c, e, T); if (t < GARE + 1.2) etat(e, c, T) } volent(e.ec, NE); volent(e.mo, NM);
  if (t > RANGE + .3 && t < BOUCLE - .4 || t < .5) for (const c of e.V) if (e.f() < .06) { poudre(e, T, c, -c.a.e, (e.f() < .5 ? -1 : 1) * c.a.v, .09, .45); c.vr += (e.f() - .5) * .22 } // moteurs qui grondent
}

// ================================================================== LE DERBY ENREGISTRÉ
const dec = (L, p) => { const o = new Float32Array(L.length); let d = 0, v = 0; for (let i = 0; i < L.length; i++) { d += L[i]; v += d; o[i] = v * p } return o }; // différences secondes entières → suite
/** lecture lissée d'une suite relevée 30 fois par seconde */
const lit = (A, u) => { const n = A.length - 1; u = u < 0 ? 0 : u > n ? n : u; const i = Math.min(n - 1, u | 0), t = u - i, b = A[i], c = A[i + 1], a = i ? A[i - 1] : b, d = i < n - 1 ? A[i + 2] : c; return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))) };
const B = 0, U = 1, E = 2, M_ = 3, R_ = 4, T_ = 5, C = 6, K = 7, NV = 8; // boulon, burin, enclume, masse, rivet, etau, chignole, tenaille
/** l'horloge du derby : l'âge du récit → des secondes ; le temps ralentit autour des grands chocs (même formule que reverse.py) */
function horloge(dur, ral) {
  const T0 = [0]; for (const d of dur) T0.push(T0[T0.length - 1] + d); const F = ral.map(r => { const n = 1000, q = new Float64Array(n + 1), w = s => { let v = 1; for (const c of new Set(r)) if (c !== .5) v -= .55 * Math.exp(-(((s - c - .012) / .030) ** 2)); return v }; for (let i = 1; i <= n; i++) q[i] = q[i - 1] + (w(i / n) + w((i - 1) / n)) / 2; const z = q[n]; for (let i = 0; i <= n; i++) q[i] /= z; return q });
  const T = a => { a = borne(a, 0, dur.length); const k = Math.min(dur.length - 1, a | 0), u = (a - k) * 1000, i = Math.min(999, u | 0); return T0[k] + dur[k] * (F[k][i] + (F[k][i + 1] - F[k][i]) * (u - i)) };
  const age = t => { let k = 0; while (k < dur.length - 1 && t >= T0[k + 1]) k++; const v = borne((t - T0[k]) / dur[k]), q = F[k]; let a = 0, b = 1000; while (b - a > 1) { const m = a + b >> 1; if (q[m] <= v) a = m; else b = m } return k + (a + (v - q[a]) / Math.max(1e-9, q[b] - q[a])) / 1000 };
  return { T, age, fin: T0[dur.length] }
}
/** la caisse sur ses ressorts, les roues, le capot et le coffre qui battent : joués une fois au chargement, relus ensuite dans les deux sens */
function dynamique(D, c, a, n) {
  const X = D.X[c], Z = D.Z[c], Hc = D.H[c], N = X.length, o = {}; for (const k of ['y', 'p', 'r', 'sa', 'sr', 'st', 'cap', 'cof', 'vl', 'de']) o[k] = new Float32Array(N); let y = 0, vy = 0, p = 0, vp = 0, r = 0, vr = 0, cap = 0, vc = 0, cof = 0, vo = 0, sa = 0, sr = 0, ha = 0, ho = 0, k = 0, gi = 0, g = 0; const Kc = D.kicks[c], gz = D.gaz[c], h = 1 / 30, e = a.e, v = a.v, rr = n.roue[1];
  const st = new Float32Array(N); for (let i = 0; i < N; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1), vx = (X[i1] - X[i0]) / (i1 - i0) / h, vz = (Z[i1] - Z[i0]) / (i1 - i0) / h, w = (Hc[i1] - Hc[i0]) / (i1 - i0) / h, fx = Math.cos(Hc[i]), fz = -Math.sin(Hc[i]); o.vl[i] = vx * fx + vz * fz; o.de[i] = vx * -fz + vz * fx; st[i] = Math.abs(o.vl[i]) > .10 ? borne(Math.atan(w / o.vl[i] * 2 * e), -BRAQUE, BRAQUE) : NaN }
  { let q = 0; for (let i = N - 1; i >= 0; i--) { if (st[i] === st[i]) q = st[i]; else st[i] = q } } for (let j = 0; j < 2; j++) { let q = st[0]; for (let i = 0; i < N; i++) st[i] = q += (st[i] - q) * .28; for (let i = N - 1; i >= 0; i--) st[i] = q += (st[i] - q) * .28 } o.st = st;
  for (let i = 0; i < N; i++) {
    o.y[i] = y; o.p[i] = p; o.r[i] = r; o.cap[i] = cap; o.cof[i] = cof; o.sa[i] = sa; o.sr[i] = sr; const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1), fx = Math.cos(Hc[i]), fz = -Math.sin(Hc[i]), ax = (X[i1] - 2 * X[i] + X[i0]) / h / h, az = (Z[i1] - 2 * Z[i] + Z[i0]) / h / h, al = borne(ax * fx + az * fz, -2.6, 2.6), at = borne(-ax * fz + az * fx, -2.4, 2.4); while (gi < gz.length && gz[gi] <= i) { g = gz[gi + 1]; gi += 2 }
    for (let q = 0; q < 4; q++) {
      const t = i * h + q * H; while (k < Kc.length && Kc[k][0] <= t) { const [, u, zo, , pr] = Kc[k++], s = Math.min(.42, .24 * u); vy += s * .42; vp += s * (zo === 0 ? 3.7 : zo === 1 ? -3.7 : 0); vr -= s * 4.4 * pr; if (zo === 0) { vc += u * 5; ha = Math.min(.42, ha + .16 * u) } else vc += u * 2.2; if (zo === 1) { vo += u * 5; ho = Math.min(.62, ho + .13 * u) } else vo += u * 2.2 }
      let F = -G, Mp = al * .085, Mr = -at * .085; for (let w = 0; w < 4; w++) { const lx = w < 2 ? e : -e, lz = w & 1 ? v : -v, f = Math.max(0, G / 4 - 32 * (y + p * lx - r * lz) - 2.15 * (vy + vp * lx - vr * lz)); F += f; Mp += f * lx; Mr -= f * lz }
      const av = vy; vy += F * H; vp += Mp / .072 * H; vr += Mr / .026 * H; y += vy * H; p = borne(p + vp * H, -.5, .5); r = borne(r + vr * H, -.5, .5); if (y < -.03) { y = -.03; vy = Math.max(0, vy) }
      vc += ((ha - cap) * 210 - vc * 9 - (vy - av) * 160) * H; cap += vc * H; if (cap < ha * .6) { cap = ha * .6; vc *= -.35 } if (cap > 1.2) { cap = 1.2; vc *= -.3 } vo += ((ho - cof) * 210 - vo * 9 - (vy - av) * 160) * H; cof += vo * H; if (cof < ho * .6) { cof = ho * .6; vo *= -.35 } if (cof > 1.3) { cof = 1.3; vo *= -.3 }
      const vl = o.vl[i], pat = g ? g * 13 * Math.max(0, 1 - Math.abs(vl) * 1.3) : 0; sa += vl / rr * H; sr += (vl / rr + pat) * H
    }
  } return o
}
/** boîtes au sol : la distance d'un point au rectangle d'une voiture, et le recouvrement de deux rectangles */
const boxe = (x, z, h, av, ar, l) => { const fx = Math.cos(h), fz = -Math.sin(h), o = (av - ar) / 2; return [x + fx * o, z + fz * o, fx, fz, (av + ar) / 2, l] };
function touche(P, Q_) { const dx = Q_[0] - P[0], dz = Q_[1] - P[1]; for (let k = 0; k < 4; k++) { const R = k < 2 ? P : Q_, ax = k & 1 ? -R[3] : R[2], az = k & 1 ? R[2] : R[3], e = A => A[4] * Math.abs(A[2] * ax + A[3] * az) + A[5] * Math.abs(-A[3] * ax + A[2] * az); if (Math.abs(dx * ax + dz * az) >= e(P) + e(Q_)) return false } return true }
/** jusqu'où, devant la voiture, la lumière des phares porte-t-elle avant de rencontrer une autre voiture ? */
const porte = (x, z, fx, fz, b) => { const dx = x - b[0], dz = z - b[1], o = dx * b[2] + dz * b[3], p = -dx * b[3] + dz * b[2], u = fx * b[2] + fz * b[3], v = -fx * b[3] + fz * b[2]; let a = -9, c = 9; for (const [q, w, d] of [[o, u, b[4]], [p, v, b[5]]]) { if (Math.abs(w) < 1e-5) { if (Math.abs(q) > d) return 9; continue } let s = (-d - q) / w, t = (d - q) / w; if (s > t) [s, t] = [t, s]; a = Math.max(a, s); c = Math.min(c, t) } return a > c || c < 0 ? 9 : Math.max(0, a) };
const TAILLE = 29, KC = 5; // vec4 par voiture dans le tampon « Toles » ; rang du premier choc
function* recit(s, m, e) {
  const n = s.j.notes, d = n.derby, D = e.D = { X: d.traj.map(q => dec(q[0], d.pas[0])), Z: d.traj.map(q => dec(q[1], d.pas[0])), H: d.traj.map(q => dec(q[2], d.pas[1])), gaz: d.gaz, kicks: d.kicks, ...horloge(d.dur, d.ral) }; const T = D.T; yield;
  D.dyn = []; for (const [c, a] of n.auto.entries()) { D.dyn.push(dynamique(D, c, a, n)); yield } D.sort = new Int8Array(NV); d.ordre.forEach((c, k) => D.sort[c] = k); // rang de sortie : la voiture k s'arrête à l'âge k + ½
  // la boucle du tour d'honneur : 96 points, fermée
  D.bo = [0, 1, 2].map(k => dec(d.boucle[k], d.pas[k < 2 ? 0 : 1])); D.bl = d.boucle[3];
  // les chocs, prêts pour le nuanceur : point, largeur, zone ; direction, profondeur, longueur de tôle qui plie ; peinture laissée par l'autre
  D.chocs = d.chocs.map((L, c) => { const a = n.auto[c]; return L.map(([ga, gb, px, pz, dx, dz, D_, au, zo]) => { const bout = zo < 2, R = zo === 0 && Math.abs(pz) < .25 * a.lar || zo === 1 && Math.abs(pz) < .25 * a.lar ? 1.0 : bout ? Math.max(.34, a.lar - Math.abs(pz)) : .52, L_ = zo === 0 ? Math.max(.75, px - a.xa) : zo === 1 ? Math.max(.75, a.xr - px) : .62; return { a: ga, b: gb, ta: T(ga), tb: T(gb), px, pz, dx, dz, D: bout ? Math.min(D_, .52) : Math.min(D_, .27) * (c === B ? .64 : 1), R, L: L_, zo, au, c: n.auto[au].c } }) });
  // le tampon des tôles
  const F = e.F = new Float32Array(NV * TAILLE * 4); D.chocs.forEach((L, c) => L.forEach((q, i) => { const o = (c * TAILLE + KC + i * 3) * 4; F.set([q.px, q.pz, q.R, q.zo, q.dx, q.dz, 0, q.L, ...q.c, q.px * 7.3 + q.pz * 13.1 + i * 2.7], o) })); n.auto.forEach((a, c) => { const o = c * TAILLE * 4; F.set([a.xa, a.xr, 1, 1], o); F.set(a.c, o + 12) });
  // pièces perdues
  D.env = d.envols.map(q => ({ c: q.c, p: q.p, t: T(q.a), a: q.a, x: dec(q.x, d.pas[0]), y: dec(q.y, d.pas[0]), z: dec(q.z, d.pas[0]), h: dec(q.h, d.pas[1]), r: dec(q.r, d.pas[1]), n: D.chocs[q.c].filter(w => w.b <= q.a + .004).length })); D.perdue = new Array(NV * 5).fill(null); for (const q of D.env) D.perdue[q.c * 5 + q.p] = q;
  // à chaque étape, la place libre devant et derrière chaque voiture qui roule encore : de quoi la laisser vivre sans toucher personne
  const libre = k => { const P = n.auto.map((a, c) => { const u = T(k) * 30; return [lit(D.X[c], u), lit(D.Z[c], u), lit(D.H[c], u)] }), J = n.auto.map((a, c) => k > 0 && k < 8 && D.sort[c] >= k ? [.19, .19] : [0, 0]); if (k === 1) J[B] = [.15, 0]; if (k === 4) J[B] = [.05, .05]; if (k === 7) J[B] = [0, 0]; // la verte : retape la rose, se laisse regarder, fait son tour
    const bx = c => { const a = n.auto[c], p = P[c]; return boxe(p[0], p[1], p[2], a.av + J[c][0] + .012, a.ar + J[c][1] + .012, a.l + .008) }, mur = c => { const q = bx(c); for (const w of e.murs) { const r = q[4] * Math.abs(q[2] * w[0] + q[3] * w[1]) + q[5] * Math.abs(-q[3] * w[0] + q[2] * w[1]); if (q[0] * w[0] + q[1] * w[1] + r > w[2] + .01) return true } return false };
    for (let t = 0; t < 40; t++) for (let c = 0; c < NV; c++) { const essai = () => { if (mur(c)) return true; for (let v = 0; v < NV; v++) if (v !== c && !(k === 1 && (c === B && v === C || c === C && v === B)) && touche(bx(c), bx(v))) return true; return false }; if (J[c][0] + J[c][1] > 0 && essai()) for (const q of [0, 1]) { const g = J[c][q]; if (!g) continue; J[c][q] = 0; const sans = essai(); J[c][q] = g; if (!sans) { J[c][q] = Math.max(0, g - .01); break } if (q) J[c] = [Math.max(0, J[c][0] - .01), Math.max(0, g - .01)] } } return J }; D.jeu = []; for (let k = 0; k < 9; k++) { yield; D.jeu.push(libre(k)) } yield;
  D.pil = d.pilotes.map(p => { const P = p.P, L = new Float32Array(41); let l = 0, x0 = P[0], z0 = P[1]; for (let i = 1; i <= 40; i++) { const x = bez(P[0], P[2], P[4], P[6], i / 40), z = bez(P[1], P[3], P[5], P[7], i / 40); l += Math.hypot(x - x0, z - z0); L[i] = l; x0 = x; z0 = z } return { ...p, L, l, t0: T(p.a0), t1: T(p.a1) } }); D.pi = []; for (const p of D.pil) D.pi[p.c] = p; D.sieges = Object.fromEntries(Object.entries(d.sieges)); D.zp = d.zp; D.debout = d.debout;
  D.ch = []; for (const [c, L] of D.chocs.entries()) for (const q of L) if (c < q.au || !D.chocs[q.au].some(w => Math.abs(w.a - q.a) < 1e-4)) D.ch.push({ ...q, c0: c, f: Math.min(1, q.D / .30) }); D.ch.sort((a, b) => a.ta - b.ta); for (const q of D.ch) { const u = q.tb * 30, x = lit(D.X[q.c0], u), z = lit(D.Z[q.c0], u), h = lit(D.H[q.c0], u); q.x = x + (Math.cos(h) * q.px + Math.sin(h) * q.pz) * EV; q.z = z + (-Math.sin(h) * q.px + Math.cos(h) * q.pz) * EV }
  yield; debris(e, n); poussieres(e, n); yield; yield* traces(s, m, e, n); yield; const pour = m.pour; m.pour = s; const grain = yield* matiere(m.g); m.pour = pour; yield; rendu(s, m, e, grain)
}
/** éclats de peinture et mottes de terre de chaque choc : lancés une fois, ils retombent et restent là */
function debris(e, n) {
  const r = hasard(77), D = e.D, fait = (N, motte) => { const L = []; for (const [i, q] of D.ch.entries()) { const m = Math.max(1, Math.round(N * (.35 + q.f) / D.ch.reduce((a, w) => a + .35 + w.f, 0))); for (let j = 0; j < m && L.length < N; j++) { const a = r() * TAU, v = (.25 + r() * .9) * (.5 + .6 * q.f); let x = q.x + (r() - .5) * .10, z = q.z + (r() - .5) * .10, y = sol(x, z) + (motte ? .02 : .09), vx = Math.cos(a) * v, vz = Math.sin(a) * v, vy = (.45 + r() * .95) * (.6 + .5 * q.f); const P = [], w = (r() - .5) * 26; let pose = 99; for (let k = 0; k <= 99; k++) { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; for (let u = 0; u < 4; u++) { vy -= G * H; x += vx * H; y += vy * H; z += vz * H; const s = sol(x, z) + .006; if (y < s) { y = s; if (vy < -.2) { vy *= -.32; vx *= .6; vz *= .6 } else { vx *= .8; vz *= .8; vy = 0; if (pose === 99) pose = k + 1 } } if (Math.abs(x) > 3.14) vx *= -.5; if (z > -.38 && vz > 0 || z < -3.42 && vz < 0) vz *= -.5 } if (k > pose + 8) break } const t = r(); if (!motte && n.ages.some(v => v.oeil[1] < .5 && Math.hypot(v.oeil[0] + (v.cible[0] - v.oeil[0]) * .25 - x, v.oeil[2] + (v.cible[2] - v.oeil[2]) * .25 - z) < .55)) continue; L.push({ t: q.tb, P: Float32Array.from(P), n: P.length / 3 - 1, w, w0: r() * TAU, f: r() * TAU, pose, e: motte ? .22 + .62 * r() ** 2 : .40 + r() * .65, c: motte ? OR : t < .2 ? [.42, .42, .40] : t < .6 ? n.auto[q.c0].c : n.auto[q.au].c }) } } return L }; D.ecl = fait(88, false); D.mot = fait(68, true)
}
/** la poussière du derby : là où un pneu patine ou glisse, et à chaque choc */
function poussieres(e, n) {
  const r = hasard(9), D = e.D, L = []; for (let c = 0; c < NV; c++) { const o = D.dyn[c], a = n.auto[c], gz = D.gaz[c]; let gi = 0, g = 0; for (let i = 0; i < o.vl.length; i++) { while (gi < gz.length && gz[gi] <= i) { g = gz[gi + 1]; gi += 2 } const v = Math.abs(o.vl[i]), d = Math.abs(o.de[i]), p = .055 * Math.min(2, v) + .30 * Math.min(1, d * 1.6) + (g && v < .9 ? .16 : 0); if (v + d < .05 && !g || r() > p) continue; const ar = r() < .75 ? -1 : 1, b = r() < .5 ? -1 : 1, h = D.H[c][i], fx = Math.cos(h), fz = -Math.sin(h), x = D.X[c][i] + fx * a.e * ar - fz * a.v * b, z = D.Z[c][i] + fz * a.e * ar + fx * a.v * b, vx = o.vl[i] * fx - o.de[i] * fz, vz = o.vl[i] * fz + o.de[i] * fx; L.push([i / 30 + r() / 30, x, z, vx * .28 - fx * g * .22 + (r() - .5) * .22, .10 + r() * .16, vz * .28 - fz * g * .22 + (r() - .5) * .22, .05, .15 + r() * .15 + .08 * Math.min(1, d), .9 + r() * .8, .30 + .35 * r()]) } }
  for (const q of D.ch) for (let i = 0, k = 5 + 13 * q.f | 0; i < k; i++) { const a = r() * TAU, w = (.2 + r() * .6) * q.f; L.push([q.ta + (q.tb - q.ta) * r(), q.x + Math.cos(a) * .07, q.z + Math.sin(a) * .07, Math.cos(a) * w, .10 + r() * .30 * q.f, Math.sin(a) * w, .07, .20 + r() * .24 * q.f, 1.0 + r() * .9, .55]) } L.sort((a, b) => a[0] - b[0]); D.pou = L
}

// ================================================================== CE QUE LA CARTE GRAPHIQUE FAIT EN PLUS
const LS = 'float ls(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}'; // comme smoothstep, mais les bornes peuvent être inversées
const TETE = '#version 300 es\nprecision highp float;precision highp int;' + LS;
/** La tôle : par voiture, les plis de l'accueil (g, h), l'usure (u), sa peinture et ses chocs (t, n), puis huit chocs de trois vecteurs. */
const TOLE = `
struct Tole{vec4 g,h,u,t,n;vec4 k[24];};layout(std140) uniform Toles{Tole V[8];};
vec3 bouts(int v,vec3 p){vec4 g=V[v].g,h=V[v].h;if(p.x>g.x){float u=p.x-g.x;return vec3(g.x+u*g.z,p.y+u*(h.x+.10*(1.-g.z)),p.z+u*h.z);}if(p.x<g.y){float u=p.x-g.y;return vec3(g.y+u*g.w,p.y+u*(h.y-.10*(1.-g.w)),p.z+u*h.w);}return p;}
// un choc : d'abord la face qui touche, puis la tôle derrière, qui se tasse de moins en moins ; le capot se plie en tente
vec3 choc(vec4 a,vec4 b,vec3 p,out float f,out vec2 c){vec2 w=p.xz-a.xy;float s=dot(w,b.xy),l=b.x*w.y-b.y*w.x;c=vec2(s,l);
if(a.w<1.5){f=clamp(1.-s/b.w,0.,1.15)*(1.-ls(a.z,a.z*1.8,abs(l)))*(1.-.65*ls(.5,1.,p.y));p.y+=b.z*f*.55*ls(.05,.40,p.y)*sin(3.1416*clamp(s/b.w,0.,1.));}
else f=clamp(1.-s/b.w,0.,1.1)*exp(-l*l/(a.z*a.z))*(1.-.8*ls(.25,.85,p.y));
p.xz+=b.xy*f*b.z;return p;}
vec3 plie(int v,int n,vec3 p){p=bouts(v,p);float f;vec2 c;for(int i=0;i<n;i++){vec4 b=V[v].k[i*3+1];if(b.z>0.)p=choc(V[v].k[i*3],b,p,f,c);}return p;}
int recus(int v,int k){return int(k==0?V[v].t.w:k==1?V[v].n.x:k==2?V[v].n.y:k==3?V[v].n.z:V[v].n.w);}`;
/** Dans le nuanceur de sommets : la pièce d'une voiture se plie au repos, puis prend sa place ; la toile du drapeau ondule. */
const N_VOITURE = `vQ=vec3(0);vA=int(aK.x)>=uPai.x&&int(aK.x)<=uPai.y?-2:-1;int ia=int(aK.x)-uBase;if(ia>=0&&ia<40){vA=ia;int v=ia/5,nb=recus(v,ia-v*5);vec3 q=p/${EV};vQ=q;vec3 d=plie(v,nb,q),t1=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),t2=cross(n,t1);n=normalize(cross(plie(v,nb,q+t1*.05)-d,plie(v,nb,q+t2*.05)-d)+n*1e-5);p=d*${EV};}
else if(int(aK.x)==uDrap&&p.x>.004){float u=p.x*4.4,w=u*5.2-uTt*7.+p.y*9.;vec3 g=vec3(0.,0.,sin(w)*.026*u);p+=g+vec3(-.020*u*u,-.05*u*u*(1.-uPlat),0.);n=normalize(vec3(-cos(w)*.60*u,-.25*cos(w)*u,1.)*(n.z<0.?-1.:1.));}`;
const LUMI = `uniform vec3 uMa,uSo,uCi,uPourC;uniform vec4 uPour,uPourL;uniform float uTt,uPage;uniform sampler2D uGrain;
// projecteur de poursuite : un cercle de lumière net, qui part d'un mât
float poursuite(vec3 p){if(uPour.w<=0.)return 0.;vec3 a=uPourL.xyz,d=uPour.xyz-a,e=p-a;float l=dot(e,d)/dot(d,d),r=length(e-d*l)/max(l,.05);return ls(uPourL.w,uPourL.w*.80,r)*uPour.w;}`;
/** La tôle vue de près : plis francs, peinture rayée, trace de l'autre voiture, apprêt, acier sur les arêtes ; rouille ancienne et terre par le bas. */
const CARROSSERIE = `uniform float uPix;
float tri(float x){return 1.-4.*abs(fract(x)-.5);}
float plis(int v,int n,vec3 p,out vec4 us,out vec3 au){us=vec4(0);au=vec3(0);vec4 g=V[v].g;float h=0.;
{float q=p.x>g.x?1.-g.z:p.x<g.y?1.-g.w:0.;if(q>.01){float s=p.x>g.x?p.x-g.x:g.y-p.x;h+=.045*sqrt(q)*tri(s*3.1+.2*sin(p.z*3.1+float(v))+p.y*.3)*ls(0.,.25,s);us.x=max(us.x,.8*q*ls(.1,.8,s));us.w=max(us.w,q);}}p=bouts(v,p);
for(int i=0;i<n;i++){vec4 a=V[v].k[i*3],b=V[v].k[i*3+1],c=V[v].k[i*3+2];if(b.z<=0.)continue;float f,z=c.w,s,l;vec2 w;vec3 q=choc(a,b,p,f,w);s=w.x;l=w.y;float e=clamp(b.z/.26,0.,1.3),A=.046*sqrt(e),k;
if(a.w<1.5){float o=s/.25+.24*sin(l*3.3+z)+.12*sin(p.y*6.+z*1.7)+.08*sin(l*8.+z*2.3);k=f*ls(-.02,.12,s+.04);h+=A*k*(.70*tri(o)+.30*sin(6.2832*o))+A*.42*f*tri(l*1.35+z*.3+s*.6)*sin(p.y*7.+z+s*5.);us.x=max(us.x,f*e*ls(.80,.0,s));us.w=max(us.w,f*e);}
else{float r=length(vec2(l,(p.y+.02)*1.15)),t=atan(p.y+.02,l);k=f*ls(.0,.12,r);h+=A*1.05*k*tri(r*2.9-.2+.13*sin(t*3.+z)+.10*sin(t*5.+z*2.))+A*.75*f*cos(t*5.+z)*ls(.06,.34,r)*exp(-r*1.5);us.x=max(us.x,e*(exp(-r*r*7.)*.55+.55*exp(-(r-.42)*(r-.42)*17.64)));us.w=max(us.w,f*e);}
float x=e*exp(-abs(s)*5.)*(1.-ls(a.z*.9,a.z*1.5,abs(l)));if(x>us.y){us.y=x;au=c.rgb;}p=q;}return h;}
void carrosserie(inout vec3 N,inout vec3 C,inout float g,inout float m,inout float oc,inout float em){
int v=vA/5,n=recus(v,vA-v*5);vec3 q=vQ,D=uCam-vS;float di=length(D),fw=uPix*di*(1.+1./max(.25,abs(dot(N,D))/di)),net=ls(.17,.04,fw),pm=vL.g;vec4 u0,u1;vec3 au,a1;float h=plis(v,n,q,u0,au);
if(net>0.&&u0.w+u0.x>.02){vec2 c=V[v].u.zw;vec3 l=vec3(N.x*c.x-N.z*c.y,N.y,N.x*c.y+N.z*c.x),t1=normalize(cross(l,abs(l.y)<.9?vec3(0,1,0):vec3(1,0,0))),t2=cross(l,t1);float e=max(.010,fw*.5);l=(t1*(plis(v,n,q+t1*e,u1,a1)-h)+t2*(plis(v,n,q+t2*e,u1,a1)-h))*net/e;N=normalize(N-vec3(l.x*c.x+l.z*c.y,l.y,l.z*c.x-l.x*c.y));oc*=1.-.62*clamp(-h*21.,0.,1.)*net;}
if(em<.004){
vec4 t=texture(uGrain,vec2(q.x+q.z*.37,q.y+q.z*.61)*.9),t2=texture(uGrain,vec2(q.x*.42+q.z*.31,q.y*3.3+q.z*1.7)),t3=texture(uGrain,vec2(q.x-q.z*.5,q.y+q.z*.3)*3.7);
float us=V[v].u.x,bas=ls(.20,-.45,q.y),sc=t2.a*.62+t3.a*.38,cr=clamp(h*24.,0.,1.)*min(1.,u0.w*1.3)*net;
if(pm>.5){
N=normalize(N+vec3((t.g-.5)*.05,(t.b-.5)*.05,(t.g-t.b)*.04)*net);C*=.86+.28*t3.a;                                              // peinture passée, jamais parfaitement plane
float x=ls(.0,.10,u0.y*.86-sc)*.9;C=mix(C,au,x);                                                               // la couleur de l'autre, en traînées
float ap=ls(.0,.05,u0.x*.42+cr*.30-sc*.92),ac=ls(.0,.05,u0.x*.36+cr*.30-sc*.92-.05);
C=mix(C,vec3(.36,.345,.31),ap*.85);C=mix(C,vec3(.46,.45,.43),ac);g=mix(g,.62,ac);if(ac>.5)m=1.;                       // apprêt, puis acier : au point touché et sur les arêtes des plis
float ro=ls(.0,.05,t.a+.22*(t3.a-.5)+.09*bas+.10*us-.93);C=mix(C,mix(vec3(.20,.080,.030),vec3(.11,.050,.026),t3.a),ro*.92);g*=1.-.8*ro;if(ro>.5)m=0.;}
float y=q.y+.50,bo=ls(.0,.20,V[v].u.y*(1.05-1.15*y)+.42*(t.a-.5)+.30*(t3.a-.5)-.12);C=mix(C,vec3(.22,.142,.080)*(.75+.5*t3.a),bo*.88);g*=1.-.93*bo;if(bo>.5)m=0.;
float po=V[v].u.y*.14*ls(-.2,.9,N.y);C=mix(C,vec3(.34,.25,.165),po);g*=1.-po;}}`;
/** La paille des bottes : des brins couchés dans la longueur, visibles de près seulement. */
const PAILLE = `void paille(inout vec3 N,inout vec3 C){vec3 a=abs(N);bool haut=a.y>.6;vec2 q=haut?vS.xz:a.x>.7?vS.zy:vS.xy;float k=ls(3.4,.7,length(uCam-vS));vec4 w=texture(uGrain,q*3.1),b=texture(uGrain,vec2(q.x*6.1+q.y*5.,q.y*23.+q.x*1.1+w.g*.10)),f=texture(uGrain,vec2(q.x*13.-q.y*9.,q.y*38.-q.x*3.1+w.b*.14+.3));float s=b.a*.45+f.a*.55;C*=mix(1.,.46+1.08*s,k);C=mix(C,vec3(.72,.58,.29),ls(.56,.72,f.a)*.60*k);C=mix(C,vec3(.60,.50,.27),ls(.60,.80,b.a)*.35*k);C*=1.-.60*ls(.40,.20,f.a*.6+b.a*.4)*k;N=normalize(N+(haut?vec3(0,0,1):vec3(0,1,0))*((b.b-.5)*1.1+(f.b-.5)*1.1)*k);}`;
const COULEUR = `void main(){vec3 N=normalize(vN),W=normalize(uCam-vS),C=vC;if(dot(N,W)<0.&&vX.z>.5)N=-N;float m=step(.501,vX.x),g=m>.5?(vX.x-.502)*2.:vX.x*2.,oc=vL.r,em=vX.y;
if(vA>=0)carrosserie(N,C,g,m,oc,em);else if(vA==-2&&C.r>.25)paille(N,C);float nl=max(dot(N,uSol),0.),amb=lu(uCube[2]),so,occ;vec3 E,S=vec3(0),R=reflect(-W,N);
if(vX.z>.5){so=nl>0.?pcf(uOS,vS,N)*pcf(uOD,vS,N):0.;E=cube(N)*oc+uSolC*nl*so*mix(1.,oc,.35);for(int i=0;i<uNL;i++){vec3 d=uLampe[i].xyz-vS;float r=dot(d,d),q;d/=sqrt(r);q=clamp((-dot(d,uLampeD[i].xyz)-uLampeD[i].w)/(uLampeC[i].a-uLampeD[i].w),0.,1.);q=q*q*(3.-2.*q)/max(r,.05);E+=uLampeC[i].rgb*q*max(dot(N,d),0.)*oc;S+=uLampeC[i].rgb*q*pow(max(dot(R,d),0.),mix(14.,420.,g*g))*mix(.03,1.9,g*g)*ls(.0,.2,dot(N,d));}S*=oc;occ=oc;}
else{vec3 l=vL*vL*uLmax;float dr=min(l.g,3.*nl),d=dr>.004?pcf(uOD,vS,N):1.;so=dr>.004?dr/max(3.*nl,.01)*d:0.;E=uMa*l.r+uSo*(l.g-dr*(1.-d))+uCi*l.b;occ=clamp(l.b*1.15,0.,1.);}
float po=poursuite(vS);if(po>0.){vec3 d=normalize(uPourL.xyz-vS);E+=uPourC*po*max(dot(N,d),0.)*mix(.4,1.,occ);S+=uPourC*po*pow(max(dot(R,d),0.),mix(14.,300.,g))*g*.6;}
float nv=max(dot(N,W),0.),f=pow(1.-nv,5.),F=.04+.7*f*g;vec3 env=cube(R)*mix(.55,1.15,ls(-.15,.25,R.y));env+=uCube[2]*1.6*ls(.35,.6,R.y)*ls(.95,.7,R.y)*g*g;
vec3 sp=uSolC*pow(max(dot(R,uSol),0.),mix(10.,260.,g))*g*mix(.15,2.6,g)*so;
vec3 c=m>.5?C*(env*occ*1.5+E*.45)+(sp+S)*C:C*E+(env*occ*F*mix(.35,1.6,g)+sp*.55+S*.30)*step(.02,g);
c=mix(c,C,step(.004,em))+C*em;c=brume(c,vS)*uExpo;o=vec4(mix(c,uVoile.rgb,uVoile.a),1.);}`;
/** La terre : trois lumières × sa couleur, relief labouré, traces de pneus qui s'ajoutent, ombres des voitures sous les quatre mâts, phares, poursuite. */
const SOL = `uniform sampler2D uTerre,uTrace;uniform vec4 uBoite[24],uDim[24],uFeux[8],uFlaque[8];uniform float uAge,uTerreK;uniform vec4 uCadre;
float trace(vec2 q,out float a){vec2 t=texture(uTrace,q).rg;a=ls(uAge+.0009,uAge-.0005,t.r);return (1.-t.g)*a;}
void main(){vec3 l=texture(uTex,vU).rgb;l*=l*uLmax;vec2 z=vS.xz,w=vec2((z.x+4.)/8.,(z.y+5.)/5.);vec3 a=texture(uTerre,w).rgb;a*=a*uTerreK;vec4 g1=texture(uGrain,z*1.3),g2=texture(uGrain,z*4.3+.3),g3=texture(uGrain,mat2(.8,.6,-.6,.8)*z*13.),g4=texture(uGrain,z*41.);float loin=length(uCam-vS),pres=ls(4.5,1.2,loin),tres=ls(2.2,.5,loin);
float ar=min(min(3.22-abs(z.x),-.30-z.y),min(z.y+3.5,(3.22-.72+3.5)*.7071-(abs(z.x)-z.y)*.7071));ar=ls(-.02,.06,ar);
vec2 q=(z-uCadre.xy)/uCadre.zw,pe=(g1.gb-.5)*.30+(g2.gb-.5)*1.05+(g3.gb-.5)*1.15*pres+(g4.gb-.5)*.9*tres;float tf=0.,re=(g2.a-.5)*.75+(g3.a-.5)*.75*pres+(g4.a-.5)*.7*tres;
if(all(lessThan(abs(q-.5),vec2(.5)))){float k,k1;tf=trace(q,k);vec2 e=vec2(.0050,0.)/uCadre.zw.x,f=vec2(0.,.0050)/uCadre.zw.y;pe+=vec2(trace(q+e,k1)-trace(q-e,k1),trace(q+f,k1)-trace(q-f,k1))*-.62*mix(.25,1.,pres);pe*=1.-.45*tf;}
a*=1.+.26*(g1.a-.5)+.36*re*ar;a*=1.-.50*tf;a=mix(a,a*vec3(.88,.82,.76),tf);a=mix(a,a*1.5+.02,ls(.80,.88,g3.a)*.55*ar*pres);
for(int i=0;i<8;i++){vec4 f=uFlaque[i];if(f.w<=0.)continue;float d=length((z-f.xy)*vec2(1.,1.25)),r=f.z*(.75+.75*g1.a)+.02*(g2.a-.5),k=ls(r,r*.7,d)*f.w;a*=mix(vec3(1),vec3(.42,.40,.40),k);pe*=1.-.7*k;}
vec3 N=normalize(vec3(-pe.x*ar,1.,-pe.y*ar));float oc=1.,vis[4];vec4 pd=vec4(0),pn=vec4(0);for(int j=0;j<4;j++){vis[j]=1.;if(j>=uNL)continue;vec3 d=uLampe[j].xyz-vS;float r=dot(d,d),s=sqrt(r),c=clamp((-dot(d/s,uLampeD[j].xyz)-uLampeD[j].w)/(uLampeC[j].a-uLampeD[j].w),0.,1.),k=uLampeC[j].g*c*c*(3.-2.*c)/r;pd[j]=k*d.y/s;pn[j]=k*max(dot(N,d)/s,0.);}
for(int i=0;i<24;i++){vec4 b=uBoite[i],d=uDim[i];if(d.w<=0.)continue;vec2 e=z-b.xy;float rr=dot(e,e),po=d.x+d.w*4.+.12;if(rr>po*po)continue;vec2 p=vec2(e.x*b.z-e.y*b.w,e.x*b.w+e.y*b.z),h=vec2((d.x+d.y)*.5,d.z);p.x-=(d.x-d.y)*.5;vec2 k=abs(p)-h;float s=length(max(k,0.))+min(max(k.x,k.y),0.);
oc*=1.-ls(d.w*.62,-d.w*.35,s)*min(.88,d.w*9.);
for(int j=0;j<4;j++){vec2 v=(uLampe[j].xz-z)*d.w/(uLampe[j].y-vS.y);v=vec2(v.x*b.z-v.y*b.w,v.x*b.w+v.y*b.z);vec2 c=p+v*.5,m=abs(c)-h-abs(v)*.5,n=vec2(-v.y,v.x)/max(length(v),1e-4);float t=max(max(m.x,m.y),abs(dot(c,n))-h.x*abs(n.x)-h.y*abs(n.y)),pe=.008+.08*max(0.,s);vis[j]=min(vis[j],ls(-pe,pe,t));}}
pd*=pd;pn*=pn;float som=dot(pd,vec4(1)),om=som>1e-9?sqrt((pn.x*vis[0]+pn.y*vis[1]+pn.z*vis[2]+pn.w*vis[3])/som):1.; // le mât le plus proche domine : l'ombre se lit
float dr=min(l.g,3.*uSol.y),sd=1.;if(uOmbK.y>0.&&uSo.r>.01)sd=pcf(uOD,vS,vec3(0,1,0));
vec3 E=uMa*l.r*mix(.06,1.,om)*mix(1.,oc,.60)+uSo*(l.g-dr+dr*sd*clamp(dot(N,uSol)/uSol.y,0.,2.2))*mix(1.,oc,.4)+uCi*l.b*oc*(1.+.35*re*ar);
for(int i=0;i<8;i++){vec4 f=uFeux[i],b=uBoite[i];if(f.x<=0.)continue;vec2 e=z-b.xy;float u=e.x*b.z-e.y*b.w-f.y,v=e.x*b.w+e.y*b.z;if(u<-.02||u>1.9)continue;float k=0.;for(int j=-1;j<2;j+=2){float t=(v-float(j)*f.z)/(.040+.27*max(u,0.));k+=exp(-t*t);}float ra=clamp(1.-dot(pe,vec2(b.z,-b.w))*1.4,.25,2.2);E+=vec3(1.,.80,.50)*f.x*k*ra*ls(-.01,.07,u)*exp(-1.7*u)*ls(f.w+.03,f.w-.05,u);}
float po=poursuite(vS);if(po>0.){vec3 d=normalize(uPourL.xyz-vS);E+=uPourC*po*mix(.25,1.,min(om,oc))*clamp(dot(N,d)/max(d.y,.2),0.,2.);}
vec3 c=a*E;c=brume(c,vS)*uExpo;o=vec4(mix(c,uVoile.rgb,uVoile.a),1.);}`;
/** Vapeur et poussière : volutes tournantes, éclairées par les mâts, le soleil et le ciel ; o ≤ 0 : simple lueur. */
const N_VOLUTE = TETE + `layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in float aO;uniform mat4 uVP,uMod;uniform vec3 uX,uY;uniform vec4 uLampe[4],uLampeC[4],uLampeD[4];out vec2 vU;out vec4 vB;out vec3 vP;flat out vec2 vO;out vec3 vD;out float vE;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=c;vB=aB;vO=vec2(aO,aA.w);vec4 p=uMod*vec4(aA.xyz,1.);vD=vec3(0);vE=0.;if(aO>0.)for(int i=0;i<4;i++){vec3 d=uLampe[i].xyz-aA.xyz;float r=dot(d,d),q;d/=sqrt(r);q=clamp((-dot(d,uLampeD[i].xyz)-uLampeD[i].w)/(uLampeC[i].a-uLampeD[i].w),0.,1.);q=q*q*(3.-2.*q)*uLampeC[i].g/max(r,.3);vD+=d*q;vE+=q;}
p.xyz+=(uX*c.x+uY*c.y)*aA.w;if(aO>0.)p.xyz+=cross(uX,uY)*aA.w*.5;vP=p.xyz;gl_Position=uVP*p;vB.a*=ls(.06,aO>0.?.34:.2,gl_Position.w);}`;
const F_VOLUTE = TETE + `in vec2 vU;in vec4 vB;in vec3 vP;flat in vec2 vO;in vec3 vD;in float vE;out vec4 o;uniform float uExpo,uPart;uniform vec3 uX,uY,uSolD,uSolK;${LUMI}
void main(){float d=dot(vU,vU);if(d>1.)discard;float k=1.-d;if(vO.x<=0.){k*=k;k*=k*uPart;o=vec4(vB.rgb*vB.a*k*uExpo,0.);return;}
float g=fract(vO.x),R=vO.y;vec2 s=vec2(g*7.13,g*3.71),q=vU*(.13+.55*R);float a=(g-.5)*uTt*.30;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
float n=texture(uGrain,q+s).a,n2=texture(uGrain,q*2.6-s+vec2(0,uTt*.025)).a,m=n*.60+n2*.40,r=sqrt(d),e=ls(1.,.38,r+(m-.5)*1.15*min(1.,.35+1.1*r));if(e<.004)discard;
vec3 Z=cross(uX,uY),N=normalize(uX*(vU.x+(n2-.5)*1.2)+uY*(vU.y+(n-.5)*1.2)+Z*sqrt(max(k,.05)));vec3 E=uCi*(.52+.34*N.y)+uSolK*pow(max(dot(N,uSolD)*.5+.5,0.),2.)*.5+uMa*(vE*.07+.86*pow(max(dot(N,vD)/max(length(vD),1e-3)*.5+.5,0.),2.4)*length(vD));E/=1.+.22*max(E.r,max(E.g,E.b));float po=poursuite(vP);E+=uPourC*po*(.25+.35*max(N.y,0.));
e*=ls(1.,.70,r);float al=e*vB.a*uPart;o=vec4(vB.rgb*E*mix(.70,1.28,ls(.12,.80,n*.66+n2*.34))*al*uExpo,al);}`;
/** Le faisceau d'un mât dans la poussière : un ruban tourné vers l'œil, de la lampe au cercle de lumière, éteint avant de toucher la tôle. */
const N_FAIS = TETE + `uniform mat4 uVP,uMod;uniform vec3 uOeil;uniform vec4 uMat,uPour,uPourL;out vec3 vV;out float vF;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec3 A=(uMod*vec4(uMat.xyz,1.)).xyz,d=(uMod*vec4(uPour.xyz,1.)).xyz-A,p=A+d*c.y,v=uOeil-p;float r=mix(.045,uPourL.w,c.y),u=c.x*2.-1.;vF=length(cross(normalize(d),normalize(v)));p+=normalize(cross(d,v))*u*r;vV=vec3(u*r,c.y,r);gl_Position=uVP*vec4(p,1.);}`;
const F_FAIS = TETE + `in vec3 vV;in float vF;out vec4 o;uniform float uExpo,uPart,uTt;uniform vec4 uMat;uniform vec3 uPourC;uniform sampler2D uGrain;
void main(){float u=vV.x/vV.z,v=vV.y,k=max(1.-u*u,0.);k*=sqrt(k);float n=texture(uGrain,vec2(v*1.1-uTt*.010,vV.x*.55+uTt*.006)).a,n2=texture(uGrain,vec2(v*2.7+uTt*.013,vV.x*1.4-uTt*.017)).a;
o=vec4(uPourC*uMat.w*k*ls(0.,.03,v)*ls(.94,.60,v)/(.30+1.7*v)*mix(.55,1.22,ls(.15,.85,n*.6+n2*.4))*ls(.12,.5,vF)*uPart*uExpo,0.);}`;
function relie(t, paires) { for (const [a, b] of paires) { if (!t.includes(a)) throw new Error('motif absent : ' + a.slice(0, 30)); t = t.replace(a, () => b) } return t }
/** Tuile de 256 points, répétée : grain fin (R), nuage (A) et sa pente (V, B). Moyenne ½ : de loin, rien ne change. */
function* matiere(g) {
  const n = 256, D = new Float32Array(n * n * 2), r = hasard(5), T = Float32Array.from({ length: 4096 }, r), K = [0, 0];
  const b = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const i0 = i % p, i1 = (i + 1) % p, j0 = j % p * 179 + o, j1 = (j + 1) % p * 179 + o, a = T[i0 * 73 + j0 & 4095], c = T[i1 * 73 + j0 & 4095], d = T[i0 * 73 + j1 & 4095], e = T[i1 * 73 + j1 & 4095]; return a + (c - a) * u + (d - a) * v + (a - c - d + e) * u * v };
  for (let y = 0, k = 0; y < n; y++) { if (y % 64 === 63) yield; for (let x = 0; x < n; x++, k += 2) { const u = x / n, v = y / n; D[k] = b(u * 128, v * 128, 128, 11) * .45 + b(u * 64, v * 64, 64, 47) * .3 + b(u * 24, v * 24, 24, 5) * .25; let a = 0, w = .5, f = 6; for (let i = 0; i < 5; i++) { a += w * b(u * f, v * f, f, i * 29 + 3); w *= .52; f *= 2 } D[k + 1] = a; K[0] += D[k]; K[1] += a } }
  yield;
  const O = new Uint8Array(n * n * 4), w = n - 1; for (let i = 0; i < n * n; i++) { const x = i & w, y = i / n | 0, A = (u, v) => D[((v & w) * n + (u & w)) * 2 + 1]; O[i * 4] = borne(.5 + (D[i * 2] - K[0] / n / n) * 1.5) * 255; O[i * 4 + 1] = borne(.5 + (A(x + 1, y) - A(x - 1, y)) * 5) * 255; O[i * 4 + 2] = borne(.5 + (A(x, y + 1) - A(x, y - 1)) * 5) * 255; O[i * 4 + 3] = borne(.5 + (D[i * 2 + 1] - K[1] / n / n) * 1.9) * 255 }
  const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, O); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return t
}
const CADRE = [-3.32, -3.58, 6.64, 3.36];
/** Les traces de pneus de tout le derby, dessinées une fois : premier passage (rouge) et marque (vert) ; l'âge du récit les découvre. */
function* traces(s, m, e, n) {
  const g = m.g, D = e.D, L = [], pas = .034, brin = (P, larg) => { for (let i = 1, u = 0; i < P.length; i++) { const p = P[i - 1], q = P[i], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); if (l > .14 || l < 1e-5) { u = 0; continue } const nx = -dz / l * larg, nz = dx / l * larg, v = u + l, a = [p[0] - nx, p[1] - nz, p[2], u, -1, p[3]], b = [p[0] + nx, p[1] + nz, p[2], u, 1, p[3]], c = [q[0] - nx, q[1] - nz, q[2], v, -1, q[3]], d = [q[0] + nx, q[1] + nz, q[2], v, 1, q[3]]; L.push(...a, ...b, ...c, ...c, ...b, ...d); u = v } };
  for (let c = 0; c < NV; c++) for (const w of [-1, 1]) for (const b of [-1, 1]) { const a = n.auto[c], o = D.dyn[c], P = []; let ux = 9, uz = 9; for (let i = 0; i < o.vl.length; i++) { const h = D.H[c][i], fx = Math.cos(h), fz = -Math.sin(h), x = D.X[c][i] + fx * a.e * w - fz * a.v * b, z = D.Z[c][i] + fz * a.e * w + fx * a.v * b; if (Math.hypot(x - ux, z - uz) < pas) continue; ux = x; uz = z; P.push([x, z, D.age(i / 30) / 8, Math.min(1, .34 + .75 * Math.abs(o.de[i]) + .25 * Math.max(0, Math.abs(o.vl[i]) - .8) + (w < 0 ? .10 : 0))]) } brin(P, .0165); yield }
  { const a = n.auto[B], [bx, bz, bh] = D.bo, N = bx.length; for (const w of [-1, 1]) for (const b of [-1, 1]) { const P = []; for (let i = 0; i <= N * 2; i++) { const j = i % (2 * N) / 2, k = j | 0, q = (k + 1) % N, t = j - k, x0 = lerp(bx[k], bx[q], t), z0 = lerp(bz[k], bz[q], t), h = bh[k] + cale(bh[q] - bh[k]) * t, fx = Math.cos(h), fz = -Math.sin(h); P.push([x0 + fx * a.e * w - fz * a.v * b, z0 + fz * a.e * w + fx * a.v * b, (6.72 + .22 * i / N / 2) / 8, .62]) } brin(P, .0165) } }
  yield; const F = m.hdr ? g.RG16F : g.RGBA8, l = 1600, h = 808, pour = m.pour; m.pour = s; const mk = () => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 11, F, l, h); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); if (m.aniso) g.texParameterf(g.TEXTURE_2D, m.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f } }, A = mk(), Z = mk(), va = g.createVertexArray(), vb = g.createBuffer(); m.pour = pour;
  const p = m.prog('reverse_trace', TETE + 'layout(location=0) in vec4 aA;layout(location=1) in vec2 aB;uniform vec4 uCadre;out vec4 vV;void main(){vV=vec4(aA.zw,aB);gl_Position=vec4((aA.xy-uCadre.xy)/uCadre.zw*2.-1.,0.,1.);}', TETE + 'in vec4 vV;out vec4 o;void main(){float b=1.-ls(.55,1.,abs(vV.z)),k=.60+.40*ls(-.35,.35,sin(6.2832*(vV.y/.030+abs(vV.z)*.9)));o=vec4(vV.x,1.-vV.w*b*k,0.,1.);}'), q = m.prog('reverse_etale', TETE + 'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}', TETE + 'uniform sampler2D uTex;uniform int uPas;out vec4 o;void main(){ivec2 i=ivec2(gl_FragCoord.xy),n=textureSize(uTex,0)-1;vec2 c=texelFetch(uTex,i,0).rg;if(c.g>.998){float r=c.r;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)r=min(r,texelFetch(uTex,clamp(i+ivec2(x,y)*uPas,ivec2(0),n),0).r);c.r=r;}o=vec4(c,0.,1.);}');
  g.bindVertexArray(va); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, new Float32Array(L), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 24, 16);
  g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.viewport(0, 0, l, h); g.bindFramebuffer(g.FRAMEBUFFER, A.f); g.clearColor(1, 1, 1, 1); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.BLEND); g.blendEquation(g.MIN); g.blendFunc(g.ONE, g.ONE); g.useProgram(p.p); g.uniform4f(p.u.uCadre, ...CADRE); g.drawArrays(g.TRIANGLES, 0, L.length / 6); g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND);
  g.useProgram(q.p); g.bindVertexArray(m.vide); let x = A, y = Z; for (const k of [1, 2, 4, 6]) { g.bindFramebuffer(g.FRAMEBUFFER, y.f); g.bindTexture(g.TEXTURE_2D, x.t); g.uniform1i(q.u.uPas, k); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.drawArrays(g.TRIANGLES, 0, 3); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); [x, y] = [y, x] }
  g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindVertexArray(null); g.bindTexture(g.TEXTURE_2D, x.t); g.generateMipmap(g.TEXTURE_2D); const jette = (k, o) => { g['delete' + k](o); const i = s.biens.findIndex(w => w[1] === o); if (i >= 0) s.biens.splice(i, 1) }; jette('Texture', y.t); jette('Framebuffer', y.f); jette('Framebuffer', x.f); jette('VertexArray', va); jette('Buffer', vb); e.trace = x.t
}
/** Prend les programmes du moteur et leur ajoute la tôle, les trois lumières, la terre et les volutes ; ils ne servent que pendant le dessin de cette scène. */
function rendu(s, m, e, grain) {
  const g = m.g, src = nom => { m.use(nom); const L = g.getAttachedShaders(m.progs[nom].p), v = L.find(o => g.getShaderParameter(o, g.SHADER_TYPE) === g.VERTEX_SHADER); return [g.getShaderSource(v), g.getShaderSource(L.find(o => o !== v))] }, tete = t => t.slice(0, t.indexOf('void main()'));
  const [n0, f0] = src('cuit'), [n1] = src('inst'), [n2, f2] = src('sol'), [n3, f3] = src('omb'), plus = 'out vec3 vQ;flat out int vA;', fr = tete(f0) + LS + 'in vec3 vQ;flat in int vA;' + LUMI + TOLE + CARROSSERIE + PAILLE + COULEUR, avantMain = t => [['void main(){', t + 'void main(){']];
  const R = e.R = { ma: [1, 1, 1], so: [1, 1, 1], ci: [1, 1, 1], t: 0, page: 0, pour: [0, 0, 0, 0], pourL: [0, 1, 0, .1], pourC: [2.5, 2.3, 1.95], mat: [0, 0, 0, 0], age: 0, plat: 1, boite: new Float32Array(96), dim: new Float32Array(96), feux: new Float32Array(32), flaque: new Float32Array(32) }, base = s.num(s.j.notes.auto[0].n + '_caisse'), drap = s.num('drapeau'), pai = [0, 1, 2, 3].map(i => s.num('paille' + i));
  const P = R.P = { cuit: m.prog('reverse_cuit', relie(n0, [...avantMain(plus + LS + TOLE + 'uniform int uBase,uDrap;uniform ivec2 uPai;uniform float uTt,uPlat;'), ['Piece q=P[aK.x];', N_VOITURE + 'Piece q=P[aK.x];']]), fr), inst: m.prog('reverse_inst', relie(n1, [...avantMain(plus), ['p=tq(iQ,p*iA.w)', 'vQ=vec3(0);vA=-1;p=tq(iQ,p*iA.w)'], ['c*=iT.rgb;', 'c=c.g<.01&&c.r>.9&&c.b>.9?vec3(.80,.73,.60):c*iT.rgb;'] /* les gants gardent leur couleur */]), fr), sol: m.prog('reverse_sol', n2, tete(f2) + LS + LUMI + SOL), omb: m.prog('reverse_omb', relie(n3, [...avantMain(LS + TOLE + 'uniform int uBase;'), ['p=place(P[aK.x],p);', `int ia=int(aK.x)-uBase;if(ia>=0&&ia<40){int v=ia/5;p=plie(v,recus(v,ia-v*5),p/${EV})*${EV};}p=place(P[aK.x],p);`]]), f3), lueur: m.prog('reverse_lueur', N_VOLUTE, F_VOLUTE), fais: m.prog('reverse_faisceau', N_FAIS, F_FAIS) };
  const U_ = { uTerre: 4, uGrain: 5, uTrace: 6 }; for (const o of Object.values(P)) { g.useProgram(o.p); for (const k in U_) if (o.u[k]) g.uniform1i(o.u[k], U_[k]); if (o.u.uBase) g.uniform1i(o.u.uBase, base); if (o.u.uDrap) g.uniform1i(o.u.uDrap, drap); if (o.u.uPai) g.uniform2i(o.u.uPai, Math.min(...pai), Math.max(...pai)); if (o.u.uTerreK) g.uniform1f(o.u.uTerreK, s.j.notes.terre); if (o.u.uCadre) g.uniform4f(o.u.uCadre, ...CADRE); const b = g.getUniformBlockIndex(o.p, 'Toles'); if (b !== g.INVALID_INDEX) g.uniformBlockBinding(o.p, b, 1) }
  const pour = m.pour; m.pour = s; const ubo = g.createBuffer(); m.pour = pour; g.bindBuffer(g.UNIFORM_BUFFER, ubo); g.bufferData(g.UNIFORM_BUFFER, e.F, g.DYNAMIC_DRAW); const te = s.sols[1]; te.tri = 0;
  const avec = (noms, f) => { const a = noms.map(n => m.progs[n]); for (const n of noms) m.progs[n] = P[n]; g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, te.t); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, grain); g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, e.trace); g.activeTexture(g.TEXTURE0); g.bindBufferBase(g.UNIFORM_BUFFER, 1, ubo); try { return f() } finally { noms.forEach((n, i) => { if (a[i]) m.progs[n] = a[i]; else delete m.progs[n] }) } };
  const regle = o => { const u = o.u; g.useProgram(o.p); g.uniform3fv(u.uMa, R.ma); g.uniform3fv(u.uSo, R.so); g.uniform3fv(u.uCi, R.ci); g.uniform1f(u.uTt, R.t); g.uniform1f(u.uPage, R.page); if (u.uPix) g.uniform1f(u.uPix, R.pix); g.uniform4fv(u.uPour, R.pour); g.uniform4fv(u.uPourL, R.pourL); g.uniform3fv(u.uPourC, R.pourC); if (u.uPlat) g.uniform1f(u.uPlat, R.plat); if (u.uBoite) { g.uniform4fv(u.uBoite, R.boite); g.uniform4fv(u.uDim, R.dim); g.uniform4fv(u.uFeux, R.feux); g.uniform4fv(u.uFlaque, R.flaque); g.uniform1f(u.uAge, R.age / 8) } if (u.uSolK) { const j = s.j, a = new Float32Array(16), b = new Float32Array(16), c = new Float32Array(16); j.lampes.forEach((l, i) => { a.set(l.slice(0, 4), i * 4); b.set([l[4], l[5], l[6], l[10]], i * 4); c.set(l.slice(7, 10), i * 4); c[i * 4 + 3] = l[11] }); g.uniform4fv(u.uLampe, a); g.uniform4fv(u.uLampeC, b); g.uniform4fv(u.uLampeD, c); g.uniform3fv(u.uSolD, j.soleil.d); g.uniform3fv(u.uSolK, j.soleil.c) } };
  const D0 = s._dessine, O0 = s._ombres, L0 = s._lueurs, ordre = new Int16Array(NL), prof = new Float32Array(NL), tri = new Float32Array(NL * 9), garde = new Float32Array(NL * 9);
  s._ombres = function (...a) { g.bindBuffer(g.UNIFORM_BUFFER, ubo); g.bufferSubData(g.UNIFORM_BUFFER, 0, e.F); return avec(['omb'], () => O0.apply(this, a)) };
  s._dessine = function (...a) { const w = a[0]; R.pix = 2 / Math.hypot(w[1], w[5], w[9]) / g.drawingBufferHeight / EV; for (const k of ['cuit', 'inst', 'sol']) regle(P[k]); return avec(['cuit', 'inst', 'sol'], () => D0.apply(this, a)) };
  s._lueurs = function (vp, mod, vue, o) { const S = this.L, N = Math.min(NL, this.nl); garde.set(S); if (R.ph >= 0) { const cx = -(vue[0] * vue[12] + vue[1] * vue[13] + vue[2] * vue[14]), cz = -(vue[8] * vue[12] + vue[9] * vue[13] + vue[10] * vue[14]), cy = -(vue[4] * vue[12] + vue[5] * vue[13] + vue[6] * vue[14]); for (let j = 0; j < 16; j++) { const k = (R.ph + j) * 9, o = R.O[j >> 1], x = cx - S[k], y = cy - S[k + 1], z = cz - S[k + 2], f = (Math.cos(o.h) * x - Math.sin(o.h) * z) / Math.hypot(x, y, z); S[k + 7] *= lisse(-.05, .8, f) } } /* un phare n'éblouit que de face */ for (let i = 0; i < N; i++) { ordre[i] = i; prof[i] = S[i * 9] * vue[2] + S[i * 9 + 1] * vue[6] + S[i * 9 + 2] * vue[10] } for (let i = 1; i < N; i++) { const k = ordre[i], v = prof[k]; let j = i - 1; while (j >= 0 && prof[ordre[j]] > v) { ordre[j + 1] = ordre[j]; j-- } ordre[j + 1] = k } tri.set(S); for (let i = 0; i < N; i++) S.set(tri.subarray(ordre[i] * 9, ordre[i] * 9 + 9), i * 9); regle(P.lueur); if (R.mat[3] > 0) regle(P.fais); avec(['lueur'], () => { if (R.mat[3] > 0) { const u = P.fais.u, w = i => -(vue[i * 4] * vue[12] + vue[i * 4 + 1] * vue[13] + vue[i * 4 + 2] * vue[14]); g.useProgram(P.fais.p); g.bindVertexArray(m.vide); g.uniformMatrix4fv(u.uVP, false, vp); g.uniformMatrix4fv(u.uMod, false, mod); g.uniform3f(u.uOeil, w(0), w(1), w(2)); g.uniform4fv(u.uMat, R.mat); g.uniform1f(u.uExpo, s.j.expo * (o.expo ?? 1)); g.uniform1f(u.uPart, (1 - (o.voile || this.voile)[3]) * (o.lueurs ?? 1)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) } L0.call(this, vp, mod, vue, o) }); S.set(garde) }; // du fond vers l'avant ; la liste d'origine est rendue intacte, pour une scène figée redessinée
  return R
}

// ================================================================== LE RÉCIT : où est chaque chose à cet âge
const onde = (t, p, f = 0) => Math.sin(TAU * (t / p + f));
/** allées et venues d'une voiture qui attend : elle avance, s'arrête, recule ; de 0 (tout derrière) à 1 (tout devant) */
const va = f => { f -= Math.floor(f); return f < .12 ? 0 : f < .42 ? lisse(.12, .42, f) : f < .58 ? 1 : f < .90 ? 1 - lisse(.58, .90, f) : 0 };
const P3 = [0, 0, 0], GR2 = [0, 0];
/** le champ d'enfoncement, comme dans le nuanceur : déplace P3 (mètres) selon les n premiers chocs de la voiture v */
function plie(F, v, n, x, y, z) {
  const o = v * TAILLE * 4; if (x > F[o]) { const u = x - F[o], k = F[o + 2]; x = F[o] + u * k; y += u * (F[o + 4] + .10 * (1 - k)); z += u * F[o + 6] } else if (x < F[o + 1]) { const u = x - F[o + 1], k = F[o + 3]; x = F[o + 1] + u * k; y += u * (F[o + 5] - .10 * (1 - k)); z += u * F[o + 7] }
  for (let i = 0; i < n; i++) { const a = o + (KC + i * 3) * 4, D = F[a + 6]; if (D <= 0) continue; const wx = x - F[a], wz = z - F[a + 1], dx = F[a + 4], dz = F[a + 5], s = wx * dx + wz * dz, l = dx * wz - dz * wx, R = F[a + 2], L = F[a + 7]; let f; if (F[a + 3] < 1.5) { f = borne(1 - s / L, 0, 1.15) * (1 - lisse(R, R * 1.8, Math.abs(l))) * (1 - .65 * lisse(.5, 1, y)); y += D * f * .55 * lisse(.05, .40, y) * Math.sin(Math.PI * borne(s / L)) } else f = borne(1 - s / L, 0, 1.1) * Math.exp(-l * l / (R * R)) * (1 - .8 * lisse(.25, .85, y)); x += dx * f * D; z += dz * f * D }
  P3[0] = x; P3[1] = y; P3[2] = z; return P3
}
/** le tour d'honneur : tours faits depuis qu'il a commencé (se referme sans couture, la voiture suit la boucle) */
const TOUR = 9, PHASE = .45; // secondes par tour ; où est la voiture quand la page se pose
const boucle = (D, f, o) => { const N = 96, u = (f - Math.floor(f)) * N, i = u | 0, t = u - i, w = k => (i + k + N) % N, c = (A, a, b, d, e) => A[b] + .5 * t * (A[d] - A[a] + t * (2 * A[a] - 5 * A[b] + 4 * A[d] - A[e] + t * (3 * (A[b] - A[d]) + A[e] - A[a]))), [bx, bz, bh] = D.bo, a = w(-1), b = w(0), d = w(1), g = w(2); o[0] = c(bx, a, b, d, g); o[1] = c(bz, a, b, d, g); o[2] = bh[b] + cale(bh[d] - bh[b]) * t; return o };
const Bo = [0, 0, 0], neuf = () => ({ x: 0, z: 0, h: 0, y: 0, p: 0, r: 0, st: 0, sa: 0, sr: 0, cap: 0, cof: 0, fan: 0, vl: 0, kf: 1, kr: 1, af: 0, ar: 0, bf: 0, br: 0, feu: 1, us: 0, boue: 0, pend: 0, gaz: 0 });
/** la voiture c à l'âge a, à la seconde vu : trajectoire enregistrée, ressorts, et ce qui la garde en vie quand rien ne se passe */
function lire8(e, c, a, vu, o) {
  const D = e.D, n = e.n, u = D.T(a) * 30, d = D.dyn[c], k = Math.round(a), pl = 1 - lisse(.05, .20, Math.abs(a - k)), marche = D.sort[c] >= e.sortis; o.x = lit(D.X[c], u); o.z = lit(D.Z[c], u); o.h = lit(D.H[c], u); o.y = lit(d.y, u); o.p = lit(d.p, u); o.r = lit(d.r, u); o.st = lit(d.st, u); o.sa = lit(d.sa, u); o.sr = lit(d.sr, u); o.cap = lit(d.cap, u); o.cof = lit(d.cof, u); o.vl = lit(d.vl, u); o.gaz = 0;
  o.feu = lisse(D.sort[c] + .502, D.sort[c] + .498, a); if (c === B) o.feu = 1; const ex = lisse(D.sort[c] + .50, D.sort[c] + .64, a) * (c === B ? 0 : 1); o.fan = 1.75 * ex + .25 * ex * (1 - ex) * Math.sin(a * 60); o.us = Math.min(1, .10 + a * .11); o.boue = .10 + .075 * a; o.kf = o.kr = 1; o.af = o.ar = o.bf = o.br = 0; o.pend = 0;
  if (marche || c === B) { // moteur qui tourne : la caisse tremble ; à l'arrêt d'une étape, elle va et vient d'une longueur de pare-chocs
    const w = 1 - lisse(.2, .7, Math.abs(o.vl)); o.y += .0011 * w * onde(vu, .083, c * .37); o.r += .0040 * w * onde(vu, .097, c * .21); o.p += .0022 * w * onde(vu, .121, c * .53);
    const J = D.jeu[Math.min(8, k)][c]; if (pl > 0 && J[0] + J[1] > 0) { const per = c === B && k === 1 ? 4.4 : 4.1 + c * .37, f = vu / per + c * .283 + k * .41, S = t => -J[1] + (J[0] + J[1]) * va(t / per + c * .283 + k * .41), s = S(vu), v = (S(vu + .02) - S(vu - .02)) / .04, ac = (S(vu + .06) - 2 * s + S(vu - .06)) / .0036; o.x += Math.cos(o.h) * s * pl; o.z -= Math.sin(o.h) * s * pl; o.sa += s * pl / n.roue[1]; o.sr += s * pl / n.roue[1] * 1.6; o.p += borne(ac * .016, -.05, .05) * pl; o.st = lerp(o.st, .30 * onde(vu, per * 2, c * .3), pl); o.gaz = v * pl; o.vl += v * pl }
    if (k === 0 && c >= 0) { const q = pl * Math.max(0, onde(vu, 1.7 + c * .13, c * .31)) ** 6; o.p += .020 * q; o.gaz -= .5 * q }
  }
  if (c === B && a > 6.6) { const W = lisse(6.62, 6.98, a), P = D.pied || (D.pied = [D.bo[0][0], D.bo[1][0], D.bo[2][0]]), s = vu / TOUR + PHASE; if (e.base === undefined || W >= 1 || Math.abs(s - e.base) > 1.2) e.base = Math.round(s); const f = W * (s - e.base); boucle(D, f, Bo); o.x += Bo[0] - P[0]; o.z += Bo[1] - P[1]; const w = W * D.bl / TOUR; o.h += cale(Bo[2] - P[2]); o.vl += w; o.sa += (W * s * D.bl) / n.roue[1]; o.sr += (W * s * D.bl) / n.roue[1]; const h0 = Bo[2]; boucle(D, f + .012, Bo); o.st = lerp(o.st, borne(Math.atan(cale(Bo[2] - h0) / (.012 * D.bl) * 2 * n.auto[c].e), -.6, .6), W); o.r += .018 * W * borne(cale(Bo[2] - h0) / (.012 * D.bl), -1.4, 1.4) * -1; o.y += .0016 * W * onde(vu, .31) } // bosses, roulis dans les virages
  return o
}
/** recopie l'état d'une voiture de l'accueil */
function lire6(e, c, T, rem, o) { const v = e.V[c]; o.x = v.x + v.vx * rem; o.z = v.z + v.vz * rem; o.h = v.h + v.w * rem; o.y = v.y; o.p = v.p; o.r = v.r; o.st = v.d; o.sa = v.sp[0]; o.sr = v.sp[2]; o.cap = v.cap; o.cof = v.cof; o.fan = v.fan; o.vl = v.vx * v.fx + v.vz * v.fz; o.kf = v.kf; o.kr = v.kr; o.af = v.af_; o.ar = v.ar_; o.bf = v.bf; o.br = v.br; o.feu = v.hors ? 0 : 1; o.us = Math.min(1, .12 + (v.cf + v.cr) * .32); o.boue = .20; o.pend = v.pend; o.gaz = 0; return o }
/** les deux qui n'entrent pas dans la manche de l'accueil attendent au parc, moteur coupé */
function lireParc(e, c, T, o) { const [x, z, h] = PARC[c - 6]; Object.assign(o, neuf()); o.x = x; o.z = z; o.h = h; o.feu = 0; o.us = .1; o.boue = .12; return o }
const CLES = ['y', 'p', 'r', 'st', 'cap', 'cof', 'fan', 'vl', 'kf', 'kr', 'af', 'ar', 'bf', 'br', 'us', 'boue'];
/** de l'accueil à la page : la voiture roule jusqu'à sa place par une courbe tangente à ses deux caps */
function mele(A, P, w, o) {
  for (const k of CLES) o[k] = lerp(A[k], P[k], w); o.feu = w < .5 ? A.feu : P.feu; o.pend = w < .5 ? A.pend : 0; o.gaz = P.gaz * w; if (w >= 1) { o.x = P.x; o.z = P.z; o.h = P.h; o.sa = P.sa; o.sr = P.sr; return o }
  const dx = P.x - A.x, dz = P.z - A.z, d = Math.hypot(dx, dz), f0 = [Math.cos(A.h), -Math.sin(A.h)], f1 = [Math.cos(P.h), -Math.sin(P.h)], s0 = (dx * f0[0] + dz * f0[1] < 0 ? -1 : 1) * d * .9, s1 = (dx * f1[0] + dz * f1[1] < 0 ? -1 : 1) * d * .9, t = w, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = 3 * t2 - 2 * t3, g = t3 - t2;
  o.x = a * A.x + b * f0[0] * s0 + c * P.x + g * f1[0] * s1; o.z = a * A.z + b * f0[1] * s0 + c * P.z + g * f1[1] * s1; o.h = A.h + cale(P.h - A.h) * w; o.sa = A.sa + d * w / .054; o.sr = A.sr + d * w / .054; return o
}

// ------------------------------------------------------------------ poser une voiture : caisse, capot, coffre, pare-chocs, roues, fanion
const M = new Float32Array(16), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], X2 = [0, 0, 0], Y2 = [0, 0, 0], Z2 = [0, 0, 0];
const mat = (s, id, X, Y, Z, x, y, z) => { M[0] = X[0]; M[1] = X[1]; M[2] = X[2]; M[4] = Y[0]; M[5] = Y[1]; M[6] = Y[2]; M[8] = Z[0]; M[9] = Z[1]; M[10] = Z[2]; M[12] = x; M[13] = y; M[14] = z; M[15] = 1; s.matrice(id, M) };
function repere(e, o) { const h = o.h; pente(o.x, o.z, GR); const ch = Math.cos(h), sh = Math.sin(h), P = Math.atan(GR[0] * ch - GR[1] * sh) + o.p, R = -Math.atan(GR[0] * sh + GR[1] * ch) + o.r, cp = Math.cos(P), sp = Math.sin(P), cr = Math.cos(R), sr = Math.sin(R); X[0] = cp * ch + sp * sr * sh; X[1] = sp * cr; X[2] = -cp * sh + sp * sr * ch; Y[0] = -sp * ch + cp * sr * sh; Y[1] = cp * cr; Y[2] = sp * sh + cp * sr * ch; Z[0] = cr * sh; Z[1] = -sr; Z[2] = cr * ch; o.P = P; o.R = R; o.oy = sol(o.x, o.z) + e.n.roue[0] + e.n.roue[1] + o.y }
const monde = (o, x, y, z, r) => { x *= EV; y *= EV; z *= EV; r[0] = o.x + X[0] * x + Y[0] * y + Z[0] * z; r[1] = o.oy + X[1] * x + Y[1] * y + Z[1] * z; r[2] = o.z + X[2] * x + Y[2] * y + Z[2] * z; return r };
const W3 = [0, 0, 0], N5 = [0, 0, 0, 0, 0];
function place8(s, e, c, o, t, m, T) { // t : seconde du derby ; m : part de la page
  const n = e.n, a = n.auto[c], F = e.F, D = e.D, q0 = c * TAILLE * 4, L = D.chocs[c], u0 = n.ubase + c * 5; repere(e, o); F[q0 + 2] = o.kf; F[q0 + 3] = o.kr; F[q0 + 4] = o.af; F[q0 + 5] = -o.ar; F[q0 + 6] = o.bf; F[q0 + 7] = -o.br; F[q0 + 8] = o.us; F[q0 + 9] = o.boue; F[q0 + 10] = Math.cos(o.h); F[q0 + 11] = Math.sin(o.h);
  let nb = 0; for (let i = 0; i < L.length; i++) { const q = L[i], u = (t - q.ta) / Math.max(.02, q.tb - q.ta); let d = u <= 0 ? 0 : u < 1 ? u * (2 - u) : .87 + .13 * Math.exp(-(t - q.tb) * 9) * Math.cos((t - q.tb) * 26); d *= m; F[q0 + (KC + i * 3) * 4 + 6] = d * q.D; if (d > 0) nb = i + 1 } F[q0 + 15] = nb; // chocs déjà reçus
  mat(s, u0, X, Y, Z, o.x, o.oy, o.z); s.eclat(u0, o.feu); N5[0] = nb;
  for (let p = 1; p < 5; p++) {
    const q = D.perdue[c * 5 + p]; let k = nb, w = 0; if (q && m > 0) { w = lisse(0, .10, t - q.t) * m; if (t > q.t - .001) k = Math.min(nb, q.n) } F[q0 + 15 + p] = k; let mx = o.x, my = o.oy, mz = o.z, A = X, B_ = Y, C_ = Z;
    if (p < 3) { const g = p === 1 ? o.cap : -o.cof, cg = Math.cos(g), sg = Math.sin(g), hx = (p === 1 ? a.cx : a.ox) * EV, hy = (p === 1 ? a.cy : a.oy) * EV; for (let i = 0; i < 3; i++) { X2[i] = X[i] * cg + Y[i] * sg; Y2[i] = Y[i] * cg - X[i] * sg } mx += (X[0] - X2[0]) * hx + (Y[0] - Y2[0]) * hy; my += (X[1] - X2[1]) * hx + (Y[1] - Y2[1]) * hy; mz += (X[2] - X2[2]) * hx + (Y[2] - Y2[2]) * hy; A = X2; B_ = Y2 }
    else { let g = p === 4 && o.pend ? o.pend * .30 : 0, cote = o.pend; if (q && m > 0 && w < 1) { const f = L.filter(v => v.a < q.a - .02 && v.zo === (p === 3 ? 0 : 1)).length; if (f) { g = (c & 1 ? 1 : -1) * lisse(0, .5, t - L.find(v => v.zo === (p === 3 ? 0 : 1)).tb) * (.10 + .05 * f) * (1 + .12 * Math.sin(t * 9)) * m; cote = c & 1 ? 1 : -1 } } if (g) { const ca = Math.cos(g), sa = Math.sin(g), z0 = -cote * a.l * .9; for (let i = 0; i < 3; i++) { Y2[i] = Y[i] * ca + Z[i] * sa; Z2[i] = Z[i] * ca - Y[i] * sa } mx += (Z[0] - Z2[0]) * z0; my += (Z[1] - Z2[1]) * z0; mz += (Z[2] - Z2[2]) * z0; B_ = Y2; C_ = Z2 } }
    if (w > 0) { // la pièce est partie : elle vole, rebondit, se pose
      const i = (t - q.t) * 30, h = lit(q.h, i), r = lit(q.r, i), ce = s.centres[u0 + p], ch = Math.cos(h), sh = Math.sin(h), cr = Math.cos(r), sr = Math.sin(r), a0 = [ch * cr, sr, -sh * cr], a1 = [-ch * sr, cr, sh * sr], a2 = [sh, 0, ch], px = lit(q.x, i), py = lit(q.y, i) + .012, pz = lit(q.z, i), qx = px - a0[0] * ce[0] - a1[0] * ce[1] - a2[0] * ce[2], qy = py - a0[1] * ce[0] - a1[1] * ce[1] - a2[1] * ce[2], qz = pz - a0[2] * ce[0] - a1[2] * ce[1] - a2[2] * ce[2];
      if (w >= 1) mat(s, u0 + p, a0, a1, a2, qx, qy, qz); else mat(s, u0 + p, A.map((v, i) => lerp(v, a0[i], w)), B_.map((v, i) => lerp(v, a1[i], w)), C_.map((v, i) => lerp(v, a2[i], w)), lerp(mx, qx, w), lerp(my, qy, w), lerp(mz, qz, w)); continue
    } mat(s, u0 + p, A, B_, C_, mx, my, mz)
  }
  // les roues suivent la tôle, mais restent au sol tant que la suspension le permet
  const rr = n.roue[1]; for (let i = 0; i < 4; i++) { const av = i < 2, g = i & 1, w = plie(F, c, nb, (av ? a.e : -a.e) / EV, n.sol + rr / EV, (g ? a.v : -a.v) / EV); monde(o, w[0], w[1], w[2], W3); const y = Math.max(W3[1] - .020, Math.min(W3[1] + .024, sol(W3[0], W3[2]) + rr)); let q = Q.yxz(o.h / RAD, o.R / RAD * .6, o.P / RAD); if (av && o.st) q = Q.mul(q, Q.axe([0, 1, 0], o.st / RAD)); if (nb) q = Q.mul(q, Q.axe([1, 0, 0], (g ? 1 : -1) * Math.min(12, nb * 2.4) * (av === (c & 1) ? 1 : .4))); q = Q.mul(q, Q.axe([0, 0, 1], -((av ? o.sa : o.sr) % TAU) / RAD)); if (!g) q = Q.mul(q, [0, 1, 0, 0]); s.copie('roue', c * 4 + i, W3[0], y, W3[2], 1, q, OR) }
  // fanion au coin arrière du toit : dressé en course, baissé hors course
  const f = plie(F, c, nb, a.fa[0], a.fa[1], a.fa[2]); monde(o, f[0], f[1], f[2], W3); s.copie('fanion', c, W3[0], W3[1], W3[2], 1.25, Q.mul(Q.yxz(o.h / RAD, o.R / RAD, o.P / RAD), Q.mul(Q.axe([1, 0, 0], -o.fan / RAD), Q.axe([0, 0, 1], onde(T, .57, c * .3) * 3 + borne(-o.vl * 6, -9, 9)))), OR)
}

// ================================================================== LES GENS : huit pilotes, un commissaire, le public
const qx = a => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], qy = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)], qz = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
const vire = (q, x, y, z) => { const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx] };
// une pose : buste penché, tête (lacet, tangage), bras gauche puis droit (levé, écarté, coude), jambe gauche puis droite (cuisse, genou), bras droit puis gauche ouverts vers le côté
const VOLANT = [-.14, 0, 0, 1.12, .10, .42, 1.12, .10, .42, 1.80, .85, 1.80, .85], DEBOUT = [.02, 0, 0, .06, .14, .22, .06, .14, .22, 0, .04, 0, .04], ASSIS = [.20, 0, 0, .62, .10, .62, .62, .10, .62, 1.46, 1.42, 1.46, 1.42], POUCE = [-.05, .10, .05, .10, .22, .40, 1.38, .06, .24, .04, .04, -.05, .04, .95], FENETRE = [-.05, -.75, 0, 1.68, .05, .12, 1.0, .10, .40, 1.80, .85, 1.80, .85, 0, 1.32], BRANDIT = [.12, .1, .06, .75, .25, .75, 1.42, .12, .14, 0, .04, 0, .04];
const mix = (a, b, t) => t <= 0 ? a : t >= 1 ? b : Array.from({ length: 15 }, (_, i) => lerp(a[i] || 0, b[i] || 0, t)), N9 = { b: 0, c: 0, r: 0, a: 0, p: 0, j: 0 };
/** un corps articulé : hanches (monde), orientation, pose, teinte ; pg, pd : pouce levé à gauche, à droite */
function corps(s, x, y, z, q, o, te, pg, pd, chef) {
  const qb = Q.mul(q, qz(-o[0])); s.copie('p_buste', N9.b++, x, y, z, 1, qb, te); const c = vire(qb, 0, .55 * EV, 0), qt = Q.mul(Q.mul(qb, qy(o[1])), qz(o[2])), d = vire(qt, 0, -.55 * EV, 0); s.copie(chef ? 'p_tetec' : 'p_casque', chef ? 0 : N9.c++, x + c[0] + d[0], y + c[1] + d[1], z + c[2] + d[2], 1, qt, OR); let main = null;
  for (let g = 0; g < 2; g++) { const k = 3 + g * 3, sg = g ? 1 : -1, p = vire(qb, 0, .44 * EV, sg * .215 * EV), q1 = Q.mul(Q.mul(o[14 - g] ? Q.mul(qb, qy(-sg * o[14 - g])) : qb, qx(-sg * o[k + 1])), qz(o[k])), f = vire(q1, 0, -.28 * EV, 0), q2 = Q.mul(q1, qz(o[k + 2])), po = g ? pd : pg; s.copie('p_bras', N9.r++, x + p[0], y + p[1], z + p[2], 1, q1, te); s.copie(po ? 'p_pouce' : 'p_avant', po ? N9.p++ : N9.a++, x + p[0] + f[0], y + p[1] + f[1], z + p[2] + f[2], 1, q2, te); if (g) { const h = vire(q2, 0, -.30 * EV, 0); main = [x + p[0] + f[0] + h[0], y + p[1] + f[1] + h[1], z + p[2] + f[2] + h[2]] } }
  for (let g = 0; g < 2; g++) { const k = 9 + g * 2, p = vire(q, 0, -.02 * EV, (g ? 1 : -1) * .10 * EV), q3 = Q.mul(q, qz(o[k])), f = vire(q3, 0, -.43 * EV, 0), q4 = Q.mul(q3, qz(-o[k + 1])); s.copie('p_cuisse', N9.j, x + p[0], y + p[1], z + p[2], 1, q3, te); s.copie('p_tibia', N9.j++, x + p[0] + f[0], y + p[1] + f[1], z + p[2] + f[2], 1, q4, te) } return main
}
const HANCHE = .885 * EV, ASSISE = .076 + .115 * EV;
/** le pilote de la voiture c : au volant, pouce levé par la portière, en marche, puis assis sur la paille */
function pilote(s, e, c, a, t, vu, m, o) {
  const D = e.D, n = e.n, p = D.pi[c], au = n.auto[c], te = au.c.map(v => Math.min(1, v * 1.15 + .05)), k = D.sort[c]; repere(e, o); const dehors = c !== B && m > .5 ? lisse(k + .56, k + .72, a) : 0, S = monde(o, au.te[0], au.te[1] - .69, -.40 - .09 * dehors, [0, 0, 0]), qa = Q.yxz(o.h / RAD, o.R / RAD, o.P / RAD), rg = onde(vu, 3.1 + c * .4, c * .3);
  if (!p || m < .5 || t <= p.t0) { const f = c !== B && m > .5 ? lisse(k + .56, k + .72, a) : 0, P = mix(VOLANT, FENETRE, f); const q = P.slice(); q[1] += .22 * rg * (1 - f) + (o.gaz < -.2 ? -.4 : 0); q[3] += .06 * onde(vu, .9, c * .2) * f; if (c === K && m > .5) { const w = lisse(3.52, 3.66, a); q[3] = lerp(q[3], 2.36 + .16 * onde(vu, 1.3), w); q[14] = lerp(q[14] || 0, 1.45 + .12 * onde(vu, 1.3, .2), w); q[5] = lerp(q[5], .16, w) } corps(s, S[0], S[1], S[2], qa, q, te, f > .5 && c !== K, false); return }
  const W = p.P, so = .8, x0 = W[0], z0 = W[1], capA = Math.atan2(-(W[7] - W[5]), W[6] - W[4]), cap0 = Math.atan2(-(W[3] - W[1]), W[2] - W[0]); if (t < p.t0 + so) { const u = (t - p.t0) / so, w = lisse(0, 1, u), y1 = sol(x0, z0) + HANCHE, h = o.h + cale(cap0 - o.h) * lisse(.4, 1, u); corps(s, lerp(S[0], x0, lisse(.15, 1, u)), lerp(S[1], y1, w) + .34 * EV * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (1 - u * .4), lerp(S[2], z0, lisse(.15, 1, u)), Q.nlerp(qa, qy(h), lisse(.2, .7, u)), mix(VOLANT, mix([-.1, 0, 0, 1.6, .5, .5, 1.6, .5, .5, 1.2, 1.6, .7, 1.3], DEBOUT, lisse(.5, 1, u)), lisse(0, .5, u)), te, false, false); return }
  const xs = D.sieges[c], zs = D.zp, fin = c === R_ ? p.t1 : p.t1; if (t < fin) { const w = (t - p.t0 - so) / (fin - p.t0 - so), l = p.l * (w < .5 ? 2 * w * w * .5 + w * .5 : 1 - ((1 - w) ** 2 + (1 - w) * .5)); let i = 0; while (i < 39 && p.L[i + 1] < l) i++; const u = (i + (l - p.L[i]) / Math.max(1e-6, p.L[i + 1] - p.L[i])) / 40, x = bez(W[0], W[2], W[4], W[6], u), z = bez(W[1], W[3], W[5], W[7], u), g = Math.min(.98, Math.max(.02, u)), dx = dbez(W[0], W[2], W[4], W[6], g), dz = dbez(W[1], W[3], W[5], W[7], g), f = l / (.78 * EV) * Math.PI, b = lisse(0, .08, w) * lisse(1, .92, w), P = DEBOUT.slice(); P[0] = .10 * b; P[3] += -.55 * Math.sin(f) * b; P[6] += .55 * Math.sin(f) * b; P[5] += .5 * b; P[8] += .5 * b; P[9] += .55 * Math.sin(f) * b; P[11] -= .55 * Math.sin(f) * b; P[10] += .75 * Math.max(0, Math.cos(f)) * b; P[12] += .75 * Math.max(0, -Math.cos(f)) * b; corps(s, x, sol(x, z) + HANCHE - .012 * b * Math.abs(Math.sin(f)), z, qy(Math.atan2(-dz, dx)), P, te, false, false); return }
  let xd = W[6], zd = W[7], u, po = 0, cap = capA; // arrivé : il se retourne et s'assoit, face à l'arène
  if (c === R_) { po = lisse(5.79, 5.86, a) * (1 - lisse(6.16, 6.24, a)); u = lisse(6.20, 6.45, a); cap = lerp(capA, -Math.PI / 2 + .25, lisse(5.78, 5.85, a)); if (u <= 0) { const P = mix(DEBOUT, POUCE, po).slice(); P[6] += .05 * onde(vu, 1.1) * po; P[1] += .12 * onde(vu, 4.3); P[0] += .015 * onde(vu, 2.6); corps(s, xd, sol(xd, zd) + HANCHE, zd, qy(cap), P, te, false, po > .5); return } } else { const T1 = D.T(Math.ceil(p.a1)); u = borne((t - fin) / Math.min(1.1, T1 - fin - .05)) }
  const x = lerp(xd, xs, lisse(.1, .7, u)), z = lerp(zd, zs, lisse(.35, .95, u)), v = lisse(.5, 1, u), vise = e.vise, ang = cale(Math.atan2(-(vise[1] - z), vise[0] - x) - Math.PI / 2), P = mix(DEBOUT, ASSIS, v).slice(); cap = cap + cale(Math.PI / 2 + (c * 1.7 % 1 - .5) * .5 - cap) * lisse(0, .55, u); P[1] = borne(ang * .75, -1, 1) * v + .08 * rg; P[2] = .05 * onde(vu, 5.2, c * .4) * v; P[0] += .03 * onde(vu, 3.7, c * .17) * v; const ap = v * e.fete * Math.max(0, onde(vu, .55, c * .37)); P[3] += ap * .25; P[6] += ap * .25; P[5] += .6 * v * e.fete; P[8] += .6 * v * e.fete; corps(s, x, lerp(sol(x, z) + HANCHE, sol(x, -.3) + ASSISE, v), z, qy(cap), P, te, false, false)
}
/** le commissaire dans sa cabine ; quand le pick-up a visé la portière trop souvent, il lève le bras et lui fait signe de sortir. Pas de drapeau : le jeu n'en agite pas (carnet-textes.md) ; la pièce « drapeau » de la scène reste donc réduite à rien */
function commissaire(s, e, a, vu, m) {
  const [x, y, z] = e.n.cabine, lv = m * lisse(3.27, 3.40, a) * (1 - lisse(4.42, 4.62, a)), cap = -.72 + .10 * onde(vu, 7.3) * (1 - lv) - .10 * lv, q = qy(cap), bat = .30 * onde(vu, 1.9) * lv, P = mix(DEBOUT, BRANDIT, lv).slice(); P[6] += .22 * onde(vu, 1.9, .25) * lv; P[7] += bat * .6; P[1] += .3 * onde(vu, 6.1) * (1 - lv); const av = vire(q, lerp(.10, .30, lv) * EV, 0, 0); corps(s, x + av[0], y + HANCHE, z + av[2], q, P, [.80, .62, .12], false, false, true);
  s.poserQ('drapeau', x, y, z, q, .0001)
}
function gens(s, e, a, t, vu, m, O) {
  for (const k in N9) N9[k] = 0; const D = e.D; for (let c = 0; c < NV; c++) if (c < 6 || m > .5) pilote(s, e, c, a, t, vu, m, O[c]); commissaire(s, e, a, vu, m); s.nombre('p_buste', N9.b); s.nombre('p_casque', N9.c); s.nombre('p_bras', N9.r); s.nombre('p_avant', N9.a); s.nombre('p_pouce', N9.p); s.nombre('p_cuisse', N9.j); s.nombre('p_tibia', N9.j)
}
/** le public : une vague fait le tour des gradins ; chaque gros choc fait lever les plus proches ; au départ et à la fin, presque tout le monde est debout */
function public_(s, e, a, t, T, m) {
  let na = 0, nl = 0; const on = (T % 7.5) / 3.4 * 1.5 - .25, D = e.D, page = m > .5, deb = page ? Math.max(1 - lisse(.10, .30, a), .85 * lisse(6.36, 6.42, a) * (1 - .35 * lisse(7.1, 7.9, a))) : 0;
  for (const p of e.P) { let j = 1 - Math.abs(p.a - on) * 7; if (page) { if (deb > .02) j = Math.max(j, (deb * 1.3 - p.k * .55) * 1.1); for (const c of D.ch) { const u = t - c.tb - Math.hypot(p.x - c.x, p.z - c.z) / 5.4 - p.t; if (u <= 0 || u > 2) continue; const d = 1.1 + .7 * p.k; if (u < d) j = Math.max(j, c.f * 1.3 * p.k * Math.min(1, u * 7) * (1 - lisse(d * .7, d, u))) } } else for (const c of e.joies) if (c) { const u = e.T0 + e.pas * H - c.t - Math.hypot(p.x - c.x, p.z - c.z) / 5.4 - p.t, d = c.d * (.55 + .75 * p.k); if (u > 0 && u < d) j = Math.max(j, c.f * 1.25 * p.k * Math.min(1, u * 7) * (1 - lisse(d * .7, d, u))) }
    const c = p.c; if (j > .42) { const y = p.y - .03 * (1 - Math.min(1, (j - .42) * 6)) + .035 * Math.abs(Math.sin(T * 7.5 + p.f)) * Math.min(1, j); s.copie('corps_l', nl, p.x, y, p.z, p.e, p.q2, c); s.copie('tete_l', nl++, p.x, y, p.z, p.e, p.q2, p.p) } else { const y = p.y + .004 * Math.sin(T * 2.2 + p.f); s.copie('corps_a', na, p.x, y, p.z, p.e, p.q, c); s.copie('tete_a', na++, p.x, y, p.z, p.e, p.q, p.p) } }
  s.nombre('corps_a', na); s.nombre('tete_a', na); s.nombre('corps_l', nl); s.nombre('tete_l', nl)
}

// ================================================================== L'AIR : poussière, vapeur, phares, flashs ; éclats et mottes
const TERRE = [.60, .43, .27], BLANC = [.93, .95, 1], GRIS = [.40, .40, .44], N3 = [0, 0, 0], NUL = [0, 0, 0];
const h1 = x => { const v = Math.sin(x * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v) };
/** une colonne de vapeur : n volutes, de la place i0 ; la source peut rouler, la vapeur reste derrière ; h : hauteur déjà atteinte (elle sort du radiateur, puis monte) */
function vapeur(s, i0, n, src, vu, k, o, h = 1) { // o : vie, r0, r1, monte, dérive, opacité
  for (let j = 0; j < n; j++) { if (k < .01) { s.lueur(i0 + j, 0, -9, 0, 0, OR, 0, 1); continue } const f0 = vu / o.vie + (j + h1(j * 3.1 + i0)) / n, tr = Math.floor(f0), f1 = f0 - tr, f = f1 * h, a = f * o.vie, g = h1(tr * 7.7 + j * 1.31 + i0), g2 = h1(tr * 3.3 + j * 5.17 + i0), p = src(vu - a, a); if (!p) { s.lueur(i0 + j, 0, -9, 0, 0, OR, 0, 1); continue } const y = p[1] + o.monte * a * (1 - .10 * a) * (.75 + .5 * g), l = o.large * (g - .5) * (1 + a * .5); s.lueur(i0 + j, p[0] + l + o.derive * a * (.6 + .8 * g2) + .025 * Math.sin(a * 2.3 + g * 9), y, p[2] + o.large * (g2 - .5) * .7 - .02 * a, lerp(o.r0 * (1.7 - .7 * h), o.r1, Math.sqrt(f)) * (.8 + .4 * g), o.c || BLANC, k * o.op * lerp(.42, 1, h) * lisse(0, .10, f1) * (1 - f1) ** 1.15, .02 + .96 * h1(j * 2.7 + i0 + tr * .37)) }
}
function air(s, e, a, t, vu, m, O) {
  const D = e.D, n = e.n; let i = 0; const P = D.pou; // la poussière du derby
  let lo = 0, hi = P.length; while (lo < hi) { const q = lo + hi >> 1; if (P[q][0] < t - 1.9) lo = q + 1; else hi = q } const NB = 84; for (let j = 0; j < NB; j++) s.lueur(i + j, 0, -9, 0, 0, OR, 0, 1); for (let j = lo; j < P.length && P[j][0] < t; j++) { const p = P[j], u = t - p[0]; if (u >= p[8]) continue; const f = u / p[8], g = (1 - Math.exp(-2.4 * u)) / 2.4, x = p[1] + p[3] * g, z = p[2] + p[5] * g; s.lueur(i + j % NB, x, sol(x, z) + .02 + p[4] * g + .02 * f, z, lerp(p[6], p[7], Math.sqrt(f)), TERRE, p[9] * m * Math.min(1, u * 14) * (1 - f) ** 1.3, .01 + .98 * h1(j * .71)) } i += NB;
  // la terre projetée par une voiture qui va et vient, et celle du tour d'honneur
  for (let c = 0; c < NV; c++) { const o = O[c], k = m * Math.min(1, Math.abs(o.gaz) * 1.1), tour = c === B && a > 6.7 ? lisse(6.7, 6.95, a) : 0; for (let j = 0; j < 2; j++, i++) { const v = 1.15, f0 = vu / v + j * .5 + c * .17, tr = Math.floor(f0), f = f0 - tr, g = h1(tr * 3.1 + c * 1.7 + j), kk = Math.max(k * .42, tour * .34); if (kk < .02) { s.lueur(i, 0, -9, 0, 0, OR, 0, 1); continue } let x = o.x, z = o.z, h = o.h; if (tour > .5) { boucle(D, vu / TOUR + PHASE - (e.base || 0) - f * v / TOUR, Bo); x = Bo[0]; z = Bo[1]; h = Bo[2] } const fx = Math.cos(h), fz = -Math.sin(h), b = (j ? 1 : -1) * n.auto[c].v, sg = tour > .5 ? -1 : o.gaz > 0 ? -1 : 1; x += -fx * n.auto[c].e - fz * b + fx * sg * .16 * f + .06 * (g - .5); z += -fz * n.auto[c].e + fx * b + fz * sg * .16 * f; s.lueur(i, x, sol(x, z) + .03 + .07 * f, z, .05 + .16 * Math.sqrt(f), TERRE, kk * lisse(0, .08, f) * (1 - f) ** 1.3, .03 + .9 * g) } }
  // les radiateurs percés : le fourgon surtout, puis la rose, la jaune, la bleue, la rouge ; la verte fume jusqu'à la fin et gagne quand même
  const nez = c => () => e.nez[c], W = m; vapeur(s, i, 40, nez(T_), vu, W * lisse(2.362, 2.43, a) * (1 - .80 * lisse(3.55, 4.3, a)), { vie: 3.9, r0: .045, r1: .40, monte: .34, derive: .035, large: .10, op: .92 }, lerp(.10, 1, lisse(2.362, 2.74, a))); i += 40;
  vapeur(s, i, 16, nez(C), vu, W * lisse(.408, .46, a) * (1 - .78 * lisse(1.5, 2.3, a)), { vie: 2.8, r0: .035, r1: .24, monte: .26, derive: .035, large: .08, op: .58 }, lerp(.12, 1, lisse(.41, .72, a))); i += 16; vapeur(s, i, 14, nez(R_), vu, W * lisse(5.362, 5.42, a) * (1 - .70 * lisse(6.4, 7.0, a)), { vie: 2.7, r0: .035, r1: .23, monte: .26, derive: .035, large: .08, op: .60 }, lerp(.12, 1, lisse(5.365, 5.68, a))); i += 14; vapeur(s, i, 7, nez(E), vu, W * lisse(1.28, 1.36, a) * .55, { vie: 2.6, r0: .03, r1: .17, monte: .22, derive: .035, large: .06, op: .42 }, lerp(.15, 1, lisse(1.28, 1.6, a))); i += 7; vapeur(s, i, 8, nez(U), vu, W * lisse(6.38, 6.46, a), { vie: 2.6, r0: .03, r1: .20, monte: .24, derive: .035, large: .07, op: .50 }, lerp(.15, 1, lisse(6.38, 6.7, a))); i += 8;
  const ot = O[B], tr = a > 6.9; vapeur(s, i, 18, (v, u) => { if (!tr) return e.nez[B]; boucle(D, v / TOUR + PHASE - (e.base || 0), Bo); const q = n.auto[B].av * .62; return [Bo[0] + Math.cos(Bo[2]) * q, sol(Bo[0], Bo[1]) + .15, Bo[1] - Math.sin(Bo[2]) * q] }, vu, W * lisse(4.412, 4.48, a) * .9, { vie: 2.3, r0: .030, r1: .20, monte: .19, derive: .05, large: .07, op: .32 }, lerp(.15, 1, lisse(4.412, 4.70, a))); i += 18;
  // phares : un halo par optique ; mâts ; appareils photo (deux éclairs par seconde au plus)
  e.R.ph = i; e.R.O = O;
  for (let c = 0; c < NV; c++) for (const g of [-1, 1]) { const o = O[c], q = e.opt[c * 2 + (g > 0 ? 1 : 0)]; s.lueur(i++, q[0], q[1], q[2], .075, [1, .80, .50], m * o.feu * e.eclatPhare, 0) }
  n.mats.forEach((q, j) => s.lueur(i + j, q[0], q[1] - .02, q[2], .30 + .10 * e.sursaut, [1, .84, .58], (.34 + .5 * e.sursaut) * lerp(1, e.eclatMat, m), 0)); i += 4;
  { const u = vu / .52, k = Math.floor(u), b = (u - k) * .52, h = h1(k * 1.7), p = e.P[h * e.P.length | 0], on = h1(k * 5.3 + .4) < .30 + .6 * e.fete; s.lueur(i++, on ? p.x : 0, on ? p.y + .12 : -9, p.z + .03, .085, [1.5, 1.6, 1.9], on ? Math.min(1, b * 60) * Math.exp(-b * 17) * Math.min(1.5, .35 + e.eclatPhare) * m : 0, 0) } for (; i < NL; i++) s.lueur(i, 0, -9, 0, 0, OR, 0, 0)
}
/** éclats de peinture et mottes : en vol, puis posés dans la terre jusqu'à la fin */
function morceaux(s, e, t, m) {
  let k = 0; for (const q of e.D.ecl) { const u = (t - q.t) * 30; if (u <= 0) continue; const w = q.w0 + q.w * Math.min(u, q.pose) / 30 * .5, g = Math.sin(w), v = Math.min(q.n, u), i = Math.min(q.n - 1, v | 0), f = v - i, P = q.P; s.copie('eclat', k++, lerp(P[i * 3], P[i * 3 + 3], f), lerp(P[i * 3 + 1], P[i * 3 + 4], f), lerp(P[i * 3 + 2], P[i * 3 + 5], f), q.e * m, u < q.pose ? [g * Math.cos(q.f), g * .3, g * Math.sin(q.f), Math.cos(w)] : Q.yxz(q.f / RAD, 4, 3), q.c) } s.nombre('eclat', k);
  k = 0; for (const q of e.D.mot) { const u = (t - q.t) * 30; if (u <= 0) continue; const v = Math.min(q.n, u), i = Math.min(q.n - 1, v | 0), f = v - i, P = q.P; s.copie('motte', k++, lerp(P[i * 3], P[i * 3 + 3], f), lerp(P[i * 3 + 1], P[i * 3 + 4], f), lerp(P[i * 3 + 2], P[i * 3 + 5], f), q.e * m, Q.yxz(q.f / RAD), OR) } s.nombre('motte', k)
}
/** les mêmes choses à l'accueil, tirées de la manche simulée */
const TEINTE = [TERRE, BLANC, [.055, .048, .052], [3.2, 1.7, .5]];
function airAccueil(s, e, T, k0) {
  e.R.ph = -1; const D = e.po.D, B_ = e.po.b, S = e.T0 + e.pas * H; for (let i = 0; i < NP + NF; i++) { const k = i * 12, a = S - B_[i], v = D[k + 8]; if (a < 0 || a >= v) { s.lueur(i, 0, -9, 0, 0, OR, 0, 0); continue } const g = D[k + 10], q = a / v, fr = g === 3 ? .6 : g === 2 ? .3 : g ? .9 : 2.6, m = (1 - Math.exp(-fr * a)) / fr, y = D[k + 1] + D[k + 4] * m - (g === 3 ? .5 * G * a * a : 0), f = g === 3 ? D[k + 9] * (1 - q) : D[k + 9] * Math.min(1, a * (g === 2 ? 7 : 30)) * (1 - q) ** (g === 2 ? .9 : 1.4); s.lueur(i, D[k] + D[k + 3] * m + (g === 1 ? .05 * a : g === 2 ? .06 * a * a + .035 * Math.sin(a * 3.1 + i * 1.7) * a : 0), g === 3 ? Math.max(y, sol(D[k], D[k + 2]) + .01) : y, D[k + 2] + D[k + 5] * m, D[k + 6] + (D[k + 7] - D[k + 6]) * Math.sqrt(q), TEINTE[g], f * k0, g === 3 ? 0 : .01 + .98 * h1(i * .37 + B_[i])) }
  e.n.mats.forEach((q, i) => s.lueur(NP + NF + i, q[0], q[1] - .02, q[2], .34 + .12 * e.sursaut, [1, .80, .52], .42 + .8 * e.sursaut, 0)); let em = .16; for (const c of e.joies) if (c && S > c.t) em = Math.max(em, c.f * Math.exp(-(S - c.t) * .9)); for (let i = 0; i < NC; i++) { const u = T / .42, k = Math.floor(u), a = (u - k) * .42, h = h1(k + i * 78.2), p = e.P[h * e.P.length | 0], on = !i && h1(k * 3.7) < em * 1.4; s.lueur(NP + NF + 4 + i, on ? p.x : 0, on ? p.y + .12 : -9, p.z + .03, .11, [1.5, 1.6, 1.9], on ? Math.min(1, a * 60) * Math.exp(-a * 17) * 1.6 * k0 : 0, 0) } for (let i = NP + NF + 4 + NC; i < NL; i++) s.lueur(i, 0, -9, 0, 0, OR, 0, 0);
  let n = 0; for (let i = 0; i < NE; i++) { const k = i * 14, E_ = e.ec, a = S - E_[k]; if (E_[k] < 0 || a > 9) continue; const w = E_[k + 7] / 2, q = Math.sin(w), p = E_[k + 13]; s.copie('eclat', n++, E_[k + 1], E_[k + 2], E_[k + 3], E_[k + 9] * (1 - lisse(7.5, 9, a)) * k0, [q * Math.cos(p), q * .3, q * Math.sin(p), Math.cos(w)], [E_[k + 10], E_[k + 11], E_[k + 12]]) } s.nombre('eclat', n); n = 0; for (let i = 0; i < NM; i++) { const k = i * 14, E_ = e.mo, a = S - E_[k]; if (E_[k] < 0 || a > 6) continue; s.copie('motte', n++, E_[k + 1], E_[k + 2], E_[k + 3], E_[k + 9] * (1 - lisse(4, 6, a)) * k0, UNI, OR) } s.nombre('motte', n)
}

// ================================================================== UNE IMAGE
const UNI = [0, 0, 0, 1];
/** la lumière de chaque étape. page : couleur du ciel ; ma : mâts ; so : reste de soleil ; ci : force et teinte du ciel sur les choses ; br : brume ; et : étoiles */
const LUX = [['33396f', 1.18, .34, 1.55, .26, .8], ['bd3264', 1.25, .20, .80, .24, .15], ['2c5c94', 1.40, .10, 1.0, .26, .35], ['c3c6ca', 1.22, 0, .60, .26, 0], ['ea7a30', 1.12, .16, .58, .24, 0], ['5a4193', .66, 0, 1.0, .20, .6], ['e6b53c', 1.18, 0, .56, .20, 0], ['1f6b4c', 1.30, 0, .95, .24, .9], ['33396f', 1.45, 0, 1.2, .24, 1]].map(([h, ma, so, ci, br, et]) => { const l = lin(h); return { c: exact(l), l, ma, so, ci, br, et } });
let FV = null, FL = null;
/** après la dernière étape, la page mène la couleur : le ciel lit celle qu'elle vient d'écrire */
function fondPage() { const v = document.body.style.getPropertyValue('--fond'); if (v !== FV) { FV = v; const m = v.startsWith('rgb') && v.match(/[\d.]+/g); FL = m && m.length > 2 ? m.slice(0, 3).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }) : null } return FL }
const CHAUD = [1, .84, .60], CREP = [1.2, .583, .267], GAL = { ma: CHAUD, so: CREP, ci: [.30, .28, .51], br: [.95, .42, .20, .20, .8] };
// poursuite, étape par étape : point (x, z) ou voiture suivie, rayon, force, d'où vient la lumière (x, hauteur, z)
const POURSUITE = [[-.1, -1.8, 2.4, 0, -1.6, 4.2, 2.6], [1.72, -1.0, 1.15, .22, -1.4, 3.2, 1.8], [-1.42, -.86, 1.0, .42, 1.6, 2.6, 2.0], [1.70, -2.86, 1.05, .42, -1.5, 3.0, 2.0], [.10, -1.25, 1.1, .34, -1.3, 2.8, 2.2], [M_, 0, .60, 1, -.7, 4.6, 1.3, -.10], [.62, -.52, .85, .34, -1.2, 3.0, 2.4], [B, 0, .66, .55, -.7, 4.6, 1.6]], C1 = [0, 0], C2 = [0, 0];
const FAIS = .11; // force du faisceau
const suit = (P, O, c) => { if (P[1]) { c[0] = P[0]; c[1] = P[1] } else { c[0] = O[P[0]].x; c[1] = O[P[0]].z + (P[7] || 0) } return c };
const entre3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function lumieres(s, e, a, m) {
  const j = s.j, R = e.R, i = Math.min(7, a | 0), f = i < 7 ? lisse(.26, .74, a - i) : lisse(.70, 1, a - i), u = LUX[i], v = LUX[i + 1], g = 1 + .55 * e.sursaut, ma = lerp(u.ma, v.ma, f); let l, c; if (i < 7) { l = entre3(u.l, v.l, f); c = entre3(u.c, v.c, f) } else { if (e.age !== undefined || !e.lp) e.lp = a > 7.05 && fondPage() || (a < 7.999 ? u.l : v.l); l = e.lp; c = exact(l) } const cy = (.2126 * l[0] + .7152 * l[1] + .0722 * l[2]) * .28, cf = lerp(u.ci, v.ci, f); R.ma = entre3(GAL.ma, CHAUD.map(q => q * ma), m).map(q => q * g); R.so = entre3(GAL.so, CREP.map(q => q * lerp(u.so, v.so, f)), m); R.ci = entre3(GAL.ci, l.map(q => (q * .72 + cy) * cf + .012), m);
  for (let k = 0; k < 6; k++) for (let q = 0; q < 3; q++) j.cube[k * 3 + q] = e.cube0[k * 3] * R.ma[q] + e.cube0[k * 3 + 1] * R.so[q] + e.cube0[k * 3 + 2] * R.ci[q]; j.lampes.forEach((l, k) => { for (let q = 0; q < 3; q++) l[4 + q] = R.ma[q] * e.force[k] }); j.soleil.c = R.so.map(q => q * 3);
  if (m > 0) { j.fond[0] = c.map(q => q * .94); j.fond[1] = c.map(q => q * 1.05); j.notes.ciel.etoiles = lerp(u.et, v.et, f) } j.notes.ciel.astre[3] = .10 + .45 * lisse(.2, .9, a) * lisse(6.8, 4.6, a) * m; /* la lueur du couchant : absente à l'entrée, éteinte à la nuit */ j.notes.brume = [...entre3([.95, .42, .20], c, m), lerp(.20, lerp(u.br, v.br, f), m), lerp(.8, .55, m)]; e.eclatPhare = lerp(.5, 1.5, 1 - Math.min(1, .2126 * c[0] + .7152 * c[1] + .0722 * c[2]) * 1.6); e.eclatMat = e.eclatPhare
}
const O = Array.from({ length: NV }, neuf), PA = neuf(), PP = neuf();
export function anime(s, t, dt, e) {
  const page = e.age !== undefined, T = Math.max(0, e.vu ?? t), D = e.D, n = e.n; if (!e.res) { e.res = new Ressort(page ? 1 : 0, 42, 1); e.cube0 = Float32Array.from(s.j.cube); e.force = s.j.lampes.map(l => l[4]); e.vues0 = n.ages.map(v => ({ oeil: [...v.oeil], cible: [...v.cible], fov: v.fov })); e.fige = page; e.age0 = 0; e.nez = O.map(() => [0, 0, 0]); e.opt = Array.from({ length: 16 }, () => [0, -9, 0]) }
  e.res.vers(page ? 1 : 0); if (e.m === undefined) { e.res.v = page ? 1 : 0; e.res.d = 0; e.m = e.res.v } else { e.res.pas(Math.min(dt, .05)); if (Math.abs(e.res.v - e.res.c) < .002 && Math.abs(e.res.d) < .02) { e.res.v = e.res.c; e.res.d = 0 } e.m = borne(e.res.v) }
  const m = e.m, a = page ? borne(e.age, 0, 8) : e.age0, vu = T; if (page) e.age0 = a; const nb = e.compte === undefined || !page ? 8 - Math.min(7, Math.floor(a + .5)) : Math.round(e.compte); e.sortis = 8 - nb; const td = D.T(a);
  // la manche de l'accueil : son temps s'arrête pendant la lecture de la page et reprend où il en était
  if (e.fige && !page) { e.fige = false; e.dec = T - e.sim } if (!e.fige) { e.sim = Math.max(0, T - e.dec); const b = Math.floor(e.sim / BOUCLE), l = e.sim - b * BOUCLE; if (b !== e.boucle || l < e.pas * H - .1) { e.boucle = b; depart(e, b * BOUCLE); e.fin = false } while ((e.pas + 1) * H <= l) pas(e); e.rem = l - e.pas * H; if (page && m >= 1) e.fige = true }
  // un choc : les projecteurs sursautent un instant, le public se lève
  let su = 0, fe = 0; if (m > .5) { for (const q of D.ch) { const u = td - q.tb; if (u > 0 && u < 2.5) { su = Math.max(su, q.f * Math.exp(-u * 8)); fe = Math.max(fe, q.f * Math.exp(-u * .9)) } } fe = Math.max(fe, .75 * lisse(6.36, 6.5, a) * (1 - .5 * lisse(7.2, 8, a)), .6 * (1 - lisse(.1, .3, a))) } else { const fa = e.T0 + e.pas * H - e.feu; su = fa >= 0 ? e.ff * Math.exp(-fa * 9) : 0; for (const c of e.joies) if (c) fe = Math.max(fe, .3 * c.f) } e.sursaut = Math.min(1, su); e.fete = fe; lumieres(s, e, a, m); s.eclat('projecteurs', (1 + .9 * e.sursaut) * lerp(1, 1.1, m)); s.eclat('ampoules', lerp(1, e.eclatMat * .75 + .1, m)); s.eclat('guirlandes', 1);
  const R = e.R; R.t = vu; R.page = m; R.age = m > .5 ? a : 0; R.boite.fill(0); R.dim.fill(0); R.feux.fill(0); R.flaque.fill(0);
  for (let c = 0; c < NV; c++) { const o = O[c]; if (m >= 1) lire8(e, c, a, vu, o); else { if (c < 6) lire6(e, c, T, e.rem || 0, PA); else lireParc(e, c, T, PA); if (m > 0) { lire8(e, c, a, vu, PP); mele(PA, PP, m, o) } else Object.assign(o, PA) } }
  e.vise = [O[B].x, O[B].z]; for (let c = 0; c < NV; c++) {
    const o = O[c], p = n.auto[c], F = e.F; place8(s, e, c, o, td, m, vu); const k = F[c * TAILLE * 4 + 15], w = plie(F, c, k, p.av / EV - .35, .28, 0); monde(o, w[0], w[1], w[2], e.nez[c]); for (const g of [0, 1]) { const w = plie(F, c, k, p.av / EV - .10, .06, (g ? 1 : -1) * p.lar * .70); monde(o, w[0] + .03, w[1], w[2], e.opt[c * 2 + g]) }
    // ombres sous les mâts : caisse et habitacle, raccourcis comme la tôle ; phares arrêtés par la voiture d'en face
    const av = plie(F, c, k, p.av / EV - .05, .1, 0)[0] * EV, ar = -plie(F, c, k, -p.ar / EV + .05, .1, 0)[0] * EV, ch = Math.cos(o.h), sh = Math.sin(o.h); R.boite.set([o.x, o.z, ch, sh], c * 4); R.dim.set([av - .01, ar - .01, p.l * .92, .150], c * 4); R.boite.set([o.x, o.z, ch, sh], (8 + c) * 4); R.dim.set([Math.min(av, .85 * EV), Math.min(ar, 1.35 * EV), p.l * .72, (p.h + .55) * EV], (8 + c) * 4); let po = 1.9; if (o.feu > .01) for (let v = 0; v < NV; v++) if (v !== c) { const q = n.auto[v], P = O[v], x = o.x + ch * av, z = o.z - sh * av; if ((P.x - x) ** 2 + (P.z - z) ** 2 < 5) po = Math.min(po, porte(x, z, ch, -sh, boxe(P.x, P.z, P.h, q.av, q.ar, q.l))) } R.feux.set([o.feu * .95 * lerp(.0, 1, m), av, p.lar * EV * .68, po], c * 4)
  }
  if (m > .5) for (const [i, [c, a0]] of [[T_, 2.40], [C, .43], [R_, 5.39], [U, 6.40]].entries()) { const q = e.nez[c]; R.flaque.set([q[0], q[2], .05 + .13 * lisse(a0, a0 + 1.6, a), lisse(a0, a0 + .3, a) * m], i * 4) }
  // projecteur de poursuite : il éclaire le sujet de l'étape, se resserre sur la violette qui fuit les chocs, puis suit la gagnante
  { const k = Math.min(7, a | 0), f = lisse(.18, .80, a - k), P = POURSUITE[k], Z1 = POURSUITE[Math.min(7, k + 1)], u = suit(P, O, C1), v = suit(Z1, O, C2), x = lerp(u[0], v[0], f), z = lerp(u[1], v[1], f), g = i => lerp(P[i], Z1[i], f); R.pour[0] = x; R.pour[1] = sol(x, z) + .05; R.pour[2] = z; R.pour[3] = g(3) * m; R.pourL[0] = x + g(4); R.pourL[1] = g(5); R.pourL[2] = z + g(6); R.pourL[3] = g(2);
    // le tour d'honneur : un projecteur de mât suit la verte ; vers la fin, celui d'en face prend le relais
    const v2 = a > 7.42, L = s.j.lampes[v2 ? 0 : 1]; R.mat[0] = L[0]; R.mat[1] = L[1]; R.mat[2] = L[2]; R.mat[3] = FAIS * m * (v2 ? lisse(7.46, 7.70, a) : lisse(6.62, 6.90, a) * lisse(7.38, 7.20, a)) }
  if (m >= .5) { air(s, e, a, td, vu, (m - .5) * 2, O); morceaux(s, e, td, (m - .5) * 2) } else airAccueil(s, e, T, 1 - m * 2);
  gens(s, e, a, td, vu, m, O); public_(s, e, a, td, T, m);
  // ombre au pied des pilotes sortis
  { const I = s.inst.p_buste; for (let i = 0; i < Math.min(8, I.n); i++) { const x = I.D[i * 12], y = I.D[i * 12 + 1], z = I.D[i * 12 + 2]; if (y - sol(x, z) < .5 && !O.some(o => (o.x - x) ** 2 + (o.z - z) ** 2 < .03)) { R.boite.set([x, z, 1, 0], (16 + i) * 4); R.dim.set([.026, .026, .040, .27], (16 + i) * 4) } } }
  // la fête : grande roue, nacelles droites, chaises volantes
  const [gx, gy, gz, gr] = n.grande, ra = T * 7; s.poser('jante', gx, gy, gz, 0, 0, ra % 360); s.eclat('jante', (.85 + .15 * Math.sin(T * 3)) * lerp(1, e.eclatMat * .8, m)); for (let i = 0; i < 12; i++) { const a = (ra + i * 30) * RAD; s.copie('nacelle', i, gx + Math.cos(a) * gr, gy + Math.sin(a) * gr, gz, 1, Q.axe([0, 0, 1], 4 * Math.sin(T * 1.3 + i * 1.7)), NACELLES[i % 6]) } s.poser('chaises', ...n.chaises, T * 42 % 360);
  couche(s, e, page); vues(e, a, vu); if (page) bruits(e, a, vu); e.avant = page ? a : undefined
}
/** Un seul plan : la caméra passe par les neuf vues et, entre elles, par des points choisis pour que chaque choc se voie. Interpolation sans dépassement ; l'écart au trajet de la page est ajouté à ses neuf vues. */
function plan(e, a, D) {
  if (!e.cles) { const n = e.n, L = [...e.vues0.map((v, k) => [k, ...v.oeil, ...v.cible, v.fov]), ...n.passages].sort((p, q) => p[0] - q[0]), N = L.length; e.cles = L; e.pentes = L.map((p, k) => p.map((v, j) => { if (!j || !k || k === N - 1) return 0; const a = L[k - 1], b = L[k + 1], h0 = p[0] - a[0], h1 = b[0] - p[0], d0 = (v - a[j]) / h0, d1 = (b[j] - v) / h1, m = (d0 * h1 + d1 * h0) / (h0 + h1); return d0 * d1 <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(d0), Math.abs(d1))) })) }
  const L = e.cles; let i = 0; while (i < L.length - 2 && L[i + 1][0] <= a) i++; const p = L[i], q = L[i + 1], h = q[0] - p[0], u = borne((a - p[0]) / h), v = u * u, w = v * u, P = e.pentes[i], Q1 = e.pentes[i + 1], r = trajetPage(e.vues0, a), b = [...r.oeil, ...r.cible, r.fov];
  for (let j = 0; j < 7; j++) D[j] = p[j + 1] * (2 * w - 3 * v + 1) + P[j + 1] * h * (w - 2 * v + u) + q[j + 1] * (3 * v - 2 * w) + Q1[j + 1] * h * (w - v) - b[j]; return D
}
const ECART = new Float64Array(7);
/** Téléphone couché, tablette couchée : le texte de la page va plus loin vers la droite. La caméra tourne un peu vers la gauche (et s'ouvre un peu) : toute l'arène glisse vers la droite, rien d'important ne reste sous le texte. */
const tourne = (w, a, f) => { const c = Math.cos(a), k = Math.sin(a), x = w.cible[0] - w.oeil[0], z = w.cible[2] - w.oeil[2]; w.cible[0] = w.oeil[0] + x * c + z * k; w.cible[2] = w.oeil[2] + z * c - x * k; w.fov = 2 * Math.atan(Math.tan(w.fov * RAD / 2) * f) / RAD };
function couche(s, e, page) {
  const m = s.m, n = e.n, l = m.l / m.dpr, h = m.h / m.dpr, bas = h < 521, t = page && l > h * 1.1 ? bas ? 1 : lisse(1400, 1060, l) : 0; if (t === e.couche && bas === e.bas) return; e.couche = t; e.bas = bas; e.lacet = (bas ? 8 : 3.6) * t * RAD; e.large = bas ? 1 : 1 + .09 * t;
  const w = n.fin; w.base = w.base || [...w.cible, w.fov]; w.cible[0] = w.base[0]; w.cible[2] = w.base[2]; w.fov = w.base[3]; if (t) tourne(w, e.lacet, e.large) // la vue d'ouverture ne bouge pas : une lampe de mât passerait sous les liens du haut
}
/** les caméras respirent à peine ; à la dernière étape, celle du sol accompagne la gagnante */
function vues(e, a, vu) { const n = e.n; plan(e, a, ECART); for (let k = 0; k < 9; k++) { const v = e.vues0[k], w = n.ages[k], x = .012 * onde(vu, 9.1, k * .3), y = .007 * onde(vu, 7.3, k * .7); w.oeil[0] = v.oeil[0] + x; w.oeil[1] = v.oeil[1] + y; w.oeil[2] = v.oeil[2] + .010 * onde(vu, 11.7, k * .2); for (let j = 0; j < 3; j++) { w.oeil[j] += ECART[j]; w.cible[j] = v.cible[j] + ECART[j + 3] } w.fov = v.fov + ECART[6] } if (a > 6) { const w = n.ages[7], v = e.vues0[7], o = O[B], k = lisse(6.6, 6.95, a), d = Math.hypot(o.x - w.oeil[0], o.z - w.oeil[2]); w.cible[0] += (o.x - v.cible[0]) * .62 * k; w.cible[2] += (o.z - v.cible[2]) * .62 * k; w.fov += (borne(66 / Math.sqrt(d + .25), 38, 58) - v.fov) * k } if (e.couche) for (const w of n.ages) tourne(w, e.lacet, e.large) }
/** les bruits, à l'instant du contact, dans les deux sens ; rien quand on saute loin */
function bruits(e, a, vu) {
  const f = e.bruit, D = e.D; if (!D.sons) { D.sons = [[.036, 'foule', .45, 1], [6.56, 'cloche', .8, 1], [.62, 'foule', .35, 1], [4.425, 'foule', .7, 1], [6.375, 'foule', .9, 1], [6.95, 'foule', .8, 1.04]]; for (const q of D.ch) D.sons.push([q.a, q.D > .15 ? 'choc' : 'touche', Math.min(1, .25 + q.D * 1.7), 1.12 - .35 * q.f + .06 * (q.c0 % 3)]); for (let k = 0; k < 7; k++) D.sons.push([k + .5, 'calage', .55, .92 + .05 * k]); D.sons.sort((x, y) => x[0] - y[0]) }
  const b = e.avant; if (b === undefined || b === a || Math.abs(b - a) > .5) return; const lo = Math.min(a, b), hi = Math.max(a, b); let z = null; for (const q of D.sons) if (q[0] > lo && q[0] <= hi && (!z || q[2] > z[2])) z = q; if (z && f && !(Math.abs(vu - (e.dit ?? -9)) < .13)) { e.dit = vu; f(z[1], z[2], z[3]) }
}
/** le visiteur touche l'arène : à l'accueil, la voiture valide la plus proche charge vers ce point, en marche arrière */
export function agir(s, e, p) {
  if (e.age !== undefined) return; const t = e.pas * H, T = e.T0 + t; if (t > FIN - .3) { let b = null, d = 1e9; for (const c of e.V) { const q = Math.hypot(c.x - p[0], c.z - p[2]); if (q < d) { d = q; b = c } } b.vy += .32; b.vp += .8; b.vr += .9; for (let i = 0; i < 5; i++) poudre(e, T, b, (i - 2) * .12, (i & 1 ? 1 : -1) * b.a.v, .1, .6); return }
  let b = null, m = 1e9, er = 0; for (const c of e.V) { if (c.hors) continue; const d = Math.hypot(c.x - p[0], c.z - p[2]), a = Math.abs(cale(Math.atan2(p[2] - c.z, c.x - p[0]) - c.h)), k = (d < .5 ? 1.5 : d) + .35 * a; if (k < m) { m = k; b = c; er = a } } if (!b) return;
  b.but = [borne(p[0], -2.9, 2.9), borne(p[2], -3.2, -.6), T + 2.6]; b.att = 0; b.mode = er > 1.7 ? 1 : 0; b.tm = T; b.el = elan(e, b, { x: b.but[0], z: b.but[1] }); b.bute = 0; b.vp += .9; for (let i = 0; i < 8; i++) poudre(e, T, b, -b.a.e, (i & 1 ? 1 : -1) * b.a.v, .13, .7)
}
