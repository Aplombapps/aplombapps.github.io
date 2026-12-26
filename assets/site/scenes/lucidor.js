// LUCIDOR. Dans la galerie : la résolution jouée par 81 prismes. L'unité s'allume, les cases qui interdisent le chiffre se signalent et leur rayon barre les
// places impossibles, la seule place restante monte avec son chiffre ; puis la grille complète s'irise, la lumière sort par les arcades, et l'on recommence.
// Dans la page : les prismes rentrent, le verre monte dans le bac et devient la dalle du jeu, traversée de lumière par en dessous. Tout ce qui raconte y est
// une fonction de e.age (étape) et de e.compte (cases vides) ; seule la vie de la lumière dépend du temps.
import { lisse, lerp, borne, mod, Q, V, M4 } from '../moteur.js';
export const POSE = 14.56;
const { sin, cos, exp, abs, min, max, floor, hypot, PI, sign, atan2, asin, sqrt, round } = Math;
const tourne = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a] };
const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 });
const ressort = x => x <= 0 ? 0 : 1 - exp(-8 * x) * (cos(11.5 * x) + .7 * sin(11.5 * x)), bosse = x => x <= 0 || x >= 1 ? 0 : sin(PI * x), entre = (a, b, c, d, x) => lisse(a, b, x) * (1 - lisse(c, d, x));

// ------------------------------------------------------------------ nuanceurs
const COTE = 2.15, HAUT = .40, MUR = 2.236;
const TETE = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
// repère de la dalle (u : colonnes, w : normale, v : rangées) et champ de lumière : une ligne de texture par rangée ; 0-8 lumière et lentille, 9-17 anneau et sa forme
const DALLE = `const float PAS=.444,ALLEE=.118,COTE=2.15;uniform vec3 uO;uniform mat3 uD;uniform sampler2D uCh;uniform float uTt;
void cel(vec2 p,out ivec2 i,out vec2 d){vec2 s=vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.),a=abs(p),o=step(1.5*PAS+.5*ALLEE,a),k=mix(min(floor(a/PAS+.5),1.),clamp(floor((a-ALLEE)/PAS+.5),2.,4.),o);d=s*(a-ALLEE*o-k*PAS);i=ivec2(s*k)+4;}
vec3 lum(ivec2 i){return texelFetch(uCh,i,0).rgb;}
vec3 spectre(float h){return mix(vec3(.6),.5+.5*cos(6.28318*(h+vec3(0.,.33,.67))),.85);}
float causti(vec2 p,float t){for(int i=0;i<3;i++){float f=float(i);p+=.42*vec2(sin(p.y*1.21+t*.35+f*1.9),cos(p.x*1.07-t*.29+f*2.3));}return smoothstep(.22,0.,abs(sin(p.x)*sin(p.y)));}
vec3 bord(vec2 p){ivec2 i;vec2 d;cel(clamp(p,-2.05,2.05),i,d);vec2 f=d/PAS;ivec2 j=clamp(i+ivec2(f.x<0.?-1:1,0),0,8),k=clamp(i+ivec2(0,f.y<0.?-1:1),0,8);return lum(i)*(1.-.5*abs(f.x)-.5*abs(f.y))+lum(j)*.5*abs(f.x)+lum(k)*.5*abs(f.y);}
`;
const N_VERRE = TETE + `layout(location=0) in vec4 aP;layout(location=1) in vec3 aN;uniform mat4 uVP,uMod;uniform vec3 uO;uniform mat3 uD;uniform float uH,uHoule,uTt;out vec3 vL,vN;
void main(){float h=max(.002,uH+uHoule*(sin(aP.x*2.3+uTt*4.1)*.5+sin(aP.y*2.9-uTt*3.7+aP.x)*.5));vec3 l=vec3(aP.x,h*aP.z+aP.w*min(1.,h*5.),aP.y);vL=l;vN=aN;gl_Position=uVP*uMod*vec4(uO+uD*l,1.);}`;
const F_VERRE = TETE + DALLE + `in vec3 vL,vN;out vec4 o;uniform vec3 uCl,uSoL,uFen;uniform float uH,uExpo,uJour,uClarte;uniform vec4 uVoile,uCad,uCadC,uRay[6],uRayC[6],uOnde[4];
const vec3 ABS=vec3(1.15,.95,.75),VERRE=vec3(.0050,.0095,.026);const float BIS=.085;
float boite(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 puits(vec3 q){ivec2 i;vec2 d;cel(q.xz,i,d);float m=smoothstep(.222,.120,max(abs(d.x),abs(d.y))),y=q.y/max(uH,.05);return lum(i)*(.05+.95*m)*(.52+1.25*exp(-y*3.4));}
vec3 fond(vec2 p){ivec2 i;vec2 d;cel(p,i,d);float m=smoothstep(.224,.196,max(abs(d.x),abs(d.y))),c=causti(p*3.4+3.,uTt*1.1),k=causti(p*6.1-uTt*.05,uTt*1.6);vec3 L=lum(i);return L*m*(.34+.55*exp(-dot(d,d)*22.)+.95*c+.45*k)+VERRE*(1.2+3.*c);}
vec3 traverse(vec3 p,vec3 d,float M,int n){float T=d.y<-1e-3?p.y/-d.y:d.y>1e-3?(uH-p.y)/d.y+uH/d.y:9.;bool f=T<M;T=min(T,M);vec3 s=vec3(0);float N=float(n);
for(int k=0;k<n;k++){float u=(float(k)+.5)/N,t=T*u*u;vec3 q=p+d*t;if(q.y>uH)q.y=2.*uH-q.y;q.xz=clamp(q.xz,-2.149,2.149);s+=puits(q)*exp(-ABS*t)*(2.*u*T/N);}
s*=1.9;if(f)s+=fond(clamp(p.xz+d.xz*T,-2.149,2.149))*exp(-ABS*T);return s+VERRE;}
float sec=1.;vec3 Nr;// Nr : la normale des reflets, que l'onde ne plie qu'à peine (sinon le trait se brise comme une fêlure)
vec3 env(vec3 r){vec3 c=mix(vec3(.42,.20,.03),vec3(.95,.60,.20),smoothstep(-.35,.75,r.y))*uJour,a=uFen,x=normalize(cross(vec3(0.,1.,0.),a)),y=cross(a,x);float z=dot(r,a);vec2 q=vec2(dot(r,x),dot(r,y))/max(z,.05);float k=5.6/max(length(uCl),3.),u=(q.x+q.y*.42)/k,f=z>0.?smoothstep(.013,.007,abs(u))+.55*smoothstep(.0045,.002,abs(u-.024)):0.;return c+f*sec*smoothstep(.62,.30,abs(q.y))*vec3(1.35,1.5,1.8);}/* une longue boîte à lumière : un trait net qui glisse sur le verre */
void main(){vec3 N=normalize(vN),W=normalize(uCl-vL);Nr=N;float ha=smoothstep(.93,.99,N.y);vec2 p=vL.xz;ivec2 i;vec2 d;cel(p,i,d);vec4 c0=texelFetch(uCh,i,0),c1=texelFetch(uCh,i+ivec2(0,9),0);vec2 w=fwidth(p)*.75;float r=length(d);vec3 em=vec3(0);
if(ha>0.){ // la surface : filets gravés, gorges entre les blocs, ondes
 vec2 g=abs(p)-(1.5*PAS+.5*ALLEE);vec2 gg=smoothstep(.034+w,.022-w*.5,abs(g))*ha;N=normalize(N+vec3(sign(p.x)*sign(g.x)*gg.x,0.,sign(p.y)*sign(g.y)*gg.y)*.75);sec=1.-smoothstep(0.,.12,max(gg.x,gg.y));
 N.xz+=.0004*vec2(sin(p.y*5.1+p.x*2.+1.),cos(p.x*4.7-p.y*1.7))*ha;Nr=N;for(int k=0;k<4;k++){vec4 q=uOnde[k];if(q.w<=0.)continue;vec2 v=p-q.xy;float l=length(v)+1e-4,e=l-q.z;N.xz+=v/l*sin(e*30.)*exp(-e*e*28.)*q.w;}Nr=normalize(mix(Nr,N,.07));N=normalize(N);
 vec2 a=abs(abs(d)-.5*PAS),f=smoothstep(.0045+w,.0025-w*.5,a)*(1.-step(.5*PAS+.004,abs(d)));float fi=max(f.x,f.y)*(1.-max(gg.x,gg.y));em+=vec3(.055,.085,.16)*fi*(.6+lum(i)*1.2)*ha;
 float gl=pow(.5+.5*sin((p.x-p.y)*3.2-uTt*.5),24.);em+=(vec3(.05,.08,.15)+vec3(.42,.50,.66)*gl)*max(gg.x,gg.y)*.8;}
vec3 D=refract(-W,N,1./1.5);vec3 c=ha>.5?traverse(vL,D,1.4,7):traverse(vL-N*.002,D,2.4,13);
float le=ha*c0.a*smoothstep(.172,.150,r);c*=1.-.80*le;c+=le*vec3(.020,.028,.050)*(1.+2.2*smoothstep(.0,.16,-d.x-d.y)*smoothstep(.17,.13,r));
if(ha>0.){ // rayons sous la surface, à mi-épaisseur
 vec2 q=p+D.xz*(uH*.32/max(-D.y,.25));for(int k=0;k<6;k++){vec4 R=uRay[k],C=uRayC[k];if(C.a<=0.)continue;vec2 v=R.zw-R.xy;float l=max(length(v),1e-4),u=clamp(dot(q-R.xy,v)/(l*l),0.,1.),e=length(q-R.xy-v*u);float pu=.72+.55*pow(.5+.5*sin(u*l*5.-uTt*4.2),6.);c+=C.rgb*C.a*(1.5*exp(-e*e*900.)+.42*exp(-e*e*95.))*pu*(1.-.75*le);}
 float s=c1.a<.5?abs(r-.405*PAS):abs(boite(d,vec2(.442*PAS),.10*PAS)),z=fwidth(r)*.8;em+=c1.rgb*(smoothstep(.0105+z,.0060-z*.4,s)*1.35+.24*exp(-s*s*900.));
 if(uCadC.a>0.){vec2 m=.5*(uCad.xy+uCad.zw),b=.5*(uCad.zw-uCad.xy);float e=boite(p-m,b,.075);em+=uCadC.rgb*uCadC.a*(smoothstep(.0125+z,.0075-z*.4,abs(e))*1.5+.30*exp(-e*e*260.)+.035*step(e,0.));}
 float bo=COTE-max(abs(p.x),abs(p.y));em+=spectre(atan(p.y,p.x)/6.2832+uTt*.02)*exp(-bo*bo*900.)*.42*uClarte;}
else{ // les tranches conduisent la lumière : chanfrein clair, arêtes vives, liseré du spectre
 vec3 b=bord(p),S=spectre(atan(p.y,p.x)/6.2832+uTt*.02);float ch=smoothstep(.3,.6,N.y),y=clamp(vL.y/max(uH-BIS,.02),0.,1.),z=clamp((uH-vL.y)/BIS,0.,1.),q=fwidth(vL.y)/BIS;em+=mix(b*(.35+1.3*exp(-y*3.2))+S*.05,b*(.62+.5*z)+S*mix(.20,.06,z),ch)*uClarte;em+=(b*.9+S*.35+vec3(.10,.14,.18))*(smoothstep(q*1.6+.03,.0,min(z,1.-z))*ch)*uClarte;}
vec3 Wm=uD*W,Nm=uD*Nr,Rm=reflect(-Wm,Nm);float fr=.04+.96*pow(1.-max(dot(N,W),0.),5.);c=c*(1.-fr)+env(Rm)*min(fr,.55)*(1.-.35*le)+em;
c+=vec3(1.,.93,.8)*pow(max(dot(Rm,uSoL),0.),420.)*2.2*uJour*sec;o=vec4(mix(c*uExpo,uVoile.rgb,uVoile.a),1.);}`;
// la place : le pavage de la maquette, prolongé sans fin ; il reçoit la lumière de la dalle et s'efface dans le ciel
const N_PLACE = TETE + `uniform mat4 uVP,uMod;uniform vec4 uPl;out vec3 vS;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vS=vec3(uPl.x+c.x*uPl.z,uPl.w,uPl.y+c.y*uPl.z);gl_Position=uVP*uMod*vec4(vS,1.);}`;
const F_PLACE = TETE + DALLE + `in vec3 vS;out vec4 o;uniform sampler2D uTex;uniform float uLmax,uExpo,uPart,uLoin,uCrep,uLant,uFront,uInv;uniform vec3 uSolL,uJ,uJo,uBa,uLanC;uniform vec2 uCS;uniform float uArche[14],uPu[31],uPk[31],uEcole,uIris;uniform sampler2D uVit;uniform vec4 uVz,uEv;uniform vec3 uVd;
const vec4 RP=vec4(3.1,3.75,4.4,5.05),NP=vec4(6.,7.,8.,10.),PP=vec4(.19373,.16057,.13614,.11868);
float h1(float n){return fract(abs(sin(n)*43758.5453));}
vec3 pave(vec2 q,vec2 f){const float BL=3.*PAS+ALLEE;vec2 b=vec2(0);float n=0.;for(int k=0;k<2;k++){float a=q[k],w=mod(a+BL*.5,BL)-BL*.5,e=max(.004,f[k]);b.x=max(b.x,smoothstep(BL*.5-.027-e,BL*.5-.027+e,abs(w))*min(1.,.03/e));b.y=max(b.y,smoothstep(.0055+e,.0055-e,abs(abs(w)-PAS*.5))*min(1.,.006/e));n+=(floor((a+BL*.5)/BL)*3.+clamp(floor(w/PAS+.5),-1.,1.))*(k==0?12.9898:78.233);}vec3 c=uJ*(.955+.075*h1(n));c=mix(c,uJo,b.y*.9);return mix(c,uBa,b.x);}
void main(){vec2 x=vS.xz,l=x-uO.xz;vec2 q=vec2(uCS.x*l.x-uCS.y*l.y,uCS.y*l.x+uCS.x*l.y);/* a : largeur du monument, b : vers nous */float R=length(l-vec2(0.,1.));
vec3 c=pave(vec2(q.x,q.y-uFront-.725),fwidth(q)*.7)*uSolL;vec2 uv=vec2((x.x+4.)/8.,(x.y+5.)/5.),z=min(uv,1.-uv)*vec2(8.,5.);float k=smoothstep(.02,.45,min(z.x,z.y))*(1.-uPart*smoothstep(1.05,.62,length((x-vec2(3.30,-.86))*vec2(.8,1.))));if(k>0.){vec3 t=texture(uTex,clamp(uv,.002,.998)).rgb;c=mix(c,t*t*uLmax,k);}
float mo=clamp(dot(c,vec3(.33))/dot(uJ*uSolL,vec3(.33)),.55,1.5),n=uCrep*(.60+.40*smoothstep(3.0,9.5,9.5-R+3.0));c*=mix(vec3(1.),vec3(.125,.074,.060),n);vec3 e=vec3(0),e2=vec3(0);
// la lumière sort par les arcades, une flaque par arche
float s=abs(q.x)-2.236;if(s>0.&&uLant>0.){for(int k=0;k<7;k++){float w=.5*uArche[k*2+1]*(1.+.55*s),v=abs(q.y-uArche[k*2]-.10*s);float l_=smoothstep(w+.05+.22*s,w-.02-.10*s,v)*exp(-s*1.55)*uLant;e+=l_*uLanC*(1.-uIris);e2+=l_*uIris*pow(spectre(.02+float(k)*.115),vec3(1.7))*1.15;}}
// la tranche avant éclaire la place à travers les gradins : caustiques à la couleur des cases du bas
float av=q.y-uFront;if(av>-.4){float la=abs(q.x),f=1.-.10*av;vec3 b=.5*bord(vec2(q.x*f,2.05))+.3*bord(vec2(q.x*f-.3,1.6))+.3*bord(vec2(q.x*f+.3,1.2));float u=smoothstep(2.35+.35*av,1.7,la)*exp(-max(av,0.)*.85)*smoothstep(-.35,.1,av);vec2 r=vec2(q.x*2.4,av*1.5);e+=b*u*(.22+1.5*causti(r+vec2(0.,uTt*.06),uTt)+.7*causti(r*1.9+4.,uTt*1.4))*1.15;}
// les pupitres de l'École : ombre de contact et lueur de l'ardoise
if(uEcole>0.){vec2 g=vec2(q.x,q.y+.2);float rr=length(g),th=atan(g.x,g.y);int ba=0;for(int j=0;j<4;j++){float n=NP[j],i=clamp(floor(th/PP[j]+n*.5),0.,n-1.),d=th-(i-(n-1.)*.5)*PP[j];int id=ba+int(i);vec2 m=vec2(rr*sin(d),rr*cos(d)-RP[j]),w=abs(m)-vec2(.225,.195);float sd=length(max(w,0.));c*=1.-.66*uPu[id]*exp(-sd*8.);e+=vec3(.30,.72,.95)*uPk[id]*exp(-sd*4.2)*smoothstep(-.05,.30,m.y)*.55;ba+=int(n);}}
// le vitrail, soleil derrière lui, se dessine sur la place
if(uVz.w>0.&&q.y>1.7){float tt=(q.y-uVz.y)/uVd.z;vec2 v=vec2((q.x-uVd.x*tt-uVz.x)/2.62+.5,(-uVd.y*tt-uVz.z)/3.93);if(v.x>-.1&&v.x<1.1&&v.y>-.1&&v.y<1.1){vec3 f=vec3(0);for(int k=0;k<5;k++){vec2 o_=vec2(cos(float(k)*2.4),sin(float(k)*2.4))*.0045*sqrt(float(k));f+=textureLod(uVit,v+o_,1.).rgb;}f*=.2;c*=1.-.92*min(uVz.w*max(f.g,f.b)*2.2,1.);e2+=f*uVz.w*mix(1.,mo,.6)*(.86+.28*causti(q*1.7,uTt*.6))*.80;}}
// l'arc-en-ciel sort du coin de la dalle et s'ouvre en éventail
if(uEv.z>0.){vec2 g=q-uEv.xy;float rr=length(g),th=(atan(g.y,g.x)-.02)/1.02;if(th>-.05&&th<1.05){float n=th*5.,i=clamp(floor(n),0.,4.),f=n-i;vec3 a=i<1.?vec3(.77,.23,1.):i<2.?vec3(.10,.69,.87):i<3.?vec3(.10,.69,.25):i<4.?vec3(1.,.43,.04):vec3(1.,.11,.11);float u=smoothstep(0.,.20,f)*smoothstep(1.,.80,f),g_=uEv.z*smoothstep(-.02,.03,th)*smoothstep(1.02,.97,th)*smoothstep(uEv.w,uEv.w-1.2,rr)*exp(-rr*.13)*smoothstep(.0,.35,rr);c*=1.-.90*min(g_*u*1.15,1.);e2+=a*u*g_*(.70+.30*exp(-pow((f-.5)*3.4,2.))+.35*causti(vec2(rr*1.3-uTt*.25,th*9.),uTt))*.90;}}
c*=1.-.62*smoothstep(.02,.55,max(e.g,e.b)-e.r);c+=(e*mix(vec3(.75),uJ*1.35,.40)+e2)*uInv;float al=smoothstep(mix(6.6,12.5,uLoin),mix(4.6,6.5,uLoin),R)*uPart;o=vec4(c*uExpo*al,al);}`;
// compléments aux programmes du moteur : le crépuscule de la page et la lumière de la dalle sur la pierre ; les chiffres d'opale ; les ardoises de l'École
const AMBIANCE = DALLE + `uniform float uCrep,uLant,uClarte,uInv;uniform vec3 uLanC,uDx,uDn,uDz;uniform vec2 uCS;
vec3 dore(vec3 N,vec3 W,vec3 A,float s,float run){if(s>.05&&s>run)discard;vec3 R=reflect(-W,N);float y=R.y,d=run-s,f=s>.05?exp(-d*d*70.):0.;vec3 e=mix(vec3(.20,.12,.05),vec3(1.05,.95,.80),smoothstep(-.35,.85,y))+vec3(1.5,1.4,1.2)*smoothstep(.72,.80,y)*smoothstep(.93,.86,y);return A*(e*.70+(s>.05?.62:.10)+f*2.4)+vec3(1.,.74,.36)*f*.6;}
vec3 ambiance(vec3 c,vec3 N,vec3 A){vec3 l=vS-uO,q=vec3(dot(l,uDx),dot(l,uDn),dot(l,uDz));c*=mix(vec3(1.),vec3(.40,.305,.275),uCrep*smoothstep(10.,3.2,length(l.xz-vec2(0.,1.))));vec2 b=abs(q.xz);float e=max(b.x,b.y)-2.15;
if(e>-.03&&e<1.2&&abs(q.y)<1.2){vec3 v=normalize(vec3(q.x*step(b.y,b.x),.0,q.z*step(b.x,b.y))),n=vec3(dot(N,uDx),dot(N,uDn),dot(N,uDz));float f=max(.30+.70*dot(n,normalize(vec3(0.,.35,0.)-v*.9)),.0);c+=uInv*A*bord(q.xz)*f*.9/(1.+22.*max(e,0.)+30.*max(e,0.)*max(e,0.))*smoothstep(1.2,.6,e);}
float a=abs(uCS.x*l.x-uCS.y*l.z);if(l.x*uCS.y+l.z*uCS.x<-1.9)return c;if(uLant>0.&&a<2.080&&a>1.60&&q.y<-.05){float y=vS.y;c+=uInv*A*uLanC*uLant*(.30+.60*exp(-y*1.3))*smoothstep(2.080,2.05,a);}return c;}
`;
// le vitrail : un verre par lot, allumé par la scène ; même programme à plat pour sa projection
const N_VITRE = TETE + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aC;uniform mat4 uVP,uMod,uM;out vec2 vQ;out vec3 vC;flat out int vI;void main(){vQ=aP.xy;vC=aC;vI=int(aP.z+.5);gl_Position=uVP*uMod*uM*vec4(aP.xy,.004,1.);}`;
const F_VITRE = TETE + `in vec2 vQ;in vec3 vC;flat in int vI;out vec4 o;uniform float uLot[49],uTt,uPlat,uExpo;uniform vec4 uVoile;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float b(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){float k=uLot[vI];vec3 al=vC*2.05;if(uPlat>.5){vec3 q=vC/max(vC.r,max(vC.g,vC.b));q=max(mix(vec3(dot(q,vec3(.33))),q,2.1),0.);o=vec4(q*min(k,1.2)*(.30+.45*dot(vC,vec3(.33))),1.);return;}float n=b(vQ*vec2(3.1,11.)+float(vI)*7.)*.55+b(vQ*vec2(26.,5.)+float(vI))*.45,g=1.12-.10*length(vQ-vec2(0.,2.1));al*=(.80+.40*n)*g;vec3 c=mix(vC*.22+vec3(.004,.005,.010),al,min(k,1.))+vC*max(k-1.,0.)*1.5;o=vec4(mix(c*uExpo,uVoile.rgb,uVoile.a),1.);}`;
// les vitres des variantes, translucides ; le rayon d'ambre qui entre dans la dalle
const N_VITRES = TETE + `uniform mat4 uVP,uMod;uniform vec3 uA,uE,uB;out vec2 vQ;out vec3 vS;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=c;vS=uA+uE*c.x+uB*c.y;gl_Position=uVP*uMod*vec4(vS,1.);}`;
const F_VITRES = TETE + `in vec2 vQ;in vec3 vS;out vec4 o;uniform vec3 uCam,uN,uFen;uniform float uK,uP,uExpo,uJour;void main(){if(vS.y<.002)discard;vec3 W=normalize(uCam-vS),N=dot(uN,W)<0.?-uN:uN,R=reflect(-W,N);float f=.04+.96*pow(1.-dot(N,W),5.),b=min(1.-abs(vQ.x),1.-abs(vQ.y))*2.4;
vec3 a=uFen,x=normalize(cross(vec3(0.,1.,0.),a)),y=cross(a,x);float z=dot(R,a);vec2 q=vec2(dot(R,x),dot(R,y))/max(z,.05);float u=q.x+q.y*.42,g=z>0.?(smoothstep(.07,.05,abs(u))+.6*smoothstep(.014,.008,abs(u-.10)))*smoothstep(1.2,.5,abs(q.y)):0.;
vec3 c=vec3(.12,.46,.58)*(.02*uK+1.15*exp(-b*46.)+.16*exp(-b*9.))+mix(vec3(.45,.22,.03),vec3(1.,.72,.30),smoothstep(-.3,.8,R.y))*min(f,.5)*.22*uJour*uK+vec3(1.,1.05,1.1)*g*.075*uK;float al=uK*.035+.50*exp(-b*46.)+min(f,.6)*.12*uK;o=vec4(c*uExpo,al)*uP;}`;
const N_TRAIT = TETE + `uniform mat4 uVP,uMod;uniform vec3 uA,uB,uCam;uniform float uL;out vec2 vQ;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec3 p=mix(uA,uB,c.y),d=normalize(cross(uB-uA,uCam-p));vQ=vec2(c.x*2.-1.,c.y);gl_Position=uVP*uMod*vec4(p+d*(c.x*2.-1.)*uL,1.);}`;
const F_TRAIT = TETE + `in vec2 vQ;out vec4 o;uniform vec3 uC;uniform float uP,uTt;void main(){float x=vQ.x*vQ.x,g=exp(-x*22.)*1.25+.30*exp(-x*4.)*(1.-x);g*=smoothstep(0.,.25,vQ.y)*(.92+.08*sin(vQ.y*34.-uTt*6.));o=vec4(uC*g*uP,g*uP*.35);}`;
const CHIFFRES = `uniform sampler2D uLec;vec3 chiffre(vec3 N,vec3 W){float h=dot(N,uDn),s=smoothstep(.80,.985,h);vec3 l=vS-uO;vec3 u=bord(vec2(dot(l,uDx),dot(l,uDz)));vec3 r=vC*(mix(.40,1.02,s)+.08*max(dot(N,uSol),0.))*vP;r+=(1.-s)*(u*.30+vC*u*.45);r+=vC*pow(max(dot(reflect(-W,N),uSol),0.),40.)*.45*(1.-s);return r*uInv;}
vec3 ardoise(vec3 N){vec2 q=vM.xz/vec2(.2185,.2346);float h=smoothstep(.02,.045,vM.y);vec2 g=(q*.5+.5)*9.2-.1;vec2 i=clamp(floor(g),0.,8.),f=abs(fract(g)-.5),w=fwidth(g);vec4 t=texelFetch(uLec,ivec2(i)+ivec2(int(vP)*9,0),0);t.rgb*=t.rgb;float in_=step(0.,min(g.x,g.y))*step(max(g.x,g.y),9.),m=smoothstep(.44+w.x,.40-w.x,f.x)*smoothstep(.44+w.y,.40-w.y,f.y)*in_;vec2 b=abs(g-4.5),v=smoothstep(.10+w,.02-w*.2,abs(b-1.5));float k=vC.r;
vec3 c=mix(vec3(.010,.018,.045),t.rgb*(.55+1.0*k),m*mix(.75,1.,t.a));c+=vec3(.05,.07,.13)*max(v.x,v.y)*in_*(1.-m);c=mix(vec3(.10,.30,.42)*(.35+.9*k)+t.rgb*.10,c,h*smoothstep(.75,.95,dot(N,normalize(vec3(0.,.76,.64)))*.5+.5));return c*uInv;}
`;

function relie(t, paires) { for (const [a, b] of paires) { if (!t.includes(a)) throw new Error('motif absent : ' + a.slice(0, 40)); t = t.replace(a, () => b) } return t }
/** Corps de verre : dessus en anneaux carrés emboîtés, large chanfrein poli, tranches. Sommet : u, v, part de la hauteur, décalage ; normale. */
function corps(g) {
  const r = .13, b = .085, D = [], I = [], c = COTE - r, A = [];
  for (let k = 0; k < 4; k++) { const s = (k + 1) * PI / 2, nx = round(cos(s)), nz = round(sin(s)), x = [c, -c, -c, c], z = [c, c, -c, -c], j = (k + 1) % 4; for (let i = 0; i <= 5; i++) { const a = (k + i / 5) * PI / 2; A.push([x[k], z[k], cos(a), sin(a)]) } for (let i = 1; i < 14; i++) A.push([lerp(x[k], x[j], i / 14), lerp(z[k], z[j], i / 14), nx, nz]) } // centre du coin (ou point du côté) et direction sortante
  const n = A.length, anneau = (d, f) => { const o = D.length / 7; for (const [x, z, a, e] of A) D.push(...f(x + a * (r - d), z + e * (r - d), a, e)); return o }, bande = (a, c) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(a + i, a + j, c + i, a + j, c + j, c + i) } };
  let av = -1; for (let k = 0; k <= 15; k++) { const f = 1 - k / 15.001, o = anneau(b, (x, z) => [x * f, z * f, 1, 0, 0, 1, 0]); if (av >= 0) bande(av, o); av = o }
  const h = Math.SQRT1_2, o1 = anneau(b, (x, z, a, e) => [x, z, 1, 0, a * h, h, e * h]), o2 = anneau(0, (x, z, a, e) => [x, z, 1, -b, a * h, h, e * h]), o3 = anneau(0, (x, z, a, e) => [x, z, 1, -b, a, 0, e]), o4 = anneau(0, (x, z, a, e) => [x, z, 0, 0, a, 0, e]); bande(o1, o2); bande(o3, o4);
  const a = g.createVertexArray(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(D), g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 28, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 3, g.FLOAT, false, 28, 16); g.bindVertexArray(null); return { a, n: I.length }
}
const LETTRES = { '.': ['#131c33', 0], o: ['#4a5a80', 0], z: ['#59431c', 0], Z: ['#8a7446', 0], m: ['#ffb03b', 1], c: ['#5ad8f0', 1], x: ['#ff5e50', 1], p: ['#ffe9b0', 1] };
function tableau(g, l, h, D, f) { const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, f ? g.RGBA16F : g.RGBA8, l, h, 0, g.RGBA, f ? g.FLOAT : g.UNSIGNED_BYTE, D); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.NEAREST], [g.TEXTURE_MAG_FILTER, g.NEAREST], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); return t }

/** Le mode page : programmes propres à la scène, lancés au chargement et relevés seulement quand ils servent, pour ne rien ralentir. */
function rendu(s, m) {
  const g = m.g, n = s.j.notes, src = nom => { m.use(nom); const L = g.getAttachedShaders(m.progs[nom].p), v = L.find(o => g.getShaderParameter(o, g.SHADER_TYPE) === g.VERTEX_SHADER); return [g.getShaderSource(v), g.getShaderSource(L.find(o => o !== v))] };
  const [n0, f0] = src('cuit'), [n1] = src('inst'), sort = 'c=brume(c,vS)*uExpo;', uni = 'uniform vec4 uVoile;uniform float uEcI;';
  const lance = (k, a, b) => { const c = 'lucidor_' + k; if (!m.progs[c] && !m.avance[c]) m.avance[c] = m._lance(a, b); return [a, b] };
  const UN = { uTex: 0, uOD: 2, uOS: 3, uCh: 4, uLec: 5, uVit: 6 }, releve = k => { const o = m.prog('lucidor_' + k, ...PR[k]); if (!o.regle) { o.regle = true; g.useProgram(o.p); for (const c in UN) if (o.u[c]) g.uniform1i(o.u[c], UN[c]) } return o };
  const PR = {
    cuit: lance('cuit', relie(n0, [['out vec4 vX;', 'out vec4 vX;out float vR;'], ['vX.y*=q.k.z;', 'vX.y*=q.k.z;vR=q.k.z;']]), relie(f0, [[uni, uni + AMBIANCE], ['in vec4 vX;', 'in vec4 vX;in float vR;'], [sort, 'if(vX.z>.5&&vL.b<.02&&vL.r>.98)c=dore(N,W,vC,vL.g,vR)*uInv;else c=ambiance(c,N,vC);' + sort]])),
    inst: lance('inst', relie(n1, [['out vec4 vX;', 'out vec4 vX;out vec3 vM;flat out float vG,vP;'], ['vX.y+=iT.a;', 'vM=aP*uEch;vG=floor(iT.a*.01);vP=iT.a-100.*vG;if(vG<.5)vX.y+=iT.a;']]), relie(f0, [['in vec4 vX;', 'in vec4 vX;in vec3 vM;flat in float vG,vP;'], [uni, uni + AMBIANCE + CHIFFRES], [sort, 'if(vG>1.5)c=ardoise(N);else if(vG>.5)c=chiffre(N,W);else c=ambiance(c,N,vC);' + sort]])),
    verre: lance('verre', N_VERRE, F_VERRE), place: lance('place', N_PLACE, F_PLACE), vitre: lance('vitre', N_VITRE, F_VITRE), vitres: lance('vitres', N_VITRES, F_VITRES), trait: lance('trait', N_TRAIT, F_TRAIT)
  };
  const O = n.dalle, q = Q.yxz(O[4], O[3]), dx = tourne(q, [1, 0, 0]), dn = tourne(q, [0, 1, 0]), dz = tourne(q, [0, 0, 1]), geo = corps(g), ch = new Float32Array(9 * 18 * 4), tch = tableau(g, 9, 18, ch, true), le = new Uint8Array(279 * 9 * 4);
  n.lecons.forEach((L, k) => { for (let i = 0; i < 81; i++) { const [h, a] = LETTRES[L[i]], o = ((i / 9 | 0) * 279 + k * 9 + i % 9) * 4, c = lin(h); for (let j = 0; j < 3; j++) le[o + j] = sqrt(c[j]) * 255; le[o + 3] = a * 255 } });
  const tle = tableau(g, 279, 9, le, false), sol = s.sols[0], J = lin('#f6bb42'), Jo = lin('#d08a1c'), Ba = lin('#ffe9b8'), cs = cos(O[4] * PI / 180), sn = sin(O[4] * PI / 180), av = MUR * cos(O[3] * PI / 180) + .36;
  const R = { ch, mo: 0, pr: 0, h: HAUT, houle: 0, tt: 0, crep: 0, lant: 0, lanc: [1, .55, .2], jour: 1, clarte: 1, cad: new Float32Array(4), cadc: new Float32Array(4), ray: new Float32Array(24), rayc: new Float32Array(24), onde: new Float32Array(16), pu: new Float32Array(31), pk: new Float32Array(31), ecole: 0, iris: 0, lot: new Float32Array(49), vit: null, vz: new Float32Array(4), vd: [0, -1, 1.45], ev: new Float32Array(4), vitres: [], trait: null, dx, dn, dz, O, pret: false, triVerre: geo.n / 3 };
  // les verres du vitrail, et une petite image où ils se dessinent à plat pour être projetés sur la place
  const vs = [], vi = []; for (const [lot, h, P, T] of n.verres) { const o = vs.length / 6, c = lin(h); for (let i = 0; i < P.length; i += 2) vs.push((P[i] / 1000 - .5) * n.ve, P[i + 1] / 1000 * n.ve, lot, ...c); for (const i of T) vi.push(o + i) }
  R.triVit = vi.length / 3; const gv = g.createVertexArray(); g.bindVertexArray(gv); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(vs), g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(vi), g.STATIC_DRAW); for (const [i, o] of [[0, 0], [1, 12]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, 3, g.FLOAT, false, 24, o) } g.bindVertexArray(null);
  const VL = 128, VH = 192, tv = g.createTexture(), fv = g.createFramebuffer(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tv); g.texStorage2D(g.TEXTURE_2D, 6, g.RGBA8, VL, VH); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, fv); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tv, 0); g.bindFramebuffer(g.FRAMEBUFFER, null);
  const plat = M4.ortho(-n.ve * .52, n.ve * .52, -n.ve * .03, n.ve * 1.53, -1, 1), un = M4.un();
  const loc = v => [V.dot(v, dx), V.dot(v, dn), V.dot(v, dz)], D3 = new Float32Array([...dx, ...dn, ...dz]), arches = new Float32Array(n.arches.flat());
  const commun = u => { u.uO && g.uniform3f(u.uO, O[0], O[1], O[2]); u.uD && g.uniformMatrix3fv(u.uD, false, D3); u.uTt && g.uniform1f(u.uTt, R.tt); u.uCrep && g.uniform1f(u.uCrep, R.crep * R.pr); u.uLant && g.uniform1f(u.uLant, R.lant * R.pr); u.uLanC && g.uniform3fv(u.uLanC, R.lanc); u.uDx && (g.uniform3fv(u.uDx, dx), g.uniform3fv(u.uDn, dn), g.uniform3fv(u.uDz, dz)); u.uCS && g.uniform2f(u.uCS, cs, sn); u.uClarte && g.uniform1f(u.uClarte, R.clarte); u.uInv && g.uniform1f(u.uInv, 1 / s.j.expo) };
  const vues = (u, vp, mod_, expo) => { g.uniformMatrix4fv(u.uVP, false, vp); g.uniformMatrix4fv(u.uMod, false, mod_); u.uExpo && g.uniform1f(u.uExpo, expo) };
  R.releve = () => { if (R.pret || R.mort) return R.pret; try { for (const k in PR) PR[k] = releve(k); R.pret = true } catch (x) { R.mort = true; console.warn(x.message) } return R.pret };
  const D0 = s._dessine, L0 = s._lueurs, F0 = s.liberer, S0 = s._ombres, tex = () => { g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, tv); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, tle); g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, tch) };
  s._ombres = function (t) {
    if (R.mo >= 1) { const n = this.cuit.tri; this.cuit.tri = this.cuit.fixe; S0.call(this, t); this.cuit.tri = n } else S0.call(this, t); /* dans la page, aucune pièce mobile ne porte d'ombre sur la dalle */ if (R.mo <= 0 || !(R.vz[3] > 0) || !R.releve()) return; const u = PR.vitre.u; g.bindFramebuffer(g.FRAMEBUFFER, fv); g.viewport(0, 0, VL, VH); g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(PR.vitre.p); vues(u, plat, un, 1); g.uniformMatrix4fv(u.uM, false, un); g.uniform1fv(u.uLot, R.lot); g.uniform1f(u.uPlat, 1); g.bindVertexArray(gv); g.drawElements(g.TRIANGLES, vi.length, g.UNSIGNED_SHORT, 0); g.bindVertexArray(null); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tv); g.generateMipmap(g.TEXTURE_2D)
  };
  s._dessine = function (...a) {
    if (R.mo <= 0 || !R.releve()) return D0.apply(this, a); tex(); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 9, 18, g.RGBA, g.FLOAT, ch); g.activeTexture(g.TEXTURE0);
    const noms = ['cuit', 'inst'], anciens = noms.map(k => m.progs[k]); for (const k of noms) { g.useProgram(PR[k].p); commun(PR[k].u); m.progs[k] = PR[k] } try { D0.apply(this, a) } finally { noms.forEach((k, i) => m.progs[k] = anciens[i]) }
  };
  s.apres = function (vp, mod_, C, t, o) {
    if (R.mo <= 0 || !R.pret) return; R.cam = C; const p = PR.verre, u = p.u; g.useProgram(p.p); commun(u); vues(u, vp, mod_, o.expo ?? 1); g.uniform1f(u.uH, R.h); g.uniform1f(u.uHoule, R.houle); g.uniform3fv(u.uCl, loc(V.sub(C, O))); g.uniform3fv(u.uSoL, this.j.soleil.d); g.uniform1f(u.uJour, R.jour); g.uniform4fv(u.uVoile, o.voile || this.voile); g.uniform4fv(u.uCad, R.cad); g.uniform4fv(u.uCadC, R.cadc); g.uniform4fv(u.uRay, R.ray); g.uniform4fv(u.uRayC, R.rayc); g.uniform4fv(u.uOnde, R.onde);
    const P0 = V.add(O, V.add(V.mul(dx, -.9), V.mul(dz, -.7))), W = V.norm(V.sub(C, P0)), k = 2 * V.dot(W, dn), r = V.sub(V.mul(dn, k), W); R.fen = V.norm(V.lerp(r, [.45, .84, .30], .35)); g.uniform3fv(u.uFen, R.fen); g.bindVertexArray(geo.a); g.drawElements(g.TRIANGLES, geo.n, g.UNSIGNED_SHORT, 0);
    if (R.vit) { const p = PR.vitre, u = p.u; g.useProgram(p.p); vues(u, vp, mod_, o.expo ?? 1); g.uniformMatrix4fv(u.uM, false, R.vit); g.uniform1fv(u.uLot, R.lot); g.uniform1f(u.uPlat, 0); g.uniform1f(u.uTt, R.tt); g.uniform4fv(u.uVoile, o.voile || this.voile); g.disable(g.CULL_FACE); g.bindVertexArray(gv); g.drawElements(g.TRIANGLES, vi.length, g.UNSIGNED_SHORT, 0) }
  };
  s._lueurs = function (vp, mod_, vue, o) {
    if (R.mo > 0 && R.pret) {
      const k = (1 - (o.voile || this.voile)[3]) * lisse(0, .64, R.mo), p = PR.place, u = p.u; tex(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, sol.t); g.useProgram(p.p); commun(u); vues(u, vp, mod_, this.j.expo * (o.expo ?? 1)); g.uniform4f(u.uPl, O[0], O[2], 26, lerp(-.3, .0016, lisse(0, .8, R.mo))); g.uniform1f(u.uLmax, sol.j.lmax); g.uniform1f(u.uPart, k); g.uniform1f(u.uLoin, R.pr); g.uniform1f(u.uFront, av); g.uniform3fv(u.uSolL, n.sol); g.uniform3fv(u.uJ, J); g.uniform3fv(u.uJo, Jo); g.uniform3fv(u.uBa, Ba); g.uniform1fv(u.uArche, arches); g.uniform1f(u.uEcole, R.ecole); g.uniform1fv(u.uPu, R.pu); g.uniform1fv(u.uPk, R.pk); g.uniform1f(u.uIris, R.iris); g.uniform4fv(u.uVz, R.vz); g.uniform3fv(u.uVd, R.vd); g.uniform4fv(u.uEv, R.ev); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      if (R.vitres.length) { const p = PR.vitres, u = p.u; g.useProgram(p.p); vues(u, vp, mod_, o.expo ?? 1); g.uniform3fv(u.uCam, R.cam); g.uniform3fv(u.uFen, R.fen || [0, 1, 0]); g.uniform1f(u.uP, k); g.uniform1f(u.uJour, R.jour); for (const v of R.vitres) { g.uniform3fv(u.uA, v.c); g.uniform3fv(u.uE, v.x); g.uniform3fv(u.uB, v.z); g.uniform3fv(u.uN, v.n); g.uniform1f(u.uK, v.k); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) } }
      if (R.trait) { const p = PR.trait, u = p.u, T = R.trait; g.useProgram(p.p); vues(u, vp, mod_, 1); g.uniform3fv(u.uCam, R.cam); g.uniform3fv(u.uA, T.a); g.uniform3fv(u.uB, T.b); g.uniform1f(u.uL, T.l); g.uniform3fv(u.uC, T.c); g.uniform1f(u.uP, T.k * k); g.uniform1f(u.uTt, R.tt); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
    }
    L0.call(this, vp, mod_, vue, o)
  };
  s.liberer = function () { /* les effets restent au moteur, sous leur nom : on les retrouve au retour dans la scène */ for (const t of [tch, tle, tv]) g.deleteTexture(t); g.deleteFramebuffer(fv); g.deleteVertexArray(geo.a); g.deleteVertexArray(gv); F0.call(this) };
  return R
}

// ------------------------------------------------------------------ la page
const VIDES = [49, 49, 49, 48, 35, 24, 11, 0], GLACE = lin('#5ad8f0'), AMBRE = lin('#ffb03b'), OPALE = lin('#e9eef6'), CORAIL = lin('#ff5e50'), ROSE = lin('#ff9c90'), MIEL = lin('#ffba4c').map(v => v * 1.12), GRIS = [.16, .20, .30];
/** Âge exact où le compteur affiché passe de v à v-1 : c'est là que le chiffre touche le verre. */
function contact(v) { const w = v - .5; for (let i = 0; i < VIDES.length - 1; i++) if (w < VIDES[i] && w > VIDES[i + 1]) { const f = (VIDES[i] - w) / (VIDES[i] - VIDES[i + 1]); return i + .26 + .48 * (.5 - sin(asin(1 - 2 * f) / 3)) } return 99 }
// Où regarder : le bloc 1. Quelle technique : le 6 n'y a plus qu'une place. Pourquoi : le 6 de la colonne 1 (case 36) exclut 18, 9 et 0 ; celui de la colonne 2 (case 55)
// exclut 10 ; celui de la ligne 1 (case 6) exclut 2. Reste la case 11. (Indice donné par le moteur du jeu sur cette grille ; vérifié dans l'atelier.)
const BLOC = [0, 1, 2, 9, 10, 11, 18, 19, 20], LIBRES = [18, 9, 0, 10, 2, 11], SIX = 11;
const TIRS = [{ de: 36, a: 0, t0: 2.02, t1: 2.20, barre: [18, 9, 0] }, { de: 55, a: 10, t0: 2.10, t1: 2.27, barre: [10] }, { de: 6, a: 0, t0: 2.18, t1: 2.36, barre: [2] }];
// L'École : trois rangs de pupitres devant la dalle. Les variantes : douze vitres en éventail derrière elle, qui tombent à tour de rôle.
const RANGS = [[6, 3.1, 11.1], [7, 3.75, 9.2], [8, 4.4, 7.8], [10, 5.05, 6.8]], NP = 12, DUREE = 3.1, FOND_DALLE = -3.06, APPUI = 3.0;
// par étape, puis la sortie : crépuscule, lumière des arcades, ciel (haut, bas), ampleur de la lumière basse
const JOUR = [[.22, .7, 1, 1, 1], [.42, .7, .90, .94, .26], [.42, .7, .88, .93, .24], [.42, .7, .88, .93, .26], [.52, .9, .85, .91, .55], [.50, .8, .85, .91, .26], [.82, 1.1, .68, .78, .5], [.96, 1.3, .55, .66, .5], [.86, 1.2, .62, .72, .7]];
const SOIR = [.75, 1.12, 1, .5, 1.55, 4]; // en baissant, le ciel garde son rouge et perd son bleu : ambre, jamais beige
const reglage = (a, k) => { const i = min(JOUR.length - 2, floor(a)), f = lisse(.14, .86, a - i); return lerp(JOUR[i][k], JOUR[i + 1][k], f) };

const vif_ = c => { const m = max(...c), q = c.map(v => v / m), g = (q[0] + q[1] + q[2]) / 3; const r = q.map(v => max(.02, g + (v - g) * 2)), l = .84 / (.40 + .2126 * r[0] + .7152 * r[1] + .0722 * r[2]); return r.map(v => v * l) }; // la couleur d'un verre, avivée
function histoire(s, e) {
  const { n, C, O, dx, dy, dz } = e; e.pose = n.ordre.map((i, k) => ({ i, k, A: contact(49 - k), vol: k ? .17 : .15 })); e.pose.forEach(p => { const d = p.A - floor(p.A); p.dure = min(.42, max(.09, (d < .14 ? .14 : 1.14 - .28) - d)) }); /* l'onde s'éteint avant le repos de l'étape */ e.rang = new Int16Array(81).fill(-1); e.pose.forEach(p => e.rang[p.i] = p.k); e.L = new Float32Array(81 * 3); e.An = new Float32Array(81 * 4); e.vif = new Float32Array(81); e.nb = {}; e.a = 0; e.cp = 49; e.mm = undefined; e.tau = .90; e.fond0 = s.lucidorFond ||= s.j.fond.map(c => c.slice());
  e.fin = {}; for (const T of TIRS) for (const i of T.barre) { const f = hypot(C[i].u - C[T.de].u, C[i].v - C[T.de].v), l = hypot(C[T.a].u - C[T.de].u, C[T.a].v - C[T.de].v); e.fin[i] = lerp(T.t0, T.t1, f / l) } // instant où le rayon atteint la case
  e.ordre = C.map((c, i) => e.rang[i] < 0 ? (c.r + c.c) / 16 : e.rang[i] / 48); e.sol = (a, b) => [O[0] + e.cs * a + e.sn * b, O[2] - e.sn * a + e.cs * b];
  e.pup = []; for (const [k, r, p] of RANGS) for (let i = 0; i < k; i++) { const th = (i - (k - 1) / 2) * p, [x, z] = e.sol(r * sin(th * PI / 180), -.2 + r * cos(th * PI / 180)), q = Q.axe([0, 1, 0], O[4] + th); e.pup.push({ x, z, q, qi: Q.mul(q, Q.axe([1, 0, 0], n.pente)), r: hypot(i - (k - 1) / 2, 0) / k, j: RANGS.findIndex(R => R[1] === r) }) }
  e.cyp = ['cypres2', 'cypres3'].map(k => s.num(k)); e.regle = n.regles.map((_, k) => s.num('regle' + k)); e.idv = s.num('vitrail'); e.barre9 = new Set(n.croix.barre);
  const [bx, bz] = e.sol(0, FOND_DALLE), cq = Q.axe([0, 1, 0], O[4]); e.vit = { x: bx, z: bz, q: cq }; const S = Array.from({ length: 49 }, () => [0, 0, 0, 0, 0, 0]); for (const [l, h, P, T] of n.verres) { const c = lin(h); for (let i = 0; i < T.length; i += 3) { const [a, b, d] = [T[i], T[i + 1], T[i + 2]].map(j => [P[j * 2] / 1000 - .5, P[j * 2 + 1] / 1000]), A = abs((b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1])) / 2, s_ = S[l]; s_[0] += A; s_[1] += A * (a[0] + b[0] + d[0]) / 3; s_[2] += A * (a[1] + b[1] + d[1]) / 3; for (let j = 0; j < 3; j++) s_[3 + j] += A * c[j] } }
  e.verre = S.map((v, j) => ({ x: v[1] / v[0] * n.ve, y: v[2] / v[0] * n.ve, c: vif_([v[3] / v[0], v[4] / v[0], v[5] / v[0]]), t: max(5.62 + .0095 * j, e.pose[j].A > 5.26 ? e.pose[j].A + .085 : 0) })); // centre et couleur de chaque lot de verres, et l'instant où il s'allume
  if (e.G) for (let i = 0; i < 31; i++) e.G.pu[i] = e.G.pk[i] = 0
}
/** Place un chiffre sur la dalle, dans son repère. em : éclat, 1 = normal. */
function chiffre(s, e, nom, u, w, v, ech, c, em, rx) {
  const { O, dx, dy, dz } = e, k = e.nb[nom] = (e.nb[nom] ?? -1) + 1, q = rx ? Q.mul(e.q, Q.axe([1, 0, 0], rx)) : e.q; s.copie(nom, k, O[0] + dx[0] * u + dy[0] * w + dz[0] * v, O[1] + dx[1] * u + dy[1] * w + dz[1] * v, O[2] + dx[2] * u + dy[2] * w + dz[2] * v, ech, q, c, 100 + em)
}
const TE = [0, 0, 0], teint = (a, b, t) => { TE[0] = lerp(a[0], b[0], t); TE[1] = lerp(a[1], b[1], t); TE[2] = lerp(a[2], b[2], t); return TE };
function page(s, e, t, dt, mo) {
  const { G: R, C, L, An, vif, n } = e, a = e.a; for (const k in e.nb) e.nb[k] = -1; for (const k in s.inst) if (/^[dj]\d$/.test(k)) s.inst[k].n = 0; s.nl = 0;
  R.tt = t; R.h = HAUT * lisse(.05, .85, e.mm); R.houle = .05 * bosse(e.mm * 1.05); const H = R.h, met = (i, c, k, w = 0) => { i *= 3; w = 1 - w; L[i] = L[i] * w + c[0] * k; L[i + 1] = L[i + 1] * w + c[1] * k; L[i + 2] = L[i + 2] * w + c[2] * k }, anneau = (i, c, k, f) => { if (k <= 0) return; const o = i * 4; An[o] = c[0] * k; An[o + 1] = c[1] * k; An[o + 2] = c[2] * k; An[o + 3] = f };
  const pr = R.pr = e.pr; // pr : ce qui n'existe que dans la page (décors, soir, lointain) rentre d'abord ; la place, opaque jusque-là, ne s'efface qu'ensuite
  R.crep = reglage(a, 0); R.lant = reglage(a, 1); const fh = lerp(1, reglage(a, 2), pr), fb = lerp(1, reglage(a, 3), pr), bas = reglage(a, 4); for (let k = 0; k < 3; k++) { s.j.fond[0][k] = e.fond0[0][k] * fh ** SOIR[k]; s.j.fond[1][k] = e.fond0[1][k] * fb ** SOIR[3 + k] }
  const z1 = pr * entre(.42, .88, 3.32, 3.72, a), z2 = entre(1.42, 1.80, 3.30, 3.62, a), expl = pr * entre(2.0, 2.05, 3.28, 3.5, a), cx = pr * entre(3.74, 3.95, 4.09, 4.24, a), irise = pr * lisse(6.70, 7.0, a), calme = lisse(7.15, 7.8, a);
  An.fill(0); R.rayc.fill(0); R.onde.fill(0); R.iris = irise; R.lanc[0] = 1.25; R.lanc[1] = .62; R.lanc[2] = .16;
  for (let i = 0; i < 81; i++) { const c = C[i], w = .5 + .5 * sin(t * .55 + c.u * 1.15 + c.v * .8 + 1.2 * sin(t * .23 + c.v)), zone = z1 > 0 && c.r < 3 && c.c < 3 ? 1 - lisse(.42, .70, a) * z1 : 1, b = (.075 + .50 * w * w * w) * bas * zone; L[i * 3] = GLACE[0] * b * .7; L[i * 3 + 1] = GLACE[1] * b * lerp(.48, .86, w * w); L[i * 3 + 2] = GLACE[2] * b; vif[i] = lerp(1, .48, z1) } // la lumière basse qui respire
  if (z1 > 0) { // le bloc 1 s'éclaire, le reste baisse
    const r = .5 + .5 * sin(t * 1.5); for (let k = 0; k < 9; k++) { const i = BLOC[k], libre = LIBRES.includes(i), on = lisse(.42 + .035 * k, .70 + .035 * k, a) * (1 - lisse(3.32, 3.72, a)) * pr; let f = lerp(.52 + .08 * r, libre ? .44 + .08 * r : .04, z2); if (e.fin[i]) f *= 1 - .88 * lisse(e.fin[i], e.fin[i] + .05, a) * expl; if (i === SIX) f *= 1 + .7 * lisse(2.34, 2.42, a); met(i, AMBRE, f * on); vif[i] = lerp(1, .42, z2 * (libre ? 0 : 1)) }
    const m = .5 * .444 + .030; R.cad[0] = C[0].u - m; R.cad[1] = C[0].v - m; R.cad[2] = C[20].u + m; R.cad[3] = C[20].v + m; R.cadc[0] = AMBRE[0]; R.cadc[1] = AMBRE[1]; R.cadc[2] = AMBRE[2]; R.cadc[3] = z1 * (1 - .45 * z2) * (.85 + .15 * r)
  } else R.cadc[3] = 0;
  const rayon = (q, d, f, p, c, k) => { q *= 4; R.ray[q] = d.u; R.ray[q + 1] = d.v; R.ray[q + 2] = lerp(d.u, f.u, p); R.ray[q + 3] = lerp(d.v, f.v, p); R.rayc[q] = c[0] * 1.25; R.rayc[q + 1] = c[1] * 1.12; R.rayc[q + 2] = c[2] * 1.1; R.rayc[q + 3] = k };
  if (expl > 0) for (let k = 0; k < 3; k++) { // les trois 6 déjà posés, et leur rayon
    const T = TIRS[k], p = lisse(T.t0, T.t1, a); vif[T.de] = lerp(vif[T.de], 1.25, expl); anneau(T.de, GLACE, 1.1 * expl * lisse(T.t0 - .04, T.t0 + .02, a), 0); met(T.de, GLACE, .42 * expl); if (p > 0) rayon(k, C[T.de], C[T.a], p, GLACE, expl * (1 - .35 * lisse(2.6, 2.9, a)))
  }
  for (let k = 0; k < 6; k++) { // les petits candidats : six cases, un seul chiffre, le 6
    const i = LIBRES[k], c = C[i], ap = lisse(1.30 + .055 * k, 1.52 + .055 * k, a), x = e.fin[i] ? (a - e.fin[i]) / .16 : a >= e.pose[0].A - e.pose[0].vol ? 1 : 0; if (ap <= 0 || x >= 1) continue; const mort = e.fin[i] ? lisse(.35, 1, x) : 0, rou = e.fin[i] ? lisse(0, .22, x) : 0;
    chiffre(s, e, 'j6', c.u, H - .05 * (1 - ap) + .20 * bosse(ap) - .06 * mort, c.v, .62, teint(GLACE, CORAIL, rou), 1.15 + .5 * bosse(x), 0); if (rou > 0) met(i, CORAIL, .85 * rou * (1 - lisse(.5, 1, x)));
    if (i === SIX) anneau(i, AMBRE, 1.0 * lisse(1.72, 1.86, a) * (.8 + .2 * sin(t * 2.6)), 1)
  }
  if (a > 2.35 && a < 2.9) anneau(SIX, AMBRE, 1 - lisse(2.52, 2.9, a), 1);
  if (cx > 0) { // la croix en X : le 9, colonnes 3 et 7, lignes 5 et 8 ; il ne peut être que sur une diagonale ou sur l'autre, donc nulle part ailleurs dans ces lignes
    const [p, q, r, u] = n.croix.coins, d1 = lisse(-.35, .35, sin(t * 1.05)), k = cx * lisse(3.80, 3.98, a); rayon(3, C[p], C[u], lisse(3.80, 4.0, a), AMBRE, k * lerp(.16, 1, d1)); rayon(4, C[q], C[r], lisse(3.80, 4.0, a), AMBRE, k * lerp(1, .16, d1));
    for (const [j, i] of n.croix.coins.entries()) { const f = j === 0 || j === 3 ? d1 : 1 - d1, w = H - .06 * (1 - cx) + .14 * bosse(cx); chiffre(s, e, 'j9', C[i].u, w, C[i].v, .62, teint(GLACE, MIEL, f), lerp(.8, 1.15, f), 0); met(i, AMBRE, cx * lerp(.16, .55, f)); anneau(i, AMBRE, cx * lerp(.45, 1.1, f), 1) }
    for (const i of n.croix.barre) { const g = .5 + .5 * sin(t * 2.1 + i); chiffre(s, e, 'j9', C[i].u, H - .06 * (1 - cx) + .10 * bosse(cx), C[i].v, .54, ROSE, .85 + .20 * g, 0); met(i, CORAIL, cx * (.10 + .08 * g)) }
  }
  marque(s, e, a, t, dt, met);
  let no = 0;
  for (let i = 0; i < 81; i++) { // les chiffres posés
    const c = C[i], k = e.rang[i]; let w = H, len = 1;
    if (k < 0) chiffre(s, e, 'd' + c.ch, c.u, w - (1 - mo) * .12, c.v, 1, OPALE, vif[i], 0);
    else {
      const p = e.pose[k], x = a - p.A, u = 1 + x / p.vol; let ech = 1, cl = MIEL, rx = 0, em = 1; const lu = lisse(-p.vol - .09, -p.vol * .45, x) * (1 - lisse(.03, .34, x)); if (lu > 0) met(i, AMBRE, .62 * lu);
      if (x < -p.vol) { const l = LIBRES.indexOf(i); len = l < 0 ? 0 : .70 * pr * lisse(1.30 + .055 * l, 1.52 + .055 * l, a) * (e.fin[i] ? 1 - lisse(.35, 1, (a - e.fin[i]) / .16) : 1) } // un creux sombre sous chaque candidat : il se lit sur la case allumée
      else {
        if (x < 0) { if (k) { const z = (u - .16) / .84; len = lisse(.5, 1, u); w = u < .16 ? H - .08 * (1 - u / .16) : H + 1.25 * z * (1 - z); if (z > 0) rx = -34 * z * (1 - z) * 4 * (1 - z) } else { len = lerp(.7, 1, u); w = H + 1.9 * u * (1 - u); ech = lerp(.62, 1, lisse(0, .7, u)); cl = teint(GLACE, MIEL, lisse(0, .4, u)); rx = -30 * bosse(u) } em = 1.12 }
        else { w = H + .055 * abs(sin(x * 40)) * exp(-x * 24); em = 1 + .35 * exp(-x * 9); const y = x / p.dure; if (y < 1 && no < 4) { const o = no++ * 4; R.onde[o] = c.u; R.onde[o + 1] = c.v; R.onde[o + 2] = y * 3.1; R.onde[o + 3] = .11 * (1 - y) ** 2 } em *= lerp(1, vif[i], lisse(.1, .4, x)) }
        chiffre(s, e, 'j' + c.ch, c.u, w - (1 - mo) * .12, c.v, ech, cl, em, rx)
      }
      const vi = pr * lisse(5.5, 5.9, a) * (1 - irise); if (vi > 0 && x > 0) { const v = e.verre[k].c, f = vi * lisse(0, .2, x) * .34; met(i, v, f * 1.35, .7 * vi * lisse(0, .2, x)) } // la case prend la couleur du verre qu'elle allume
    }
    if (cx > 0 && n.croix.coins.includes(i)) len = .72 * cx; R.ch[i * 4 + 3] = len * mo
  }
  if (irise > 0) for (let i = 0; i < 81; i++) { // toute la grille se colore, dans l'ordre où les cases ont été résolues
    const c = C[i], h = e.ordre[i], k = lisse(h, h + .10, irise * 1.12) * lerp(.62, .40, calme) * (.86 + .14 * sin(t * .8 + i)), f = h * .6 + (c.u + c.v) * .082 - t * .03, m = lisse(h, h + .10, irise * 1.12), g = bosse((irise * 1.12 - h) / .16) * (irise < 1 ? .5 : 0);
    for (let j = 0; j < 3; j++) L[i * 3 + j] = lerp(L[i * 3 + j], lerp(.42, .5 + .5 * cos(2 * PI * (f + j / 3)), .92) * (k + g), m)
  }
  for (let i = 0; i < 81; i++) { const o = i * 4, q = (81 + i) * 4; R.ch[o] = L[i * 3]; R.ch[o + 1] = L[i * 3 + 1]; R.ch[o + 2] = L[i * 3 + 2]; for (let j = 0; j < 4; j++) R.ch[q + j] = An[o + j] }
  for (const [k, c] of e.cyp.entries()) s.poser(c, 0, R.mort ? 0 : -1.1 * lisse(.15 + .2 * k, .75 + .2 * k, mo), 0);
  ecole(s, e, a, t); variantes(s, e, a, t, dt, H); vitrail(s, e, a, t); eventail(s, e, a, t, irise, calme)
}
/** Téléphone couché : le texte va jusqu'au milieu de l'écran et son voile plus loin encore. Les vues glissent alors vers la droite, pour que la dalle reste dans la partie claire. */
function cadrage(s, n) {
  const { clientWidth: l, clientHeight: h } = s.m.cadre || s.m.toile, k = h < 520 && l > h * 1.6 ? .40 : 0, L = s.lucidorVues ||= { k: 0, v: [...n.ages, n.fin].map(v => ({ v, o: v.oeil, c: v.cible })) }; if (k === L.k) return; L.k = k;
  for (const { v, o, c } of L.v) { const f = V.sub(c, o), r = V.mul(V.norm(V.cross(f, [0, 1, 0])), k * Math.tan(v.fov * PI / 360) * V.long(f)); v.oeil = V.sub(o, r); v.cible = V.sub(c, r) }
}
/** Les sons du jeu, si la page les a allumés : la note du chiffre quand il touche le verre, le clic du candidat que le rayon éteint, l'accord d'une unité finie, la cascade à la dernière case. */
function bruits(s, e, dt) {
  const a = e.a, p = e.av; e.av = a; e.jet = min(2, (e.jet ?? 2) + dt * 6); if (a < 6) e.fini = false; if (!e.bruit || p === undefined || a === p || abs(a - p) > .25) return; // au plus huit bruits par seconde, et silence pendant un saut
  const va = a > p, passe = x => p < x === a >= x, dit = (nom, f, sur) => { if (sur || e.jet >= 1) { e.jet--; e.bruit(nom, f, 1) } };
  for (const i in e.fin) if (passe(e.fin[i])) dit('candidat', va ? .6 : .25);
  for (const q of e.pose) if (passe(q.A)) { if (va && q.k === 48 && !e.fini) { e.fini = true; dit('cascade', .85, true) } else if (va && e.n.accord[q.k] > 0) dit('accord', .6); dit('note' + e.C[q.i].ch, va ? .8 : .32) }
}
/** Trente et une leçons : des pupitres sortent du pavage par vagues, et chacune s'éclaire à son tour. */
function ecole(s, e, a, t) {
  const { G: R, n } = e, on = e.pr * entre(3.28, 3.40, 4.62, 4.72, a); R.ecole = on > 0 ? 1 : 0; if (!on) { s.nombre('pupitre', 0); s.nombre('ardoise', 0); return }
  const T = mod(t * 1.9, 31 + 5);
  for (let i = 0; i < 31; i++) {
    const p = e.pup[i], d = .05 * p.j + .30 * p.r, m = borne((a - 3.34 - d) / .34), v = borne((4.60 - .05 * (2 - p.j) - .22 * p.r - a) / .22), y = min(m < 1 ? 1 - (1 - m) ** 3 * cos(m * 5) : 1, v * v * (3 - 2 * v), e.pr), x = T - i, k = x > 0 && x < 3.2 ? lisse(0, .35, x) * (1 - lisse(1.2, 3.2, x)) : 0, g = lisse(.7, 1, y) * (.26 + .74 * k), h = (y - 1) * .72;
    s.copie('pupitre', i, p.x, h, p.z, y > .01 ? 1 : 0, p.q); const l = .075 + .352 * n.pu, up = .10 * k * y, nx = tourne(p.qi, [0, 1, 0]); s.copie('ardoise', i, p.x + nx[0] * up, h + l + nx[1] * up, p.z + nx[2] * up, y > .01 ? 1 : 0, p.qi, R.mort ? [.05 + .5 * g, .08 + .6 * g, .20 + .8 * g] : [g, g, g], R.mort ? .01 : 200 + i); R.pu[i] = borne(y); R.pk[i] = g * lisse(.8, 1, y)
  }
}
/** Douze variantes. Onze vitres nues attendent, rangées debout derrière la dalle ; l'une se lève, bascule sur la grille, et la lumière y grave sa règle ; puis elle file à droite et revient se ranger au fond. */
const presence = a => entre(4.76, 4.97, 5.03, 5.20, a), course = p => p < .26 ? -.5 : p < 1.36 ? min(1.2, (p - .26) / .27 * 1.15) : -.5;
function marque(s, e, a, t, dt, met) { // la règle éclaire ses cases par en dessous, dans l'ordre où elle se dessine
  const { n, L, C } = e, vb = presence(a) * e.pr; if (vb >= 1) e.tau += dt / DUREE; if (vb <= 0) return;
  for (let j = 0; j < NP; j++) { const p = mod(e.tau - j, NP), M = n.marques[j]; if (p > 1.2 || !M.length) continue; const run = course(p), k = vb * (1 - lisse(1, 1.18, p)); if (run <= 0) continue;
    for (let q = 0; q < M.length; q += 4) { const x = run - M[q + 1], h = M[q + 3]; if (x <= 0) continue; const c = h === 0 ? AMBRE : h === 1 ? GLACE : h === 2 ? OPALE : spectre((h - 3) / 9); const l = k * lisse(0, .08, x); met(M[q], c, k * M[q + 2] * (1.05 * lisse(0, .08, x) + 1.2 * exp(-x * x * 90)), .92 * l) } }
}
const SP = [0, 0, 0], spectre = h => { for (let j = 0; j < 3; j++) SP[j] = .08 + .46 * (1 + cos(2 * PI * (h + j / 3))); return SP };
function variantes(s, e, a, t, dt, H) {
  const { G: R, O, dx, dy, dz, n } = e; R.vitres.length = 0; if (a <= 4.5 || a >= 5.6 || !e.pr) { if (e.vit5 !== false) { for (const i of e.regle) s.poser(i, 0, -9, 0); e.vit5 = false } return } e.vit5 = true;
  const vb = presence(a) * e.pr, f = mod(e.tau, 1), w0 = H + .014, h = [0, 1, 2].map(k => O[k] - dz[k] * n.gp + dy[k] * w0), F = [e.sn, 0, e.cs];
  const range = K => { const v = lisse(4.50 + .017 * K, 4.80 + .017 * K, a) * (1 - lisse(5.14 + .014 * (NP - K), 5.38 + .014 * (NP - K), a)) * e.pr, b = -.40 - .115 * (K - 1), y = -3.15 - 2.8 * (1 - v); return [h[0] + F[0] * b, h[1] + y, h[2] + F[2] * b] };
  for (let j = 0; j < NP; j++) {
    const p = mod(e.tau - j, NP), air = j === NP - 1 ? 24 : 0, run = course(p); let P, phi, off = 0, k = 1, z; // la règle Diagonale ne vaut pas pour cette grille : sa vitre reste en l'air au-dessus d'elle
    if (p < 1) { const u = p / .24, m = lisse(0, .5, u); P = V.lerp(range(1), h, m); P[1] += .12 * bosse(m); phi = lerp(131, air, borne((u - .20) / .80) ** 2.4) + (u > 1 ? (air ? 2.5 * sin((p - .24) * 27) : 3.5 * abs(sin((p - .24) * 32))) * exp(-(p - .24) * 16) : 0) + (air ? .8 * sin(t * 1.3) * lisse(1, 2, u) : 0); off = 12 * (1 - vb) ** 1.5; z = 1; k = lerp(.35, 1, lisse(.1, .8, u)) }
    else if (p < 1.36) { const u = (p - 1) / .36; P = h.slice(); phi = air; off = 12 * max(u ** 2, (1 - vb) ** 1.5); z = 5 }
    else if (p < 2) { const u = borne((p - 1.42) / .5); P = range(NP - 1); P[1] -= 3.4 * (1 - u) ** 2; phi = 131; k = .35; z = 10 + NP }
    else { const K = NP + 1 - floor(p) - lisse(.02, .24, f); P = range(K); phi = 131; k = .35; z = 10 + K }
    const c = cos(phi * PI / 180), q = sin(phi * PI / 180), ax = [0, 1, 2].map(i => c * dz[i] + q * dy[i]), no = [0, 1, 2].map(i => c * dy[i] - q * dz[i]), o = [0, 1, 2].map(i => P[i] + ax[i] * n.gp + dx[i] * off + no[i] * .10 * bosse(off / 12)); s.eclat(e.regle[j], run); s.matrice(e.regle[j], [...dx, 0, ...no, 0, ...ax, 0, ...o, 1]);
    R.vitres.push({ c: o, x: V.mul(dx, n.gp), z: V.mul(ax, n.gp), n: no, k, phi: z })
  }
  R.vitres.sort((a, b) => b.phi - a.phi)
}
/** L'Atlas : un vitrail en ogive monte derrière la dalle ; chaque case remplie allume un de ses quarante-neuf morceaux. */
function vitrail(s, e, a, t) {
  const { G: R, C, O } = e, m = lisse(5.36, 5.90, a) * e.pr; if (m <= 0) { if (R.vit) { s.poser(e.idv, 0, -9, 0); R.vit = null } R.vz[3] = 0; return }
  const { x, z, q } = e.vit, bas = entre(6.20, 6.66, 7.36, 7.90, a), y = lerp(-4.4, APPUI, 1 - (1 - m) ** 2.2) - 2.75 * bas; // il descend derrière la dalle pendant qu'elle s'illumine, et sa lumière sur la place avec lui
  const c = e.cs, d = e.sn; if (y < -1.4) { s.poser(e.idv, 0, -9, 0); R.vit = null } /* sa pointe est passée sous l'arête du monument : plus rien ne s'en voit */ else { s.poserQ(e.idv, x, y, z, q); R.vit = new Float32Array([c, 0, -d, 0, 0, 1, 0, 0, d, 0, c, 0, x, y, z, 1]) } let som = 0, nl = 0;
  for (let j = 0; j < 49; j++) {
    const v = e.verre[j], k = lisse(v.t, v.t + .055, a); R.lot[j] = k * (.96 + .05 * sin(t * .9 + j * 1.7)) + .55 * bosse((a - v.t) / .16); som += k; const p = e.pose[j], u = (a - p.A - .012) / (v.t - p.A - .012);
    if (p.A > 5.26 && u > 0 && u < 1 && nl < 40) { const g = C[p.i], b = [x + c * v.x, y + v.y, z - d * v.x]; for (let r = 0; r < 4; r++) { const w = u - r * .055; if (w <= 0) continue; const f = w * w * (3 - 2 * w), l = 4 * f * (1 - f); s.lueur(nl++, lerp(g.x, b[0], f), lerp(g.y + .3, b[1], f) + l * .9, lerp(g.z, b[2], f) + l * .5, .17 - .03 * r, teint(MIEL, v.c, f * .8), (1.7 - .4 * r) * bosse(.08 + .84 * u)) } } // la perle de lumière va de la case au verre
  }
  R.vz[0] = 0; R.vz[1] = FOND_DALLE; R.vz[2] = y; R.vz[3] = e.pr * lisse(5.7, 6.0, a) * lerp(1, .64, lisse(6.3, 6.95, a)) * (1 - bas) ** 1.5 * som / 49
}
/** La lumière : le rayon entre par le coin, et sort de l'autre côté en arc-en-ciel sur la place. */
function eventail(s, e, a, t, irise, calme) {
  const { G: R, O, dx, dy, dz } = e, m = lisse(6.74, 7.0, a) * e.pr; if (m <= 0) { R.trait = null; R.ev[2] = 0; return }
  const k = lerp(1, .7, calme), p = (u, w, v) => [0, 1, 2].map(i => O[i] + dx[i] * u + dy[i] * w + dz[i] * v), b = p(-2.12, .34, -2.12), d = V.norm(V.add(V.add(V.mul(dx, -.80), V.mul(dy, .42)), V.mul(dz, -.52))), l = 7; R.trait = { a: V.add(b, V.mul(d, l)), b: V.add(b, V.mul(d, l * (1 - lisse(0, .35, m)))), l: .16, c: [1, .56, .13], k: 1.25 * k * lisse(0, .2, m) * (.94 + .06 * sin(t * 1.7)) };
  R.ray[20] = -2.1; R.ray[21] = -2.1; const f = lisse(.30, .62, m); R.ray[22] = lerp(-2.1, 2.1, f); R.ray[23] = lerp(-2.1, 2.1, f); R.rayc[20] = 1.2; R.rayc[21] = .82; R.rayc[22] = .42; R.rayc[23] = .62 * k * (f > 0 ? 1 : 0);
  R.ev[0] = 2.0; R.ev[1] = 1.95; R.ev[2] = k * lisse(.55, .75, m); R.ev[3] = lerp(.2, 9.5, lisse(.55, 1, m))
}

export function debut(s, m) {
  const n = s.j.notes, O = n.dalle, q = Q.yxz(O[4], O[3]), C = [], expo = s.j.expo, coul = h => lin(h).map(v => v / expo), tous = f => { const L = []; C.forEach((c, i) => f(c) && L.push(i)); return L };
  for (let i = 0; i < 81; i++) { const r = i / 9 | 0, c = i % 9, b = tourne(q, [n.cx[c], 0, n.cx[r]]); C.push({ r, c, x: O[0] + b[0], y: O[1] + b[1], z: O[2] + b[2], h: n.haut[i], donne: n.grille[i] !== '.', monte: 0, diag: (r + 8 - c) / 16, nom: 'c' + i, ch: n.solution[i], u: n.cx[c], v: n.cx[r] }) }
  const dist = (a, b) => hypot(C[a].r - C[b].r, C[a].c - C[b].c); let t = 2.3; const P = n.pas.map(([u, d, cible, vides, bl], k) => {
    const D = lerp(2.55, 1.25, min(1, k / 11)), U = tous(c => u < 9 ? c.r === u : u < 18 ? c.c === u - 9 : (c.r / 3 | 0) * 3 + (c.c / 3 | 0) === u - 18);
    const rayons = bl.map(([j, I]) => { const f = I.reduce((a, b) => dist(j, b) > dist(j, a) ? b : a), L = [], pas = C[I[0]].r === C[j].r ? sign(C[f].c - C[j].c) : 9 * sign(C[f].r - C[j].r); for (let i = j + pas; ; i += pas) { L.push(i); if (i === f) break } return { j, I, L } });
    const o = { t, D, U: U.map(i => [i, dist(i, U[0]) / 8]), cible, rayons, top: t + D * .70, barre: {} }; for (const r of rayons) r.L.forEach((i, m) => { if (r.I.includes(i)) o.barre[i] = t + D * (.36 + .22 * (m + 1) / r.L.length) }); C[cible].monte = o.top; t += D; return o
  });
  let tc = t + .15; n.suite.forEach((i, k) => { C[i].monte = tc; C[i].vite = 1; tc += lerp(.17, .062, min(1, k / 16)) }); const vague = tc + .6, T = vague + 3.9;
  for (const c of C) { c.pic = vague + c.diag * 1.75; c.bas = .2 + 1.35 * (((c.r * 7 + c.c * 3) % 9) / 9 * .35 + (c.r + c.c) / 16 * .65) }
  const cs = cos(O[4] * PI / 180), sn = sin(O[4] * PI / 180), R = n.arches.map(([z, l], k) => { const x = -n.cote + .12, r = (z / cos(O[3] * PI / 180) - n.cx[0]) / (n.cx[8] - n.cx[0]) * 8; return { nom: 'rai' + k, x: O[0] + cs * x + sn * z, z: O[2] - sn * x + cs * z, l: l * .92, L: 1.76 + .03 * k, t: vague + .15 + 1.75 * (r + 8) / 16 } });
  // les cases allumées sont des pièces : quand la page écarte ou rassemble les morceaux, chacune prend l'écart de son prisme ou de la dalle, et ne masque jamais un chiffre
  const bleu = coul('#86e2f5').map(v => v * 1.1), franc = coul('#12a9d0').map(v => v * 1.1), lot = (nom, n, c) => Array.from({ length: n }, (_, k) => { const i = s.num(nom + k); s.clarte(i, max(...c) * .981); return i }), porte = new Int16Array(s.j.pieces.length).fill(-1), ecarte = s.ecarteur || (s.ecarteur = s.ecart), chape = s.num('chape'), cases = s.num('cases'), lots = [lot('bleu', 17, bleu), lot('franc', 10, franc)], tuiles = lot('case', 10, [1 / .981]), lies = [cases, ...tuiles, ...lots.flat()]; porte[cases] = chape; C.forEach(c => c.n = s.num(c.nom));
  s.ecart = function (p, k) { const i = this.num(p), j = porte[i]; if (j === chape) return; ecarte.call(this, i, j >= 0 ? this.P[j * 16 + 12] : k); if (i === chape) for (const l of lies) if (porte[l] === chape) ecarte.call(this, l, k) };
  for (const k in s.inst) if (/^[dj]\d$|^ardoise$/.test(k)) s.inst[k].sansOmbre = true;
  let G = s.lucidor || null; if (!G) try { G = s.lucidor = rendu(s, m || s.m) } catch (x) { console.warn('lucidor, rendu simple : ' + x.message) }
  const e = { n, G, porte, lots, tuiles, chape, cases, O, m2: new Float32Array(16), q, C, P, R, T, cs, sn, vague, marge: n.marge, dx: tourne(q, [1, 0, 0]), dy: tourne(q, [0, 1, 0]), dz: tourne(q, [0, 0, 1]), bleu, franc, spectre: ['#FF5E5E', '#FFB03B', '#5AD88A', '#5AD8F0', '#C46BFF'].map(coul), te: [0, 0, 0], u: new Float32Array(81), b: new Float32Array(81), z: new Float32Array(81), m: new Float32Array(16) }; histoire(s, e); return e
}
// pose une pièce sur la dalle, avec la rotation que la page donne à celle-ci pendant l'éclatement
function lie(s, e, i, x, y, z, k) { const { P } = s, o = e.chape * 16, { dx, dy, dz, m2: m } = e; for (let r = 0; r < 3; r++) { const a = P[o + r * 4], b = P[o + r * 4 + 1], c = P[o + r * 4 + 2]; m[r] = (a * dx[0] + b * dx[1] + c * dx[2]) * k; m[4 + r] = (a * dy[0] + b * dy[1] + c * dy[2]) * k; m[8 + r] = (a * dz[0] + b * dz[1] + c * dz[2]) * k; m[12 + r] = a * x + b * y + c * z + P[o + r * 4 + 3] } m[15] = 1; s.matrice(i, m) }
export function anime(s, t0, dt, e) {
  const lue = e.age !== undefined, dans = document.body.classList.contains('page'); e.dans = lue && (dans || e.dans); const ouvrir = lue && (dans || !e.dans), R = e.G; // en sortant, la page garde l'âge jusqu'à la fin du voyage : on se referme dès qu'elle n'est plus ouverte, pour arriver en même temps que la caméra
  if (ouvrir) { e.a = e.age; e.cp = e.compte ?? 49 } if (e.mm === undefined) e.mm = ouvrir ? 1 : 0; e.mm = borne(e.mm + (ouvrir ? 1 : -1) * dt / 1.15); const mo = lisse(0, 1, e.mm);
  const vise = lisse(.62, 1, mo); e.pr = ouvrir ? min(vise, (e.pr ?? vise) + dt * 5) : max(0, (e.pr ?? 0) ** .5 - dt / .46) ** 2; // en entrant, tout s'installe en douceur ; en sortant, tout se range d'abord, avant que les scènes voisines ne reparaissent
  cadrage(s, e.n); if (ouvrir) bruits(s, e, dt); else e.av = undefined;
  if (R) { R.mo = R.mort ? 0 : mo; if (mo > 0 || e.vif_) page(s, e, t0, dt, mo); e.vif_ = mo > 0 }
  const pl = R && !R.mort ? mo : 0; if (pl >= 1) { if (!e.range) ranger(s, e); return } if (e.range) { s.cuit.tri = e.tri; e.range = false } if (!pl && R) for (const k in s.inst) if (/^[dj]\d$/.test(k)) s.inst[k].n = 0;
  galerie(s, e, pl, ouvrir && !pl ? mo : 0)
}
/** Tout ce qui n'appartient qu'à la galerie quitte la scène. */
function ranger(s, e) { for (const c of e.C) s.poser(c.n, 0, -9, 0); for (const L of [...e.lots, e.tuiles]) for (const i of L) { e.porte[i] = -1; s.poser(i, 0, -9, 0) } for (const r of e.R) s.poser(r.nom, 0, -9, 0); s.poser(e.cases, 0, -9, 0); s.nombre('vide', 0); s.nombre('teinte', 0); e.tri ??= s.cuit.tri; s.cuit.tri = e.n.page; e.range = true }
function galerie(s, e, pl, rp) { // rp : le verre n'a pas pu être dessiné ; les prismes eux-mêmes montrent alors les cases remplies
  const t = mod(e.vu, e.T), { C, P, q, dx, dy, dz, u, b, z, m } = e; u.fill(0); b.fill(0); z.fill(0); const pris = [0, 0]; let nt = 0, ouvert = abs(s.P[e.chape * 16 + 12] - 1); for (let i = 0; i < 8; i++) ouvert = max(ouvert, abs(s.P[C[i].n * 16 + 12] - 1));
  for (const o of P) {
    const x = (t - o.t) / o.D; if (x < 0 || t > o.top + 1.1) continue; const fin = 1 - lisse(o.top + .14, o.top + .55, t);
    for (const [i, d] of o.U) { const a = lisse(d * .16, d * .16 + .12, x), off = o.barre[i] ? 1 - lisse(o.barre[i], o.barre[i] + .12, t) : 1; u[i] = max(u[i], a * off * fin); z[i] += .055 * bosse((x - d * .16) / .26) }
    for (const r of o.rayons) {
      const a = lisse(.26, .34, x), n = r.L.length, m = (x - .36) / .22 * n; b[r.j] = max(b[r.j], a * fin); z[r.j] += .13 * bosse((x - .25) / .22);
      for (let k = 0; k < n; k++) { const v = lisse(k, k + .8, m) * (1 - lisse(k + 1.6, k + 3.4, m + max(0, x - .58) * 14)); if (v > 0) u[r.L[k]] = max(u[r.L[k]], v * .92) }
    }
    const c = o.cible; b[c] = max(b[c], .85 * lisse(.58, .68, x) * (1 - lisse(o.top - .12, o.top - .02, t))); u[c] *= 1 - lisse(o.top - .12, o.top - .02, t); // le chiffre naît sur un dessus blanc
     z[c] -= .036 * lisse(o.top - .2, o.top - .02, t) * (t < o.top ? 1 : 0);
    const y = t - o.top; if (y > 0 && y < 1) for (let i = 0; i < 81; i++) if (i !== c) { const d = hypot(C[i].r - C[c].r, C[i].c - C[c].c); if (d < 3.2) z[i] += .035 * exp(-d * .5) * bosse((y - .07 * d) / .34) } // la dalle accuse le coup
  }
  if (e.touche) { const y = e.vu - e.touche.t, o = C[e.touche.i]; if (y < 0 || y > 1.7) e.touche = null; else { const a = lisse(0, .12, y) * (1 - lisse(1.2, 1.7, y)); for (let i = 0; i < 81; i++) { const c = C[i], d = hypot(c.r - o.r, c.c - o.c); z[i] += .07 * exp(-d * .28) * bosse((y - .055 * d) / .42); if (c.ch === o.ch && (c.donne || t < c.bas || t > c.monte)) b[i] = max(b[i], a) } } }
  for (let i = 0; i < 81; i++) {
    const c = C[i], te = e.te; let h = c.h, plein = 1, k = max(u[i], b[i]) * (1 - pl), iris = 0; if (pl) z[i] *= 1 - pl;
    if (!c.donne) { const bas = t - c.bas, haut = t - c.monte; if (haut > 0) h = -.03 + (c.h + .03) * ressort(haut * (c.vite ? 1.15 : 1)); else h = lerp(c.h, -.034, lisse(0, .42, bas)) + .05 * bosse(bas / .2); plein = h > .02 ? 1 : 0; if (c.vite && haut > -.12 && haut < .4) k = max(k, lisse(-.12, 0, haut) * (1 - lisse(.1, .4, haut)) * (1 - pl)) }
    if (rp > 0) { const p = e.rang[i]; k *= 1 - rp; z[i] *= 1 - rp; if (p >= 0) { const A = e.pose[p].A; h = lerp(h, lerp(-.034, c.h, lisse(A - .02, A + .12, e.a)), rp); plein = h > .02 ? 1 : 0 } }
    const w = rp ? 9 : t - c.pic; if (w > -.1 && w < .75) { const g = borne(w / .62) * 4.999, j = g | 0, f = g - j, A = e.spectre[j], B = e.spectre[min(4, j + 1)]; te[0] = lerp(A[0], B[0], f); te[1] = lerp(A[1], B[1], f); te[2] = lerp(A[2], B[2], f); iris = 1; k = lisse(-.05, .1, w) * (1 - lisse(.5, .72, w)) * (1 - pl); z[i] += .15 * bosse((w + .05) / .6) * (1 - pl) }
    if (pl) h = lerp(h, -.05, lisse(0, .72, pl * 1.25 - c.diag * .25)); // dans la page, les prismes rentrent sous le verre qui monte
    const cache = (rp ? h < -.02 : !c.donne && t > c.bas + .42 && t < c.monte) || pl > .97; // un chiffre pas encore trouvé ne sort pas de sous la dalle quand elle s'écarte
    const v = .022 + z[i], y = h + (plein ? z[i] : 0), g = (plein ? y : v) + .0045; const l = min(1, (h + e.marge) / (c.h + e.marge)); // le corps se raccourcit en rentrant : rien ne dépasse sous la dalle
    for (let a = 0; a < 3; a++) { m[a] = dx[a]; m[4 + a] = dy[a] * l; m[8 + a] = dz[a] } m[3] = m[7] = m[11] = 0; m[12] = c.x + dy[0] * y; m[13] = cache ? -9 : c.y + dy[1] * y; m[14] = c.z + dy[2] * y; m[15] = 1; s.matrice(c.nom, m);
    let vide = c.donne || h > .06 ? 0 : 1, ech = k < .02 ? 0 : (1.08 - .08 * k) * min(1, k * 1.15); const f = b[i] > u[i] * .8 ? 1 : 0, L = !iris && ech ? e.lots[f][pris[f]] : undefined, K = L !== undefined && !plein ? e.tuiles[nt] : undefined;
    if (L !== undefined && plein) { pris[f]++; e.porte[L] = c.n; s.poserQ(L, c.x + dy[0] * g, c.y + dy[1] * g, c.z + dy[2] * g, q, ech); ech = 0 }
    else if (K !== undefined) { pris[f]++; nt++; e.porte[L] = e.porte[K] = e.chape; lie(s, e, L, c.x + dy[0] * g, c.y + dy[1] * g, c.z + dy[2] * g, ech); lie(s, e, K, c.x + dy[0] * v, c.y + dy[1] * v, c.z + dy[2] * v, 1); ech = vide = 0 }
    s.copie('vide', i, c.x + dy[0] * v, c.y + dy[1] * v, c.z + dy[2] * v, vide, q);
    s.copie('teinte', i, c.x + dy[0] * g, c.y + dy[1] * g, c.z + dy[2] * g, ech, q, iris ? te : f ? e.franc : e.bleu, .01)
  }
  for (const [l, n] of [[e.lots[0], pris[0]], [e.lots[1], pris[1]], [e.tuiles, nt]]) for (let k = n; k < l.length; k++) { e.porte[l[k]] = -1; s.poser(l[k], 0, -9, 0) }
  if (ouvert > 2e-5) lie(s, e, e.cases, e.O[0] + dy[0] * .019, e.O[1] + dy[1] * .019, e.O[2] + dy[2] * .019, 1); else s.poser(e.cases, 0, -9, 0);
  for (const r of e.R) { // la lumière irisée traverse le monument et s'allonge sur la place, une tache par arche
    const x = t - r.t, a = (1 - (1 - borne(x / .7)) ** 3) * (1 - pl), d = lisse(.95, 1.75, x); if (a <= 0 || d >= 1) { s.poser(r.nom, 0, -3, 0, 0, 0, 0, 0); continue }
    const l = max(.001, r.L * (a - d)), p = r.L * d, w = r.l * (1 - .35 * d); m.fill(0); m[0] = e.cs * l; m[2] = -e.sn * l; m[5] = 1; m[8] = e.sn * w; m[10] = e.cs * w; m[12] = r.x - e.cs * p; m[13] = .008; m[14] = r.z + e.sn * p; m[15] = 1; s.matrice(r.nom, m)
  }
}
// Toucher une case : une onde part d'elle et les mêmes chiffres s'allument, comme dans le jeu.
export function agir(s, e, p) { let k = 40, m = 1e9; if (p) e.C.forEach((c, i) => { const d = (c.x - p[0]) ** 2 + (c.y - p[1]) ** 2 + (c.z - p[2]) ** 2; if (d < m) { m = d; k = i } }); e.touche = { t: e.vu, i: k } }
