// DECKORA : la même table, la même lampe, et les cartes qui volent d'une donne à la suivante.
// Les cartes sont dessinées ici, d'après les dessins du jeu (packages/design_system/lib/src/painters) : 104 copies, faces calculées au point près.
import { M4, RAD, lerp, borne, lisse, mod, hasard, dUnTrait } from '../moteur.js';
export const POSE = 9.9;
const N = 104, NI = N + 9, H = 88 / 63, EP = .0126, LC = .42;           // cartes, copies dessinées, proportions, largeur dans le récit

// ------------------------------------------------------------------ nuanceurs
const TETE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
const float H=1.396825,H2=.698413,EP=${EP};
`;
const ECRAN = `uniform mat4 uVP,uMod;uniform vec3 uPivot;uniform float uEcI;
vec4 ecran(vec3 s,float x){vec4 v=uVP*uMod*vec4(s,1.);if(x==1.)return v;vec4 w=uVP*uMod*vec4(uPivot+(s-uPivot)*x,1.);w.z=mix(v.z/v.w*w.w,w.z,smoothstep(.12,.5,uEcI));return w;}`;
const COURBE = `layout(location=0) in vec4 aG;layout(location=1) in float aF;layout(location=2) in vec4 iA;layout(location=3) in vec4 iQ;layout(location=4) in vec4 iB;layout(location=5) in vec4 iC;
vec3 tq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec3 plie(vec2 p,float bas,out vec3 n){vec2 k=iB.xy;n=normalize(vec3(k*p,1.));vec3 b=vec3(p-k*k*p*p*p/6.,-.5*dot(k,p*p))+n*aF*EP*(.40-bas);n=tq(iQ,n)*aF;return iA.xyz+tq(iQ,b)*iA.w;}`;
const N_CARTE = TETE + ECRAN + COURBE + `
out vec3 vS,vN;out vec2 vP;flat out vec4 vB,vC;flat out float vF;
void main(){vec2 p=vec2(aG.x*.5,aG.y*H2)+aG.zw*(iB.w>0.?.55:.09);vS=plie(p,iB.w>0.?0.:.55*max(abs(aG.z),abs(aG.w)),vN);vP=p;vB=iB;vC=iC;vF=aF;gl_Position=ecran(vS,1.+uEcI*iC.z);}`;
const N_OMBRE = TETE + COURBE + `uniform mat4 uOmb;out vec2 vP;void main(){vec2 p=vec2(aG.x*.5,aG.y*H2);vec3 n;vP=p;gl_Position=iC.w>0.?vec4(2.,2.,2.,1.):uOmb*vec4(plie(p,0.,n),1.);}`;
const F_OMBRE = TETE + `in vec2 vP;void main(){vec2 q=abs(vP)-vec2(.5,H2)+.09;if(q.x>0.&&q.y>0.&&dot(q,q)>.0081)discard;}`;
/** Lumière : la suspension (disque d'opaline), l'ambiance, une clé douce ; ombre à pénombre variable vue de la lampe. */
const LUMIERE = `uniform vec3 uCam,uLampe,uLampeC,uCle,uCleC,uCube[6];uniform vec4 uVoile;uniform float uExpo,uNuit;uniform mat4 uOL;uniform vec4 uOK;
uniform highp sampler2DShadow uOC;uniform highp sampler2D uOB;
vec3 cube(vec3 n){vec3 q=n*n;return q.x*(n.x>0.?uCube[0]:uCube[1])+q.y*(n.y>0.?uCube[2]:uCube[3])+q.z*(n.z>0.?uCube[4]:uCube[5]);}
float ign(){return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832;}
// uOK : 1/taille, rayon de la lampe rapporté au champ, profondeur du plus haut obstacle, (a, b) de la projection dans uOL
float ombre(vec3 P,vec3 N,float ab){vec3 p=P+N*.0016;vec4 c=uOL*vec4(p,1.);if(c.w<.4)return 1.;vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return 1.;
float dr=c.w,z=c.z/c.w*.5+.5-ab,h=min(uOK.z,dr),R=max(uOK.y*(dr-h)/(dr*h),uOK.x*2.),s=0.,k=0.,a=ign();
for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.),t=float(i)*2.399963+a;float d=textureLod(uOB,u+vec2(cos(t),sin(t)*1.63)*r*R,0.).r;if(d<z){s+=d;k++;}}
if(k<.5)return 1.;float zb=s/k*2.-1.,db=${2 * .5 * 3.4 / 2.9}/(${3.9 / 2.9}-zb),w=clamp(uOK.y*(dr-db)/(dr*db),uOK.x*1.3,R*1.2);
float o=0.;for(int i=0;i<16;i++){float r=sqrt((float(i)+.5)/16.),t=float(i)*2.399963+a+1.7;o+=texture(uOC,vec3(u+vec2(cos(t),sin(t)*1.63)*r*w,z));}return o/16.;}
float force(vec3 P){vec3 l=uLampe-P;return max(l.y,0.)/(dot(l,l)+.35);}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec4 fin(vec3 c,float a){c*=uExpo;return vec4(mix(c,uVoile.rgb,uVoile.a)*a,a);}`;
/** Les dessins du jeu. Unité : la largeur de la carte ; y vers le haut. Couleurs sRGB, comme dans le jeu ; a = part d'or. */
const DESSINS = `uniform highp sampler2D uSig;uniform vec2 uLib[29];uniform int uAngl;
const vec3 ENCRE=vec3(.1059,.1216,.1412),ROUGE=vec3(.7020,.1490,.1804),NOIR=vec3(.0549,.0549,.0627),CREME=vec3(.9569,.9373,.8941);
const int NP[10]=int[10](1,1,2,2,3,3,4,4,5,5);
const vec2 PIP[50]=vec2[50](
vec2(0,.5),vec2(0),vec2(0),vec2(0),vec2(0), vec2(0,.24),vec2(0),vec2(0),vec2(0),vec2(0), vec2(0,.24),vec2(0,.5),vec2(0),vec2(0),vec2(0),
vec2(-.19,.24),vec2(.19,.24),vec2(0),vec2(0),vec2(0), vec2(-.19,.24),vec2(.19,.24),vec2(0,.5),vec2(0),vec2(0), vec2(-.19,.24),vec2(.19,.24),vec2(-.19,.5),vec2(.19,.5),vec2(0),
vec2(-.19,.24),vec2(.19,.24),vec2(-.19,.5),vec2(.19,.5),vec2(0,.37), vec2(-.19,.24),vec2(.19,.24),vec2(-.19,.5),vec2(.19,.5),vec2(0,.37),
vec2(-.19,.22),vec2(.19,.22),vec2(-.19,.41),vec2(.19,.41),vec2(0,.5), vec2(-.19,.22),vec2(.19,.22),vec2(0,.315),vec2(-.19,.41),vec2(.19,.41));
float px;
float plein(float d){return clamp(.5-d/px,0.,1.);}
float trait(float d,float e){return clamp(((e+px)*.5-abs(d))/min(e,px),0.,1.)*min(1.,e/px);}
float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float lod(float t){return clamp(log2(px/t)-.35,0.,3.2);}
float lettre(int i,vec2 p,float em,float gras){vec2 t=vec2(p.x/em-uLib[i].x,.79-p.y/em)*128.;if(t.x<1.||t.y<1.||t.x>191.||t.y>143.)return 0.;return plein((1.-2.*textureLod(uSig,(vec2(i%5*192,i/5*144)+t)/1024.,lod(em/128.)).r)*.10*em-gras*em);}
float signe(int s,vec2 p,float h){vec2 t=vec2(p.x/h+.6,.6-p.y/h)/1.2*128.;if(t.x<1.||t.y<1.||t.x>127.||t.y>127.)return 0.;return plein((1.-2.*textureLod(uSig,(vec2(s*128,880)+t)/1024.,lod(h*1.2/128.)).r)*.10*h);}
float excuse(vec2 p,float em){vec2 t=vec2(p.x/em*64.+168.,(.85-p.y/em)*64.);if(t.x<1.||t.y<1.||t.x>335.||t.y>63.)return 0.;return plein((1.-2.*textureLod(uSig,(vec2(656,912)+t)/1024.,lod(em/64.)).r)*.10*em);}
vec3 dore(float t){t=clamp(t,0.,1.);return t<.55?mix(vec3(.953,.875,.635),vec3(.831,.686,.216),t/.55):mix(vec3(.831,.686,.216),vec3(.557,.420,.118),(t-.55)/.45);}
vec3 dorv(float t){return mix(vec3(.965,.906,.710),vec3(.722,.537,.180),clamp(t,0.,1.));}
float diag(vec2 p,vec2 b){vec2 q=vec2(p.x+b.x,b.y-p.y);return dot(q,b)*.5/dot(b,b);}
float rayons(vec2 d,float n,float e){float r=length(d);if(d.y<-e)return 0.;float a=atan(max(d.y,0.),d.x)*n/3.14159265,k=(a-floor(a+.5))*3.14159265/n;return trait(r*sin(k),e);}
void medaillon(vec2 p,int lib,int s,bool halo,inout vec4 c){
const vec2 B=vec2(.3,.419048);float d=rr(p,B,.05);if(d>px)return;c=mix(c,vec4(NOIR,0.),plein(d));vec3 o=dore(diag(p,B));
float g=trait(rr(p,B-.028,.03),.013);if(halo)g=max(g,trait(rr(p,B-.055,.02),.006));
if(s>=0){vec2 q=p-vec2(0,-.369048);float l=length(q);g=max(g,rayons(q,8.,.006)*plein(l-.419)*plein(rr(p,B-.045,.02)));}
c=mix(c,vec4(o,1.),g);
if(lib>=0){const float em=.335238;float b=s>=0?-.12221:-.10126,a=lettre(lib,vec2(p.x+uLib[lib].y*em*.5,p.y-b),em,-.005);c=mix(c,vec4(dorv((B.y-p.y)/(2.*B.y)),1.),a);}
if(s>=0){vec2 q=p-vec2(0,.314286);c=mix(c,vec4(CREME,0.),plein(length(q)-.085));c=mix(c,vec4(s==1||s==2?ROUGE:ENCRE,0.),signe(s,q,.115));}}
vec4 devant(int id,vec2 p,float bord){
vec4 c=vec4(mix(vec3(.9373,.9059,.8314),vec3(.9725,.9569,.9137),p.y/H+.5),0.);c.rgb=mix(c.rgb,ENCRE,.18*trait(bord+.006,.012));
bool haut=p.y>=0.;vec2 q=haut?p:-p;int s=-1,v=0,at=0,lib=-1;
if(id<52){s=id/13;v=id%13+1;}else if(id<56){s=id-52;v=14;}else at=id-55;
vec3 k=s==1||s==2?ROUGE:ENCRE;
if(s>=0)lib=v<11?v-1:v==14?13:uAngl==1?v+3:v-1;else if(at<22)lib=at==1?17:at<11?at-1:at+7;
if(q.x<-.13&&q.y>.2){float x=-.435;
if(lib>=0){vec3 z=at==1||at==21?dore(.45):k;c=mix(c,vec4(z,at==1||at==21?1.:0.),lettre(lib,q-vec2(x,.473865),.19,0.));if(s>=0)c=mix(c,vec4(k,0.),signe(s,q-vec2(x+uLib[lib].y*.095,.318404),.15));}
else c=mix(c,vec4(dore(.45),1.),signe(4,q-vec2(x+.075,.545),.16));}
if(s>=0&&v<11){if(v==1){c=mix(c,vec4(dore(.55),1.),.75*trait(rr(p,vec2(.4,H2-.1),.05),.008));c=mix(c,vec4(k,0.),signe(s,p,.474921));}
else{float m=9.;vec2 l=vec2(9.);for(int i=0;i<NP[v-1]+(v==8||v==7||v==6?1:0);i++){vec2 b=PIP[v*5-5+i];if(b.y==0.)continue;if(v==7&&b.x==0.&&!haut)continue;vec2 e=q-vec2(b.x,(.5-b.y)*H);if(b.y==.5&&!haut)e=-e;float r=dot(e,e);if(r<m){m=r;l=e;}}c=mix(c,vec4(k,0.),signe(s,l,.195556));}}
else if(s>=0)medaillon(p,lib,s,false,c);
else if(at<22){medaillon(p,lib,-1,at==1||at==21,c);if(at==1||at==21){vec2 e=q-vec2(0,.495873);c=mix(c,vec4(dore(diag(e,vec2(.075))),1.),signe(4,e,.15));}}
else{medaillon(p,-1,-1,true,c);vec2 e=p-vec2(0,-.359048);float l=length(e),g=max(rayons(e,6.,.012)*plein(l-.486095)*plein(.134095-l),trait(l-.486095,.012)*step(0.,e.y));c=mix(c,vec4(dore(diag(p,vec2(.3,.419048))),1.),g);
e=p-vec2(0,.321270);c=mix(c,vec4(dore(diag(e,vec2(.09))),1.),signe(4,e,.18));c=mix(c,vec4(dorv(.32),1.),excuse(p-vec2(0,.110611),.13));}
return c;}
vec4 dos(vec2 p){vec4 c=vec4(NOIR,0.);float t=((p.x+.5)+(H2-p.y)*H)/(1.+H*H);vec3 o=dore(t);
float g=max(trait(rr(p,vec2(.455,H2-.045),.06),.022),trait(rr(p,vec2(.4,H2-.1),.04),.011));vec2 q=p-vec2(0,-.516825);float l=length(q);
float f=max(rayons(q,12.,.009)*plein(l-.866032),max(trait(l-.294451,.009),max(trait(l-.450337,.009),trait(l-.606222,.009)))*step(0.,q.y));g=max(g,f*plein(rr(p,vec2(.37,H2-.13),.03)));c=mix(c,vec4(o,1.),g);
q=p-vec2(0,.055873);float d=rr(q,vec2(.2,.272),.048);c=mix(c,vec4(NOIR,0.),plein(d));c=mix(c,vec4(o,1.),trait(d,.014));
const float R=.11968;vec2 e=q-vec2(-.024,0);float D=e.x>0.?abs(length(e)-R):min(abs(abs(e.y)-R)+max(-e.x-.04,0.)*9.,length(vec2(e.x+.04,max(abs(e.y)-R,0.))));c=mix(c,vec4(dorv(.5-q.y/.544),1.),plein(D-.017));return c;}`;
const F_CARTE = TETE + LUMIERE + DESSINS + `
in vec3 vS,vN;in vec2 vP;flat in vec4 vB,vC;flat in float vF;uniform int uPasse;uniform float uVernis;uniform highp sampler2D uGrain;out vec4 o;
void main(){vec2 p=vP,q=abs(p)-vec2(.5,H2)+.09,dx=dFdx(vP),dy=dFdy(vP),gd=q.x>0.&&q.y>0.?normalize(q)*sign(p):q.x>q.y?vec2(sign(p.x),0.):vec2(0.,sign(p.y));
float bord=length(max(q,0.))+min(max(q.x,q.y),0.)-.09,pd=max(length(vec2(dot(gd,dx),dot(gd,dy))),1e-5);bool dessous=!gl_FrontFacing;float cov=clamp(.5-(bord+(dessous?.35*pd:0.))/pd,0.,1.);
if(uPasse==0){if(cov<1.)discard;}else{if(cov>=1.)discard;if(dessous&&cov<=0.)discard;}
px=max(sqrt(abs(dx.x*dy.y-dx.y*dy.x)),1e-5)*1.05;vec3 N=normalize(vN);if(dessous)N=-N;vec3 W=normalize(uCam-vS);vec4 c;if(vF<0.)p.x=-p.x;
if(cov>0.){if(dessous)c=vec4(dore(.62)*.92,.6);else if(vF>0.)c=devant(int(vB.z+.5),p,bord);else c=dos(p);}else c=vec4(0);
if(vC.w>0.){o=fin(lin(c.rgb)*vC.x,cov);return;}
vec3 A=lin(c.rgb),g3=texture(uGrain,vP*vec2(2.6)+vB.z*.137).rgb-.5;vec3 Nt=N; // toile du papier : le reflet seul la montre
vec3 l=uLampe-vS;float r2=dot(l,l);l/=sqrt(r2);float nl=dot(N,l),wr=max((nl+.12)/1.12,0.),f=force(vS),om=1.;if(wr>0.&&cov>0.)om=ombre(vS,N,mix(.00016,.0011,smoothstep(.75,.15,abs(N.y))));
vec3 am=cube(N),E=am*uNuit+uLampeC*pow(f,.62)*wr*om+uCleC*max(dot(N,uCle),0.);
vec3 R=reflect(-W,normalize(N+vec3(g3.x,0.,g3.y)*.045));float nv=max(dot(N,W),0.),fr=pow(1.-nv,5.),di=0.;if(R.y>.03){float t=(uLampe.y-.10-vS.y)/R.y;vec2 h=vS.xz+R.xz*t-uLampe.xz;di=smoothstep(1.02,.52,length(h));}
vec3 en=cube(R)*uNuit*mix(.7,1.2,smoothstep(-.1,.3,R.y))+uLampeC*di*2.2*mix(.35,1.,om);
vec3 pap=A*E+en*(.028+.5*fr)*uVernis,metal=A*(E*.42+en*1.25+uCleC*pow(max(dot(R,uCle),0.),6.)*1.1);vec3 k=mix(pap,metal,c.a)*vC.x;if(dessous)k=lin(dore(.50))*(E*.62+uLampeC*.10)*vC.x;
if(uPasse==0){o=fin(k,1.);return;}
// frange : bord lissé, ombre de contact, halo d'or de la carte conseillée
float a=vB.w*(.38*exp(-max(bord,0.)*6.)+.20*exp(-max(bord,0.)*24.))*smoothstep(.54,.18,bord),n=vC.y*.42*exp(-max(bord,0.)*26.)*step(bord,.085);vec3 hal=vec3(1.10,.74,.27);vec4 b=vec4(hal*a,a*.40);if(vB.w<=0.)b=vec4(0.,0.,0.,n);b*=1.-uVoile.a;if(dessous)b=vec4(0);o=fin(k,cov)+b*(1.-cov);}`;
const N_TAPIS = TETE + ECRAN + `layout(location=0) in vec2 aP;uniform vec4 uL[3];uniform float uX;uniform vec3 uTab;out vec3 vS;out vec2 vP;
void main(){vP=aP;vec4 h=vec4(aP.x,uTab.x,aP.y+uTab.y,1.);vS=vec3(dot(uL[0],h),dot(uL[1],h),dot(uL[2],h));gl_Position=ecran(vS,uX);gl_Position.z-=5e-4*abs(uX-1.)*gl_Position.w;}`;
const F_TAPIS = TETE + LUMIERE + `in vec3 vS;in vec2 vP;out vec4 o;uniform highp sampler2D uTapis,uGrain,uSig;uniform float uLm,uMotif;uniform vec4 uEmp[4],uPorte[3];
float aa(float d,float e){float w=fwidth(d);return clamp((e*.5-abs(d))/w+.5,0.,1.)*min(1.,e/w);}
/** Ombre d'un porte-cartes : contact, puis l'ombre longue que la suspension porte vers le bord. */
float porte(vec2 p){float o=1.;for(int i=0;i<3;i++){vec2 c=uPorte[i].xy;float ca=cos(uPorte[i].z),sa=sin(uPorte[i].z);for(int k=0;k<2;k++){vec2 d=p-c-(k==1?normalize(c)*.17:vec2(0)),q=abs(vec2(d.x*ca-d.y*sa,d.x*sa+d.y*ca))-(k==1?vec2(.60,.12):vec2(.62,.095));float l=length(max(q,0.));o*=k==1?1.-.50*smoothstep(.26,-.02,l):1.-.70*exp(-l*16.);}}return o;}
void main(){vec2 p=vP;vec3 e=texture(uTapis,vec2(p.x/4.68,p.y/2.52)+.5).rgb;e*=e*uLm;float L=dot(e,vec3(.3,.55,.15));
const float K=.534;vec2 q=vec2(p.x,p.y/K);float r=length(q),a=atan(p.y,p.x)*14./3.14159265,w=fwidth(p.x)*14./max(length(p)*3.14159,.01),b=smoothstep(-.5,.5,(abs(fract(a*.5)-.5)-.25)*2./max(w,.002));
float inn=1.-smoothstep(-.004,.004,r-.66);b=mix(b,.35,inn);b=mix(b,0.,smoothstep(1.945,1.955,r));
vec4 g=texture(uGrain,p*2.3),g2=texture(uGrain,p.yx*vec2(7.1,6.3)+.3);float fib=(g.r-.5)*.55+(g2.g-.5)*.60;
vec3 A=mix(vec3(.0135,.1230,.0735),vec3(.0235,.2050,.1250),mix(.55,b,uMotif));A*=1.+fib*.55;
vec3 or=vec3(.62,.42,.13);float fil=max(max(aa(r-.62,.012),aa(r-.70,.012)),aa(r-1.95,.014))*mix(.30,1.,uMotif);
float em=0.;for(int i=0;i<4;i++){if(uEmp[i].z<=0.)continue;vec2 c=p-uEmp[i].xy,h=abs(c)-vec2(.215,.300)+.045;float d=length(max(h,0.))+min(max(h.x,h.y),0.)-.045;if(d<.03&&d>-.32){float z=atan(c.x,-c.y)/6.2832+.5,tr=step(z,uEmp[i].z*1.001),pt=.72+.28*smoothstep(.3,.5,abs(fract((abs(h.x)>abs(h.y)?c.y:c.x)*26.)-.5));em=max(em,aa(d+.004,.0085)*tr*pt);
if(d<0.){vec2 s=vec2(c.x/.175+.6,c.y/.175+.6)/1.2*128.;if(s.x>1.&&s.y>1.&&s.x<127.&&s.y<127.){float v=(1.-2.*texture(uSig,(vec2(uEmp[i].w*128.,880.)+s)/1024.).r);em=max(em,.42*smoothstep(.12,-.12,v/max(fwidth(v),.02)*.12)*smoothstep(.55,1.,uEmp[i].z));A*=1.-.16*smoothstep(0.,.02,-d)*uEmp[i].z;}}}}
vec3 l=normalize(uLampe-vS);float om=ombre(vS,vec3(0,1,0),.00010)*porte(p);vec3 E=e/max(L,.001)*.60*pow(L/2.4,.82)*mix(.13,1.,om)*uNuit;
vec3 W=normalize(uCam-vS);float ve=pow(1.-max(W.y,0.),3.);vec3 c=A*E*(1.+ve*.55)+vec3(.03,.08,.055)*ve*L*.10*uNuit;c=mix(c,or*(E*.75+.10*uNuit)*(.8+.5*g2.r),max(fil,em));
c+=A*uCleC*.12;o=fin(c,1.);}`;
const N_VERRE = TETE + ECRAN + `uniform vec4 uL[3];uniform vec3 uDim;out vec2 vP;out vec3 vS;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=c*uDim.xy*.5;vec4 h=vec4(vP,uDim.z,1.);vS=vec3(dot(uL[0],h),dot(uL[1],h),dot(uL[2],h));gl_Position=ecran(vS,1.);}`;
const F_VERRE = TETE + LUMIERE + `in vec2 vP;in vec3 vS;out vec4 o;uniform vec3 uDim;uniform float uAllume;
void main(){vec2 b=uDim.xy*.5,q=abs(vP)-b+.052;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.052,w=fwidth(vP.x);if(d>w)discard;vec2 u=vP/b;float r=length(vec2(u.x,u.y*1.1+.25));
vec3 c=mix(vec3(.0110,.1046,.0666),vec3(.0048,.0273,.0194),clamp(r/1.35,0.,1.))*2.3*uAllume;c=mix(vec3(.004),c,clamp(-d/w,0.,1.));o=fin(c,1.);}`;

const N_SOL = TETE + ECRAN + `uniform vec3 uTab;out vec2 vP;out vec3 vS;void main(){vP=vec2(gl_VertexID&1,gl_VertexID>>1)*vec2(30.,26.)-vec2(15.,11.);vS=vec3(vP.x,-.0405,vP.y+uTab.y);gl_Position=ecran(vS,1.);}`;
/** Ce que reflètent le laiton, la laque et le marbre : le disque d'opaline, six appliques sur un mur rond, un plafond sombre. */
const SALON = `uniform vec3 uLu,uLuC;uniform highp sampler2D uGrain;
vec3 salon(vec3 P,vec3 R,float g){float s=mix(.5,.05,g),y=R.y,sol=smoothstep(.6,.2,P.y);vec3 c=cube(R)*mix(.12,.50,smoothstep(-.35,.55,y));
vec2 p=P.xz-uLu.xz,d=R.xz;float a=dot(d,d)+1e-4,b=dot(p,d),u=min((-b+sqrt(max(b*b-a*(dot(p,p)-64.),0.)))/a,60.),z=P.y+y*u,az=atan(p.x+d.x*u,p.y+d.y*u),q=0.;
for(int i=0;i<6;i++){float e=abs(mod(az-float(i)*1.0472-.26+3.14159,6.28318)-3.14159);q+=smoothstep(.10+s*.75,.0,e)*(i==0||i==3?1.:.7);}
c+=uLuC*mix(.30,.13,sol)*q*smoothstep(-.4-s*4.,2.4,z)*smoothstep(7.+s*5.,3.2,z);
if(y>.02&&P.y<uLu.y-.25){float t=(uLu.y-.08-P.y)/y;vec2 h=p+d*t;float r=length(h),j=(1.-g)*.25+.02;s+=sol*.35;q=smoothstep(.84+s*.8,.80-s*.6,r);q*=mix(.55+.30*smoothstep(.56+j,.52-j,r)+.55*smoothstep(.32+j,.27-j,r)-.38*smoothstep(j+.02,.0,abs(r-.56))-.38*smoothstep(j+.02,.0,abs(r-.31))-.22*smoothstep(.25,.05,abs(fract(atan(h.y,h.x)*5.73)-.5))*step(.33,r),.15,sol);c+=uLuC*q; /* sur le marbre, le reflet de la lampe n'est qu'une lueur */}return c;}
/** L'abat-jour est tourné et brossé en cercles : ses reflets s'étirent en rayons, comme sur un vrai disque de laiton. */
vec3 tourne(vec2 a,vec3 N,vec3 W,vec3 C,vec3 E){float r=length(a),fil=texture(uGrain,vec2(r*7.3,.37)).g-.5,w=fwidth(r*7.3*128.);fil*=smoothstep(3.,.6,w);vec3 T=vec3(-a.y,0.,a.x)/r,B=cross(T,N),q=vec3(0.);float s=0.;
for(int i=-4;i<=4;i++){float f=float(i)*.17+fil*.30,p=exp(-f*f*2.2);vec3 R=reflect(-W,normalize(N+B*f));float h=smoothstep(-.35,.9,R.y);vec3 e=mix(vec3(.030,.032,.022),vec3(.17,.150,.105),h);
e+=vec3(3.3,2.7,1.75)*pow(max(dot(R,vec3(-.545,.727,.418)),0.),46.)+vec3(1.7,1.5,1.1)*pow(max(dot(R,vec3(.703,.602,-.381)),0.),30.)+vec3(1.15,.95,.62)*pow(max(dot(R,vec3(.36,.52,.775)),0.),22.);q+=e*p;s+=p;}
q/=s;float l=dot(q,vec3(.33));return mix(C*vec3(.95,.82,.62),mix(C,vec3(1.,.90,.68),.45),smoothstep(.1,1.1,l))*q*2.6*(1.+fil*.35)+C*E*.05;}
`;
const N_FAISCEAU = TETE + ECRAN + `uniform vec3 uDe,uVers,uCam;out vec3 vP;void main(){float x=float(gl_VertexID&1)*2.-1.,v=float(gl_VertexID>>1),w=mix(.16,.70,v);vec3 a=uVers-uDe,p=uDe+a*v*1.10,n=normalize(cross(a,p-uCam));vP=vec3(x*w,w,v);gl_Position=ecran(p+n*x*w,1.);}`;
const F_FAISCEAU = TETE + `in vec3 vP;out vec4 o;uniform float uForce;uniform vec4 uVoile;void main(){float x=vP.x/vP.y,q=max(exp(-x*x*4.2)-.015,0.),v=vP.z;o=vec4(vec3(1.,.80,.50)*uForce*(1.-uVoile.a)*q*smoothstep(0.,.10,v)*smoothstep(1.,.55,v)*mix(1.,.40,v),0.);}`;
const F_SOL = TETE + LUMIERE + SALON + `in vec2 vP;in vec3 vS;out vec4 o;uniform float uPart;
void main(){vec2 b=abs(vP+vec2(0.,.08))-vec2(4.,2.5);if(max(b.x,b.y)<0.)discard;vec2 q=vP/vec2(1.,.7);float a=atan(q.y,q.x)*3.1831,l=length(vP),i=floor(a+.5),f=i*.314159;vec2 d=normalize(vec2(cos(f),sin(f)*.7));float e=abs(vP.x*d.y-vP.y*d.x),w=fwidth(e);
vec3 A=mix(vec3(.0048,.0685,.0467),vec3(.0123,.1470,.0953),step(.5,fract(floor(a)*.5+.25)));vec3 W=normalize(uCam-vS),R=reflect(-W,vec3(0,1,0));float fr=.05+.75*pow(1.-max(W.y,0.),5.);
float eloin=smoothstep(3.,9.5,l);vec3 c=A*vec3(.30,.33,.30)*mix(.62,.20,eloin)*uNuit;c+=salon(vS,R,.6)*fr*(1.-.6*eloin);c=mix(c,vec3(.30,.19,.06)*(.35+.65*uNuit)*(1.-.65*eloin),clamp((.0175-e)/w+.5,0.,1.)*min(1.,.035/w));float p=uPart*smoothstep(12.,6.,l);o=fin(c,p);}`;
function relie(t, paires) { for (const [a, b] of paires) { if (!t.includes(a)) throw new Error('motif absent : ' + a.slice(0, 30)); t = t.replace(a, () => b) } return t }
// ------------------------------------------------------------------ rendu
function* rendu(s, m) {
  const g = m.g, n = s.j.notes, R = { emp: new Float32Array(16), porte: new Float32Array(12), nuit: 1, motif: 1, haut: 1.4, cle: [0, .7, .7], cleC: [0, 0, 0], lampe: [0, 3.0, n.table[1]], lampeC: [1, .90, .74], ecran: 0, vernis: 1, disque: 1, tel: 0, salle: 1, rayon: 0, vers: [0, 1, 0], n: N };
  const [tap, sig] = s.sols; tap.tri = sig.tri = 0;
  // une carte : 4 × 6 mailles et un ourlet pour les bords lissés, dessus puis dessous
  const gx = [-1, -1, -.5, 0, .5, 1, 1], gy = [-1, -1, -.667, -.333, 0, .333, .667, 1, 1], V_ = [], I_ = [], nx = gx.length, ny = gy.length;
  for (const f of [1, -1]) { const b = V_.length / 5; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V_.push(gx[i], gy[j], i ? i === nx - 1 ? 1 : 0 : -1, j ? j === ny - 1 ? 1 : 0 : -1, f); for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = b + j * nx + i; f > 0 ? I_.push(a, a + 1, a + nx + 1, a, a + nx + 1, a + nx) : I_.push(a, a + nx + 1, a + 1, a, a + nx, a + nx + 1) } }
  const ni = I_.length, vb = g.createBuffer(), ib = g.createBuffer(), D = R.D = new Float32Array(NI * 16), S = [0, 1].map(() => new Float32Array(NI * 16)); g.bindVertexArray(null); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, new Float32Array(V_), g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(I_), g.STATIC_DRAW);
  const vao = () => { const a = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, vb); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 20, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 1, g.FLOAT, false, 20, 16); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, D.byteLength, g.DYNAMIC_DRAW); for (let k = 0; k < 4; k++) { g.enableVertexAttribArray(2 + k); g.vertexAttribPointer(2 + k, 4, g.FLOAT, false, 64, k * 16); g.vertexAttribDivisor(2 + k, 1) } g.bindVertexArray(null); return { a, b } }, B = [vao(), vao(), vao()];
  const [A0, B0, K0] = n.tapis, bo = [[A0, -B0 + K0], [A0 - K0, -B0], [-A0 + K0, -B0], [-A0, -B0 + K0], [-A0, B0 - K0], [-A0 + K0, B0], [A0 - K0, B0], [A0, B0 - K0]], oc = [], ta = g.createVertexArray(), tb = g.createBuffer(); // huit quartiers en mailles : une fois la table éclatée, la profondeur suit celle du plateau
  bo.forEach((a, i) => { const b = bo[(i + 1) % 8], q = 8, P = (u, v) => [a[0] * u / q + b[0] * v / q, a[1] * u / q + b[1] * v / q]; for (let u = 0; u < q; u++) for (let v = 0; u + v < q; v++) { oc.push(P(u, v), P(u + 1, v), P(u, v + 1)); if (u + v < q - 1) oc.push(P(u + 1, v), P(u + 1, v + 1), P(u, v + 1)) } }); g.bindVertexArray(ta); g.bindBuffer(g.ARRAY_BUFFER, tb); g.bufferData(g.ARRAY_BUFFER, new Float32Array(oc.flat()), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
  // la carte d'ombre vue de la lampe : profondeur lue deux fois, brute et comparée
  const petit = Math.min(m.toile.clientWidth, m.toile.clientHeight) < 500, no = petit ? 1536 : 2048, om = m.ombre(no), cmp = g.createSampler(), brut = g.createSampler(); for (const [o, f] of [[cmp, g.LINEAR], [brut, g.NEAREST]]) { g.samplerParameteri(o, g.TEXTURE_MIN_FILTER, f); g.samplerParameteri(o, g.TEXTURE_MAG_FILTER, f); g.samplerParameteri(o, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.samplerParameteri(o, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE) } g.samplerParameteri(cmp, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE); g.samplerParameteri(cmp, g.TEXTURE_COMPARE_FUNC, g.LEQUAL);
  const TX = 1.55, TZ = .95, zn = .5, zf = 3.4, qa = (zf + zn) / (zf - zn), qb = 2 * zf * zn / (zf - zn), [lx, ly, lz] = R.lampe, OL = new Float32Array([1 / TX, 0, 0, 0, 0, 0, -qa, -1, 0, -1 / TZ, 0, 0, -lx / TX, lz / TZ, qa * ly - qb, ly]);
  const gr = yield* grain(g), P = { carte: m.prog('deckora_carte', N_CARTE, F_CARTE), ombre: m.prog('deckora_ombre', N_OMBRE, F_OMBRE), tapis: m.prog('deckora_tapis', N_TAPIS, F_TAPIS), verre: m.prog('deckora_verre', N_VERRE, F_VERRE), sol: m.prog('deckora_sol', N_SOL, F_SOL), faisceau: m.prog('deckora_faisceau', N_FAISCEAU, F_FAISCEAU) }, U = { uSig: 4, uTapis: 5, uGrain: 6, uOC: 7, uOB: 8 };
  for (const o of Object.values(P)) { g.useProgram(o.p); for (const k in U) if (o.u[k]) g.uniform1i(o.u[k], U[k]) }
  const lib = new Float32Array(58); n.signes.noms.forEach((_, i) => { lib[i * 2] = n.signes.x0[i]; lib[i * 2 + 1] = n.signes.larg[i] }); g.useProgram(P.carte.p); g.uniform2fv(P.carte.u.uLib, lib); g.uniform1i(P.carte.u.uAngl, /^en/.test(document.documentElement.lang) ? 1 : 0);
  const pl = s.num('plateau') * 16, tel = s.num('telephone') * 16, L3 = new Float32Array(12), ordre = Int16Array.from({ length: NI }, (_, i) => i), dist = new Float32Array(NI), cam = [0, 5, 3]; R.OL = OL; R.cam = cam;
  const commun = (u, vp, mod_, C, o) => { g.uniformMatrix4fv(u.uVP, false, vp); g.uniformMatrix4fv(u.uMod, false, mod_); g.uniform3fv(u.uPivot, o.pivot || s.j.oeil); g.uniform1f(u.uEcI, o.eclate || 0); g.uniform3fv(u.uCam, C); g.uniform4fv(u.uVoile, o.voile || s.voile); g.uniform1f(u.uExpo, o.expo ?? 1); g.uniform1f(u.uNuit, R.nuit); g.uniform3fv(u.uLampe, R.lampe); g.uniform3fv(u.uLampeC, R.lampeC); g.uniform3fv(u.uCle, R.cle); g.uniform3fv(u.uCleC, R.cleC); g.uniform3fv(u.uCube, s.j.cube); g.uniformMatrix4fv(u.uOL, false, OL); g.uniform4f(u.uOK, 1 / no, .36 / (2 * TX), Math.max(.55, ly - R.haut), 0) };
  const unites = v => { for (const [i, t, k] of [[4, sig.t, null], [5, tap.t, null], [6, gr, null], [7, om.t, cmp], [8, om.t, brut]]) { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, v ? t : null); g.bindSampler(i, v ? k : null) } g.activeTexture(g.TEXTURE0) };
  const env = (b, d) => { g.bindBuffer(g.ARRAY_BUFFER, b.b); g.bufferSubData(g.ARRAY_BUFFER, 0, d, 0, R.n * 16) };
  // le programme du décor : celui du moteur, avec les matières du salon ; si le moteur change de texte, le décor garde les siennes
  let cuit = null; const D0 = s._dessine; try {
  m.use('cuit'); const src = g.getAttachedShaders(m.progs.cuit.p).map(o => [g.getShaderParameter(o, g.SHADER_TYPE), g.getShaderSource(o)]), ns = src.find(o => o[0] === g.VERTEX_SHADER)[1], fs = src.find(o => o[0] === g.FRAGMENT_SHADER)[1]; cuit = m.prog('deckora_cuit', ns, relie(fs, [
    ['void main(){vec3 N=normalize(vN)', SALON + 'void main(){vec3 N=normalize(vN)'],
    ['vec3 env=cube(R)*mix(.55,1.15,smoothstep(-.15,.25,R.y));env+=uCube[2]*1.6*smoothstep(.35,.6,R.y)*smoothstep(.95,.7,R.y)*g*g;', 'vec3 env=g>.12?salon(vS,R,g):cube(R)*mix(.55,1.15,smoothstep(-.15,.25,R.y));'],
    ['vec3 c=m>.5?vC*(env*occ*1.5+E*.45)+sp*vC:vC*E+', `bool vel=m<.5&&vC.r>vC.g*4.;vec3 B=vC;if(m<.5&&!vel&&vC.r>vC.g*1.9){float h=texture(uGrain,vec2(dot(vS.xz,vec2(.55,.45)),vS.y*3.1)).r-.5;B*=1.+h*.9;}
vec3 c,lt=mix(vC,vec3(.95,.72,.34),.42);if(m>.5){vec2 a=vS.xz-uLu.xz;c=vS.y>2.84&&dot(a,a)<1.13&&dot(a,a)>.01?tourne(a,N,W,lt,E):lt*(env*occ*1.75+E*.26)+sp*lt;}else c=B*E+`],
    ['c=mix(c,vC,step(.004,vX.y))', 'if(vel){float v=1.-nv;c=c*(.50+.35*v)+vC*(E+cube(N)*.5)*pow(v,2.6)*1.5+vec3(.30,.12,.07)*lu(E)*pow(v,4.)*.6;}c=mix(c,vC,step(.004,vX.y))']]));
  g.useProgram(cuit.p); if (cuit.u.uGrain) g.uniform1i(cuit.u.uGrain, 6) } catch (x) { cuit = null; console.warn('deckora, matières du salon : ' + x.message) }
  if (cuit) s._dessine = function (...a) { const v = m.progs.cuit; g.useProgram(cuit.p); g.uniform3fv(cuit.u.uLu, R.lampe); g.uniform3f(cuit.u.uLuC, 5.2 * R.disque, 4.1 * R.disque, 2.6 * R.disque); g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, gr); g.activeTexture(g.TEXTURE0); m.progs.cuit = cuit; try { D0.apply(this, a) } finally { m.progs.cuit = v } };
  const O0 = s._ombres, L0 = s._lueurs;
  s._ombres = function (t) {
    O0.call(this, t); env(B[0], D); const mobiles = () => { const u = m.use('omb'); g.uniformMatrix4fv(u.uOmb, false, OL); g.uniform1f(u.uEch, this.cuit.ech); g.bindVertexArray(this.cuit.a); g.drawElements(g.TRIANGLES, (this.cuit.tri - this.cuit.fixe) * 3, this.cuit.type, this.cuit.fixe * 3 * this.cuit.oct) }, cartes = M => { g.useProgram(P.ombre.p); g.uniformMatrix4fv(P.ombre.u.uOmb, false, M); g.bindVertexArray(B[0].a); g.drawElementsInstanced(g.TRIANGLES, ni, g.UNSIGNED_SHORT, 0, R.n) };
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(true); g.disable(g.CULL_FACE); g.disable(g.BLEND); g.bindBufferBase(g.UNIFORM_BUFFER, 0, this.ubo); g.bindFramebuffer(g.FRAMEBUFFER, om.f); g.viewport(0, 0, no, no); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); cartes(OL); if (R.tel) mobiles();
    g.bindFramebuffer(g.FRAMEBUFFER, this.oD.f); g.viewport(0, 0, this.oD.n, this.oD.n); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 2); cartes(this.omb); g.disable(g.POLYGON_OFFSET_FILL); g.bindVertexArray(null)
  };
  s.apres = (vp, mod_, C, t, o) => {
    unites(true); g.enable(g.CULL_FACE); g.disable(g.CULL_FACE); let u = P.tapis.u; g.useProgram(P.tapis.p); commun(u, vp, mod_, C, o); g.uniform4fv(u.uL, s.P.subarray(pl, pl + 12)); g.uniform1f(u.uX, s.P[pl + 12]); g.uniform3f(u.uTab, n.table[0], n.table[1], 0); g.uniform1f(u.uLm, tap.j.lmax); g.uniform1f(u.uMotif, R.motif); g.uniform4fv(u.uEmp, R.emp); g.uniform4fv(u.uPorte, R.porte); g.bindVertexArray(ta); g.drawArrays(g.TRIANGLES, 0, oc.length);
    // du plus proche au plus lointain pour le plein, l'inverse pour les franges
    for (let i = 0; i < R.n; i++) { const k = i * 16; dist[i] = (D[k] - C[0]) ** 2 + (D[k + 1] - C[1]) ** 2 + (D[k + 2] - C[2]) ** 2 } for (let i = 0; i < R.n; i++) if (ordre[i] >= R.n) { for (let q = 0; q < NI; q++) ordre[q] = q; break } for (let i = 1; i < R.n; i++) { const k = ordre[i], v = dist[k]; let j = i - 1; while (j >= 0 && dist[ordre[j]] > v) { ordre[j + 1] = ordre[j]; j-- } ordre[j + 1] = k }
    for (let i = 0; i < R.n; i++) { const a = ordre[i] * 16, b = i * 16, c = (R.n - 1 - i) * 16; for (let k = 0; k < 16; k++) S[0][b + k] = S[1][c + k] = D[a + k] } env(B[1], S[0]); env(B[2], S[1]);
    u = P.carte.u; g.useProgram(P.carte.p); commun(u, vp, mod_, C, o); g.uniform1f(u.uVernis, R.vernis); g.uniform1i(u.uPasse, 0); g.bindVertexArray(B[1].a); g.drawElementsInstanced(g.TRIANGLES, ni, g.UNSIGNED_SHORT, 0, R.n);
    if (R.tel) { u = P.verre.u; g.useProgram(P.verre.p); commun(u, vp, mod_, C, o); g.uniform4fv(u.uL, s.P.subarray(tel, tel + 12)); g.uniform3f(u.uDim, n.telephone[0] - .034, n.telephone[1] - .034, n.telephone[2] / 2 + .0022); g.uniform1f(u.uAllume, R.ecran); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
    unites(false); cam[0] = C[0]; cam[1] = C[1]; cam[2] = C[2]
  };
  s._lueurs = function (vp, mod_, vue, o) { // après le ciel : les bords lissés se mélangent à tout ce qui est derrière
    unites(true); if (R.salle > .002) { const v = P.sol.u; g.useProgram(P.sol.p); commun(v, vp, mod_, cam, o); g.uniform3f(v.uTab, n.table[0], n.table[1], 0); g.uniform3fv(v.uLu, R.lampe); g.uniform3f(v.uLuC, 5.2 * R.disque, 4.1 * R.disque, 2.6 * R.disque); g.uniform1f(v.uPart, R.salle); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
    const u = P.carte.u; g.useProgram(P.carte.p); commun(u, vp, mod_, cam, o); g.uniform1f(u.uVernis, R.vernis); g.uniform1i(u.uPasse, 1); g.bindVertexArray(B[2].a); g.drawElementsInstanced(g.TRIANGLES, ni, g.UNSIGNED_SHORT, 0, R.n);
    if (R.rayon > .002) { const v = P.faisceau.u; g.useProgram(P.faisceau.p); commun(v, vp, mod_, cam, o); g.uniform3f(v.uDe, 0, n.table[0] + 1.72, n.table[1]); g.uniform3fv(v.uVers, R.vers); g.uniform1f(v.uForce, R.rayon); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
    g.bindVertexArray(null); unites(false); L0.call(this, vp, mod_, vue, o)
  };
  const l0 = s.liberer; s.liberer = function () { for (const b of B) { g.deleteVertexArray(b.a); g.deleteBuffer(b.b) } g.deleteVertexArray(ta); g.deleteBuffer(tb); g.deleteBuffer(vb); g.deleteBuffer(ib); g.deleteTexture(gr); g.deleteTexture(om.t); g.deleteFramebuffer(om.f); g.deleteSampler(cmp); g.deleteSampler(brut); l0.call(this) };
  return R
}
/** Tuile de 256 points, répétée : fibres du feutre (R, V), toile du papier (B). */
function* grain(g) {
  const n = 256, D = new Float32Array(n * n * 3), r = hasard(11), T = Float32Array.from({ length: 4096 }, r), b = (x, y, px, py, o) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const h = (a, c) => T[((a % px + px) % px) * 73 + ((c % py + py) % py) * 179 + o & 4095]; return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v) };
  for (let y = 0, k = 0; y < n; y++) { if (y % 128 === 127) yield; for (let x = 0; x < n; x++, k += 3) { const u = x / n, v = y / n, q = b(u * 8, v * 8, 8, 8, 5) * 1.6; D[k] = b(u * 96 + q * 6, v * 22, 96, 22, 11) * .5 + b(u * 24, v * 110 + q * 6, 24, 110, 47) * .5; D[k + 1] = b(u * 128, v * 128, 128, 128, 7) * .6 + b(u * 50 + q, v * 50, 50, 50, 91) * .4; D[k + 2] = b(u * 64, v * 64, 64, 64, 33) } } yield;
  const B = new Uint8Array(n * n * 4); for (let k = 0, q = 0; k < D.length; k += 3, q += 4) { B[q] = borne(.5 + (D[k] - .5) * 2.0) * 255; B[q + 1] = borne(.5 + (D[k + 1] - .5) * 1.7) * 255; B[q + 2] = D[k + 2] * 255; B[q + 3] = 255 }
  const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, B); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return t
}

// ------------------------------------------------------------------ les cartes et leurs trajets
const RANG = { A: 1, 7: 7, 8: 8, 9: 9, 10: 10, V: 11, D: 12, R: 13 }, id = n => 'cdhs'.indexOf(n.slice(-1)) * 13 + (RANG[n.slice(0, -1)] || +n.slice(0, -1)) - 1; // trèfle, carreau, cœur, pique ; puis cavaliers 52-55, atouts 56-76, Excuse 77
const QUI = [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0, 0, 1, 1, 2, 2, 3, 3, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3]; // trois cartes à chacun, puis deux, puis trois : Sud, Ouest, Nord, Est
const inverse = y => .5 - Math.sin(Math.asin(1 - 2 * y) / 3), quand = (i, a, b, j) => i + .26 + .48 * inverse((j - .5) / Math.abs(b - a)); // âge où le compteur change pour la j-ième fois
const SE = .8, SS = .156;                                                // part du trajet où une carte franchit la fente d'un étui, à l'entrée et à la sortie
/** Trajet d'une pose A à une pose B, u de 0 à 1 : montée, vol, contact à l'instant b, glissade freinée par le feutre. z : fin du déplacement à plat, quand la carte passe un bord puis descend dans sa gorge. */
function vol(A, B, u, o, R) {
  const d0 = o.d0, d1 = o.d1, w = borne((u - d0) / (1 - d0 - d1)), a = o.a, b = o.b, n = 1 - a / 2 - (1 - b) / 2, h = o.z ? lisse(0, o.z, w) : (w < a ? w * w / (2 * a) : w < b || b > .999 ? w - a / 2 : w - a / 2 - (w - b) * (w - b) / (2 * (1 - b))) / n, s = borne(w / b), j = o.z ? Math.min(1, s / o.z / 1.04) : s, e = j * j * (3 - 2 * j), v = Math.pow(j, .85), arc = 16 * v * v * (1 - v) * (1 - v), q = lisse(.04, .92, j), z = lisse(.12, .86, j), c = Math.sin(Math.PI * s);
  R.x = lerp(A.x, B.x, h) + o.dx * c; R.y = lerp(A.y, B.y, e) + o.h * arc; R.z = lerp(A.z, B.z, h) + o.dz * c; R.a = lerp(A.a, B.a, q) + o.t * c * (1 - s) * 1.6; R.i = lerp(A.i, B.i, q); R.r = lerp(A.r, B.r, q); R.f = lerp(A.f, B.f, z); R.l = lerp(A.l, B.l, e); R.kx = o.kx * c; R.ky = o.ky * c; R.sol = lerp(A.sol, B.sol, s > .98 ? 1 : 0) * (s < .02 || s > .98 ? 1 : 0);
  if (o.mA) { const k = o.mA * lisse(0, .30, u) * (1 - lisse(.34, .85, u)); R.x += A.hx * k; R.y += A.hy * k; R.z += A.hz * k } if (o.mB) { const k = o.mB * lisse(.05, .5, u) * (1 - lisse(.62, 1, u)); R.x += B.hx * k; R.y += B.hy * k; R.z += B.hz * k } return R
}
const VOL = { h: .4, a: .16, b: .74, d0: 0, d1: 0, dx: 0, dz: 0, t: 0, kx: 0, ky: 0, mA: 0, mB: 0, z: 0 }, copie = (R, B) => { R.x = B.x; R.y = B.y; R.z = B.z; R.a = B.a; R.i = B.i; R.r = B.r; R.f = B.f; R.l = B.l; R.kx = B.kx; R.ky = B.ky; R.sol = B.sol; return R };
const met = (P, x, y, z, a, i, r, f, l, sol = 0) => { P.x = x; P.y = y; P.z = z; P.a = a; P.i = i; P.r = r; P.f = f; P.l = l; P.sol = sol; P.kx = P.ky = P.hx = P.hz = 0; P.hy = 1; P.cache = 0; P.anneau = -1; return P };
const POSE_ = (x, y, z, a, i, r, f, l, sol = 0) => ({ x, y, z, a, i, r, f, l, kx: 0, ky: 0, sol, hx: 0, hy: 1, hz: 0, cache: 0, anneau: -1 });
/** Une carte : ses trajets dans l'ordre du temps, et le dessin qu'elle porte (il ne change que face cachée). */
class Carte { constructor(c, B) { this.c = c; this.debut = this.fin = B; this.S = []; this.noms = []; this.k = 0 }
  va(t0, t1, B, o) { this.S.push({ t0, t1, A: (o && o.de) || this.fin, B, o: { ...VOL, ...o } }); this.fin = B; return this }
  nom(t, i) { this.noms.push(t, i); return this }
  porte(t) { const L = this.noms; let i = L[1]; for (let k = 2; k < L.length && t >= L[k]; k += 2) i = L[k + 1]; return i }
  ou(t, R) { const S = this.S; let k = this.k; while (k > 0 && t < S[k - 1].t0) k--; while (k < S.length && t >= S[k].t0) k++; this.k = k; if (!k) { R.cache = this.debut.cache; R.anneau = this.debut.anneau; return copie(R, this.debut) } const q = S[k - 1]; if (t >= q.t1) { R.cache = q.B.cache; R.anneau = q.B.anneau; return copie(R, q.B) } R.cache = 0; R.anneau = -1; return vol(q.A, q.B, (t - q.t0) / (q.t1 - q.t0), q.o, R) } }

// ------------------------------------------------------------------ la table et ses places
function lieux(n) {
  const [Y, Z] = n.table, al = hasard(41), L = { Y, Z }, de = (l, k) => (al() - .5) * k * l;
  /** À plat : k = rang dans la pile, f = 180 face cachée ; net : sans le léger désordre de la main. */
  L.plat = (x, z, k = 0, a = 0, f = 0, l = LC, net = 0) => POSE_(x + (net ? 0 : de(l, .022)), Y + (k + .5) * EP * l, Z + z + (net ? 0 : de(l, .022)), a + (net ? 0 : de(1, 1.5)), -90, 0, f, l, 1);
  /** En cascade : la m-ième carte s'appuie sur la précédente, son bord avant sur le feutre. */
  L.tuile = (x, z, m, pas, f = 0, l = LC) => { const p = L.plat(x, z + m * pas, 0, 0, f, l), s = m ? EP * l / pas : 0, h = H * l / 2; p.i = -90 + Math.asin(s) / RAD; p.y = Y + EP * l * .5 + h * s; p.z -= h * (Math.sqrt(1 - s * s) - 1); p.a *= .5; return p };
  /** Dans un porte-cartes : j = Sud, Ouest, Nord, Est ; g = angle dans l'éventail ; q = avant ou arrière dans la gorge. dos : vue de la table, la carte garde le dos vers nous. */
  L.main = (j, g, q, l = LC, haut = 0, P = POSE_(0, 0, 0, 0, 0, 0, 0, l)) => { const [px, py, pz] = n.gorge[j], [cap, inc] = n.cap[j], A = n.arc[j], r = A + H * l / 2 + .003 + haut, X = r * Math.sin(g * RAD), y = r * Math.cos(g * RAD) - A, z = q * EP * l * 1.12, ci = Math.cos(inc * RAD), si = Math.sin(inc * RAD), ca = Math.cos(cap * RAD), sa = Math.sin(cap * RAD), b = y * ci - z * si, c = y * si + z * ci, hx = Math.sin(g * RAD), hy = Math.cos(g * RAD); if (j) met(P, px + X * ca + c * sa, py + b, pz - X * sa + c * ca, cap - 180, -inc, g, 180, l); else met(P, px + X, py + b, pz + c, cap, inc, -g, 0, l); P.hx = hx * ca + hy * si * sa; P.hy = hy * ci; P.hz = -hx * sa + hy * si * ca; return P };
  /** Debout dans un étui, derrière sa fente. */
  L.etui = (e, k = 0, f = 0) => { const [x, y, z, r] = n.etuis[e], p = POSE_(x + Math.sin(r * RAD) * (k - .5) * .05, y + .03 + H * LC / 2 + .004, z + Math.cos(r * RAD) * (k - .5) * .05, r, 0, 0, f, LC); p.cache = 1; return p };
  /** Anneau du tarot : deux demi-cercles et deux droites, haut des cartes vers le centre, chacune posée sur la précédente. */
  const R0 = .85, D0 = .90, TOUR = 2 * Math.PI * R0 + 4 * D0, DEP = -.90 - 1.97; L.pas = TOUR / 78;
  L.anneau = (k, th, P) => { let s = mod(DEP + k * L.pas, TOUR), x, z, a; // s = 0 au milieu du bord sud, on tourne vers l'est
    if (s < D0) { x = s; z = R0; a = 0 } else if (s < D0 + Math.PI * R0) { const b = (s - D0) / R0; x = D0 + R0 * Math.sin(b); z = R0 * Math.cos(b); a = b / RAD } else if (s < 3 * D0 + Math.PI * R0) { x = D0 - (s - D0 - Math.PI * R0); z = -R0; a = 180 } else if (s < 3 * D0 + 2 * Math.PI * R0) { const b = (s - 3 * D0 - Math.PI * R0) / R0 + Math.PI; x = -D0 + R0 * Math.sin(b); z = R0 * Math.cos(b); a = b / RAD } else { x = s - TOUR; z = R0; a = 360 }
    const c = Math.cos(th * RAD), q = Math.sin(th * RAD), w = LC / 2; P.x = x + Math.cos(a * RAD) * w * (1 - c); P.z = Z + z - Math.sin(a * RAD) * w * (1 - c); P.y = Y + w * q + EP * LC * .5 * Math.abs(c) + .0004; P.a = a; P.i = -90; P.r = 0; P.f = th; P.l = LC; P.kx = P.ky = 0; return P };
  L.beta = Math.asin(EP * LC / L.pas) / RAD; return L
}

// ------------------------------------------------------------------ le récit : une position par âge
function recit(n, L) {
  const C = [], al = hasard(97), mele = T => { T = [...T]; for (let i = T.length - 1; i > 0; i--) { const j = Math.floor(al() * (i + 1)); [T[i], T[j]] = [T[j], T[i]] } return T }, bas = x => x % 13 >= 1 && x % 13 <= 5; let t;
  // 0 — Solitaire. Sept colonnes, un talon de vingt-quatre. Les 2 à 6 : trois colonnes entières, le dessous des autres et celui du talon.
  const VUES = ['5h', '3c', 'Rs', '6d', 'Dh', '10c', 'Vd'].map(id), B = mele([...Array(52).keys()].filter(x => bas(x) && !VUES.includes(x))), G = mele([...Array(52).keys()].filter(x => !bas(x) && !VUES.includes(x))), PC = .49, colonnes = [], bases = [1, 2, 2, 4, 2, 2, 2]; let c = 0;
  for (let j = 0; j < 7; j++) { colonnes.push([]); for (let i = 0; i <= j; i++) { const v = i === j, x = v ? VUES[j] : i < bases[j] ? B.pop() : G.pop(), k = new Carte(c, L.tuile((j - 3) * PC, -.22, i, .128, v ? 0 : 180)); k.nom(0, x); k.bas = bas(x); k.rang = j - i; C.push(k); colonnes[j].push(k); c++ } }
  for (let i = 0; i < 24; i++) { const x = i < 5 ? B.pop() : G.pop(), p = L.plat(-3 * PC + i * .0016, -.90 - i * .0010, i, 0, 180), k = new Carte(c, p); k.nom(0, x); k.bas = bas(x); k.rang = 23 - i; k.talon = 1; C.push(k); c++ }
  for (; c < N; c++) { const k = new Carte(c, L.etui(c % 2, (c * .37) % 1)); k.nom(0, 0); C.push(k) }
  // 0 → 1 : les hautes se rassemblent devant nous, on mélange, on donne par trois, deux, une retournée, puis le reste ; les basses rentrent aux étuis
  const J = n.jeu.map(id), PQ = [0, .80], hautes = C.slice(0, 52).filter(k => !k.bas).sort((a, b) => (a.talon || 0) - (b.talon || 0) || a.rang - b.rang || a.c - b.c), basses = C.slice(0, 52).filter(k => k.bas).sort((a, b) => (a.talon || 0) - (b.talon || 0) || (a.fin.f ? 1 : 0) - (b.fin.f ? 1 : 0) || a.rang - b.rang || a.c - b.c);
  hautes.forEach((k, i) => { t = .02 + i * .0078; k.va(t, t + .17, L.plat(PQ[0], PQ[1], i, 0, 180), { h: .34, b: .86, t: 14 * (i % 2 ? 1 : -1), kx: .35 }) });
  basses.forEach((k, i) => { const e = k.fin.x < 0 ? 0 : 1, d = .28, T = quand(0, 52, 32, i + 1); k.va(T - SE * d, T + (1 - SE) * d, L.etui(e, i / 20, k.fin.f), { h: .42, b: .92, d1: .26, mB: .62, ky: .3 }) });
  // le mélange à l'américaine : deux moitiés côte à côte, qui tombent carte après carte l'une dans l'autre
  const paquet = (x, z, k, o = {}) => ({ ...L.plat(x, z, k, 0, 180, LC, 1), ...o }), ep = EP * LC; hautes.forEach((k, i) => {
    const d = i > 15, g = d ? 1 : -1, m = d ? i - 16 : i, v = 2 * m + (d ? 1 : 0), T0 = .440 + (d ? .004 : 0), T1 = .480 + v * .0012, X = g * (LC / 2 + .012); const A = paquet(X, PQ[1], m, { a: g * -7, f: 180 + g * 13, sol: 0 }); A.y += LC / 2 * Math.sin(13 * RAD) + .004; A.kx = -.9 * g * 0;
    k.va(T0, T0 + .034, A, { h: .05, b: 1, a: .3, t: 0 }).va(T1, T1 + .020, paquet(g * (LC / 2 - .07), PQ[1], v, { a: g * -7, f: 180 + g * 2.5 }), { h: .03, b: 1, a: .3 }).va(.538 + (31 - v) * .0002, .562, paquet(PQ[0], PQ[1], v), { h: 0, b: .9, a: .3 }); k.nom(.50, J[31 - v]); k.donne = 31 - v });
  const paq = hautes.sort((a, b) => a.donne - b.donne), FORT = { n: [6, 7, 8, 10, 11, 12, 9, 0], a: [6, 7, 11, 12, 9, 0, 8, 10] }, cle = x => { const s = x / 13 | 0, r = x % 13; return s === 2 ? FORT.a.indexOf(r) : 10 + s * 10 + FORT.n.indexOf(r) };
  const M = [0, 1, 2, 3].map(j => paq.filter(k => QUI[k.donne] === j).sort((a, b) => cle(J[a.donne]) - cle(J[b.donne]))); M.forEach((m, j) => m.forEach((k, i) => { k.j = j; k.q = i; k.main = L.main(j, (i - 3.5) * (j ? 4.8 : 5.5), i - 3.5) }));
  t = .564; paq.forEach((k, d) => { const q = QUI[d]; if (d && QUI[d - 1] !== q) t += .0198; k.va(t, t + .12, k.main, { h: q ? .34 : .30, b: 1, a: .2, d0: 0, mB: q ? .30 : .52, z: q ? 0 : .74, t: [0, -16, 0, 16][q], ky: .5, dx: [0, 0, .12, 0][q] }); t += .0030 });
  // 1 → 2 → 3 : les cartes s'éteignent, sauf une ; puis celles de l'Ouest s'allument
  const conseil = M[0].find(k => J[k.donne] === id('Vh')), noir = [...M[2], ...M[3], ...M[1], ...[0, 7, 1, 6, 5, 4, 3, 2].map(i => M[0][i])].filter(k => k !== conseil); noir.forEach((k, i) => k.off = quand(1, 32, 1, i + 1)); conseil.off = quand(2, 1, 8, 1); M[1].forEach((k, i) => k.on = quand(2, 1, 8, Math.max(1, i))); conseil.conseil = 1;
  // 3 → 4 : chacun joue. L'Ouest perd ses sept autres cartes de vue, les trois autres joueurs ajoutent la leur : 8, 7, 6, 5, 4.
  const joue = [conseil, M[1].find(k => J[k.donne] === id('7h')), M[2].find(k => J[k.donne] === id('Ah')), M[3].find(k => J[k.donne] === id('8h'))], PLI = [[0, .350, 0], [-.462, .01, 90], [.005, -.345, 0], [.462, -.01, -90]];
  M.forEach((m, j) => { if (j === 1) return; m.filter(k => !joue.includes(k)).forEach((k, i) => { const e = j === 3 ? 1 : j === 2 ? i % 2 : i < 4 ? 0 : 1; t = 3.03 + i * .022 + (j === 0 ? .06 : 0); k.va(t, t + .30, L.etui(e, i / 8, j ? 180 : 0), { h: .32, b: .92, d0: .14, d1: .26, mA: j ? .34 : .52, mB: .62 }) }) });
  const tq = i => quand(3, 8, 4, i); joue.forEach((k, j) => { const [x, z, a] = PLI[j], T = [tq(2), 3.10, tq(3), tq(4)][j], p = L.plat(x, z, [1, 0, 2, 3][j] * 1.0, 0, 0); if (j) { p.i = 90; p.f = 180; p.a = j === 2 ? 0 : a; } if (j === 1) p.y += 0; k.va(T - .02, T + .19, p, { h: .22, b: .76, d0: .10, mA: j ? .34 : .52, ky: .35 }); if (j !== 1) k.on4 = T; k.pli = 1 });
  M[1].filter(k => !joue.includes(k)).forEach((k, i) => { const T0 = tq([1, 2, 2, 3, 3, 4, 4][i]), T = T0 + (i % 2 ? .006 : -.006), d = .26; k.va(T - SE * d + .1, T + (1 - SE) * d + .1, L.etui(0, i / 8, 180), { h: .30, b: .92, d0: .12, d1: .26, mA: .34, mB: .62 }); k.off4 = T0 });
  // 4 → 5 — Pyramide : le pli en fait le sommet, vingt-quatre cartes arrivent rang par rang
  const PY = 'Vh Ah 7h 8h'.split(' ').map(id), RANGS = [['Vh'], ['Ah', '7h'], ['8h', 'Rc', '3s'], ['10d', '5c', 'Ds', '2h'], ['Ac', '9d', '4h', 'Vs', '8c'], ['6s', 'Rh', '2c', 'Dd', '7d', '10s'], ['9s', '4d', 'Rd', '7c', '6h', 'Dc', 'Ad']], pyr = (r, j) => L.tuile((j - r / 2) * .50, -.865, r, .286, 0), libres = C.filter(k => k.fin.cache); let nb = 0; const pyramide = [];
  RANGS.forEach((R, r) => R.forEach((nom, j) => { const x = id(nom), o = PY.indexOf(x), B = pyr(r, j); let k; if (o >= 0) { k = joue.find(q => J[q.donne] === x); const A = k.fin, de = A.f ? { ...A, a: A.a + 180, i: -90, f: 0, r: 0 } : A; if (de.a > 180) de.a -= 360; k.va(4.03 + o * .03, 4.27 + o * .03, B, { de, h: .30, b: .84, ky: .3 }) }
    else { nb++; const e = B.x < 0 ? 0 : B.x > .01 ? 1 : nb % 2, i = libres.findIndex(q => q.fin.x < 0 === (e === 0)); k = libres.splice(i < 0 ? 0 : i, 1)[0]; const d = .28, T = quand(4, 4, 28, nb), s = k.fin.x < 0 ? 0 : 1; k.nom(4, x); k.va(T - SS * d, T + (1 - SS) * d, B, { de: { ...L.etui(s, .5, 0), cache: 0 }, h: .26, b: .80, d0: .20, mA: .62, ky: .4, t: s ? -12 : 12 }) } k.pr = r; k.pj = j; pyramide.push(k) }));
  // 5 → 6 — Tarot : la pyramide se referme en un paquet qui fait le tour de l'anneau ; cinquante cartes sortent des étuis et le ferment
  const an = (k, th) => { const p = POSE_(0, 0, 0, 0, 0, 0, 0, LC, 1); L.anneau(k, th, p); p.anneau = k; return p }, ORDRE = [...Array(13).keys()].flatMap(i => i === 10 ? [i, 52] : [i]).concat([...Array(22).keys()].map(i => 56 + i), [...Array(13).keys()].flatMap(i => i === 10 ? [i + 13, 53] : [i + 13]), [...Array(13).keys()].flatMap(i => i === 10 ? [i + 39, 55] : [i + 39]), [...Array(13).keys()].flatMap(i => i === 10 ? [i + 26, 54] : [i + 26])), RG = new Array(78);
  pyramide.reverse().forEach((k, i) => { t = 5.02 + i * .0058; const D = an(0, 0), P = { ...D, y: L.Y + (i + .5) * ep, f: 180, anneau: -1 }; k.va(t, t + .13, P, { h: .24, b: .88, a: .2, t: 10 }); k.nom(5.27, ORDRE[i]); const T = 5.30 + .0066 * i; if (i) k.tour = [5.30, T, i]; k.va(T, T + .075, an(i, L.beta), { de: { ...an(i, 0), y: L.Y + ep * .5, f: 180, anneau: -1 }, h: .16, b: 1, a: .3, kx: .5 }); RG[i] = k });
  for (let i = 28; i < 78; i++) { const B = an(i, L.beta), e = B.x < -.02 ? 0 : 1, d = .27, T = quand(5, 28, 78, i - 27); let q = libres.findIndex(k => k.fin.x < 0 === (e === 0)); const k = libres.splice(q < 0 ? 0 : q, 1)[0], s = k.fin.x < 0 ? 0 : 1, A = { ...L.etui(s, .5, 0), cache: 0 }; while (A.a < B.a - 180) A.a += 360; k.nom(5, ORDRE[i]); k.va(T - SS * d, T + (1 - SS) * d, B, { de: A, h: .24, b: .84, d0: .20, mA: .62, ky: .4 }); RG[i] = k }
  // 6 → 7 — Spider : l'anneau se retourne comme des dominos, cinquante-quatre cartes vont aux colonnes, le reste au talon
  const PS = .43, col = d => d % 10, rg = d => d / 10 | 0, spi = [], deux = mele([...Array(52).keys(), ...Array(52).keys()]), vues7 = 'Rc 5d Ah 9s 6c Vs 10h 8d 3c 7h'.split(' ').map(id), TAL = (p, i) => L.plat(.42 + p * .335, .87, i, 0, 180); vues7.forEach((x, c) => { const i = c < 4 ? 50 + c : 40 + c, o = deux.findIndex((y, q) => y === x && (q < 44 || q > 53)); if (o >= 0) [deux[i], deux[o]] = [deux[o], deux[i]] }); RG.forEach((k, i) => {
    let A = an(i, 180 - L.beta); A.anneau = -1; const v = i >= 44 && i < 54, x = deux[i]; while (A.a > 180) A.a -= 360; if (i < 54) { t = 6.31 + i * .0082; k.va(t, t + .145, L.tuile((col(i) - 4.5) * PS, -.63, rg(i), .150, v ? 0 : 180), { de: A, h: .30, b: .80, ky: .3, t: 10, retour: v }) } else { const m = i - 54, p = m < 4 ? 2 : 3 + ((m - 4) / 10 | 0), r = m < 4 ? m : (m - 4) % 10; t = 6.755 + m * .0038; k.va(t, t + .13, TAL(p, r), { de: A, h: .22, b: .84 }) } k.nom(6.32, x) });
  libres.slice(0, 26).forEach((k, m) => { const p = m < 20 ? m / 10 | 0 : 2, r = m < 20 ? m % 10 : m - 16, T = quand(6, 78, 104, m + 1), d = m < 20 ? .27 : .34, s = k.fin.x < 0 ? 0 : 1; k.nom(6, deux[78 + m]); k.va(T - SS * d, T + (1 - SS) * d, TAL(p, r), { de: { ...L.etui(s, .5, 180), cache: 0 }, h: .26, b: .84, d0: .20, mA: .62, ky: .3 }); RG.push(k) });
  // 7 → 8 : tout se rassemble en deux paquets
  let dernier; const fin_ = [0, 0], ord = [...RG.slice(0, 54)].reverse().concat(RG.slice(54).sort((a, b) => b.fin.y - a.fin.y)); ord.forEach((k, i) => { const p = i < 54 ? i % 2 : (i % 2), z = fin_[p]++; t = 7.05 + i * .0066; k.va(t, t + .17, L.plat(p ? .28 : -.28, .06, z * .55, p ? -5 : 5, 180, LC, 1), { h: .26, b: .86, t: 8 }); if (i === 103) dernier = k });
  for (const k of paq) k.carte = J[k.donne];
  // au repos, la table joue : un coup part, se pose, puis s'annule. Temps en secondes depuis l'arrivée à l'étape. n, ce qui s'entend : 1 la carte se retourne, 2 elle touche le tapis à l'aller, 4 au retour.
  const coup = (e, k, B, t0, d, t1, T, o) => { (k.coups ??= [])[e] = { B, t0, d, t1, T, o: { ...VOL, h: .22, b: .80, ...o }, or: o && o.or || 0, n: o && o.n || 6, u: 0 } }, face = p => ({ ...p, f: 0 }), dessus = (p, y) => ({ ...p, y: p.y + y });
  const c0 = colonnes, tal = C.find(k => k.talon && k.rang === 0), kl = (j, i) => L.tuile((j - 3) * PC, -.22, i, .128, 0);
  coup(0, tal, L.plat(-2 * PC, -.90, 0, 0, 0), 1.1, .8, 13.3, 16, { h: .30, n: 1 }); coup(0, c0[4][4], kl(2, 3), 2.1, .85, 12.1, 16); coup(0, c0[4][3], face(c0[4][3].debut), 2.9, .55, 11.6, 16, { h: .30, n: 1 }); coup(0, c0[5][5], kl(6, 7), 6.2, .85, 10.8, 16); coup(0, c0[5][4], face(c0[5][4].debut), 7.1, .55, 10.3, 16, { h: .30, n: 1 }); // dame rouge sur roi noir, dix noir sur valet rouge
  const pose5 = k => { for (const q of k.S) if (q.t1 < 5) k.p5 = q.B; return k.p5 }, bas5 = pyramide.filter(k => k.pr === 6).sort((a, b) => a.pj - b.pj), leve = (i, dx, t0) => { const p = pose5(bas5[i]); coup(5, bas5[i], { ...p, x: p.x + dx, y: p.y + .30, z: p.z + .05, i: -62, r: -dx * 90 }, t0, .75, t0 + 2.1, 12.6, { h: 0, b: .95, or: .5, n: 4 }) }; leve(3, .045, 1.2); leve(4, -.045, 1.32); leve(5, .045, 4.2); leve(6, -.045, 4.32); leve(2, 0, 7.2); leve(0, .045, 9.9); leve(1, -.045, 10.0);
  const col7 = (c, r) => L.tuile((c - 4.5) * PS, -.63, r, .150, 0), sp = (c, r) => RG[r * 10 + c]; coup(7, sp(7, 4), col7(3, 6), 2.6, .9, 12.5, 15); coup(7, sp(7, 3), face(sp(7, 3).S.find(q => q.t0 > 6.3 && q.t0 < 7).B), 3.6, .55, 11.9, 15, { h: .30, n: 1 }); coup(7, sp(9, 4), col7(3, 7), 5.4, .9, 10.9, 15); coup(7, sp(9, 3), face(sp(9, 3).S.find(q => q.t0 > 6.3 && q.t0 < 7).B), 6.4, .55, 10.3, 15, { h: .30, n: 1 }); // huit sur neuf, sept sur huit
  dernier.nom(7.9, id('As')); coup(8, dernier, { ...dernier.fin, y: L.Y + .72, z: L.Z + .16, a: 0, i: -24, f: 0 }, 1.6, 1.5, 6.6, 12, { h: 0, b: 1, a: .4, n: 5 });
  return { C, M, conseil, RG, pyramide, joue }
}

// ------------------------------------------------------------------ la galerie : une donne de belote en boucle
// Sud prend à cœur, deux plis réguliers, les cartes reviennent en soleil, on mélange, on redonne. Les mains tiennent dans leurs porte-cartes.
const TG = 26.4, LG = .80, INC = 28, PQT = 0, MAIN = 1, VUE = 2, PLI_ = 3, TAS = 4, TOURNE = 5, SITE = [[0, -.40, 3], [-.90, .03, -4], [0, .36, -3], [.90, -.01, 5]];
function galerie(n, R) {
  const F = { n: ['7', '8', '9', 'V', 'D', 'R', '10', 'A'], a: ['7', '8', 'D', 'R', '10', 'A', '9', 'V'] }, C = n.jeu.map((nom, k) => ({ nom, k, x: id(nom), j: QUI[k], c: nom.slice(-1), r: nom.slice(0, -1), pas: [], w: 0, fa: 0, fb: 0, or: 0, o: 0, tas: 0, sort: null, gagne: null })), par = nom => C.find(c => c.nom === nom);
  const va = (c, t, d, l, o) => c.pas.push({ t, d, l, de: c.pas.length ? c.pas[c.pas.length - 1].l : PQT, o: { ...VOL, a: .25, b: 1, ...o } });
  const don = (k, t, d) => { const c = C[k]; va(c, t, d, MAIN, { h: c.j ? .42 : .34, t: [0, -14, 0, 14][c.j], mB: c.j ? .32 : .62, z: c.j ? 0 : .72, ky: .45 }); c.va = [t + d * .35, t + d * .95] };
  for (let k = 0; k < 12; k++) don(k, .15 + k * .085 + .05 * (k / 3 | 0), .60); for (let k = 12; k < 20; k++) don(k, 1.42 + (k - 12) * .085 + .05 * ((k - 12) / 2 | 0), .60);
  va(C[20], 2.35, .6, VUE, { h: .12 }); va(C[20], 3.35, .62, MAIN, { h: .30, mB: .62, z: .72 }); C[20].va = [3.5, 3.95]; for (let k = 21; k < 32; k++) don(k, 3.62 + (k - 21) * .08 + .04 * ((k - 20) / 3 | 0), .60);
  const pli = (n, S, t0, gagne, fin) => S.forEach(([nom, dt], o) => { const c = par(nom), t = t0 + dt; c.o = o; c.tas = n; va(c, t, .80, PLI_, { h: c.j ? .26 : .42, t: c.j ? 10 : -6, mA: c.j === 2 ? .20 : .46, ky: .35 }); va(c, fin + .05 * (3 - o), .78, TAS, { h: .25, a: .2, b: .82 }); c.sort = [t + .12, t + .5]; if (nom === gagne) c.gagne = [t0 + S[3][1] + .82, fin] });
  pli(0, [['As', 0], ['9s', .95], ['10s', 1.8], ['8h', 2.75]], 5.95, '8h', 10.85); pli(1, [['Ac', 0], ['9h', .95], ['7c', 2.0], ['10c', 2.8]], 12.0, '9h', 16.9);
  for (const c of C) { const f = 31 - c.k, t = 18.1 + (31 - (f % 2 ? 16 + (f - 1) / 2 : f / 2)) * .052; c.f = f; c.r0 = f % 2 ? 16 + (f - 1) / 2 : f / 2; c.g = 31 - c.r0; va(c, t, .74, TOURNE, { h: c.sort ? .5 : [.25, .05, -.12, .05][c.j], t: -10, mA: c.sort ? 0 : c.j === 2 ? .16 : .36 }); if (!c.sort) c.sort = [t + .1, t + .4] } // l'ordre de rentrée est celui qu'un mélange parfait remet dans l'ordre de la donne
  const ordre = (S, at) => [...S].sort((a, b) => ((b.c === at) - (a.c === at)) || 'cdhs'.indexOf(a.c) - 'cdhs'.indexOf(b.c) || (a.c === at ? F.a.indexOf(a.r) - F.a.indexOf(b.r) : F.n.indexOf(a.r) - F.n.indexOf(b.r)));
  const M = [0, 1, 2, 3].map(j => { const S = C.filter(c => c.j === j); return { L: S, A: j ? S : ordre(S, ''), B: j ? S : ordre(S, 'h'), pas: j ? 4.9 : 5.8, n: 0, o: 1, s: 0, touche: -9 } });
  for (const c of C) R.C.find(K => K.c < 52 && !K.bas && K.porte(0) === c.x).g = c; return { C, M }
}
/** Une carte hésite et se soulève un peu dans la main j, puis se repose. */
const hesite = (j, i, t) => { const x = t / 3.1 + j * .37, k = Math.floor(x), u = (x - k) * 2.1; return u >= 1 || Math.floor(8 * mod(Math.sin(k * 12.9898 + j * 4.7) * 43758.5453, 1)) !== i ? 0 : Math.sin(Math.PI * u) ** 2 };
/** Place l d'une carte de la galerie, à l'instant t de la boucle ; h : temps qui passe. */
function poseG(G, L, c, l, t, h, P) {
  const Y = L.Y, Z = L.Z, ep = EP * LG * .62;
  if (l === MAIN) { const m = G.M[c.j], f = lerp(c.fa, c.fb, m.s), g = (f - (m.n - 1) / 2) * m.pas * m.o; return L.main(c.j, g, f - 3.5, LG, .17 * H * LG * Math.sin(Math.PI * borne((h - m.touche - f * .06) / .45)) + .055 * hesite(c.j, Math.round(f), h) * (m.n > 5 ? 1 : 0), P) }
  if (l === PLI_) { const [x, y, r] = SITE[c.j], I = (INC - 90) * RAD, ci = Math.cos(I), si = Math.sin(I), v = y * H * LG * 1.05, w = .03 * c.o + .05 * c.or + .008 * Math.sin(h * 1.3 + c.j); return met(P, x * LG * 1.05, Y + .52 + v * ci - w * si, Z + .26 + v * si + w * ci, 0, INC - 90, r, 0, LG * (1 + .07 * c.or)) }
  if (l === TAS) return met(P, (c.tas ? -1.42 : 1.42) + .012 * Math.sin(c.k * 7), Y + (c.o + .5) * EP * LG, Z + .60 + .012 * Math.cos(c.k * 5), (c.tas ? 14 : -14) + 2 * Math.sin(c.k * 3), -90, 0, 180, LG, 1);
  if (l === VUE) return met(P, 0, Y + .72, Z + .18, 0, -28, 0, 0, LG);
  if (l === PQT) return met(P, 0, Y + ep * (c.f + .5), Z, 0, -90, 0, 180, LG, 1);
  // le soleil, qui se referme et se retourne ; deux moitiés s'entrelacent ; le paquet redescend
  const ouv = 1 - lisse(21.25, 21.95, t), tour = lisse(21.75, 22.45, t), coupe = lisse(22.3, 22.85, t), bas = lisse(25.0, 25.85, t), R = .89, g = c.g - 15.5, c17 = Math.cos(17 * RAD), s17 = Math.sin(17 * RAD), By = lerp(Y + .88, Y + ep * 16, bas), Bz = lerp(Z + .42, Z, bas);
  if (coupe <= 0) {
    const w = g * 5.2 * ouv, a = w * RAD, on = tour > 0 ? 0 : .10 * Math.sin(Math.PI * borne((t - 20.35 - c.g * .014) / .42)), i = lerp(-17, -28, tour), f = 180 * tour, ci = Math.cos(i * RAD), si = Math.sin(i * RAD), q = g * EP * LG * .9, x = (R + on) * Math.sin(a) + Math.sin(f * RAD) * q, v = (R + on) * Math.cos(a) - R, d = Math.cos(f * RAD) * q;
    return met(P, x, lerp(Y + .24 + R * c17, By, tour) + v * ci - d * si, lerp(Z + .5 - R * s17, Bz, tour) + v * si + d * ci, 0, i, -w, f, LG)
  }
  const a = 22.95 + 1.45 * c.f / 31, d = lisse(a, a + .36, t), dr = c.r0 >= 16, o = coupe * (1 - d), k = dr ? 1 : -1, b = 62 * (1 - bas) * RAD, v = (lerp(lerp(c.r0, dr ? c.r0 - 16 : c.r0, coupe), c.f, d) - 15.5) * lerp(EP * LG * .9, ep, bas) + .15 * o + .055 * Math.sin(Math.PI * d);
  return met(P, k * .56 * o, By + v * Math.cos(b), Bz + v * Math.sin(b), 0, -90 + 62 * (1 - bas), 0, 180 - k * 17 * o, LG)
}
/** Où en est chaque main : cartes déjà arrivées, encore là, rang de chacune. */
function mainsG(G, t, h) {
  for (let j = 0; j < 4; j++) { const m = G.M[j]; let n = 0; for (const c of m.L) { c.w = lisse(c.va[0], c.va[1], t) * (1 - lisse(c.sort[0], c.sort[1], t)); n += c.w } let a = 0; for (const c of m.A) { c.fa = a; a += c.w } a = 0; for (const c of m.B) { c.fb = a; a += c.w } m.n = n; if (m.touche === true) m.touche = h; if (!j) { m.o = 1 - .97 * lisse(4.55, 4.85, t) * (1 - lisse(4.9, 5.45, t)) + .10 * Math.sin(borne((t - 5.3) / .7) * Math.PI) * lisse(5.3, 5.35, t); m.s = lisse(4.8, 4.92, t) } } // l'atout choisi, notre main se referme, se range et se rouvre
}
const GA = POSE_(0, 0, 0, 0, 0, 0, 0, LG), GB = POSE_(0, 0, 0, 0, 0, 0, 0, LG);
function carteG(G, L, c, t, h, P) {
  c.or = c.gagne ? lisse(c.gagne[0], c.gagne[0] + .35, t) * (1 - lisse(c.gagne[1] - .1, c.gagne[1] + .2, t)) : 0; let p = null; for (const q of c.pas) if (t >= q.t) p = q;
  if (!p) return poseG(G, L, c, PQT, t, h, P); if (t >= p.t + p.d) return poseG(G, L, c, p.l, t, h, P); P.anneau = -1; P.cache = 0; return vol(poseG(G, L, c, p.de, t, h, GA), poseG(G, L, c, p.l, t, h, GB), (t - p.t) / p.d, p.o, P)
}
/** Le visiteur touche la scène : la main la plus proche frémit, carte après carte. */
export function agir(s, e, p = [0, .8, 0]) { const g = s.j.notes.gorge; let b = 1e9, k = 0; for (let j = 0; j < 4; j++) { const d = Math.hypot(p[0] - g[j][0], p[1] - g[j][1] - .5, p[2] - g[j][2]); if (d < b) { b = d; k = j } } e.G.M[k].touche = true }

// ------------------------------------------------------------------ les bruits, au contact
/** Un bruit par geste visible : la position exacte où il tombe, son nom, sa force, sa hauteur. */
function bruits(R) {
  const S = [], b = (t, nom, f = .6, h = 1) => S.push({ t, nom, f, h }), choc = q => q.t0 + (q.t1 - q.t0) * (q.o.d0 + (1 - q.o.d0 - q.o.d1) * q.o.b), rang = (a, z, pas, nom, f, garde = () => 1) => { const T = []; for (const k of R.C) for (const q of k.S) if (q.t0 >= a && q.t1 <= z && !q.B.cache && garde(k, q)) T.push(choc(q)); T.sort((x, y) => x - y).forEach((t, i) => i % pas || b(t, nom, f * (.8 + .2 * ((i * .618) % 1)), .95 + .1 * ((i * .381) % 1))) };
  rang(.02, .44, 13, 'carte', .45); b(.482, 'melange', .8); b(.532, 'melange', .45, 1.08); for (let i = 0; i < 10; i += 3) b(.585 + i * .0286, 'distribution', .55, .96 + i * .01); // on ramasse, on mélange, on donne
  b(2.34, 'carte', .4); rang(3.05, 3.99, 1, 'carte', .75); rang(4.03, 4.99, 4, 'carte', .6); b(5.10, 'distribution', .4); rang(5.29, 5.99, 14, 'carte', .4); b(5.31, 'distribution', .5, .9); b(5.44, 'distribution', .45, 1.05);
  b(6.04, 'retourne', .35, .9); b(6.12, 'retourne', .4); b(6.20, 'retourne', .4, 1.06); b(6.28, 'retourne', .4, 1.12); rang(6.30, 6.99, 15, 'carte', .5); for (const k of R.C) for (const q of k.S) if (q.o.retour && k.c % 4 === 0) b(q.t0 + (q.t1 - q.t0) * .4, 'retourne', .5); b(7.12, 'distribution', .5); b(7.40, 'distribution', .45, .92); b(7.88, 'carte', .6, .9);
  return S.sort((x, y) => x.t - y.t)
}

// ------------------------------------------------------------------ animation
export const debut = (s, m) => dUnTrait(parEtapes(s, m));
export function* parEtapes(s, m) {
  const R = yield* rendu(s, m); yield; const n = s.j.notes, L = lieux(n), T = recit(n, L), monte = [0, 0, 0], glisse = [0, 0, 0].map(() => [0, 0, 0]), dep = [], lampe = ['abat_jour', 'tige', 'verre0', 'verre1', 'verre2'], porte = ['porte_ouest', 'porte_nord', 'porte_est'], pose = s.matrice;
  // la page réécrit la place des pièces fixes quand elle les éclate ou les rassemble : la suspension et les porte-cartes gardent leur décalage
  for (const p of lampe) dep[s.num(p)] = monte; porte.forEach((p, i) => dep[s.num(p)] = glisse[i]);
  s.matrice = function (p, M) { pose.call(this, p, M); const i = this.num(p), d = dep[i]; if (d) { this.P[i * 16 + 3] += d[0]; this.P[i * 16 + 7] += d[1]; this.P[i * 16 + 11] += d[2] } };
  const e = { monte, glisse, R, L, calme: matchMedia('(prefers-reduced-motion: reduce)'), recit: T, G: galerie(n, T), S: bruits(T), ps: 0, tr: 0, ir: -1, tt: 0, tel: s.num('telephone'), porte: porte.map(p => s.num(p) * 16), lampe: lampe.map(p => s.num(p) * 16), verre: lampe.slice(2).map(p => s.num(p)), W: POSE_(0, 0, 0, 0, 0, 0, 0, LC), W2: POSE_(0, 0, 0, 0, 0, 0, 0, LC), OF: { ...VOL }, boite: [L.etui(0, .5, 180), L.etui(1, .5, 180)], base: { lmax: s.j.lmax, cube: [...s.j.cube], sol: [...s.j.soleil.c], fond: s.j.fond.map(c => [...c]) } }; return e
}
const Q_ = new Float32Array(4);
function quat(a, i, r, f, q) { // cap, inclinaison, rotation dans le plan, retournement
  const h = RAD / 2, sa = Math.sin(a * h), ca = Math.cos(a * h), si = Math.sin(i * h), ci = Math.cos(i * h), sr = Math.sin(r * h), cr = Math.cos(r * h), sf = Math.sin(f * h), cf = Math.cos(f * h);
  const x = ca * si, y = sa * ci, z = -sa * si, w = ca * ci, x2 = x * cr + y * sr, y2 = y * cr - x * sr, z2 = z * cr + w * sr, w2 = w * cr - z * sr; q[0] = x2 * cf - z2 * sf; q[1] = y2 * cf + w2 * sf; q[2] = z2 * cf + x2 * sf; q[3] = w2 * cf - y2 * sf; return q
}
/** Le tour de table de l'appareil, en secondes : 0 devant nous, 1 Ouest, 2 Nord, 3 Est, 4 de nouveau nous. */
const TOUR = [[0, 0], [4.4, 0], [5.9, 1], [6.7, 1], [8.2, 2], [9.0, 2], [10.5, 3], [11.1, 3], [12.6, 4], [13.6, 4]];
const CLE = [[0, .75, .66, .10], [-.18, .42, .89, .78], [-.25, .50, .83, .92], [-.66, .50, -.56, 1.25], [0, .85, .5, .12], [0, .85, .5, .08], [0, .85, .5, .08], [0, .85, .5, .08], [0, .85, .5, .08]], EMP = [0, 1, 2, 3];
/** Clarté d'une carte, du conseil au pli : éteinte (0,05), entrevue (0,3) ou allumée (1). */
function clarte(K, A, k3) {
  if (K.off === undefined || A <= 1 || A >= 4) return 1; let l = Math.max(lerp(.045, .85, k3), 1 - lisse(K.off - .03, K.off + .03, A)); if (K.on) l = Math.max(l, lisse(K.on - .03, K.on + .03, A)); if (K.on4) l = Math.max(l, lisse(K.on4 - .03, K.on4 + .03, A)); if (K.off4) l *= 1 - .8 * lisse(K.off4 - .0355, K.off4 + .0245, A); return l
}
const CLE_G = [-.18, .42, .89, 1.0], TEINTE = [1, .93, .82];
/** Où l'on en est entre la galerie et la page. e.m : 0 dans la galerie, 1 dans la page, en 1,2 s. e.a : l'âge joué. */
function presence(e, n, C, page, dt) {
  const v = n.plongee.oeil, haut = Math.hypot(C[0] - v[0], C[1] - v[1], C[2] - v[2]) < .3, neuf = e.m === undefined, a = page ? e.age : 0;
  // la page garde e.age jusqu'au bout du vol de sortie : la caméra qui s'éloigne dit plus tôt que l'on part
  if (!page) e.la = e.part = false; else if (C[2] < 5.6) { e.la = true; e.part = false } else if (e.la && C[2] > 6.2) e.part = C[2] > e.zc - .01; e.zc = C[2];
  // en haut de la page, l'âge redescend de la fin au début : la table donne le solitaire tout de suite au lieu de rejouer la soirée à l'envers
  if (page && !e.ici) { e.tenu = a > .02 ? 1 : 0; e.images = 0 } e.ici = page; e.images++;
  if (neuf) { e.m = page ? -.3 : 0; e.a = 0 } else e.m = page && !e.part ? Math.min(1, e.m + dt / 1.2) : Math.max(0, e.m - dt / 1.2);
  if (page && e.images === 2 && e.m < 0 && !haut) { e.m = 1; e.tenu = 0 } // ouverte au milieu du récit : on y est déjà
  if (e.tenu) { if (a < .02) e.tenu = 0; else if (!haut && e.m >= 1 || a > e.brut - 1e-4 && e.images > 8) e.tenu = Math.max(0, e.tenu - dt / .6) } e.brut = a; if (page) e.a = a * (1 - e.tenu)
}
export function anime(s, t, dt, e) {
  const n_ = s.j.notes, { R, L, W, G, recit: { C, M, conseil } } = e, page = e.age !== undefined; presence(e, n_, R.cam, page, dt); const mo = lisse(0, 1, e.m), D = R.D, A = borne(e.a, 0, 8), i0 = Math.min(7, Math.floor(A)), f = A - i0;
  const ir = Math.round(A), rp = 1 - lisse(0, .03, Math.abs(A - ir)); if (rp <= 0 || ir !== e.ir) { e.tr = 0; e.ir = ir } else e.tr += dt; const tr = e.tr;
  // la nuit tombe pour le conseil, le jour revient avec le pli
  const nuit = mo * lisse(1.15, 1.85, A) * (1 - .42 * lisse(2.15, 2.9, A)) * (1 - lisse(3.25, 3.85, A)), k3 = lisse(2.72, 2.95, A) * (1 - lisse(3.0, 3.24, A)), jour = 1 - .90 * nuit; const cl = CLE[i0], cm = CLE[i0 + 1], u = lisse(.1, .9, f); for (let k = 0; k < 3; k++) { R.cle[k] = lerp(CLE_G[k], lerp(cl[k], cm[k], u), mo); R.cleC[k] = lerp(CLE_G[3], lerp(cl[3], cm[3], u), mo) * TEINTE[k] } { const l = Math.hypot(R.cle[0], R.cle[1], R.cle[2]); for (let k = 0; k < 3; k++) R.cle[k] /= l }
  R.nuit = jour; s.j.lmax = e.base.lmax * jour; for (let k = 0; k < 18; k++) s.j.cube[k] = e.base.cube[k] * jour; for (let k = 0; k < 3; k++) { s.j.soleil.c[k] = e.base.sol[k] * jour; s.j.fond[0][k] = e.base.fond[0][k] * lerp(1, .45, nuit); s.j.fond[1][k] = e.base.fond[1][k] * lerp(1, .45, nuit) } for (const p of e.verre) s.eclat(p, lerp(1, .16, nuit));
  // la suspension s'élève avec la caméra ; les porte-cartes des autres avancent sur le tapis pour la belote, puis reculent au bord
  { const a = n_.monte, j = Math.min(8, i0 + 1), y = mo * (lerp(a[i0], a[j], lisse(0, 1, f)) + (i0 === 3 ? 1.5 * Math.sin(Math.PI * lisse(.12, .95, f)) ** 2 : 0)); for (const p of e.lampe) s.P[p + 7] = y; e.monte[1] = R.monte = y }
  for (let j = 1; j < 4; j++) { const k = mo * (1 - lisse(.26, .54, A) * (1 - (j === 1 ? lisse(3.80, 3.98, A) : lisse(3.36, 3.62, A)))), r = n_.recul[j], o = e.porte[j - 1], q = (j - 1) * 4; e.glisse[j - 1][0] = s.P[o + 3] = r[0] * k; e.glisse[j - 1][2] = s.P[o + 11] = r[1] * k; R.porte[q] = n_.gorge[j][0] + r[0] * k; R.porte[q + 1] = n_.gorge[j][2] + r[1] * k - L.Z; R.porte[q + 2] = n_.cap[j][0] * RAD }
  const tg = mod(e.vu ?? t, TG); if (mo < 1) mainsG(G, tg, t);
  let nb = 0, haut = L.Y + .06, jeu = 0; R.rayon = 0; const onde = lisse(5.96, 6, A) * (1 - lisse(6, 6.04, A));
  for (let c = 0; c < N; c++) {
    const K = C[c], g = K.g, x = mo >= 1 ? 1 : mo <= 0 ? 0 : lisse(0, 1, borne(e.m * 1.5 - .5 * ((c * .618034) % 1))); let lum = 1, aura = 0, num = 0; if (!x && !g) continue;
    if (x) {
      K.ou(A, W); num = K.porte(A); lum = clarte(K, A, k3); if (K.on && A > 2.2 && A < 2.9) aura = .6 * lisse(K.on - .03, K.on + .03, A) * (1 - lisse(2.58, 2.78, A)); // les huit cartes de l'adversaire s'allument une à une
      if (K.tour && A > K.tour[0] - .001 && A < K.tour[1]) { const p = (A - K.tour[0]) / .0066; L.anneau(p, 0, W); W.y = L.Y + (K.tour[2] - p + .5) * EP * LC; W.f = 180 }
      if (W.anneau >= 0) { let th = L.beta; if (A > 6) th = lerp(L.beta, 180 - L.beta, lisse(6.02 + .0026 * W.anneau, 6.11 + .0026 * W.anneau, A)); if (onde > 0) { const q = mod(W.anneau / 78 - tr * .085 + .431, 1), b = Math.max(0, 1 - Math.abs(q - .5) * 78 / 9); th += onde * 62 * b * b * (3 - 2 * b) } L.anneau(W.anneau, th, W) }
      if (K === conseil) { const h = lisse(1.55, 1.92, A) * (1 - lisse(2.06, 2.36, A)); if (h > 0) { const b = .014 * Math.sin(t * 1.3); W.x += K.main.hx * (.25 * h + b * h); W.y += K.main.hy * (.25 * h + b * h) + .03 * h; W.z += K.main.hz * (.25 * h + b * h) + .10 * h; W.i += 5 * h; W.r *= 1 - .6 * h; W.a += 1.6 * Math.sin(t * .7) * h; aura = h * (.88 + .12 * Math.sin(t * 1.9)); R.rayon = .24 * h * mo; R.vers[0] = W.x; R.vers[1] = W.y; R.vers[2] = W.z } }
      if (rp > 0) { // au repos : une carte hésite dans une main, un coup se joue puis s'annule
        if (K.main && (ir === 1 || ir === 3 && K.j === 1)) { const h = .034 * rp * hesite(K.j, K.q, tr); W.x += K.main.hx * h; W.y += K.main.hy * h; W.z += K.main.hz * h }
        const q = K.coups && K.coups[ir]; if (q) { const z = mod(tr, q.T), v = (z < q.t1 ? borne((z - q.t0) / q.d) : 1 - borne((z - q.t1) / q.d)) * rp; if (v > 0) { vol(W, q.B, v, q.o, W); aura = Math.max(aura, q.or * lisse(.35, .95, v)) } if (e.bruit && page && tr > dt * 1.5 && !e.calme.matches) { const h = .97 + .06 * ((c * .381) % 1); if (q.n & 1 && q.u < .5 !== v < .5) e.bruit('retourne', .34, h); if (q.n & 2 && q.u < .9 && v >= .9 || q.n & 4 && q.u > .08 && v <= .08) e.bruit('carte', .34, h) } q.u = v }
      }
    }
    if (x < 1) { // la même carte dans la galerie : elle rejoint sa place, ou l'étui
      const P = x ? e.W2 : W, o = e.OF; if (g) carteG(G, L, g, tg, t, P); else { if (W.cache) continue; copie(P, e.boite[K.debut.x < 0 ? 0 : 1]) } if (!x) { num = g.x; aura = g.or } else {
        const neuf = !g || g.x !== num, sud = lisse(-1.2, -.7, P.z); o.h = .32 + .2 * sud; o.b = 1; o.a = .3; o.mA = g ? .16 + .62 * sud : .62; /* depuis notre main, la carte passe par-dessus le bord de la table */ o.mB = W.cache ? .62 : 0; const fA = P.f, fB = W.f; vol(P, W, x, o, W); if (neuf && g) W.f = x < .5 ? lerp(fA, 180, lisse(0, .5, x)) : lerp(180, fB, lisse(.5, 1, x)); if (g && x < .5) num = g.x; W.cache = 0; aura = lerp(g ? g.or : 0, aura, x); lum = lerp(1, lum, x) } }
    else if (W.cache) continue;
    jeu++; if (W.y > haut) haut = W.y; quat(W.a, W.i, W.r, W.f, Q_); const k = nb++ * 16; D[k] = W.x; D[k + 1] = W.y; D[k + 2] = W.z; D[k + 3] = W.l; D[k + 4] = Q_[0]; D[k + 5] = Q_[1]; D[k + 6] = Q_[2]; D[k + 7] = Q_[3]; D[k + 8] = W.kx; D[k + 9] = W.ky; D[k + 10] = num; D[k + 11] = aura; D[k + 12] = lum; D[k + 13] = W.sol; D[k + 14] = ((c * .754877) % 1) * 1.1 - .75; D[k + 15] = 0
  }
  // l'appareil passe de main en main : des dos de cartes, sauf devant nous
  const w4 = lisse(3.62, 3.97, A) * (1 - lisse(4.02, 4.20, A)) * mo; R.tel = w4 > 0 ? 1 : 0; if (R.tel) {
    if (e.tt || Math.abs(A - 4) < .03) e.tt += dt; const ET = n_.telephone[2], T = mod(e.tt + 1.2, 13.6), v = 1 - w4; let k = 0; while (k < 8 && T >= TOUR[k + 1][0]) k++; const u = lisse(0, 1, (T - TOUR[k][0]) / (TOUR[k + 1][0] - TOUR[k][0])), th = lerp(TOUR[k][1], TOUR[k + 1][1], u), ici = T > 12.6 ? T - 13.6 : T, c = Math.cos(th * Math.PI / 2), q_ = Math.sin(th * Math.PI / 2);
    const x = lerp(.35, -1.06 * q_, w4), y = L.Y + ET / 2 + .002 + (1.25 * v + .55 * w4) * v, z = L.Z + lerp(3.1, .945 * c, w4), a = -90 * (th > 2 ? th - 4 : th) * w4, inc = -90 + 42 * v; const ca = Math.cos(a * RAD), sa = Math.sin(a * RAD), ci = Math.cos(inc * RAD), si = Math.sin(inc * RAD), o = e.tel * 16, P = s.P; P[o] = si * sa; P[o + 1] = -ca; P[o + 2] = ci * sa; P[o + 3] = x; P[o + 4] = ci; P[o + 5] = 0; P[o + 6] = -si; P[o + 7] = y; P[o + 8] = si * ca; P[o + 9] = sa; P[o + 10] = ci * ca; P[o + 11] = z; R.ecran = 1;
    for (let i = 0, q = 0; i < 8; i++) { const K = M[0][i]; if (K === conseil) continue; const g = (q - 3) * 3.4, X = 1.75 * Math.sin(g * RAD), Y_ = 1.75 * Math.cos(g * RAD) - 1.795, Z_ = ET / 2 + .0036 + q * .0024, f = 180 - 180 * lisse(.20 + q * .09, .56 + q * .09, ici) * (1 - lisse(3.7 + q * .04, 4.0 + q * .04, ici)) * w4, p = nb++ * 16, b = Y_ * ci - Z_ * si, d = Y_ * si + Z_ * ci; quat(a, inc, -g, f, Q_); D[p] = x + X * ca + d * sa; D[p + 1] = y + b; D[p + 2] = z - X * sa + d * ca; D[p + 3] = .188; D[p + 4] = Q_[0]; D[p + 5] = Q_[1]; D[p + 6] = Q_[2]; D[p + 7] = Q_[3]; D[p + 8] = D[p + 9] = 0; D[p + 10] = K.carte; D[p + 11] = 0; D[p + 12] = .92; D[p + 13] = 0; D[p + 14] = 0; D[p + 15] = 1; q++ }
  } else { e.tt = 0; s.P.fill(0, e.tel * 16, e.tel * 16 + 12) }
  R.disque = lerp(1, .10, nuit); R.n = nb; R.haut = haut + .12; e.jeu = jeu; R.salle = mo; R.motif = lerp(1, .25, mo); const em = (1 - lisse(.02, .30, A)) * mo; for (let k = 0; k < 4; k++) { R.emp[k * 4] = k * .49; R.emp[k * 4 + 1] = -.90; R.emp[k * 4 + 2] = em; R.emp[k * 4 + 3] = k }
  // le faisceau de la suspension, vu de profil seulement : d'en haut il voilerait les cartes
  { const q = R.cam, h = Math.atan2(q[1] - L.Y, Math.hypot(q[0], q[2] - L.Z)) / RAD, k = (1 - lisse(20, 34, h)) * jour * (1 - lisse(.05, .5, R.monte)); for (let i = 0; i < 9; i++) { const v = i / 8; s.lueur(i, 0, 2.86 - 1.6 * v, L.Z - .35, .55 + 1.25 * v, BLOND, .065 * (1 - .55 * v) * k) } }
  // les bruits : tout ce qui touche le tapis entre l'image d'avant et celle-ci, dans les deux sens
  const S = e.S, p0 = e.ps; let p = p0; while (p < S.length && S[p].t <= A) p++; while (p > 0 && S[p - 1].t > A) p--; if (e.bruit && page && mo >= 1 && p !== p0 && Math.abs(A - (e.av ?? A)) < .5) for (let i = Math.min(p, p0); i < Math.max(p, p0); i++) e.bruit(S[i].nom, S[i].f, S[i].h); e.ps = p; e.av = A
}
const BLOND = [1, .84, .56];
