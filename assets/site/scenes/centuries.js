// CENTURIES OF FOAM : une île, un plan de ville, trois époques, et la mer. Galerie : le bloc de 1480. Page : huit étapes (e.age de 0 à 8).
// Tout ce qui raconte est une fonction de l'âge ; ce qui vit (houle, voiles, fumées, passants) dépend du temps.
import { M4, Q, V, lerp, borne, lisse, hasard, mod, dUnTrait } from '../moteur.js';
const LIN = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4) };
const mel = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], cloche = (a, b, c, d, x) => lisse(a, b, x) * (1 - lisse(c, d, x)), DEG = 180 / Math.PI;
/** Valeur (nombre ou couleur) entre des repères [âge, valeur], en douceur. */
const cle = (K, a) => { let i = 0; while (i < K.length - 1 && a >= K[i + 1][0]) i++; if (i === K.length - 1 || a <= K[0][0]) return K[i][1]; const k = lisse(K[i][0], K[i + 1][0], a), u = K[i][1], v = K[i + 1][1]; return typeof u === 'number' ? u + (v - u) * k : mel(u, v, k) };

// ================================================================== nuanceurs
// L'eau, commune à tous les objets : niveau, absorption, caustiques. uN : niveau de la mer ; uLent : avant de la caméra et plan de l'objectif (vue à fleur d'eau).
const VAGUE = `uniform float uN,uHou,uTm;float ampl(vec2 p){return mix(.35,1.,smoothstep(3.6,7.5,length((p-vec2(-.3,-3.6))*vec2(1.,.8))));}
float vague(vec2 p){return .5*sin(dot(p,vec2(1.15,.42))+uTm*.85)+.3*sin(dot(p,vec2(-.72,1.9))+uTm*1.2+1.)+.2*sin(dot(p,vec2(2.9,-1.7))+uTm*1.75);}
float niveau(vec2 p){return uN+uHou*ampl(p)*vague(p)+.010*sin(uTm*.62+p.x*1.3+sin(p.y*1.1));}`;
const MER = VAGUE + `uniform float uM,uDeb;uniform vec4 uLent;uniform vec3 uAbs,uDif,uAmb;uniform sampler2D uGrain;
float bord(vec2 p){return max(max(abs(p.x)-4.,p.y),-5.-p.y);}
float caust(vec2 p){vec2 a=texture(uGrain,p*.23+uTm*vec2(.011,.006)).gb,b=texture(uGrain,p*.31-uTm*vec2(.009,.012)+.37).gb;float k=min(a.x,b.x);return pow(1.-k,7.)*2.4;}
vec3 fondMer(vec3 d){return uDif*(.62+1.25*smoothstep(-.42,.10,d.y));}
vec3 noyer(vec3 c,vec3 p,float jour){vec3 d=p-uCam;float D=length(d),k=min(uLent.w/max(dot(d,uLent.xyz),1e-4),1.);vec3 q=uCam+d*k;float s=niveau(p.xz)-p.y,sq=niveau(q.xz)-q.y,f=(max(s,0.)+max(sq,0.))/max(abs(s)+abs(sq),1e-4);if(f<=0.)return c;float L=D*(1.-k)*f;
if(s>0.){c*=exp(-uAbs*s*1.1);c*=1.+(caust(p.xz+s*uSol.xz/max(uSol.y,.35))*1.5-.32)*exp(-s*1.2)*smoothstep(0.,.07,s)*jour;}vec3 T=exp(-uAbs*L);return c*T+fondMer(d/D)*(1.-T);}`;
const FENETRE = `if(vB>0.){float h=fract(vB*.61803),j=smoothstep(h,h+.06,vR.y*1.06);c=mix(c,vec3(3.1,1.55,.52)*(.5+.65*fract(vB*.377)),j);}`;
// Une surface d'eau : le bloc de la galerie et la mer sans fin de la page partagent le même calcul.
const F_MER = `uniform highp sampler2D uRel,uHauts;uniform sampler2D uRide,uVue;uniform mat4 uVPp;uniform vec4 uVoile;uniform vec3 uHor,uZen,uBasE,uHautE,uClairE,uLueurC,uSolV,uHoriz,uAstre;uniform vec2 uEcran;uniform float uEc,uRefl;uniform vec3 uNiv;uniform vec4 uPf[6],uPl[6];in vec3 vS;in float vHo;out vec4 o;
vec3 halo(vec3 d){float s=max(dot(d,uSolV),0.);return uLueurC*(pow(s,5.)*.26+pow(s,36.)*.6)*exp(-max(d.y,0.)*3.2);}
vec4 relief(vec2 p){vec2 u=(p-vec2(-12.,-18.))/vec2(24.,22.);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(1.5,1.5,1.5,-1.35);return texture(uRel,(u*vec2(192.,176.)+.5)/vec2(193.,177.));}
float haut(vec2 p){vec2 u=(p-vec2(-.2,-4.))/13.6;if(abs(u.x)>.5||abs(u.y)>.5)return -9.;return 5.-6.*textureLod(uHauts,vec2(u.x+.5,.5-u.y),0.).r;}
/** Distance au bord de la plateforme la plus proche (et place le long de ce bord). */
vec2 pont(vec2 p){vec2 r=vec2(9.,0.);for(int i=0;i<6;i++){if(uPl[i].z<=0.)continue;vec2 v=p-uPf[i].xy;v=vec2(v.x*uPf[i].z-v.y*uPf[i].w,v.x*uPf[i].w+v.y*uPf[i].z);vec2 b=abs(v)-uPl[i].xy;float D=length(max(b,0.))+min(max(b.x,b.y),0.);if(D<r.x)r=vec2(D,v.x+v.y+float(i)*3.);}return r;}
/** Reflet : le rayon suit les hauteurs vues de dessus, et prend sa couleur dans l'image précédente. */
vec4 miroir(vec3 P,vec3 R,float g){float t=.035+.012*g,tp=0.;for(int i=0;i<20;i++){vec3 q=P+R*t;if(q.y>4.7)break;float h=haut(q.xz);if(h>q.y&&h>uN+.02){float a=tp,b=t;for(int k=0;k<4;k++){float m=(a+b)*.5;q=P+R*m;if(haut(q.xz)>q.y)b=m;else a=m;}q=P+R*b;vec4 c=uVPp*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5,v=smoothstep(vec2(0.),vec2(.04),u)*smoothstep(vec2(0.),vec2(.04),1.-u);return vec4(textureLod(uVue,clamp(u,0.,1.),0.).rgb,v.x*v.y*step(0.,c.w));}tp=t;t*=1.29;}return vec4(0.);}
void main(){vec2 p=vS.xz;float bo=bord(p);
#ifdef LARGE
if(uDeb<90.){if(bo<0.)discard;float l=texture(uGrain,p*.35).r;if(bo>uDeb*(.75+.5*l))discard;}
#endif
vec3 W=uCam-vS;float dist=length(W);W/=dist;if(dist*max(dot(-W,uLent.xyz),0.)<uLent.w)discard;
vec4 r=relief(p);if(uM<1.)r+=vec4(2.,2.,2.,-1.9)*(1.-smoothstep(.30,1.,uM))*smoothstep(6.,7.5,length(p-vec2(-.3,-4.5)));float t1=clamp((uN-uNiv.x)/(uNiv.y-uNiv.x),0.,1.),t2=clamp((uN-uNiv.y)/(uNiv.z-uNiv.y),0.,1.),pr=vS.y-r.w,d=mix(mix(r.x,r.y,t1),r.z,t2);d=mix(d,pr*1.9,4.*t2*(1.-t2));
float loin=smoothstep(7.,45.,dist),pres=1.-smoothstep(3.,16.,dist);
vec2 g=(texture(uRide,p*.21+uTm*vec2(.012,.007)).xy-.5)*1.1+(texture(uRide,p*.63-uTm*vec2(.017,.021)).xy-.5)*.85+(texture(uRide,p*1.9+uTm*vec2(.05,-.03)).xy-.5)*.5*pres;
g+=uHou*vec2(.5*1.15*cos(dot(p,vec2(1.15,.42))+uTm*.85)-.3*.72*cos(dot(p,vec2(-.72,1.9))+uTm*1.2+1.)+.2*2.9*cos(dot(p,vec2(2.9,-1.7))+uTm*1.75),.5*.42*cos(dot(p,vec2(1.15,.42))+uTm*.85)+.3*1.9*cos(dot(p,vec2(-.72,1.9))+uTm*1.2+1.)-.2*1.7*cos(dot(p,vec2(2.9,-1.7))+uTm*1.75))*1.4;
float calme=mix(1.,.45,smoothstep(.35,.05,pr));vec3 N=normalize(vec3(-g.x*.34*calme,1.,-g.y*.34*calme));N=normalize(mix(N,vec3(0,1,0),loin*.75));
float nv=max(dot(N,W),0.),F=.025+.90*pow(1.-nv,3.7)*mix(1.,.78,loin);vec3 R=reflect(-W,N);R.y=abs(R.y);
float ombre=uOmbK.x>0.?mix(1.,pcf(uOS,vS,vec3(0,1,0))*pcf(uOD,vS,vec3(0,1,0)),1.-loin):1.;vec3 so=uSolC0*uSolB*max(uSol0.y,0.)+uSolC*max(uSol.y,0.)*uDyn,jour=(uCube[2]*uAmb+so*ombre)*uExpo;float cl=lu(jour)/1.12;
vec4 n=texture(uGrain,p*.42+uTm*vec2(.006,.004)),n2=texture(uGrain,p*1.25-uTm*vec2(.011,.006)),n3=texture(uGrain,p*.11+uTm*.003);
// le corps de l'eau : clair et transparent au bord, plein au large
float prof=smoothstep(.40,1.05,pr*mix(.62,1.,clamp(uAbs.x*.6-.2,0.,1.)));if(uM>0.)prof=max(prof,smoothstep(3.3,3.95,abs(p.x))*smoothstep(-4.6,-3.9,p.y)*smoothstep(.22,.5,pr)*uM);vec3 corps=mix(mix(uClairE,uDif,smoothstep(.0,.75,pr)),uDif*.86,smoothstep(.7,1.6,pr))*mix(.55,1.,ombre);corps=mix(corps,mix(uClairE,uDif,.60),smoothstep(1.5,.15,d)*.55*prof);corps*=mix(.80,1.22,texture(uGrain,p*vec2(.030,.055)+uTm*vec2(.0016,.001)).r);corps*=1.+clamp(dot(g,normalize(uSol.xz+1e-4))*-.60,-.34,.75)*mix(.35,1.,prof)*(1.-loin*.55);corps+=uClairE*max(vHo,0.)*.10*prof;float opa=clamp(uAbs.x*.5,.10,1.);float A=mix(smoothstep(.0,.5,pr)*.30*opa,1.,prof);if(uDeb<=0.)A=mix(A,1.,smoothstep(-.30,.10,bord(p-W.xz/max(W.y,.06)*max(pr,0.))));
// l'écume : ressac au bord, collerette autour de ce qui flotte, crêtes au large
float dent=mix(n2.g,n.g,.35),e=0.;
if(d<1.2&&uEc>0.){float w=fract(d*3.1+uTm*.16+n3.r*1.9+n.r*.35),q=smoothstep(.0,.05,w)*(1.-smoothstep(.10,.86,w)),seuil=mix(.10,.93,smoothstep(.04,.80,w)),v=smoothstep(.95,.30,d)*smoothstep(-.02,.06,d);
e=max(e,q*v*smoothstep(seuil-.16,seuil+.10,1.-dent*.92)*(.55+.6*n3.a));e=max(e,smoothstep(.055+.03*n.r,.012,pr)*(.45+.75*smoothstep(.75,.25,dent)));e=max(e,smoothstep(.17,.03,pr)*smoothstep(.62,.30,dent)*.7);}
vec2 pt=uPl[0].w>0.?pont(p):vec2(9.,0.);if(dist<16.&&pt.x>.06){vec2 pw=p+(n2.rb-.5)*.034+(n.rb-.5)*.03;float k=0.;for(int i=0;i<7;i++){float a=float(i)*2.4+uTm*.05,z=.018+.0125*float(i),h=haut(pw+vec2(cos(a),sin(a))*z)-uN;k+=smoothstep(.0,.03,h)*(1.-smoothstep(.13,.16,h)*(1.-smoothstep(.42,.47,h)))*(1.-.09*float(i));}e=max(e,smoothstep(.10,.75,k*.19+(.42-dent)*.55)*.85*smoothstep(.06,.16,pt.x));}
if(pt.x<.6){float w=.030+.055*n.r+.022*sin(uTm*.9+pt.y*2.3)+.012*sin(uTm*1.7-pt.y*5.1),b=fract(pt.x*5.2-uTm*.10+n.g*.5);e=max(e,smoothstep(w+.02,w*.25,pt.x)*smoothstep(.80,.34,dent)*.92);e=max(e,smoothstep(.0,.10,b)*(1.-smoothstep(.10,.34,b))*smoothstep(.46,.10,pt.x)*smoothstep(.58,.36,dent)*.42);corps*=mix(.50,1.,smoothstep(-.02,.16,pt.x));}
e*=uEc;float mo=texture(uGrain,vec2(dot(p,vec2(.92,.39))*.55,dot(p,vec2(-.39,.92))*2.3)+uTm*vec2(.008,.035)).g,cr=smoothstep(.50,.66,n3.r*.55+n.a*.45)*smoothstep(.20,.04,mo)*smoothstep(-.1,.55,vHo)*prof*(1.-smoothstep(14.,42.,dist));e=max(e,cr*.75*uEc);
#ifdef LARGE
if(uDeb<90.){float f=uDeb*(.75+.5*texture(uGrain,p*.35).r)-bo,w=clamp(uDeb*.30,.03,.9);e=max(e,smoothstep(w,.0,f)*(.35+.75*smoothstep(.75,.35,dent)));}
#endif
e=clamp(e,0.,1.);vec3 ciel=mix(uHor,uZen,smoothstep(0.,.75,R.y))+halo(R);
if(uRefl>0.&&dist<18.){vec3 Rm=reflect(-W,normalize(mix(N,vec3(0,1,0),.45)));Rm.y=max(abs(Rm.y),.012);vec4 mi=miroir(vS,Rm,fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))));ciel=mix(ciel,mi.rgb,mi.a*uRefl*(1.-smoothstep(10.,18.,dist)));}
float ru=mix(520.,70.,loin),sc=pow(max(dot(R,uAstre),0.),ru);vec3 ec=(uSolC*uDyn+uSolC0*uSolB*step(.5,1.-uDyn))*uExpo*ombre*(sc*mix(5.,1.6,loin)+pow(max(dot(R,uAstre),0.),22.)*.10);
vec3 mousse=vec3(.93,.90,.82)*jour*.80,c=corps*A*(1.-F)+ciel*F+ec;float al=1.-(1.-A)*(1.-F);c=mix(c,mousse,e*.94);al=mix(al,1.,e*.94);
float br=smoothstep(16.,120.,dist);vec3 fondE=mix(uBasE,uHautE,smoothstep(0.,1.,gl_FragCoord.y/uEcran.y))+halo(-W)+uHoriz*.35;c=mix(c,fondE*al,br*.88);al=mix(al,1.,br);o=vec4(mix(c,uVoile.rgb*al,uVoile.a),al);}`;
const N_LARGE = `#version 300 es
precision highp float;layout(location=0) in vec2 aP;uniform mat4 uVP,uMod;uniform vec3 uCen;out vec3 vS;out float vHo;${VAGUE}
void main(){vec2 p=uCen.xz+aP;vHo=vague(p);vS=vec3(p.x,mix(niveau(p),uN,smoothstep(14.,40.,length(aP))),p.y);gl_Position=uVP*uMod*vec4(vS,1.);}`;
const PLEIN = `#version 300 es
precision highp float;out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,.99998,1.);}`;
// Le ciel de la page (lueur du couchant) et, à fleur d'eau, ce qu'on voit sous la surface quand rien n'arrête le regard. uCoup 1 : le ménisque, par-dessus tout.
const F_CIEL = `in vec2 vU;out vec4 o;uniform mat4 uInv;uniform vec3 uLueurC,uSolV,uHoriz;uniform vec4 uVoile;uniform int uCoup;
void main(){vec4 a=uInv*vec4(vU*2.-1.,.5,1.);vec3 d=normalize(a.xyz/a.w-uCam);vec3 q=uCam+d*uLent.w/max(dot(d,uLent.xyz),1e-3);float h=q.y-niveau(q.xz);
if(uCoup==1){float w=max(fwidth(h),1e-5),x=h/w;float l=exp(-pow((x-1.5)/2.2,2.)),z=exp(-pow((x+5.)/6.,2.));vec3 c=fondMer(vec3(0,.1,0))*2.6;o=vec4(c*l*.8,l*.55+z*.42*step(x,1.5));return;}
if(h<0.){float s=max(dot(d,normalize(vec3(uSol.x,.55,uSol.z))),0.),r=texture(uGrain,vec2(atan(d.x,-d.z)*1.7+d.y*.5,uTm*.012)).r;vec3 c=fondMer(d);c+=c*smoothstep(.45,.8,r)*smoothstep(-.6,.0,d.y)*(.35+.9*s);o=vec4(c,1.);return;}
float s=max(dot(d,uSolV),0.);vec3 c=uHoriz*exp(-max(d.y,0.)*11.)+uLueurC*(pow(s,5.)*.26+pow(s,36.)*.6)*exp(-max(d.y,0.)*3.2)+uLueurC*vec3(3.4,2.6,1.6)*smoothstep(.99955,.99985,s);o=vec4(c*(1.-uVoile.a),0.);}`;

/** Remplace des motifs dans un nuanceur du moteur ; un motif absent est une erreur, pas un silence. */
function relie(t, paires) { for (const [a, b] of paires) { if (!t.includes(a)) throw new Error('motif absent : ' + a.slice(0, 40)); t = t.replace(a, () => b) } return t }
function* programmes(m) {
  const g = m.g, src = nom => { m.use(nom); const L = g.getAttachedShaders(m.progs[nom].p), v = L.find(o => g.getShaderParameter(o, g.SHADER_TYPE) === g.VERTEX_SHADER); return [g.getShaderSource(v), g.getShaderSource(L.find(o => o !== v))] };
  const [nc, fc] = src('cuit'), [ni, fi] = src('inst'), [ns, fs] = src('sol'), avant = 'float lu(vec3 c)', SOLEIL = 'uniform vec3 uSol0,uSolC0,uSolB,uCouC,uCouD;uniform float uDyn;', lumiere = [[avant, SOLEIL + MER + '\nuniform sampler2D uReverb;uniform vec2 uNuit;uniform float uClar;uniform vec4 uProj[3];\nvec3 projo(vec3 p,vec3 n){vec3 e=vec3(0.);if(uNuit.y>0.&&p.y>.27)for(int i=0;i<3;i++){vec3 q=uProj[i].xyz-p;float r=dot(q,q);e+=vec3(.62,.44,.24)*uProj[i].w*max(dot(n,q)/sqrt(r),0.)*(1.-smoothstep(1.2,3.2,r))/(r+.10);}return e*(1.-.5*max(n.y,0.));}\n' + avant]];
  // lueur des réverbères sur le sol et le bas des murs
  const GLOW = 'uCouC*(.34*pow(max(dot(N,uCouD)*.5+.5,0.),1.7))'; // le ciel du couchant éclaire les façades tournées vers lui, même celles que le soleil rasant n'atteint pas
  const REV = `if(uNuit.x>0.){vec2 rv=texture(uReverb,(vS.xz-vec2(-4.,-7.))/vec2(8.,7.2)).rg;E+=vec3(2.6,1.35,.46)*rv.r*rv.r*3.*uNuit.y*smoothstep(rv.g-.02,rv.g+.02,uNuit.x*1.05)*GG;}`;
  const corps = [['E=cube(N)*vL.r+', 'E=cube(N)*uAmb*vL.r+' + GLOW + '*vL.r+projo(vS,N)*vL.r+uSolC0*uSolB*(1.-uDyn)*max(dot(N,uSol0),0.)*so*mix(1.,vL.r,.35)+uDyn*'],
    ['float l=lu(E),sl=lu(uSolC)*nl,part=sl>.001?clamp((l-amb*.8)/sl,0.,1.):0.;so=part;if(uOmbK.y>0.&&part>0.){float d=pcf(uOD,vS,N);E=max(E-uSolC*nl*part*(1.-d),E*.12);so*=d;}occ=clamp(l/max(amb,.05),0.,1.);',
      `float n0=max(dot(N,uSol0),0.),l=lu(E),sl=lu(uSolC0)*n0,part=sl>.001?clamp((l-amb*.8)/sl,0.,1.):0.;vec3 D=uSolC0*n0*part,A=max(E-D,E*.12);float d=uOmbK.y>0.?pcf(uOD,vS,N):1.;so=part*d*lu(uSolB);E=A*uAmb+D*uSolB*d;if(uDyn>0.){float s2=nl>0.?pcf(uOS,vS,N)*d:0.;E+=uSolC*nl*s2*uDyn;so=mix(so,s2,uDyn);}occ=clamp(l/max(amb,.05),0.,1.);E+=${GLOW}*occ+projo(vS,N)*(.4+.6*occ);${REV.replace('GG', '(.35+.65*max(N.y,0.))*exp(-max(vS.y-.42,0.)*4.5)')}`],
    ['vec3 env=cube(R)*', 'vec3 env=cube(R)*uAmb*'], ['env+=uCube[2]*1.6', 'env+=uCube[2]*uAmb*1.6'], ['vec3 sp=uSolC*', 'vec3 sp=(uSolC*uDyn+uSolC0*uSolB*(1.-uDyn))*'], ['c=brume(c,vS)*uExpo;', 'FEN;c=noyer(c*uExpo*uClar,vS,clamp(so+.25,0.,1.));']];
  const etats = 'layout(std140) uniform Etats{vec4 R[250];};flat out vec4 vR;flat out float vB;', lire = 'flat in vec4 vR;flat in float vB;';
  const vc = relie(nc, [['centroid out vec3 vC', etats + 'uniform float uSocle;centroid out vec3 vC'], ['if(aK.y>0u)vX.y*=.72+.28*sin(uT*9.+p.x*7.)*sin(uT*13.7+p.z*5.);', 'vR=R[aK.x];vB=float(aK.y);if(abs(vR.w-2.)<.5)p.y-=uSocle;']]);
  const VASE = `vec3 K=vC;if(vR.z>0.){vec4 g=texture(uGrain,vS.xz*.55+vS.y*vec2(.43,.31)),h=texture(uGrain,(vS.xy+vS.zz)*1.3);float u=vR.z*smoothstep(uN+.03,uN-.08,vS.y);K=mix(K,mix(vec3(.21,.19,.12),vec3(.10,.155,.045),smoothstep(.35,.6,g.r))*(.55+.8*h.a),u*smoothstep(.46,.70,g.a*.6+h.r*.45+max(N.y,0.)*.10)*.80);}`;
  const DEHORS = 'if(uDeb<90.&&HORS&&bord(vS.xz)>uDeb*.7-3.2)discard;', coupe = 'float hb=fract(sin(dot(floor(vS*vec3(17.,12.,17.)+.5),vec3(12.99,78.23,37.72)))*43758.5);if(vS.y>vR.x-hb*.10)discard;';
  const fx = k => { const s = relie(fc, [...lumiere, ['centroid in vec3 vC', lire + 'centroid in vec3 vC'], ...corps.map(([a, b]) => [a, b.replace('FEN;c=noyer(', FENETRE + 'if(abs(vR.w-2.)<.5)c*=uExpo;else c=noyer(')])]), i = s.indexOf('void main(){'), t = s.slice(i + 12), n = t.indexOf(';float m=step'); let u = t.slice(n + 1).replaceAll('vC', 'K'); if (k) u = relie(u, [['occ=clamp(l/max(amb,.05),0.,1.);', 'occ=clamp(l/max(amb,.05),0.,1.);{float f=(1.-smoothstep(.03,.40,occ))*max(vR.z,.8);E=mix(E,(uCube[2]*uAmb+(uSolC0*uSolB*(1.-uDyn)+uSolC*uDyn)*.45)*mix(.38,.85,vR.z),f);K=mix(K,mix(vec3(.44,.36,.27),vec3(.40,.35,.21),vR.z),f);}']]);
    return s.slice(0, i) + 'void main(){' + DEHORS.replace('HORS', 'abs(vR.w-1.)<.5') + (k ? coupe : '') + t.slice(0, n + 1) + VASE + u };
  yield; m.prog('centuries_cuit', vc, fx(0)); m.prog('centuries_coupe', vc, fx(1)); yield;
  m.prog('centuries_inst', relie(ni, [['vec3 s=p;float x=1.', 'if(uVent>0.){float w=uVent*max(aP.y*uEch,0.)*iA.w;p.xz+=w*vec2(sin(uT*1.6+iA.x*2.1+iA.z),cos(uT*1.25+iA.z*1.9))*.5;}vec3 s=p;float x=1.'], ['p=tq(iQ,p*iA.w)+iA.xyz;', 'if(uVent<0.){float g=float(gl_InstanceID),w=abs(p.x),h=uT*(8.+g*.35)+g*2.4,b=smoothstep(-.35,.55,sin(uT*.5+g*1.9));p.y+=(w*.85*sin(h)+max(w-.05,0.)*1.1*sin(h-1.))*b+w*.16;p.z-=max(w-.05,0.)*.25*cos(h)*b;}p=tq(iQ,p*iA.w)+iA.xyz;'], ['void main(){', 'uniform float uVent;void main(){']]), relie(relie(fi, [...lumiere, ...corps.map(([a, b]) => [a, b.replace('FEN;', '')])]), [['void main(){', 'void main(){' + DEHORS.replace('HORS', 'vS.y<2.2').replace('uDeb*.7-3.2', 'max(uDeb*.7-3.2,.3)')]]));
  m.prog('centuries_sol', ns, relie(fs, [...lumiere, ['uniform sampler2D uTex;', 'uniform sampler2D uTex,uTexB,uPart;uniform highp sampler2D uRel;uniform vec4 uMelS;uniform vec2 uLmB;float relH(vec2 p){return texture(uRel,((p+vec2(12.,18.))*8.+.5)/vec2(193.,177.)).w;}'], ['void main(){vec3 c=texture(uTex,vU).rgb;c*=c*uLmax;if(uOmbK.y>0.){float d=pcf(uOD,vS,vec3(0,1,0));vec3 A=uCube[2],S=uSolC*max(uSol.y,0.);c*=mix(mix(vec3(lu(A)/lu(A+S)),A/(A+S),.5),vec3(1.),d);}c=brume(c,vS)*uExpo;',
    `void main(){${DEHORS.replace('HORS', 'uMelS.w<0.')}vec3 c=texture(uTex,vU).rgb;c*=c*uLmax;vec3 N=normalize(cross(dFdx(vS),dFdy(vS)));if(N.y<0.)N=-N;
// lumière rasante : sur la grève, la pente vient de la carte de relief, pas des triangles, dont les facettes feraient des dents
if(uDyn>0.){float lisse=smoothstep(.72,.55,vS.y);if(lisse>0.){const vec2 e=vec2(.17,0.);vec3 L=normalize(vec3(relH(vS.xz-e)-relH(vS.xz+e),.34,relH(vS.xz-e.yx)-relH(vS.xz+e.yx)));N=normalize(mix(N,L,lisse*.9));}}
float q=0.,k=0.,l0=lu(uSolC0)*max(dot(N,uSol0),0.),a0=lu(uCube[2]);vec4 n=texture(uGrain,vS.xz*.55);
if(uMelS.w<0.)q=l0/(l0+a0*.85);else{q=textureLod(uPart,vec2(vU.x,(clamp(vU.y,.004,.996)+uMelS.x)/3.),0.).r;if(uMelS.z>0.){k=smoothstep(-.05,.05,uMelS.z*1.5-.13-length(vS.xz-vec2(.4,-1.5))/5.2+(n.r-.5)*.22);if(k>0.){vec3 b=texture(uTexB,vU).rgb;c=mix(c,b*b*uLmB.x,k);q=mix(q,textureLod(uPart,vec2(vU.x,(clamp(vU.y,.004,.996)+uMelS.y)/3.),0.).r,k);}}}
vec3 A=uCube[2]/a0,S=uSolC0/lu(uSolC0),K=c/max((1.-q)*A+q*S,.05),E=vec3(0.);float d=uOmbK.y>0.?pcf(uOD,vS,vec3(0,1,0)):1.;vec3 am=K*(1.-q)*A,al=K*(1.-q)/(a0*.85);al*=min(1.,mix(.34,.72,smoothstep(.22,.5,al.b/max(al.g,1e-3)))/max(lu(al),1e-3));al.r=min(al.r,al.g*1.45);c=am*uAmb+K*q*S*uSolB*d;float so=q*d;
if(uDyn>0.){float s2=pcf(uOS,vS,vec3(0,1,0))*d;c+=al*uSolC*max(dot(N,uSol),0.)*s2*uDyn;so=mix(so,s2,uDyn);}${REV.replace('GG', '1.')}c+=al*E;
float hw=niveau(vS.xz),mo=smoothstep(hw+.075+.03*(n.r-.5),hw+.012,vS.y)*uM;c*=mix(vec3(1.),vec3(.56,.52,.50),mo*.85);
c=noyer(c*uExpo*uClar,vS,clamp(so*1.3+.1,0.,1.));`]]));
  yield; // la mer, les sillages, le ciel : l'en-tête de lumière du moteur, puis nos calculs
  const tete = fs.slice(0, fs.indexOf('in vec3 vS;')).replace(avant, () => SOLEIL + MER + '\n' + avant);
  m.prog('centuries_large', N_LARGE, tete.replace('precision highp int;', 'precision highp int;\n#define LARGE\n') + F_MER);
  m.prog('centuries_mer', relie(ns, [['uniform float uHoule;out vec3 vS;out vec2 vU;', 'out vec3 vS;out float vHo;' + VAGUE], ['if(uHoule>0.)p.y+=uHoule*(sin(p.x*2.1+uT*1.1)*.5+sin(p.z*2.9-uT*.9+p.x)*.5);', 'vHo=vague(p.xz);p.y+=niveau(p.xz);'], ['vU=aU;', '']]), tete + F_MER);
  m.prog('centuries_sil', N_SIL, tete + F_SIL); m.prog('centuries_ciel', PLEIN, tete + F_CIEL); m.prog('centuries_fil', N_FIL, F_FIL);
  const [nl, fl] = src('lueur'); m.prog('centuries_lueur', nl, relie(fl, [['uniform float uExpo,uPart;void main(){', 'uniform float uExpo,uPart,uTm;uniform vec3 uSolE;uniform sampler2D uGrain;void main(){'], ['float k=1.-d;', `if(vO>.9){float r=sqrt(d);vec2 q=vU*.17+fract(vec2(vO*.377,vO*.713));vec4 g=texture(uGrain,q-uTm*vec2(.002,.006)),h=texture(uGrain,q*2.1+uTm*.004);float b=(1.-smoothstep(.12,.92,r+(.52-g.r*.6-h.a*.4)*1.25))*smoothstep(1.,.66,r)*min(vB.a,1.)*uPart;vec3 N=normalize(vec3(vU+(vec2(g.a,h.r)-.5)*1.3,sqrt(1.-d)+.3));o=vec4(vB.rgb*(.62+.50*dot(N,uSolE))*b*uExpo,b);return;}float k=1.-d;`]]));
  yield; const [no, fo] = src('omb'); m.prog('centuries_omb', relie(no, [['uniform mat4 uOmb;void main(){', 'layout(std140) uniform Etats{vec4 R[250];};uniform mat4 uOmb;void main(){'], ['p=place(P[aK.x],p);', 'p=place(P[aK.x],p);vH=R[aK.x].x-p.y;if(uPlaf>0.&&R[aK.x].w>2.9)p.y=min(p.y,R[aK.x].w-3.);']]).replace('void main(){', 'out float vH;uniform float uPlaf;void main(){'), fo.replace('void main(){', 'in float vH;void main(){if(vH<0.)discard;'));
  for (const n of Object.keys(m.progs)) if (n.startsWith('centuries_')) { yield; const { p, u } = m.progs[n]; g.useProgram(p); for (const [c, i] of [['uGrain', 4], ['uRide', 5], ['uRel', 6], ['uTexB', 7], ['uPart', 8], ['uHauts', 9], ['uVue', 10], ['uReverb', 11]]) if (u[c] && !(c === 'uPart' && n === 'centuries_lueur')) g.uniform1i(u[c], i); const b = g.getUniformBlockIndex(p, 'Etats'); if (b !== g.INVALID_INDEX) g.uniformBlockBinding(p, b, 1) }
}

// ================================================================== textures fabriquées ici : grain (bruit, dentelle), rides, relief et distances au rivage, réverbères
function texture(g, unite, larg, haut, interne, format, type, D, rep, mip) { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + unite); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, interne, larg, haut, 0, format, type, D); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); if (mip) g.generateMipmap(g.TEXTURE_2D); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, rep], [g.TEXTURE_WRAP_T, rep]]) g.texParameteri(g.TEXTURE_2D, k, v); g.activeTexture(g.TEXTURE0); return t }
function* grains(m) {
  if (m._centuries) return m._centuries; const g = m.g, n = 256, h = hasard(41), R = new Float32Array(n * n), A = new Float32Array(n * n), B = new Float32Array(n * n), L = new Float32Array(n * n), H = new Float32Array(n * n);
  const couche = (T, f, k) => { const G = Float32Array.from({ length: f * f }, h), S = new Float32Array(n), I = new Uint16Array(n), J = new Uint16Array(n); for (let i = 0; i < n; i++) { const x = i * f / n, a = Math.floor(x), t = x - a; I[i] = a; J[i] = (a + 1) % f; S[i] = t * t * (3 - 2 * t) } for (let y = 0; y < n; y++) { const a = I[y] * f, b = J[y] * f, t = S[y]; for (let x = 0; x < n; x++) { const i = I[x], j = J[x], s = S[x], p = G[a + i] + (G[a + j] - G[a + i]) * s, q = G[b + i] + (G[b + j] - G[b + i]) * s; T[y * n + x] += (p + (q - p) * t) * k } } };
  for (const [T, L_] of [[R, [[4, .5], [8, .27], [16, .15], [32, .08]]], [A, [[6, .45], [13, .3], [29, .25]]], [B, [[32, .5], [64, .5]]], [H, [[8, .40], [16, .30], [32, .19], [64, .11]]]]) for (const [f, k] of L_) { couche(T, f, k); yield }
  // dentelle : distance à la frontière des cellules les plus proches (deux tailles de mailles)
  for (const [f, k] of [[13, .62], [27, .38]]) { const X = Float32Array.from({ length: f * f * 2 }, h), c = n / f; for (let y = 0; y < n; y++) { if (y % 48 === 47) yield; for (let x = 0; x < n; x++) { const u = x / c, v = y / c, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const o = ((j + q + f) % f * f + (i + p + f) % f) * 2, dx = i + p + X[o] - u, dy = j + q + X[o + 1] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d } else if (d < b) b = d } L[y * n + x] += k * Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) * 1.55) } } yield }
  const D = new Uint8Array(n * n * 4), N = new Uint8Array(n * n * 4), z = (T, x, y) => T[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) { if (y % 64 === 63) yield; for (let x = 0; x < n; x++) { const i = y * n + x, o = i * 4; D[o] = R[i] * 255; D[o + 1] = L[i] * 255; D[o + 2] = B[i] * 255; D[o + 3] = A[i] * 255; N[o] = 128 + borne((z(H, x + 1, y) - z(H, x - 1, y)) * 6, -1, 1) * 127; N[o + 1] = 128 + borne((z(H, x, y + 1) - z(H, x, y - 1)) * 6, -1, 1) * 127; N[o + 2] = H[i] * 255; N[o + 3] = 255 } } yield;
  const q = m.pour; m.pour = null; try { return m._centuries = { grain: texture(g, 4, n, n, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, D, g.REPEAT, true), ride: texture(g, 5, n, n, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, N, g.REPEAT, true) } } finally { m.pour = q } // au moteur, pas à la scène : elles servent encore quand on revient
}
const LX = 193, LZ = 177, NIV = [0, .10, .72];
/** Hauteurs du terrain, et distance signée au rivage pour trois niveaux de la mer. */
function* lireRelief(s) {
  const T = s.j.notes.relief, N = LX * LZ, H = new Float32Array(N), D = new Float32Array(N * 4); let i = 0, tete = 0; for (let y = 0; y < LZ; y++) { let v = 0; for (let x = 0; x < LX; x++, i++) { const d = T.charCodeAt(i) - 300; v = x ? v + d : tete = (y ? tete : 0) + d; H[i] = v / 100 } }
  for (const [k, n] of NIV.entries()) { yield; const F = [new Float32Array(N).fill(99), new Float32Array(N).fill(99)], terre = i => H[i] > n; for (let y = 1; y < LZ - 1; y++) for (let x = 1; x < LX - 1; x++) { const i = y * LX + x, a = terre(i); for (const j of [i + 1, i - 1, i + LX, i - LX]) if (terre(j) !== a) { const t = (n - H[i]) / (H[j] - H[i]) * .125; F[a ? 1 : 0][i] = Math.min(F[a ? 1 : 0][i], t) } }
    for (const f of F) { yield; const p = .125, q = p * Math.SQRT2; for (let y = 1; y < LZ; y++) for (let x = 1; x < LX - 1; x++) { const i = y * LX + x; f[i] = Math.min(f[i], f[i - 1] + p, f[i - LX] + p, f[i - LX - 1] + q, f[i - LX + 1] + q) } for (let y = LZ - 2; y >= 0; y--) for (let x = LX - 2; x > 0; x--) { const i = y * LX + x; f[i] = Math.min(f[i], f[i + 1] + p, f[i + LX] + p, f[i + LX + 1] + q, f[i + LX - 1] + q) } }
    for (let i = 0; i < N; i++) D[i * 4 + k] = borne(terre(i) ? -F[1][i] : F[0][i], -.6, 1.5) }
  for (let i = 0; i < N; i++) D[i * 4 + 3] = H[i]; s.H = H; const g = s.m.g; return texture(g, 6, LX, LZ, g.RGBA16F, g.RGBA, g.FLOAT, D, g.CLAMP_TO_EDGE, false);
}
const hauteur = (s, x, z) => { const u = borne((x + 12) * 8, 0, LX - 1.01), v = borne((z + 18) * 8, 0, LZ - 1.01), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = s.H, k = j * LX + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + LX] * (1 - a) + H[k + LX + 1] * a) * b };
/** Carte de la lueur des réverbères au sol : rouge, la force ; vert, l'ordre d'allumage. */
function* lueurs(g, L) {
  const X = 384, Z = 344, D = new Uint8Array(X * Z * 2), P = []; for (let i = 0; i < L.length; i += 4) P.push([L[i], L[i + 2], borne(Math.hypot(L[i] - 1.6, L[i + 2] + 5.6) / 6.6)]);
  for (let j = 0; j < Z; j++) { if (j % 32 === 31) yield; for (let i = 0; i < X; i++) { const x = -4 + (i + .5) / X * 8, z = -7 + (j + .5) / Z * 7.2; let s = 0, m = 0, o = 0; for (const p of P) { const d = (x - p[0]) ** 2 + (z - p[1]) ** 2; if (d > .6) continue; const v = .006 / (d + .018) ** 1.25 * (1 - d / .6); s += v; if (v > m) { m = v; o = p[2] } } D[(j * X + i) * 2] = 255 * Math.sqrt(Math.min(1, s)); D[(j * X + i) * 2 + 1] = o * 255 } }
  return texture(g, 11, X, Z, g.RG8, g.RG, g.UNSIGNED_BYTE, D, g.CLAMP_TO_EDGE, false);
}
/** Anneaux de plus en plus larges autour du point sous la caméra : la mer jusqu'à l'horizon. */
function anneaux(g) {
  const S = 80, A = 46, P = [0, 0], I = []; for (let a = 0; a < A; a++) { const r = .10 * Math.pow(2600, a / (A - 1)); for (let k = 0; k < S; k++) { const f = (k + (a & 1) * .5) / S * Math.PI * 2; P.push(Math.cos(f) * r, Math.sin(f) * r) } }
  for (let k = 0; k < S; k++) I.push(0, 1 + (k + 1) % S, 1 + k); for (let a = 0; a < A - 1; a++) for (let k = 0; k < S; k++) { const i = 1 + a * S + k, j = 1 + a * S + (k + 1) % S, u = i + S, v = j + S; if (a & 1) I.push(i, j, v, i, v, u); else I.push(i, j, u, j, v, u) }
  const a = g.createVertexArray(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(P), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 8, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), g.STATIC_DRAW); g.bindVertexArray(null); return { a, n: I.length };
}

// ================================================================== sillages : un ruban d'écume qui suit la route de chaque navire
const NS = 14, KS = 24, N_SIL = `#version 300 es
precision highp float;layout(location=0) in vec4 aS;layout(location=1) in vec2 aF;uniform mat4 uVP,uMod;uniform vec3 uCam;uniform vec4 uNav[${NS}],uCoq[${NS}];out vec3 vS;out vec4 vC;flat out vec4 vNav,vCoq;${VAGUE}
void main(){int i=gl_VertexID/${(KS + 1) * 2};vNav=uNav[i];vCoq=uCoq[i];vS=vec3(aS.x,niveau(aS.xy)+.006,aS.y);vC=vec4(aS.zw,aF);gl_Position=uVP*uMod*vec4(vS,1.);vec4 q=uVP*uMod*vec4(mix(vS,uCam,.007),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`;
const F_SIL = `in vec3 vS;in vec4 vC;flat in vec4 vNav,vCoq;out vec4 o;uniform vec4 uVoile;void main(){if(vC.z<=.003||uDeb<90.&&bord(vS.xz)>uDeb*.8)discard;vec2 p=vS.xz,q=p-vNav.xy,k=uCam.xz-p;float lk=length(k)+1e-4;k/=lk;
// le regard, de l'eau vers l'œil, traverse-t-il la coque du navire ? alors il n'y a pas d'écume à voir ici
vec2 P=vec2(dot(q,vNav.zw),q.x*vNav.w-q.y*vNav.z),K=vec2(dot(k,vNav.zw),k.x*vNav.w-k.y*vNav.z)+1e-5,q0=(vec2(-vCoq.z,-vCoq.x)-P)/K,q1=(vCoq.yx-P)/K,lo=min(q0,q1),hi=max(q0,q1);float s0=max(max(lo.x,lo.y),0.);if(s0<min(hi.x,hi.y)&&s0*(uCam.y-vS.y)<vCoq.w*lk)discard;float u=abs(vC.x),v=vC.y,dist=length(uCam-vS);if(dist*max(dot((vS-uCam)/dist,uLent.xyz),0.)<uLent.w)discard;
float dent=mix(texture(uGrain,p*1.7+uTm*vec2(.012,-.007)).g,texture(uGrain,p*.75-uTm*vec2(.006,.009)).g,.45),n=texture(uGrain,p*.9).r;
float bras=smoothstep(.34,.0,abs(u-.70+.10*(n-.5)))*smoothstep(1.,.86,u)*pow(1.-v,1.15),fil=smoothstep(.46,.05,u)*pow(1.-v,.65)*smoothstep(.0,.05,v)*.85,av=smoothstep(.16,.0,v)*smoothstep(1.,.3,u);
float s=max(max(bras,fil),av),e=smoothstep(1.02-s,1.22-s*.9,1.-dent*.80+.10*n)*vC.z;vec3 so=uSolC0*uSolB*max(uSol0.y,0.)+uSolC*max(uSol.y,0.)*uDyn,jour=(uCube[2]*uAmb+so*pcf(uOS,vS,vec3(0,1,0))*pcf(uOD,vS,vec3(0,1,0)))*uExpo;float a=clamp(e,0.,1.)*.92;o=vec4(mix(vec3(.93,.90,.82)*jour*.82*a,uVoile.rgb*a,uVoile.a),a);}`;
function rubans(g) {
  const o = { D: new Float32Array(NS * (KS + 1) * 2 * 6), N: new Float32Array(NS * 4), C: new Float32Array(NS * 4), a: g.createVertexArray(), b: g.createBuffer(), n: NS * KS * 6 }, I = []; for (let i = 0; i < NS; i++) for (let k = 0; k < KS; k++) { const p = (i * (KS + 1) + k) * 2; I.push(p, p + 1, p + 2, p + 1, p + 3, p + 2) }
  g.bindVertexArray(o.a); g.bindBuffer(g.ARRAY_BUFFER, o.b); g.bufferData(g.ARRAY_BUFFER, o.D.byteLength, g.DYNAMIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 24, 16); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), g.STATIC_DRAW); g.bindVertexArray(null); return o;
}
const _p = [0, 0, 0];
/** Pas d'écume sur une coque : demi-largeur, longueur vers l'avant, vers l'arrière, hauteur du bord ; le nuanceur du sillage l'ôte. */
const COQUES = { galion: [.15, .52, .80, .13], caravelle: [.10, .40, .44, .10], caraque: [.12, .46, .66, .12], cargo: [.27, 1.35, 1.55, .16], caboteur: [.17, .72, .88, .12], vedette: [.10, .38, .52, .07], voilier: [.15, .80, .92, .13], fret: [.12, .38, .45, .08], vedaile: [.08, .22, .28, .05], navire: [.11, .44, .48, .10] };
const coque = (S, i, x, z, c, q) => { const a = i * 4; S.N[a] = x; S.N[a + 1] = z; S.N[a + 2] = Math.sin(c); S.N[a + 3] = Math.cos(c); for (let k = 0; k < 4; k++) S.C[a + k] = q[k] };
/** Ruban i : route(u) remplit _p (x, z) ; u : position actuelle ; L : longueur en unités de u ; largeurs au départ et à la fin ; force. */
function sillage(R, i, route, u, L, l0, l1, f) {
  const D = R.D; let o = i * (KS + 1) * 12; if (f <= .003) { for (let k = 0; k < (KS + 1) * 2; k++, o += 6) { D[o] = D[o + 1] = 0; D[o + 4] = 0 } return } let x0 = 0, z0 = 0, nx = 0, nz = 0;
  for (let k = 0; k <= KS; k++) { const v = k / KS; route(u - Math.pow(v, 1.25) * L); const x = _p[0], z = _p[1]; if (k === 0) { route(u + L * .02); nx = _p[1] - z; nz = x - _p[0] } else { nx = z0 - z; nz = x - x0 } const h = Math.hypot(nx, nz) || 1, l = l0 + (l1 - l0) * Math.pow(v, .8); for (let c = -1; c < 2; c += 2) { D[o] = x + nx / h * l * c; D[o + 1] = z + nz / h * l * c; D[o + 2] = c; D[o + 3] = v; D[o + 4] = f; D[o + 5] = l; o += 6 } x0 = x; z0 = z }
}

// ================================================================== le fil du conseiller : de la maison où le pain manque au champ vide
const N_FIL = `#version 300 es
precision highp float;layout(location=0) in vec3 aA;layout(location=1) in vec3 aB;layout(location=2) in vec4 aC;uniform mat4 uVP,uMod;uniform vec2 uEcran;out vec4 vC;
void main(){vec4 a=uVP*uMod*vec4(aA,1.),b=uVP*uMod*vec4(aB,1.);vec2 d=normalize((b.xy/b.w-a.xy/a.w)*uEcran+1e-5);a.xy+=vec2(-d.y,d.x)*aC.x*aC.z*3.*vec2(uEcran.y/uEcran.x,1.);vC=aC;gl_Position=a;}`;
const F_FIL = `#version 300 es
precision highp float;in vec4 vC;out vec4 o;uniform float uTete,uTm,uForce;uniform vec4 uVoile;void main(){float x=abs(vC.x),s=vC.y;if(s>uTete||uForce<=0.)discard;float an=step(.5,vC.w),c=smoothstep(.30,.16,x),h=exp(-x*x*7.)-.0009;
vec3 ambre=vec3(.82,.42,.055),corail=vec3(.87,.185,.13),t=vC.w>2.5||vC.w>.5&&vC.w<1.5?corail:ambre;float f=fract(s*3.2-uTm*.42),flux=mix(.55+1.25*smoothstep(.0,.55,f)*smoothstep(1.,.86,f),1.,an),bout=mix(1.+2.2*smoothstep(.16,.0,uTete-s),1.,an),pouls=mix(1.,.78+.42*sin(uTm*2.6),step(2.5,vC.w));
vec3 k=(t*c*1.9+vec3(1.,.9,.7)*smoothstep(.13,.04,x)*.9)*flux*bout*pouls+t*h*.55*bout*pouls;float a=c*.82;k*=uForce;a*=uForce;o=vec4(mix(k,uVoile.rgb*a,uVoile.a),a);}`;
function fil(s, id) {
  const g = s.m.g, B = s.boites, P = [], pts = [], toit = (n, k) => { const b = B[id[n]]; return [(b[0] + b[3]) / 2, b[1] + (b[4] - b[1]) * k, (b[2] + b[5]) / 2] }, A = [toit('vieux1', 1), toit('boulangerie', 1), toit('moulin', 1), toit('ferme', .55)]; let S = 0; const seuil = [];
  const ruban = (L, s0, s1, l, type) => { const n = L.length, base = P.length / 10; for (let i = 0; i < n; i++) { const p = L[i], q = L[Math.min(n - 1, i + 1)], r = L[Math.max(0, i - 1)], u = i < n - 1 ? q : [2 * p[0] - r[0], 2 * p[1] - r[1], 2 * p[2] - r[2]], v = s0 + (s1 - s0) * i / (n - 1); for (const c of [-1, 1]) P.push(p[0], p[1], p[2], u[0], u[1], u[2], c, v, l, type) } for (let i = 0; i < n - 1; i++) { const a = base + i * 2; pts.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } };
  for (let i = 0; i < 4; i++) { // l'anneau au pied de chaque bâtiment, puis l'arche vers le suivant
    const b = B[id[['vieux1', 'boulangerie', 'moulin', 'ferme'][i]]], cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, rx = (b[3] - b[0]) / 2 * 1.13 + .03, rz = (b[5] - b[2]) / 2 * 1.13 + .03, L = []; for (let k = 0; k <= 48; k++) { const f = k / 48 * Math.PI * 2, c = Math.cos(f), n = Math.sin(f), e = 1 / Math.pow(Math.abs(c) ** 4 + Math.abs(n) ** 4, .25), x = cx + rx * c * e, z = cz + rz * n * e; L.push([x, Math.max(hauteur(s, x, z), .03) + .035, z]) } seuil.push(S); ruban(L, S, S + .22, .050, i === 0 ? 1 : i === 3 ? 3 : 2); S += .22;
    if (i < 3) { const a = A[i], c = A[i + 1], h = Math.max(a[1], c[1]) + ARC[i], M = []; for (let k = 0; k <= 30; k++) { const u = k / 30, w = 4 * u * (1 - u); M.push([lerp(a[0], c[0], u), lerp(a[1], c[1], u) * (1 - w) + h * w + .02, lerp(a[2], c[2], u)]) } ruban(M, S, S + .78, .075, 0); S += .78 }
  }
  const a = g.createVertexArray(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(P), g.STATIC_DRAW); for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 40, o) } g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(pts), g.STATIC_DRAW); g.bindVertexArray(null); return { a, n: pts.length, S, seuil, A };
}

// ================================================================== rendu : seules les époques présentes sont dessinées
/** Dessine les pièces voulues par plages contiguës. quoi : 1 entières, 2 en chantier, 3 toutes les fixes, 4 les navires. */
function plages(s, E, quoi) {
  const g = s.m.g, P = E.plages, n = s.np, c = s.cuit, b = E.mobiles; let d = -1; const i0 = quoi === 4 ? b : 0, i1 = quoi === 3 ? b : n;
  for (let i = i0; i <= i1; i++) { const v = i < i1 ? E.vis[i] : 0, ok = quoi < 3 ? v === quoi : v > 0; if (ok && d < 0) d = i; else if (!ok && d >= 0) { if (P[i] > P[d]) { g.drawElements(g.TRIANGLES, (P[i] - P[d]) * 3, c.type, P[d] * 3 * c.oct); E.tri += P[i] - P[d] } d = -1 } }
}
/** Profondeurs vues du soleil (omb) ou du ciel (hauts). quoi : 3 bâtiments et arbres, 4 ce qui bouge. */
function carte(s, o, quoi, mat, vide = true) {
  const g = s.m.g, E = s.etat; g.bindFramebuffer(g.FRAMEBUFFER, o.f); g.viewport(0, 0, o.n, o.n); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.CULL_FACE); if (mat === s.omb) { g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2) } g.clearDepth(1); if (vide) g.clear(g.DEPTH_BUFFER_BIT); g.bindBufferBase(g.UNIFORM_BUFFER, 0, s.ubo); g.bindBufferBase(g.UNIFORM_BUFFER, 1, E.ubo);
  const u = s.m.use('centuries_omb'); g.uniformMatrix4fv(u.uOmb, false, mat); g.uniform1f(u.uPlaf, mat === HAUTS ? 1 : 0); g.uniform1f(u.uEch, s.cuit.ech); g.bindVertexArray(s.cuit.a); plages(s, E, quoi); if (mat === s.omb || quoi === 3) for (const k in s.inst) { const o = s.inst[k]; if (!o.n || o.sansOmbre || !!o.fixe !== (quoi === 3)) continue; const u = s.m.use('ombi'); g.uniformMatrix4fv(u.uOmb, false, mat); g.uniform1f(u.uEch, o.ech); g.bindVertexArray(o.a); g.drawElementsInstanced(g.TRIANGLES, o.tri * 3, o.type, 0, o.n) } g.disable(g.POLYGON_OFFSET_FILL);
}
const HAUTS = M4.mul(M4.ortho(-6.8, 6.8, -6.8, 6.8, 0, 6), M4.regard([-.2, 5, -4], [-.2, 0, -4], [0, 0, -1]));
function ombres() {
  const s = this, g = s.m.g, E = s.etat; g.bindBuffer(g.UNIFORM_BUFFER, s.ubo); g.bufferSubData(g.UNIFORM_BUFFER, 0, s.P); g.bindBuffer(g.UNIFORM_BUFFER, E.ubo); g.bufferSubData(g.UNIFORM_BUFFER, 0, E.R);
  for (const k in s.inst) { const o = s.inst[k]; if (o.n && !(o.fixe && !E.neufs)) { g.bindBuffer(g.ARRAY_BUFFER, o.ib); g.bufferSubData(g.ARRAY_BUFFER, 0, o.D, 0, o.n * 12) } } g.bindBuffer(g.ARRAY_BUFFER, E.sil.b); g.bufferSubData(g.ARRAY_BUFFER, 0, E.sil.D);
  if (E.neufs) carte(s, E.oH, 3, HAUTS); if (E.neufs || E.omb !== E.ombVu) { carte(s, s.oS, 3, s.omb); E.ombVu = E.omb; E.neufs = false } carte(s, s.oD, 4, s.omb);
  g.bindFramebuffer(g.READ_FRAMEBUFFER, E.oH.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, E.oM.f); g.blitFramebuffer(0, 0, E.oH.n, E.oH.n, 0, 0, E.oH.n, E.oH.n, g.DEPTH_BUFFER_BIT, g.NEAREST); const v = E.vis, a = E.hors; for (const i of a) { E.gard[i] = v[i]; v[i] = 0 } carte(s, E.oM, 4, HAUTS, false); for (const i of a) v[i] = E.gard[i]; E.tri = 0;
}
const tex = (g, u, x) => { g.activeTexture(g.TEXTURE0 + u); g.bindTexture(g.TEXTURE_2D, x) };
function commun(s, nom, vp, mod, C, t, o) {
  const g = s.m.g, E = s.etat, u = s.m.use(nom); s._commun(u, vp, mod, C, t, o); g.uniform1f(u.uN, E.N); g.uniform1f(u.uHou, E.houle); g.uniform1f(u.uTm, t); g.uniform4f(u.uLent, E.F[0], E.F[1], E.F[2], E.lent); g.uniform3fv(u.uAbs, E.abs); g.uniform3fv(u.uDif, E.dif); g.uniform3fv(u.uAmb, E.amb); g.uniform1f(u.uM, E.m); g.uniform1f(u.uDeb, E.deb);
  g.uniform3fv(u.uSol0, E.sol0); g.uniform3fv(u.uSolC0, E.solc0); g.uniform3fv(u.uSolB, E.solb); g.uniform1f(u.uDyn, E.dyn); g.uniform3fv(u.uSol, E.sol); g.uniform3fv(u.uSolC, E.solc); if (u.uNuit) g.uniform2f(u.uNuit, E.reverb, E.reverb > 0 ? 1 : 0); if (u.uClar) g.uniform1f(u.uClar, E.clar); if (u.uHoriz) g.uniform3fv(u.uHoriz, E.brume); if (u.uProj) g.uniform4fv(u.uProj, E.proj); if (u.uCouC) { g.uniform3fv(u.uCouC, E.lueur); g.uniform3fv(u.uCouD, E.solv) } if (u.uLueurC) { g.uniform3fv(u.uLueurC, E.lueur); g.uniform3fv(u.uSolV, E.solv) } return u;
}
function dessine(vp, mod, cam, t, o) {
  const s = this, g = s.m.g, E = s.etat, j = s.j, C = M4.pt(M4.inv(mod), cam), vm = M4.mul(vp, mod), com = nom => commun(s, nom, vp, mod, C, t, o); E.F = V.norm([vm[3], vm[7], vm[11]]); E.vm = vm; E.C = C; { const p = s.j.notes.plongee.oeil; for (let k = 0; k < 3; k++) { E.CV[k] = VUE.oeil[k]; E.CP[k] = p[k] } } g.bindBufferBase(g.UNIFORM_BUFFER, 0, s.ubo); g.bindBufferBase(g.UNIFORM_BUFFER, 1, E.ubo);
  tex(g, 2, s.oD.t); tex(g, 3, s.oS.t); tex(g, 4, E.grain); tex(g, 5, E.ride); tex(g, 6, E.rel); tex(g, 7, s.sols[E.solB].t); tex(g, 8, s.sols[4].t); tex(g, 9, E.oM.t); tex(g, 10, s.m.net.t); tex(g, 11, E.reverbT); g.activeTexture(g.TEXTURE0); g.depthFunc(g.LEQUAL); g.disable(g.CULL_FACE);
  g.bindVertexArray(s.cuit.a); for (let q = 1; q < 3; q++) { if (q === 2 && !E.coupes) continue; const u = com(q === 1 ? 'centuries_cuit' : 'centuries_coupe'); g.uniform1f(u.uLmax, j.lmax); g.uniform1f(u.uEch, s.cuit.ech); g.uniform1f(u.uSocle, E.socle); plages(s, E, q) }
  let u = null; for (const k in s.inst) { const i = s.inst[k]; if (!i.n) continue; if (!u) { u = com('centuries_inst'); g.uniform1f(u.uLmax, 1) } g.uniform1f(u.uVent, i.vent || 0); g.uniform1f(u.uEch, i.ech); g.bindVertexArray(i.a); g.drawElementsInstanced(g.TRIANGLES, i.tri * 3, i.type, 0, i.n); E.tri += i.tri * i.n }
  u = com('centuries_sol'); g.uniform1f(u.uHoule, 0); for (let k = 0; k < 2; k++) { if (k && E.m <= 0) break; const i = s.sols[k]; tex(g, 0, k ? i.t : s.sols[E.solA].t); g.uniform4f(u.uMelS, E.rang[E.solA], E.rang[E.solB], E.front, k ? -1 : 1); g.uniform2f(u.uLmB, s.sols[E.solB].j.lmax, 0); g.uniform1f(u.uLmax, k ? i.j.lmax : s.sols[E.solA].j.lmax); g.uniform1f(u.uEch, i.ech); g.bindVertexArray(i.a); g.drawElements(g.TRIANGLES, i.tri * 3, i.type, 0); E.tri += i.tri }
  // la mer par-dessus tout ce qu'elle recouvre
  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); const f = j.fond, hz = M4.proj(vm, [C[0] + E.F[0] * 900, C[1], C[2] + E.F[2] * 900]), kh = lisse(0, 1, borne(hz[1] * .5 + .5)), hor = E.m < 1 ? mel(E.hor0, mel(f[1], f[0], kh), E.m) : mel(f[1], f[0], kh);
  const mer = nom => { const u = com(nom); g.uniform3fv(u.uHor, hor); g.uniform3fv(u.uZen, E.zen); g.uniform3fv(u.uBasE, f[1]); g.uniform3fv(u.uHautE, f[0]); g.uniform3fv(u.uClairE, E.clair); g.uniform2f(u.uEcran, s.m.l, s.m.h); g.uniform1f(u.uEc, E.ec); g.uniform3fv(u.uNiv, NIV); g.uniformMatrix4fv(u.uVPp, false, E.vpp || vm); g.uniform1f(u.uRefl, E.vpp ? E.refl : 0); g.uniform3fv(u.uAstre, E.astre); g.uniform4fv(u.uPf, E.pf); g.uniform4fv(u.uPl, E.pl); return u };
  if (E.m < .999) { u = mer('centuries_mer'); const i = s.eaux[0]; g.uniform1f(u.uEch, i.ech); g.bindVertexArray(i.a); g.drawElements(g.TRIANGLES, i.tri * 3, i.type, 0); E.tri += i.tri }
  if (E.m > 0) { u = mer('centuries_large'); g.uniform3f(u.uCen, C[0], 0, C[2]); g.bindVertexArray(E.ann.a); g.drawElements(g.TRIANGLES, E.ann.n, g.UNSIGNED_SHORT, 0); E.tri += E.ann.n / 3 }
  g.depthMask(false); u = com('centuries_sil'); g.uniform4fv(u.uNav, E.sil.N); g.uniform4fv(u.uCoq, E.sil.C); g.bindVertexArray(E.sil.a); g.drawElements(g.TRIANGLES, E.sil.n, g.UNSIGNED_SHORT, 0);
  if (E.filK > 0) { u = s.m.use('centuries_fil'); g.uniformMatrix4fv(u.uVP, false, vp); g.uniformMatrix4fv(u.uMod, false, mod); g.uniform2f(u.uEcran, s.m.l, s.m.h); g.uniform1f(u.uTete, E.tete); g.uniform1f(u.uTm, t); g.uniform1f(u.uForce, E.filK); g.uniform4fv(u.uVoile, o.voile || s.voile); g.bindVertexArray(E.fil.a); g.drawElements(g.TRIANGLES, E.fil.n, g.UNSIGNED_SHORT, 0) }
  g.depthMask(true); g.disable(g.BLEND); g.enable(g.CULL_FACE); g.bindVertexArray(null); E.vpp = vm; s.triangles = E.tri;
}
/** Après le ciel du site : la lueur du couchant ; à fleur d'eau, le fond de la mer et le ménisque ; puis les fumées et les lueurs. */
function lumieres(vp, mod, vue, o) {
  const s = this, g = s.m.g, E = s.etat, ras = Math.abs(E.C[1] - E.N) < .22; if (E.m > 0 && true) { tex(g, 4, E.grain); g.activeTexture(g.TEXTURE0); const inv = M4.inv(E.vm), passe = k => { const u = commun(s, 'centuries_ciel', vp, mod, E.C, s.m.t, o); g.uniformMatrix4fv(u.uInv, false, inv); g.uniform1i(u.uCoup, k); g.bindVertexArray(s.m.vide); g.drawArrays(g.TRIANGLES, 0, 3) }; passe(0); if (ras) { g.disable(g.DEPTH_TEST); passe(1); g.enable(g.DEPTH_TEST) } } const p = s.m.progs, u = (s.m.use('lueur'), s.m.use('centuries_lueur')), d = E.dyn > 0 ? E.sol : E.sol0; tex(g, 4, E.grain); g.activeTexture(g.TEXTURE0); g.uniform1f(u.uTm, s.m.t); g.uniform3f(u.uSolE, d[0] * vue[0] + d[1] * vue[4] + d[2] * vue[8], d[0] * vue[1] + d[1] * vue[5] + d[2] * vue[9], d[0] * vue[2] + d[1] * vue[6] + d[2] * vue[10]); const l0 = p.lueur; p.lueur = p.centuries_lueur; s._lueurs0(vp, mod, vue, o); p.lueur = l0;
}
/** Volume d'ombre : carré de demi-côté r autour de (x, z), vu depuis le soleil d ; calé sur les texels pour que rien ne tremble. */
function viser(s, d, x, z, r, h = 1.2) { const E = s.etat, v = M4.regard([d[0] * 30, d[1] * 30, d[2] * 30], [0, 0, 0], Math.abs(d[1]) > .98 ? [0, 0, 1] : [0, 1, 0]), c = M4.pt(v, [x, h, z]), p = 2 * r / 768, a = Math.round(c[0] / p) * p, b = Math.round(c[1] / p) * p; s.omb = M4.mul(M4.ortho(a - r, a + r, b - r, b + r, -c[2] - r * 1.9 - 3, -c[2] + r * 1.9 + 3), v); E.omb = d[0] * 7.31 + d[1] * 131.7 + a * 1009.3 + b * 10007.9 + r * 100003.7 }

// ================================================================== le récit : repères
const CORAIL = [[1.75, .30, .20], [1.85, .58, .32], [1.60, .78, .07], [1.75, 1.08, .34], [.55, .74, .10], [.95, 1.02, .24]], MORT = [.479, .423, .332], TYPES = ['rond', 'pin', 'rond_l', 'pin_l'], RECIFS = ['corail_a', 'corail_b', 'corail_c', 'corail_b'];
const NAV = ['galion', 'caravelle', 'caraque', 'cargo', 'caboteur', 'vedette', 'voilier', 'fret', 'vedaile'], CHAINE = ['vieux1', 'boulangerie', 'moulin', 'ferme'];
const N0 = LIN('#071b33'), N1 = LIN('#12384f'), C0 = LIN('#103a62'), C1 = LIN('#84503f'), J0 = LIN('#0e5f8c'), J1 = LIN('#2b7c9a'), SOIR0 = LIN('#1f5f8d'), SOIR1 = LIN('#94685a'), PAGE = LIN('#14719c');
// la caméra : [âge, œil, cible, champ] ; d'autres repères que les étapes entières guident les passages
const CAM = [
  [0, [3.10, 1.47, .82], [-.70, .48, -2.55], 38.5], [1, [-.6, 5.5, 11.4], [-.3, .62, -6.4], 40], [2, [-1.0, 5.3, .75], [-2.42, .3, -2.86], 40], [2.32, [.75, 3.4, 3.3], [-.6, .55, -2.6], 40], [2.66, [-1.7, 4.3, 4.7], [-.9, .55, -3.2], 39], [3, [-4.0, 6.0, 5.5], [-1.2, .4, -4.0], 38.5],
  [4, [-1.0, 1.15, 2.9], [1.15, .95, -3.6], 36], [4.34, [-.3, 1.7, 3.5], [-.1, .55, -2.6], 38], [4.68, [-1.7, 3.3, 4.3], [-.5, .45, -2.5], 39.5], [5, [-2.5, 4.5, 5.3], [-.72, .42, -2.5], 38], [5.5, [-2.65, 3.0, 2.3], [-.80, .36, -2.4], 41], [6, [-1.98, .74, -.83], [-.5, .64, -2.5], 44], [6.2, [-2.0, 1.45, -.2], [.4, .7, -1.2], 43], [6.45, [-1.5, 2.5, 3.0], [2.2, .8, .2], 40], [6.72, [1.4, 2.7, 6.0], [2.5, .8, .1], 38], [7, [4.3, 3.3, 5.9], [2.55, .72, -.2], 37], [8, [5.2, 4.6, 13.6], [.35, .6, -3.5], 33]];
const ARC = [.30, .26, .17]; // hauteur des trois arches du fil
const VUE = { oeil: [0, 0, 0], cible: [0, 0, 0], fov: 36 };
/** Courbe continue passant par les repères de caméra, tangentes à la mesure des écarts. */
function camera(a, t) {
  const K = CAM, n = K.length; let i = 0; while (i < n - 2 && a >= K[i + 1][0]) i++; const p = K[Math.max(0, i - 1)], q = K[i], r = K[i + 1], s = K[Math.min(n - 1, i + 2)], h = r[0] - q[0], u = borne((a - q[0]) / h), u2 = u * u, u3 = u2 * u, A = 2 * u3 - 3 * u2 + 1, B = u3 - 2 * u2 + u, C = 3 * u2 - 2 * u3, D = u3 - u2;
  const c = (w, x, y, z) => { const m = i > 0 ? (y - w) / (r[0] - p[0]) * h : 0, o = i < n - 2 ? (z - x) / (s[0] - q[0]) * h : 0; return x * A + m * B + y * C + o * D }; for (let k = 0; k < 3; k++) { VUE.oeil[k] = c(p[1][k], q[1][k], r[1][k], s[1][k]); VUE.cible[k] = c(p[2][k], q[2][k], r[2][k], s[2][k]) } VUE.fov = c(p[3], q[3], r[3], s[3]);
  const f = .006 * Math.min(6, Math.hypot(VUE.oeil[0] - VUE.cible[0], VUE.oeil[2] - VUE.cible[2])); VUE.oeil[0] += f * Math.sin(t * .31); VUE.oeil[1] += f * .6 * Math.sin(t * .43 + 1); VUE.oeil[2] += f * .5 * Math.sin(t * .27 + 2);
}
const loin = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Vue d'arrivée. Ouverte directement, ou ramenée d'un coup en haut, la page remonte le temps de 2500 à 1480 : la caméra part alors du large, au-dessus de l'île entière, et descend jusqu'au quai. À l'âge 0, c'est la vue composée. */
const ARR = [[4.5, .62, 3.4], [1.05, 1.17, -2.7], 40], LARGE = [[5.2, 4.6, 13.6], [.35, .6, -3.5], 33];
function arrivee(v, k) { for (let i = 0; i < 3; i++) { v.oeil[i] = lerp(ARR[0][i], LARGE[0][i], k); v.cible[i] = lerp(ARR[1][i], LARGE[1][i], k) } v.fov = lerp(ARR[2], LARGE[2], k) }
/** Le soleil : angle sur sa course (0 : midi, 90 : à l'ouest de la maquette), course tournée de az degrés. */
const astre = (psi, az) => { const p = psi / DEG, x = -Math.sin(p), z = .640 * Math.cos(p), c = Math.cos(az / DEG), s = Math.sin(az / DEG); return [x * c + z * s, .768 * Math.cos(p), -x * s + z * c] }, PSI = 38.4;

// le port de 2030 travaille la nuit : deux mâts au bord du quai, bras vers le large, et un projecteur sous la flèche de la grue
const QUAI = [.031, .337, -.809, 32, .428, .337, -1.060, 32], FLECHE = [.60, .70, -1.27];
export const debut = (s, m) => dUnTrait(parEtapes(s, m));
export function* parEtapes(s, m) {
  const g = m.g, n = s.j.notes, LAMPES = [...n.lamp, ...QUAI]; yield* programmes(m); yield; const T = yield* grains(m); yield; const rel = yield* lireRelief(s); yield; const reverbT = yield* lueurs(g, LAMPES); yield;
  const np = s.np, G = n.groupes, P = s.j.pieces, id = s.id, h = hasard(7), B = s.boites;
  const E = s.etat = { m: 0, grain: T.grain, ride: T.ride, rel, reverbT, proj: new Float32Array(12), ann: anneaux(g), sil: rubans(g), R: new Float32Array(1000), ubo: g.createBuffer(), vis: new Uint8Array(np), plages: n.plages, mobiles: G.mobile[0], neufs: true, omb: 0, ombVu: -1, tri: 0, coupes: 0, oH: m.ombre(768), oM: m.ombre(768), gard: new Uint8Array(np), F: [0, 0, -1], C: [0, 9, 0], CV: [0, 9, 0], CP: [0, 9, 0],
    N: 0, houle: .03, lent: .05, abs: [2.0, .62, .46], dif: [.012, .105, .135], amb: [1, 1, 1], sol0: s.j.soleil.d.slice(), solc0: s.j.soleil.c.slice(), sol: s.j.soleil.d.slice(), solc: s.j.soleil.c.slice(), solv: [0, 1, 0], astre: [0, 1, 0], solb: [1, 1, 1], dyn: 0, lueur: [0, 0, 0], brume: [0, 0, 0], pf: new Float32Array(24), pl: new Float32Array(24), reverb: 0, clar: 1, refl: .9, solA: 0, solB: 2, rang: [0, 0, 1, 2], front: 0, hor0: LIN('#bfe0ea'), zen: LIN('#2c7fb0'), clair: [.10, .42, .40], deb: 0, socle: 0, ec: 1, omb0: s.omb, filK: 0, tete: 0 };
  for (let i = 0; i < 250; i++) E.R[i * 4] = 99; g.bindBuffer(g.UNIFORM_BUFFER, E.ubo); g.bufferData(g.UNIFORM_BUFFER, E.R, g.DYNAMIC_DRAW); E.fil = fil(s, id);
  for (const k of [...TYPES, 'souche', 'lampadaire', ...RECIFS]) s.inst[k].fixe = true; for (const k of TYPES) s.inst[k].vent = .10; s.inst.algue.vent = .55; s.inst.corail_c.vent = .10; s.inst.mouette.vent = -1; for (const k of ['nuage', 'mouette', 'poisson', 'algue', ...RECIFS]) s.inst[k].sansOmbre = true; for (let i = G.large[0]; i < G.large[1]; i++) E.R[i * 4 + 3] = 1; for (let i = G.galerie[0]; i < G.galerie[1]; i++) E.R[i * 4 + 3] = 2; for (const [k, y] of [['quai1', .303], ['n_quai', .337], ['f_port', 1.0]]) E.R[id[k] * 4 + 3] = 3 + y; // sur pilotis : l'écume ne suit que le pont
  E.hors = P.map((p, i) => i).filter(i => i >= G.mobile[0] && !NAV.includes(P[i].n)); // ni pales ni grues dans les hauteurs vues du ciel
  s._dessine = dessine; s._ombres = ombres; s._lueurs0 = s._lueurs; s._lueurs = lumieres; const lib = s.liberer; s.liberer = () => { for (const x of [E.rel, E.reverbT, E.oH.t, E.oM.t]) g.deleteTexture(x); for (const x of [E.ann.a, E.sil.a, E.fil.a]) g.deleteVertexArray(x); g.deleteBuffer(E.ubo); lib.call(s) };
  // une fiche par parcelle : ce qui s'y trouve à chaque époque, sa place, son tour
  const boite = i => { const b = B[i]; return { i, x: (b[0] + b[3]) / 2, z: (b[2] + b[5]) / 2, rx: (b[3] - b[0]) / 2, rz: (b[5] - b[2]) / 2, y0: b[1], y1: b[4] } }, tour = p => borne(Math.hypot(p.x - .42, p.z + 1.5) / 6.2), F = k => { const L = []; for (let i = G[k][0]; i < G[k][1]; i++) { const p = boite(i); p.n = P[i].n; p.d = tour(p); p.h = h(); p.et = Math.max(2, Math.round((p.y1 - p.y0) / .33)); L.push(p) } return L };
  const e1 = F('e1480'), e2 = F('e2030'), e3 = F('e2500'); for (const p of e2) { p.ruine = n.ruine[p.n]; p.bas = borne(p.y0 / .9); p.lum = p.n.startsWith('n_ma') || p.n.startsWith('n_bo') || /n_(est|ouest|nord)/.test(p.n) } // la parcelle neuve prend le tour de l'ancienne
  for (const p of e3) { const q = p.n.match(/^(pf_[a-z]+|arche_pf)(_\d)?$/); if (q) { p.pf = q[1]; p.dessus = !!q[2]; const f = n.pf[q[1]]; if (f) { p.fx = f[0]; p.fz = f[1] } } }
  const arbres = []; for (let i = 0; i < n.arbres.length; i += 10) { const a = n.arbres.slice(i, i + 10), an = Math.atan2(a[2] + 1.5, a[0] - .42); arbres.push({ x: a[0], y: a[1], z: a[2], k: a[3], q: Q.axe([0, 1, 0], a[4]), t: a[5], m: a[6], c: [a[7], a[8], a[9]], d: borne(Math.hypot(a[0] - .42, a[2] + 1.5) / 6.2), r: h(), ax: [Math.sin(an + h() * 2), 0, Math.cos(an + h() * 2)] }) }
  const recifs = []; for (let i = 0; i < n.recifs.length; i += 7) { const a = n.recifs.slice(i, i + 7); recifs.push({ x: a[0], y: a[1], z: a[2], k: a[3], q: Q.yxz(a[4], (h() - .5) * 22, (h() - .5) * 22), t: a[5], c: CORAIL[a[6]], d: borne(Math.hypot(a[0] + 1.05, a[2] - .3) / 3.4), v: h() }) }
  const algues = []; for (let i = 0; i < 400 && algues.length < 70; i++) { const x = -3.5 + 5 * h(), z = -2.9 + 3.4 * h(), y = hauteur(s, x, z); if (y < .46 && y > -.6) algues.push({ x, y, z, k: .7 + .9 * h(), q: Q.axe([0, 1, 0], h() * 360), c: [.16 + .14 * h(), .30 + .12 * h(), .05], r: h() }) }
  const lampes = []; for (let i = 0; i < LAMPES.length; i += 4) { const [x, y, z, r] = LAMPES.slice(i, i + 4); lampes.push({ x, y, z, k: 1, port: i >= n.lamp.length, q: Q.axe([0, 1, 0], r), r: r / DEG, d: borne(Math.hypot(x - .42, z + 1.5) / 6.2), o: borne(Math.hypot(x - 1.6, z + 5.6) / 6.6) }) }
  const route = L => { const o = { L, n: L.length / 3, s: [0] }; for (let i = 1; i < o.n; i++) o.s.push(o.s[i - 1] + Math.hypot(L[i * 3] - L[i * 3 - 3], L[i * 3 + 2] - L[i * 3 - 1])); o.l = o.s[o.n - 1]; return o };
  return { E, id, k: undefined, a: 0, tours: 0, vent: 26, vite: 0, nav: {}, e1, e2, e3, arbres, recifs, algues, lampes, r1: n.routes1.map(route), r2: n.routes2.map(route), nu: [...Array(9)].map((_, i) => ({ x: i < 4 ? -4.6 + 2.3 * (i + .2 + .6 * h()) : -17 + 6.8 * (i - 4 + h()), y: i < 4 ? 2.75 + .7 * h() : 3.8 + 2.2 * h(), z: i < 4 ? -4.8 + 1.6 * h() : -30 + 17 * h(), k: i < 4 ? .60 + .45 * h() : 1.5 + 1.6 * h(), v: .05 + .05 * h(), q: Q.axe([0, 1, 0], (i % 2 ? 180 : 0) + 50 * (h() - .5)) })).map((o, i) => i < 4 ? { ...o, y: [2.18, 2.92, 2.50, 2.74][i], k: [.56, .88, .48, .74][i], z: [-4.7, -4.0, -3.2, -4.4][i] } : o), alea: [...Array(200)].map(() => h()), centrale: s.centres[id.n_centrale] };
}

// ================================================================== le récit : ce qui bouge
let _cap = 0; const _q = [0, 0, 0, 1], BLANC = [1, 1, 1];
const lacet = (r) => { _q[0] = _q[2] = 0; _q[1] = Math.sin(r / 2); _q[3] = Math.cos(r / 2); return _q };
/** Point d'une route (0 à 1) : _p = x, y, z. */
function surRoute(R, u) { const d = borne(u) * R.l; let i = 1; while (i < R.n - 1 && R.s[i] < d) i++; const k = borne((d - R.s[i - 1]) / (R.s[i] - R.s[i - 1] || 1)), a = (i - 1) * 3, L = R.L; _p[0] = lerp(L[a], L[a + 3], k); _p[1] = lerp(L[a + 1], L[a + 4], k); _p[2] = lerp(L[a + 2], L[a + 5], k) }
/** Un passant fait l'aller et le retour, chacun de son côté de la rue ; v de 0 à 2. */
function passant(R, v, cote) { const u = v < 1 ? v : 2 - v, w = lisse(.975, 1.025, v) + lisse(1.975, 2.025, v) - (v < .025 ? 1 - lisse(-.025, .025, v) : 0); surRoute(R, u + .02); const x = _p[0], z = _p[2]; surRoute(R, u - .02); const dx = x - _p[0], dz = z - _p[2], l = Math.hypot(dx, dz) || 1, c = cote * Math.cos(Math.PI * w); surRoute(R, u); _p[0] -= dz / l * c; _p[2] += dx / l * c; _cap = Math.atan2(dx, dz) + Math.PI * w }
const boucle = (cx, cz, rx, rz, u) => { const a = u * Math.PI * 2; _p[0] = cx + rx * Math.cos(a); _p[1] = cz + rz * Math.sin(a) };
/** Un étage à la fois : chaque niveau monte d'un trait, puis attend le suivant. */
const etages = (u, n) => { const x = borne(u) * n, i = Math.min(n - 1, Math.floor(x)); return (i + lisse(.05, .8, x - i)) / n };
const arrive = u => { u = borne(u); return u >= 1 ? 1 : 1 - (1 - u) ** 3 }, pose = u => { u = borne(u); const v = u / .62; return v < 1 ? v * v * (1.12 - .12 * v) : 1 - .055 * Math.abs(Math.sin((u - .62) / .38 * Math.PI * 1.5)) * (1 - u) / .38 };
/** Pièces posées sur l'eau : décalage et roulis autour de leur propre centre. */
function flotter(s, i, cx, cy, cz, dx, dy, dz, rx, rz) { const m = M4.trs(cx + dx, cy + dy, cz + dz, 0, rx, rz); m[12] -= m[0] * cx + m[4] * cy + m[8] * cz; m[13] -= m[1] * cx + m[5] * cy + m[9] * cz; m[14] -= m[2] * cx + m[6] * cy + m[10] * cz; s.matrice(i, m) }

const LUNE = V.norm([-.10, .30, -.95]);
/** Lumière, ciel et eau à un âge donné. */
function lumiere(s, E, a, calme) {
  let psi = PSI, az = 0, mini = 0; if (a > 2.1 && a < 2.9) { psi -= 720 * lisse(2.1, 2.9, a); mini = .48 + .36 * calme } else if (a > 3.1 && a < 4.42) { const k = lisse(3.12, 3.92, a); psi = lerp(PSI, -85, k) - 34 * lisse(4.02, 4.36, a); az = 48 * k } else if (a >= 4.42 && a < 4.92) psi = lerp(118, PSI, lisse(4.44, 4.90, a)); if (a > 3.1 && a < 4.92 && calme > 0) { psi = lerp(psi, PSI, calme); az *= 1 - calme; mini = .55 * calme }
  let d = astre(psi, az); if (a > 7.04) { const k = lisse(7.04, 7.62, a), h = lerp(36.9, 14, k) / DEG, q = lerp(-51.2, -162, k) / DEG; d = [Math.sin(q) * Math.cos(h), Math.sin(h), Math.cos(q) * Math.cos(h)]; psi += 60 * k } const y = d[1], jour = Math.max(mini, lisse(-.10, .50, y), .27 * cloche(4.44, 4.58, 4.70, 4.84, a)) /* l'aube du second passage : la mer et les plateformes se voient entre la lune et le soleil */, I = lisse(-.03, .22, y), ec = Math.abs(((psi - PSI + 540) % 360 + 360) % 360 - 180) + Math.abs(az), w = lisse(2, 9, ec); E.solv = d; E.dyn = w; const ambre = lisse(.02, .42, y), nuit = lisse(.0, .14, -y) * (1 - mini);
  // teintes propres à chaque étape, sur la lumière calculée d'avance
  const te = cle([[0, [1.10, .99, .86]], [1, [1.03, 1, .95]], [2.05, [1.03, 1, .95]], [3, [1.02, 1, .98]], [5, [1.04, 1.01, .95]], [6, [1.02, 1.02, 1]], [7, [1.10, .99, .85]], [8, [1.12, .97, .80]]], a), g = 1 - E.m; for (let k = 0; k < 3; k++) { const c = E.solc0[k] * (k === 0 ? lerp(1.22, 1, ambre) : k === 1 ? lerp(.44, 1, ambre) : lerp(.13, 1, ambre)); E.solb[k] = (1 - w) * lerp(te[k], 1, g); E.solc[k] = I > .001 ? c * I : 0; E.amb[k] = lerp([.15, .21, .40][k], [1.10, 1.10, 1.14][k] * lerp(1, 1 / 1.1, g), jour) }
  if (I <= .001 && nuit > 0) { E.sol = [.36, .74, .57]; E.astre = LUNE; for (let k = 0; k < 3; k++) E.solc[k] = [.24, .37, .64][k] * nuit } else E.astre = E.sol = w > 0 ? d : E.sol0; if (w === 0) for (let k = 0; k < 3; k++) E.solc[k] = E.solc0[k];
  const cr = cloche(-.20, .0, .10, .44, y) * (a > 3 ? 1 : .35) * lisse(.6, 1, E.m); E.lueur[0] = 1.25 * cr; E.lueur[1] = .43 * cr; E.lueur[2] = .125 * cr;
  for (let k = 0; k < 3; k++) E.brume[k] = [.045, .085, .090][k] * jour * jour * E.m; const Y = [[-.32, N0], [.02, C0], [.42, J0]], Z = [[-.32, N1], [.02, C1], [.42, J1]], yy = Math.max(y, mini ? .12 : -1); s.j.fond[0] = mel(PAGE, cle(Y, yy), E.m); s.j.fond[1] = mel(PAGE, cle(Z, yy), E.m); if (!s.j.notes.ciel) s.j.notes.ciel = {}; s.j.notes.ciel.etoiles = lisse(.06, .30, -y) * (1 - mini) * .7 * E.m;
  // la dernière heure du jour
  const or = lisse(7.08, 7.56, a); if (or > 0) { const S = [E.solc0[0] * 1.42, E.solc0[1] * 1.02, E.solc0[2] * .60]; E.solc = mel(E.solc, S, or); E.amb = mel(E.amb, [1.04, .92, .98], or); s.j.fond[0] = mel(s.j.fond[0], SOIR0, or); s.j.fond[1] = mel(s.j.fond[1], SOIR1, or); E.brume = mel(E.brume, [.16, .075, .035], or) }
  const f3 = lisse(4.3, 4.95, a), r6 = cloche(5.45, 5.95, 6.1, 6.5, a), v = lerp(.13, 1, jour); for (let k = 0; k < 3; k++) { E.abs[k] = lerp(lerp([2.0, .62, .46][k], [.80, .22, .18][k], f3), [.55, .15, .125][k], r6); E.dif[k] = lerp([.012, .105, .135][k], [.014, .128, .142][k], f3) * v * lerp(1, 1.12, r6); E.clair[k] = lerp([.10, .42, .40][k], [.10, .46, .43][k], f3) * v; E.zen[k] = lerp([.007, .025, .070][k], [.025, .212, .434][k], jour) }
  E.jour = lerp(.16, 1, jour) * (.45 + .55 * Math.max(I, 1 - w)); E.chaud = 1 - ambre;
}

export function anime(s, t, dt, e) {
  const E = e.E, n = s.j.notes, id = e.id, R = E.R, vis = E.vis, B = s.boites, H0 = s.j.oeil;
  // la page se ferme : la caméra revient vers la galerie, et la ville remonte le temps pendant le trajet, sans attendre son arrivée
  let page = e.age !== undefined; if (page && e.k !== undefined) { if (loin(E.C, E.CV) < .02) e.etape = true; else if (loin(E.C, E.CP) < .02) e.etape = false; const x = loin(E.C, H0) / Math.max(1, loin(e.etape ? E.CV : E.CP, H0)); if (x > e.pr + 1e-4) e.part = false; else if (x < e.pr - 1e-4 && x < .72) e.part = true; e.pr = x; if (e.part) page = false } else { e.part = false; e.pr = 0 }
  if (e.k === undefined) { e.k = page ? 1 : 0; e.tours = t * 26; e.ap = e.age || 0 } e.k = borne(e.k + (page ? dt : -dt) / 1.1); E.m = lisse(0, 1, e.k); if (page) { e.a = e.age; if (n.ages.vue !== VUE) { n.ages = Array(9).fill(VUE); n.ages.vue = VUE } } const a = (e.a || 0) * E.m; { const k = page ? Math.log(1 + e.a) / Math.log(9) : 0; e.arr = page && e.arr !== undefined ? lerp(e.arr, k, 1 - Math.exp(-dt * 6)) : k; arrivee(n.plongee, e.arr < .002 ? 0 : e.arr) }
  const vit = dt > 0 ? Math.abs(a - e.ap) / dt : 0; e.ap = a; e.vite = lerp(e.vite, lisse(.9, 2.2, vit), 1 - Math.exp(-dt * (vit > .9 ? 14 : 3))); // lecture très rapide : les nuits du passage s'adoucissent, pour ne pas clignoter
  const f1 = borne((a - 2.12) / .76), f2 = borne((a - 4.12) / .76), M = E.m, change = a !== e.va || M !== e.vm; e.va = a; e.vm = M; lumiere(s, E, a, Math.max(e.vite, 1 - M)); s.nl = 0; let nl = 0; const lu = (x, y, z, r, c, k, o) => { if (nl < 240 && k > .003) s.lueur(nl++, x, y, z, r, c, k, o) };
  // ---- la mer : marées des passages, montée de 2500
  E.N = .05 * lisse(2.3, 2.9, a) + .075 * Math.sin(lisse(2.1, 2.9, a) * Math.PI * 4) * cloche(2.12, 2.3, 2.7, 2.88, a) + .05 * lisse(3.1, 3.9, a) + .62 * lisse(4.14, 4.80, a) + .02 * Math.sin((a - 4.1) * 40) * cloche(4.15, 4.3, 4.6, 4.8, a);
  E.houle = lerp(.03, cle([[0, .040], [4.05, .045], [4.4, .085], [4.9, .045], [5.4, .045], [6, .026], [6.5, .042]], a), M); E.lent = lerp(.05, .14, cloche(5.3, 5.8, 6.15, 6.6, a)); E.deb = M >= .999 ? 99 : 60 * M ** 2.2; E.clar = 1 - .32 * cloche(1.5, 1.88, 2.08, 2.26, a);
  // ---- le sol : la nouvelle époque gagne depuis le port
  if (a < 2.12) { E.solA = 0; E.solB = 2; E.front = 0 } else if (a < 2.88) { E.solA = 0; E.solB = 2; E.front = Math.max(.001, f1) } else if (a < 4.12) { E.solA = 2; E.solB = 3; E.front = 0 } else if (a < 4.88) { E.solA = 2; E.solB = 3; E.front = Math.max(.001, f2) } else { E.solA = 3; E.solB = 3; E.front = 0 }
  // ---- pièces fixes : présentes, en chantier, absentes
  if (change) {
    E.neufs = true; const G = n.groupes; for (let i = G.commun[0]; i < G.commun[1]; i++) vis[i] = 1; const gv = M < 1 ? 1 : 0; for (let i = G.galerie[0]; i < G.galerie[1]; i++) { vis[i] = gv } E.socle = 2.2 * lisse(.08, .50, M); const lv = M > 0 ? 1 : 0, ly = -1.9 * (1 - lisse(.30, 1, M)); for (let i = G.large[0]; i < G.large[1]; i++) { vis[i] = lv; s.poser(i, 0, ly, 0) }
    R[id.f_port * 4 + 3] = 3 + Math.min(1, E.N + .38); // pendant que la mer monte, le pont du port reste un pont, pas une coque
    for (const p of e.e1) { const u = (f1 - .42 * p.d) / .55; let v = 1, c = 99; if (p.n === 'ble') { const k = lisse(1.05, 1.5, a); if (k > 0) { v = k < 1 ? 2 : 0; c = lerp(p.y1 + .10, p.y0, k) } } else if (u > .08) { v = u < .46 ? 2 : 0; c = lerp(p.y1 + .12, p.y0 - .06, lisse(.08, .46, u)) } vis[p.i] = v; R[p.i * 4] = c; p.c = c }
    for (const p of e.e2) { const u = (f1 - .42 * p.d) / .55, w = (f2 - .03 - .34 * p.bas - .10 * p.h) / .34; let v = 0, c = 99; if (u > .36) { v = u < .92 ? 2 : 1; if (v === 2) c = lerp(p.y0 - .02, p.y1 + .16, etages((u - .36) / .56, p.et)) } if (w > 0) { const fin = p.ruine || p.y0 - .06; c = lerp(p.y1 + .12, fin, lisse(0, 1, w)); v = w < 1 || p.ruine ? 2 : 0 } vis[p.i] = v; R[p.i * 4] = p.c = c; R[p.i * 4 + 2] = lisse(4.45, 5, a) }
    for (const x of ['vieux0', 'vieux1', 'vieux2', 'moulin', 'guet', 'comptoir', 'isolario']) R[id[x] * 4 + 2] = lisse(4.45, 5, a) * (x[0] === 'v' ? 1 : .8);
    const cf = cloche(1.5, 1.88, 2.08, 2.26, a); for (const x of CHAINE) s.clarte(id[x], 1 + .42 * cf); s.clarte(id.ble, 1 + .42 * cf);
  }
  // les vieilles maisons s'enfoncent dans le sable que la mer recouvre
  { const k = lisse(4.2, 4.86, a); if (change) ['vieux0', 'vieux1', 'vieux2'].forEach((x, i) => { const b = B[id[x]]; flotter(s, id[x], (b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2, 0, -n.vx * k, 0, [2.2, -1.4, 1.8][i] * k, [-2.6, 2.1, 1.4][i] * k) }) }
  // ---- 2500 : les plateformes arrivent du large, puis se couvrent ; l'Arche se bâtit en trois temps
  let ns = 3, pont = 0; const T0 = { pf_tours: .20, pf_solaire: .32, pf_ouest: .36, pf_est: .27, pf_coraux: .39 };
  for (const p of e.e3) {
    let v = 0, c = 99; if (p.pf) {
      const ar = p.pf === 'arche_pf', fx = ar ? n.arche[0] : p.fx, fz = ar ? n.arche[1] : p.fz, q = ar ? borne((a - 5.12) / .74) : borne((f2 - T0[p.pf]) / .33), r = (1 - arrive(q)) * (ar ? 9 : 7), l = Math.hypot(fx + .3, fz + 3.6), dx = (fx + .3) / l * r, dz = (fz + 3.6) / l * r, fl = t * .8 + fx * 2.1;
      if (!p.dessus) { const i = (ns - 3) * 4, f = ar ? [0, 0, n.arche[2], 2.86, 2.86] : n.pf[p.pf], c = Math.cos(f[2] / DEG), d = Math.sin(f[2] / DEG); E.pf[i] = fx + dx; E.pf[i + 1] = fz + dz; E.pf[i + 2] = c; E.pf[i + 3] = d; E.pl[i] = f[3] / 2 + .045; E.pl[i + 1] = f[4] / 2 + .045; E.pl[i + 2] = q > 0 ? 1 : 0; E.pl[i + 3] = 0; if (q > 0) pont = 1 }
      if (q > 0) { v = 1; if (p.dessus) { const k = borne((f2 - T0[p.pf] - .31) / .27); v = k <= 0 ? 0 : k < 1 ? 2 : 1; c = k < 1 ? lerp(p.y0 - .02, p.y1 + .16, etages(k, p.et)) : 99 } if (v) flotter(s, p.i, fx, n3, fz, dx, .007 * Math.sin(fl) + E.N - .72, dz, (ar ? .12 : .35) * Math.sin(fl * .83), (ar ? .14 : .4) * Math.sin(fl * .71 + 1)); if (!p.dessus && r > .02) { const lg = Math.min(1, r / 2) * lisse(0, .15, q); e.rx = fx; e.rz = fz; e.rl = l; sillage(E.sil, ns, u => { const w = (1 - u) * 9; _p[0] = fx + (fx + .3) / l * w; _p[1] = fz + (fz + 3.6) / l * w }, 1 - r / 9, .16, .7, 1.0, lg) } else if (!p.dessus) sillage(E.sil, ns, null, 0, 0, 0, 0, 0); if (!p.dessus) ns++ } else if (!p.dessus) sillage(E.sil, ns++, null, 0, 0, 0, 0, 0)
    } else if (/^arche\d/.test(p.n)) {
      const k = +p.n[5], fl = t * .8 + n.arche[0] * 2.1, q = k === 0 ? borne((a - 6.08) / .24) : k === 1 ? borne((a - 6.30) / .28) : borne((a - 6.56 - .045 * (k - 2)) / .20); let dx = 0, dy = 0, dz = 0; if (q > 0) { v = 1; if (k < 2) { if (q < 1) { v = 2; c = lerp(p.y0 - .02, p.y1 + .16, k ? etages(q, 5) : lisse(0, 1, q)) } } else { const w = 1 - pose(q); dx = (p.x - n.arche[0]) * w * .9; dz = (p.z - n.arche[1]) * w * .9; dy = 2.9 * w } flotter(s, p.i, n.arche[0], n3, n.arche[1], dx, dy + .007 * Math.sin(fl), dz, .12 * Math.sin(fl * .83), .14 * Math.sin(fl * .71 + 1)) } p.q = q
    } else { const k = borne((f2 - (p.n === 'f_port' ? .46 : .42) - .20 * p.d) / .36); if (k > 0) { v = k < 1 ? 2 : 1; if (k < 1) c = lerp(p.y0 - .02, p.y1 + .16, etages(k, p.et)) } }
    if (vis[p.i] !== v || R[p.i * 4] !== c) { vis[p.i] = v; R[p.i * 4] = c; E.neufs = true } p.c = c;
  }
  E.pl[3] = pont; while (ns < 9) sillage(E.sil, ns++, null, 0, 0, 0, 0, 0);
  E.coupes = 0; for (let i = 0; i < E.mobiles; i++) if (vis[i] === 2) { E.coupes = 1; break }
  vegetation(s, E, e, a, M, change); vitres(s, E, e, a); chantier(s, E, e, a, f1, f2, t, lu);
  navires(s, E, e, a, M, t, n); vivants(s, E, e, a, M, t, dt, n, lu);
  // ---- le fil du conseiller
  const te = lisse(1.52, 1.93, a) * (1 - lisse(2.07, 2.25, a)) * M; E.tete = E.fil.S * te; E.filK = te > 0 ? 1 : 0;
  // ---- ombres : le bloc en galerie, l'île dans la page
  if (M <= 0) { s.omb = E.omb0; E.omb = 1 } else { const k = lisse(5.6, 6.6, a), d = E.dyn > 0 ? E.sol : E.sol0; viser(s, d, lerp(0, 1.1, k), lerp(-3, -1.7, k), 5.4) }
  if (e.age !== undefined) camera(e.part ? e.a : a, t); s.nl = nl;
}
const n3 = .72;
/** Arbres, souches, réverbères, récifs : replacés seulement quand l'âge change. */
function vegetation(s, E, e, a, M, change) {
  if (!change) return; const nb = [0, 0, 0, 0], f1 = (a - 2.12) / .76, f2 = (a - 4.12) / .76; let ns = 0;
  for (const r of e.arbres) {
    if (r.z < -5 && M <= 0) continue; let k = 1, chute = 0, y = r.z < -5 ? -1.9 * (1 - lisse(.30, 1, M)) : 0; const m = r.m;
    if (m & 8) { const c = (a - 1.12 - .5 * r.r) / .10; if (c > 0) { chute = Math.min(1, c * c); k = 1 - lisse(2.2, 4.2, c); if (ns < 46 && a < 6.4) s.copie('souche', ns++, r.x, r.y + y + .004, r.z, r.k * 1.5 * (1 - lisse(5.5, 6.4, a)), r.q); const v = (a - 5.35 - .8 * r.r) / .42; if (v > 0) { chute = 0; k = arrive(v) } } }
    else { const u = (f1 - .42 * r.d) / .55, w = (f2 - .12 - .5 * r.r) / .3, b1 = m & 1, b2 = m & 2, b3 = m & 4, p2 = b1 ? 1 : lisse(.45, .9, u); if (!b2 && u > .02) { const c = (u - .02 - .10 * r.r) / .16; chute = c > 0 ? Math.min(1, c * c) : 0; k = p2 * (1 - lisse(1.0, 1.9, c)) } else k = p2; if (!b3 && w > 0) k *= 1 - lisse(0, 1, w); if (b3 && !b2 && w > 0) { chute = 0; k = arrive(w) } }
    if (k <= .02) continue; const t = r.t; s.copie(TYPES[t], nb[t]++, r.x, r.y + y, r.z, r.k * k, chute > 0 ? Q.mul(Q.axe(r.ax, 86 * chute), r.q) : r.q, r.c);
  }
  for (let i = 0; i < 4; i++) s.nombre(TYPES[i], nb[i]); s.nombre('souche', ns);
  E.pontQ = E.vis[e.id.n_quai] ? E.R[e.id.n_quai * 4] : 0; // les deux mâts du port montent et descendent avec leur quai
  let i = 0; for (const p of e.lampes) { const u = (f1 - .42 * p.d) / .55, k = p.k = p.port ? lisse(.36, .66, E.pontQ) : lisse(.55, .85, u) * (1 - lisse(.0, .3, f2 - .15 - .3 * p.d)); if (k > .02) s.copie('lampadaire', i++, p.x, p.y - .62 * (1 - k), p.z, 1, p.q) } s.nombre('lampadaire', i);
  const c = [0, 0, 0, 0]; if (a > 4.6) for (const p of e.recifs) { const v = lisse(0, 1, (a - 5.12 - .62 * p.d) / .26), k = p.k * lisse(4.62 + .1 * p.v, 4.9 + .1 * p.v, a) * (.55 + .45 * v + .10 * Math.sin(v * Math.PI)); if (k > .02) { const t = p.t; s.copie(RECIFS[t], t === 3 ? s.inst.corail_b.n = Math.max(c[1], c[3]) : c[t], p.x, p.y, p.z, k * (t === 3 ? .8 : 1), p.q, mel(MORT, p.c, v)); if (t === 1 || t === 3) c[1] = c[3] = Math.max(c[1], c[3]) + 1; else c[t]++ } } s.nombre('corail_a', c[0]); s.nombre('corail_b', c[1]); s.nombre('corail_c', c[2]);
  i = 0; if (a > 4.7) for (const p of e.algues) { const k = p.k * arrive((a - 4.75 - .5 * p.r) / .4); if (k > .02) s.copie('algue', i++, p.x, p.y, p.z, k, p.q, p.c) } s.nombre('algue', i);
}
/** Les fenêtres s'allument par vagues, depuis ce qui produit l'électricité ; elles s'éteignent quand la mer monte. */
function vitres(s, E, e, a) {
  const R = E.R, id = e.id, fin = 1 - lisse(4.30, 4.62, a); for (const p of e.e2) { const o = borne(Math.hypot(p.x - 1.6, p.z + 5.6) / 6.6); R[p.i * 4 + 1] = (p.lum ? .86 : .7) * lisse(0, 1, (a - 3.42 - .34 * o) / .16) * fin } for (const x of ['isolario', 'guet', 'comptoir', 'vieux0', 'vieux1', 'vieux2']) { const b = E.pos || (E.pos = {}), c = b[x] || (b[x] = s.centres[id[x]]), o = borne(Math.hypot(c[0] - 1.6, c[2] + 5.6) / 6.6); R[id[x] * 4 + 1] = .74 * lisse(0, 1, (a - 3.42 - .34 * o) / .16) * (x[0] === 'v' || x === 'comptoir' ? fin : 1 - lisse(4.55, 4.75, a)) }
  E.reverb = lisse(3.40, 3.82, a) * (1 - lisse(4.28, 4.5, a));
}
// ================================================================== les chantiers des deux passages : échafaudages, blocs, grues, poussière
const GRUES = [[-1.47, -2.42, 1.75], [1.52, -4.02, 1.95], [.50, -2.38, 1.55]], VIEUXBLOCS = [[.62, .13, .04], [.65, .55, .40], [.22, .11, .045]], NEUFS = [[.55, .52, .47], [.80, .43, .05], [.27, .33, .37], [.60, .57, .52]], BOIS = [[.68, .40, .13], [.78, .50, .18], [.60, .33, .10]];
function chantier(s, E, e, a, f1, f2, t, lu) {
  const H = e.alea; let ne = 0, nb = 0; const bloc = (x, y, z, k, c, r) => { if (nb < 140 && k > .02) { const q = Q.yxz(r * 90, r * 140, r * 60); s.copie('bloc', nb++, x, y, z, k, q, c) } }, vol = (u, x0, y0, z0, x1, y1, z1, c, r, k = 1) => { if (u <= 0 || u >= 1) return; const v = u * u * (3 - 2 * u), h = .35 + .16 * Math.hypot(x1 - x0, z1 - z0); bloc(lerp(x0, x1, v), lerp(y0, y1, v) + 4 * h * u * (1 - u), lerp(z0, z1, v), k * cloche(0, .10, .92, 1, u), c, r + u * 1.3) };
  const teinte = [1.55 * E.jour, 1.40 * E.jour, 1.18 * E.jour];
  if (f1 > 0 && f1 < 1) { const L = e.ch1 || (e.ch1 = e.e2.map(p => ({ p, v: e.e1.find(q => Math.hypot(q.x - p.x, q.z - p.z) < .3) }))); let i = 0;
    for (const { p, v } of L) { const u = (f1 - .42 * p.d) / .55; i += 11; if (u <= 0 || u >= 1.05) continue; const h = p.y1 - p.y0, k = Math.max(p.rx, p.rz) * 2.05 / .79 * .88, he = .81 * k, bas = p.y0;
      if (!/mat|solaire|quai/.test(p.n) && k < 2.4) { const q = lisse(0, .13, u) * (1 - lisse(.88, 1.02, u)), y = bas - he * 1.02 * (1 - q), r = lacet((ROT[p.n] || 0) / DEG).slice(); s.copie('echaf', ne++, p.x, y, p.z, k, r); if (h > he * 1.15 && ne < 23) { const q2 = cloche(.42, .56, .80, .93, u); if (q2 > .01) s.copie('echaf', ne++, p.x, bas + he * .97 - he * (1 - q2), p.z, k * .985, r) } }
      if (v) for (let j = 0; j < 7; j++) { const r = H[(i + j * 3) % 200] - .5, w = H[(i + j * 7 + 5) % 200] - .5, uj = .09 + .33 * j / 7; vol((u - uj) / .17, p.x + r * p.rx * 1.6, lerp(v.y1 + .1, v.y0, lisse(.08, .46, uj)) + .05, p.z + w * p.rz * 1.6, .30 + r * .8, .40, -1.62 + w * .35, VIEUXBLOCS[(i + j) % 3], r * 4) }
      const y = lerp(p.y0, p.y1 + .1, etages((u - .36) / .56, p.et)); for (let j = 0; j < 9; j++) { const r = H[(i + j * 5 + 2) % 200] - .5, w = H[(i + j * 11) % 200] - .5, uj = .30 + .50 * j / 9; vol((u - uj) / .16, .42 + r * .7, .42, -1.58 + w * .4, p.x + r * p.rx * 1.5, y, p.z + w * p.rz * 1.5, NEUFS[(i + j) % 4], r * 5, 1.15) }
      const c = u < .4 && v ? Math.min(v.c, v.y1) : Math.min(p.c, p.y1), f = cloche(.06, .16, .86, 1, u); for (let j = 0; j < 4; j++) { const r = H[(i + j * 13) % 200], w = H[(i * 2 + j * 17) % 200], b = mod(u * 3.2 + r, 1), o = w * 6.28; lu(p.x + Math.cos(o) * p.rx * (1.0 + b * .5), (j < 3 ? p.y0 + .05 : c) + .12 * b, p.z + Math.sin(o) * p.rz * (1.0 + b * .5), .10 + .20 * b, teinte, .30 * f * Math.sin(b * Math.PI), 1 + i + j) } } }
  if (f2 > 0 && f2 < 1) { let i = 3; // le bas de la ville est démonté et part vers les plateformes
    for (const p of e.e2) { const w = (f2 - .03 - .34 * p.bas - .10 * p.h) / .34; i += 11; if (w <= 0 || w >= 1.1) continue; for (let j = 0; j < 5; j++) { const r = H[(i + j * 3) % 200] - .5, q = H[(i + j * 7 + 5) % 200] - .5, uj = .05 + .7 * j / 5, d = e.e3[(i * 7 + j * 5) % e.e3.length]; vol((w - uj) / .30, p.x + r * p.rx * 1.6, lerp(p.y1, p.ruine || p.y0, lisse(0, 1, uj)) + .05, p.z + q * p.rz * 1.6, d.x + r * .5, 1.1, d.z + q * .5, NEUFS[(i + j) % 4], r * 4) } }
    for (const p of e.e3) if (p.c < 90 && vis_(E, p) && !/^arche/.test(p.n)) { i += 9; for (let j = 0; j < 4; j++) { const r = H[(i + j * 5) % 200] - .5, q = H[(i + j * 11) % 200] - .5, u = mod(f2 * 5.5 + H[(i + j * 3) % 200], 1); vol(u, p.x + r * 3, p.y1 + 1.2, p.z + q * 3, p.x + r * p.rx * 1.4, p.c, p.z + q * p.rz * 1.4, BOIS[(i + j) % 3], r * 3, 1.2) } } }
  s.nombre('echaf', ne); s.nombre('bloc', nb); e.nb = nb;
  // trois grues à tour : le mât s'allonge, la flèche se déplie et tourne
  const g = cloche(2.20, 2.38, 2.74, 2.90, a); for (let i = 0; i < 3; i++) { const [x, z, h] = GRUES[i], m = 'grue' + i, f = 'fleche' + i; if (g <= .001) { s.poser(m, 0, -9, 0); s.poser(f, 0, -9, 0); E.vis[e.id[m]] = E.vis[e.id[f]] = 0; continue } E.vis[e.id[m]] = E.vis[e.id[f]] = 1; const y = hauteur(s, x, z), q = lisse(0, 1, borne(g * 1.25 - .1 * i)), k = h * q; s.matrice(m, [1, 0, 0, 0, 0, Math.max(k, .01), 0, 0, 0, 0, 1, 0, x, y - .02, z, 1]); s.poser(f, x, y - .02 + k, z, 130 * i + 55 * Math.sin(t * .23 + i * 2) + 300 * f1, 0, 0, lisse(.35, 1, q)) }
}
const vis_ = (E, p) => E.vis[p.i] === 2, ROT = { n_maison3: 8, n_maison4: 38, n_boulangerie: 20, n_maison6: 12, n_pecheur: 24, n_ferme: 98, n_est1: 24, n_est2: 10, n_ouest: 40, n_terminal: 12, n_centrale: 205, n_nord1: 8, n_nord2: 12, n_nord3: -10 };
// ================================================================== les navires
const LOIN = [[-6.4, -7.2, .9, 5.4, 118, .1], [.6, -12.6, 4.6, 1.1, 104, .3], [-2.2, -16.8, 6.4, 1.8, 150, .62], [8.6, -8.2, 1.3, 4.6, 126, .85], [2.6, 5.2, 6.5, 1.0, 140, .45], [-6.2, -9.5, 1.6, 3.6, 131, .72]];
function navires(s, E, e, a, M, t, n) {
  const id = e.id, V_ = E.vis, S = E.sil; let i = 9;
  const cache = x => { if (V_[id[x]]) { V_[id[x]] = 0; s.poser(x, 0, -9, 0) } };
  /** Un navire suit sa route R ; cap0 et kc : cap imposé à quai ou à l'ancre ; ech : il grandit en arrivant du large. */
  const vogue = (x, r, R, u, y, av, L, l1, f, cap0 = 0, kc = 0, ech = 1) => { V_[id[x]] = 1; R(u + .0015); const bx = _p[0], bz = _p[1]; R(u - .0015); const v = Math.hypot(bx - _p[0], bz - _p[1]) / .003 + 1e-4; let c = Math.atan2(bx - _p[0], bz - _p[1]); if (kc > 0) { let d = cap0 / DEG - c; d = mod(d + Math.PI, Math.PI * 2) - Math.PI; c += d * kc } R(u); const px = _p[0], pz = _p[1], h = houle_(E, px, pz, t), q = e.nav[x] || (e.nav[x] = [0, 0, 0, 0]); q[0] = px; q[1] = h + y; q[2] = pz; q[3] = c; s.poser(x, px, h + y, pz, c * DEG, 1.3 * Math.sin(t * .9 + r * 2), 1.9 * Math.sin(t * .72 + r * 3), ech); if (r >= 0) coque(S, r, px, pz, c, COQUES[x]), sillage(S, r, R, u + av / v, L / v, .02, l1, f * (1 - kc)) };
  const quitte = lisse(2.14, 2.72, a) ** 1.7, vient = lisse(2.42, 2.94, a), part = lisse(4.16, 4.62, a) ** 1.7, entre = lisse(4.52, 4.96, a);
  if (quitte < 1) {
    const w = lisse(.12, 1, a) * M, x1 = quitte * 12; // galion : dans la baie, puis au large quand la caméra recule
    vogue('galion', 0, u => { boucle(lerp(lerp(2.9, 5.3, M), .6, w), lerp(lerp(-1.19, -1.0, M), 2.1, w), lerp(lerp(.41, .5, M), 2.5, w), lerp(lerp(.47, .27, M), .95, w), u); _p[0] += x1; _p[1] += x1 * .6 + 4.6 * w * (1 - w) }, t * .012, -.035, .62, lerp(1.5, lerp(1.2, 3.4, w), M), .75, 1);
    const c = lisse(.12, .95, a) * M; vogue('caravelle', 1, u => { boucle(3.7, -.32, .85, .95, u); _p[0] = lerp(1.12, _p[0], c) + x1; _p[1] = lerp(-1.34, _p[1], c) + x1 * .3 }, .62 + t * .0105, -.035, .50, .3 + 2.2 * lisse(.15, 1, c), .60, 1, 121, 1 - lisse(.10, .55, c));
    const q = lisse(.12, .95, a) * M, m = lisse(.03, .4, M); if (m <= 0) cache('caraque'); else vogue('caraque', 2, u => { boucle(5.8, -6.3, .9, 4.4, u); _p[0] = lerp(lerp(4.9, 2.85, M), _p[0], q) + x1 + 6 * q * (1 - q); _p[1] = lerp(lerp(-3.9, -1.55, M), _p[1], q) }, .2 + t * .0085, -.035, .55, .35 + 2.65 * lisse(.15, 1, q), .68, 1, 294 + 5 * Math.sin(t * .13), 1 - lisse(0, .35, q), m);
  } else { cache('galion'); cache('caravelle'); cache('caraque') }
  // au loin, d'autres navires relient les îles
  let k = 0; if (M > 0 && quitte < 1) for (const [cx, cz, rx, rz, T, p] of LOIN) { const l = Math.hypot(cx, cz + 5) || 1, x1 = cx / l * quitte * 16, z1 = (cz + 5) / l * quitte * 16, R = u => { boucle(cx, cz, rx, rz, u); _p[0] += x1; _p[1] += z1 }, u = p + t / T; R(u + .002); const bx = _p[0], bz = _p[1]; R(u - .002); const c = Math.atan2(bx - _p[0], bz - _p[1]); R(u); s.copie('navire', k++, _p[0], houle_(E, _p[0], _p[1], t) - .03, _p[1], M, lacet(c).slice()); const v = Math.hypot(_p[0] - bx, _p[1] - bz) / .002 + 1e-4; if (i < NS) { coque(S, i, _p[0], _p[1], c, COQUES.navire); sillage(S, i++, R, u + .30 / v, 2.4 / v, .02, .52, .9 * M) } }
  // deux barques de pêche, devant la plage
  if (quitte < 1) for (let j = 0; j < 2; j++) { const u = t * (j ? .021 : -.017) + .35 * j, R = u => { boucle(j ? -1.55 : -3.0, j ? -.40 : -.47, j ? .70 : .45, .13, u); _p[0] -= quitte * 9 }; R(u + (j ? .002 : -.002)); const bx = _p[0], bz = _p[1]; R(u); s.copie('navire', k++, _p[0], houle_(E, _p[0], _p[1], t) - .015, _p[1], .40, Q.yxz(Math.atan2(bx - _p[0], bz - _p[1]) * DEG, 2 * Math.sin(t * 1.3 + j * 2), 4 * Math.sin(t * 1.05 + j * 3))) } s.nombre('navire', k);
  if (a > 2.42 && part < 1) {
    const r = (1 - vient) ** 1.6 * 11, x = part * 12; let j = i;
    vogue('cargo', j < NS ? 0 : -1, u => { boucle(4.9, -5.0, 1.2, 3.5, u); _p[0] += r + x; _p[1] += r * .5 }, .43 + t * .0062, -.06, .95, 4.6, 1.0, 1);
    const w = lisse(3.08, 3.9, a); vogue('caboteur', 1, u => { boucle(lerp(.9, 3.5, w), lerp(1.55, .95, w), lerp(3.2, 2.0, w), .75, u); _p[0] += r + x; _p[1] += r * .8 + x * .6 }, .70 + t * .0085, -.045, .48, 2.6, .62, 1); vogue('vedette', 2, u => { boucle(2.45, -.75, .85, .45, u); _p[0] += r * .8 + x; _p[1] += r * .3 }, t * .026, -.03, .26, 1.7, .42, 1);
  } else { cache('cargo'); cache('caboteur'); cache('vedette') }
  if (a > 4.52) {
    const r = (1 - entre) ** 1.6 * 11, w = lisse(5.1, 5.9, a); if (part >= 1 || a > 4.62) i = 0;
    const uv = .40 + t * .0066, b = 4 * w * (1 - w); vogue('voilier', a > 4.62 ? 0 : -1, u => { boucle(lerp(4.6, 5.4, w), lerp(-3.4, -6.2, w), lerp(1.1, 1.15, w), lerp(4.4, 2.6, w), u); _p[0] += r; _p[1] -= r * .3 }, uv, -.05, .75, 3.8, .85, 1);
    vogue('fret', a > 4.62 ? 1 : -1, u => { boucle(lerp(.2, 5.4, w) + 3.2 * b, lerp(3.9, -6.2, w) + 2.6 * b, lerp(3.6, 1.15, w), lerp(.7, 2.6, w), u); _p[0] -= r; _p[1] += r * .6 }, lerp(.58 + t * .0080, uv + .5, w), -.04, .55, 3.0, .70, 1); vogue('vedaile', a > 4.62 ? 2 : -1, u => { boucle(-4.6, -3.9, .75, 2.2, u); _p[0] -= r }, t * .017, -.03, .30, 1.9, .45, 1);
  } else { cache('voilier'); cache('fret'); cache('vedaile') }
  if (quitte >= 1 || M <= 0) for (let j = 9; j < NS; j++) sillage(S, j, null, 0, 0, 0, 0, 0); if (quitte >= 1 && a <= 2.42) for (let j = 0; j < 3; j++) sillage(S, j, null, 0, 0, 0, 0, 0);
}
/** Hauteur de l'eau en un point, comme dans le nuanceur. */
function houle_(E, x, z, t) { const v = .5 * Math.sin(x * 1.15 + z * .42 + t * .85) + .3 * Math.sin(-x * .72 + z * 1.9 + t * 1.2 + 1) + .2 * Math.sin(x * 2.9 - z * 1.7 + t * 1.75); return E.N + E.houle * lerp(.35, 1, lisse(3.6, 7.5, Math.hypot(x + .3, (z + 3.6) * .8))) * v + .010 * Math.sin(t * .62 + x * 1.3 + Math.sin(z * 1.1)) }

// ================================================================== ce qui vit : moulin, éoliennes, passants, camions, drones, poissons, oiseaux, nuages, fumées
const FUMEES = [[-1.46, 1.13, -3.06], [-2.21, 1.13, -2.09]], PHARE = [-.01, 2.98, -4.73], BANCS = [[-1.28, .585, -1.62, .36, .26, .070, [1.7, .80, .12]], [-1.72, .47, -1.42, .26, .20, -.075, [.85, .95, 1.0]], [-.72, .60, -1.95, .34, .24, .080, [1.6, .40, .22]]];
const FEUX = [['cargo', .80, -1.16, .29], ['caboteur', .71, -.51, .18], ['vedette', .36, -.10, .09]];
const COTES = [-.042, .042];
const VOLS = [[-.1, 1.75, -3.1], [-3.05, 1.02, -.35], [1.12, 1.30, -1.22], [2.0, 1.75, -2.4], [-3.72, 1.45, -2.05], [1.35, 1.75, -4.85], [-1.05, 1.02, .55], [3.1, 1.60, 1.05]];
const COULOIR = [[1.05, 1.36, -1.42], [-3.55, 1.34, -2.0]]; // du port aux tours de l'ouest, en rasant l'eau au-dessus des rues noyées
function vivants(s, E, e, a, M, t, dt, n, lu) {
  const id = e.id, V_ = E.vis, L = E.jour, H = e.alea;
  // le moulin : sans grain, il s'arrête, toujours dans la même position ; quand il repart, il rattrape sa cadence. À la longue, son angle ne dépend que de l'heure et de l'âge
  { const roule = cloche(1.52, 1.80, 2.06, 2.25, a) < .5, d = roule ? mod(t * 26 - e.tours + 45, 90) - 45 : mod(22 - e.tours + 8, 90) - 8; e.vent += ((roule ? Math.max(5, 26 + 1.3 * d) : borne(1.2 * d, -10, 30)) - e.vent) * (1 - Math.exp(-dt * 4)); e.tours += e.vent * dt } { const [x, y, z, r] = n.moulin, b = r / DEG; V_[id.ailes] = 1; s.poser('ailes', x + Math.sin(b) * .36, y + .81, z + Math.cos(b) * .36, r, 0, e.tours) }
  n.eol.forEach(([x, y, z, k], i) => { const p = 'pales' + i, m = e.e2.find(q => q.n === 'mat' + i), on = V_[m.i] > 0; V_[id[p]] = on ? 1 : 0; if (!on) return s.poser(p, 0, -9, 0); const h = y + .108 * k * 27, c = Math.min(m.c, h), v = lisse(y, h, c); s.matrice(p, M4.mul(M4.trs(x, c, z, 20), M4.trs(0, 0, .108 * k * 2.2, 0, 0, -(t * 58 + i * 47) * 1, lerp(.25, 1, v)))) });
  // 1480 : porteurs du quai au comptoir et aux maisons
  let k = 0; const g1 = lisse(2.03, 2.24, a); if (g1 < 1) for (let i = 0; i < 14; i++) { const w = i < 7 ? 0 : i < 11 ? 1 : 2, R = e.r1[w], v = lerp(mod(t * .034 / R.l * 1.6 + (i < 7 ? i / 3.5 + .13 * H[i] : H[i] * 2 + i * .23), 2), 1, g1); passant(R, v, w === 2 ? .02 : .045); const pas = t * 7.5 + i * 2; s.copie('porteur', k++, _p[0], _p[1] + .008 * Math.abs(Math.sin(pas)), _p[2], .92 * (1 - lisse(.86, 1, g1)), Q.yxz(_cap * DEG, 0, 3.5 * Math.sin(pas))) } s.nombre('porteur', k);
  // 2030 : camions électriques
  k = 0; const g2 = lisse(2.62, 2.96, a), g5 = lisse(4.10, 4.36, a); if (g2 > 0 && g5 < 1) for (let i = 0; i < 6; i++) { const R = e.r2[0], v = lerp(lerp(0, mod(t * .085 / R.l + i / 3 + .06 * H[i + 20], 2), g2), 1, g5); passant(R, v, .063); s.copie('camion', k++, _p[0], _p[1], _p[2], .52 * lisse(0, .2, g2) * (1 - lisse(.86, 1, g5)), lacet(_cap).slice());
    const f = E.reverb * (1 - lisse(.5, .86, g5)); if (f > 0) { const S = Math.sin(_cap), C = Math.cos(_cap); for (const x of COTES) { lu(_p[0] + S * .205 + C * x, _p[1] + .055, _p[2] + C * .205 - S * x, .05, [3.2, 2.9, 2.3], .85 * f); lu(_p[0] - S * .203 + C * x, _p[1] + .05, _p[2] - C * .203 - S * x, .032, [3, .25, .15], .7 * f) } lu(_p[0] + S * .34, _p[1] + .04, _p[2] + C * .34, .13, [2.4, 2.0, 1.4], .30 * f) } } s.nombre('camion', k);
  // 2500 : drones porteurs, d'une plateforme à l'autre ; ceux du couloir ralentissent au-dessus des rues noyées : il y en a toujours un, chargé, dans la vue de l'étape 6
  k = 0; const g3 = lisse(4.55, 4.98, a); if (g3 > 0) for (let i = 0; i < 14; i++) { const c0 = i < 8, p = c0 ? COULOIR[0] : VOLS[i % 8], q = c0 ? COULOIR[1] : VOLS[(i * 3 + 1) % 8 === i % 8 ? (i + 5) % 8 : (i * 3 + 1) % 8], T = c0 ? 17 : 15 + 9 * H[i + 40], v = mod(t / T + (c0 ? i / 4 + .03 * H[i] : H[i + 60]), 2), al = v < 1, w = borne(((al ? v : v - 1) - .1) / .8), u = c0 ? w - .0438 * Math.sin(w * 12.566) : lisse(0, 1, w), x0 = al ? p : q, x1 = al ? q : p, h = c0 ? (al ? -.35 : -.27) - .05 * H[i + 80] : .30 + .45 * H[i + 80], x = lerp(x0[0], x1[0], u), z = lerp(x0[2], x1[2], u) + (c0 ? (al ? .16 : -.16) * Math.sin(u * 3.14) : 0), y = lerp(x0[1], x1[1], u) + 4 * h * u * (1 - u) + .02 * Math.sin(t * 2.1 + i) + (1 - g3) ** 2 * 4, vu = u * (1 - u), c = Math.atan2(x1[0] - x0[0], x1[2] - x0[2]) * DEG, o = Q.yxz(c, 14 * vu * 4 * (u < .5 ? 1 : -.4), 3 * Math.sin(t * 1.7 + i)); s.copie('drone', k, x, y, z, .62, o); if (al && e.nb + k < 139) s.copie('bloc', e.nb + k, x, y - .045, z, .95, o, BOIS[i % 3]); else s.copie('bloc', e.nb + k, 0, -9, 0); k++ } s.nombre('drone', k); if (g3 > 0) s.nombre('bloc', e.nb + k);
  // poissons, en bancs dans les rues noyées
  k = 0; const g4 = lisse(4.95, 5.7, a) * (1 - lisse(6.52, 6.72, a)); if (g4 > 0) BANCS.forEach(([cx, cy, cz, rx, rz, v, c], b) => { const f = t * v * 2.6 + b * 2; for (let i = 0; i < 18; i++) { const r = H[(b * 31 + i * 3) % 200], w = H[(b * 17 + i * 7) % 200], q = f + (i / 18 - .5) * 1.5 * Math.sign(v), P = u => { const A = q + u; _p[0] = cx + (rx + .13 * (r - .5) * 2) * Math.cos(A) + .03 * Math.sin(t * 1.3 + i); _p[1] = cz + (rz + .10 * (w - .5) * 2) * Math.sin(A) + .03 * Math.cos(t * 1.1 + i * 2) }; P(.05 * Math.sign(v)); const bx = _p[0], bz = _p[1]; P(0); s.copie('poisson', k++, _p[0], cy + .10 * (w - .5) + .02 * Math.sin(t * .9 + i), _p[1], (.50 + .36 * r) * g4, Q.yxz(Math.atan2(bx - _p[0], bz - _p[1]) * DEG + 9 * Math.sin(t * 11 + i * 3), 0, 0), c) } }); s.nombre('poisson', k);
  e.nu.forEach((o, i) => { if (i >= 4 && M <= 0) return; const l = i < 4 ? 4.6 : 17, x = mod(o.x + t * o.v + l, 2 * l) - l; s.copie('nuage', i, x, o.y, o.z, o.k * (1 - lisse(l * .82, l, Math.abs(x))) * (i < 4 ? 1 : M), o.q) }); s.nombre('nuage', M > 0 ? e.nu.length : 4);
  for (let i = 0; i < 9; i++) { const u = t * .3 + i * .8, r = 1.1 + .35 * Math.sin(i * 5); s.copie('mouette', i, 1.1 + Math.cos(u) * r * 1.5, 1.7 + .22 * Math.sin(t * .7 + i * 2) + i % 3 * .12, -1.9 + Math.sin(u) * r * .8, .80 * lisse(.40, .75, L), Q.yxz(-u * DEG, 4 * Math.sin(t * .7 + i * 2 + 1.5), 20 + 7 * Math.sin(t * .8 + i))) }
  // fumées des foyers (1480) ; le four du boulanger s'éteint quand le grain manque
  const f1 = 1 - lisse(2.12, 2.4, a), fc = [2.3 * L, 2.25 * L, 2.2 * L]; if (f1 > 0) for (let i = 0; i < 24; i++) { const c = FUMEES[i % 2], u = mod(t * .11 + i / 12, 1), o = lisse(0, .2, u) * lisse(1, .35, u); lu(c[0] + u * .55 + .05 * Math.sin(i * 9 + t * .6), c[1] + u * .8, c[2] - u * .15, .05 + u * .2, fc, .62 * o * f1 * (i % 2 ? 1 - lisse(1.55, 1.8, a) * (1 - lisse(2.06, 2.12, a)) : 1), 1 + i) }
  // la centrale : sa fumée part vers la mer
  const fz = cloche(2.86, 3.35, 4.16, 4.40, a); if (fz > 0) { const c = n.cheminee || [2.0, 2.6, -5.9], q = [1.25 * L + .55 * E.lueur[0], 1.18 * L + .42 * E.lueur[1], 1.14 * L + .3 * E.lueur[2]]; for (let i = 0; i < 56; i++) { const u = mod(t * .030 + i / 56, 1), o = lisse(0, .05, u) * lisse(1, .30, u) * lisse(u - .02, u + .25, fz * 1.27); lu(c[0] + u * 3.6 + .10 * Math.sin(i * 5 + t * .3) * u, c[1] + .10 + .95 * Math.sqrt(u) + .06 * Math.sin(i * 3 + t * .5), c[2] + u * 1.1 + .22 * Math.sin(i * 7) * u, .06 + .52 * u, q, .50 * o, 1 + i) } }
  // le phare, et son faisceau la nuit ; les réverbères
  const nuit = 1 - lisse(.25, .55, L); lu(...PHARE, .55 + .35 * nuit, [3.2, 2.2, 1.1], (.35 + .1 * Math.sin(t * 2)) * (1 + 1.3 * nuit)); if (nuit > 0) { const w = t * .55; for (let j = 0; j < 2; j++) for (let i = 1; i < 11; i++) { const d = .16 * i * (1 + .11 * i), x = Math.cos(w + j * Math.PI), z = Math.sin(w + j * Math.PI); lu(PHARE[0] + x * d, PHARE[1], PHARE[2] + z * d, .10 + .055 * i, [2.4, 1.75, .9], .26 * nuit * (1 - i / 11.5)) } }
  if (E.reverb > 0) { const k = 1 - lisse(4.28, 4.45, a), J = E.proj, L = e.lampes.length; for (let i = 0; i < 2; i++) { const p = e.lampes[L - 2 + i]; J[i * 4] = p.x + Math.sin(p.r) * .07; J[i * 4 + 1] = p.y + .49; J[i * 4 + 2] = p.z + Math.cos(p.r) * .07; J[i * 4 + 3] = lisse(p.o - .02, p.o + .02, E.reverb * 1.05) * k * lisse(.6, 1, p.k) } J[8] = FLECHE[0]; J[9] = FLECHE[1]; J[10] = FLECHE[2]; const h = E.reverb * k * lisse(.70, .84, E.pontQ); J[11] = 1.1 * h; lu(FLECHE[0], FLECHE[1], FLECHE[2], .10, [3.0, 2.4, 1.6], .8 * h) }
  if (E.reverb > 0) for (const p of e.lampes) { const o = lisse(p.o - .02, p.o + .02, E.reverb * 1.05); lu(p.x + Math.sin(p.r) * .06, p.y + .50, p.z + Math.cos(p.r) * .06, .13, [3.2, 1.7, .6], .75 * o * (1 - lisse(4.28, 4.45, a)) * lisse(.5, 1, p.k)) }
  // les navires de 2030 allument leurs feux : blanc au mât, rouge à bâbord, vert à tribord
  if (E.reverb > 0) for (const [x, y, z, l] of FEUX) if (V_[id[x]]) { const [px, py, pz, c] = e.nav[x], S = Math.sin(c), C = Math.cos(c), feu = (X, Y, Z, r, q, k) => lu(px + S * Z + C * X, py + Y, pz + C * Z - S * X, r, q, k * E.reverb); feu(0, y, z, .10, [3, 2.6, 2], .9); feu(0, y * .72, z + .17, .15, [2.6, 1.6, .7], .5); feu(l, y * .55, z + .05, .06, [3, .3, .2], .8); feu(-l, y * .55, z + .05, .06, [.2, 2.4, .8], .8) }
  // l'Arche : l'eau gicle quand un quart de la voûte se pose
  for (const p of e.e3) if (p.q > .55 && p.q < 1 && p.n[5] > '1') for (let i = 0; i < 6; i++) { const r = H[(p.i * 7 + i * 5) % 200] * 6.28, v = (p.q - .55) / .45; lu(p.x + Math.cos(r) * (.35 + .5 * v), .82 + .10 * v, p.z + Math.sin(r) * (.35 + .5 * v), .08 + .2 * v, [1.9 * L, 1.75 * L, 1.45 * L], .4 * Math.sin(v * Math.PI), 1 + i) }
  // tête du fil : une braise
  if (E.filK > 0 && E.tete < E.fil.S - .01) { const q = E.tete % 1, i = Math.floor(E.tete), A = E.fil.A; if (q > .22 && i < 3) { const u = (q - .22) / .78, x = A[i], y = A[i + 1], h = Math.max(x[1], y[1]) + ARC[i], w = 4 * u * (1 - u); lu(lerp(x[0], y[0], u), lerp(x[1], y[1], u) * (1 - w) + h * w + .02, lerp(x[2], y[2], u), .20, [3.4, 1.9, .5], .9) } }
}
