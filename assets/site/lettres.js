// Mots géants posés dans l'espace 3D, lettre par lettre (dessinés par le navigateur, puis affichés comme des panneaux).
import { M4, V } from './moteur.js';
const T = `#version 300 es
precision highp float;`;
const VS = T + `layout(location=0) in vec3 aP;layout(location=1) in vec2 aU;layout(location=2) in float aA;uniform mat4 uVP;out vec2 vU;out float vA;void main(){vU=aU;vA=aA;gl_Position=uVP*vec4(aP,1.);}`;
const FS = T + `in vec2 vU;in float vA;out vec4 o;uniform sampler2D uTex;uniform vec4 uCoul;void main(){float a=texture(uTex,vU).r*vA*uCoul.a;if(a<.004)discard;o=vec4(uCoul.rgb*a,a);}`;
export const EFFETS = { mots: [VS, FS] };
const L = [['ultra-condensed', 62], ['extra-condensed', 62.5], ['condensed', 75], ['semi-condensed', 87.5], ['normal', 100], ['semi-expanded', 112.5], ['expanded', 125]].slice(1);
/** Lignes justifiées : chaque ligne remplit la largeur demandée en jouant sur la chasse de la police. */
export class Mots {
  constructor(m, lignes, { poids = 820, famille = 'Archivo', rapport = 5, corps = 300, interligne = .8 } = {}) {
    const g = m.g, c = document.createElement('canvas'), x = c.getContext('2d'); this.m = m; this.lettres = []; const mes = [];
    for (const l of lignes) { let mieux = null; for (const [mot, pc] of L) { x.font = `${poids} ${mot} ${corps}px ${famille}`; const w = x.measureText(l).width; const e = Math.abs(Math.log(w / (rapport * corps))); if (!mieux || e < mieux.e) mieux = { e, mot, w } } mes.push({ l, ...mieux }) }
    // largeur commune : la plus longue ligne à chasse serrée fixe le corps, les autres s'élargissent
    const larg = rapport * corps; let y = 0; const P = []; for (const o of mes) { const s = Math.min(larg / o.w, 1.9), k = Math.max(.86, Math.min(1.16, s)); const h = corps * (s / k); P.push({ ...o, sx: s, sy: s / k * 1, h }); y += h * interligne } this.haut = y / corps; this.larg = rapport;
    const LARGEUR = Math.min(4096, Math.ceil(larg + corps * .3)); c.width = LARGEUR; c.height = Math.min(4096, Math.ceil(P.reduce((a, o) => a + o.h * 1.08, 0) + 20)); let py = 0, ty = 0;
    for (const o of P) { x.setTransform(1, 0, 0, 1, 0, 0); const cap = .72 * o.h, base = py + o.h * .92; let px = 4; const pas = []; let av = ''; for (const ch of o.l) { x.font = `${poids} ${o.mot} ${corps}px ${famille}`; const a = x.measureText(av).width, b = x.measureText(av + ch).width; pas.push([ch, a * o.sx, b * o.sx]); av += ch } const jeu = (larg - pas.at(-1)[2]) / Math.max(1, pas.length - 1);
      pas.forEach(([ch, a, b], i) => { if (ch === ' ') return; const x0 = a + jeu * i, w = b - a, m2 = corps * .03; x.setTransform(o.sx, 0, 0, o.sy, x0 + 4, base); x.font = `${poids} ${o.mot} ${corps}px ${famille}`; x.fillStyle = '#fff'; x.fillText(ch, 0, 0); this.lettres.push({ u0: (x0 + 4 - m2) / c.width, u1: (x0 + 4 + w + m2) / c.width, v0: (base - cap - m2) / c.height, v1: (base + corps * .04) / c.height, x: (x0 - m2) / corps, l: (w + 2 * m2) / corps, y: -(ty + cap + m2) / corps + 0, h: (cap + m2 + corps * .04) / corps, ligne: o.l }) }); py += o.h * 1.08; ty += cap + corps * .11 }
    this.haut = (ty - corps * .11) / corps; this._texture(c); this.D = new Float32Array(this.lettres.length * 36)
  }
  _texture(c) {
    const m = this.m, g = m.g, t = this.t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); /* une seule valeur par point : le blanc multiplié par son opacité */ g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); if (m.aniso) g.texParameterf(g.TEXTURE_2D, m.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); c.width = c.height = 0; // la toile de dessin rend sa mémoire tout de suite
    if (!m._mots) { const q = m.pour; m.pour = null; const a = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); for (const [i, n, o] of [[0, 3, 0], [1, 2, 12], [2, 1, 20]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 24, o) } g.bindVertexArray(null); m._mots = { a, b }; m.pour = q }
  }
  /** coin(x, y, i) : position 3D d'un point du mot (x vers la droite, y vers le haut depuis le haut du mot, unité = corps), lettre i. */
  dessine(vp, coul, coin, alpha = () => 1) {
    const g = this.m.g, D = this.D; let k = 0; this.lettres.forEach((l, i) => { const a = alpha(i), y0 = l.y, y1 = l.y + l.h; const h = coin(l.x, y1, i), h2 = coin(l.x + l.l, y1, i), b = coin(l.x, y0, i), b2 = coin(l.x + l.l, y0, i); for (const [p, u, v] of [[h, l.u0, l.v0], [b, l.u0, l.v1], [h2, l.u1, l.v0], [h2, l.u1, l.v0], [b, l.u0, l.v1], [b2, l.u1, l.v1]]) { D[k++] = p[0]; D[k++] = p[1]; D[k++] = p[2]; D[k++] = u; D[k++] = v; D[k++] = a } });
    const P = this.m.prog('mots', ...EFFETS.mots); g.useProgram(P.p); g.bindVertexArray(this.m._mots.a); g.bindBuffer(g.ARRAY_BUFFER, this.m._mots.b); g.bufferData(g.ARRAY_BUFFER, D, g.DYNAMIC_DRAW); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.t); g.uniformMatrix4fv(P.u.uVP, false, vp); g.uniform4fv(P.u.uCoul, coul); g.disable(g.CULL_FACE); g.drawArrays(g.TRIANGLES, 0, this.lettres.length * 6)
  }
  liberer() { this.m.g.deleteTexture(this.t) }
}
/** Le mot « Aplomb » du logo, découpé en lettres ; la place du « l » reste vide : c'est le vrai fil à plomb qui la prend. Repère : corps = hauteur de capitale, x = 0 sur l'axe du fil, y = 0 sur la ligne de base. */
export function motLogo(m, svg) {
  const chemins = [...svg.matchAll(/<path d="([^"]+)"/g)].slice(0, 2).map(a => a[1]).join(''), bouts = chemins.split(/(?=M)/).filter(Boolean), G = [[-2, 68], [68, 130], [160, 226], [226, 312], [312, 375]], c = document.createElement('canvas'), x = c.getContext('2d'), k = 5.6; c.width = Math.ceil(377 * k); c.height = Math.ceil(110 * k); x.setTransform(k, 0, 0, k, 2 * k, 80 * k); x.fillStyle = '#fff'; const P = new Path2D(chemins); x.fill(P);
  const o = Object.create(Mots.prototype); o.m = m; o.lettres = G.map(([a, b]) => ({ u0: (a + 2) * k / c.width, u1: (b + 2) * k / c.width, v0: 0, v1: 1, x: (a - 144.875) / 72, l: (b - a) / 72, y: -30 / 72, h: 110 / 72 })); o.larg = 370 / 72; o.haut = 1; o._texture(c); o.D = new Float32Array(o.lettres.length * 36); return o
}
