// CLAUSIS : les pages quittent le tas, passent sous le portique, leurs clauses se soulèvent et se rangent dans la frise.
import { lisse, lerp, borne, mod, hasard, Q, V, M4, RAD } from '../moteur.js';
const CYCLE = 28, NP = 12, TP = CYCLE / NP, DEPART = 8.55, FIN = 26.25, PAS = .02, W0 = -.62;
export const POSE = 8;
// mise en page des feuilles, du haut vers le bas : 3 titre, 4 intertitre, 0 1 2 lignes, . blanc
const PAGE = ['.3.00012.4.0002.001.', '.4.0002.0001.4.0012.', '.3.11.0002.11.11.02.', '.0002.4.00001.4.002.'];
// page -> [ligne lue, barre qui en sort]
const LUES = [[[6, 0]], [[14, 1], [5, 2]], [[8, 3]], [[16, 4], [9, 5]], [[12, 6]], [], [[13, 7], [4, 8]], [[9, 9]], [[14, 10], [6, 11]], [[10, 12]], [], []];
const tourne = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a] };
/** Courbe monotone passant par des couples (instant, valeur). */
function monotone(K) { const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] * .3 : i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return x => { if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], t = (x - K[i][0]) / h, t2 = t * t, t3 = t2 * t; return K[i][1] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + K[i + 1][1] * (3 * t2 - 2 * t3) + h * m[i + 1] * (t3 - t2) } }
export function debut(s) {
  const n = s.j.notes, y0 = n.source + .008, [LP, PP, NB] = n.page, l = PP / NB;
  // trajectoire du centre de la page : x, y, z, cap, roulis
  const K = [[-2.30, y0, -4.07, 80, 0], [-1.68, y0, -3.96, 80, 0], [-1.30, y0 + .005, -3.90, 80, 0], [-.98, y0 + .17, -3.93, 76, -4], [-.55, y0 + .42, -3.98, 66, -12], [-.16, y0 + .50, -3.86, 50, -17], [.05, y0 + .26, -3.52, 33, -14], [.06, 2.48, -3.12, 22, -7], [.04, 1.97, -2.76, 16, -2], [.02, 1.50, -2.45, 14, 0], [.04, 1.03, -2.08, 10, 0], [.08, .66, -1.72, 6, 0], [.13, .405, -1.36, 2, 0], [.15, .345, -.86, 0, 0], [.15, .345, -.20, 0, 0]];
  const pts = []; for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < 24; j++) { const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], t = j / 24, q = []; const h = (p, r) => Math.sqrt(Math.max(1e-3, Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]))); const t0 = 0, t1 = t0 + h(a, b), t2 = t1 + h(b, c), t3 = t2 + h(c, d), u = t1 + (t2 - t1) * t; for (let k = 0; k < 5; k++) { const L = (p, r, x, y) => p + (r - p) * (y > x ? (u - x) / (y - x) : 0); const A1 = L(a[k], b[k], t0, t1), A2 = L(b[k], c[k], t1, t2), A3 = L(c[k], d[k], t2, t3), B1 = A1 + (A2 - A1) * (u - t0) / (t2 - t0), B2 = A2 + (A3 - A2) * (u - t1) / (t3 - t1); q.push(B1 + (B2 - B1) * (u - t1) / (t2 - t1)) } pts.push(q) } pts.push(K[K.length - 1]);
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  const long = S[S.length - 1], cad = (cible) => { let m = 1e9, k = 0; pts.forEach((p, i) => { const d = Math.hypot(p[0] - cible[0], p[1] - cible[1], p[2] - cible[2]); if (d < m) { m = d; k = i } }); return S[k] }, o = cad(K[1]), wP = cad(K[9]) - o, wF = cad(K[13]) - o;
  const N = Math.ceil((long) / PAS) + 1, C = [0, 1, 2, 3, 4].map(() => new Float32Array(N)), F = new Float32Array(N); let j = 0; for (let i = 0; i < N; i++) { const w = Math.min(long, i * PAS); while (j < S.length - 2 && S[j + 1] < w) j++; const t = (w - S[j]) / Math.max(1e-6, S[j + 1] - S[j]); for (let k = 0; k < 5; k++) C[k][i] = lerp(pts[j][k], pts[j + 1][k], t); C[1][i] = Math.max(.345, C[1][i]) } // la page se pose à plat, sans creuser la pile
  for (let i = 0; i < N; i++) { const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 2); F[i] = Math.atan2(C[1][b] - C[1][a], Math.hypot(C[0][b] - C[0][a], C[2][b] - C[2][a])) / RAD }
  const lit = (T, w) => { const x = borne((w + o) / PAS, 0, N - 1.001), i = x | 0; return T[i] + (T[i + 1] - T[i]) * (x - i) }, d = PP / 2;
  const av = monotone([[0, 0], [.55, .22], [1.05, .95], [1.55, 2.0], [2.05, wP - d - .10], [3.45, wP + d - .04], [4.15, wF - .38], [4.75, wF - .06], [5.2, wF]]), quand = w => { let a = 0, b = 5.2; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; av(m) < w ? a = m : b = m } return a };
  const r = hasard(5), pages = LUES.map((L, k) => ({ L, t: k * TP, m: PAGE[k % 4], h: [r() * 6.3, .8 + .5 * r(), r() * 2 - 1, r() * 2 - 1, r() * 2 - 1] })), nf = V.norm(tourne(Q.yxz(n.facade[2]), [0, 0, 1])), bars = [];
  pages.forEach((p, k) => p.L.forEach(([lg, b]) => { const i = NB - 1 - lg, a = quand(wP - (NB / 2 - .5 - i) * l); bars[b] = { t: p.t + a, k, i, e: n.barres[b] } }));
  const X = [], g = [.80, 1.12, .38], gx = n.pal[1], gz = n.pal[3], gy = n.pal[4] - .245, cote = (a, b, n, q) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n; X.push([gx + lerp(a[0], b[0], t), gy + lerp(a[1], b[1], t), gz + lerp(a[2], b[2], t), q]) } }, qx = Q.yxz(0), qz = Q.yxz(90), qy = Q.yxz(0, 0, 90), [A, B, H] = [g[0] / 2, g[1] / 2, g[2]];
  for (const y of [0, H]) { cote([-A, y, B], [A, y, B], 8, qx); cote([A, y, B], [A, y, -B], 11, qz); cote([A, y, -B], [-A, y, -B], 8, qx); cote([-A, y, -B], [-A, y, B], 11, qz); if (!y) for (const [x, z] of [[-A, B], [A, B], [A, -B], [-A, -B]]) cote([x, 0, z], [x, H, z], 4, qy) }
  const te = n.tel, qt = Q.yxz(te[3], te[4]), qf = Q.yxz(n.facade[2]); for (const k of ['poutre', 'lumen0', 'lumen1', 'lumen2', 'lumen3', 'lumen4', 't0', 't1', 't2', 't3', 't4', 'surligne', 'mini2', 'mini3']) s.inst[k].sansOmbre = true;
  const e = { n, l, NB, PP, qp: Q.yxz(n.portique[2]), trait: { p: [0, 0, 0], q: [0, 0, 0, 1], n: [0, 1, 0] }, C, F, lit, av, wP, wF, pages, bars, nf, X, qt, qf, tel: [te[0], te[1], te[2]], q: [0, 0, 0, 1], phi: new Float32Array(NB + 2) }; installe(s, e); return e
}
const SO = V.norm([.78, .56, .40]), TR = [1, 1, 1];
const LUMEN = [[.075, [1, .90, .76], .92], [.054, [1, .82, .58], 1.0], [.035, [1, .70, .36], 1.15], [.018, [1, .55, .16], 1.6], [.0065, [1, .85, .58], 5]];
const PASTEL = { r: [1, .43, .36], o: [1, .66, .27], b: [.45, .70, 1] }, pastel = c => c[2] > c[0] ? PASTEL.b : c[1] < .1 ? PASTEL.r : PASTEL.o;
function galerie(s, t, dt, e) {
  const T = mod((e.vu ?? t) + DEPART, CYCLE), { n, l, NB, C, F, lit, av, wP, wF, q, phi } = e, cpt = { t0: 0, t1: 0, t2: 0, t3: 0, t4: 0, surligne: 0 }, nb = [0, 0, 0, 0, 0, 0, 0], [xP, , , YL] = n.portique;
  // pile lue : chaque page arrivée laisse son feuillet ; pendant la remise à zéro les feuillets s'enfoncent dans la pile
  const [px0, , , pz0, base, ep] = n.pal, coule = lisse(FIN, CYCLE - .1, T) * NP * ep, rang = k => (k + 2) % NP; let nf = 0; for (let k = 0; k < NP; k++) if (T > mod(k * TP + 5.2, CYCLE) + .02) { const h = e.pages[k].h; s.copie('feuillet', nf++, px0 + h[3] * .008, base + rang(k) * ep - coule, pz0 + h[4] * .007, 1, Q.yxz(h[2] * .7)) } s.nombre('feuillet', nf); const sous = base + nf * ep - coule; // le dessus de la pile, à cet instant
  let fente = 0, ligne = 9; const lif = [];
  for (let k = 0; k < NP; k++) {
    const p = e.pages[k]; let a = T - p.t, suite = 0; if (a < -TP - .2) { a += CYCLE; suite = 1 } if (a > 5.2 + TP + .3) continue;
    const w = av(a), az = lit(C[3], w), vol = lisse(.55, 1.5, w) * lisse(wP - .55, wP - 1.35, w), pose = lisse(wF - .9, wF, w), monte = lisse(wF - 1.55, wF - .95, w), vibre = a > 4.75 ? Math.exp(-7 * (a - 4.75)) * Math.cos(16 * (a - 4.75)) : 1;
    let x = lit(C[0], w), y = lit(C[1], w), z = lit(C[2], w); const y1 = a < 0 ? -.007 * lisse(-.9, -1.5, a) : 0; y += y1 + monte * ((a > 5.2 ? base + rang(k) * ep - (suite && rang(k) === NP - 1 ? NP * ep : coule) : sous) + ep + .003 - .345); const cap = az + p.h[2] * pose * (.7 + 3 * vibre); x += p.h[3] * pose * (.008 + .03 * vibre); z += p.h[4] * pose * (.007 + .02 * vibre);
    const ca = Math.sin(cap * RAD), cb = Math.cos(cap * RAD), pli = 13 * lisse(3.6, 4.2, a) * lisse(5.15, 4.5, a);
    for (let i = 0; i < NB; i++) { const u = (NB / 2 - .5 - i) * l, f = i / NB; phi[i + 1] = lit(F, w + u) + vol * (7 * Math.sin(f * 5.2 + t * 7.6 * p.h[1] + p.h[0]) + 4 * Math.sin(f * 9 - t * 5.1 + p.h[0] * 2)) - pli * Math.max(0, f - .45) * 2 } phi[0] = phi[1]; phi[NB + 1] = phi[NB];
    const roule = [0, 0]; let px = x, py = y, pz = z; const M = NB / 2;
    for (let c = 0; c < NB; c++) { // du centre vers l'avant, puis du centre vers l'arrière
      const av1 = c < M, i = av1 ? M - 1 - c : c; if (c === M) { px = x; py = y; pz = z } const sg = av1 ? .5 * l : -.5 * l, ph = phi[i + 1] * RAD, co = Math.cos(ph), tx = ca * co, ty = Math.sin(ph), tz = cb * co; px += tx * sg; py += ty * sg; pz += tz * sg; const X = px, Y = py, Z = pz; px += tx * sg; py += ty * sg; pz += tz * sg;
      const u = (M - .5 - i) * l, ro = lit(C[4], w + u) + vol * 3 * Math.sin(i * .25 + t * 4 + p.h[0]), hy = cap * RAD / 2, hx = -ph / 2, hz = ro * RAD / 2, cy = Math.cos(hy), sy = Math.sin(hy), cx = Math.cos(hx), sx = Math.sin(hx), cz = Math.cos(hz), sz = Math.sin(hz), a1 = cy * sx, b1 = sy * cx, c1 = -sy * sx, d1 = cy * cx; q[0] = a1 * cz + b1 * sz; q[1] = b1 * cz - a1 * sz; q[2] = d1 * sz + c1 * cz; q[3] = d1 * cz - c1 * sz;
      const g = borne(Math.round((phi[i] - phi[i + 2]) / 6) + 3, 0, 6); const Nx = 2 * (q[0] * q[1] - q[3] * q[2]), Ny = 1 - 2 * (q[0] * q[0] + q[2] * q[2]), Nz = 2 * (q[1] * q[2] + q[3] * q[0]), vu = Nx * (.3 - X) + Ny * (5.4 - Y) + Nz * (14.8 - Z), so = Nx * SO[0] + Ny * SO[1] + Nz * SO[2], tr = vu * so < 0 ? Math.min(1, Math.abs(so) * 1.6) : 0; // papier : le soleil passe au travers
      TR[0] = 1 + 1.1 * tr; TR[1] = 1 + 1.0 * tr; TR[2] = 1 + .8 * tr; s.copie('bande' + g, nb[g]++, X, Y, Z, 1, q, TR);
      const dw = wP - w - u; if (Math.abs(dw) <= l / 2 + 1e-4) { const R = e.trait; ligne = Math.abs(w - wP); R.p[0] = X + tx * dw; R.p[1] = Y + ty * dw; R.p[2] = Z + tz * dw; R.q = [q[0], q[1], q[2], q[3]]; R.n = tourne(R.q, [0, 1, 0]) }
      const lg = NB - 1 - i, m = p.m[lg]; if (m !== '.') s.copie('t' + m, cpt['t' + m]++, X, Y, Z, 1, q);
      for (const [r, b] of p.L) { if (r !== lg) continue; const B = e.bars[b], v = a - (B.t - p.t); if (v > -.02) { const c = pastel(B.e.slice(4)), k = lisse(-.02, .12, v); s.copie('surligne', cpt.surligne++, X, Y, Z, k, q, c, v < .7 ? .9 * lisse(.7, 0, v) + .75 : 0); lif[b] = [X, Y, Z, q[0], q[1], q[2], q[3]] } }
    }
    fente = Math.max(fente, lisse(wP - .60, wP - .50, w) * lisse(wP + .60, wP + .50, w));
  }
  for (let g = 0; g < 7; g++) s.nombre('bande' + g, nb[g]); for (const k in cpt) s.nombre(k, cpt[k]);
  // la ligne de lumière et sa trace sur la page
  s.copie('poutre', 0, xP, 0, n.portique[1], 1, e.qp);
  // le trait de lumière balaie la page, exactement dans son plan
  for (let i = 0; i < 5; i++) s.nombre('lumen' + i, 0); if (ligne < 1) { const R = e.trait; for (let i = 0; i < 5; i++) { const [h, c, l] = LUMEN[i]; if (ligne > e.PP / 2 - h) continue; const d = .0026 + .0010 * i; s.copie('lumen' + i, 0, R.p[0] + R.n[0] * d, R.p[1] + R.n[1] * d, R.p[2] + R.n[2] * d, 1, R.q, c, l) } }
  // le guide suit la page des yeux
  const gu = Math.sin(t * .9) * 7; s.poser('guide', -.62, .002 + .010 * Math.max(0, Math.sin(t * 5.4)) * fente, -.72, 52 + gu, 0, 0);
  // les clauses relevées
  let vus = [0, 0], fait = 0; for (let b = 0; b < e.bars.length; b++) {
    const B = e.bars[b], v = T - B.t, nom = 'b' + b, k = B.e[3]; if (v < 0) { s.poser(nom, 0, -5, 0, 0, 0, 0, 0); continue }
    const L = lif[b], S0 = L || [xP, 1.5, n.portique[1], 0, 0, 0, 1], N = tourne([S0[3], S0[4], S0[5], S0[6]], [0, 1, 0]), h = .34 * (1 - Math.pow(1 - borne(v / .55), 3)), ep = lisse(0, .42, v);
    const P1 = [xP + N[0] * h, 1.5 + N[1] * h, n.portique[1] + N[2] * h], P0 = [lerp(S0[0], xP, lisse(0, .3, v)) + N[0] * h, lerp(S0[1], 1.5, lisse(0, .3, v)) + N[1] * h, lerp(S0[2], n.portique[1], lisse(0, .3, v)) + N[2] * h], q0 = Q.mul(Q.yxz(n.portique[2], 52), Q.axe([1, 0, 0], -90));
    const E = [B.e[0], B.e[1], B.e[2]], D = V.add(E, V.mul(e.nf, .30)), u = borne((v - .38) / 1.35), f = u * u * (3 - 2 * u), g = 1 - f, c1 = V.add(P1, [.12, .42, .42]), c2 = V.add(D, [-.25, .18, .62]); let P = u <= 0 ? P0 : [0, 1, 2].map(i => g * g * g * P0[i] + 3 * g * g * f * c1[i] + 3 * g * f * f * c2[i] + f * f * f * D[i]);
    const z = v - 1.73; let d = .30; if (z > 0) { d = z < .2 ? .30 * (1 - (z / .2) ** 2) : .055 * Math.exp(-8 * (z - .2)) * Math.abs(Math.sin(14 * (z - .2))); P = V.add(E, V.mul(e.nf, d)) }
    let qq = Q.nlerp(q0, e.qf, lisse(.05, .95, u)); qq = Q.mul(qq, Q.axe([1, 0, 0], -26 * Math.sin(Math.PI * u))); if (u > 0 && u < 1) qq = Q.mul(qq, Q.axe([0, 0, 1], 9 * Math.sin(2 * Math.PI * u)));
    const col = n.barres[b][0], fin = (T - FIN) - (col - 1) * .22, on = lisse(FIN - .75, FIN - .55, T - (col - 1) * .16) * lisse(FIN - .15, FIN - .45, T - (col - 1) * .16); let ech = 1; if (fin > 0) { const x = lisse(0, .5, fin); P = V.add(E, V.mul(e.nf, -.13 * x)); qq = Q.mul(e.qf, Q.axe([1, 0, 0], 90 * x)); if (x >= 1) ech = 0 }
    // épaisseur : d'un trait sur la page à un bloc
    const [a, c, dd, w] = qq, r = ep, sx = lerp(.9, 1, r) * ech, sy = lerp(.12, 1, r) * ech, sz = lerp(.06, 1, r) * ech; s.matrice(nom, [(1 - 2 * (c * c + dd * dd)) * sx, 2 * (a * c + dd * w) * sx, 2 * (a * dd - c * w) * sx, 0, 2 * (a * c - dd * w) * sy, (1 - 2 * (a * a + dd * dd)) * sy, 2 * (c * dd + a * w) * sy, 0, 2 * (a * dd + c * w) * sz, 2 * (c * dd - a * w) * sz, (1 - 2 * (a * a + c * c)) * sz, 0, P[0], P[1], P[2], 1]); s.clarte(nom, 1 + .35 * on + .25 * lisse(.5, 0, v));
    // la même frise sur le téléphone
    const y = v - 1.95; if (y > 0 && fin < .3) { const kk = 1 - Math.exp(-9 * y) * Math.cos(13 * y), [li, se] = n.grille[b], p = V.add(e.tel, tourne(e.qt, [-.165 + (se + k / 2) * .033, .735 - li * .0885, .0595])), im = k - 2; s.copie('mini' + k, vus[im]++, p[0], p[1], p[2], Math.max(0, kk) * lisse(.3, 0, fin), e.qt, B.e.slice(4), .95) }
  }
  s.nombre('mini2', vus[0]); s.nombre('mini3', vus[1]);
  n.jalons.forEach((j, i) => { const b = e.bars[[3, 5, 10][i]], v = T - b.t - 1.9, f = T - FIN + .55 - i * .2, u = (v > 0 && v < 1.4 ? lisse(0, 1.4, v) : 0) + (f > 0 && f < 1.2 ? lisse(0, 1.2, f) : 0); s.poser('j' + i, j[0], j[1] + .05 * Math.sin(Math.PI * u), j[2], n.facade[2] + 360 * u) });
  // la pièce manquante : son emplacement se dessine en pointillé
  const tm = e.pages[5].t + 2.6, fz = T - FIN - .1; e.X.forEach((x, i) => { const v = T - tm - i * .021, k = v > 0 ? 1 + .9 * Math.exp(-7 * v) * Math.sin(9 * v) - Math.exp(-14 * v) : 0, z = fz > 0 ? lisse(.35, 0, fz - i * .006) : 1; s.copie('tiret', i, x[0], x[1], x[2], Math.max(0, k) * z, x[3], [.80, .055, .035], .10 + .10 * Math.sin(t * 3.2)) })
}


// ================================================================ le récit (page de l'application) : soixante-quatorze pièces, un bâtiment
// Tout ce qui raconte est une fonction de e.age. Repère du récit : centre du plateau, y vers le haut, spectateur vers +z ; CZ le replace dans la scène.
const CZ = -2.5, N0 = 74, NL = 24, NR = 20, NC = 10, NF = 20;                    // 24 liasses, 20 rouleaux, 10 classeurs, 20 feuilles
const lin = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }) };
/** La lumière qui, après la courbe finale du moteur, donne exactement cette couleur à l'écran : le sol se confond avec la page. */
const exact = c => { const h = Math.max(...c); if (h > .76) { const p = Math.min(1.18, .0576 / Math.max(1e-3, 1 - h) + .52), g = 1 - 1 / (.15 * (p - h) + 1); c = c.map(v => Math.max(0, (v - h * g) / (1 - g)) * p / h) } const n = Math.min(...c), k = (n < .04 ? .4 * Math.sqrt(n) : n + .04) - n; return c.map(v => v + k) };
const TEINTES = ['#8dbbdd', '#8dbbdd', '#e9b44c', '#b5322a', '#e57e36', '#7fc0e6', '#1f3a63'].map(h => exact(lin(h))), BASE = TEINTES[0];
// genres de matière du nuanceur
const GENRE = { r_liasse: 0, r_rouleau: 1, r_classeur: 2, r_feuille: 3, r_module: 4, r_fiche: 5, r_marque: 6, r_fil: 7, r_rampe: 4, r_pied: 4, r_page: 8, r_anneaux: 4, r_cube: 9, r_frise: 10, r_plomb: 11, r_fond: 12, r_garde: 4, r_mur: 4, r_cabine: 4, r_lest: 4, r_crochet: 4, r_chariot: 4, r_dosbas: 4, r_doshaut: 4, r_jour1: 17, r_jour2: 17, r_jour3: 17, r_tel: 16, r_ruban: 15, r_toit: 4, r_coque: 4, r_collier: 4, r_mat: 4, r_flamme: 18, r_aiguille: 4, r_corps: 4, r_bras: 4, r_avant: 4, r_cuisse: 4, r_tibia: 4, r_arbre: 14, r_cran: 13 };
const oui = s => Object.fromEntries(s.split(' ').map(k => ['r_' + k, 1])), SANS_HAUT = oui('module fiche marque fil rampe pied cabine lest crochet chariot ruban flamme mat aiguille jour1 jour2 jour3 bras avant cran fond'), SANS_OMBRE = oui('marque rampe frise fond');
const TETE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`;
const CREUX = `uniform vec4 uCreux,uOnde;const float uCz=2.5;
// la phrase pèse : le papier se creuse autour d'une ligne (x, z, profondeur, largeur) ; quand elle s'en va, une onde le parcourt (rayon, hauteur, largeur) ; uOnde.w : le large affaissement
float creux(vec2 q){vec2 d=q-uCreux.xy;d.x-=clamp(d.x,-.16,.16);float r2=dot(d,d),r=sqrt(r2);return -uCreux.z*(1.+.125*cos(atan(d.y,d.x)*7.+.6)*r2/(.035+r2))/(1.+r2/(uCreux.w*uCreux.w))-uOnde.w/(1.+r2/2.4)+uOnde.y*exp(-pow((r-uOnde.x)/uOnde.z,2.));}
bool plie(){return abs(uCreux.z)+abs(uOnde.w)+abs(uOnde.y)>1e-5;}`;
// place : déforme puis pose une copie ; partagé par l'image et les cartes d'ombre
const PLACE = `layout(location=0) in vec3 aP;layout(location=2) in vec2 aN;layout(location=4) in vec4 aC;layout(location=5) in vec4 aL;layout(location=6) in vec4 iA;layout(location=7) in vec4 iQ;layout(location=8) in vec4 iT;layout(location=9) in vec4 iB;
uniform float uEch,uT,uMonte;uniform int uG;uniform vec4 uCad;${CREUX}
float gS=0.,gP=0.;
vec3 tq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 oct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);return normalize(v);}
float hh(vec3 p){p=fract(p*vec3(13.31,17.17,11.73));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
void place(out vec3 l,out vec3 s,out vec3 n){vec3 p=aP*uEch;n=oct(aN);l=p;
if(uG==11)p.x=min(p.x,mix(-.25,.25,iB.w)); // la ligne rouge se trace de gauche à droite
if(uG==3&&aC.g>.3){float h=aC.r-.5,c=aC.g>.8?1.:-1.,o=clamp(iB.w*1.5-(aC.b*3.19-.5)*.25,0.,1.);o=o*o*(3.-2.*o)*2.55;float d=p.x-h,a=cos(o),b=sin(o);p.x=h+d*a-c*p.y*b;p.y=c*d*b+p.y*a;n=vec3(n.x*a-c*n.y*b,c*n.x*b+n.y*a,n.z);}
if(uG<12){float m=0.;if(uG==3){float q=iB.y-1.,w=floor(q),b=mod(w,17.);if(w>.5)m=clamp(p.x,((w-b)*.003125-.425)*(q-w)/.99,(b*.053125-.425)*(q-w)/.99);p.x-=m;}else p.y*=iB.y; // une feuille reste plate là où elle repose (m) et plie de part et d'autre
 if(abs(iB.x)>1e-3){float k=iB.x,a=p.x*k,c=cos(a),d=sin(a);p=vec3(d/k-p.y*d,(1.-c)/k+p.y*c,p.z);n=vec3(n.x*c-n.y*d,n.x*d+n.y*c,n.z);}p.x+=m;}
else if(uG==13){float k=iB.w,d=fract(uCad.y-k),u=clamp(uCad.x*1.4-k*.4,0.,1.);u=u*u*(3.-2.*u)*(1.+.5*sin(u*3.1416));p.y*=u*(1.+1.5*exp(-d*d*2e4)+1.5*exp(-(1.-d)*(1.-d)*2e4));p.z*=iB.z*mix(.4,1.,u);}
else if(uG==14){float ph=fract(iB.w),v=uT*1.1+iB.z;if(aC.a>.5){vec3 o=(aC.rgb-.5)*.16,b=(floor((p-o)*100.)+.5)*.01;float q=hh(b),wi=ph<.5?ph:ph-1.,ne=smoothstep(-.012,.02,wi)*(1.-smoothstep(.10,.155,wi)),f=wi>-.013&&wi<.5?0.:clamp((ph-.785-.125*q)/.05,0.,1.),e=smoothstep(.17+.06*q,.235+.06*q,ph)*(.60+.40*smoothstep(.33,.42,ph))*(1.-smoothstep(.945,.985,ph));if(ne>0.){e=ne*.85*step(q,.72);o.y=o.y*.35+.006;}gS=q;
 b.x+=sin(v+b.y*5.)*.010*b.y;b.z+=cos(v*.83+b.y*4.)*.008*b.y;o.y+=sin(uT*4.6+q*40.)*o.x*.16*(1.-f);float h=1.-f*f;b.xz+=normalize(b.xz+.01)*f*(.05+.16*q)+vec2(sin(f*9.+q*6.3),cos(f*9.+q*6.3))*.045*sin(3.1416*f);b.y=mix(.010+.012*q,b.y,h);o.y*=mix(.10,1.,h);n=normalize(mix(vec3(0.,1.,0.),n,h));p=b+o*e;}else{p.x+=sin(v+p.y*5.)*.010*p.y;p.z+=cos(v*.83+p.y*4.)*.008*p.y;}p.y*=iB.y;gP=ph;}
else if(uG==15){float x=p.x,L=iB.w,f=iB.x,a=x*L*6.5-uT*5.2+iB.z*9.,m=sin(3.1416*clamp(x,0.,1.));p=vec3(x*L,p.y*.05*iB.y-.030*m*(1.-min(1.,f*6.)),0.);float g=f*(.35+.65*m);p.z=g*sin(a);p.y+=g*.55*cos(a*.71+1.3);p.x-=g*.10*cos(a)*m;n=normalize(vec3(-g*cos(a)*6.5,0.,1.));}
else if(uG==17){float k=abs(iB.x)<1e-3?1e-3:iB.x,a=-p.y*k,c=cos(a),d=sin(a);p=vec3(p.x,-d/k+p.z*d,(1.-c)/k+p.z*c);n=vec3(n.x,n.z*d+n.y*c,n.z*c-n.y*d);}
else if(uG==18){float x=p.x,f=iB.x,a=x*24.-uT*7.5,m=x/.24;p.y*=iB.y;p.z+=f*.030*sin(a)*m;p.y+=f*.010*sin(a*.6+1.)*m-iB.w*m*m*.10;p.x*=1.-iB.w*.45;n=normalize(vec3(-f*.030*(cos(a)*24.*m+sin(a)*4.2),0.,1.));}
else p.y*=iB.y;
s=tq(iQ,p*iA.w)+iA.xyz;n=tq(iQ,n);if(iB.w>.5&&(uG==8||uG==6||uG==4||uG==7)&&plie()){float g=creux(s.xz+vec2(0.,uCz));n=normalize(n-vec3((creux(s.xz+vec2(.02,uCz))-g)/.02,0.,(creux(s.xz+vec2(0.,uCz+.02))-g)/.02)*n.y);s.y+=g;}s.y+=uMonte;}`;
const N_REC = TETE + PLACE + `uniform mat4 uVP,uMod;out vec3 vP,vN,vS,vM;out vec4 vC;flat out vec4 vT,vB;out float vO;
void main(){vec3 l,s,n;place(l,s,n);vP=l;vM=oct(aN);vS=s;vN=n;vC=vec4(aC.rgb*aC.rgb,aC.a);if(uG==14&&aC.a>.5)vC=vec4(gS,gP,aC.r,1.);vT=iT;vB=iB;vO=aL.r;gl_Position=uVP*uMod*vec4(s,1.);}`;
const N_CARTE = TETE + PLACE + `uniform mat4 uOmb;uniform float uH;void main(){vec3 l,s,n;place(l,s,n);if(uH>0.&&iB.w<0.)s.y*=1.+iB.w;gl_Position=uOmb*vec4(s,1.);}`, F_CARTE = TETE + `void main(){}`;
const LUMIERE = `uniform vec3 uCam,uSol,uSolC,uAmb,uReb,uPage,uOmbC;uniform mat4 uOmb;uniform vec4 uHz,uCad;uniform sampler2DShadow uS,uH;uniform vec4 uVoile;uniform float uT,uExpo,uBr;uniform vec4 uScan;
const vec3 CHAUD=vec3(1.,.60,.24);
float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float bande(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
float rr(vec2 q,vec2 c,vec2 t,float r){vec2 d=abs(q-c)-t+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float ombre(vec3 p,vec3 n){vec3 c=(uOmb*vec4(p+n*.014,1.)).xyz*.5+.5;if(any(lessThan(c,vec3(.002)))||any(greaterThan(c,vec3(.998))))return 1.;c.z-=.0007;float s=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)s+=texture(uS,c+vec3(vec2(i,j)*1.35/2048.,0.));return s/9.;}
// ciel : la part de lumière diffuse qui arrive, lue dans la carte des hauteurs (vue de dessus)
const vec2 SP[12]=vec2[12](vec2(1.,0.),vec2(-.737,.675),vec2(.087,-.996),vec2(.608,.794),vec2(-.985,-.174),vec2(.844,-.536),vec2(-.259,.966),vec2(-.461,-.887),vec2(.939,.343),vec2(-.924,.382),vec2(.424,-.906),vec2(.299,.954));
float ciel(vec3 p,vec3 n){vec2 q=(p.xz-uHz.xy)*uHz.z;float s=0.;for(int i=0;i<12;i++){float k=float(i)/11.,r=mix(.035,.62,k*k*.75+k*.25),e=.008+r*(.18+1.1*fract(float(i)*.618));vec2 d=(SP[i]+n.xz*.9)*r*uHz.z;s+=texture(uH,vec3(q+d+.5,(uHz.w-p.y-e)/12.));}return s/12.;}
float encre(vec2 q,vec2 o,float larg,float pas,float nb,float g,vec2 w){float r=(q.y-o.y)/pas,i=floor(r);if(i<0.||i>=nb)return 0.;float f=(fract(r)-.5)*pas,a=h1(i*3.7+g),L=larg*(a<.26?mix(.28,.78,h1(a*91.)):mix(.92,1.,h1(a*57.))),x=q.x-o.x;if(x<-.01||x>L+.01)return 0.;float v=bande(f,-pas*.2,pas*.2,w.y)*bande(x,0.,L,w.x),c=pas*1.9,j=floor(x/c),b=(j+.5+.72*(h1(j*1.7+i*5.3+g)-.5))*c;v*=smoothstep(pas*.09,pas*.09+w.x*1.4,abs(x-b));return mix(v,.34*step(0.,x)*step(x,L),smoothstep(.22,.5,w.y/pas));}
// la couleur du sol et des feuillages selon le moment de l'année (0 : premier janvier)
vec3 saison(float p){vec3 n=vec3(.86,.91,.98),a=vec3(.80,.62,.66),v=vec3(.40,.58,.27),e=vec3(.21,.42,.17),o=vec3(.74,.40,.11);vec3 c=mix(n,a,smoothstep(.15,.24,p));c=mix(c,v,smoothstep(.29,.38,p));c=mix(c,e,smoothstep(.42,.54,p));c=mix(c,o,smoothstep(.64,.76,p));return mix(c,n,smoothstep(.90,.98,p));}
vec3 fin(vec3 c){return mix(c*uExpo,uVoile.rgb,uVoile.a);}
`;
const F_REC = TETE + LUMIERE + `in vec3 vP,vN,vS,vM;in vec4 vC;flat in vec4 vT,vB;in float vO;out vec4 o;uniform int uG;uniform vec4 uFl;
const vec3 NUIT=vec3(.0137,.0423,.1248),GRIS=vec3(.24,.30,.40);
// une page imprimée : titre, paragraphes, tableau ou plan selon la graine. q : centre de la page, x à droite, y vers le bas
vec3 page(vec2 q,vec2 t,float g,vec3 fond,vec3 bandeau,vec2 w){vec3 c=fond;float g3=floor(h1(g+.3)*3.),m=.075;vec2 a=vec2(-t.x+m,-t.y+m);float L=2.*(t.x-m);
c=mix(c,bandeau,bande(q.y,-t.y+.035,-t.y+.047,w.y)*bande(q.x,a.x,a.x+L,w.x));
c=mix(c,NUIT,encre(q,a+vec2(0.,.01),L*.62,.036,1.,g+7.,w)*.95);c=mix(c,NUIT,encre(q,a+vec2(0.,.05),L*.4,.024,1.,g+9.,w)*.8);
if(g3<1.){float y=a.y+.105;for(int k=0;k<4;k++){float n=3.+floor(h1(g+float(k)*2.1)*4.);c=mix(c,NUIT,encre(q,vec2(a.x,y),L*.5,.021,1.,g+float(k)*3.+.5,w)*.75);c=mix(c,GRIS,encre(q,vec2(a.x,y+.026),L,.0185,n,g+float(k)*17.,w)*.8);y+=.026+n*.0185+.022;if(y>t.y-.14)break;}}
else if(g3<2.){c=mix(c,GRIS,encre(q,vec2(a.x,a.y+.105),L,.0185,5.,g+4.,w)*.8);vec2 b=vec2(a.x,a.y+.225),r=q-b;float H=.30;if(r.x>-.005&&r.x<L+.005&&r.y>-.005&&r.y<H+.005){float v=0.;vec2 z=vec2(L/4.,H/9.),f=abs(fract(r/z+.5)-.5)*z;v=max(1.-smoothstep(.0006,.0006+w.x*1.5,f.x),1.-smoothstep(.0006,.0006+w.y*1.5,f.y));c=mix(c,bandeau,.85*bande(r.y,0.,z.y,w.y));c=mix(c,GRIS,v*.7);vec2 u=floor(r/z);if(u.y>0.)c=mix(c,GRIS,bande(r.y-u.y*z.y,z.y*.36,z.y*.64,w.y)*bande(r.x-u.x*z.x,z.x*.12,z.x*(.35+.5*h1(u.x*7.+u.y*3.+g)),w.x)*.75);}c=mix(c,GRIS,encre(q,vec2(a.x,a.y+.55),L,.0185,6.,g+8.,w)*.8);}
else{c=mix(c,GRIS,encre(q,vec2(a.x,a.y+.105),L,.0185,9.,g+4.,w)*.8);c=mix(c,GRIS,encre(q,vec2(a.x,a.y+.30),L*.46,.0185,13.,g+14.,w)*.8);c=mix(c,GRIS,encre(q,vec2(a.x+L*.54,a.y+.30),L*.46,.0185,13.,g+24.,w)*.8);vec2 r=q-vec2(a.x+L*.78,a.y+.61);float d=abs(length(r)-.044);c=mix(c,bandeau,(1.-smoothstep(.002,.002+w.x*1.5,d))*.8);}
return c;}
float seg(vec2 p,vec2 a,vec2 b){vec2 u=p-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.));}
// l'écran du téléphone : la liste des échéances (sans un mot), puis la photo de la réparation et sa coche
vec3 ecran(vec2 q,float mode,vec2 w){float e=max(w.x,w.y);vec3 c=vec3(.88,.91,.95);
c=mix(c,NUIT,bande(q.y,.935,.952,w.y)*bande(q.x,-.185,-.125,w.x)*.9);c=mix(c,NUIT,(1.-smoothstep(0.,e,rr(q,vec2(0.,.955),vec2(.060,.013),.013))));
c=mix(c,NUIT,bande(q.y,.835,.868,w.y)*bande(q.x,-.185,-.010,w.x)*.95);c=mix(c,GRIS,bande(q.y,.795,.809,w.y)*bande(q.x,-.185,.070,w.x)*.7);
for(int k=0;k<4;k++){float y=.690-float(k)*.158,d=rr(q,vec2(0.,y),vec2(.196,.068),.022);c*=1.-.10*exp(-max(d,0.)*60.);c=mix(c,vec3(.97),1.-smoothstep(0.,e,d));vec3 u=k==0?vec3(.55,.045,.022):k==1?vec3(.80,.26,.02):vec3(.18,.30,.50);
 c=mix(c,u,1.-smoothstep(0.,e,rr(q,vec2(.128,y+.018),vec2(.046,.019),.019)));c=mix(c,vec3(.97),bande(q.y,y+.013,y+.023,w.y)*bande(q.x,.104,.152,w.x));c=mix(c,NUIT,bande(q.y,y+.018,y+.036,w.y)*bande(q.x,-.170,-.170+.17+.05*h1(float(k)+3.),w.x)*.9);c=mix(c,GRIS,bande(q.y,y-.012,y-.001,w.y)*bande(q.x,-.170,.060,w.x)*.7);c=mix(c,GRIS,bande(q.y,y-.036,y-.025,w.y)*bande(q.x,-.170,-.02+.05*h1(float(k)+9.),w.x)*.5);}
c=mix(c,vec3(.97),1.-smoothstep(.102-w.y,.102+w.y,q.y));for(int k=0;k<3;k++){vec2 z=vec2(float(k-1)*.13,.070);vec3 u=k==0?vec3(.80,.26,.02):GRIS;c=mix(c,u,1.-smoothstep(0.,e,rr(q,z,vec2(.020),.007)));c=mix(c,u,bande(q.y,.034,.041,w.y)*bande(q.x,z.x-.024,z.x+.024,w.x)*.8);}
float n=clamp(mode,0.,1.);if(n>0.){float y=mix(1.12,.905,n),d=rr(q,vec2(0.,y),vec2(.200,.050),.026);c*=1.-.35*exp(-max(d,0.)*34.);c=mix(c,vec3(.99),1.-smoothstep(0.,e,d));c=mix(c,NUIT*1.6,1.-smoothstep(0.,e,rr(q,vec2(-.150,y),vec2(.030),.010)));c=mix(c,vec3(.80,.26,.02),1.-smoothstep(.009,.009+e,length(q-vec2(-.150,y))));c=mix(c,NUIT,bande(q.y,y+.008,y+.024,w.y)*bande(q.x,-.100,.060,w.x)*.95);c=mix(c,GRIS,bande(q.y,y-.022,y-.010,w.y)*bande(q.x,-.100,.150,w.x)*.8);}
if(mode>1.){float p=min(mode-1.,1.);vec3 f=mix(vec3(.30,.55,.75),vec3(.78,.82,.87),step(q.y,.34));f=mix(f,vec3(.86,.89,.92),bande(q.y,.42,.62,w.y));f=mix(f,vec3(.45,.52,.60),bande(abs(q.x),.105,.120,w.x)*bande(q.y,.41,.63,w.y));float d=length(q-vec2(0.,.52));f=mix(f,vec3(.04,.40,.15),1.-smoothstep(.135,.135+e,d));f=mix(f,vec3(1.),1.-smoothstep(.016,.016+e,min(seg(q,vec2(-.058,.522),vec2(-.018,.478)),seg(q,vec2(-.018,.478),vec2(.068,.572)))));c=mix(c,f,p*step(q.y,1.03));}
return c;}
void main(){vec3 D=fwidth(vP);vec3 N=normalize(vN),W=normalize(uCam-vS);if(dot(N,W)<0.)N=-N;vec3 M=normalize(vM),c=vC.rgb,lu=vec3(0.);float gl=0.,tr=0.,em=vT.a,gr=vB.z,oc=vO;vec2 w=D.xz*.75;
if(uG==0){ // liasse : la première page dessus, la tranche faite de feuilles
 float blanc=step(.98,min(vC.r,min(vC.g,vC.b)));if(blanc>.5){vec3 p=mix(vec3(.93),vT.rgb,.24)*.97;if(M.y>.6)c=page(vP.xz,vec2(.3,.425),gr,p,vT.rgb*.9,w);else if(M.y<-.6)c=mix(vec3(.93),vT.rgb,.42)*.94;else{float y=vP.y/.0036,f=D.y/.0036,k=floor(y);float a=mix(.70+.32*h1(k+gr),.88,smoothstep(.35,1.2,f));c=(vP.y<.0046||vP.y>.0454)?vT.rgb*.92:vec3(.93)*a;}}else gl=.3;}
else if(uG==1){ // plan roulé
 if(vC.r>.98){vec2 q=vec2(atan(vP.z,vP.x)*.046,vP.y);w=vec2(D.x+D.z,D.y);c=vec3(.93)*mix(vec3(1.),vT.rgb,.5);if(abs(M.y)<.5){vec2 f=abs(fract(q/vec2(.0361,.05)+.5)-.5)*vec2(.0361,.05);float v=max(1.-smoothstep(.0008,.0008+w.x,f.x),1.-smoothstep(.0008,.0008+w.y,f.y));c=mix(c,vec3(.16,.34,.62),v*.32);float d=abs(length(vec2(q.x-.03,q.y-.31))-.05);c=mix(c,NUIT,(1.-smoothstep(.0015,.0015+w.y,d))*.7);}}else gl=.25;}
else if(uG==2){ // classeur : la couverture prend la teinte de la pièce
 if(vC.r>.98){c=vT.rgb;gl=.35;}else if(vC.r>.93){w=vec2(D.x+D.z,D.y)*.75;float x=abs(M.x)>.5?vP.z*sign(M.x)*-1.+.16:vP.x+.05,L=abs(M.x)>.5?.32:.10;c=vec3(.94);c=mix(c,vT.rgb,bande(vP.y,.515,.527,w.y)*.9);c=mix(c,NUIT,encre(vec2(x,-vP.y),vec2(0.,-.505),L*.9,.05,1.,gr,w)*.9);c=mix(c,GRIS,encre(vec2(x,-vP.y),vec2(0.,-.44),L,.028,5.,gr+3.,w)*.7);}else if(vC.r>.8&&abs(M.y)>.5||vC.r>.8&&M.z<-.5){float y=vP.x/.004,f=D.x/.004;c=vec3(.93)*mix(.72+.3*h1(floor(y)+gr),.88,smoothstep(.35,1.2,f));}else if(vC.a>.5)gl=.7;}
else if(uG==3){ // feuille de façade : l'élévation est imprimée, les ouvertures se découpent sur les pointillés ; la nuit, le papier laisse passer la lumière
 c=vec3(.95);tr=.5;float v=0.;if(abs(M.y)>.5){vec2 q=vP.xz;for(int k=0;k<3;k++){vec2 r=abs(q-vec2(float(k-1)*.27,.01))-vec2(.085,.20);float d=abs(max(r.x,r.y));v=max(v,(1.-smoothstep(.0012,.0012+w.x*1.5,d))*step(.4,fract((q.x+q.y)*42.)));vec2 z=abs(vec2(abs(q.x-float(k-1)*.27)-.0425,q.y-.01))-vec2(.030,.165);v=max(v,(1.-smoothstep(.0006,.0006+w.x*1.5,abs(max(z.x,z.y))))*.55);}
 float b=abs(max(abs(q.x)-.405,abs(q.y)-.28));v=max(v,(1.-smoothstep(.001,.001+w.x*1.5,b))*.8);v=max(v,(1.-smoothstep(.0008,.0008+w.y*1.5,abs(q.y+.245)))*step(abs(q.x),.38)*.6);v=max(v,encre(q,vec2(.22,.235),.16,.016,2.,gr,w)*.7);c=mix(c,vec3(.10,.22,.44),v*.75);
 vec2 z=q-vec2((h1(gr)-.5)*.5,.10);lu=CHAUD*em*(.16+.52*exp(-dot(z,z)*11.))*(1.-.75*v);}em=0.;}
else if(uG==4){gl=vC.a>.5?.8:.35;if(vC.r>.9)c*=vT.rgb;}
else if(uG==5){ // fiche : la phrase, sa gravité à gauche, son repère ; au ras de la page, elle est encore la phrase surlignée (vB.w)
 vec3 su=mix(vec3(.93),vT.rgb,.72);c=mix(vec3(.95),su,vB.w);if(M.y>.5){vec2 q=vP.xz;c=mix(c,vT.rgb,bande(q.x,-.27,-.232,w.x)*(1.-vB.w));c=mix(c,vT.rgb,(1.-smoothstep(.016-w.x,.016+w.x,length(q-vec2(-.196,-.052))))*(1.-vB.w));c=mix(c,NUIT,encre(q,vec2(-.165,-.070),.22,.036,1.,gr,w)*mix(.95,.9,vB.w));c=mix(c,mix(GRIS,NUIT,vB.w),encre(q,vec2(-.205,-.018),.42,.030,3.,gr+3.,w)*mix(.85,.7,vB.w));}else c=mix(c,vT.rgb,step(vP.x,-.232)*(1.-vB.w));}
else if(uG==6){vec2 q=vP.xz;w=D.xz;if(q.x>mix(-.27,.27,vB.w))discard;c=mix(vec3(.93),vT.rgb,.72);c=mix(c,NUIT,encre(q,vec2(-.165,-.070),.22,.036,1.,gr,w)*.9);c=mix(c,NUIT,encre(q,vec2(-.205,-.018),.42,.030,3.,gr+3.,w)*.7);}
else if(uG==7){c=vT.rgb;}
else if(uG==8){ // cahier ouvert : page imprimée, tranche, couverture dessous
 if(M.y>.5){c=page(vP.xz,vec2(.3,.425),gr,vec3(.95),vT.rgb*.9,w);c*=1.-.16*exp(-(vP.x*sign(vT.a+.001)+.3)*26.);em=0.;}else if(M.y<-.5){vec2 q=vec2(-vP.x,vP.z);c=page(q,vec2(.3,.425),gr,mix(vec3(.93),vT.rgb,.24)*.97,vT.rgb*.9,w);em=0.;}else{float y=-vP.y*9.,f=D.y*9.,k=floor(y);c=vec3(.93)*mix(.70+.32*h1(k+gr),.88,smoothstep(.35,1.2,f));em=0.;}}
else if(uG==9){ // un mois : les jours sur le dessus
 c=vT.rgb;if(M.y>.7){vec2 q=vP.xz+.5;vec2 z=(q-vec2(.14,.26))/vec2(.72,.60);if(z.x>0.&&z.x<1.&&z.y>0.&&z.y<1.){vec2 k=z*vec2(7.,5.),f=abs(fract(k)-.5);float a=(1.-smoothstep(.30,.30+w.x*12.,max(f.x,f.y)));c=mix(c,mix(vec3(.95),c,.12),mix(a,.36,smoothstep(.02,.05,w.x))*.9);}c=mix(c,vec3(.95),bande(q.y,.11,.17,w.y)*bande(q.x,.14,.52,w.x)*.9);}gl=.15;}
else if(uG==10){ // frise des mois : elle se déroule
 if(vP.z>vB.w)discard;vec2 q=vP.xz;w=D.xz*.9;c=vec3(.95);float m=(q.y-.10)/PAS,f=abs(fract(m+.5)-.5)*PAS,v=(1.-smoothstep(.0014,.0014+w.y,f))*step(.17,abs(q.x))*step(abs(q.x),.215)*step(-.01,m)*step(m,14.01);v=max(v,(1.-smoothstep(.0016,.0016+w.x,abs(abs(q.x)-.222)))*.8);c=mix(c,NUIT,v*.7);}
else if(uG==11){c=vT.rgb;gl=.45;}
else if(uG==12){ // le fond d'un logement : murs, lampe, meuble, et quelqu'un
 vec2 q=vP.xy;w=D.xy;float a=h1(gr),b=h1(gr+5.),lx=(b-.5)*.44,L=em;em=0.;vec3 mur=a<.33?vec3(.70,.58,.42):a<.66?vec3(.46,.58,.66):vec3(.66,.66,.60);c=mur*.62;c=mix(c,vec3(.26,.20,.15),step(q.y,.018));
 float t=rr(q,vec2(-lx*.8,.36),vec2(.085,.055),.004);c=mix(c,vec3(.80),1.-smoothstep(0.,w.x,t));c=mix(c,mix(vec3(.20,.36,.52),vec3(.62,.34,.20),b),1.-smoothstep(0.,w.x,t+.012));
 float s=rr(q,vec2(-lx*.7,.075),vec2(.17,.075),.03);c=mix(c,mix(vec3(.12,.20,.34),vec3(.36,.20,.12),a),1.-smoothstep(0.,w.x,s));
 float ab=rr(q,vec2(lx,.355),vec2(.052-.25*(q.y-.355),.036),.004);c=mix(c,vec3(.12),bande(q.x,lx-.004,lx+.004,w.x)*step(q.y,.33));
 float pe=0.;if(gr>5.&&vB.w<.5){float x=.22*sin(uT*.16+gr*3.)*(.4+.6*a),h=length((q-vec2(x,.375))*vec2(1.,.86))-.030,k=min(h,rr(q,vec2(x,.245),vec2(.046,.098),.036));k=min(k,max(rr(q,vec2(x,.115),vec2(.036,.10),.012),.006-abs(q.x-x)));c=mix(c,mix(vec3(.17,.24,.36),vec3(.30,.20,.16),h1(gr*3.1)),(1.-smoothstep(0.,w.x*1.4,k))*.94);c=mix(c,vec3(.42,.27,.19),1.-smoothstep(0.,w.x*1.4,h));pe=1.-smoothstep(0.,w.x*1.4,min(h,k));}
 vec2 z=q-vec2(lx,.34);lu=c*CHAUD*L*(.75+2.6*exp(-dot(z,z)*16.))*(1.-.80*pe);float k=1.-smoothstep(0.,w.x,ab);c=mix(c,vec3(.90,.84,.70),k);lu=mix(lu,vec3(1.,.74,.40)*L*1.9,k);}
else if(uG==13){float d=fract(uCad.y-vB.w),k=exp(-d*30.)+exp(-(1.-d)*900.);c=mix(vec3(.80,.87,.94),vec3(.72,.42,.10),min(1.,k*1.4));lu=vec3(1.,.62,.20)*k*.85;em=0.;}
else if(uG==14){em=0.;float p=vB.w-floor(vB.w),ng=max(1.-smoothstep(.13,.20,p),smoothstep(.90,.97,p));if(vC.a>.5){float q=vC.r,d=p+(q-.5)*.07,ne=max(1.-smoothstep(.155,.165,p),step(.987,p));c=saison(clamp(d,.21,.885));vec3 r=mix(vec3(.80,.52,.10),vec3(.62,.14,.05),q);c=mix(c,r,smoothstep(.66,.79,d)*.72);c=mix(c,mix(vec3(.93,.74,.79),vec3(.95),q),(1.-smoothstep(.31,.39,d)));c*=.80+.36*q;c=mix(c,vec3(.93,.96,1.),ne);tr=.55;}else c=mix(c*1.5,vec3(.92,.95,1.),ng*smoothstep(-.45,.25,N.y));oc=mix(vO,1.,.35);}
else if(uG==15){ // rubalise : les sept mots rouges de la phrase, écartés
 float f=fract(vP.x*7.),a=1.-vB.z,e=fwidth(vP.x)*7.*.75;c=mix(vec3(.94),vT.rgb,1.-smoothstep(a-e,a+e,f));if(vB.z<.02)c=vT.rgb;tr=.6;em=0.;}
else if(uG==16){if(vC.r>.98&&M.z>.5){c=ecran(vP.xy,vB.w,D.xy*.8);lu=c*em;c*=.25;gl=.5;}else gl=vC.a>.5?.9:.4;em=0.;}
else if(uG==17){ // une feuille de l'éphéméride : bandeau, filets, lignes grises, le chiffre en relief
 w=D.xy*.8;vec2 q=vec2(vP.x,-vP.y);if(vP.z>-.002&&vP.z<.001){c=vec3(.95);c=mix(c,NUIT*1.5,bande(q.y,.105,.205,w.y)*bande(q.x,-.40,.40,w.x));c=mix(c,vec3(.95),bande(q.y,.143,.167,w.y)*bande(abs(q.x),0.,.16,w.x));c=mix(c,GRIS,encre(vec2(q.x,q.y),vec2(-.17,.945),.34,.030,2.,gr,w)*.7);c=mix(c,NUIT,(1.-smoothstep(.0012,.0012+w.x,abs(max(abs(q.x)-.425,abs(q.y-.565)-.46))))*.5);}tr=.35;}
else if(uG==18){c=vT.rgb;tr=.7;em=0.;}
// papier : fibres
float fb=br(vP.xz*90.+gr*7.+vP.y*60.)*.6+br(vP.xz*31.+vP.y*23.)*.4;if(gl<.1&&uG!=12)c*=.965+.07*fb;c*=mix(oc,1.,.25);
float nl=dot(N,uSol),so=nl>0.?ombre(vS,N):0.,ci=ciel(vS,N);vec3 A=mix(uReb,uAmb,N.y*.5+.5)*mix(.38,1.,ci);
vec3 E=A+uSolC*max(nl,0.)*so;if(tr>0.&&nl<0.)E+=uSolC*vec3(1.,.93,.82)*tr*-nl*ombre(vS+uSol*.03,vec3(0));
// la nuit : les fenêtres éclairent balcons, poteaux et sous-faces ; l'éclair de l'appareil photo
if(uCad.w>0.&&uG!=12&&uG!=3){vec3 q=vS-vec3(0.,0.,-uCz);float h=exp(-max(abs(q.x)-.86,0.)*7.)*exp(-abs(abs(q.z)-.47)*5.5)*step(q.y,3.32)*(.55+.45*sign(.47-abs(q.z)));E+=CHAUD*uCad.w*.55*h*max(0.,.55-sign(q.z)*N.z*.45);}
if(uScan.w>0.&&vS.y<1.)E+=vec3(1.,.97,.90)*uScan.w*exp(-pow((vS.z+2.5-uScan.x)/uScan.y,2.))*max(0.,N.y)*bande(vS.x,-1.9,1.9,.05);
if(uFl.w>0.){vec3 q=uFl.xyz-vS;float d=dot(q,q);E+=vec3(1.,.98,.94)*uFl.w*max(0.,dot(N,normalize(q)))/(1.+d*30.);}
vec3 R=reflect(-W,N);float f=pow(1.-max(dot(N,W),0.),5.);vec3 k=c*E+(uAmb*.5*f*ci+uSolC*pow(max(dot(R,uSol),0.),40.)*so*.5)*gl*.5;k+=c*em+lu;o=vec4(fin(k),1.);}`.replace(/uCz/g, '2.5').replace(/\bPAS\b/g, '.165');
// le sol : une feuille immense de la couleur de la page, tirée comme un plan
const N_SOL = TETE + `layout(location=0) in vec2 aQ;uniform mat4 uVP,uMod;${CREUX}out vec3 vS;out vec2 vQ;out vec3 vN;
void main(){bool k=plie();vec2 q=aQ+(k?uCreux.xy:vec2(0.));vec3 s=vec3(q.x,0.,q.y+(${CZ.toFixed(1)}));vN=vec3(0,1,0);if(k){float g=creux(q);s.y=g-.05*max(uCreux.z,0.)*(1.-smoothstep(.5,1.6,length(q-uCreux.xy)));vN=normalize(vec3(-(creux(q+vec2(.02,0.))-g)/.02,1.,-(creux(q+vec2(0.,.02))-g)/.02));}vQ=q;vS=s;gl_Position=uVP*uMod*vec4(s,1.);}`;
const F_SOL = TETE + LUMIERE + `in vec3 vS,vN;in vec2 vQ;out vec4 o;uniform vec4 uPlan;
float trait(float d,float e,float w){return 1.-smoothstep(e,e+w,abs(d));}
float cadre(vec2 q,vec2 c,vec2 t){vec2 d=abs(q-c)-t;return max(d.x,d.y);}
float quad(vec2 q,float p,float e,vec2 w){vec2 f=abs(fract(q/p+.5)-.5)*p;return max((1.-smoothstep(e,e+w.x,f.x))*min(1.,p*.16/w.x),(1.-smoothstep(e,e+w.y,f.y))*min(1.,p*.16/w.y));}
void main(){vec2 q=vQ,w=max(fwidth(q),1e-5)*1.2;float r=length(q),lw=max(w.x,w.y);if(uPlan.y>0.&&r>uPlan.y)discard;float loin=exp(-pow(max(r-1.2,0.)/4.6,2.));
float v=quad(q,.25,.0012,w)*.20;v=max(v,quad(q,1.,.0028,w)*.42);
// l'emprise du bâtiment, ses axes et leurs repères
float d=cadre(q,vec2(.08,0.),vec2(.93,.60)),em=max(trait(d,.007,lw)*.95,trait(d+.05,.002,lw)*.6*step(d,0.));v=max(v,em);
v*=loin;if(uPlan.y>0.)v=max(v,trait(r-uPlan.y+.012,.008,lw)); // à l'entrée, le papier s'étend depuis le centre
vec3 N=normalize(vN);float so=ombre(vS,N),ci=ciel(vS,N);vec3 c=uPage*(1.+uBr*exp(-dot(q,q)*.09));so*=clamp(dot(N,uSol)/uSol.y,0.,1.35);
// le cadran de l'année : un disque de papier clair, la couronne des saisons, deux cercles
float R=3.0*uCad.z,di=uCad.z>0.?1.-smoothstep(R-lw,R+lw,r):0.;if(di>0.){vec3 p=mix(uPage,vec3(.62,.74,.88),.30);float a=fract(atan(q.y,q.x)/6.28318+1.),n=br(q*5.)*.6+br(q*17.)*.4,ph=fract(uCad.y-a+.80+(n-.5)*.05),k=smoothstep(1.52,1.86,r+(n-.5)*.22)*(1.-smoothstep(2.44,2.62,r+(n-.5)*.10))*smoothstep(.55,.95,uCad.z);vec3 s=saison(ph);s*=(.86+.28*br(q*26.))*mix(1.,.46,uCad.w);p=mix(p,s,k*.86);float l=max(trait(r-2.68,.0025,lw),trait(r-2.90,.004,lw))*.75;p=mix(p,p*.3+vec3(.70),l);v=mix(v,max(v*.35*(1.-k),em*loin),di);c=mix(c*(1.-.22*exp(-max(r-R,0.)*22.)*step(R,r)),p,di);}
float ai=0.;if(uCad.z>.5&&uCad.w>0.){vec2 u=vec2(cos(uCad.y*6.28318),sin(uCad.y*6.28318));float x=dot(q,u),y=abs(q.x*u.y-q.y*u.x),h=x<2.24?mix(.052,.026,x/2.24):.092*(1.-(x-2.24)/.44);ai=uCad.w*step(0.,x)*(1.-smoothstep(h-lw*.6,h+lw*.6+.006,y));}
c=mix(c,c*.25+mix(vec3(.92),vec3(.58,.66,.78),uCad.w),v*uPlan.x);
c*=(uOmbC+(1.-uOmbC)*so)*mix(uOmbC*.55+.1,vec3(1.),smoothstep(0.,1.,ci))*(1.-.70*ai);
if(uScan.w>0.)c*=1.+.55*uScan.w*exp(-pow((q.y-uScan.x)/uScan.y,2.))*bande(q.x,-1.9,1.9,.05);
float b=max(cadre(q,vec2(0.),vec2(.86,.60)),0.);c+=CHAUD*uCad.w*(.030+c*.9)*exp(-b*3.2)*(.45+.55*smoothstep(-.2,.9,ci));
o=vec4(fin(c),1.);}`;

const fl = n => new Float32Array(n);
function installe(s, e) {
  const g = s.m.g; s.m.pour = s; try {
    e.M = {}; for (const k in GENRE) { const o = s.inst[k]; delete s.inst[k]; if (!o) continue; const b = g.createBuffer(), D = fl(o.max * 16); for (let i = 0; i < o.max; i++) { D[i * 16 + 3] = 1; D[i * 16 + 7] = 1; D[i * 16 + 8] = D[i * 16 + 9] = D[i * 16 + 10] = 1; D[i * 16 + 13] = 1 } g.bindVertexArray(o.a); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, D.byteLength, g.DYNAMIC_DRAW); for (let j = 0; j < 4; j++) { g.enableVertexAttribArray(6 + j); g.vertexAttribPointer(6 + j, 4, g.FLOAT, false, 64, j * 16); g.vertexAttribDivisor(6 + j, 1) } g.bindVertexArray(null); g.deleteBuffer(o.ib); e.M[k] = { a: o.a, b, D, n: 0, max: o.max, tri: o.tri, type: o.type, ech: o.ech, g: GENRE[k], ombre: !SANS_OMBRE[k], haut: !SANS_HAUT[k], fixe: false, sale: true } } e.L = Object.values(e.M);
    const carte = n => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.DEPTH_COMPONENT24, n, n); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL]]) g.texParameteri(g.TEXTURE_2D, k, v); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindTexture(g.TEXTURE_2D, null); return { t, f, n } }; e.oS = carte(2048); e.oH = carte(512);
    // le sol : carreaux serrés au centre, larges au loin
    const K = 72, c = i => { const u = i / K * 2 - 1; return Math.sign(u) * (2.6 * Math.abs(u) + 60 * Math.abs(u) ** 7) }, P = fl((K + 1) * (K + 1) * 2), I = new Uint16Array(K * K * 6); let k = 0; for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) { P[k++] = c(i); P[k++] = c(j) } k = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i; I[k++] = a; I[k++] = a + K + 1; I[k++] = a + 1; I[k++] = a + 1; I[k++] = a + K + 1; I[k++] = a + K + 2 }
    const a = g.createVertexArray(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, P, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.STATIC_DRAW); g.bindVertexArray(null); e.sol = { a, n: I.length };
  } finally { s.m.pour = null }
  // la chute enregistrée : par pièce et par instant, position et orientation
  const c = s.j.notes.chute, b = atob(c.d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); const D = new Int16Array(u.buffer), n = c.n, H = e.H = { n, P: fl(N0 * n * 7) }; for (let j = 0, k = 0; j < 7; j++) for (let i = 0; i < N0; i++) { let v = 0; for (let f = 0; f < n; f++, k++) { v = v + D[k] << 16 >> 16; H.P[(i * n + f) * 7 + j] = v / 32000 * (j < 3 ? 10 : 1) } } s.j.notes.chute = null;
  e.m = e.so = e.lev = e.pj = e.pv = e.aube = 0; e.attendue = [0, 0, 0]; e.neuf = true; e.ch = 0; e.tas = fl(N0 * 7); for (let i = 0; i < N0; i++) for (let j = 0; j < 7; j++) e.tas[i * 7 + j] = H.P[(i * n + n - 1) * 7 + j];
  poses(e); e.f0 = s.j.fond.map(v => [...v]); e.page = [0, 0, 0]; e.jour = V.norm([.62, .80, .42]); e.sun = [...e.jour]; e.sunC = [0, 0, 0]; e.amb = [0, 0, 0]; e.creux = [0, 0, 0, 1]; e.onde = [0, 0, 1, 0]; e.cad = [0, 0, 0, 0]; e.fl = [0, 0, 0, 0]; e.scan = [0, 1, 0, 0]; e.vue = 0; e.K = { j: fl(11), wp: 0, lac: 0 }; for (const k of ['b', 't', 'cg', 'tg', 'cd', 'td', 'bg', 'ag', 'mg', 'bd', 'ad', 'md']) e.K[k] = fl(7); e.vS = M4.un(); e.vH = M4.un(); e.X = M4.un(); e.hz = [0, CZ, 1 / 7.2, 7];
  const o0 = s._ombres.bind(s), d0 = s._dessine.bind(s), l0 = s._lueurs.bind(s);
  // au-delà de .8, le décor de la galerie est tout entier sous le sol du récit (mesuré : src/cache.mjs) : inutile de le dessiner
  s._ombres = t => { if (e.m < .8) o0(t); if (e.m > 0) cartes(s, e, t) };
  s._dessine = (vp, mod_, cam, t, o) => { if (e.m < .8) d0(vp, e.m > 0 ? M4.mul(mod_, M4.trs(0, -5.5 * e.m * e.m, 0)) : mod_, cam, t, o); if (e.m > 0) image(s, e, vp, mod_, cam, t, o) };
  s._lueurs = (vp, mod_, vue, o) => { if (e.m < .8) l0(vp, mod_, vue, o) }
}
const GRAV = { rouge: lin('#c8321f'), orange: lin('#ea7a1c'), jaune: lin('#f0b400'), neutre: lin('#5f7fa8') };
const CAH = 13, ACT = 2;   // le cahier des clauses (celui du constat critique) et l'acte d'engagement
const TI = { bleu: lin('#2f5185'), nuit: lin('#1f3a63'), clair: lin('#a9c3e0'), sable: lin('#c9b08a'), gris: lin('#8fa3bb'), laiton: lin('#b98a3a'), blanc: [1, 1, 1] };
const pose = (P, i, x, y, z, ry = 0, rx = 0, rz = 0) => { const q = Q.yxz(ry, rx, rz); i *= 7; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = q[0]; P[i + 4] = q[1]; P[i + 5] = q[2]; P[i + 6] = q[3] };
/** Les trois vols de chaque pièce, réglés d'avance (src/vols.mjs) pour qu'elles ne se traversent pas : onze chiffres en base 36 par pièce. Du tas au rang : hauteur, écart, avance ; du rang à la pile : de même ; de la pile au bâtiment : angle, rayon, hauteur, roulis, retard. */
const VOLS = 'tc0ih2dilc0vi7fc01tyz0yh1iiibzk10iklgh0f5xlekirbi3fqprzg2sjigwadj5y41l60k0mu5ii2tx4r8cq1tsv939obya0ijwzp4x0zw11xrke0elomgyqzuifikii68z9cq03m6ew7hrnb0pmdt0inigh1dys6br6mgu3imhlmvn85h0xv8fzmlxch000vmtizgk12hzhphihiwh0vp1wvjipiig0mpdqzi1qj60708nznrwi0jzybyilpwd2bugdioiziiip097rghtiiiotrbddysiiifhzg4eh0phghawsdlizewpgetqnmavl6xeifigr1niiiqvttdzacijeiohidgbhiii3mwr0xhe0zaeah9aiiaiii1gs3jis954bg7s4v1e0iiilqpp0wi0iiizpkh7ji3iiicv5twgjqaa5rli9yuh8kxi9vzr0zl0iii5k5ht29zjiufzpz0vh0iblkkgg5w9r7qdz718lz8y3732tb0gohr1mxpkibc0g6z8z3ejkcj0t0ib5f1lbu7zur0a0dsh57y4zzc7yk7d0800vezp06iajzp7bhgvvhy505zieieit3ynv2azumfjnlxi2beh63ri0ri0crdudehbwi00d3xw8gqkh0dzz00si4ne06zodczw7ug0ohkhizw6oi50zg0zo50kh13z6fwhw0qh0pv5yewhqlh1izec3whyaf0ezz02pp0li0uz8gqiinpd0q0cr0rqhqi0ruifblhivi06z10yxagth0qfzm1mh0zi00zi80lhhth16ztxgktfji0tzzt0';
/** Le pli de chacune des vingt feuilles dans le tas, réglé d'avance (src/plis.mjs) : courbure, début et fin de la partie qui porte, appui (1 : les bords portent et le milieu fléchit). Ce qui dépasse retombe, sans entrer dans les voisines. */
const PLIS = 'o050gbe0a7g0209028g0g2e0e490j88pj88zh88eg5d0k2e0h88padg0g4d0p88zh3e0j88p7070g3d0';
const ETAGE = n => 3.42 + n * .07;                                               // l'arrivée de la dalle n
/** Les places de chaque pièce à chaque moment du récit. Ordre : liasses, rouleaux, classeurs, feuilles. Le tas simulé a son origine au centre des objets, nos modèles ont la leur à la base. */
function poses(e) {
  const q = (i, j) => parseInt(VOLS[i * 11 + j], 36) / 35, r = hasard(11), T = e.tas, R = e.rang = fl(N0 * 7), B = e.bat = fl(N0 * 7), S2 = e.pile = fl(N0 * 7); e.tei = []; e.gra = fl(N0); e.ord = fl(N0); e.arr = fl(N0); e.air = fl(N0 * 5); e.v1 = fl(N0 * 3); e.v2 = fl(N0 * 3); e.w = fl(N0); e.pli = fl(N0); e.app = fl(N0); e.slot = new Int8Array(N0); e.zone = fl(N0); for (let i = 0; i < NF; i++) { const j = NL + NR + NC + i, c = n => parseInt(PLIS[i * 4 + n], 36); e.pli[j] = (c(0) - 18) / 8; e.zone[j] = c(1) * 17 + c(2); e.app[j] = c(3) / 35 }
  // ordre de départ : le sommet du tas d'abord ; dans chaque famille, le premier parti se pose dessous, et la pile suivante se fait en sens inverse
  const G = [[0, NL], [NL, NR], [NL + NR, NC], [NL + NR + NC, NF]], ordre = [...Array(N0).keys()].sort((a, b) => T[b * 7 + 1] - T[a * 7 + 1]), fam = new Uint8Array(N0); ordre.forEach((i, k) => e.ord[i] = k / (N0 - 1)); G.forEach(([d, n]) => ordre.filter(i => i >= d && i < d + n).forEach((i, k) => fam[i] = k));
  for (let i = 0; i < N0; i++) { e.v1[i * 3] = .2 + 1.6 * q(i, 0); e.v1[i * 3 + 1] = 1.6 * (q(i, 1) - .5); e.v1[i * 3 + 2] = .08 * (q(i, 2) - .5); e.v2[i * 3] = .05 + 1.55 * q(i, 3); e.v2[i * 3 + 1] = 1.6 * (q(i, 4) - .5); e.v2[i * 3 + 2] = .06 * (q(i, 5) - .5) }
  for (let i = 0; i < N0; i++) e.gra[i] = 1 + Math.floor(r() * 900) / 10;
  for (let i = 0; i < NL; i++) { e.tei.push([TI.clair, TI.gris, TI.sable][i >> 3]); const c = i % 4, l = i >> 2; pose(R, i, (c - 1.5) * .80 + (r() - .5) * .03, 0, (l - 3) * 1.0 + .30 + (r() - .5) * .03, (r() - .5) * 4) }
  for (let i = 0; i < NR; i++) { const k = NL + i; e.tei.push(i % 3 ? TI.blanc : TI.clair); let l = 0, n = fam[k]; while (n >= 6 - l) { n -= 6 - l; l++ } pose(R, k, -2.35 + (n - (5 - l) / 2) * .094, .046 + l * .081, -2.0 + .30, 0, -90, 0) }
  for (let i = 0; i < NC; i++) { const k = NL + NR + i; e.tei.push([TI.nuit, TI.bleu, TI.nuit, TI.laiton, TI.gris][i % 5]); pose(R, k, (i - 4.5) * .172, 0, -3.75, 0) }
  for (let i = 0; i < NF; i++) { const k = NL + NR + NC + i; e.tei.push(TI.blanc); pose(R, k, 2.30 + (r() - .5) * .04, .002 + (fam[k] >> 1) * .010, -2.2 + (fam[k] & 1) * .95 + (r() - .5) * .03, 90 + (r() - .5) * 6) }
  // quinze phrases : [liasse, gravité], de l'avant vers l'arrière ; la même mise en page que la page dessous
  const G3 = GRAV, L = [[17, G3.neutre], [18, G3.jaune], [19, G3.neutre], [12, G3.jaune], [13, G3.rouge], [14, G3.neutre], [15, G3.orange], [8, G3.neutre], [9, G3.jaune], [10, G3.neutre], [11, G3.jaune], [4, G3.neutre], [5, G3.orange], [6, G3.jaune], [7, G3.neutre]]; e.fi = L.map(([p, c], k) => ({ p, c, ox: (r() - .5) * .04, oz: (r() - .5) * .34, zp: R[p * 7 + 2], ry: 2 * Math.atan2(R[p * 7 + 4], R[p * 7 + 6]) / RAD, h: .40 + (5 - (p >> 2)) * .30 + (r() - .5) * .16, dx: (r() - .5) * .16, rz: (r() - .5) * 7, ph: r() * 6.3, g: 3 + k * 1.7 }));
  // étape 2 : deux cahiers au milieu, le reste en piles autour ; hh : la hauteur de chacun, le sommet partira le premier
  const PL = [[-1.44, -1.35], [1.46, -1.45], [1.50, -.05], [-1.42, .10]], hp = [0, 0, 0, 0], hh = fl(N0); { let n = 0; for (let i = 0; i < NL; i++) { if (i === CAH || i === ACT) { pose(S2, i, i === CAH ? .30 : -.30, 0, i === CAH ? 1.70 : -1.70, i === CAH ? 0 : 180); hh[i] = i === CAH ? -1 : 99; continue } e.w[i] = n / 21 * .60; const k = n++ % 4; hh[i] = hp[k] + k * .01; const y = hp[k]++ * .0525; pose(S2, i, PL[k][0] + (r() - .5) * .05, y, PL[k][1] + (r() - .5) * .05, (k & 1 ? -8 : 9) + (r() - .5) * 9) } }
  for (let i = 0; i < NR; i++) { const k = NL + i, o = NR - 1 - fam[k], a = o & 1; e.w[k] = o / (NR - 1); let l = 0, n = o >> 1; while (n >= 4 - l) { n -= 4 - l; l++ } hh[k] = l + r() * .5; pose(S2, k, (a ? 1.46 : -1.50) + (n - (3 - l) / 2) * .094, .046 + l * .081, 1.55 + (a ? 0 : -.12), 0, -90, 0) }
  for (let i = 0; i < NC; i++) { const a = i / 5 | 0; hh[NL + NR + i] = r(); e.w[NL + NR + i] = (i % 5) / 4 * .8; pose(S2, NL + NR + i, (a ? 1.42 : -1.42) + (i % 5 - 2) * .172, 0, -2.75, 0) }
  for (let i = 0; i < NF; i++) { const o = NF - 1 - fam[NL + NR + NC + i], a = o & 1, k = a ? 2 : 3; e.w[NL + NR + NC + i] = .40 + .60 * o / (NF - 1); hh[NL + NR + NC + i] = (o >> 1) + a * .1; pose(S2, NL + NR + NC + i, PL[k][0] + (r() - .5) * .10, hp[k] * .0525 + .004 + (o >> 1) * .0098, PL[k][1] + (r() - .5) * .08, 90 + (r() - .5) * 26) }
  // le bâtiment : dalles, poteaux, pignon, façades. Pour chaque pièce : sa place, l'instant où elle s'y pose, et d'où elle y vient (angle, rayon, hauteur, graine)
  G.forEach(([d, n], g) => [...Array(n).keys()].sort((a, b) => hh[d + b] - hh[d + a]).forEach((i, k) => {
    const j = d + i, l = g === 2 ? k >> 1 : k >> 2, c = g === 2 ? k & 1 : k & 3, y = l * .65; e.slot[j] = k; let an;
    if (g === 0) { pose(B, j, c & 1 ? .425 : -.425, y, c & 2 ? .30 : -.30, c & 2 ? -90 : 90); e.arr[j] = ETAGE(l) + c * .008; an = 6.28 * q(j, 6) }
    else if (g === 1) { pose(B, j, [-.79, 0, .79, -.79][c], y + .05, c < 3 ? .545 : -.545, (k * 77) % 360); e.arr[j] = ETAGE(l) + .050 + c * .005; an = (c < 3 ? 90 : 235) * RAD + 1.6 * (q(j, 6) - .5) }
    else if (g === 2) { pose(B, j, .933, y, c ? .291 : -.291, c ? 0 : 180); e.arr[j] = ETAGE(l) + .045 + c * .008; an = 1.6 * (q(j, 6) - .5) }
    else { pose(B, j, c & 1 ? .425 : -.425, y + .35, c & 2 ? -.45 : .45, c & 2 ? 180 : 0, 90); e.arr[j] = ETAGE(l) + .022 + c * .008; an = (c & 2 ? -90 : 90) * RAD + 1.6 * (q(j, 6) - .5); if (k === ARRET) e.stop = j }
    e.air.set([an, 1.4 + 1.5 * q(j, 7), y + .2 + 1.5 * q(j, 8), q(j, 9), .05 * q(j, 10)], j * 5)
  }));
  // l'année : 365 crans fixes, un par jour, plus longs au premier du mois ; douze arbres
  const K = e.M.r_cran, mois = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]; for (let k = 0; k < 365; k++) { const a = k / 365 * 2 * Math.PI, q = quat(90 - a / RAD, 0, 0); met(K, k, 2.79 * Math.cos(a), .001, 2.79 * Math.sin(a), q[0], q[1], q[2], q[3], 1, UN, 0, 0, 1, mois.includes(k) ? 1.7 : 1, k / 365) } K.fixe = true;
  e.arb = [...Array(12).keys()].map(i => { const a = (i + .5) * 30 * RAD + (r() - .5) * .16, d = 2.16 + (r() - .5) * .16; return { a, x: d * Math.cos(a), z: d * Math.sin(a), s: .86 + .26 * r(), ry: r() * 360, g: r() * 6 } })
}
const ARRET = 9;                                                                 // la façade du deuxième étage, à droite, sur la rue : la zone arrêtée
const BASEY = [-.025, -.30, -.325, -.004];                                       // origine de nos modèles par rapport au centre de l'objet simulé
/** Écrit une copie : place, orientation, échelle, teinte, éclat, courbure, hauteur, graine, réglage libre. */
function met(M, i, x, y, z, a, b, c, d, ech, t, em, cb, sy, gr, li) { const D = M.D, k = i * 16; D[k] = x; D[k + 1] = y; D[k + 2] = z + CZ; D[k + 3] = ech; D[k + 4] = a; D[k + 5] = b; D[k + 6] = c; D[k + 7] = d; D[k + 8] = t[0]; D[k + 9] = t[1]; D[k + 10] = t[2]; D[k + 11] = em; D[k + 12] = cb; D[k + 13] = sy; D[k + 14] = gr; D[k + 15] = li; if (i >= M.n) { for (let j = M.n; j < i; j++) D[j * 16 + 3] = 0; M.n = i + 1 } }
const met7 = (M, i, P, ech = 1, t = UN, em = 0, cb = 0, sy = 1, gr = 0, li = 0) => met(M, i, P[0], P[1], P[2], P[3], P[4], P[5], P[6], ech, t, em, cb, sy, gr, li);
const cache = (M, i) => { for (let j = Math.min(M.n, i); j <= i; j++) if (j >= M.n || j === i) M.D[j * 16 + 3] = 0; if (i >= M.n) M.n = i + 1 };
const doux = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (u * 6 - 15) + 10);
const part = (a, b, A) => A <= a ? 0 : A >= b ? 1 : (A - a) / (b - a);
/** Se dresse avec un léger dépassement. */
const dresse = u => { u = borne(u); return u >= 1 ? 1 : doux(u) + .16 * Math.sin(Math.PI * u) * u * (1 - u) * 3 };
const UN = [1, 1, 1], QA = [0, 0, 0, 1], quat = (ry, rx, rz) => { const a = ry * RAD / 2, b = rx * RAD / 2, c = rz * RAD / 2, cy = Math.cos(a), sy = Math.sin(a), cx = Math.cos(b), sx = Math.sin(b), cz = Math.cos(c), sz = Math.sin(c), x = cy * sx, y = sy * cx, z = -sy * sx, w = cy * cx; QA[0] = x * cz + y * sz; QA[1] = y * cz - x * sz; QA[2] = w * sz + z * cz; QA[3] = w * cz - z * sz; return QA };
/** Place directe. */
const la = (o, x, y, z, ry, rx, rz) => { const q = quat(ry, rx, rz); o[0] = x; o[1] = y; o[2] = z; o[3] = q[0]; o[4] = q[1]; o[5] = q[2]; o[6] = q[3]; return o };
/** o = place de l'enfant : décalage et rotation donnés dans le repère du parent P (k : échelle du parent). */
const fils = (o, P, x, y, z, ry, rx, rz, k = 1) => { x *= k; y *= k; z *= k; const a = P[3], b = P[4], c = P[5], d = P[6], u = 2 * (b * z - c * y), v = 2 * (c * x - a * z), w = 2 * (a * y - b * x), q = quat(ry, rx, rz), e = q[0], f = q[1], g = q[2], h = q[3], X = P[0], Y = P[1], Z = P[2]; o[0] = X + x + d * u + b * w - c * v; o[1] = Y + y + d * v + c * u - a * w; o[2] = Z + z + d * w + a * v - b * u; o[3] = d * e + a * h + b * g - c * f; o[4] = d * f - a * g + b * h + c * e; o[5] = d * g + a * f - b * e + c * h; o[6] = d * h - a * e - b * f - c * g; return o };
/** o = mélange de deux places (tableaux, rangs de départ a et b), position et orientation. */
const mele = (o, A, a, B, b, k) => { let s = 0; for (let j = 3; j < 7; j++) s += A[a + j] * B[b + j]; s = s < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 3; j++) o[j] = A[a + j] + (B[b + j] - A[a + j]) * k; for (let j = 3; j < 7; j++) { o[j] = A[a + j] + (B[b + j] * s - A[a + j]) * k; l += o[j] * o[j] } l = 1 / Math.sqrt(l || 1); for (let j = 3; j < 7; j++) o[j] *= l; return o };
/** Vol entre deux places : départ et arrivée amortis, flèche h, écart c sur le côté. */
const vol = (o, A, a, B, b, u, h, c = 0) => { const f = h * Math.sin(Math.PI * Math.pow(borne(u), .85)), x = B[b] - A[a], z = B[b + 2] - A[a + 2], k = c ? c * Math.sin(Math.PI * doux(u)) / (Math.hypot(x, z) || 1) : 0; mele(o, A, a, B, b, doux(u)); o[0] -= z * k; o[2] += x * k; o[1] += f * f / (h || 1) * .4 + f * .6; return o };
/** Hauteur du sol creusé, et ce qu'une pièce rigide y fait : elle descend, penche, et glisse d'autant plus qu'elle est haut dans la pile. */
const creux = (e, x, z) => { const c = e.creux, o = e.onde; x -= c[0]; z -= c[1]; x -= borne(x, -.16, .16); const r2 = x * x + z * z, r = Math.sqrt(r2), k = (r - o[0]) / o[2]; return -c[2] / (1 + r2 / (c[3] * c[3])) - o[3] / (1 + r2 / 2.4) + o[1] * Math.exp(-k * k) };
const penche = (e, T, k) => { const x = T[0], z = T[2], g = creux(e, x, z), a = (creux(e, x + .03, z) - g) / .03, b = (creux(e, x, z + .03) - g) / .03, y = T[1]; T[0] -= a * y * k; T[2] -= b * y * k; T[1] = y + g; const p = -b * k * .5, q = a * k * .5, l = 1 / Math.hypot(p, q, 1), X = T[3], Y = T[4], Z = T[5], W = T[6]; T[3] = (p * W + X - q * Y) * l; T[4] = (Y + q * X - p * Z) * l; T[5] = (Z + p * Y + q * W) * l; T[6] = (W - p * X - q * Z) * l };

const X0 = fl(7), X1 = fl(7), X2 = fl(7), X3 = fl(7), X4 = fl(7), X5 = fl(7), X6 = fl(7), PM = ['r_liasse', 'r_rouleau', 'r_classeur', 'r_feuille'], DEB = [0, NL, NL + NR, NL + NR + NC];
export function anime(s, t, dt, e) {
  const page = e.age !== undefined; if (page) e.a = e.age; if (e.neuf) { e.neuf = false; e.m = page ? 1 : 0; e.ch = page ? 1 : 0 }
  e.m = borne(e.m + (page ? dt / .95 : -dt / .7)); e.so = borne(e.so + (page ? -dt / .35 : dt / .7)); e.lev = 7.5 * e.so * e.so; if (e.m < 1) galerie(s, t, dt, e);
  if (!e.m) { e.ch = e.so = e.pj = e.pv = 0; for (let k = 0; k < 2; k++) for (let j = 0; j < 3; j++) s.j.fond[k][j] = e.f0[k][j]; return }
  const A = borne(e.a, 0, 7), dj = dt / .42; e.pj += borne(e.pv - e.pj, -dj, dj); e.ch = borne(e.ch + (page ? dt / 2.5 * (A > .02 ? 4 : 1) : -dt / .62)); ambiance(s, e, t, A);
  for (let k = 0; k < e.L.length; k++) if (!e.L[k].fixe) e.L[k].n = 0;
  pieces(e, t, A); lecture(e, t, A); ecart(e, t, A); phrase(e, t, A); if (A > 4.05) corps(e, t, A); grue(e, t, A); if (A > 3.28) { logements(e, t, A); dossier(e, t, A); telephone(e, t, A); toiture(e, t, A) } if (A > 4.4) compagnon(e, t, A); annee(e, t, A)
}
const rampeJ = [.98, .92, .84], rampeN = [.46, .55, .76], ambJ = [.40, .43, .47], ambN = [.150, .195, .300];
const SOLEIL = [[.62, .80, .42], [.62, .80, .42], [.60, .82, .40], [.66, .70, .36], [.46, .70, .72], [.40, .80, .66], [.46, .70, .72], [.46, .70, .72]].map(v => V.norm(v));
/** Ce qui baigne tout : la couleur de page, le soleil, le poids sur le sol, l'année. */
function ambiance(s, e, t, A) {
  const i = Math.min(6, Math.floor(A)), u = TEINTES[i], v = TEINTES[Math.min(6, i + 1)], g = lisse(.26, .74, A - i), j = e.aube = lisse(0, 1, e.pj), nu = lisse(5.36, 5.9, A) * (1 - lisse(0, .9, j)), w = lisse(5.30, 5.85, A) * (1 - lisse(.1, 1, j)), an = (t / 26 + .12) % 1, a = an * 2 * Math.PI, S = e.sun;
  for (let k = 0; k < 3; k++) { e.attendue[k] = lerp(u[k], v[k], g); e.page[k] = lerp(e.attendue[k], BASE[k], j); s.j.fond[0][k] = lerp(e.f0[0][k], e.page[k], e.m); s.j.fond[1][k] = lerp(e.f0[1][k], e.page[k], e.m); e.sunC[k] = lerp(rampeJ[k], rampeN[k], nu); e.amb[k] = lerp(ambJ[k], ambN[k], nu) }
  const j0 = SOLEIL[i], j1 = SOLEIL[Math.min(7, i + 1)], kj = lisse(.1, .9, A - i); for (let k = 0; k < 3; k++) e.jour[k] = lerp(j0[k], j1[k], kj);
  S[0] = lerp(e.jour[0], -.47 * Math.cos(a), w); S[1] = lerp(e.jour[1], .883, w); S[2] = lerp(e.jour[2], -.47 * Math.sin(a), w); { const l = 1 / Math.hypot(S[0], S[1], S[2]); S[0] *= l; S[1] *= l; S[2] *= l }
  // le poids : il vient, il est lâché d'un coup, le papier rebondit et une onde s'en va
  const x = A - 3.07, p = x < 0 ? lisse(2.52, 2.97, A) * (1 + .03 * Math.sin(t * 1.7) * lisse(2.9, 3, A)) : Math.exp(-x * 17) * Math.cos(x * 62), C = e.creux, O = e.onde; e.poids = p; C[0] = .30; C[1] = 1.66; C[2] = .42 * p; C[3] = .36; O[0] = Math.max(0, x) * 15; O[1] = .12 * lisse(3.07, 3.11, A) * (1 - lisse(3.22, 3.36, A)); O[2] = .38; O[3] = .20 * p;
  const D = e.cad; D[0] = part(5.12, 5.47, A); D[1] = an; D[2] = doux(part(5.06, 5.46, A)); D[3] = nu; e.zp = lerp(5.2, -3.15, lisse(.44, .95, A)); e.scan[0] = e.zp; e.scan[1] = .085; e.scan[3] = lisse(.44, .52, A) * (1 - lisse(.88, .96, A)); e.fl[3] = 0
}
/** Lumière d'un logement (étage, travée, côté) : faible le jour, chaude la nuit, et qui va et vient avec ses habitants. */
const lampe = (e, t, A, l, c) => { const b = l * 4 + c, h = (b * .618) % 1, n = Math.sin(t * .21 + b * 2.4) + Math.sin(t * .13 + b * 5.1); return (b === ARRET && A < 4.30 ? part(4.24, 4.30, A) : 1) * lerp(.16 * part(ETAGE(l) + .1, ETAGE(l) + .2, A), .55 + .45 * lisse(-1.5, -.8, n), part(5.30 + h * .42, 5.38 + h * .42, A) * (1 - lisse(.1 + h * .3, .4 + h * .5, e.aube))) };

/** Les soixante-quatorze pièces, du tas au bâtiment. */
function pieces(e, t, A) {
  const H = e.H, T = X0, haut = 5.5 * (1 - part(0, .18, e.ch)) ** 2;
  for (let i = 0; i < N0; i++) {
    const g = i < NL ? 0 : i < NL + NR ? 1 : i < NL + NR + NC ? 2 : 3, M = e.M[PM[g]], j = i - DEB[g], k7 = i * 7, o = e.ord[i]; let cb = 0, li = 0, em = 0, air = 0, sy = 1;
    if (A < 1) { // le tas (la chute enregistrée), puis chacune part à sa place, du sommet vers le bas
      const f = e.ch * (H.n - 1), f0 = Math.min(H.n - 2, f | 0), fr = f - f0, p = (i * H.n + f0) * 7; let l = 0; for (let q = 0; q < 7; q++) { X1[q] = H.P[p + q] + (H.P[p + 7 + q] - H.P[p + q]) * fr; if (q > 2) l += X1[q] * X1[q] } l = 1 / Math.sqrt(l); let a = X1[3] * l, b = X1[4] * l, c = X1[5] * l, d = X1[6] * l;
      if (g === 3) { const k = Math.SQRT1_2, a2 = a * k - c * k, b2 = b * k + d * k, c2 = c * k + a * k, d2 = d * k - b * k; a = a2; b = b2; c = c2; d = d2 } let by = BASEY[g], pli = 0; if (g === 3) { // elle bat en tombant, puis ploie sous son poids
        const v0 = Math.hypot(H.P[p + 7] - H.P[p], H.P[p + 8] - H.P[p + 1], H.P[p + 9] - H.P[p + 2]), v1 = f0 < H.n - 2 ? Math.hypot(H.P[p + 14] - H.P[p + 7], H.P[p + 15] - H.P[p + 8], H.P[p + 16] - H.P[p + 9]) : 0; pli = e.pli[i] * lisse(.40, .85, e.ch); if (pli) by -= e.app[i] * (1 - Math.cos(.425 * pli)) / pli; pli += .7 * Math.min(1, lerp(v0, v1, fr) * 14) * Math.sin(e.ch * 52 + i * 2.4) }
      X1[0] += 2 * (a * b - d * c) * by; X1[1] = Math.max(0, X1[1] + (1 - 2 * (a * a + c * c)) * by) + haut; X1[2] += 2 * (b * c + d * a) * by; X1[3] = a; X1[4] = b; X1[5] = c; X1[6] = d;
      const v = i * 3, u = part(.07 + o * .24 + e.v1[v + 2] * (1 - o) * o * 4, .30 + o * .24, A); vol(T, X1, 0, e.rang, k7, u, e.v1[v], e.v1[v + 1]); air = Math.sin(Math.PI * u); cb = g === 3 ? .55 * air * (i % 2 ? 1 : -1) + (pli + .03 * Math.sin(t * 1.3 + i)) * (1 - u) : g === 0 ? .30 * air * (i % 3 - 1) : 0; if (g === 3) sy = 1 + e.zone[i] + .99 * lisse(.40, .85, e.ch) * (1 - lisse(0, .45, u))
    } else if (A < 3.05 || A < (i === CAH ? 3.90 : e.arr[i])) {
      for (let q = 0; q < 7; q++) T[q] = e.rang[k7 + q];
      if (i === ACT) { const u = part(1.08, 1.42, A); vol(T, e.rang, k7, e.pile, k7, u, .5); T[1] += .62 * lisse(.35, .95, u) * (1 - lisse(1.70, 1.92, A)) }
      else if (A > 1.5) { const v = i * 3, w = e.w[i], u = part(1.55 + w * .16 + e.v2[v + 2], 1.82 + w * .16, A); if (u > 0) { vol(T, e.rang, k7, e.pile, k7, u, e.v2[v], e.v2[v + 1]); air = Math.sin(Math.PI * u); if (g === 3) cb = .4 * air } }
      if (A > 2.5 && i !== CAH) penche(e, T, 2.4);
      if (A > 3.07) { // l'onde la soulève, elle tourne autour du chantier, puis descend à sa place
        const a4 = i * 5, dx = T[0] - .30, dz = T[2] - 1.66, dep = 3.075 + .040 * Math.sqrt(dx * dx + dz * dz) + e.air[a4 + 4], ua = part(dep, dep + (i === CAH ? .42 : .19), A), ar = i === CAH ? 3.90 : e.arr[i], ub = part(ar - .17, ar, A);
        if (ua > 0) { const sd = e.air[a4 + 3], th = e.air[a4] + 5.5 * (A - ar + .17), ry = e.air[a4 + 1] * (1 - .34 * Math.max(0, Math.cos(th - 1.09))), y0 = T[1], ku = doux(ua); X1[0] = ry * Math.cos(th); X1[1] = e.air[a4 + 2] + .12 * Math.sin(A * 9 + sd * 6) + .03 * Math.sin(t * 1.3 + i); X1[2] = ry * Math.sin(th); T[0] += (X1[0] - T[0]) * ku; T[2] += (X1[2] - T[2]) * ku; T[1] = lerp(y0, X1[1], i === CAH ? ua * ua * (3 - 2 * ua) : ua * (2 - ua)); air = Math.min(1, ua * 4) * (1 - ub); if (g === 3) cb = .55 * air * Math.sin(A * 17 + i); else if (g === 0) cb = .22 * air * Math.sin(A * 15 + i) }
        if (ua > 0) { if (i === CAH) charge(e, t, A, X2); else if (i === e.stop) couchee(X2); else for (let q = 3; q < 7; q++) X2[q] = e.bat[k7 + q]; envol(T, e.pile, k7, X2, doux(part(dep, ar, A)), doux(ua) * (1 - doux(ub)), e.air[a4 + 3], A) }
        if (ub > 0) { const k = doux(ub), z = Math.sin(Math.PI * ub); for (let q = 0; q < 3; q++) T[q] += ((i === CAH || i === e.stop ? X2[q] : e.bat[k7 + q]) - T[q]) * k; if (g === 0) T[1] += z * .30; else if (g === 3) T[2] += (e.bat[k7 + 2] > 0 ? .30 : -.30) * z; else if (g === 2) T[0] += .28 * z; else T[1] += .22 * z } }
    } else if (i === CAH && A < 4.24) charge(e, t, A, T);
    else if (i === e.stop && A < 4.27) couchee(T, doux(part(4.13, 4.27, A)));
    else { for (let q = 0; q < 7; q++) T[q] = e.bat[k7 + q]; const x = A - e.arr[i]; if (g === 0 && x < .08 && i !== CAH) T[1] += .035 * Math.exp(-x * 60) * Math.abs(Math.sin(x * 95)) }
    if (air > .02) li = -Math.min(1, air * 1.6);
    if (g === 3 && A > 3.7) { const l = e.slot[i] >> 2, c = e.slot[i] & 3, h = (i * .377) % 1, a = i === e.stop ? 4.25 : 3.79 + l * .022 + c * .008; li = Math.max(li, part(a, a + .12, A) * (.50 + .50 * h)); em = A > 5.2 ? lampe(e, t, A, l, c) * e.cad[3] : 0 }
    if (i === CAH && A > 1.74 && A < 3.24 || i === ACT && A > 1.04 && A < 2.68) { cahier(e, i, i === CAH ? 0 : 1, T, A); cache(M, j); continue }
    met7(M, j, T, 1, e.tei[i], em, cb, sy, e.gra[i], li)
  }
}
/** L'orientation d'une pièce dans le tourbillon : elle passe de son repos (P, rang p) à sa place (B), fait un tour sur elle-même et roule (v : force du vol). Jamais de retournement : le sens est fixé une fois pour toutes. */
function envol(T, P, p, B, k, v, sd, A) {
  const s = P[p + 3] * B[3] + P[p + 4] * B[4] + P[p + 5] * B[5] + P[p + 6] * B[6] < 0 ? -1 : 1; let a = T[3] + (B[3] * s - T[3]) * k, b = T[4] + (B[4] * s - T[4]) * k, c = T[5] + (B[5] * s - T[5]) * k, d = T[6] + (B[6] * s - T[6]) * k, l = 1 / Math.sqrt(a * a + b * b + c * c + d * d); a *= l; b *= l; c *= l; d *= l;
  const y = -Math.PI * k, sy = Math.sin(y), cy = Math.cos(y), a1 = cy * a + sy * c, b1 = cy * b + sy * d, c1 = cy * c - sy * a, d1 = cy * d - sy * b, q = quat(40 * Math.sin(sd * 20) * v, 24 * Math.sin(A * 11 + sd * 6.3) * v, 28 * Math.cos(A * 9 + sd * 9) * v), e = q[0], f = q[1], g = q[2], h = q[3];
  T[3] = d1 * e + a1 * h + b1 * g - c1 * f; T[4] = d1 * f - a1 * g + b1 * h + c1 * e; T[5] = d1 * g + a1 * f - b1 * e + c1 * h; T[6] = d1 * h - a1 * e - b1 * f - c1 * g
}
/** La feuille de la zone arrêtée, posée à plat, en attente ; elle se relève ensuite autour de son bord avant (k), comme un volet. */
const couchee = (o, k = 0) => la(o, .425, 1.352 + .298 * Math.sin(k * 90 * RAD), .45 - .30 * Math.cos(k * 90 * RAD), 0, 90 * k, 0);
/** Un cahier qui s'ouvre : le bloc de droite reste, la moitié du dessus tourne autour de la reliure. */
function cahier(e, i, n, T, A) {
  const { r_page: P, r_anneaux: B } = e.M, ouv = n ? lisse(1.30, 1.50, A) * (1 - lisse(2.46, 2.66, A)) : lisse(1.74, 1.90, A) * (1 - lisse(3.10, 3.22, A)), th = 180 * ouv, ep = .025, C = e.tei[i], de = n ? 0 : 1, a = th * RAD;
  met7(P, n * 2, fils(X3, T, 0, ep, 0, 0, 0, 0), 1, C, 0, 0, ep, e.gra[i] + 3, de);
  met7(P, n * 2 + 1, fils(X3, T, -.30 + Math.cos(a) * .30, ep + Math.sin(a) * .30, 0, 0, 0, th - 180), 1, C, -.001, .35 * Math.sin(a), ep, e.gra[i], de);
  met7(B, n, fils(X3, T, -.295, 0, 0, 0, 0, 0), 1, UN, 0, 0, 1, 0, de)
}
/** Un fil tendu entre deux points. */
function tendre(M, i, ax, ay, az, bx, by, bz, t, em = 0) { const x = bx - ax, y = by - ay, z = bz - az, l = Math.hypot(x, y, z) || 1e-4, u = x / l, v = y / l, w = z / l, k = 1 / Math.sqrt(w * w + u * u + (1 + v) * (1 + v) || 1); met(M, i, ax, ay, az, w * k, 0, -u * k, (1 + v) * k, 1, t, em, 0, l, 0, 0) }
/** Étape 1 : quinze phrases s'éclairent sur leurs pages ; le portique passe, elles se décollent et montent. Elles redescendent avant l'étape 2. */
function lecture(e, t, A) {
  if (A < .38 || A > 1.62) return; const { r_fiche: F, r_marque: K, r_fil: L } = e.M, D = e.M.r_liasse.D, z = e.zp, retour = lisse(1.24, 1.50, A), al = lisse(.40, .50, A) * (1 - lisse(1.50, 1.60, A)); if (al <= 0) return;
  for (let k = 0; k < 15; k++) { const f = e.fi[k], d = f.p * 16, u = borne((f.zp + f.oz + .15 - z) / .5) * (1 - retour); X4[0] = D[d]; X4[1] = D[d + 1]; X4[2] = D[d + 2] - CZ; for (let j = 3; j < 7; j++) X4[j] = D[d + 1 + j]; fils(X5, X4, f.ox, .0525, f.oz, 0, 0, 0); // la phrase est imprimée sur sa page et la suit partout
    met7(K, k, X5, 1, f.c, .25 * Math.max(0, 1 - Math.abs(X5[2] - z) * 1.4) * e.scan[3], D[d + 12], 1, f.g, al); if (u <= .001) { cache(F, k); cache(L, k); continue }
    la(X1, X5[0] + f.dx * u, X5[1] + .0035 + f.h * (1 - (1 - u) ** 3) + u * Math.sin(t * .9 + f.ph) * .018, X5[2] - .10 * u, lerp(f.ry, 8, u), 58 * u + 2 * Math.sin(t * .7 + f.ph) * u, f.rz * u * Math.sin(Math.PI * Math.min(1, u * 1.2))); met7(F, k, X1, 1, f.c, 0, 0, .05 + .95 * lisse(.01, .16, u), f.g, 1 - lisse(.03, .38, u)); fils(X2, X1, -.196, .004, .093, 0, 0, 0); fils(X3, X5, -.20, .0015, .03, 0, 0, 0); tendre(L, k, X3[0], X3[1], X3[2], X2[0], X2[1], X2[2], f.c, .12) }
}
const NUITC = lin('#1d3a68'), BLEUC = lin('#5f8cc4'), JAUNEC = lin('#ffcf14');
/** Étape 2 : douze mois sortent d'un cahier, quatorze de l'autre ; bord à bord, deux dépassent. */
function ecart(e, t, A) {
  if (A < 1.4 || A > 2.75) return; const { r_cube: K, r_frise: F } = e.M, PAS = .165, Z0 = -1.155, calme = 1 - lisse(2.30, 2.40, A), der = lisse(1.62, 1.84, A) * (1 - lisse(2.42, 2.62, A)); if (der > .001) met(F, 0, 0, .004, Z0 - .10, 0, 0, 0, 1, 1, UN, 0, 0, 1, 0, der * 2.52);
  let n = 0; const P = e.M.r_page.D; for (let l = 0; l < 2; l++) {
    const N = l ? 14 : 12, pas = l ? .013 : .007, dur = l ? .15 : .11, dep = l ? 1.56 : 1.80, rep = l ? .008 : .007, ap = l ? lisse(1.33, 1.42, A) * (1 - lisse(2.56, 2.63, A)) : lisse(1.75, 1.79, A) * (1 - lisse(2.53, 2.60, A)); if (ap <= 0) continue;
    // ils sont imprimés sur la page qu'on tourne et en sortent : même place, même inclinaison, même courbure qu'elle
    const d = l ? 48 : 16, k = P[d + 12]; X4[0] = P[d]; X4[1] = P[d + 1]; X4[2] = P[d + 2] - CZ; for (let j = 3; j < 7; j++) X4[j] = P[d + 1 + j];
    for (let i = 0; i < N; i++) {
      const re = 2.34 + (l ? i : N - 1 - i) * rep, v = doux(part(dep + i * pas, dep + i * pas + dur, A) * (1 - part(re, re + dur, A))), h4 = (2 * v - 1) ** 4, sx = (l ? 1 : -1) * lerp(.34, .083, lisse(1.90, 1.985, A)), sz = Z0 + (i + .5) * PAS, trop = l && i > 11, c = lerp(.030 * ap, .150, v), saut = trop ? .05 * Math.abs(Math.sin(t * 2.6 - (i - 12) * .7)) * lisse(1.94, 2, A) * calme : 0;
      const lx = (l ? (N - 1) / 2 - i : i - (N - 1) / 2) * .036, w = lx * k, plat = Math.abs(k) < 1e-3; fils(X5, X4, plat ? lx : Math.sin(w) / k - c / 2 * Math.sin(w), plat ? c / 2 : (1 - Math.cos(w)) / k + c / 2 * Math.cos(w), -.33, 0, 0, plat ? 0 : w / RAD);
      mele(X1, X5, 0, la(X2, sx, .006 + c / 2 + saut, sz, 0, 0, 0), 0, v); X1[1] += .58 * (1 - h4) * (1 - .3 * v);
      met7(K, n++, X1, c, trop ? JAUNEC : l ? BLEUC : NUITC, trop ? .12 + .06 * Math.sin(t * 5.2) : 0, 0, 1, 0, 0) } }
}
const ROUGEC = lin('#c2301f');
/** Étape 3, puis 4, puis 5 : la phrase rouge pèse ; lâchée, elle s'étire en rubalise ; la zone rouverte, elle devient fanion. */
function phrase(e, t, A) {
  if (A <= 2.41 || A > 4.52) return; const { r_plomb: L, r_ruban: R } = e.M, h = lisse(2.46, 2.64, A), g = creux(e, .30, 1.66), x = Math.max(0, A - 3.07), pl = 1 - lisse(3.085, 3.14, A), y = g + .026 + .031 * h + 5.2 * x * (1 - lisse(3.07, 3.3, A) * .35); if (pl > 0) met(L, 0, .30, y, 1.66, 0, 0, 0, 1, 1, ROUGEC, .10 * h, 0, Math.max(.02, h * pl), 0, part(2.41, 2.51, A)); if (A < 3.1) return;
  const u1 = part(3.12, 3.32, A), k1 = doux(u1), th = 1.1 + 6.2 * (A - 3.12), ec = .5 * lisse(3.14, 3.30, A);
  for (let r = 0; r < 3; r++) { const u2 = part(3.74 + r * .02, 3.90 + r * .02, A), u3 = part(4.07 + r * .03, 4.36 + r * .035, A); if (r && A < 3.75) break; if (u3 >= 1 && A > 4.47) continue;
    la(X1, .057, Math.max(.03, y - .024), 1.66, 0, -90, 0); la(X2, 1.35 * Math.cos(th), 1.1 + 1.1 * lisse(3.15, 3.7, A), 1.25 * Math.sin(th), 90 - th / RAD, 0, 10 * Math.sin(A * 13)); mele(X3, X1, 0, X2, 0, k1);
    const ya = 1.35 + (r === 1 ? .37 : .16), yb = 1.35 + (r === 0 ? .16 : .37); la(X4, .012, ya, .574, 0, 0, Math.atan2(yb - ya, .77) / RAD); mele(X3, X3, 0, X4, 0, doux(u2));
    if (u3 > 0) { la(X5, .4245, 3.72, .10, -22, 0, 0); const k = doux(u3); mele(X3, X3, 0, X5, 0, k); X3[2] += .75 * Math.sin(Math.PI * k); X3[1] += .25 * Math.sin(Math.PI * k) }
    met7(R, r, X3, 1, ROUGEC, 0, lerp(lerp(.001, .13, k1), .010, doux(u2)) + .10 * Math.sin(Math.PI * u3), lerp(1.16, 1, k1) * (1 + 1.4 * doux(u3)) * (1 - lisse(4.38, 4.46, A)), ec * (1 - lisse(.4, .9, u3)), lerp(lerp(.486, 1.7, k1), .77 / Math.cos(Math.atan2(yb - ya, .77)), doux(u2)) * (1 - .69 * doux(u3))) }
}
const GX = -1.42, GZ = -1.02, PAM = .53, HM = 4.26, YB = 4.395, HAUT = .34, ALLER = Math.hypot(.425 - GX, .30 - GZ), FLECHE = -Math.atan2(.30 - GZ, .425 - GX) / RAD;
// tant qu'on la regarde, elle travaille : la flèche tourne, le chariot va et vient, la dalle monte et descend ; tout revient en place avant la pose
const labeur = A => lisse(3.90, 3.99, A) * (1 - lisse(4.01, 4.09, A)), portee = (t, A) => ALLER + (.10 * Math.sin(t * .43 + 2.2) - .05) * labeur(A);
const lacet = (t, A) => FLECHE + (7.5 * Math.sin(t * .55) + 3.5 * Math.sin(t * .33 + 1)) * labeur(A) - 58 * (1 - doux(part(3.80, 3.965, A)));
/** La dernière liasse au bout du câble : elle arrive, se balance, descend, se pose. */
function charge(e, t, A, o) { const y = lacet(t, A), p = doux(part(4.05, 4.22, A)), b = (1 - p) * lisse(3.86, 3.97, A), a = y * RAD, bx = .045 * Math.sin(t * 1.05) * b, bz = .030 * Math.sin(t * .83 + 1) * b, d = portee(t, A); return la(o, GX + Math.cos(a) * d + bx, 3.25 + (HAUT + (.075 * Math.sin(t * .47 + .8) + .02) * labeur(A)) * (1 - p), GZ - Math.sin(a) * d + bz, -90 + (y - FLECHE) + 5 * Math.sin(t * .6) * b, bz * 26, -bx * 26) }
/** Le portique de lecture, puis la grue : les mêmes seize tronçons, les mêmes pieds, la même rampe. */
function grue(e, t, A) {
  if (A < .3 || A > 5) return; const { r_module: MO, r_rampe: RA, r_pied: PI, r_cabine: CA, r_lest: LE, r_chariot: CH, r_crochet: CR, r_fil: FI } = e.M, z = e.zp, h = 1.16, y = lacet(t, A), a = y * RAD, ca = Math.cos(a), sa = Math.sin(a), gx = GX - 9 * doux(part(4.34, 4.98, A)), monte = A > 3.2;
  for (let i = 0; i < 16; i++) {
    if (i < 8) la(X1, -2 + i * .5, h, z, 0, 0, -90); else { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1, l = ((i - 8) >> 2) * .5; la(X1, sx * 1.95, .13 + l * .9563, z + sz * (.32 - l * .2924), 0, -sz * 17, 0) }
    if (monte) { const j = i - 8, ar = i < 8 ? 3.46 + i * .030 : j < 6 ? 3.76 + j * .02 : 3.77 + (j - 6) * .02; if (i < 8) la(X2, gx, .02 + i * PAM, GZ, 0, 0, 0); else if (j < 6) la(X2, gx + ca * (.10 + j * .5), YB, GZ - sa * (.10 + j * .5), y, 0, -90); else la(X2, gx - ca * (.10 + (j - 6) * .5), YB, GZ + sa * (.10 + (j - 6) * .5), y, 0, 90); vol(X1, X1, 0, X2, 0, part(ar - .20, ar, A), 1.1) }
    met7(MO, i, X1, 1, UN, 0, 0, i < 8 ? lerp(1, PAM / .5, part(3.3, 3.45, A)) : 1)
  }
  for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sz = i & 2 ? 1 : -1; la(X1, sx * 1.95, 0, z + sz * .34, 0, 0, 0); if (monte) { la(X2, gx + sx * .20, 0, GZ + sz * .17, 0, 0, 0); vol(X1, X1, 0, X2, 0, part(3.24, 3.44, A), .7) } met7(PI, i, X1) }
  la(X1, 0, h - .115, z, 0, 0, 0); if (monte) { la(X2, gx + ca, YB - .085, GZ - sa, y, 0, 0); vol(X1, X1, 0, X2, 0, part(3.46, 3.86, A), 2.0) } met7(RA, 0, X1);
  if (A < 3.5) return; const chute = 6 * (1 - doux(part(3.52, 3.72, A))); la(X1, gx, HM + chute, GZ, y, 0, 0); met7(CA, 0, X1); fils(X2, X1, -1.02, YB - HM, 0, 0, 0, 0); X2[1] += 4 * (1 - doux(part(3.66, 3.86, A))); met7(LE, 0, X2);
  const ti = part(3.86, 3.92, A); if (ti > 0) for (let k = 0; k < 3; k++) { const d = k === 0 ? 1.48 : k === 1 ? 2.86 : -.98, H = HM + .62; tendre(FI, k, gx, H, GZ, gx + ca * d * ti, lerp(H, YB + .055, ti), GZ - sa * d * ti, GRISC) }
  if (A < 3.78) return; const d = lerp(.02, portee(t, A), doux(part(3.78, 3.89, A))), xc = gx + ca * d, zc = GZ - sa * d; la(X1, xc, YB - .055, zc, y, 0, 0); met7(CH, 0, X1); charge(e, t, A, X2); const lib = part(4.22, 4.34, A), bas = lerp(X2[1] + .05 + .25, YB - .32, lib), yk = lerp(YB - .30, bas, doux(part(3.84, 3.91, A))), kx = A < 4.22 ? lerp(xc, X2[0], .6 * part(3.88, 3.92, A)) : xc, kz = A < 4.22 ? lerp(zc, X2[2], .6 * part(3.88, 3.92, A)) : zc;
  la(X3, kx, yk, kz, y, 0, 0); met7(CR, 0, X3); for (let k = 0; k < 2; k++) { const o = (k - .5) * .045; tendre(FI, 3 + k, xc + ca * o, YB - .15, zc - sa * o, kx + ca * o, yk + .115, kz - sa * o, GRISC) }
  const el = part(3.90, 3.94, A) * (1 - part(4.215, 4.235, A)); if (el > 0) for (let k = 0; k < 4; k++) { fils(X4, X2, k & 1 ? .26 : -.26, .05, k & 2 ? .38 : -.38, 0, 0, 0); tendre(FI, 5 + k, kx, yk - .012, kz, lerp(kx, X4[0], el), lerp(yk - .012, X4[1], el), lerp(kz, X4[2], el), GRISC) }
}
const GRISC = lin('#5c6f8a');
/** Les vingt logements et leurs garde-corps, dressés avec leur étage. */
function logements(e, t, A) {
  const { r_fond: F, r_garde: G, r_mur: W } = e.M;
  for (let l = 0; l < 5; l++) { const u = dresse(part(ETAGE(l) + .05, ETAGE(l) + .13, A)); if (u <= 0) break; for (let c = 0; c < 4; c++) { const b = l * 4 + c, L = lampe(e, t, A, l, c); met(F, b, c & 1 ? .425 : -.425, l * .65 + .05, c & 2 ? -.012 : .012, 0, c & 2 ? 1 : 0, 0, c & 2 ? 0 : 1, 1, UN, L * (1 + .35 * e.cad[3]), 0, Math.min(1, u), 1.3 + b * .47, b === ARRET && A < 4.6 ? 1 : 0) } for (let c = 0; c < 2; c++) met(W, l * 2 + c, c ? .0 : -.838, l * .65 + .05, 0, 0, 0, 0, 1, 1, UN, 0, 0, Math.min(1, u), 0, 0); const v = dresse(part(ETAGE(l) + .11, ETAGE(l) + .19, A)); if (v > 0) for (let c = 0; c < 2; c++) met(G, l * 2 + c, 0, l * .65 + .05, c ? -.585 : .585, 0, 0, 0, 1, 1, UN, 0, 0, v, 0, 0) }
}
/** Le dossier : il tombe fermé, s'ouvre, et son couvercle porte l'éphéméride de trois feuilles ; puis il se referme et va au pied du bâtiment. */
function dossier(e, t, A) {
  const { r_dosbas: B, r_doshaut: H, r_page: P } = e.M, u = part(3.29, 3.415, A), x = A - 3.415, sol = u < 1 ? 5.5 * (1 - u * u) : .16 * Math.exp(-x * 40) * Math.abs(Math.sin(x * 60)), m = doux(part(4.60, 4.82, A)); la(X1, 1.36, sol, .96, 25, 0, 0); la(X2, -.12, 0, 1.24, 98, 0, 0); mele(X1, X1, 0, X2, 0, m); X1[1] += .10 * Math.sin(Math.PI * m);
  const ouv = lisse(3.425, 3.495, A) * (1 - lisse(4.50, 4.60, A)), an = lerp(90, -9, ouv); met7(B, 0, X1); if (ouv > 0) met7(P, 4, fils(X3, X1, 0, .0955, .592, 0, 0, 0), 1.24, TI.bleu, 0, 0, .001, 41.3, 0);
  fils(X2, X1, 0, .112, 0, 0, an, 0); met7(H, 0, X2); // le vent feuillette : il soulève la première et montre 2, puis les deux premières et montre 1
  const b = (t / 9.5) % 1, r3 = lisse(.10, .17, b) * (1 - lisse(.27, .36, b)) + lisse(.50, .57, b) * (1 - lisse(.70, .80, b)), r2 = lisse(.515, .585, b) * (1 - lisse(.68, .77, b)), fr = .05 * Math.sin(t * 2.1) + .03 * Math.sin(t * 5.3);
  for (let k = 0; k < 3; k++) { const v = (k === 2 ? .30 + fr + 1.15 * r3 : k === 1 ? .17 + fr * .6 + .92 * r2 + .12 * r3 : .06 + fr * .3 + .10 * r2) * ouv; fils(X3, X2, 0, EPHH - .085, .008 + k * .009, 0, 0, (k - 2) * 3.4 * ouv); met7(e.M[JOURS[k]], 0, X3, 1, UN, 0, v, 1, 5 + k, 0) }
}
const JOURS = ['r_jour1', 'r_jour2', 'r_jour3'], EPHH = 1.18, TC = [.55, 0, 1.78];
/** Le téléphone : géant sur le chantier, il vibre ; puis il s'envole vers le toit et rapetisse jusqu'à la main du compagnon. */
function telephone(e, t, A) {
  if (A < 3.38 || A > 5.53) return; const { r_tel: T } = e.M, u = part(3.38, 3.52, A), x = A - 3.52, y = u < 1 ? 5.2 * (1 - u * u) : .12 * Math.exp(-x * 40) * Math.abs(Math.sin(x * 55)), b = (t * .36) % 1, act = lisse(3.86, 3.96, A) * (1 - lisse(4.04, 4.12, A)), v = act * (lisse(0, .02, b) * (1 - lisse(.12, .14, b)) + lisse(.18, .20, b) * (1 - lisse(.32, .34, b))), avis = lisse(3.74, 3.84, A) * (1 - act * (lisse(.93, .98, b) + 1 - lisse(0, .09, b)));
  la(X1, TC[0] + v * .010 * Math.sin(t * 83), y + v * .006 * Math.abs(Math.sin(t * 61)), TC[2], 21 + v * .9 * Math.sin(t * 71), -7, v * 1.5 * Math.sin(t * 77)); let ech = 1, mode = borne(avis), k = doux(part(4.12, 4.66, A));
  if (k > 0) { main(e, t, A, X2); mele(X3, X1, 0, X2, 0, k); const z = Math.sin(Math.PI * k); X3[0] += .55 * z; X3[2] += .95 * z; X3[1] += .35 * z; for (let q = 0; q < 7; q++) X1[q] = X3[q]; ech = Math.exp(Math.log(.082) * k) }
  if (A > 4.8) mode = lerp(mode, 1 + e.vue, lisse(4.8, 4.9, A)); met7(T, 0, X1, ech, UN, lerp(.42, .75, lisse(3.7, 3.85, A)) * lerp(1, 1.15, k), 0, 1, 0, mode)
}
const TOIT = 3.30, DEGAT = [.17, .165, -.12], MAT = [.42, .10], ecartA = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180;
/** La toiture se dresse comme un livre animé ; la gaine abîmée se referme, le fanion descend. */
function toiture(e, t, A) {
  if (A < 4.22) return; const { r_toit: TO, r_coque: CO, r_collier: CL, r_mat: MA, r_flamme: FL } = e.M, u = dresse(part(4.27, 4.42, A)); if (u > 0) {
    met(TO, 0, 0, TOIT, 0, 0, 0, 0, 1, 1, UN, 0, 0, u, 0, 0); const f = 1 - doux(part(4.86, 4.945, A)), vib = f * 1.5 * Math.sin(t * 2.3); la(X1, DEGAT[0], TOIT + DEGAT[1] * u, DEGAT[2], 5 * f, 0, 0);
    fils(X2, X1, 0, .0, -.057, 0, -112 * f + vib, 0); met7(CO, 0, fils(X3, X2, 0, 0, .057, 0, 0, -7 * f), 1, UN, 0, 0, u); fils(X2, X1, .15, -.004 * f, .057, 0, 180 + 52 * f - vib, 0); met7(CO, 1, fils(X3, X2, -.15, 0, .057, 0, 0, 0), 1, UN, 0, 0, u);
    for (let k = 0; k < 2; k++) met(CL, k, lerp(.322 + k * .012, DEGAT[0] + (k ? .095 : -.095), doux(part(4.930 + k * .01, 4.968 + k * .008, A))), TOIT + DEGAT[1] * u, DEGAT[2], 0, 0, 0, 1, 1, UN, 0, 0, u, 0, 0) }
  if (A > 5.52) return; const m = dresse(part(4.24, 4.34, A)), k = doux(part(5.05, 5.29, A)), p = doux(part(5.29, 5.35, A)); la(X4, MAT[0], TOIT, MAT[1], 0, 0, 0); if (p > 0) { const h = e.K.mg; la(X5, h[0], h[1] - .16, h[2], 0, 0, 0); mele(X4, X4, 0, X5, 0, p) } met7(MA, 0, X4, 1, UN, 0, 0, m);
  const v = lisse(4.38, 4.46, A); if (v > 0) met7(FL, 0, fils(X5, X4, .0045, lerp(.42, .115, k), 0, -22 + 5 * Math.sin(t * .9), 0, 0), 1, ROUGEC, 0, lerp(1, .16, k), v, 0, k * .85)
}
// attitudes du compagnon : buste ; épaule (avant, côté) et coude à gauche, à droite ; hanche et genou à gauche, à droite
const DEBOUT = [2, -5, 7, -16, -5, -7, -16, 0, 4, 0, 4], AGENOU = [26, -62, -10, -34, -52, 12, -44, -92, 94, 8, 96], PHOTO = [-3, -56, -13, -62, -56, 13, -62, -2, 3, 5, 6], PORTE = [2, -5, 7, -16, -26, -6, -78, 0, 4, 0, 4];
/** Où est le compagnon, et comment il se tient : il sort de l'édicule, s'agenouille, répare, recule, photographie, repart avec le fanion. */
function corps(e, t, A) {
  const K = e.K, a1 = part(4.46, 4.75, A), a2 = part(4.935, 4.978, A), a3 = part(5.33, 5.52, A), J = K.j; let x, z, tx, tz, am = 0, ph = 0;
  if (a3 > 0) { const u = doux(a3), v = 1 - u; x = v * v * PX[2] + 2 * u * v * -.42 + u * u * -.50; z = v * v * PZ[2] + 2 * u * v * .24 + u * u * -.30; tx = 2 * v * (-.42 - PX[2]) + 2 * u * (-.08); tz = 2 * v * (.24 - PZ[2]) + 2 * u * (-.54); am = lisse(0, .12, a3) * (1 - lisse(.9, 1, a3)); ph = u * 2.0 }
  else { const u = doux(a1), v = 1 - u; x = v * v * -.50 + 2 * u * v * -.52 + u * u * PX[1]; z = v * v * -.30 + 2 * u * v * .30 + u * u * PZ[1]; tx = 2 * v * -.02 + 2 * u * (PX[1] + .52); tz = 2 * v * .60 + 2 * u * (PZ[1] - .30); am = lisse(0, .12, a1) * (1 - lisse(.86, 1, a1)); ph = u * 2.4; if (a2 > 0) { const k = doux(a2); x = lerp(x, PX[2], k); z = lerp(z, PZ[2], k); am = .45 * Math.sin(Math.PI * a2); ph = -k * .5 } }
  const vers = Math.atan2(DEGAT[0] - x, DEGAT[2] - z) / RAD, marche = Math.atan2(tx, tz) / RAD, lac = a3 > 0 ? vers + ecartA(vers, marche) * lisse(0, .22, a3) : marche + ecartA(marche, vers) * lisse(.78, 1, a1);
  const wt = lisse(4.765, 4.81, A) * (1 - lisse(4.925, 4.955, A)), wp = lisse(4.955, 4.985, A) * (1 - lisse(5.12, 5.20, A)), wq = lisse(4.60, 4.66, A) * (1 - lisse(5.44, 5.5, A)), wm = lisse(5.27, 5.33, A); K.wp = wp;
  for (let k = 0; k < 11; k++) { let v = lerp(DEBOUT[k], PORTE[k], wq); v = lerp(v, AGENOU[k], wt); J[k] = lerp(v, PHOTO[k], wp) }
  J[1] = lerp(J[1], -34, wm); J[3] = lerp(J[3], -66, wm); J[2] = lerp(J[2], 10, wm);
  const c = 2 * Math.PI * ph, s = Math.sin(c); J[7] += -27 * s * am; J[9] += 27 * s * am; J[8] += (8 + 34 * Math.max(0, Math.cos(c))) * am; J[10] += (8 + 34 * Math.max(0, -Math.cos(c))) * am; J[1] += 20 * s * am * (1 - wm); J[4] += -14 * s * am * (1 - wq); J[0] += 3 * am + .7 * Math.sin(t * 1.5);
  { const w = wt * (A > 4.83 && A < 4.95 ? 1 : .4); J[1] += 7 * Math.sin(t * 5.1) * w; J[4] += 7 * Math.sin(t * 5.1 + 2) * w }
  const jambe = (h, g) => { const a = h * RAD, b = (h + g) * RAD, y = .095 * Math.cos(a); return Math.max(y + .017, y + .085 * Math.cos(b) + .020 * Math.abs(Math.cos(b)) + .012 * Math.abs(Math.sin(b))) }, hy = Math.max(jambe(J[7], J[8]), jambe(J[9], J[10]));
  la(K.b, x, TOIT + hy, z, lac, 0, 0); fils(K.t, K.b, 0, 0, 0, 0, J[0], 0);
  fils(K.cg, K.b, .0215, 0, 0, 0, J[7], 0); fils(K.tg, K.cg, 0, -.095, 0, 0, J[8], 0); fils(K.cd, K.b, -.0215, 0, 0, 0, J[9], 0); fils(K.td, K.cd, 0, -.095, 0, 0, J[10], 0);
  fils(K.bg, K.t, .0590, .112, 0, 0, J[1], J[2]); fils(K.ag, K.bg, 0, -.072, 0, 0, J[3], 0); fils(K.mg, K.ag, 0, -.073, .002, 0, 0, 0); fils(K.bd, K.t, -.0590, .112, 0, 0, J[4], J[5]); fils(K.ad, K.bd, 0, -.072, 0, 0, J[6], 0); fils(K.md, K.ad, 0, -.073, .002, 0, 0, 0);
  // la photo : un éclair toutes les 3,4 secondes, puis l'image et sa coche
  const b = t % 3.4; e.vue = wp * lisse(.10, .22, b) * (1 - lisse(3.05, 3.3, b)); if (wp > .5) { e.fl[0] = K.mg[0]; e.fl[1] = K.mg[1] + .04; e.fl[2] = K.mg[2] + CZ; e.fl[3] = 4.2 * wp * Math.exp(-b * 13) }
  K.lac = lac
}
const PX = [0, .005, -.125], PZ = [0, .080, .165];
/** La place du téléphone dans sa main, ou entre ses deux mains pour la photo. */
function main(e, t, A, o) { const K = e.K, w = K.wp; fils(X6, K.md, .004, -.012, .012, 0, 78, 0); if (w > 0) { la(o, (K.mg[0] + K.md[0]) / 2, (K.mg[1] + K.md[1]) / 2 - .022, (K.mg[2] + K.md[2]) / 2, K.lac + 214, -8, 0); mele(o, X6, 0, o, 0, w) } else for (let q = 0; q < 7; q++) o[q] = X6[q]; return o }
function compagnon(e, t, A) { if (A > 5.53 || A < 4.46) return; const K = e.K, M = e.M; met7(M.r_corps, 0, K.t); met7(M.r_bras, 0, K.bg); met7(M.r_bras, 1, K.bd); met7(M.r_avant, 0, K.ag); met7(M.r_avant, 1, K.ad); met7(M.r_cuisse, 0, K.cg); met7(M.r_cuisse, 1, K.cd); met7(M.r_tibia, 0, K.tg); met7(M.r_tibia, 1, K.td) }
/** Étape 6 : l'année. Les crans sortent du papier, douze arbres se dressent ; les saisons suivent l'aiguille. */
function annee(e, t, A) {
  const { r_cran: C, r_arbre: R, r_aiguille: G } = e.M; C.n = A > 5.12 ? 365 : 0; if (A < 5.0) return; const an = e.cad[1];
  for (let i = 0; i < 12; i++) { const r = e.arb[i], u = dresse(part(5.04 + .024 * ((i * 5) % 12), 5.20 + .024 * ((i * 5) % 12), A)); if (u <= 0) continue; const q = quat(r.ry, 0, 0); met(R, i, r.x, 0, r.z, q[0], q[1], q[2], q[3], r.s * (.4 + .6 * u), UN, 0, 0, u, r.g, ((an - r.a / (2 * Math.PI) + .80) % 1 + 1) % 1) }
  const v = part(5.36, 5.50, A); if (v > 0) met(G, 0, 0, TOIT, 0, 0, 0, 0, 1, 1, UN, 0, 0, doux(v), 0, 0)
}
// cadrage des cartes d'ombre selon l'étape : demi-largeur, centre
const CO = [[2.9, 0, .8, 0], [4.3, 0, .3, -.3], [3.7, 0, .2, -.3], [3.4, 0, .2, -.1], [3.9, -.1, 1.9, .2], [2.5, 0, 1.75, 0], [3.7, 0, 1.2, 0], [3.7, 0, 1.2, 0]], VISE = [0, 0, 0];
/** Cartes d'ombre : le soleil, et la vue de dessus qui donne la lumière du ciel. */
function cartes(s, e, t) {
  const g = s.m.g, A = borne(e.a || 0, 0, 7), i = Math.min(6, Math.floor(A)), k = lisse(.1, .9, A - i), c = CO[i], d = CO[i + 1], r = lerp(c[0], d[0], k); for (let j = 0; j < 3; j++) VISE[j] = lerp(c[j + 1], d[j + 1], k) + (j === 2 ? CZ : 0);
  for (let j = 0; j < e.L.length; j++) { const o = e.L[j]; if (o.n && (!o.fixe || o.sale)) { g.bindBuffer(g.ARRAY_BUFFER, o.b); g.bufferSubData(g.ARRAY_BUFFER, 0, o.D, 0, o.n * 16); o.sale = false } }
  e.vS = M4.mul(M4.ortho(-r, r, -r, r, 1, 24), M4.regard(V.add(VISE, V.mul(e.sun, 12)), VISE)); e.vH = M4.mul(M4.ortho(-3.6, 3.6, -3.6, 3.6, 0, 12), M4.regard([0, 7, CZ], [0, 0, CZ], [0, 0, -1]));
  const p = s.m.prog('clausis_carte', N_CARTE, F_CARTE), u = p.u; g.useProgram(p.p); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.CULL_FACE); g.clearDepth(1); g.uniform1f(u.uT, t); g.uniform1f(u.uMonte, e.lev); g.uniform4fv(u.uCreux, e.creux); g.uniform4fv(u.uOnde, e.onde); g.uniform4fv(u.uCad, e.cad);
  for (let q = 0; q < 2; q++) { const o = q ? e.oH : e.oS; g.bindFramebuffer(g.FRAMEBUFFER, o.f); g.viewport(0, 0, o.n, o.n); g.clear(g.DEPTH_BUFFER_BIT); if (!q) { g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.2, 2) } g.uniformMatrix4fv(u.uOmb, false, q ? e.vH : e.vS); g.uniform1f(u.uH, q); for (let j = 0; j < e.L.length; j++) { const M = e.L[j]; if (!M.n || !(q ? M.haut : M.ombre)) continue; g.uniform1f(u.uEch, M.ech); g.uniform1i(u.uG, M.g); g.bindVertexArray(M.a); g.drawElementsInstanced(g.TRIANGLES, M.tri * 3, M.type, 0, M.n) } g.disable(g.POLYGON_OFFSET_FILL) } g.bindVertexArray(null)
}
/** Complément de caméra entre deux étapes, nul sur chacune : le regard se lève vers ce qui s'envole et prend du recul (degrés, distance). C, l'œil, est corrigé sur place. */
function geste(e, mod_, C) {
  const A = e.a || 0, k = lisse(3.05, 3.21, A) * (1 - lisse(3.40, 3.84, A)), th = 12 * k * RAD, d = 1.9 * k; if (k <= 0) return mod_; const n = 1 / (Math.hypot(C[0], C[2] - CZ) || 1), u = C[0] * n, w = (C[2] - CZ) * n, rx = -w, rz = u, c = Math.cos(th), s = Math.sin(th), v = 1 - c, X = e.X;
  // rotation d'axe horizontal (rx, 0, rz) autour de l'œil, puis recul
  X[0] = c + rx * rx * v; X[1] = rz * s; X[2] = rx * rz * v; X[4] = -rz * s; X[5] = c; X[6] = rx * s; X[8] = rx * rz * v; X[9] = -rx * s; X[10] = c + rz * rz * v; const E0 = C[0] + u * d, E1 = C[1], E2 = C[2] + w * d; for (let j = 0; j < 3; j++) X[12 + j] = C[j] - X[j] * E0 - X[4 + j] * E1 - X[8 + j] * E2; C[0] = E0; C[2] = E2; return M4.mul(mod_, X)
}
/** L'image du récit. */
function commun(g, u, e, vp, mod_, C, t, o, s) { const P = e.page; g.uniformMatrix4fv(u.uVP, false, vp); g.uniformMatrix4fv(u.uMod, false, mod_); g.uniform3fv(u.uCam, C); g.uniform3fv(u.uSol, e.sun); g.uniform3fv(u.uSolC, e.sunC); g.uniform3fv(u.uAmb, e.amb); const n = 1 - .55 * e.cad[3]; g.uniform3f(u.uReb, (.11 + P[0] * .50) * n, (.11 + P[1] * .50) * n, (.11 + P[2] * .50) * n); g.uniform3fv(u.uPage, P); g.uniform3f(u.uOmbC, .40 + .14 * P[0], .42 + .14 * P[1], .48 + .14 * P[2]); g.uniformMatrix4fv(u.uOmb, false, e.vS); g.uniform4fv(u.uHz, e.hz); g.uniform4fv(u.uVoile, o.voile || s.voile); g.uniform1f(u.uExpo, o.expo ?? 1); g.uniform1f(u.uT, t); g.uniform1f(u.uMonte, e.lev); g.uniform4fv(u.uCreux, e.creux); g.uniform4fv(u.uOnde, e.onde); g.uniform4fv(u.uCad, e.cad); g.uniform4fv(u.uScan, e.scan); g.uniform4fv(u.uFl, e.fl); g.uniform1i(u.uS, 4); g.uniform1i(u.uH, 5); g.uniform1f(u.uBr, .05) }
function image(s, e, vp, mod_, cam, t, o) {
  const g = s.m.g, C = M4.pt(M4.inv(mod_), cam); mod_ = geste(e, mod_, C); { const v = o.voile, N = e.attendue; let a = 0, b = 0; if (v) for (let k = 0; k < 3; k++) { const d = BASE[k] - N[k]; a += (v[k] - N[k]) * d; b += d * d } e.pv = b > 1e-4 ? borne(a / b) : 0 }
  // (e.pv : après le récit, ou en quittant la page, elle reprend sa couleur ; le sol et le jour la suivent)
  g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, e.oS.t); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, e.oH.t); g.activeTexture(g.TEXTURE0); g.depthFunc(g.LEQUAL); g.disable(g.CULL_FACE);
  let p = s.m.prog('clausis_rec', N_REC, F_REC), u = p.u; g.useProgram(p.p); commun(g, u, e, vp, mod_, C, t, o, s); for (let j = 0; j < e.L.length; j++) { const M = e.L[j]; if (!M.n) continue; g.uniform1f(u.uEch, M.ech); g.uniform1i(u.uG, M.g); g.bindVertexArray(M.a); g.drawElementsInstanced(g.TRIANGLES, M.tri * 3, M.type, 0, M.n) }
  p = s.m.prog('clausis_sol', N_SOL, F_SOL); u = p.u; g.useProgram(p.p); commun(g, u, e, vp, mod_, C, t, o, s); g.uniform4f(u.uPlan, .75, e.m < 1 ? 5.5 * e.m / Math.pow(1.0001 - e.m, .8) : 0, 0, 0); g.bindVertexArray(e.sol.a); g.drawElements(g.TRIANGLES, e.sol.n, g.UNSIGNED_SHORT, 0); g.bindVertexArray(null); g.enable(g.CULL_FACE)
}
