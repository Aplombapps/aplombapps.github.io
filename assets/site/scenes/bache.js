// BANNERBUILT, sous la bâche. On ne voit rien du jeu : une toile, des cordes, deux projecteurs de chantier, et des formes lisses qui poussent par-dessous.
// La toile est une vraie simulation (scenes/sources/bache), relue ici selon l'étape : tout le récit est une fonction de l'âge, réversible ; le temps n'ajoute que des boucles.
import { lisse, lerp, borne, mod, hasard, Q, V, M4, RAD, dUnTrait } from '../moteur.js';
export const POSE = 6;
const NU = 97, NV = 73, N = NU * NV, CN = 24, NC = 3, PT = N + NC * CN, LU = NU + 2, LV = NV + 2, PAS = .0605, NB = 500, NCH = 6, NP = 460, NG = 900, NF = 8;
const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }) };
const exact = c => { const h = Math.max(...c); if (h > .76) { const p = Math.min(1.18, .0576 / Math.max(1e-3, 1 - h) + .52), g = 1 - 1 / (.15 * (p - h) + 1); c = c.map(v => Math.max(0, (v - h * g) / (1 - g)) * p / h) } const n = Math.min(...c), k = (n < .04 ? .4 * Math.sqrt(n) : n + .04) - n; return c.map(v => v + k) };
const terrain = (x, z) => .030 * Math.sin(1.3 * x + .7) * Math.cos(1.7 * z - .4) + .016 * Math.sin(2.9 * x - 1.1 * z + 2) + .008 * Math.sin(6.1 * x + 4.3 * z);

// ------------------------------------------------------------------ récit : instants de la simulation à chaque étape
const TAU = [0, 9, 16, 22, 26.2, 33, 38], tau = a => { a = borne(a, 0, 6); const i = Math.min(5, Math.floor(a)); return lerp(TAU[i], TAU[i + 1], a - i) }, COUPS = [12.8, 13.5, 14.2, 14.9], CYCLE = 6.6, FRAPPE = [.5, 1.35, 2.2, 3.05];
// lumière de chaque étape : ciel haut, ciel bas, ambiance d'en haut, renvoi du sol, projecteur A (derrière), projecteur B (devant), lanterne, mouillé, voile d'air, étoiles
const L = (h, b, c, r, a, d, la, mo, ai, et) => [...exact(hex(h)), ...exact(hex(b)), ...hex(c), ...hex(r), ...a, ...d, la, mo, ai, et];
const LUM = [
  L('#2c5019', '#3f7025', '#8fb7a0', '#6b5636', [1.5, 1.75, 2.0], [2.5, 2.05, 1.45], 1.6, 0, .10, .7),
  L('#84ad42', '#96bd52', '#dfe8b8', '#8a7444', [1.7, 1.6, 1.3], [2.3, 1.9, 1.35], 2.0, 0, .05, 0),
  L('#8b3d1d', '#ab5029', '#e6ab84', '#a8663c', [3.3, 2.35, 1.45], [1.9, 1.28, .80], .6, 0, .13, 0),
  L('#cf9a39', '#e0ad4e', '#ffe0a6', '#94703c', [2.3, 1.85, 1.2], [3.2, 2.6, 1.7], 0, 0, .075, 0),
  L('#152436', '#22374f', '#5c84b4', '#2b3a4c', [4.4, 5.3, 6.4], [.55, .72, 1.0], 0, 1, .085, .25),
  L('#2f5a1c', '#447526', '#a8cfa6', '#6b5a36', [2.2, 2.4, 2.6], [2.7, 2.25, 1.65], .3, .12, .045, .6),
  L('#3d6d23', '#d9a350', '#f0d6b4', '#94683f', [5.4, 3.15, 1.45], [.85, .74, .66], 0, 0, .12, 0),
  L('#3d6d23', '#3d6d23', '#cfe0c4', '#7a6240', [3.4, 3.7, 4.0], [3.7, 3.0, 2.1], 1.2, 0, .045, 0)          // galerie
];

// ------------------------------------------------------------------ mouvements de la toile
const RANG = (() => { const r = new Int16Array(128).fill(-1); let z = 0; for (let c = 35; c < 127; c++) if (c !== 92) r[c] = z++; return r })();
const niveaux = () => { const o = [[], [], [], []], tz = v => v ? Math.min(3, 31 - Math.clz32(v & -v)) : 3; for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) o[3 - Math.min(tz(i), tz(j))].push(j * NU + i); return o.map(l => Int32Array.from(l)) };
const [AL, BE, GA, DE, KA] = [-1.586134342059924, -.052980118572961, .882911075530934, .443506852043971, 1.230174104914001];
/** Ondelettes 9/7 à l'envers, sur place. */
function inverse(A, p) {
  for (let n = 2; n >= 0; n--) {
    const s = 1 << n; for (const [K, a, M, b] of [[72 / s + 1, s * NU, 96 / s + 1, s], [96 / s + 1, s, 72 / s + 1, s * NU]]) { // K lignes au pas a, M colonnes au pas b
      const e = KA / Math.SQRT2, o = Math.SQRT2 / KA; for (let t = 0; t < K; t++) { const k = t & 1 ? o : e; for (let c = 0, q = p + t * a; c < M; c++, q += b) A[q] *= k }
      for (const [k, d] of [[-DE, 0], [-GA, 1], [-BE, 0], [-AL, 1]]) for (let t = d; t < K; t += 2) { const g = (t ? t - 1 : 1) * a, h = (t < K - 1 ? t + 1 : K - 2) * a; for (let c = 0, q = p; c < M; c++, q += b) A[q + t * a] += k * (A[q + g] + A[q + h]) }
    }
  }
}
class Piste { // un mouvement : images de contrôle d'une courbe lisse dans le temps, dépliées par tronçons à la demande
  constructor(j, q, ordre) { this.j = j; this.q = q; this.o = ordre; this.K = j.n; this.C = new Float32Array(j.n * 3 * PT); this.deb = []; let a = 0; for (const s of j.s) { this.deb.push(a); a += s.k } this.fait = j.s.map(() => 0); this.cours = null; this._cordes() }
  _cordes() { const t = this.j.f, C = this.C, M = NC * CN; let c = 0; for (let k = 0; k < this.K; k++) for (let i = 0, v = [0, 0, 0]; i < M; i++) for (let d = 0; d < 3; d++) { let x = RANG[t.charCodeAt(c++)]; if (x === 89) { x = RANG[t.charCodeAt(c)] * 8100 + RANG[t.charCodeAt(c + 1)] * 90 + RANG[t.charCodeAt(c + 2)] - 364500; c += 3 } else x -= 44; v[d] += x; C[(k * 3 + d) * PT + N + i] = v[d] * .004 } }
  /** Déplie un tronçon : d'un trait quand l'image en a besoin, par petites étapes sinon. */
  deplie(n) { if (this.fait[n]) return; const c = this.cours; if (c && c.n === n) { this.cours = null; dUnTrait(c.i) } else dUnTrait(this._tranche(n)) }
  *_tranche(n) {
    const s = this.j.s[n], r = s.r, W = new Float32Array(r * 3 * N), C = this.C;
    for (const [l, t] of s.t.entries()) { const o = this.o[l], m = o.length; let c = 0; for (let b = 0; b < r * 3; b++) for (let i = 0, p = b * N; i < m; i++) { let v = RANG[t.charCodeAt(c++)]; if (v === 89) { v = RANG[t.charCodeAt(c)] * 8100 + RANG[t.charCodeAt(c + 1)] * 90 + RANG[t.charCodeAt(c + 2)] - 364500; c += 3 } else v -= 44; W[p + o[i]] = v * this.q[l] } yield }
    for (let b = 0; b < r * 3; b++) { inverse(W, b * N); yield }
    for (let k = 0; k < s.k; k++) for (let b = 0; b < r; b++) { const u = s.u[k * r + b] / 2e4; if (u) for (let d = 0; d < 3; d++) { const p = (b * 3 + d) * N, z = ((this.deb[n] + k) * 3 + d) * PT; for (let i = 0; i < N; i++) C[z + i] += u * W[p + i] } if (b === r - 1) yield } s.t = s.u = null; this.fait[n] = 1
  }
  /** Avance pendant deux millisecondes au plus ; faux quand tout est déplié. */
  suivant() { if (!this.cours) { const n = this.fait.indexOf(0); if (n < 0) return false; this.cours = { n, i: this._tranche(n) } } const h = performance.now() + 2; do if (this.cours.i.next().done) { this.cours = null; break } while (performance.now() < h); return true }
  /** Ajoute (ou pose) la position au paramètre s de la courbe, avec le poids g. */
  lit(X, s, g, pose, boucle) {
    const K = this.K, i = Math.floor(s), f = s - i, a = 1 - f, w = [a * a * a / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, f * f * f / 6], p = [0, 1, 2, 3].map(k => { const z = boucle ? mod(i - 1 + k, K) : borne(i - 1 + k, 0, K - 1); let n = 0; while (n < this.deb.length - 1 && this.deb[n + 1] <= z) n++; this.deplie(n); return z * 3 * PT });
    const C = this.C, [A, B, D, E] = p, u = w[0] * g, v = w[1] * g, x = w[2] * g, y = w[3] * g, M = 3 * PT; if (pose) for (let k = 0; k < M; k++) X[k] = C[A + k] * u + C[B + k] * v + C[D + k] * x + C[E + k] * y; else for (let k = 0; k < M; k++) X[k] += C[A + k] * u + C[B + k] * v + C[D + k] * x + C[E + k] * y
  }
  /** Paramètre de la courbe à l'instant t, lu dans la table. */
  param(t) { const T = this.j.tab, u = borne(t / this.j.duree) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(u)); return lerp(T[i], T[i + 1], u - i) }
}

// ------------------------------------------------------------------ nuanceurs
const TETE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;`;
const BRUIT = `float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*br(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.1;a*=.5;}return s;}
float ar(vec2 p){float s=0.,a=.55;for(int i=0;i<4;i++){float b=1.-abs(br(p)*2.-1.);s+=a*b*b;p=mat2(.8,.6,-.6,.8)*p*2.1+3.7;a*=.5;}return s;}`;
// surface lisse de la toile : grille de points de contrôle, bords exacts
const SURF = `uniform highp sampler2D uX;const float PAS=${PAS};
vec3 surf(vec2 g,out vec3 du,out vec3 dv){vec2 q=clamp(floor(g),vec2(0.),vec2(${NU - 2}.,${NV - 2}.)),f=g-q,a=1.-f;ivec2 i=ivec2(q);vec2 f2=f*f,f3=f2*f;
vec4 wx=vec4(a.x*a.x*a.x,3.*f3.x-6.*f2.x+4.,-3.*f3.x+3.*f2.x+3.*f.x+1.,f3.x)/6.,wy=vec4(a.y*a.y*a.y,3.*f3.y-6.*f2.y+4.,-3.*f3.y+3.*f2.y+3.*f.y+1.,f3.y)/6.,dx=vec4(-a.x*a.x,3.*f2.x-4.*f.x,-3.*f2.x+2.*f.x+1.,f2.x)*.5,dy=vec4(-a.y*a.y,3.*f2.y-4.*f.y,-3.*f2.y+2.*f.y+1.,f2.y)*.5;
vec3 p=vec3(0.);du=vec3(0.);dv=vec3(0.);for(int y=0;y<4;y++){vec3 r=vec3(0.),d=vec3(0.);for(int x=0;x<4;x++){vec3 t=texelFetch(uX,i+ivec2(x,y),0).xyz;r+=t*wx[x];d+=t*dx[x];}p+=r*wy[y];du+=d*wy[y];dv+=r*dy[y];}return p;}`;
const TERRAIN = `float terrain(vec2 p){return .030*sin(1.3*p.x+.7)*cos(1.7*p.y-.4)+.016*sin(2.9*p.x-1.1*p.y+2.)+.008*sin(6.1*p.x+4.3*p.y);}`;
// bosses : hauteur poussée sous la toile (r : au-dessus du sol, g : la bosse seule), en repère du sol
const BOSSE = TERRAIN + `uniform sampler2D uBos;vec2 sol(vec2 p){return vec2((p.x+3.2)/6.4,(p.y+3.4)/3.4);}
float leve(vec2 p,float y){vec2 b=texture(uBos,sol(p)).rg;if(b.g<.0004)return 0.;float q=max(y-terrain(p)-.016-(b.r-b.g),0.);return .135*(1.-exp(-b.g/.135))*exp(-q*15.);}`;
const VUE = `uniform mat4 uVP,uMod;uniform vec3 uPivot;uniform float uEcI;
vec4 ecran(vec3 s,float x){vec4 v=uVP*uMod*vec4(s,1.);if(x==1.)return v;vec4 w=uVP*uMod*vec4(uPivot+(s-uPivot)*x,1.);w.z=mix(v.z/v.w*w.w,w.z,smoothstep(.12,.5,uEcI));return w;}`;
const N_TOILE = ombre => TETE + SURF + BOSSE + (ombre ? 'uniform mat4 uVP;' : VUE) + `uniform vec4 uCh[${NCH}];uniform vec3 uCd[${NCH}];${ombre ? '' : 'out vec3 vS,vT;out vec2 vG;out float vY;'}
void main(){vec2 g=vec2(gl_VertexID%${'161'},gl_VertexID/161)*vec2(.6);vec3 du,dv,p=surf(g,du,dv);{float s=terrain(p.xz)+.016,q=p.y-s;p.y=s+.5*(q+sqrt(q*q+.00012));}${ombre ? '' : 'vY=p.y;vT=du;vG=g;'}{float b=leve(p.xz,p.y);vec3 n=normalize(cross(dv,du)+vec3(0.,1e-7,0.));if(b>0.)p.y+=b*smoothstep(.28,.72,abs(n.y));for(int i=0;i<${NCH};i++)if(uCh[i].w>.0005){vec2 q=(g-uCh[i].xy)*PAS/uCh[i].z;p+=uCd[i]*uCh[i].w*exp(-pow(dot(q,q)+(uCh[i].z<0.?.012:0.),uCh[i].z<0.?.66:1.35));}}${ombre ? 'gl_Position=uVP*vec4(p,1.);' : 'vS=p;gl_Position=ecran(p,1.);'}}`;
const VIDE = TETE + 'void main(){}', PLEIN = TETE + `void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,.99999,1.);}`;
// carte des normales et du creux de la toile, quatre points par maille
const F_NORM = TETE + SURF + `out vec4 o;void main(){vec2 g=min((gl_FragCoord.xy-.5)*.25,vec2(${NU - 1}.,${NV - 1}.)),q=min(floor(g),vec2(${NU - 2}.,${NV - 2}.)),f=g-q,a=1.-f,f2=f*f,f3=f2*f;ivec2 i=ivec2(q);
vec4 wx=vec4(a.x*a.x*a.x,3.*f3.x-6.*f2.x+4.,-3.*f3.x+3.*f2.x+3.*f.x+1.,f3.x)/6.,wy=vec4(a.y*a.y*a.y,3.*f3.y-6.*f2.y+4.,-3.*f3.y+3.*f2.y+3.*f.y+1.,f3.y)/6.,dx=vec4(-a.x*a.x,3.*f2.x-4.*f.x,-3.*f2.x+2.*f.x+1.,f2.x)*.5,dy=vec4(-a.y*a.y,3.*f2.y-4.*f.y,-3.*f2.y+2.*f.y+1.,f2.y)*.5,cx=vec4(a.x,3.*f.x-2.,1.-3.*f.x,f.x),cy=vec4(a.y,3.*f.y-2.,1.-3.*f.y,f.y);
vec3 u=vec3(0.),v=u,k=u,l=u;for(int y=0;y<4;y++){vec3 r=vec3(0.),d=r,c=r;for(int x=0;x<4;x++){vec3 t=texelFetch(uX,i+ivec2(x,y),0).xyz;r+=t*wx[x];d+=t*dx[x];c+=t*cx[x];}u+=d*wy[y];v+=r*dy[y];k+=c*wy[y];l+=r*cy[y];}
vec3 n=normalize(cross(v,u)+vec3(0,1e-7,0));float H=dot(k,n)/max(dot(u,u),1e-5)+dot(l,n)/max(dot(v,v),1e-5);o=vec4(n*.5+.5,H*.25+.5);}`;
// les vrais plis restent ; les petites fossettes des pans lisses (reste de compression) s'effacent
const F_LIS = TETE + `out vec4 o;uniform sampler2D uNb;void main(){vec2 T=vec2(385.,289.),c=gl_FragCoord.xy;vec4 z=texelFetch(uNb,ivec2(c),0),m=z*1.;vec3 a=z.xyz*2.-1.;float q=1.,v=0.;vec3 L[17];L[0]=a;vec3 s=a;for(int i=0;i<16;i++){float g=float(i)*.7854+(i>7?.3927:0.),r=i>7?11.:5.5,w=i>7?.42:.80;vec4 t=texture(uNb,(c+vec2(cos(g),sin(g))*r)/T);L[i+1]=t.xyz*2.-1.;s+=L[i+1]*w;m.w+=t.w*w;q+=w;}
s/=q;m.w/=q;for(int i=0;i<17;i++){vec3 d=L[i]-s;v+=dot(d,d);}v=sqrt(v/17.);float k=smoothstep(.11,.29,v);vec3 n=normalize(mix(normalize(s),a,k));o=vec4(n*.5+.5,mix(m.w,z.w,k));}`;
const LUMIERE = `uniform mat4 uPM[2];uniform vec3 uPP[2],uPD[2],uPC[2],uCiel,uBond,uCam;uniform sampler2DShadow uO0,uO1;uniform vec4 uVoile,uLant;uniform float uExpo,uAir,uMou;uniform vec2 uEcr;uniform vec3 uHaut,uBas;
const vec2 PO[7]=vec2[7](vec2(0.),vec2(.94,.10),vec2(.39,.86),vec2(-.55,.79),vec2(-.93,-.19),vec2(-.33,-.90),vec2(.56,-.78));
float om(sampler2DShadow s,vec3 c,float r){float v=0.;for(int i=0;i<7;i++)v+=texture(s,vec3(c.xy+PO[i]*r,c.z));return v/7.;}
vec3 pj(int k,vec3 p){vec4 q=uPM[k]*vec4(p,1.);return q.xyz/q.w*.5+.5;}
float cone(int k,vec3 d){return smoothstep(.72,.95,dot(d,uPD[k]));}
/** Lumière du projecteur k au point p (sans ombre) ; l : direction vers lui ; w : distance. */
vec3 feu(int k,vec3 p,out vec3 l,out float w){l=uPP[k]-p;w=length(l);l/=w;return uPC[k]*cone(k,-l)*17./(w*w+1.5);}
float ombre(int k,vec3 p,vec3 n,float recul){vec3 c=pj(k,p+n*.014);if(c.x<0.||c.y<0.||c.x>1.||c.y>1.)return 1.;c.z-=recul;return k==0?om(uO0,c,.0016):om(uO1,c,.0016);}
float ot(sampler2DShadow s,vec3 c){float v=0.;for(int i=0;i<7;i++)v+=texture(s,vec3(c.xy+PO[i]*.0036,c.z-.0006-.00055*float(i)));return v/7.;}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(d*d*3.1416);}
float reflet(vec3 N,vec3 W,vec3 l,float a){vec3 h=normalize(l+W);float nl=max(dot(N,l),0.),nv=max(dot(N,W),.04);return ggx(max(dot(N,h),0.),a)*.5/(mix(2.*nl*nv,nl+nv,a)+.02)*nl;}
float lu(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
/** Air éclairé entre l'œil et le point, lu dans le volume calculé une fois par image. */
uniform sampler2D uVol;uniform vec2 uZ;
vec3 tuile(float k,vec2 s){return texture(uVol,(vec2(mod(k,6.),floor(k/6.))*vec2(96.,60.)+s)/vec2(576.,240.)).rgb;}
vec3 air(vec3 p){if(uAir<.002)return vec3(0.);float D=length(p-uCam),u=clamp((D-uZ.x)/(uZ.y-uZ.x),0.,1.)*23.,k=min(floor(u),22.);vec2 s=clamp(gl_FragCoord.xy/uEcr,0.,1.)*vec2(95.,59.)+.5;return mix(tuile(k,s),tuile(k+1.,s),u-k)*min(1.,D/uZ.x)*uAir*smoothstep(.99,.58,gl_FragCoord.y/uEcr.y);}
vec4 fin(vec3 c,vec3 p){c=(c+air(p))*uExpo;return vec4(mix(c,uVoile.rgb,uVoile.a),1.);}`;
// matière de la toile, peinte une fois au chargement : relief fin (normale), usure, coutures, ourlet, renforts
const F_ETOFFE = TETE + BRUIT + `layout(location=0) out vec4 o;layout(location=1) out vec4 c;const vec2 T=vec2(5.808,4.356);uniform vec2 uRes;
float bord(vec2 m){vec2 d=min(m,T-m);return min(d.x,d.y);}
float pli(float x,float g,float n){float k=floor(x/.726+.5),d=x-k*.726;float s=mod(k,2.)*2.-1.;float f=.35+.65*br(vec2(n*2.1+k*7.3,k*3.1+g));d+=.004*(br(vec2(n*9.,k+g*5.))-.5);return s*f*(.0034*exp(-d*d/.00022)+.0022*exp(-abs(d)/.055));}
vec3 oeil(vec2 m){vec2 d=min(m,T-m);bool h=d.y<d.x;float a=h?m.x:m.y,k=floor(a/.726+.5)*.726;vec2 c=h?vec2(k,m.y<T.y*.5?.0:T.y):vec2(m.x<T.x*.5?0.:T.x,k);vec2 q=m-c;return vec3(q,length(q));}
float piq(float d,float s){return smoothstep(.0035,.0012,abs(d))*smoothstep(.15,.42,abs(fract(s/.013)-.5));}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 facette(vec2 p,float w,out float ar){p+=.55*vec2(br(p*.6+3.),br(p*.6+19.));vec2 i=floor(p),f=fract(p),s1=vec2(0.),s2=vec2(0.);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=vec2(x,y),q=h22(i+c),d=c+q-f;float l=length(d*vec2(1.,.8+.5*q.x));vec2 z=h22(i+c+71.)*2.-1.;if(l<a){b=a;s2=s1;a=l;s1=z;}else if(l<b){b=l;s2=z;}}float k=smoothstep(0.,w,b-a);ar=1.-smoothstep(0.,w*.4,b-a);return mix((s1+s2)*.5,s1,k);}
float relief(vec2 m,out float us,out float co,out float re){float n=fb(m*1.1+3.),b=bord(m);vec3 e=oeil(m);
float h=pli(m.x,.0,m.y)+pli(m.y,5.,m.x);us=clamp(abs(h)*190.,0.,1.);
h+=.0100*fb(m*1.25+9.)+.0030*ar(m*3.1+vec2(fb(m*2.),0.))*(.35+n);float g=ar(m*7.7+4.);h+=.00115*g*(.3+1.1*n);us=max(us,smoothstep(.62,.95,g)*n);
h+=.00055*ar(m*vec2(17.,21.)+2.);h+=.00009*(sin(m.x*698.)*sin(m.y*698.));vec2 t=abs(fract(m/.0484)-.5);h+=.00016*smoothstep(.46,.49,max(t.x,t.y));
float an=atan(e.y,e.x);h+=.0030*(br(vec2(an*5.+e.z*3.,floor(m.x+m.y)))-.5)*exp(-e.z/.17)*smoothstep(.03,.07,e.z);
float ou=smoothstep(.0565,.0525,b);float pa=smoothstep(.088,.080,max(abs(e.x),abs(e.y)))*step(e.z,.13);vec2 q=min(m,T-m);float tr=smoothstep(.34,.33,q.x+q.y);float s1=abs(m.x-1.936),s2=abs(m.x-3.872),sm=smoothstep(.020,.017,min(s1,s2));
re=max(max(ou,pa),max(tr,sm));h+=.0016*ou+.0012*pa+.0011*tr+.0012*sm;
float l=abs(e.x)>abs(e.y)?m.y:m.x;co=max(piq(b-.048,b==min(m.x,T.x-m.x)?m.y:m.x),piq(b-.010,b==min(m.x,T.x-m.x)?m.y:m.x));co=max(co,piq(min(s1,s2)-.013,m.y));co=max(co,piq(max(abs(e.x),abs(e.y))-.072,l)*step(e.z,.12));co=max(co,piq((q.x+q.y-.315)*.707,(m.x-m.y)));h-=.0010*co;
us=max(us*.8,.5*smoothstep(.006,.0,b));return h;}
void main(){vec2 m=gl_FragCoord.xy/uRes*T;float u,k,r,z;float e=.0016;float h=relief(m,u,k,r),hx=relief(m+vec2(e,0),z,z,z),hy=relief(m+vec2(0,e),z,z,z);vec2 g=-vec2(hx-h,hy-h)/e;float f1,f2,f3,zo=smoothstep(.30,.72,fb(m*.9+21.));vec2 q1=facette(m*4.6,.22,f1),q2=facette(m*10.+5.,.16,f2),q3=facette(m*24.+9.,.18,f3);g+=q1*.018+q2*(.012+.030*zo)+q3*(.010+.034*zo);u=max(u,(f2*.30+f3*.22)*zo);
float sa=smoothstep(.42,.86,fb(m*1.3+11.))*.42+smoothstep(.52,.86,fb(m*5.+1.))*.22;sa=max(sa,smoothstep(.42,.0,bord(m))*(.30+.70*fb(m*5.+5.))*.85);float gr=br(m*90.)*.5+br(m*230.)*.5;
vec3 a=mix(vec3(.0100,.112,.058),vec3(.0170,.158,.080),smoothstep(.25,.75,fb(m*.8)));vec2 tr2=abs(fract(m/.0121)-.5);a*=.84+.30*gr;a*=1.-.16*smoothstep(.36,.48,max(tr2.x,tr2.y));a=mix(a,vec3(.110,.270,.180),clamp(u,0.,1.)*.36*(.5+gr));a*=mix(1.,.80,r);a=mix(a,vec3(.56,.47,.26),k*.8);float tn=sa*(.45+.55*gr);a=mix(a,vec3(.185,.140,.085),tn*.40);
o=vec4(clamp(g*1.35,-1.,1.)*.5+.5,clamp(.5+(h-.006)*60.,0.,1.),clamp(.34+.40*tn+.10*u+.08*r+.12*(gr-.5)+.3*k,0.,1.));c=vec4(sqrt(clamp(a,0.,1.)),tn);}`;
// terre de près : motif répété, grains et petits cailloux
const F_GRAIN = TETE + BRUIT + `out vec4 o;const float P=24.;vec2 h2(vec2 p){p=mod(p,P);return vec2(h1(p+.5),h1(p+17.3));}float hp(vec2 p,float n){return h1(mod(p,n)+n);}
float bp(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hp(i,n),hp(i+vec2(1,0),n),f.x),mix(hp(i+vec2(0,1),n),hp(i+1.,n),f.x),f.y);}
float H(vec2 u,out float t){vec2 p=u*P,i=floor(p),f=fract(p);float h=0.;t=.5;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y),r=h2(c);float s=.10+.36*fract(r.x*7.7+r.y*3.1)*fract(r.x*13.1);vec2 d=vec2(x,y)+r-f;d*=mat2(.9,.44,-.44,.9);d.x*=.75+.5*r.y;float l=1.-dot(d,d)/(s*s);if(l>0.){float z=sqrt(l)*s*.5;if(z>h){h=z;t=.25+.75*fract(r.x*41.);}}}
return h+.16*bp(u*48.,48.)+.10*bp(u*96.,96.)+.06*bp(u*192.,192.)+.22*bp(u*12.,12.);}
void main(){vec2 u=gl_FragCoord.xy/512.;float t,z,h=H(u,t),e=1./512.,x=H(u+vec2(e,0),z),y=H(u+vec2(0,e),z);vec2 g=-vec2(x-h,y-h)*7.;o=vec4(clamp(g,-1.,1.)*.5+.5,t,clamp(h,0.,1.));}`;
const F_TOILE = TETE + BOSSE + LUMIERE + `in vec3 vS,vT;in vec2 vG;in float vY;out vec4 o;uniform sampler2D uNm,uDn,uDc;uniform float uT,uFr,uEnv;uniform vec4 uCh[${NCH}];uniform vec3 uCd[${NCH}];
void main(){vec4 q=texture(uNm,(vG*4.+.5)/vec2(385.,289.));vec3 N=normalize(q.xyz*2.-1.),W=normalize(uCam-vS);float H=(q.w-.5)*4.;
if(N.y>.28){float e=.009;vec2 p=vS.xz,s=-N.xz/N.y;float a=leve(p,vY),x=leve(p+vec2(e,0),vY+s.x*e),z=leve(p+vec2(0,e),vY+s.y*e);if(a+x+z>0.){float w=smoothstep(.28,.72,N.y);N=normalize(vec3(-s.x-(x-a)/e*w,1.,-s.y-(z-a)/e*w));}}
for(int i=0;i<${NCH};i++)if(uCh[i].w>.0005){float r=abs(uCh[i].z),m=uCh[i].z<0.?.66:1.35;vec2 q=(vG-uCh[i].xy)*PAS_/r;float a=dot(q,q)+(m<1.?.012:1e-4);if(a<(m<1.?18.:5.)){vec3 t=normalize(vT-N*dot(vT,N)),b=-cross(N,t);vec2 z=q*(2.*m*pow(a,m-1.)*uCh[i].w*exp(-pow(a,m))/r);N=normalize(N+cross(uCd[i],b)*z.x+cross(t,uCd[i])*z.y);}}
float env=gl_FrontFacing?1.:-1.;N*=env;{float q=dot(N,W);if(q<.03)N=normalize(N+W*(.03-q));}vec3 G=N;vec3 T=normalize(vT-N*dot(vT,N)),B=normalize(cross(N,T))*-env;vec2 uv=vG/vec2(96.,72.);vec4 d=texture(uDn,uv),k=texture(uDc,uv);float sol0=max(vS.y-terrain(vS.xz),0.),plat=smoothstep(.12,.02,sol0)*smoothstep(.90,.985,N.y);vec2 g=(d.xy*2.-1.)*(1.+.8*smoothstep(.4,3.,abs(H))+1.6*plat);
if(uFr>0.){vec2 m=vG*PAS_;float a=m.x*5.1+m.y*2.3-uT*3.1,b=m.x*-3.7+m.y*6.9-uT*4.3+1.7*sin(m.x*1.9+uT);g+=uFr*vec2(cos(a)*.6+cos(b)*-.4,cos(a)*.3+cos(b)*.7)*(.35+.65*smoothstep(.12,.6,vS.y-terrain(vS.xz)));}
N=normalize(N+(T*g.x+B*g.y)*env);vec3 alb=k.rgb*k.rgb;float ru=d.a,co=env<0.?mix(1.,smoothstep(42.,30.,length(vG-vec2(96.,72.))),uEnv):0.;alb=mix(alb,mix(alb*.55,mix(vec3(.155,.085,.045),vec3(.20,.12,.07),d.b),uEnv),co);ru=mix(ru,.62,co);
float cr=smoothstep(.45,3.4,H),bo=smoothstep(.5,3.2,-H);alb=mix(alb,vec3(.16,.115,.07),cr*.10*step(0.,env));alb*=1.+.40*bo;ru=clamp(ru-.06*bo,.2,1.);ru=mix(ru,ru*.55,uMou);alb*=1.-.28*uMou;
{float po=smoothstep(.35,.98,G.y)*(.35+.65*k.a)*step(0.,env)*(1.-uMou);po=max(po,plat*(.55+.45*k.a)*(1.-.8*uMou));alb=mix(alb,vec3(.20,.165,.115),(.16+.16*plat)*po);ru=mix(ru,.85,(.35+.45*plat)*po);}float oc=(1.-.55*cr)*mix(.55,1.,d.b);float ha=max(vS.y-terrain(vS.xz),0.);oc*=mix(mix(.62,1.,smoothstep(0.,.30,ha+max(G.y,0.)*.4)),.22,co);
float nv=max(dot(N,W),0.);vec3 R=reflect(-W,N);vec3 E=mix(uBond,uCiel,N.y*.5+.5)*oc*(.45+1.05*nv*nv)+(uPC[0]+uPC[1])*(.045+.55*uAir)*(.62-.38*N.y)*(.25+nv*nv)*mix(oc,1.,.35)*step(0.,env),dif=vec3(0.),spe=vec3(0.);float a2=ru*ru;
for(int i=0;i<2;i++){vec3 l;float w;vec3 c=feu(i,vS,l,w);float gl=dot(G,l);if(gl>-.05){float s=ombre(i,vS,G,.00006)*smoothstep(-.05,.10,gl);if(s>0.){c*=s;float nl=max(dot(N,l),0.);dif+=c*mix(nl,sqrt(nl)*nl,.3);spe+=c*(reflet(N,W,l,min(a2+.045,1.))*.036+reflet(N,W,l,.46)*.034)*(1.-.75*k.a);}}
else if(env>0.){vec3 z=pj(i,vS);float s=i==0?ot(uO0,z):ot(uO1,z);float tr=smoothstep(.0,.55,-gl);dif+=c*s*tr*vec3(.55,1.15,.66)*.50;}
else{float s=ombre(i,vS,G,.00006);dif+=c*s*max(-gl,0.)*.0;}}
if(env<0.&&uLant.w>0.){vec3 l=vec3(uLant.xyz)-vS;float w=dot(l,l);dif+=vec3(1.,.46,.13)*uLant.w*max(dot(N,l/sqrt(w)),0.)*2.2/(w+.30);}
float F=.04+.96*pow(1.-nv,5.);vec3 ci=mix(uBond*.5,uCiel,smoothstep(-.60,.95,R.y))*oc;vec3 c=alb*(E+dif)+spe*6.2832*.5+ci*F*(1.-.65*ru)*.55;o=fin(c,vS);}`;
const F_SOL = TETE + TERRAIN + LUMIERE + `in vec3 vS;in vec2 vU;out vec4 o;uniform sampler2D uTex,uGrain,uDes;uniform float uLmax;
vec4 doux(vec2 u,int l){vec2 T=vec2(textureSize(uDes,l)),p=u*T-.5,i=floor(p),f=p-i,a=1.-f,w0=a*a*a/6.,w1=(3.*f*f*f-6.*f*f+4.)/6.,w3=f*f*f/6.,s0=w0+w1,s1=1.-s0,m=(i-.5+w1/s0)/T,n=(i+1.5+w3/s1)/T;float L=float(l);return s0.y*(s0.x*textureLod(uDes,m,L)+s1.x*textureLod(uDes,vec2(n.x,m.y),L))+s1.y*(s0.x*textureLod(uDes,vec2(m.x,n.y),L)+s1.x*textureLod(uDes,n,L));}
void main(){vec3 t=texture(uTex,vU).rgb;vec3 a=t*t*uLmax;vec2 p=vS.xz;float e=.02;vec2 s=vec2(terrain(p+vec2(e,0))-terrain(p),terrain(p+vec2(0,e))-terrain(p))/e;
vec4 g=texture(uGrain,p*.93),k=texture(uGrain,p.yx*vec2(.31,-.31)+.3);vec2 n=(g.xy*2.-1.)*.55+(k.xy*2.-1.)*.5;a*=.55+.62*g.b+.30*(g.a-.35);a*=.75+.5*k.a;
vec3 N=normalize(vec3(-s.x+n.x,1.,-s.y+n.y)),W=normalize(uCam-vS);vec2 u=vec2((p.x+4.)/8.,(p.y+5.)/5.);vec4 d0=doux(u,0),d1=doux(u,2),d2=textureLod(uDes,u,3.6);
float oc=(1.-.80*max(d1.r,d0.r*.8))*(1.-.55*d2.g)*mix(1.,.30,d0.g);float mo=uMou*smoothstep(.62,.30,g.a*.6+k.a*.5);a*=1.-.45*uMou;
vec3 E=uCiel*oc*N.y,sp=vec3(0.);float ab=1.-smoothstep(.30,.75,d0.g);for(int i=0;i<2;i++){vec3 l;float w;vec3 c=feu(i,vS,l,w);c*=ombre(i,vS,vec3(0.,1.,0.),.00005)*ab;E+=c*max(dot(N,l),0.);sp+=c*reflet(normalize(mix(N,vec3(0,1,0),mo*.85)),W,l,mix(.55,.10,mo))*mix(.03,.12,mo);}
E+=vec3(1.,.44,.12)*(1.-exp(-d1.b*2.6))*1.7;if(uLant.w>0.){vec3 l=uLant.xyz+vec3(0.,.30,0.)-vS;float w=dot(l,l);E+=vec3(1.,.46,.13)*uLant.w*d0.g*max(l.y/sqrt(w),0.)*3.4/(w+.35);}
float F=.03+.97*pow(1.-max(dot(vec3(0,1,0),W),0.),5.);vec3 c=a*E+sp*3.1416+uCiel*F*mo*.55*oc;o=fin(c,vS);}`;
const F_CUIT = TETE + BRUIT + LUMIERE + `centroid in vec3 vC,vL,vN,vS;in vec4 vX;out vec4 o;uniform sampler2D uGrain;uniform float uLmax;
void main(){vec3 N=normalize(vN),W=normalize(uCam-vS);if(dot(N,W)<0.)N=-N;float a=floor(vX.x*255.+.5);vec3 c=vC;float me=step(127.5,a),ru=.75,co=0.,sf=.04;vec3 A=vX.z>.5?mix(uBond,uCiel,N.y*.5+.5)*vL.r:vL*vL*uLmax*uCiel;
if(a>19.5&&a<22.5){vec3 q=a<20.5?vS:a<21.5?vS.zyx:vS.yxz;float r=h1(floor(q.yz*vec2(3.4,2.))+.5);float w=fb(vec2(q.x*1.6+r*9.,(q.y+q.z)*13.)),f=br(vec2(q.x*5.+r*31.,(q.y*1.3+q.z)*120.)+w*7.),v=.5+.5*sin((q.y+q.z*.8)*85.+w*16.+q.x*.8);c*=.62+.36*w+.22*f+.20*v;float no=length((fract(vec2(q.x*1.35+r,q.y*3.6+r*5.))-.5)*vec2(3.2,1.));c*=mix(.42,1.,smoothstep(.05,.13,no));c=mix(c,c*vec3(.55,.45,.36),smoothstep(.55,.85,fb(q.xy*3.+7.))*.6);N=normalize(N+(vec3(f)-.5)*vec3(.10,.22,.10));ru=.62;}
else if(a>23.5&&a<24.5){vec2 q=vec2(vS.x+vS.z,vS.y+vS.x*.2)*210.;float t=sin(q.x)*sin(q.y);c*=.8+.25*t*.5+.3*br(vS.xz*14.);N=normalize(N+vec3(cos(q.x),cos(q.y),sin(q.x))*.10);ru=.9;}
else if(a>25.5&&a<26.5){float t=sin((vS.x*1.3+vS.y*2.+vS.z)*190.);c*=.72+.4*t*.5+.2;N=normalize(N+t*.3*vec3(.5,.4,.5));ru=.9;}
else if(me<.5){ru=mix(.80,.14,clamp(a/90.,0.,1.));float s=texture(uGrain,vS.xz*1.7+vS.y).b;c*=.86+.26*s;ru+=.12*(s-.5);c=mix(c,vec3(.16,.11,.07),.35*smoothstep(.25,.0,vS.y+.05)*texture(uGrain,vS.xy*.9+vS.z).a);}
else{ru=mix(.62,.16,(a-128.)/60.);sf=1.;float s=texture(uGrain,vS.xy*2.3+vS.z).b;ru=clamp(ru+.25*(s-.5),.1,1.);c*=.8+.3*s;}
ru=mix(ru,ru*.6,uMou);vec3 E=A,sp=vec3(0.);for(int i=0;i<2;i++){vec3 l;float w;vec3 f=feu(i,vS,l,w);float nl=dot(N,l);if(nl>0.){f*=ombre(i,vS,N,.00006);E+=f*nl;sp+=f*reflet(N,W,l,ru*ru+.02);}}
float nv=max(dot(N,W),0.),F=sf>.5?1.:.04+.96*pow(1.-nv,5.);vec3 R=reflect(-W,N),ci=mix(uBond*.6,uCiel*1.2,smoothstep(-.3,.5,R.y))*clamp(lu(A)/max(lu(uCiel),.01),0.,1.);
vec3 z=me>.5?c*(ci*.9+sp*3.1416*.55+E*.10):c*E+sp*3.1416*.045+ci*F*(1.-ru)*.7;z=mix(z,vC,step(.004,vX.y))+vC*vX.y*pow(1.-uVoile.a,3.);o=fin(z,vS);}`;
// sol lointain : il porte la lumière des projecteurs puis se perd dans la couleur du ciel
const N_LOIN = TETE + VUE + `out vec3 vS;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vS=vec3(p.x*34.,-.515,p.y*34.-2.4);gl_Position=ecran(vS,1.);}`;
const F_LOIN = TETE + LUMIERE + `in vec3 vS;out vec4 o;uniform sampler2D uGrain;uniform float uPage;
void main(){vec2 p=vS.xz;float r=length((p-vec2(0.,-2.4))*vec2(.92,1.1));float v=smoothstep(4.0,10.5,r);vec4 g=texture(uGrain,p*.55),k=texture(uGrain,p.yx*.13);vec3 a=vec3(.145,.100,.064)*(.5+.7*g.b)*(.55+.9*k.a);vec3 N=normalize(vec3((g.xy*2.-1.)*.5+(k.xy*2.-1.)*.35,1.).xzy),W=normalize(uCam-vS);float mo=uMou*smoothstep(.55,.25,k.a);
vec2 q=abs(p-vec2(0.,-2.5))-vec2(4.03,2.53);float d=length(max(q,0.));vec3 E=uCiel*(1.-.75*exp(-d*2.2)),sp=vec3(0.);for(int i=0;i<2;i++){vec3 l;float w;vec3 c=feu(i,vS,l,w);c*=ombre(i,vS,vec3(0,1,0),.0001);E+=c*max(dot(N,l),0.)*mix(1.3,.55,uMou);sp+=c*reflet(normalize(mix(N,vec3(0,1,0),mo*.9)),W,l,mix(.6,.20,mo))*mix(.03,.06,mo);}
vec3 ciel=mix(uBas,uHaut,smoothstep(0.,1.,gl_FragCoord.y/uEcr.y));vec3 c=a*E+sp*3.1416+uCiel*mo*.12;c=mix(c,ciel*.62,smoothstep(.10,.45,lu(ciel))*.62);o=fin(c,vS)*(1.-v)*uPage;}`;
// cordes et élastiques : une ligne de la texture par brin
const N_CORDE = ombre => TETE + (ombre ? 'uniform mat4 uVP;' : VUE) + `uniform highp sampler2D uCo;${ombre ? '' : 'out vec3 vS,vN;out vec3 vK;flat out int vI;'}
vec3 pt(int k,int r){return texelFetch(uCo,ivec2(clamp(k,0,${CN - 1}),r),0).xyz;}
void main(){int S=gl_VertexID%${(CN - 1) * 2 + 1},A=gl_VertexID/${(CN - 1) * 2 + 1};float s=float(S)*.5;int i=min(int(s),${CN - 2});float f=s-float(i);vec3 a=pt(i-1,gl_InstanceID),b=pt(i,gl_InstanceID),c=pt(i+1,gl_InstanceID),d=pt(i+2,gl_InstanceID);vec3 m=(c-a)*.5,n=(d-b)*.5;float f2=f*f,f3=f2*f;vec3 p=b*(2.*f3-3.*f2+1.)+m*(f3-2.*f2+f)+c*(3.*f2-2.*f3)+n*(f3-f2),t=normalize(b*(6.*f2-6.*f)+m*(3.*f2-4.*f+1.)+c*(6.*f-6.*f2)+n*(3.*f2-2.*f)+vec3(1e-6,0,0));
float r=texelFetch(uCo,ivec2(0,gl_InstanceID),0).w,L=texelFetch(uCo,ivec2(1,gl_InstanceID),0).w;vec3 x=normalize(cross(t,abs(t.y)<.95?vec3(0,1,0):vec3(1,0,0))),y=cross(x,t);float g=float(A)*${(Math.PI * 2 / 5).toFixed(6)};vec3 e=x*cos(g)+y*sin(g);p+=e*r;${ombre ? 'gl_Position=uVP*vec4(p,1.);' : 'vS=p;vN=e;vK=vec3(s/' + (CN - 1) + '.*L,float(A)/5.,r);vI=gl_InstanceID;gl_Position=ecran(p,1.);'}}`;
const F_CORDE = TETE + LUMIERE + `in vec3 vS,vN,vK;flat in int vI;out vec4 o;uniform highp sampler2D uCo;void main(){float el=texelFetch(uCo,ivec2(2,vI),0).w;vec3 N=normalize(vN),W=normalize(uCam-vS);float s=vK.x,t=sin((s/vK.z*1.15+vK.y*6.2832)*(el>.5?3.:2.));vec3 c=el>.5?mix(vec3(.022,.024,.028),vec3(.80,.21,.03),step(.80,fract(s*17.+vK.y*2.))):vec3(.50,.385,.215);c*=.72+.34*t;N=normalize(N+t*.35*normalize(cross(N,vec3(.3,1.,.2))));vec3 E=mix(uBond,uCiel,N.y*.5+.5)*.8,sp=vec3(0.);for(int i=0;i<2;i++){vec3 l;float w;vec3 f=feu(i,vS,l,w);float nl=max(dot(N,l),0.);f*=ombre(i,vS,vec3(0.),.0002);E+=f*(nl*.85+.15);sp+=f*reflet(N,W,l,.5);}o=fin(c*E+sp*.10,vS);}`;
// fanions : unis ; enroulés autour de la hampe, puis déroulés au vent
const N_FAN = ombre => TETE + (ombre ? 'uniform mat4 uVP;' : VUE) + `uniform vec4 uHb[${NF}],uHa[${NF}],uHv[${NF}];uniform float uT;${ombre ? '' : 'out vec3 vS,vN,vC;out vec2 vU;uniform vec3 uFc[' + NF + '];'}
vec3 lieu(vec2 q,int k){vec3 A=uHa[k].xyz,B=uHb[k].xyz;float ou=uHb[k].w,fo=uHa[k].w,ph=float(k)*2.4,L=1.02,s=q.x*L,li=L*(1.-ou);vec3 V=normalize(uHv[k].xyz-A*dot(uHv[k].xyz,A)),n=cross(A,V);vec3 o=B+A*(1.80+q.y*.64);float r=.024+.0022*s*30.*(1.-ou);
if(s<li){float a=(li-s)/.034;return o+(V*sin(-a)+n*cos(a))*(r+.010*s/L);}float d=s-li,x=d/L;float w=uT*uHv[k].w+ph;vec3 p=o+n*r+V*d*(1.-.10*fo*x);p+=n*(fo*x*(.085*sin(x*7.2-w*6.1)+.040*sin(x*13.-w*9.7+q.y*2.))+(1.-fo)*.05*sin(x*8.+ph)*x);p.y-=(1.-fo)*d*(.52+.25*q.y)+fo*x*x*.05;p-=V*(1.-fo)*d*.42;p.y+=fo*x*.018*sin(x*9.-w*7.);return p;}
void main(){int W=17;vec2 q=vec2(gl_VertexID%W,gl_VertexID/W)/vec2(16.,7.);int k=gl_InstanceID;vec3 p=lieu(q,k);${ombre ? 'gl_Position=uVP*vec4(p,1.);' : 'vec3 a=lieu(q+vec2(.02,0),k)-lieu(q-vec2(.02,0),k),b=lieu(q+vec2(0,.03),k)-lieu(q-vec2(0,.03),k);vN=normalize(cross(a,b)+1e-6);vS=p;vU=q;vC=uFc[k];gl_Position=ecran(p,1.);'}}`;
const F_FAN = TETE + LUMIERE + `in vec3 vS,vN,vC;in vec2 vU;out vec4 o;void main(){vec3 N=normalize(vN),W=normalize(uCam-vS);if(dot(N,W)<0.)N=-N;vec2 h=vec2(min(vU.x,1.-vU.x)*1.02,min(vU.y,1.-vU.y)*.64);float b=min(h.x,h.y),t=sin(vU.x*760.)*sin(vU.y*480.)*smoothstep(.0035,.0012,fwidth(vU.x));vec3 c=vC*(.93+.07*t)*mix(.80,1.,smoothstep(.014,.017,b));vec3 E=mix(uBond,uCiel,N.y*.5+.5)*1.25+(uPC[0]+uPC[1])*.085*(.35+.65*max(dot(N,W),0.)),sp=vec3(0.);for(int i=0;i<2;i++){vec3 l;float w;vec3 f=feu(i,vS,l,w);float nl=dot(N,l),s=ombre(i,vS,nl>0.?N:-N,.0002);E+=f*s*(max(nl,0.)+max(-nl,0.)*.55);sp+=f*s*reflet(N,W,l,.45);}o=fin(c*E+sp*.05,vS);}`;
// bosses qui roulent sous la toile (carte de hauteur) ; toile et fuites de lanterne vues de dessus
const N_BOS = TETE + TERRAIN + `layout(location=0) in vec4 aB;out vec2 vU,vV;out vec2 vP;flat out float vH;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=c;float a=float(gl_InstanceID)*2.4,k=cos(a),z=sin(a),y=1.+.38*fract(float(gl_InstanceID)*.618);vV=mat2(k,z,-z,k)*c*vec2(1.,y);vH=aB.w;vP=aB.xy+c*aB.z;gl_Position=vec4(vP.x/3.2,(vP.y+1.7)/1.7,0.,1.);}`;
const F_BOS = TETE + `in vec2 vU,vP,vV;flat in float vH;out vec4 o;void main(){float d=dot(vU,vU);if(d>1.||vH<=0.)discard;vec2 q=vV;d=dot(q,q);if(d>1.)discard;float b=vH*exp(-d*3.9)*smoothstep(1.,.45,d),t=0.;o=vec4(b+t,b,0.,1.);}`;
const N_TAL = TETE + `out vec2 vP;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=vec2(c.x*3.2,c.y*1.7-1.7);gl_Position=vec4(c,0.,1.);}`;
const F_TAL = TETE + `in vec2 vP;out vec4 o;uniform vec4 uTa[2];uniform vec4 uTb;void main(){float t=0.;for(int i=0;i<2;i++){vec2 q=(vP-uTa[i].xy)/uTa[i].zw;t=max(t,(i==0?uTb.x:uTb.y)*exp(-dot(q,q)*1.6));}o=vec4(t,0.,0.,1.);}`;
const N_DES = TETE + SURF + TERRAIN + `out float vY;void main(){vec2 g=vec2(gl_VertexID%161,gl_VertexID/161)*.6;vec3 a,b,p=surf(g,a,b);vY=p.y-terrain(p.xz);gl_Position=vec4(p.x/4.,(p.z+2.5)/2.5,0.,1.);}`;
const F_DES = TETE + `in float vY;out vec4 o;void main(){o=vec4(exp(-max(vY-.016,0.)*2.6),1.,0.,1.);}`;
const N_FUI = TETE + `layout(location=0) in vec4 aB;out vec2 vU;flat out float vF;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=c;vF=aB.w;gl_Position=vec4((aB.x+c.x*aB.z)/4.,(aB.y+c.y*aB.z+2.5)/2.5,0.,1.);}`;
const F_FUI = TETE + `in vec2 vU;flat in float vF;out vec4 o;void main(){float d=dot(vU,vU);if(d>1.||vF<=0.)discard;float k=1.-d;o=vec4(0.,0.,vF*k*k*k,0.);}`;
// poussière : bouffées éclairées par les projecteurs ; pluie : traits qui se changent en gouttes quand le temps s'arrête
const N_POU = TETE + LUMIERE.replace(/float ign[^\n]*\n[\s\S]*$/, '') + `layout(location=0) in vec4 aB;layout(location=1) in vec4 aC;uniform mat4 uVP,uMod;uniform vec3 uXx,uYy;out vec2 vU;out vec2 vV;out vec4 vC;out float vH;
void main(){vec2 c=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*.92;vU=c;vH=(aB.y+(uXx.y*c.x+uYy.y*c.y)*aB.w)/(.05+.45*aB.w);float s=sin(aC.y),k=cos(aC.y);vV=mat2(k,s,-s,k)*c*(.10+.16*sqrt(aB.w))+vec2(aC.z,aC.z*7.3);vec3 E=mix(uBond,uCiel,.75)*.85,W=normalize(uCam-aB.xyz);for(int i=0;i<2;i++){vec3 l;float w;vec3 f=feu(i,aB.xyz,l,w);vec3 q=pj(i,aB.xyz);q.z-=.0003;float o=i==0?textureLod(uO0,q,0.):textureLod(uO1,q,0.);float g=max(-dot(l,W),0.);E+=f*o*(.30+1.1*g*g*g);}vC=vec4(E*vec3(.62,.50,.37),aC.x);vec4 p=uMod*vec4(aB.xyz,1.);p.xyz+=(uXx*c.x+uYy*c.y)*aB.w;gl_Position=uVP*p;}`;
const F_POU = TETE + `in vec2 vU,vV;in vec4 vC;in float vH;out vec4 o;uniform sampler2D uGrain;uniform float uExpo,uPart;void main(){float d=dot(vU,vU);if(d>1.)discard;float n=textureLod(uGrain,vV,4.).a*.62+textureLod(uGrain,vV*2.7+.4,3.).a*.38,k=1.-sqrt(d);float a=smoothstep(.12,.95,k*1.15+(n-.42)*1.5)*smoothstep(0.,.35,k)*smoothstep(0.,1.,vH)*vC.a*uPart;o=vec4(vC.rgb*uExpo*a,a);}`;
const N_PLU = TETE + LUMIERE.replace(/float ign[^\n]*\n[\s\S]*$/, '') + `layout(location=0) in vec4 aB;uniform mat4 uVP,uMod;uniform vec3 uXx;uniform float uChute,uLong,uForce,uGr;uniform vec3 uVe;out vec2 vU;out vec4 vC;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=c;float H=5.2,y=mod(aB.y*H-uChute*(.85+.3*aB.w),H);vec3 b=vec3(aB.x,y-.45,aB.z);b.xz+=uVe.xz*(H-y)/7.;vec3 d=normalize(vec3(uVe.x,-7.,uVe.z));vec4 p=uMod*vec4(b,1.);vec3 v=mat3(uMod)*d;vec3 E=uCiel*.10;for(int i=0;i<2;i++){vec3 l;float w;vec3 f=feu(i,b,l,w);vec3 q=pj(i,b);q.z-=.0002;float o=i==0?textureLod(uO0,q,0.):textureLod(uO1,q,0.);float g=max(-dot(l,normalize(uCam-b)),0.);E+=f*o*(.05+1.5*pow(g,5.));}
float r=.0052*(.7+.6*aB.w);p.xyz+=normalize(cross(v,normalize(uXx)*.0+vec3(0.,0.,1.)+1e-4))*c.x*r-v*c.y*max(uLong*(.7+.6*aB.w),r*1.6);vC=vec4(E,uForce);gl_Position=uVP*p;}`;
const F_PLU = TETE + `in vec2 vU;in vec4 vC;out vec4 o;uniform float uExpo,uPart;void main(){float d=dot(vU,vU);if(d>1.)discard;float a=(1.-d)*vC.a*uPart;o=vec4(vC.rgb*uExpo*a*(1.+1.6*smoothstep(.5,.0,length(vU-vec2(-.2,-.3)))),a*.18);}`;
const F_AIR = TETE + LUMIERE + `out vec4 o;uniform mat4 uInv;uniform float uPart;void main(){vec4 q=uInv*vec4(gl_FragCoord.xy/uEcr*2.-1.,1.,1.);vec3 p=q.xyz/q.w;vec3 c=air(uCam+normalize(p-uCam)*30.);o=vec4(c*uExpo*uPart,0.);}`;

const TALUS = [.42, -1.50, 1.15, .70, .52, -2.05, .9, .5];
// air éclairé : chaque tranche garde la lumière reçue entre l'œil et sa distance ; entre deux tranches, la décroissance autour du projecteur est intégrée exactement
const F_VOL = TETE + LUMIERE + `out vec4 o;uniform mat4 uInv;void main(){vec2 g=gl_FragCoord.xy-.5,c=floor((g+.5)/vec2(96.,60.)),uv=(g-c*vec2(96.,60.))/vec2(95.,59.);int K=int(c.x+c.y*6.);vec4 q4=uInv*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(q4.xyz/q4.w-uCam),s=vec3(0.);float pa=(uZ.y-uZ.x)/23.;
for(int k=0;k<2;k++){vec3 e=uCam-uPP[k];float b=dot(e,d),q=sqrt(max(dot(e,e)-b*b,.022)),f=0.,a0=atan(b/q),ta=0.;for(int i=0;i<=K;i++){float tb=uZ.x+pa*float(i),a1=atan((tb+b)/q),t=q*tan((a0+a1)*.5)-b;vec3 x=uCam+d*t;if(x.y>-.5){float co=cone(k,normalize(x-uPP[k]));if(co>.002){vec3 y=pj(k,x);f+=(a1-a0)*co*(k==0?texture(uO0,y):texture(uO1,y))*exp(-max(x.y,0.)*.35);}}a0=a1;ta=tb;}
float co=dot(d,-normalize(uPP[k]-uCam));s+=uPC[k]*f/q*(.40+.55*pow(max(-co,0.),6.));}o=vec4(s*1.25,1.);}`;
const UNI = { uVol: 14, uNb: 15, uX: 4, uNm: 5, uBos: 6, uDes: 7, uO0: 8, uO1: 9, uDn: 10, uDc: 11, uGrain: 12, uCo: 13 };
// le cœur de la maquette : une masse sombre et basse, tirée de la toile elle-même et posée dessous ; quand l'ourlet est en l'air, on ne voit jamais de l'autre côté
const N_NOI = TETE + SURF + TERRAIN + VUE + `uniform vec3 uCam;uniform float uHau;out vec3 vS;void main(){vec2 g=vec2(gl_VertexID%161,gl_VertexID/161)*.6;vec3 a,b,p=surf(g,a,b);float d=min(min(g.x,96.-g.x),min(g.y,72.-g.y)),s=terrain(p.xz);p.y=s-.03+min(max(p.y-s,0.)*.8,uHau)*smoothstep(1.,13.,d);vS=p;vec4 v=ecran(p,1.),w=ecran(p+normalize(p-uCam)*.35,1.);v.z=w.z/w.w*v.w;gl_Position=v;}`;
const F_NOI = TETE + LUMIERE + `in vec3 vS;out vec4 o;void main(){o=fin(vec3(.0035,.003,.003),vS);}`;
const SRC = { noir: () => [N_NOI, F_NOI], toile: () => [N_TOILE(0), F_TOILE.replace(/PAS_/g, PAS)], toileO: () => [N_TOILE(1), VIDE], norm: () => [PLEIN, F_NORM], lis: () => [PLEIN, F_LIS], etoffe: () => [PLEIN, F_ETOFFE], grain: () => [PLEIN, F_GRAIN], loin: () => [N_LOIN, F_LOIN], corde: () => [N_CORDE(0), F_CORDE], cordeO: () => [N_CORDE(1), VIDE], fan: () => [N_FAN(0), F_FAN], fanO: () => [N_FAN(1), VIDE], bos: () => [N_BOS, F_BOS], tal: () => [N_TAL, F_TAL], des: () => [N_DES, F_DES], fui: () => [N_FUI, F_FUI], pou: () => [N_POU, F_POU], plu: () => [N_PLU, F_PLU], air: () => [PLEIN, F_AIR], vol: () => [PLEIN, F_VOL], cuit: m => [src(m, 'cuit'), F_CUIT], inst: m => [src(m, 'inst'), F_CUIT], sol: m => [src(m, 'sol'), F_SOL] };
/** Les sommets du décor sont ceux du moteur : seule la lumière est à cette scène. */
const src = (m, nom) => { m.use(nom); const g = m.g; return g.getShaderSource(g.getAttachedShaders(m.progs[nom].p).find(x => g.getShaderParameter(x, g.SHADER_TYPE) === g.VERTEX_SHADER)) };
const use = (m, nom) => { const c = 'bache_' + nom, d = m.progs[c] || m.prog(c, ...SRC[nom](m)); if (d.refus) throw d.refus; m.g.useProgram(d.p); if (!d.uni) { d.uni = 1; for (const k in UNI) if (d.u[k]) m.g.uniform1i(d.u[k], UNI[k]) } return d.u };

// ------------------------------------------------------------------ mise en place
const id3 = (X, p) => [X[p], X[PT + p], X[2 * PT + p]];
export const debut = (s, m) => dUnTrait(parEtapes(s, m));
export function* parEtapes(s, m) {
  const g = m.g, j = s.j.notes, e = {}, avant = m.pour; m.pour = s; try {
    const T = j.toile, o = niveaux(); for (const k of ['recit', 'souffle', 'coin', 'coup']) { e[k] = new Piste(T[k], T.q, o); yield } delete j.toile;
    e.X = new Float32Array(3 * PT); e.G = new Float32Array(LU * LV * 4); e.m = 0; e.tau = 0; e.w = {}; e.jets = []; e.Z = [1, 20]; e.ch = new Float32Array(NCH * 4); e.cd = new Float32Array(NCH * 3);
    // ---- textures et cibles
    const tex = (fmt, l, h, min, mag, niv = 1) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, niv, fmt, l, h); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, min], [g.TEXTURE_MAG_FILTER, mag], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t };
    const cible = (l, h, ...t) => { const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); t.forEach((x, i) => g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, x, 0)); g.drawBuffers(t.map((_, i) => g.COLOR_ATTACHMENT0 + i)); return { f, t: t[0], u: t[1], l, h } };
    const ombre = n => { const t = tex(g.DEPTH_COMPONENT24, n, n, g.LINEAR, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_FUNC, g.LEQUAL); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, t, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); return { t, f, n } };
    const F16 = m.hdr ? g.RGBA16F : g.RGBA8, lin = g.LINEAR, pro = g.NEAREST, mip = g.LINEAR_MIPMAP_LINEAR, flot = g.getExtension('OES_texture_half_float_linear'); void flot;
    e.tX = tex(g.RGBA32F, LU, LV, pro, pro); e.nm = cible(385, 289, tex(F16, 385, 289, lin, lin)); e.nb = cible(385, 289, tex(F16, 385, 289, lin, lin)); e.bos = cible(1024, 544, tex(F16, 1024, 544, lin, lin)); e.des = cible(256, 160, tex(g.RGBA8, 256, 160, mip, lin, 6)); e.tC = tex(g.RGBA32F, CN, j.oeillets.length, pro, pro);
    e.vol = cible(576, 240, tex(F16, 576, 240, lin, lin)); e.O = [ombre(1024), ombre(1024)]; e.OS = [ombre(1024), ombre(1024)]; const RL = 2048, RH = 1536; e.eto = cible(RL, RH, tex(g.RGBA8, RL, RH, mip, lin, 11), tex(g.RGBA8, RL, RH, mip, lin, 11)); e.gra = cible(512, 512, tex(g.RGBA8, 512, 512, mip, lin, 9)); g.bindTexture(g.TEXTURE_2D, e.gra.t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.REPEAT);
    yield; // ---- maillages sans sommets : seulement des indices
    const grille = (l, h, pas = 1) => { const I = []; for (let y = 0; y + pas < h; y += pas) for (let x = 0; x + pas < l; x += pas) { const a = y * l + x, b = a + pas, c = a + pas * l, d = c + pas; I.push(a, c, b, b, c, d) } const v = g.createVertexArray(); g.bindVertexArray(v); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), g.STATIC_DRAW); g.bindVertexArray(null); return { v, n: I.length } };
    // un brin de corde : cinq faces (la sixième arête double la première, pour que la torsade se raccorde) ; trois faces suffisent aux ombres
    const brin = (A, pas) => { const l = (CN - 1) * 2 + 1, I = []; for (let a = 0; a + 1 < A.length; a++) for (let k = 0; k + pas < l; k += pas) { const p = A[a] * l + k, q = A[a + 1] * l + k; I.push(p, p + pas, q, q, p + pas, q + pas) } const v = g.createVertexArray(); g.bindVertexArray(v); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), g.STATIC_DRAW); g.bindVertexArray(null); return { v, n: I.length } };
    const semis = (n, k) => { const D = new Float32Array(n * 4 * k), v = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, D.byteLength, g.DYNAMIC_DRAW); for (let i = 0; i < k; i++) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 4, g.FLOAT, false, 16 * k, 16 * i); g.vertexAttribDivisor(i, 1) } g.bindVertexArray(null); return { v, b, D, n: 0 } };
    e.gT = grille(161, 121); e.gO = grille(161, 121, 2); e.gF = grille(17, 8); e.gN = grille(161, 121, 5); e.gC = brin([0, 1, 2, 3, 4, 5], 1); e.gCo = brin([0, 2, 4, 5], 2); e.sB = semis(NB, 1); e.sF = semis(2 * (NU + NV), 1); e.sP = semis(NP, 2); e.sG = semis(NG, 1);
    yield; // ---- projecteurs
    e.P = j.proj.map(p => { const v = M4.regard(p.p, V.add(p.p, p.d)); return M4.mul(M4.persp(92, 1, .28, 14), v) }); e.PM = new Float32Array(32); e.P.forEach((p, i) => e.PM.set(p, i * 16)); e.PP = new Float32Array(j.proj.flatMap(p => p.p)); e.PD = new Float32Array(j.proj.flatMap(p => V.norm(p.d))); e.PC = new Float32Array(6);
    e.lu = new Float32Array(26); e.lant = [1.0, .30, -1.35, 0]; e.R = M4.un();
    // ---- hasard fixe : bosses, poussière, pluie, brins
    const h = hasard(5), B = e.B = []; for (let i = 0; i < NB; i++) { let x, z, d = 0, k = 0; const r = i < 34 ? .078 + .026 * h() : i < 170 ? .046 + .018 * h() : .028 + .014 * h(); do { const a = (h() - .5) * 3.3, q = h() ** .62; x = .42 + Math.sin(a) * q * 2.55; z = -1.66 + Math.cos(a) * q * 1.34 + .10 * (h() - .5); d = z > -.34 || z < -1.86 || Math.abs(x - .05) > 2.42 ? -1 : 9; if (d > 0) for (const b of B) d = Math.min(d, Math.hypot(b.x - x, b.z - z) - (b.r + r) * .84) } while (d < -.0004 * k++); const loin = Math.hypot(x - .42, (z + 1.86) * 1.2); B.push({ x, z, r, h: r * (1.12 + .42 * h()), x0: borne(.42 + (x - .42) * .42 + .30 * (h() - .5), -1.2, 2.0), z0: -1.80 + .12 * h(), t: 17.02 + .34 * h() + .20 * loin, d: .75 + .55 * loin * (.7 + .6 * h()), s: h() * 6.28, c: h() - .5 }) }
    yield; for (let k = 0; k < 70; k++) h(); e.po = Array.from({ length: NP }, (_, i) => ({ a: h(), b: h(), c: h(), d: h(), e: h(), f: h(), i }));
    { const D = e.sG.D; for (let i = 0; i < NG; i++) { D[i * 4] = -4.6 + 9.2 * h(); D[i * 4 + 1] = h(); D[i * 4 + 2] = -5.6 + 7.4 * h(); D[i * 4 + 3] = h() } g.bindBuffer(g.ARRAY_BUFFER, e.sG.b); g.bufferSubData(g.ARRAY_BUFFER, 0, D) }
    e.co = j.oeillets.map((q, i) => ({ q, i, l: 0, c: h(), p: q[1] * NU + q[0], sim: i < 28 ? [[0, 0], [24, 0], [0, 24]].findIndex(c => c[0] === q[0] && c[1] === q[1]) : -1, saute: q[0] === 12 && q[1] === NV - 1, av: q[0] === NU - 1 && q[1] === NV - 1 })); e.C = new Float32Array(CN * j.oeillets.length * 4);
    e.hb = new Float32Array(NF * 4); e.ha = new Float32Array(NF * 4); e.hv = new Float32Array(NF * 4); e.fc = new Float32Array(['#3B6FB6', '#8E3B5E', '#E3C9A0', '#E9775A', '#E89A2C', '#4FA3E0', '#B59AD6', '#5FA39A'].flatMap(hex));
    yield; // ---- matières peintes par la carte graphique, une seule fois. L'étoffe d'un seul tenant arrêtait l'écran d'un iPhone 14 plus d'un dixième de seconde, pendant que le visiteur regarde une autre maquette : elle se peint par bandes, une par image affichée
    const peint = (nom, c, y, h) => { g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.disable(g.BLEND); g.depthMask(false); g.bindVertexArray(m.vide); const u = use(m, nom); g.bindFramebuffer(g.FRAMEBUFFER, c.f); g.viewport(0, 0, c.l, c.h); if (u.uRes) g.uniform2f(u.uRes, c.l, c.h); g.enable(g.SCISSOR_TEST); g.scissor(0, y, c.l, h); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.SCISSOR_TEST); g.bindFramebuffer(g.FRAMEBUFFER, null); g.depthMask(true); g.viewport(0, 0, m.l, m.h); g.bindVertexArray(null) }, attend = () => { m._repris = 0 }; // attend : la suite se fera après la prochaine image
    for (let y = 0; y < RH; y += 64) { peint('etoffe', e.eto, y, 64); attend(); yield } peint('grain', e.gra, 0, 512);
    for (const t of [e.eto.t, e.eto.u, e.gra.t]) { attend(); yield; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.generateMipmap(g.TEXTURE_2D); if (m.aniso) g.texParameterf(g.TEXTURE_2D, m.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8) } attend();
    yield; // ---- longueurs de repos des cordes, mesurées sur la toile au repos
    while (!e.recit.fait[0]) { e.recit.suivant(); yield } while (e.souffle.suivant()) yield; while (e.coin.suivant()) yield; e.recit.lit(e.X, 0, 1, true); bords(e); for (const c of e.co) { const p = noeud(e.X, c.q[0], c.q[1]); c.l = Math.hypot(p[0] - c.q[2], p[1] - c.q[3], p[2] - c.q[4]) } yield;
    ombresFixes(s, m, e)
  } finally { m.pour = avant }
  const O0 = s._ombres.bind(s), L0 = s._lueurs.bind(s); s.fige = true;
  s._ombres = t => { O0(t); cartes(s, m, e); volume(s, m, e) };
  s._dessine = (vp, mo, cam, t, q) => dessine(s, m, e, vp, M4.mul(mo, e.R), cam, t, q);
  s._lueurs = (vp, mo, vue, q) => { const M = M4.mul(mo, e.R); particules(s, m, e, vp, M, vue, q); L0(vp, M, vue, q) };
  return e
}
/** Point de la surface lisse sur un nœud de la grille. */
function noeud(X, i, j) {
  const r = [0, 0, 0]; for (let d = 0; d < 3; d++) { const o = d * PT, v = (a, b) => X[o + b * NU + a], li = b => i === 0 || i === NU - 1 ? v(i, b) : (v(i - 1, b) + 4 * v(i, b) + v(i + 1, b)) / 6; r[d] = j === 0 || j === NV - 1 ? li(j) : (li(j - 1) + 4 * li(j) + li(j + 1)) / 6 } return r
}
/** Range les points de contrôle pour la carte graphique, avec une rangée prolongée tout autour. */
function bords(e) {
  const X = e.X, G = e.G, P1 = PT, P2 = 2 * PT; for (let j = 0, k = 0; j < NV; j++) for (let i = 0, o = ((j + 1) * LU + 1) * 4; i < NU; i++, k++, o += 4) { G[o] = X[k]; G[o + 1] = X[P1 + k]; G[o + 2] = X[P2 + k] }
  for (let j = 1; j <= NV; j++) { const a = j * LU * 4, b = a + (LU - 1) * 4; for (let d = 0; d < 3; d++) { G[a + d] = 2 * G[a + 4 + d] - G[a + 8 + d]; G[b + d] = 2 * G[b - 4 + d] - G[b - 8 + d] } } const W = LU * 4, z = (LV - 1) * W; for (let i = 0; i < W; i++) { G[i] = 2 * G[W + i] - G[2 * W + i]; G[z + i] = 2 * G[z - W + i] - G[z - 2 * W + i] }
}

// ------------------------------------------------------------------ animation
/** Instant du dernier coup de bélier, et force : t en boucle sur le palier, sinon l'instant du récit. */
const rebond = (u, h, d) => u < 0 || u > d ? 0 : 4 * h * (u / d) * (1 - u / d);
const elan = (x, k = 5.2, w = 10.5) => x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x); // se redresse, dépasse un peu, se pose
export function anime(s, t, dt, e) {
  const g = s.m.g, page = e.age !== undefined, w = e.w, prem = e.vuA === undefined; e.m += ((page ? 1 : 0) - e.m) * (prem ? 1 : 1 - Math.exp(-dt * 4)); if (e.m < .0005) e.m = 0; if (e.m > .9995) e.m = 1; if (page) e.a = e.age; const M = e.m, a = e.a ?? 0, ta = tau(a); e.vuA = 1;
  e.recit.suivant() || e.coup.suivant();
  const gel = M * lisse(3.80, 3.97, a) * (1 - lisse(4.02, 4.16, a)); // 1 : le temps est arrêté
  // ---- la toile : récit, puis respiration, coin, coups de bélier
  const X = e.X; if (M < 1) { e.recit.lit(X, 0, 1 - M, true); if (M > 0) e.recit.lit(X, e.recit.param(ta), M, false) } else e.recit.lit(X, e.recit.param(ta), 1, true);
  const wS = lerp(1, lisse(.42, .02, a) + .75 * lisse(5.45, 5.95, a), M), ph = mod(t, 8), tour = Math.floor(mod(t, 24) / 8); if (wS > .001) e.souffle.lit(X, ph / 8 * 20, wS, false, true);
  const uC = ph - 4.2, wC = tour === 0 ? wS * lerp(1, lisse(.42, .02, a), M) : 0; if (wC > .001 && uC > 0 && uC < 3.78) e.coin.lit(X, e.coin.param(uC), wC, false);
  const wP = M * lisse(1.90, 1.985, a) * (1 - lisse(2.02, 2.10, a)), tc = mod(t + 3.95, CYCLE); let der = 9, dk = 0; e.jets.length = 0;
  for (let k = 0; k < 4; k++) { const u1 = tc - FRAPPE[k], u2 = ta - COUPS[k]; for (const [u, p] of [[u1, wP], [u2 * 1.0, M * (a > 1.3 && a < 2.45 ? 1 : 0) * (1 - wP)]]) if (p > .001 && u >= 0 && u < 2) { const v = k < 3 ? (u === u1 ? tc - FRAPPE[k + 1] : ta - COUPS[k + 1]) : -1; e.coup.lit(X, (u / 2) ** .62 * 17, p * (.60 + .07 * k) * (1 - lisse(-.02, .13, v)), false); e.jets.push([k, u, p]); if (u < der) { der = u; dk = p } } }
  bords(e); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, e.tX); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, LU, LV, g.RGBA, g.FLOAT, e.G);
  e.fr = .028 * (1 - gel) * lerp(.6, 1, M); e.env = Math.max(wC * lisse(0, .3, uC) * (1 - lisse(2.2, 2.45, uC)), M * lisse(23.6, 24.6, ta) * (1 - lisse(28, 29, ta)));
  // la terre tremble à chaque coup, et quand le pan tombe
  const sec = dk * Math.exp(-der * 9) * Math.sin(der * 62) * .011 + M * (ta > 17.3 && ta < 19 ? Math.exp(-(ta - 17.3) * 5) * Math.sin((ta - 17.3) * 55) * .016 : 0);
  // pendant la pause, seule la vue tourne
  const an = gel * 13 * Math.sin(t * 2 * Math.PI / 22); e.R = M4.mul(M4.trs(0, sec, -2.4, an), M4.trs(0, 0, 2.4));
  // ---- couleurs et lumières
  const i = Math.min(5, Math.floor(a)), f = lisse(.26, .74, a - i), U = e.lu, l0 = LUM[i], l1 = LUM[i + 1], lg = LUM[7]; for (let k = 0; k < 22; k++) U[k] = lerp(lg[k], lerp(l0[k], l1[k], f), M); const F = s.j.fond; for (let k = 0; k < 3; k++) { F[0][k] = lerp(l0[k], l1[k], f); F[1][k] = lerp(l0[3 + k], l1[3 + k], f) } s.j.notes.ciel.etoiles = lerp(l0[21], l1[21], f);
  const veille = 1 - M * lisse(5.42, 5.72, a); /* à l'aube, on éteint les projecteurs */ for (let k = 0; k < 6; k++) e.PC[k] = U[12 + k]; s.eclat('verre_a', veille * lerp(.55, 1.5, borne((U[12] + U[13] + U[14]) / 12))); s.eclat('verre_b', veille * borne((U[15] + U[16] + U[17]) / 6, .05, 1.2));
  // la lanterne : elle s'éteint juste avant qu'on puisse voir
  const ff = .86 + .14 * Math.sin(t * 9.1) * Math.sin(t * 13.7 + 1), coupe = wC > 0 ? 1 - lisse(1.02, 1.10, uC) * (1 - lisse(3.0, 3.35, uC)) : 1; e.lant[3] = U[18] * lerp(ff, 1, gel) * lerp(1, coupe, borne(wS)); { const z = M * lisse(.5, .9, a) * (1 - lisse(1.3, 1.8, a)), q = t * .22; e.lant[0] = lerp(1.55, 1.5 * Math.sin(q), z); e.lant[2] = lerp(-1.05, -.95 + .25 * Math.sin(q * 2 + 1), z); e.lant[1] = .26 }
  // ---- bosses : villageois du hameau, puis les cinq cents
  const B = e.sB.D; let vu = 0; const vil = M * lisse(.62, .95, a) * (1 - lisse(1.12, 1.45, a)); e.ch.fill(0); promeneurs(e, t, M < 1 || a < .42 || a > 5.45 ? wS : 0); hameau(e, t, vil); directions(e);
  if (!(M > .01 && ta > 16.9 && ta < 31)) { if (e.plein) { for (let k = 0; k < NB; k++) B[k * 4 + 3] = 0; e.plein = 0 } } else { e.plein = vu = 1; const part = 1 - lisse(27.5, 30.5, ta), vie = (1 - gel) * lisse(2.7, 3, a); for (let k = 0; k < NB; k++) { const b = e.B[k], u = borne((ta - b.t) / b.d), q = 1 - (1 - u) ** 2.6; if (u <= 0 || part < .01) { B[k * 4 + 3] = 0; continue } const d = 1 - q, f1 = vie * .010 * Math.sin(t * 1.3 + b.s); const o = k * 4; B[o] = lerp(b.x0, b.x, q) + .06 * b.c * Math.sin(u * 9) * d + f1; B[o + 1] = lerp(b.z0, b.z, q) + f1 * .6; B[o + 2] = b.r * 2.05; B[o + 3] = M * part * b.h * lisse(0, .12, u) * (1 + .5 * d * Math.abs(Math.sin(u * 13 + b.s))) } }
  e.sB.n = vu ? NB : 0; const k1 = M * lisse(17.05, 17.7, ta) * (1 - lisse(28.4, 30, ta)), k2 = M * lisse(17, 17.5, ta) * (1 - lisse(28.4, 30, ta)); e.ta = [.30 * k1, .34 * k2];
  cordes(s, e, t, ta, M, gel, sec); oeillets(s, e); fuites(e, U[18]); hampes(s, e, t, a, M, gel); poussiere(e, t, ta, a, M, gel, wP, tc); cone(s, e, der, dk, t);
  e.plu = M * U[19] * lisse(3.35, 3.7, a) * (1 - lisse(4.55, 4.95, a)); e.gel = gel; e.t = t; e.ta0 = ta; bruits(e, t, ta, a, M, wP, tc)
}
/** Point d'un chemin (courbe passant par tous ses points), q compté en points. */
const chemin = (L, q) => { q = borne(q, 0, L.length - 1.001); const k = Math.floor(q), f = q - k, [a, b, c, d] = [k - 1, k, k + 1, k + 2].map(i => L[borne(i, 0, L.length - 1)]); return [0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f)) };
/** Chaque poussée a une seule direction, celle de la toile autour d'elle : les plis bougent d'un bloc et ne se traversent pas. */
function directions(e) {
  const C = e.ch, D = e.cd, X = e.X, lit = (x, y) => { x = borne(x, 0, NU - 1.001); y = borne(y, 0, NV - 1.001); const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * NU + i; return [0, 1, 2].map(c => { const o = c * PT + k; return (X[o] * (1 - u) + X[o + 1] * u) * (1 - v) + (X[o + NU] * (1 - u) + X[o + NU + 1] * u) * v }) };
  for (let i = 0; i < NCH; i++) { const x = C[i * 4], y = C[i * 4 + 1], r = C[i * 4 + 2]; if (r <= 0 || C[i * 4 + 3] <= .0005) continue; const k = Math.max(2, r / PAS * 1.1), n = V.norm(V.cross(V.sub(lit(x, y + k), lit(x, y - k)), V.sub(lit(x + k, y), lit(x - k, y)))); D.set(n, i * 3) }
}
/** Le coin à peine retombé, une grosse bosse et trois petites se promènent sous la toile ; elles s'arrêtent, écoutent, puis passent la crête. */
const PISTE = [[95, 67], [91, 63], [83, 57], [73, 52], [62, 48], [51, 47], [50, 41], [57, 35], [63, 28], [65, 19], [66, 11]], ALLURE = [[.245, .155], [.135, .092], [.122, .082], [.108, .074]];
function promeneurs(e, t, w) {
  const C = e.ch, u = mod(t - 6.95, 24), la = v => v < 3.7 ? v : v < 5.1 ? 3.7 + .12 * Math.sin((v - 3.7) * 4.5) * Math.exp(-(v - 3.7)) : v - 1.4; for (let i = 0; i < 4; i++) {
    const o = i * 4, q = la(u - .14 * i) - (i ? .30 + .27 * i : 0) - (i === 3 ? .75 * lisse(5.1, 6.2, u) * (1 - lisse(6.6, 8, u)) : 0); if (w < .01 || q <= 0 || q >= 9) { C[o + 3] = 0; continue }
    const z = chemin(PISTE, q + 1), pas = Math.sin(t * (i ? 15 : 10.5) + i * 1.9), [r, h] = ALLURE[i];
    C[o] = z[0] + (i ? .5 : .35) * pas; C[o + 1] = z[1] + .4 * Math.sin(t * 3.1 + i * 2); C[o + 2] = r * (1 - .04 * pas); C[o + 3] = w * h * (1 + .13 * Math.abs(pas)) * lisse(0, .7, q) * (1 - lisse(7.9, 8.9, q))
  }
}
const SAC = [[89, 51], [87, 56], [82, 60.5], [75, 63], [68, 62], [62, 57.5]];
/** Le hameau au travail : on cloue le long d'un faîte et en haut de la tour, on dresse un mât en trois fois et il retombe, on promène la lanterne, on traîne un gros sac par à-coups. */
const hisse = x => x <= 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(11 * x), toc = (v, n, d) => { let h = 0; for (let k = 0; k < n; k++) { const x = v - k * d; if (x > 0) h = Math.max(h, Math.min(1, x / .035) * Math.exp(-9 * Math.max(0, x - .035))) } return h };
function hameau(e, t, w) {
  if (w < .01) return; const C = e.ch, X = e.X, met = (i, x, y, r, h) => { C[i * 4] = x; C[i * 4 + 1] = y; C[i * 4 + 2] = r; C[i * 4 + 3] = Math.max(0, w * h) };
  const u = mod(t + 9.9, 12), v = mod(t, 5), n = Math.floor(t / 5), va = lisse(3.1, 4.6, v), faite = k => 35 + 4.5 * Math.abs(mod(k, 6) - 3), v2 = mod(t + 2.2, 4.4);
  met(0, 59, 50.5, -.165, (.18 * hisse(u - .8) + .16 * hisse(u - 1.9) + .18 * hisse(u - 3)) * (u < 6.2 ? 1 : Math.max(0, 1 - ((u - 6.2) / .30) ** 2))); e.cd.set(V.norm([.30 * lisse(3.4, 6, u) * Math.sin(u * 5.2) + 1.3 * lisse(6.15, 6.5, u), 1, .10]), 0); // il vacille, puis bascule
  met(1, lerp(faite(n), faite(n + 1), va) + .3 * Math.sin(t * 16) * va * (1 - va) * 4, 54, .115, .045 + .062 * toc(v - .2, 6, .46));
  met(2, 50 + 1.5 * Math.sin(t * .5), 17.5, .115, .040 + .060 * toc(v2 - .2, 5, .40));
  { const x = e.lant[0]; let i = 1; while (i < NU - 2 && X[64 * NU + i] < x) i++; const x0 = X[64 * NU + i - 1], x1 = X[64 * NU + i]; met(3, i - 1 + borne((x - x0) / Math.max(1e-4, x1 - x0)) + .35 * Math.sin(t * 9.5), 63.5 + (e.lant[2] + .95) * 9, .14, .115 * (1 + .12 * Math.abs(Math.sin(t * 9.5)))) }
  const q = mod(t + 3, 16), z = q - .001, k = Math.floor(z), tire = v => { const k = Math.floor(v); return k + lisse(0, .42, v - k) }, va1 = borne(tire(Math.min(z, 10.5)) / 11 * 5, 0, 5), va2 = borne((tire(Math.min(z - .10, 10.5)) - 1.9) / 11 * 5, 0, 5), re = lisse(12, 15.2, q);
  const a = chemin(SAC, q < 11.5 ? va1 : 5 - 5 * re), b = chemin(SAC, va2), bout = x => lisse(0, .6, x) * (1 - lisse(4.25, 4.95, x)), tr = q < 11.5 ? 0 : 1;
  met(4, a[0] + tr * .3 * Math.sin(t * 17), a[1], .115, .10 * bout(tr ? 5 - 5 * re : va1) * (1 + (tr ? .15 * Math.abs(Math.sin(t * 17)) : .22 * Math.sin(Math.min(1, (z - k) / .42) * Math.PI)))); met(5, b[0], b[1], .21, tr ? 0 : .135 * bout(va2))
}
/** Brins : droits quand ils tirent, pendants quand ils sont mous ; trois sont simulés, un élastique saute. */
function cordes(s, e, t, ta, M, gel) {
  const C = e.C, X = e.X; for (const c of e.co) {
    const o = c.i * CN * 4, [, , px, py, pz, el] = c.q, b = noeud(X, c.q[0], c.q[1]), r = el ? .0085 : .0105; let L = c.l; const f = c.sim;
    if (f >= 0) { for (let k = 0; k < CN; k++) for (let d = 0; d < 3; d++) C[o + k * 4 + d] = X[d * PT + N + f * CN + k]; C[o] = b[0]; C[o + 1] = b[1]; C[o + 2] = b[2] }
    else {
      const A = [px, py + .012, pz]; let D = b, fou = 0; if (c.saute && M > 0 && ta > 7.15 && ta < 32) { const u = (ta - 7.15) / .75, v = lisse(30, 32, ta), q = 1 - (1 - borne(u)) ** 2, l = [px - .30, terrain(px - .30, pz + .10) + .012, pz + .10], h = .62 * 4 * borne(u) * (1 - borne(u)); fou = (1 - v) * M * (.4 + 2.2 * (1 - borne(u * .5))); D = [0, 1, 2].map(k => lerp(b[k], lerp(l[k], b[k], v), q * M) + (k === 1 ? h * M : 0)) }
      const d = Math.hypot(D[0] - A[0], D[1] - A[1], D[2] - A[2]); L = Math.max(c.saute ? c.l * 1.5 : c.l * 1.008, .05); let m = d < L ? Math.sqrt(3 * d * (L - d) / 8) : 0; const vib = c.av ? .012 * Math.exp(-mod(t, 7) * 1.6) * Math.sin(mod(t, 7) * 46) * lisse(5.8, 6, e.a ?? 0) * M : 0;
      for (let k = 0; k < CN; k++) { const u = k / (CN - 1), q = 4 * u * (1 - u), x = lerp(D[0], A[0], u) + fou * .055 * Math.sin(u * 17 + 1 + ta * 2) * q, z = lerp(D[2], A[2], u) + fou * .045 * Math.cos(u * 13 + ta * 3) * q; C[o + k * 4] = x; C[o + k * 4 + 1] = Math.max(terrain(x, z) + r, lerp(D[1], A[1], u) - m * q + vib * Math.sin(u * 3.1416)); C[o + k * 4 + 2] = z }
    }
    C[o + 3] = r; C[o + 7] = Math.max(c.l, .1); C[o + 11] = el
  }
}
function oeillets(s, e) {
  const X = e.X; for (const c of e.co) { const [i, j] = c.q, a = i ? i < NU - 1 ? 0 : -1 : 1, b = j ? j < NV - 1 ? 0 : -1 : 1, p = noeud(X, i, j), ii = borne(i + a, 1, NU - 2), jj = borne(j + b, 1, NV - 2), k = jj * NU + ii, du = V.sub(id3(X, k + 1), id3(X, k - 1)), dv = V.sub(id3(X, k + NU), id3(X, k - NU)), n = V.norm(V.cross(dv, du)), q = id3(X, k); const x = Q.mul(tourne(n), Q.axe([0, 1, 0], 20 * c.i)); const l = V.norm(V.sub(q, p)); s.copie('oeillet', c.i, p[0] + l[0] * .030 + n[0] * .004, p[1] + l[1] * .030 + n[1] * .004, p[2] + l[2] * .030 + n[2] * .004, 1, x) }
}
/** Quaternion qui amène +y sur la direction n. */
const tourne = n => { const c = n[1]; if (c < -.9999) return [1, 0, 0, 0]; const w = Math.sqrt((1 + c) * 2); return [n[2] / w, 0, -n[0] / w, w / 2] };
/** Lumière de la lanterne qui passe sous l'ourlet : autant que l'ourlet est levé. */
function fuites(e, la) {
  const D = e.sF.D, X = e.X, l = e.lant; let n = 0; const p = (i, j) => { const k = j * NU + i, x = X[k], y = X[PT + k], z = X[2 * PT + k], h = y - terrain(x, z) - .016; if (h < .004) return; const d = Math.hypot(x - l[0], z - l[2]), o = n++ * 4, v = V.norm([x - l[0], 0, z - l[2]]), r = .16 + .9 * Math.min(h, .35); D[o] = x + v[0] * r * .55; D[o + 1] = z + v[2] * r * .55; D[o + 2] = r; D[o + 3] = l[3] * Math.min(h * 7, 1) * .42 / (1 + d * d * .55) };
  if (l[3] * la > .01) { for (let i = 0; i < NU; i++) { p(i, 0); p(i, NV - 1) } for (let j = 1; j < NV - 1; j++) { p(0, j); p(NU - 1, j) } } e.sF.n = n
}
/** Huit hampes couchées le long du coffrage : elles se redressent, les fanions se déroulent, les deux premières se cognent. */
const CHOC = [.30, .78, 1.02, 2.1], TC = 3.6;
function hampes(s, e, t, a, M, gel) {
  const N_ = s.j.notes.mats, fin = lisse(5.35, 5.9, a), v = 1 - fin; for (let k = 0; k < NF; k++) {
    const [x, y, z, dx, dz] = N_[k], d = k < 2 ? 0 : .03 + .035 * [0, 0, 0, 1, 2, 3, 4, 5][k], u = M * borne((a - 4.42 - d) / .34), leve = u >= 1 ? 1 : u * u * (3 - 2 * u) + .10 * Math.sin(u * Math.PI) * u, ou = M * lisse(4.62 + d, 4.93 + d * .4, a); let q = Q.axe([dz, 0, -dx], 90 * (1 - leve)), az = 0, ax = 0;
    if (u >= .98) { const w = lisse(.98, 1, u); ax = w * ((1.2 * Math.sin(t * 1.7 + k * 2.1) + .6 * Math.sin(t * 4.3 + k)) * v + (k === 0 ? 2.2 : k === 1 ? -.6 : 0)); if (k < 2) { const S = k ? 1 : -1; let l = 3.2; const tt = mod(t, TC); for (const c of CHOC) for (const o of [0, TC]) { const h = tt - c - o; if (h > -.24 && h <= 0) l = Math.max(l, lerp(3.2, 13.5, (1 + h / .24) ** 2)); else if (h > 0 && h < .34) l = Math.max(l, lerp(13.5, 3.2, 1 - (1 - h / .34) ** 2)) } az = w * S * lerp(l, 13.4, fin) } }
    if (az || ax) q = Q.mul(Q.mul(Q.axe([0, 0, 1], az), Q.axe([1, 0, 0], ax)), q); s.copie('hampe', k, x, y, z, 1, q); const A = [2 * (q[0] * q[1] - q[2] * q[3]), 1 - 2 * (q[0] * q[0] + q[2] * q[2]), 2 * (q[1] * q[2] + q[0] * q[3])], b = k * 4; e.hb[b] = x; e.hb[b + 1] = y; e.hb[b + 2] = z; e.hb[b + 3] = ou; e.ha[b] = A[0]; e.ha[b + 1] = A[1]; e.ha[b + 2] = A[2]; e.ha[b + 3] = lerp(.25, 1, v) * lisse(.2, 1, ou); const g = (k === 0 ? .42 : k === 1 ? -.12 : .3) + .13 * Math.sin(t * .7 + k); e.hv[b] = 1; e.hv[b + 1] = 0; e.hv[b + 2] = g; e.hv[b + 3] = 1 + .06 * k
  } void gel
}
/** Poussière : jets par les œillets à chaque coup, nuage de l'éboulement ; tout suit l'instant du récit ou la boucle des coups. */
function poussiere(e, t, ta, a, M, gel, wP, tc) {
  const D = e.sP.D; let n = 0; const met = (x, y, z, r, al, tr, g) => { if (al < .004) return; const o = n++ * 8; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = r; D[o + 4] = al; D[o + 5] = tr; D[o + 6] = g; D[o + 7] = 0 };
  for (const [k, u, p] of e.jets) for (let i = 0; i < 60; i++) { const q = e.po[(i + k * 60) % NP], oe = i % 5, X = e.X, c = 24 + oe * 12, v = noeud(X, c, NV - 1), d = 1 - Math.exp(-u * 3.2), w = Math.exp(-(((v[0] - .42) / 1.1) ** 2)); const x = v[0] + (q.a - .5) * (.12 + .75 * d), y = Math.max(.02, v[1]) + (.05 + .62 * q.b * q.b) * d * w + .10 * u * q.c, z = v[2] + .03 + (.10 + .62 * q.d) * d * w; met(x, y, z, .05 + .30 * d * (.6 + .8 * q.e), p * w * .50 * lisse(0, .07, u) * (1 - lisse(.25, 1.9, u)) * (.5 + .5 * q.f), q.a * 6.28 + u * (q.b - .5), q.c) }
  const u = ta - 17.22; if (M > .01 && u > 0 && ta < 27.5) for (let i = 0; i < 170; i++) { const q = e.po[i], v = u - q.f * .38; if (v <= 0) continue; const reste = i < 56, al = M * lisse(0, .22, v) * (reste ? .34 * lerp(1, .72, lisse(.9, 3.6, v)) * (1 - lisse(24, 27.5, ta)) : .365 * (1 - lisse(.7 + 1.6 * q.a, 1.8 + 1.8 * q.a, v))); if (al < .016) continue;
    const an = q.a * Math.PI * 1.25 - .39, ex = .42 + Math.cos(an) * 1.55, ez = -1.15 + Math.max(Math.sin(an), -.25) * .95, R = (reste ? .10 + 1.0 * q.b : .35 + 2.0 * q.b) * (1 - Math.exp(-v * 1.55)), de = (1 - gel) * lisse(18.5, 21, ta) * t * .06, x = ex + Math.cos(an) * R * .9 + .28 * Math.sin(q.c * 9 + v * .7 + de * 3), z = ez + Math.sin(an) * R * .62 + .2 * Math.sin(q.d * 9 + de * 2), y = .06 + (.10 + (reste ? .95 : 1.55) * q.e * q.e) * (1 - Math.exp(-v * .85)) + .06 * Math.sin(de * 5 + q.a * 7); const haut = lisse(.25, .95, q.e * q.e) * (1 - Math.exp(-v * 1.6)); met(x, y, z, (.12 + .50 * (1 - Math.exp(-v * .9)) * (.55 + .8 * q.d)) * (1 + .30 * haut), al * (1 - .86 * haut), q.b * 6.28 + v * (q.a - .5) * .7 + de * (q.c - .5) * 4, q.d) }
  e.sP.n = n; void a; void wP; void tc
}
/** Le cône de chantier sursaute à chaque coup. */
function cone(s, e, u, p, t) { const [x, y, z] = s.j.notes.cone, h = p * (rebond(u, .19, .30) + rebond(u - .30, .055, .17) + rebond(u - .47, .015, .09)), w = p * Math.exp(-u * 5); s.poser('cone', x + .02 * w * Math.sin(u * 30), y + h, z, 20 + 14 * p * lisse(0, .3, u) * (1 - lisse(1.2, 2, u)), 9 * w * Math.sin(u * 24), 7 * w * Math.cos(u * 19)); void t; void e }
/** Bruits à l'instant du contact, dans les deux sens ; muets si l'on saute d'une étape à l'autre. */
function bruits(e, t, ta, a, M, wP, tc) {
  const v = e.av || (e.av = { t, ta, a, tc }), ok = e.bruit && M > .5 && Math.abs(a - v.a) < .5, passe = (x, y, z) => x < z && z <= y || y < z && z <= x; if (ok) { const f = (n, k, h) => { if (t - (e.dernier || -9) < .125) return; e.dernier = t; e.bruit(n, k, h) };
    if (wP > .5) FRAPPE.forEach((z, k) => { if (v.tc < z && tc >= z) f('chute', .5 + .1 * k, .72) }); else COUPS.forEach((z, k) => { if (passe(v.ta, ta, z)) f('chute', .5 + .1 * k, .72) });
    if (passe(v.ta, ta, 7.15)) f('pose', .7, 1.25); if (passe(v.ta, ta, 17.35)) f('eclat', 1, .8); if (passe(v.ta, ta, 25.55)) f('pose', .6, 1.5);
    if (a > .88 && a < 1.18) { const x = mod(v.t, 5), y = mod(t, 5), m0 = mod(v.t + 9.9, 12), m1 = mod(t + 9.9, 12); if (m0 < 6.48 && m1 >= 6.48) f('chute', .30, 1.2); for (let k = 0; k < 6; k++) if (x < .235 + .46 * k && y >= .235 + .46 * k) f('pose', .15, 1.6) }
    if (a > 4.95 && a < 5.35) { const x = mod(v.t, TC), y = mod(t, TC); for (const c of CHOC) if (x < c && y >= c) f('pose', .45, 1.1) } } v.t = t; v.ta = ta; v.a = a; v.tc = tc
}

// ------------------------------------------------------------------ dessin
const lie = (g, u, t) => { g.activeTexture(g.TEXTURE0 + u); g.bindTexture(g.TEXTURE_2D, t) };
/** Ombres du décor fixe, une fois pour toutes ; un projecteur ne se fait pas d'ombre à lui-même. */
function ombresFixes(s, m, e) {
  const g = m.g, vp = g.getParameter(g.VIEWPORT); for (let k = 0; k < 2; k++) { const P = s.P.slice(); for (const n of ['pied_', 'tete_', 'verre_']) { const i = s.id[n + 'ab'[k]] * 16; P.fill(0, i, i + 12) } g.bindBuffer(g.UNIFORM_BUFFER, s.ubo); g.bufferSubData(g.UNIFORM_BUFFER, 0, P); g.bindBufferBase(g.UNIFORM_BUFFER, 0, s.ubo); g.bindFramebuffer(g.FRAMEBUFFER, e.OS[k].f); g.viewport(0, 0, 1024, 1024); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.CULL_FACE); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(2, 3); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); const u = m.use('omb'); g.uniformMatrix4fv(u.uOmb, false, e.P[k]); g.uniform1f(u.uEch, s.cuit.ech); g.bindVertexArray(s.cuit.a); g.drawElements(g.TRIANGLES, s.cuit.fixe * 3, s.cuit.type, 0) } g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindVertexArray(null); g.viewport(...vp)
}
const verse = (g, o, k) => { if (!o.n) return; g.bindBuffer(g.ARRAY_BUFFER, o.b); g.bufferSubData(g.ARRAY_BUFFER, 0, o.D, 0, o.n * k * 4) };
function fanions(g, u, e, t, n) { g.uniform4fv(u.uHb, e.hb); g.uniform4fv(u.uHa, e.ha); g.uniform4fv(u.uHv, e.hv); g.uniform1f(u.uT, t); g.bindVertexArray(e.gF.v); g.drawElementsInstanced(g.TRIANGLES, e.gF.n, g.UNSIGNED_SHORT, 0, n) }
/** Avant l'image : hauteur des bosses, normales de la toile, vue de dessus, ombres des deux projecteurs. */
function cartes(s, m, e) {
  const g = m.g; let u; g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.disable(g.BLEND); g.depthMask(false); lie(g, UNI.uX, e.tX); lie(g, UNI.uCo, e.tC); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, CN, e.co.length, g.RGBA, g.FLOAT, e.C); lie(g, UNI.uBos, null); lie(g, UNI.uNm, null); lie(g, UNI.uDes, null); lie(g, UNI.uO0, null); lie(g, UNI.uO1, null);
  lie(g, UNI.uNb, null); g.bindFramebuffer(g.FRAMEBUFFER, e.nb.f); g.viewport(0, 0, e.nm.l, e.nm.h); use(m, 'norm'); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, e.nm.f); lie(g, UNI.uNb, e.nb.t); use(m, 'lis'); g.drawArrays(g.TRIANGLES, 0, 3);
  g.bindFramebuffer(g.FRAMEBUFFER, e.bos.f); g.viewport(0, 0, e.bos.l, e.bos.h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); if (e.sB.n) { g.enable(g.BLEND); g.blendEquation(g.FUNC_ADD); g.blendFunc(g.ONE, g.ONE); if (e.ta[0] + e.ta[1] > .001) { u = use(m, 'tal'); g.uniform4f(u.uTb, e.ta[0], e.ta[1], 0, 0); g.uniform4fv(u.uTa, TALUS); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) } use(m, 'bos'); g.bindVertexArray(e.sB.v); verse(g, e.sB, 1); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, e.sB.n); g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND) }
  g.bindFramebuffer(g.FRAMEBUFFER, e.des.f); g.viewport(0, 0, 256, 160); g.clear(g.COLOR_BUFFER_BIT); use(m, 'des'); g.enable(g.BLEND); g.blendEquation(g.MAX); g.blendFunc(g.ONE, g.ONE); g.bindVertexArray(e.gO.v); g.drawElements(g.TRIANGLES, e.gO.n, g.UNSIGNED_SHORT, 0); g.blendEquation(g.FUNC_ADD); if (e.sF.n) { use(m, 'fui'); g.bindVertexArray(e.sF.v); verse(g, e.sF, 1); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, e.sF.n) } g.disable(g.BLEND); lie(g, UNI.uDes, e.des.t); g.generateMipmap(g.TEXTURE_2D);
  lie(g, UNI.uBos, e.bos.t); g.enable(g.DEPTH_TEST); g.depthMask(true); g.depthFunc(g.LEQUAL);
  for (let k = 0; k < 2; k++) {
    g.bindFramebuffer(g.READ_FRAMEBUFFER, e.OS[k].f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, e.O[k].f); g.blitFramebuffer(0, 0, 1024, 1024, 0, 0, 1024, 1024, g.DEPTH_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, e.O[k].f); g.viewport(0, 0, 1024, 1024); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(2, 3);
    u = use(m, 'toileO'); g.uniformMatrix4fv(u.uVP, false, e.P[k]); g.uniform4fv(u.uCh, e.ch); g.uniform3fv(u.uCd, e.cd); g.bindVertexArray(e.gO.v); g.drawElements(g.TRIANGLES, e.gO.n, g.UNSIGNED_SHORT, 0);
    u = use(m, 'cordeO'); g.uniformMatrix4fv(u.uVP, false, e.P[k]); g.bindVertexArray(e.gCo.v); g.drawElementsInstanced(g.TRIANGLES, e.gCo.n, g.UNSIGNED_SHORT, 0, e.co.length);
    u = use(m, 'fanO'); g.uniformMatrix4fv(u.uVP, false, e.P[k]); fanions(g, u, e, e.t, NF);
    g.bindBufferBase(g.UNIFORM_BUFFER, 0, s.ubo); u = m.use('omb'); g.uniformMatrix4fv(u.uOmb, false, e.P[k]); g.uniform1f(u.uEch, s.cuit.ech); g.bindVertexArray(s.cuit.a); if (s.cuit.tri > s.cuit.fixe) g.drawElements(g.TRIANGLES, (s.cuit.tri - s.cuit.fixe) * 3, s.cuit.type, s.cuit.fixe * 3 * s.cuit.oct);
    u = m.use('ombi'); g.uniformMatrix4fv(u.uOmb, false, e.P[k]); { const o = s.inst.hampe; g.uniform1f(u.uEch, o.ech); g.bindVertexArray(o.a); g.drawElementsInstanced(g.TRIANGLES, o.tri * 3, o.type, 0, o.n) } g.disable(g.POLYGON_OFFSET_FILL)
  }
  g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindVertexArray(null)
}
/** Air éclairé, calculé avant l'image avec la dernière caméra connue. */
function volume(s, m, e) {
  const g = m.g, D = e.vue; if (!D || e.lu[20] < .002) return; lie(g, UNI.uVol, null); lie(g, UNI.uO0, e.O[0].t); lie(g, UNI.uO1, e.O[1].t); g.bindFramebuffer(g.FRAMEBUFFER, e.vol.f); g.viewport(0, 0, 576, 240); g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.disable(g.BLEND); const u = use(m, 'vol'), C = D.C, d = Math.hypot(C[0], C[1] - 1, C[2] + 2.5); e.Z[0] = Math.max(.4, d - 6.2); e.Z[1] = d + 6.8;
  g.uniformMatrix4fv(u.uPM, false, e.PM); g.uniform3fv(u.uPP, e.PP); g.uniform3fv(u.uPD, e.PD); g.uniform3fv(u.uPC, e.PC); g.uniform3fv(u.uCam, C); g.uniform2f(u.uZ, e.Z[0], e.Z[1]); g.uniformMatrix4fv(u.uInv, false, D.I); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLES, 0, 3); g.bindVertexArray(null); g.bindFramebuffer(g.FRAMEBUFFER, null); g.enable(g.DEPTH_TEST)
}
/** Lumière commune à tous les nuanceurs de la scène. */
function lum(s, m, e, u, vp, mo, C, t, q) {
  const g = m.g, U = e.lu; s._commun(u, vp, mo, C, t, q); g.uniformMatrix4fv(u.uPM, false, e.PM); g.uniform3fv(u.uPP, e.PP); g.uniform3fv(u.uPD, e.PD); g.uniform3fv(u.uPC, e.PC); g.uniform3f(u.uCiel, U[6] * e.am, U[7] * e.am, U[8] * e.am); g.uniform3f(u.uBond, U[9] * e.am * .55, U[10] * e.am * .55, U[11] * e.am * .55); if (u.uLant) g.uniform4fv(u.uLant, e.lant); if (u.uAir) g.uniform1f(u.uAir, U[20]); if (u.uMou) g.uniform1f(u.uMou, U[19] * e.m); g.uniform2f(u.uEcr, m.l, m.h); if (u.uZ) g.uniform2f(u.uZ, e.Z[0], e.Z[1]); if (u.uHaut) { g.uniform3fv(u.uHaut, s.j.fond[0]); g.uniform3fv(u.uBas, s.j.fond[1]) }
}
function dessine(s, m, e, vp, mo, cam, t, q) {
  const g = m.g, C = M4.pt(M4.inv(mo), cam), prem = !e.vue; e.C0 = C; e.vue = { C, I: M4.inv(M4.mul(vp, mo)) }; if (prem) { volume(s, m, e); g.bindFramebuffer(g.FRAMEBUFFER, m.ms.f); g.viewport(0, 0, m.l, m.h) } e.am = lerp(.62, [.50, .74, .46, .66, .34, .52, .72][0], 0); { const A = [.40, .60, .40, .58, .30, .46, .60], a = e.a ?? 0, i = Math.min(5, Math.floor(a)); e.am = lerp(.52, lerp(A[i], A[i + 1], lisse(.26, .74, a - i)), e.m) }
  lie(g, UNI.uX, e.tX); lie(g, UNI.uNm, e.nm.t); lie(g, UNI.uBos, e.bos.t); lie(g, UNI.uDes, e.des.t); lie(g, UNI.uO0, e.O[0].t); lie(g, UNI.uO1, e.O[1].t); lie(g, UNI.uDn, e.eto.t); lie(g, UNI.uDc, e.eto.u); lie(g, UNI.uGrain, e.gra.t); lie(g, UNI.uCo, e.tC); lie(g, UNI.uVol, e.vol.t); g.activeTexture(g.TEXTURE0); g.bindBufferBase(g.UNIFORM_BUFFER, 0, s.ubo); g.depthFunc(g.LEQUAL); g.disable(g.CULL_FACE);
  let u = use(m, 'toile'); lum(s, m, e, u, vp, mo, C, t, q); g.uniform1f(u.uFr, e.fr); g.uniform1f(u.uEnv, e.env); g.uniform4fv(u.uCh, e.ch); g.uniform3fv(u.uCd, e.cd); g.bindVertexArray(e.gT.v); g.drawElements(g.TRIANGLES, e.gT.n, g.UNSIGNED_SHORT, 0);
  { const T = e.ta0 ?? 0, H = e.m * (.10 * lisse(26.6, 28, T) + .40 * lisse(30, 31.8, T)); if (H > .01) { u = use(m, 'noir'); lum(s, m, e, u, vp, mo, C, t, q); g.uniform1f(u.uHau, H); g.bindVertexArray(e.gN.v); g.drawElements(g.TRIANGLES, e.gN.n, g.UNSIGNED_SHORT, 0) } }
  u = use(m, 'cuit'); lum(s, m, e, u, vp, mo, C, t, q); g.uniform1f(u.uLmax, s.j.lmax); g.uniform1f(u.uEch, s.cuit.ech); g.bindVertexArray(s.cuit.a); g.drawElements(g.TRIANGLES, s.cuit.tri * 3, s.cuit.type, 0);
  u = use(m, 'inst'); lum(s, m, e, u, vp, mo, C, t, q); g.uniform1f(u.uLmax, 1); for (const k in s.inst) { const o = s.inst[k]; if (!o.n) continue; g.uniform1f(u.uEch, o.ech); g.bindVertexArray(o.a); g.drawElementsInstanced(g.TRIANGLES, o.tri * 3, o.type, 0, o.n) }
  u = use(m, 'corde'); lum(s, m, e, u, vp, mo, C, t, q); g.bindVertexArray(e.gC.v); g.drawElementsInstanced(g.TRIANGLES, e.gC.n, g.UNSIGNED_SHORT, 0, e.co.length);
  u = use(m, 'fan'); lum(s, m, e, u, vp, mo, C, t, q); g.uniform3fv(u.uFc, e.fc); fanions(g, u, e, t, NF);
  u = use(m, 'sol'); lum(s, m, e, u, vp, mo, C, t, q); g.uniform1f(u.uHoule, 0); for (const o of s.sols) { g.uniform1f(u.uLmax, o.j.lmax); g.uniform1f(u.uEch, o.ech); g.bindTexture(g.TEXTURE_2D, o.t); g.bindVertexArray(o.a); g.drawElements(g.TRIANGLES, o.tri * 3, o.type, 0) }
  g.bindVertexArray(null)
}
/** Après le ciel : air éclairé sur le fond, poussière, pluie. */
function particules(s, m, e, vp, mo, vue, q) {
  const g = m.g; lie(g, UNI.uVol, e.vol.t); g.activeTexture(g.TEXTURE0); const C = e.C0, part = (1 - (q.voile || s.voile)[3]) * (q.lueurs ?? 1); if (!C || part < .01) return; let u; const X = [vue[0], vue[4], vue[8]], Y = [vue[1], vue[5], vue[9]];
  if (e.lu[20] > .003) { u = use(m, 'air'); lum(s, m, e, u, vp, mo, C, e.t, q); g.uniformMatrix4fv(u.uInv, false, e.vue.I); g.uniform1f(u.uPart, part); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLES, 0, 3) }
  // le sol du chantier se dessine en transparence, par-dessus le ciel : il s'y perd au loin, quelle que soit la couleur de la page
  if (e.m > .002) { u = use(m, 'loin'); lum(s, m, e, u, vp, mo, C, e.t, q); g.uniform1f(u.uPage, e.m * part); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
  if (e.sP.n) { u = use(m, 'pou'); lum(s, m, e, u, vp, mo, C, e.t, q); g.uniform3fv(u.uXx, X); g.uniform3fv(u.uYy, Y); g.uniform1f(u.uPart, part); g.bindVertexArray(e.sP.v); verse(g, e.sP, 2); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, e.sP.n) }
  if (e.plu > .01) { u = use(m, 'plu'); lum(s, m, e, u, vp, mo, C, e.t, q); g.uniform3fv(u.uXx, X); g.uniform1f(u.uPart, part); g.uniform3f(u.uVe, 1.0, -7, 1.4); g.bindVertexArray(e.sG.v); for (const [f, c, l] of [[1 - e.gel, e.t * 6.4, .075], [e.gel, e.ta0 * 6.4, lerp(.075, .012, e.gel)]]) if (f > .01) { g.uniform1f(u.uForce, f * e.plu); g.uniform1f(u.uChute, c); g.uniform1f(u.uLong, l); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, NG) } }
  g.bindVertexArray(null)
}
