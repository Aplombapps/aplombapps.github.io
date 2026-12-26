import { lisse, lerp, borne, mod, hasard, Q, V, trajet, dUnTrait } from '../moteur.js';
export const POSE = 8.4;
const CALME = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const L = 32, ALLUME = 4.3, PART = 5.1, VOL = 7.4, ARRIVE = PART + VOL, STATION = [.12, 3.30, -4.35], MARS = [-1.62, 3.02, -4.62], sin = Math.sin, cos = Math.cos, exp = Math.exp, TAU = Math.PI * 2;
// au bout de la page du jeu, la station et Mars attendent bien au-dessus de la maquette
const ORB = [.35, 7.35, -.75], ORBM = [-2.3, 7.75, -8.5], AMARRE = V.norm([-.80, .56, -.10]), VOL2 = 9, ATTENTE = PART + .60 * VOL2, NF = 150;

// ------------------------------------------------------------------ rendu propre à cette scène
// Chaque morceau reçoit k = 2·(clarté × 50) + réveil : endormi, il ne garde que la lune ; réveillé, la lumière calculée.
const FLAMME = 'uniform float uNuit,uTt;uniform vec4 uFlam,uCle;uniform vec3 uFlamC,uAge,uCleC;uniform float uCleK;vec3 cle(vec3 p,vec3 n,float k){vec3 q=(uCle.xyz-p)*uCleK;float r=dot(q,q)+1e-4,s=sqrt(r);return uCleC*(uCle.w*(max(dot(n,q)/s,0.)*(1.-k)+k)/(r+.05)*smoothstep(1.7,.35,s));}', LUIT = '(uFlam.w>0.?uFlamC*uFlam.w/(dot(uFlam.xyz-vS,uFlam.xyz-vS)+.12):vec3(0.))';
const SOL = `uniform sampler2D uPeint,uCarte,uGrain;uniform vec3 uFeu;
vec4 G(vec2 p){return texture(uGrain,p);}float C(vec2 u,float i){return texture(uCarte,vec2(u.x,(clamp(u.y,.0009,.9991)+i)/3.)).r;}
void main(){vec3 Ng=normalize(cross(dFdx(vS),dFdy(vS)));if(dot(Ng,uCam-vS)<0.)Ng=-Ng;float pe=smoothstep(.88,.74,Ng.y);vec2 av=Ng.xz/max(length(Ng.xz),.001)*pe*vec2(.125,.2);vec3 E=texture(uTex,vU+av*.03).rgb,a=texture(uPeint,vU+av*.02).rgb,k=vec3(C(vU,0.),C(vU+av*.13,1.),0.);if(distance(vS.xz,vec2(2.44,-3.08))<.34)k.g=max(k.g,C(vU,1.));E*=E*uLmax;a*=a;vec2 p=vS.xz,q=mat2(.94,.34,-.34,.94)*p;float d=k.r*.25,z=length(uCam-vS),f=smoothstep(6.5,1.8,z);
vec4 g=G(p*1.9),h=G(q*6.1+.37),v=G(p*17.+.11);ivec2 T=textureSize(uCarte,0)/ivec2(1,3);float M=floor(texelFetch(uCarte,clamp(ivec2((vU+(h.ra-.5)*.004)*vec2(T)),ivec2(0),T-1)+ivec2(0,2*T.y),0).r*12.+.5),m=1.,r=0.;if(pe>.5){if(k.r>.53&&C(vU,1.)*12.>8.5)M=7.;else if(M>3.5&&M<7.5)M=9.;}if(M>8.5&&pe>.5){E=texture(uTex,vU+av*.10).rgb;E*=E*uLmax*(.42+.45*max(dot(Ng,uSol),0.)+.22*Ng.y+.16*max(Ng.z,0.));}vec2 l=uSol.xz*.0045;
if(M<.5){m+=.16*(g.r-.5)+.14*(v.r-.5);r=(h.a-G(q*6.1+.37+l*2.).a)*1.6;}
else if(M<1.5){m+=.30*(h.r-.5)+.34*(v.r-.5);}
else if(M<2.5){m+=.80*(h.b-.5)+.85*(v.b-.5)+.4*(g.r-.5);a=mix(a,a*vec3(1.35,1.12,.62),smoothstep(.45,.8,g.a)*.55*f);r=(h.b-G(q*6.1+.37+l*1.6).b)*.9;}
else if(M<3.5){m+=.42*(h.r-.5)+.62*(v.r-.5)+.3*(g.r-.5)+.5*smoothstep(.72,.80,v.a)*smoothstep(.4,.6,h.a);r=(h.r-G(q*6.1+.37+l*2.).r)*1.2;}
else if(M<4.5){vec2 w=q*2.35;float t=G(w).g;m+=1.05*(t-.5)+.30*(v.r-.5);r=(t-G(w+l*1.3).g)*1.1;}
else if(M<5.5){vec2 w=q*4.6;float t=G(w).g;m+=1.10*(t-.5)+.22*(v.r-.5);r=(t-G(w+l*2.).g)*1.0;}
else if(M<6.5){m+=.34*(v.r-.5)+.18*(h.a-.5)-.30*smoothstep(.03,.0,abs(g.a-.52))*step(.5,h.r);}
else if(M>8.5){vec3 n3=normalize(cross(dFdx(vS),dFdy(vS)));n3*=n3;vec4 w=n3.x*G(vS.zy*vec2(1.,1.7)*2.3)+n3.z*G(vS.xy*vec2(1.,1.7)*2.3)+n3.y*G(p*2.3),w2=n3.x*G(vS.zy*7.1+.3)+n3.z*G(vS.xy*7.1+.3)+n3.y*G(p*7.1+.3);a=mix(a,vec3(.150,.135,.120)*(.75+.5*g.r),.85);m+=.38*(w.a-.5)+.55*(w2.r-.5)+.45*(w2.a-.5);}
else if(M<7.5){vec2 w=abs(fract(p*3.2+vec2(.1,.35))-.5);m+=.16*(v.r-.5)+.14*(g.a-.5)-.42*smoothstep(.485,.497,max(w.x,w.y));}
else{float y=dot(p,vec2(-.51,.86))/.0104+.5*(h.a-.5),w=abs(fract(y)-.5)*2.,n=smoothstep(.9,.35,fwidth(y));m+=.95*(smoothstep(.05,.8,w)-.52)*n+.6*(v.b-.5)+.3*(h.r-.5);r=(fract(y)-.5)*.7*n;}
// la route : bord net, ornières, bordure ; en forte pente, de la roche
if(M>8.5||pe>.5)d=.25;
float b=smoothstep(.0900,.0868,d),br=smoothstep(.0868,.0880,d)*smoothstep(.0985,.0970,d);
if(M<3.5&&M>2.5&&d<.09){float o=smoothstep(.017,.004,abs(d-.037+.006*(g.a-.5)));m*=1.-.42*o*(.6+.8*h.r);r+=(d<.037?-1.:1.)*o*.10;a=mix(a,vec3(.17,.19,.08),smoothstep(.016,.004,d+.012*(h.a-.5))*.55*f);}
if(M>4.5){a=mix(a,M<5.5?vec3(.34,.31,.27):vec3(.40,.41,.42),br*.75);m=mix(m,1.+.5*(v.r-.5),br);r+=br*.05;}
if(M>5.5&&M<6.5){a=mix(a,vec3(.62,.62,.58),smoothstep(.0735,.0742,d)*smoothstep(.0790,.0783,d)*.62);m-=.12*smoothstep(.016,.004,abs(d-.036));}
a*=max(mix(1.,m,f),.12);E*=1.+clamp(r,-.45,.6)*2.*f;
float n=clamp((uAge.x-(k.g*12.-1.)+.62-.20*g.a)/.30,0.,1.);n=mix(1.,n*n*(3.-2.*n),uAge.y);vec3 Z=cube(vec3(0,1,0))+uSolC*uSol.y;E=mix(Z*min(1.,E.b/max(Z.b,1e-4))*uNuit,E,n);
vec2 e=p-uFeu.xy;E*=1.+uFeu.z*exp(-dot(e,e)*1.6);
if(uOmbK.y>0.){float s=pcf(uOD,vS,vec3(0,1,0));vec3 A=uCube[2],S=uSolC*max(uSol.y,0.);E*=mix(mix(vec3(lu(A)/lu(A+S)),A/(A+S),.5),vec3(1.),s);}
if(uFlam.w>0.){vec3 t=uFlam.xyz-vS;E+=${LUIT}*(max(t.y,0.)/length(t)*.9+.1);}if(uCle.w>0.)E+=cle(vS,vec3(0,1,0),.08)*.8;
vec3 c=brume(a*E,vS)*uExpo;o=vec4(mix(c,uVoile.rgb,uVoile.a),1.);}`;
const MATIERE = `uniform sampler2D uGrain;vec3 vC;
float al(float a,float b){return fract(sin(a*12.9898+b*78.233)*43758.5453);}
float barre(float x,float l){float w=max(fwidth(x),1e-4)*1.2,a=x+.5*(w+l),b=a-w;return clamp((floor(a)*l+min(fract(a),l)-floor(b)*l-min(fract(b),l))/w,0.,1.);}
float dans(float x,float a,float b){float w=max(fwidth(x),1e-4);return clamp((x-a)/w+.5,0.,1.)*clamp((b-x)/w+.5,0.,1.);}
void matiere(vec3 N){vC=vC_;float f=smoothstep(2.6,.5,length(uCam-vS));if(f<=0.||vX.y>.004)return;
vec2 q=vX.z>.5?vM.xy+vM.zz*vec2(.37,.71):abs(N.y)>.65?vM.xz:vec2(dot(vM.xz,normalize(vec2(N.z,-N.x)+1e-4)),vM.y);vec4 g=texture(uGrain,q*2.3),h=texture(uGrain,q*8.7+.3);float k=.30*(h.r-.5)+.28*(g.a-.5);
float ho=step(.65,abs(N.y));if(vT>243.5&&vT<244.5&&N.y>.2){float u=dot(vM.xz,normalize(vec2(N.z,-N.x)+1e-4))/.030;k+=.20*(al(floor(u),3.)-.5)-.55*barre(u,.10)+.5*barre(u+.12,.08);}
else if(vT>242.5&&vT<243.5)k+=(1.-ho)*.62*(texture(uGrain,q*vec2(1.85,3.8)).g-.5);else if(vT>243.5&&vT<244.5)k+=(1.-ho)*.52*(texture(uGrain,q*vec2(5.6,11.5)).g-.5);
else if(vT>244.5&&vT<245.5)k+=.75*(texture(uGrain,vec2(q.x*1.3+q.y*.5,q.y*2.6)).a-.5)+.45*(texture(uGrain,q*4.1).a-.5);else if(vT>247.5)k*=.45;vC*=max(1.+k*f,.2);}
/** Une baie : cadre, croisillons, lumière plus claire vers la lampe. Le fond est un peu plus loin que la vitre : il glisse quand on avance. De loin, la fenêtre d'avant. */
vec4 baie(vec3 N,vec3 W){float c=floor(vT+.5)-3.,va=floor(c/12.),t=c-va*12.,pn=floor(vL.b*255.+.5);vec2 K=max(vec2(floor(pn/16.),mod(pn,16.)),1.),u=clamp(vL.rg,0.,1.),ux=dFdx(u),uy=dFdy(u);vec3 dx=dFdx(vS),dy=dFdy(vS);
float D=ux.x*uy.y-ux.y*uy.x;D=abs(D)<1e-12?1e-12:D;vec3 Tu=(dx*uy.y-dy*ux.y)/D,Tv=(dy*ux.x-dx*uy.x)/D;float lu=clamp(length(Tu),.004,1.),lv=clamp(length(Tv),.004,1.);vec2 fw=max(fwidth(u),1e-4),e=min(vec2(.0030)/vec2(lu,lv),.15);float fin=smoothstep(.85,.28,max(fw.x*K.x,fw.y*K.y));
vec2 w=u+clamp(vec2(dot(W,Tu)/(lu*lu),dot(W,Tv)/(lv*lv))/-max(abs(dot(W,N)),.2)*.55*min(lu,lv),-.9,.9),z=(w-vec2(.5+.20*sin(va*2.3),.50))*vec2(1.5,1.8);
float on=smoothstep(0.,.04,vX.y),b=0.,L=(.52+1.05*exp(-dot(z,z)))*mix(1.14,.78,u.y),s=0.,x=abs(u.x-.5);vec2 k=floor(u*K);float hz=al(k.x+va*3.1,k.y);vec3 B=vec3(.058,.032,.015);
if(t<.5){b=max(barre(u.x*K.x,.38),barre(u.y*2.,.12));L*=mix(1.5,.6,u.y);}
else if(t<1.5){float v=dans(u.x,-1.,.42+.05*sin(u.y*8.+va));L=mix(L*1.2,(.30+.10*sin(u.x*62.))*(.8+.4*step(.5,fract(u.y*5.))),v);}
else if(t<2.5)b=max(barre(u.x*K.x,.19),barre(u.y*K.y,.17));
else if(t<3.5){vec2 g=vec2((x-.19)/.31,u.y*4.);b=1.-dans(x,-1.,.19);s=exp(-max(x-.19,0.)*15.)*.5;B=vec3(.17,.092,.036)*(.5+.8*max(barre(g.x,.20),barre(g.y,.13)));L*=1.25;}
else if(t<4.5){vec2 g=u*vec2(lu,lv)/.0082;float p=g.x+g.y,q=g.x-g.y;b=max(max(barre(p,.15),barre(q,.15)),barre(u.x*K.x,.11));L*=.74+.52*al(floor(p+.5),floor(q+.5)+va);B=vec3(.040,.032,.028);}
else if(t<5.5){B=vec3(.080,.043,.019)*(.75+.5*al(floor(u.x*5.),va))*(1.-.75*barre(u.x*5.,.12))*(1.+.7*max(dans(u.y,.18,.25),dans(u.y,.52,.59)));if(mod(va,3.)<1.)b=dans(u.x,-1.,.36);else{b=1.-dans(u.x,.24,.76)*dans(u.y,.64,.87)*(1.-barre(u.x*8.,.28));s=exp(-u.y*24.)*.9;L*=1.2;}}
else if(t<6.5){b=max(barre(u.x*K.x,.13),barre(u.y*K.y,.10));float v=mod(va,4.),m=min(u.x,1.-u.x);if(v<1.)L=mix(L,.44+.10*sin(u.x*80.),smoothstep(-.02,.02,.10+.30*u.y*u.y-m));else if(v<2.)L*=mix(1.,.52,dans(u.y,.60,2.));else if(v<3.)L*=.82+.36*hz;else L*=1.-.6*dans(w.y,-9.,.17+.09*sin(w.x*9.+va));B=vec3(.070,.052,.036);}
else if(t<7.5){b=max(barre(u.x*K.x,.11),barre(u.y*K.y,.10));L=(.70+.55*hz)*mix(1.35,.72,u.y)*(hz>.93?.25:1.);B=vec3(.020,.020,.024);}
else if(t<8.5){float g=dans(w.y,-9.,.25+.10*abs(sin(w.x*13.+va))*step(.25,fract(w.x*2.3))),h=dans(w.y,.61,.65)+dans(w.y,.65,.70+.05*sin(w.x*30.))*step(.35,fract(w.x*4.+.2));b=dans(u.y,-1.,.17);L*=1.25*(1.-.72*g)*(1.-.6*min(h,1.));}
else if(t<9.5){vec2 g=vec2((x-.24)/.26*2.,u.y*4.);b=1.-dans(x,-1.,.24);s=exp(-max(x-.24,0.)*18.)*.4;B=vec3(.055,.026,.020)*(.6+.9*max(barre(g.x,.12),barre(g.y,.10)));L*=1.25*(1.-.55*dans(w.y,.68,.73))*(1.-.6*dans(w.x,.38,.45)*dans(w.y,-9.,.45));}
else if(t<10.5){b=barre(u.x*K.x,.055);L=.60+.50*u.y+1.5*dans(u.y,.80,.87)*step(.18,fract(w.x*3.+va*.3));L*=1.-.55*dans(w.y,-9.,.18+.12*al(floor(w.x*7.),va));if(hz>.66)L*=mix(1.,.55+.10*sin(u.y*90.),dans(u.y,1.55-hz,2.));if(hz<.13)L*=.25;B=vec3(.030,.034,.040);}
else{vec2 g=abs(u-.5)*2.;b=smoothstep(.90,1.,length(max(g-vec2(.72,.58),0.)/vec2(.28,.42)));L=mix(.85,1.3,u.y)*(1.-.5*dans(w.y,-9.,.30)*step(.35,fract(w.x*1.5)))*(1.-.45*dans(u.x,-1.,.17));B=vec3(.050,.022,.016);}
b=max(b,max(1.-dans(u.x,e.x,1.-e.x),1.-dans(u.y,e.y,1.-e.y)));vec3 Z=(cube(N)*.62+uSolC*max(dot(N,uSol),0.)*.30)*mix(uNuit,1.,vE);if(uFlam.w>0.)Z+=__LUIT__*max(dot(N,normalize(uFlam.xyz-vS)),0.);if(uCle.w>0.)Z+=cle(vS,N,.14);
vec3 R=reflect(-W,N),V=vec3(.012,.018,.030)*(1.+Z)+cube(R)*(.05+.7*pow(1.-max(dot(N,W),0.),5.))*.6*mix(uNuit,1.,vE),F=vC_*(on+vX.y),q=mix(mix(V,F*L*1.12,on),B*(Z*1.5+F*.55)+F*s*on,b);q=mix(mix(V,F,on),q,fin);return vec4(mix(brume(q,vS)*uExpo,uVoile.rgb,uVoile.a),1.);}
`;
const MARS_ = `uniform sampler2D uMars;uniform vec4 uAstre,uAstreC,uSolM;uniform vec3 uAmbM,uNord;
vec4 mars(vec3 N,vec3 W){vec3 c;float l=max(dot(N,uAstre.xyz),0.);
if(vT<248.){vec3 P=vM/uSolM.w,n3=P*P;n3*=n3;n3/=n3.x+n3.y+n3.z;vec4 g=n3.x*texture(uGrain,P.zy*1.1+.2)+n3.y*texture(uGrain,P.xz*1.1)+n3.z*texture(uGrain,P.xy*1.1+.6),h=n3.x*texture(uGrain,P.zy*4.3)+n3.y*texture(uGrain,P.xz*4.3)+n3.z*texture(uGrain,P.xy*4.3);
float k=clamp(.5+1.25*(g.a-.5)+.38*(h.a-.5)+.16*(h.r-.5),0.,1.),p=dot(normalize(P),uNord)+.10*(g.a-.5)+.05*(h.a-.5);vec3 A=mix(vec3(.235,.078,.034),vec3(.535,.262,.135),k);A=mix(A,vec3(.80,.76,.71),smoothstep(.915,.925,p));
c=A*(uAstreC.rgb*l*(1.+.45*(h.a-g.a))+uAmbM);vec2 q=vM.xz/uSolM.x;if(vM.y>0.){vec3 T=texture(uMars,q*.5+.5).rgb;vec4 z=texture(uGrain,P.xz*12.);c=mix(c,T*T*uAstre.w*mix(clamp(l/.42,0.,1.5),1.+.42*(z.r-.5)+.34*(z.a-.5),uSolM.y),smoothstep(1.,.84,max(abs(q.x),abs(q.y))));}
c+=uAstreC.rgb*vec3(.62,.30,.15)*pow(1.-max(dot(N,W),0.),3.5)*(.12+l);}
else if(vT<249.5){c=vC_*vL*vL*uAstreC.w;float d=smoothstep(0.,.4,vE*1.5-length(vM.xz)*2.4);c+=vC_*vec3(1.25,.80,.42)*vX.x*2.008*d*(1.+.06*sin(uTt*1.3+vM.x*40.));}
else c=vC_*(uAstreC.rgb*l+uAmbM*2.);
return vec4(mix(c*uExpo,uVoile.rgb,uVoile.a),1.);}
`;
const TETE = '#version 300 es\nprecision highp float;precision highp int;';
const N_VOLUTE = TETE + `layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in float aO;uniform mat4 uVP,uMod;uniform vec3 uX,uY;out vec2 vU;out vec4 vB;out vec3 vP;flat out vec3 vO;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vU=c;vB=aB;vO=vec3(aO,aA.w,0.);vec4 p=uMod*vec4(aA.xyz,1.);p.xyz+=(uX*c.x+uY*c.y)*aA.w;if(aO>0.)p.xyz+=cross(uX,uY)*aA.w*.55;vP=p.xyz;gl_Position=uVP*p;vB.a*=aO<-.5?smoothstep(.34,1.15,gl_Position.w):smoothstep(.10,aO>0.?.45:.70,gl_Position.w);}`;
const F_VOLUTE = TETE + `in vec2 vU;in vec4 vB;in vec3 vP;flat in vec3 vO;out vec4 o;uniform float uExpo,uPart,uTt;uniform vec3 uX,uY,uLune,uLuneC,uCielC,uFlamC,uCleC;uniform vec4 uFlam,uCle;uniform sampler2D uGrain;
void main(){float d=dot(vU,vU);if(d>1.)discard;float k=1.-d;if(vO.x<=0.){k*=k;k*=k*uPart;vec3 c=vB.rgb*vB.a*k*uExpo;if(vO.x<-.5)c=mix(vec3(.76,.67,.47)*c.r,c,smoothstep(.03,.32,c.r));o=vec4(c,0.);return;}
float g=fract(vO.x),R=vO.y;vec2 s=vec2(g*7.13,g*3.71),q=vU*(.10+.55*R);float a=(g-.5)*uTt*.22;q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
float n=texture(uGrain,q+s).a,n2=texture(uGrain,q*2.7-s+vec2(0,uTt*.02)).a,m=n*.62+n2*.38,r=sqrt(d),e=smoothstep(1.,.42,r+(m-.5)*1.15*min(1.,.30+1.1*r));if(e<.004)discard;
vec3 Z=cross(uX,uY),N=normalize(uX*(vU.x+(n2-.5)*1.1)+uY*(vU.y+(n-.5)*1.1)+Z*sqrt(max(k,.05)));vec3 E=uCielC*(.75+.25*N.y)+uLuneC*pow(max(dot(N,uLune)*.5+.5,0.),2.)*.55;
if(uFlam.w>0.){vec3 t=uFlam.xyz-(vP+N*R*.4);float l=dot(t,t);E+=uFlamC*uFlam.w*pow(max(dot(N,t)/sqrt(l+1e-4)*.5+.5,0.),1.5)/(l*1.6+.10);}
if(uCle.w>0.){vec3 t=uCle.xyz-(vP+N*R*.4);float l=dot(t,t);E+=uCleC*uCle.w*pow(max(dot(N,t)/sqrt(l+1e-4)*.5+.5,0.),1.5)/(l*1.4+.09);}e*=smoothstep(1.,.70,r);float al=e*vB.a*uPart;o=vec4(vB.rgb*E*mix(.62,1.12,m)*al*uExpo,al);}`;
const N_JET = TETE + `uniform mat4 uVP,uMod;uniform vec3 uA,uD,uX,uY;uniform vec2 uDim;out vec2 vU;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vU=vec2(c.x*2.-1.,c.y);vec3 s=normalize(cross(uD,cross(uX,uY))+1e-5);gl_Position=uVP*uMod*vec4(uA+uD*uDim.y*c.y+s*uDim.x*vU.x,1.);}`;
const F_JET = TETE + `in vec2 vU;out vec4 o;uniform float uTt,uK,uExpo,uSerre;uniform sampler2D uGrain;
void main(){float v=vU.y,x=abs(vU.x),n=texture(uGrain,vec2(vU.x*.16+.3,v*.42-uTt*2.3)).a,n2=texture(uGrain,vec2(vU.x*.35+.7,v*.9-uTt*3.7)).a,w=mix(.20,uSerre,smoothstep(0.,.32,v))*(1.-.35*v)+.30*(n-.5)*smoothstep(.05,.6,v);
float b=smoothstep(w,w*.25,x),c=smoothstep(w*.55,0.,x+(n2-.5)*.10),t=1.-smoothstep(.35,1.,v+(n-.5)*.45);float dm=pow(max(cos(v*30.-1.2),0.),6.)*smoothstep(.02,.06,v)*smoothstep(.50,.05,v)*smoothstep(w*.42,0.,x);
vec3 q=vec3(1.9,.62,.13)*b*b*t*1.25+vec3(2.6,1.65,.62)*c*t*t*1.5+vec3(2.6,2.7,3.0)*(c*c*exp(-v*7.)*1.4+dm*.8);o=vec4(q*uK*uExpo*smoothstep(0.,.012,v),0.);}`;
/** Le feu de camp : sept langues qui montent, se tordent et se déchirent ; opaques, rouges au bord, blanches au cœur. */
const F_FEU = TETE + `in vec2 vU;out vec4 o;uniform float uTt,uK,uExpo,uSerre;uniform sampler2D uGrain;float G(float x,float y){return texture(uGrain,vec2(x,y)).a;}
void main(){float y=vU.y*1.12,x=vU.x*1.18,s=uSerre,t=uTt,a=G(x*.15+s,y*.30-t*.30),b=G(x*.40+s*2.,y*.72-t*.62),c=G(x*.95-s,y*1.45-t*1.05),S=0.,A=-1.;x+=((a-.5)*1.25+(b-.5)*.55)*smoothstep(.03,.75,y)*.62+.08*sin(t*1.7+s*9.)*y*y;
for(int i=0;i<7;i++){float k=float(i),q=k-3.,H=(1.-.082*q*q)*(.82+.18*sin(t*(1.9+.31*k)+k*2.4+s*7.)),z=y/H,X=q*.20*(1.-.34*z)+.035*sin(t*2.3+k*1.9+z*3.),w=.185*(1.-.02*q*q)*pow(max(1.-z,0.),.78)*smoothstep(-.12,.24,z),d=z<1.?1.-abs(x-X)/max(w,.004):-1.;A=max(A,d);S+=max(d,0.)*(1.42-1.25*z);}
float n=(b-.5)*.9+(c-.5)*.75;A+=n*.75*smoothstep(.15,.9,y);S+=n*(.30+.55*y);float f=max(fwidth(A),.02),al=smoothstep(0.,f*1.6+.03,A)*smoothstep(0.,.05,vU.y);if(al<.01)discard;
vec3 q=mix(vec3(.72,.075,.005),vec3(1.12,.36,.026),smoothstep(.0,.36,S));q=mix(q,vec3(1.50,.90,.17),smoothstep(.36,.92,S));q=mix(q,vec3(2.5,2.05,1.20),smoothstep(.95,1.85,S));q*=mix(1.,uK,.85);o=vec4(q*al*uExpo*min(uK*4.,1.),al*min(uK*4.,1.));}`;
function relie(t, paires) { for (const [a, b] of paires) { if (!t.includes(a)) throw new Error('motif absent : ' + a.slice(0, 30)); t = t.replace(a, () => b) } return t }
/** Tuile de 256 points, répétée : grain (R), pavés (V), herbe (B), nuage (A). Moyenne ½ : de loin, rien ne change. */
function* matieres(g) {
  const n = 256, D = new Float32Array(n * n * 4), r = hasard(5), T = Float32Array.from({ length: 4096 }, r), K = [0, 0, 0, 0];
  const b = (x, y, p, o) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const i0 = i % p, i1 = (i + 1) % p, j0 = j % p * 179 + o, j1 = (j + 1) % p * 179 + o, a = T[i0 * 73 + j0 & 4095], c = T[i1 * 73 + j0 & 4095], d = T[i0 * 73 + j1 & 4095], e = T[i1 * 73 + j1 & 4095]; return a + (c - a) * u + (d - a) * v + (a - c - d + e) * u * v };
  for (let y = 0, k = 0; y < n; y++) { if (y % 64 === 63) yield; for (let x = 0; x < n; x++, k += 4) {
    const u = x / n, v = y / n; D[k] = b(u * 128, v * 128, 128, 11) * .45 + b(u * 64, v * 64, 64, 47) * .3 + b(u * 24, v * 24, 24, 5) * .25;
    const V_ = v * 12, l = Math.floor(V_), U_ = u * 12 + (l % 2) * .5 + 12, c = Math.floor(U_), h = T[(c % 12) * 31 + l * 97 & 4095], fx = U_ - c, fy = V_ - l, e = Math.min(fx, 1 - fx, fy, 1 - fy) + (b(u * 48, v * 48, 48, 77) - .5) * .10; D[k + 1] = borne((e - .035) / .12) * (.62 + .38 * h) + .10 * D[k];
    D[k + 2] = b(u * 90, v * 34, 0 || 90, 23) * .5 + b(u * 40, v * 96, 96, 61) * .5; let a = 0, w = .5, f = 6; for (let i = 0; i < 5; i++) { a += w * b(u * f, v * f, f, i * 29 + 3); w *= .52; f *= 2 } D[k + 3] = a; for (let i = 0; i < 4; i++) K[i] += D[k + i]
  } } yield;
  const B = new Uint8Array(n * n * 4), G = [1.5, 1, 1.5, 1.9]; for (let k = 0; k < D.length; k++) B[k] = borne(.5 + (D[k] - K[k & 3] / n / n) * G[k & 3]) * 255;
  const t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, B); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); return t
}
/** Prend les programmes du moteur, y ajoute le réveil des âges, la flamme et le grain du sol ; ils ne servent que pendant le dessin de cette scène. */
function* rendu(s, m) {
  const g = m.g, src = nom => { m.use(nom); const L = g.getAttachedShaders(m.progs[nom].p), v = L.find(o => g.getShaderParameter(o, g.SHADER_TYPE) === g.VERTEX_SHADER); return [g.getShaderSource(v), g.getShaderSource(L.find(o => o !== v))] };
  const [n0, f0] = src('cuit'), [n1] = src('inst'), [n2, f2] = src('sol'), [n3, f3] = src('eau'), R = { sommeil: false };
  const fr = relie(f0, [['centroid in vec3 vC,vL,vN,vS;in vec4 vX;', 'centroid in vec3 vC_,vL,vN,vS;in vec4 vX;in float vE;flat in float vT;in vec3 vM;' + FLAMME], ['void main(){vec3 N=normalize(vN),W=normalize(uCam-vS);', MATIERE.replace('__LUIT__', LUIT) + MARS_ + 'void main(){vec3 N=normalize(vN),W=normalize(uCam-vS);if(vT>2.5&&vT<242.5){o=baie(N,W);return;}if(vT>248.5||vT>246.5&&vT<247.5){o=mars(N,W);return;}matiere(N);'], ['occ=vL.r;}', 'E*=mix(uNuit,1.,vE);so*=mix(uNuit,1.,vE);occ=vL.r;}'], ['E=max(vL*vL*uLmax,', 'vec3 B=vL*vL*uLmax;if(vE<.995){vec3 Z=cube(N)+uSolC*nl*pcf(uOS,vS,N);B=mix(Z*min(1.,B.b/max(Z.b,1e-4))*uNuit,B,vE);}E=max(B,'], ['vec3 R=reflect(-W,N);', `if(uFlam.w>0.)E+=${LUIT}*(max(dot(N,normalize(uFlam.xyz-vS)),0.)*.9+.1)*mix(.45,1.,occ);if(uCle.w>0.)E+=cle(vS,N,.14)*mix(.35,1.,occ);vec3 R=reflect(-W,N);`]]);
  const P = R.P = {
    cuit: m.prog('ember_cuit', relie(n0, [['centroid out vec3 vC,', 'centroid out vec3 vC_,'], ['vC=c;', 'vC_=c;'], ['out vec4 vX;', 'out vec4 vX;out float vE;flat out float vT;out vec3 vM;uniform float uRelief;'], ['if(aV.x>0.){', 'vT=float(aK.y);vM=p;if(aK.y==247u){vec3 r=normalize(p);p=mix(r,p,uRelief);n=normalize(mix(r,n,uRelief));vM=p;}else if(aK.y==246u){float a=aV.x,f=sin(uT*5.3-a*5.5+p.z*37.);p+=n*f*.0085*a;p.y-=.010*a*a;c*=1.+.34*cos(uT*5.3-a*5.5+p.z*37.)*a;}else if(aV.x>0.){'], ['if(aK.y>0u)', 'if(aK.y==1u)'], ['c*=q.k.w;', 'vE=fract(q.k.w*.5)*2.;c*=floor(q.k.w*.5)*.02;']]), fr),
    inst: m.prog('ember_inst', relie(n1, [['centroid out vec3 vC,', 'centroid out vec3 vC_,'], ['vC=c;', 'vC_=c;'], ['out vec4 vX;', 'out vec4 vX;out float vE;flat out float vT;out vec3 vM;'], ['p=tq(iQ,p*iA.w)', 'vE=1.;vT=0.;vM=p*iA.w;if(iT.a<-1.5){float b=p.z<0.?-1.:1.,w=sin(iT.a*6.2832)*.46*b,h=0.;if(p.y<.6)h=.6;else if(abs(p.z)>.215&&p.y>.72){h=1.32;w*=-.8;}if(h>0.){float C=cos(w),S=sin(w),y=p.y-h;p.xy=vec2(p.x*C-y*S,p.x*S+y*C+h);}}p=tq(iQ,p*iA.w)'], ['vX.y+=iT.a;', 'vX.y=iT.a<-1.5?vX.y:iT.a<-.9?0.:vX.y+iT.a;']]), fr),
    sol: m.prog('ember_sol', n2, f2.slice(0, f2.indexOf('void main()')) + FLAMME + SOL), lueur: m.prog('ember_lueur', N_VOLUTE, F_VOLUTE),
    eau: m.prog('ember_eau', n3, relie(f3, [['void main(){', 'uniform float uPage;uniform vec4 uReflet[3];vec3 reflets(vec3 N,vec3 W){vec3 s=vec3(0);for(int i=0;i<3;i++){vec3 t=uReflet[i].xyz-vS;float q=dot(t,t);float k=pow(max(dot(normalize(vec3(N.x*.4,N.y,N.z*.4)+vec3(b(vS.xz*vec2(38.,74.)+uT*vec2(.9,1.6))-.5,0.,b(vS.zx*vec2(92.,40.)-uT*vec2(1.8,.7))-.5)*vec3(.20,0.,.42)),normalize(W+t/sqrt(q))),0.),420.);s+=vec3(1.,.62,.27)*uReflet[i].w*4.5*k*k/(q+.12);}return s;}void main(){'], ['if(a>-.25&&a<1.9){', 'if(a>0.&&a<1.9){'], ['uSolC*pow(max(dot(R,uSol),0.),220.)*3.', 'reflets(N,W)*(1.-e)+(1.-uPage)*uSolC*pow(max(dot(R,uSol),0.),220.)*3.']]))
  }, jet = m.prog('ember_jet', N_JET, F_JET), feu = m.prog('ember_feu', N_JET, F_FEU);
  const [so, pe, ca, ma] = s.sols, NM = s.j.notes.mars; pe.tri = ca.tri = ma.tri = 0; const gr = yield* matieres(g), U = { uPeint: 4, uCarte: 5, uGrain: 6, uMars: 7 }; for (const o of [...Object.values(P), jet, feu]) { g.useProgram(o.p); for (const k in U) if (o.u[k]) g.uniform1i(o.u[k], U[k]) }
  const F = R.F = new Float32Array(NF * 9), ordre = Array.from({ length: NF }, (_, i) => i), prof = new Float32Array(NF), d = s.j.soleil; R.nf = 0; R.flam = [0, 0, 0, 0]; R.coul = [3.6, 1.75, .62]; R.age = [99, 0]; R.feu = [0, 0, 0]; R.nuit = .34; R.jet = null; R.cle = [0, 0, 0, 0]; R.cleC = [1, .62, .30]; R.cleK = 1; R.t = 0; R.foyer = null; R.reflet = new Float32Array(12); R.astre = [0, 1, 0]; R.relief = 0;
  const avec = (noms, f) => { const a = noms.map(n => m.progs[n]); for (const n of noms) m.progs[n] = P[n]; g.activeTexture(g.TEXTURE4); g.bindTexture(g.TEXTURE_2D, pe.t); g.activeTexture(g.TEXTURE5); g.bindTexture(g.TEXTURE_2D, ca.t); g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, gr); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, ma.t); g.activeTexture(g.TEXTURE0); try { f() } finally { noms.forEach((n, i) => m.progs[n] = a[i]) } };
  const regle = (o, l) => { const u = o.u; g.useProgram(o.p); g.uniform1f(u.uNuit, R.nuit); g.uniform1f(u.uTt, R.t); g.uniform4f(u.uFlam, ...R.flam); g.uniform3f(u.uFlamC, ...R.coul); g.uniform4f(u.uCle, ...R.cle); g.uniform3f(u.uCleC, ...R.cleC); g.uniform1f(u.uCleK, R.cleK); if (u.uAge) g.uniform3f(u.uAge, R.age[0], R.age[1], 0); if (u.uFeu) g.uniform3f(u.uFeu, ...R.feu); if (u.uAstre) { g.uniform4f(u.uAstre, ...R.astre, ma.j.lmax); g.uniform4f(u.uAstreC, ...NM.c, NM.lm); g.uniform4f(u.uSolM, NM.rho, R.relief, 0, 1); g.uniform1f(u.uRelief, R.relief); g.uniform3f(u.uAmbM, ...NM.amb); g.uniform3f(u.uNord, ...NM.nord) } if (u.uPage) { g.uniform1f(u.uPage, R.age[1]); g.uniform4fv(u.uReflet, R.reflet) } if (u.uLune) { g.uniform3fv(u.uLune, d.d); g.uniform3fv(u.uLuneC, d.c); g.uniform3fv(u.uCielC, s.j.cube.slice(6, 9)) } };
  const D0 = s._dessine, L0 = s._lueurs;
  s._dessine = function (...a) { regle(P.cuit); regle(P.inst); regle(P.sol); regle(P.eau); avec(['cuit', 'inst', 'sol', 'eau'], () => D0.apply(this, a)) };
  s._lueurs = function (vp, mod_, vue, o) { // volutes triées du fond vers l'avant, puis la flamme, puis les lueurs
    const N = R.nf, S = this.L; for (let i = 0; i < N; i++) prof[i] = F[i * 9] * vue[2] + F[i * 9 + 1] * vue[6] + F[i * 9 + 2] * vue[10]; for (let i = 0; i < NF; i++) ordre[i] = i; for (let i = 1; i < N; i++) { const k = ordre[i], v = prof[k]; let j = i - 1; while (j >= 0 && prof[ordre[j]] > v) { ordre[j + 1] = ordre[j]; j-- } ordre[j + 1] = k }
    for (let i = 0; i < NF; i++) if (i < N) { const a = ordre[i] * 9; for (let k = 0; k < 9; k++) S[i * 9 + k] = F[a + k] } else S[i * 9 + 3] = 0; if (this.nl < NF) this.nl = NF; regle(P.lueur);
    avec(['lueur'], () => { L0.call(this, vp, mod_, vue, o); const trait = (p, J, k) => { const u = p.u; g.useProgram(p.p); g.uniformMatrix4fv(u.uVP, false, vp); g.uniformMatrix4fv(u.uMod, false, mod_); g.uniform3f(u.uX, vue[0], vue[4], vue[8]); g.uniform3f(u.uY, vue[1], vue[5], vue[9]); g.uniform3f(u.uA, J[0], J[1], J[2]); g.uniform3f(u.uD, J[3], J[4], J[5]); g.uniform2f(u.uDim, J[6], J[7]); g.uniform1f(u.uK, J[8] * k); g.uniform1f(u.uSerre, J[9]); g.uniform1f(u.uTt, R.t); g.uniform1f(u.uExpo, this.j.expo); g.bindVertexArray(m.vide); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }, k = 1 - (o.voile || this.voile)[3]; if (R.foyer) for (const [d, l, h, f, n] of [[-.055, 1.12, 1.10, .74, .37], [.045, .86, .86, 1, .71]]) trait(feu, [R.foyer[0] + vue[2] * d, R.foyer[1], R.foyer[2] + vue[10] * d, 0, 1, 0, R.foyer[3] * l, R.foyer[4] * h, f, n], k); if (R.jet) trait(jet, R.jet, k) })
  };
  return R
}

// ------------------------------------------------------------------ trajets
/** Courbe de Bézier rangée par longueur. */
function bezier(B) {
  const P = [], n = 80; let l = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, k = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3], p = [0, 1, 2].map(c => k.reduce((s, w, j) => s + w * B[j][c], 0)); if (i) l += V.long(V.sub(p, P[i - 1].p)); P.push({ p, l }) }
  for (let i = 0; i <= n; i++) P[i].d = V.norm(V.sub(P[Math.min(n, i + 1)].p, P[Math.max(0, i - 1)].p)); return { P, l }
}
const sur = (T, s) => { s = borne(s, 0, T.l); let i = 0; const n = T.P.length - 2; while (i < n && T.P[i + 1].l < s) i++; const a = T.P[i], b = T.P[i + 1], k = borne((s - a.l) / (b.l - a.l || 1)); return { p: V.lerp(a.p, b.p, k), d: V.norm(V.lerp(a.d, b.d, k)) } };
/** Ligne de points d'une note : même rangement que la courbe. */
function ligne(L) { const P = []; let l = 0; L.forEach((p, i) => { if (i) l += V.long(V.sub(p, L[i - 1])); P.push({ p, l }) }); P.forEach((q, i) => q.d = V.norm(V.sub(P[Math.min(P.length - 1, i + 1)].p, P[Math.max(0, i - 1)].p))); return { P, l } }
const vers = d => { const a = [d[2], 0, -d[0]], s = V.long(a); return s < 1e-4 ? [0, 0, 0, 1] : Q.axe(a, Math.atan2(s, d[1]) * 180 / Math.PI) };
const cap = (x, z) => Math.atan2(-z, x) * 180 / Math.PI, tourne = d => { const a = d * Math.PI / 360; return [0, sin(a), 0, cos(a)] };
const dist = w => { w = borne(w); const a = w ** 2.3, b = (1 - w) ** 1.7; return a / (a + b) };
/** Aller et retour avec un temps d'arrêt : longueur parcourue, sens, marche (0 ou 1). */
function navette(h, l, v, pause) { const T = l / v, C = 2 * (T + pause), u = mod(h, C); return u < T ? [u * v, 1, 1] : u < T + pause ? [l, 1, 0] : u < 2 * T + pause ? [l - (u - T - pause) * v, -1, 1] : [0, -1, 0] }
/** Un âge s'éveille quand le visiteur y arrive ; d : retard propre à chaque morceau. */
const eveil = (A, a, d) => lisse(0, 1, (a - A + 1.62 - .20 * d) / .30);

/** Point du ciel vu à (X, Y) demi-hauteurs du centre d'un cadrage, à la distance D. */
function viseur(C, X, Y, D) { const f = V.norm(V.sub(C.cible, C.oeil)), d = V.norm([-f[2], 0, f[0]]), u = V.cross(d, f), k = Math.tan(C.fov * Math.PI / 360); return V.add(C.oeil, V.mul(V.add(V.add(f, V.mul(d, X * k)), V.mul(u, Y * k)), D)) }
export const debut = (s, m) => dUnTrait(parEtapes(s, m));
export function* parEtapes(s, m) {
  const n = s.j.notes, r = hasard(11), h = [0, .35, 1.05, 1.9, 2.65], f = [0, 0, .7, 1.5, 2.3], N = s.j.pieces.length; let R = s.ember || null; if (!R) try { R = s.ember = yield* rendu(s, m || s.m); yield } catch (x) { console.warn('ember, rendu simple : ' + x.message); s.sols.forEach((o, i) => { if (i) o.tri = 0 }) }
  const W = new Map(n.fen.map(([p, a, x], i) => [s.num(p), { on: h[a] + .16 * (x + 2.2) * (a < 3 ? 1 : .5) + .35 * r(), off: 26.7 + f[a] + .8 * r(), veille: i % 5 === 1 && !/^(arc|bet|soc)/.test(p) }]));
  const M = s.j.pieces.map((p, i) => ({ A: n.eveil[i] || 1, d: s.centres[i] ? .55 * borne((s.centres[i][0] + 4) / 8) + .45 * r() - (/^(palais|mats_c|fanions|gens7)/.test(p.n) ? .9 : 0) : 0, b: { loco: 1.7, wagon0: 1.45, wagon1: 1.45, wagon2: 1.45, barque: 1.3, biplan: 1.5, station: 1.35, mars: 1.15 }[p.n] || (/^sol/.test(p.n) ? 2.3 : 1), w: W.get(i), feu: s.centres[i] && !p.m ? exp(-((s.centres[i][0] - n.feu[0]) ** 2 + (s.centres[i][2] - n.feu[2]) ** 2) * 1.4) : 0, l: /^lampe/.test(p.n), astre: false, mob: p.m }));
  const al = Array.from({ length: 200 }, () => [r(), r(), r(), r(), r()]), a = n.tir, T = [bezier([a, [a[0], a[1] + 1.5, a[2]], [1.95, 3.66, -4.42], [STATION[0] + .1, STATION[1], STATION[2]]]), bezier([a, [a[0], a[1] + 3.2, a[2]], V.sub(ORB, V.mul(AMARRE, 4.2)), V.sub(ORB, V.mul(AMARRE, 1.27))])];
  const q = al.map(b => Q.yxz(b[0] * 360, b[1] * 360, b[2] * 90)), pas = {}; for (const k in n.pas) pas[k] = ligne(n.pas[k]); if (s.inst.etincelle) s.inst.etincelle.sansOmbre = true; for (const T_ of T) { T_.te = []; for (let i = 0, w = 0; i < 50; i++) { const c = .10 + i * .082 * (1 + i * .012); while (w < 1 && dist(w) * T_.l < c) w += .002; T_.te.push(w) } }
  const e = { n, R, M, al, T, q, pas, route: ligne(n.route), rail: ligne(n.rail), etoiles: al.slice(100, 114).map((b, i) => [-3.7 + 3.5 * mod(i * .618, 1), 2.35 + 1.25 * b[1], -4.75 + .3 * b[2]]), souffle: -9, tir: { q: 0, u: 0, f: 99, r: 0, at: 0, bras: 0 }, dec: 0, lampe0: s.j.lampes.map(l => l.slice()) }; e.mars = [viseur(n.plongee, -.30, .50, 16), [18, 9, -2]]; e.nm = rougeoie(n, R); if (R) R.feu = [n.feu[0], n.feu[2], 0]; return e
}
export function agir(s, e) { e.souffle = e.h }
/** Place de Mars dans la page : calée sur le regard jusqu'à l'âge 2100, puis fixe, puis au loin à gauche. */
const RM = .92, LOIN = 21;
function rougeoie(n, R) {
  const C = n.ages[9], M = n.mars, f = V.norm(V.sub(C.cible, C.oeil)), p = M.penche * Math.PI / 180, bas = p2 => [p2[0], p2[1] * cos(p) - p2[2] * sin(p), p2[1] * sin(p) + p2[2] * cos(p)], c = V.sub(C.oeil, V.mul(bas(M.oeil), RM)), d = V.sub(c, C.oeil), k = Math.tan(C.fov * Math.PI / 360), z = V.dot(d, f), dr = V.norm([-f[2], 0, f[0]]), h = V.cross(dr, f); if (R) R.rm = RM;
  return { bas, c, D: z, X: V.dot(d, dr) / z / k, Y: V.dot(d, h) / z / k, loin: viseur(n.ages[8], .66, .44, LOIN), fin: viseur(n.ages[10], -.56, .36, 11), q: Q.axe([1, 0, 0], M.penche) }
}
function planete(s, e, a, mo, h) {
  const { n, nm, R } = e; let p, ech = RM, l = 0;
  if (a <= 8.12) { p = nm.loin; l = Math.atan2(n.ages[8].oeil[0] - p[0], n.ages[8].oeil[2] - p[2]) } else if (a < 9) { const C = trajet(n.ages, a), w = borne((a - 8.12) / .88), u = w * w * (3 - 2 * w), v = lisse(.10, 1, w); p = V.lerp(viseur(C, lerp(.66, nm.X, lisse(0, .85, w)), lerp(.44, nm.Y, v), LOIN * Math.pow(nm.D / LOIN, lerp(w, u, .5))), nm.loin, lisse(.10, 0, w)); l = Math.atan2(C.oeil[0] - p[0], C.oeil[2] - p[2]) * (1 - lisse(.55, 1, w)) }
  else { const w = lisse(9.08, 9.95, a); p = V.lerp(nm.c, nm.fin, w); ech = lerp(RM, .95, w) }
  const q = Q.mul(Q.axe([0, 1, 0], l * 180 / Math.PI), nm.q), t = v => V.add(p, V.mul(tourner(q, v), ech)); ech *= lisse(.55, .85, mo);
  s.poserQ('colonie', p[0], p[1], p[2], q, ech); if (R) { const o = trajet(n.ages, borne(a, 0, 10)).oeil; R.relief = a > 8.12 ? lisse(7, 2.2, V.long(V.sub(o, p))) : 0; const w = V.norm(V.sub(o, p)), x = V.norm([w[2], 0, -w[0]]), y = V.cross(w, x); R.astre = V.norm(V.lerp(V.add(V.add(V.mul(x, .74), V.mul(y, .40)), V.mul(w, .55)), tourner(q, n.mars.soleil), R.relief)) } e.surMars = a > 8.3 && mo > .5 ? t : null; return p
}
const tourner = (q, v) => { const a = V.cross(q, V.add(V.cross(q, v), V.mul(v, q[3]))); return V.add(v, V.mul(a, 2)) };
/** Horloge du pas de tir quand le visiteur parcourt la page : 0 prête, 1 en vol, 2 une nouvelle fusée monte du puits. */
function pasDeTir(e, a, dt) {
  const k = e.tir; k.f += dt; if (k.q === 0) { k.at = a >= 7.74 ? k.at + dt : 0; if (k.at > .2) { k.q = 1; k.u = 3.45; k.f = 3.45 - ALLUME } }
  else if (k.q === 1) { const loin = a > 9.4; k.u += dt * (loin && k.u > ALLUME ? 2.2 : 1); if (!loin && k.u > ATTENTE) k.u = Math.max(ATTENTE, Math.min(k.u, k.u - dt)); if (k.u > PART + VOL2) k.u = PART + VOL2; if (CALME && a < 7.7) { k.q = k.at = k.u = 0; k.f = 99; return k } if (CALME && !loin) k.u = k.f = Math.min(k.u, PART + 1.7), k.f -= ALLUME; if (a < 8.55 && k.u >= ATTENTE && (k.parti = (k.parti || 0) + dt) > (a > 7.7 ? 5 : .4)) { k.q = 2; k.r = 0; k.parti = 0 } }
  else { k.r += dt / 3.6; if (k.r >= 1) { k.q = 0; k.at = a >= 7.74 ? -2.5 : 0; k.u = 0 } }
  k.bras += ((k.q === 1 || k.q === 2 ? 1 : 0) - k.bras) * (1 - exp(-dt * 3.4)); return k
}
export function anime(s, t, dt, e) {
  e.h = e.h === undefined ? t : e.h + dt; const h = e.h, vu = e.vu ?? t, page = e.age !== undefined, { n, al, q, R, M: Pi } = e, P = s.P, [fx, fy, fz] = n.feu, [tx, ty, tz] = n.tir;
  if (page) e.a = e.age; if (e.m === undefined) e.m = page ? 1 : 0; else e.m += ((page ? 1 : 0) - e.m) * (1 - exp(-dt * 4)); if (e.m < .002) e.m = 0; const a = e.a ?? 0, mo = e.m, ici = A => mo ? lerp(1, eveil(A, a, .5), mo) : 1; let nf = 0;
  const volute = (x, y, z, r, c0, c1, c2, op, g) => { if (nf >= NF || op < .004) return; const F = R && R.F, o = nf++ * 9; if (!F) { s.lueur(nf - 1, x, y, z, r, [c0 * .5, c1 * .55, c2 * .7], op, 1); return } F[o] = x; F[o + 1] = y; F[o + 2] = z; F[o + 3] = r; F[o + 4] = c0; F[o + 5] = c1; F[o + 6] = c2; F[o + 7] = op; F[o + 8] = 1 + g * .98 }, lueur = (i, x, y, z, r, c, k, o = 0) => s.lueur(NF + i, x, y, z, r, c, k, R ? o : 0);
  // ---- fusée : attente, allumage, lente montée, accélération, rendez-vous
  let u, T, vol, V_, puits, neuve, bras, f; if (page) { const k = pasDeTir(e, a, dt); u = k.q === 1 ? k.u : 0; T = e.T[1]; V_ = VOL2; vol = u >= PART; puits = k.q === 2 ? lisse(0, .38, k.r) - lisse(.42, 1, k.r) : 0; neuve = k.q === 0 || k.q === 1 && !vol || k.q === 2 && k.r > .40; bras = k.bras; f = k.f; e.dec = u - mod(vu, L) } else { u = mod(vu + e.dec, L); T = e.T[0]; V_ = VOL; vol = u >= PART && u < ARRIVE; puits = u < 14 ? 0 : lisse(14.4, 17.2, u) - lisse(18.6, 23.4, u); neuve = u >= 18.4 || u < PART; bras = lisse(2.7, 3.7, u) - lisse(24.1, 25.5, u) + (u > 3.7 && u < 4.4 ? .03 * sin((u - 3.7) * 18) * exp(-(u - 3.7) * 5) : 0); f = u - ALLUME; e.tir.q = 0 }
  const w = (u - PART) / V_, c = vol ? dist(w) * T.l : 0, m = vol ? sur(T, c) : { p: [tx, ty, tz], d: [0, 1, 0] }, ech = page ? lerp(1, 1.12, lisse(2, 5, c)) : lerp(1, .03, lisse(.75, 2.5, c)), souffle = lisse(ALLUME, ALLUME + .7, u) * (u < PART + V_ ? 1 : 0) * (page ? lisse(.80, .62, w) : 1), force = souffle * (page ? 1 : lerp(1, .5, lisse(2.2, 3.4, c))) * (.93 + .07 * sin(h * 41) * sin(h * 23));
  const py = ty - 1.045 * puits, tr = u > ALLUME && u < PART + 1.2 ? .0035 * sin(h * 61) : 0; if (vol) s.poserQ('fusee', m.p[0] + tr, m.p[1], m.p[2], vers(m.d), ech); else s.poser('fusee', tx + tr, neuve ? (puits > 0 ? py : ty) : -9, tz, 0, 0, 0, 1);
  s.poser('plateau', tx, py - .042, tz); s.poser('bras', tx + .31, ty + .74, tz - .02, -104 * bras);
  const b0 = V.add(m.p, V.mul(m.d, .10 * ech)), lf = (.20 + .60 * lisse(0, 1.4, u - PART) - .26 * lisse(.9, 2.6, c) + .05 * sin(h * 37)) * souffle * ech, rf = .115 * ech * (.94 + .08 * sin(h * 53)); s.poser('flamme_fusee', 0, -9, 0, 0, 0, 0, 0);
  if (R) { R.t = h; R.jet = souffle > .01 && ech > .06 ? [b0[0], b0[1], b0[2], -m.d[0], -m.d[1], -m.d[2], rf * 1.9, lf * 1.35, .95 + .2 * sin(h * 47), .42] : null; const pf = V.add(m.p, V.mul(m.d, -.18 * ech)); R.flam[0] = pf[0]; R.flam[1] = Math.max(pf[1], vol ? -9 : ty + .02); R.flam[2] = pf[2]; R.flam[3] = force * lerp(.35, 1, ech) * (1 + .10 * sin(h * 29) * sin(h * 17)); R.age[0] = a; R.age[1] = mo }
  // ---- chaque âge s'éveille ; ses fenêtres s'allument en cascade
  const vif = 1 + 1.1 * exp(-Math.max(0, h - e.souffle) * 1.8) * (h - e.souffle < 6 ? 1 : 0), lum = (.8 + .12 * sin(h * 7.3) + .08 * sin(h * 12.9 + 1)) * vif, trem = (lum - .82) * .35; if (R) R.feu[2] = trem;
  const orb = mo * lisse(8.0, 8.7, a);
  for (let i = 0; i < Pi.length; i++) {
    const p = Pi[i], o = i * 16; let v = mo ? lerp(1, eveil(p.A, a, p.d), mo) : 1, k = v;
    if (p.w) { const W = p.w, x = u - W.on, y = W.off - u, t0 = page || W.veille ? 1 : x < 0 || y < 0 ? 0 : x < .07 ? .9 : x < .15 ? .2 : y < .08 ? .3 : 1; k = t0 * (v < .30 ? 0 : v < .42 ? .8 : v < .55 ? .15 : v); if (!page) v = Math.min(v, t0 > 0 ? 1 : .30); P[o + 14] = k } else if (p.l) P[o + 14] = v < .5 ? 0 : v;
    else if (!p.mob) P[o + 14] = v; const b = p.b * (1 + trem * p.feu) * (p.astre ? 1 + 1.1 * orb : 1); P[o + 15] = R ? 2 * Math.round(b * 50) + borne(v, 0, .999) : b * lerp(.34, 1, v)
  }
  for (let i = 1; i < 3; i++) { const l = s.j.lampes[i], l0 = e.lampe0[i], k = ici(9); for (let j = 4; j < 7; j++) l[j] = l0[j] * k } for (let j = 4; j < 7; j++) s.j.lampes[0][j] = e.lampe0[0][j] * (1 + trem);
  if (R) { const i = Math.round(a), c = CLES[i], f = c ? mo * (1 - lisse(.30, .47, Math.abs(a - i))) : 0; if (f > .002) { R.cle[0] = c[0]; R.cle[1] = c[1]; R.cle[2] = c[2]; R.cleC = c[4] ? FROID : CHAUD; R.cleK = c[5] || 1 } R.cle[3] = f * (c ? c[3] : 0) * (1 + .5 * trem) }
  const fin = lerp(1, .55, mo * lisse(1.6, .3, a));
  // ---- le feu : langues, étincelles, braises qui deviennent étoiles
  if (R) { const g = Math.sqrt(vif) * (.97 + .05 * sin(h * 6.1) * sin(h * 2.3)); R.foyer = [fx, fy + .004, fz, .168 * (1 + .10 * (g - 1)), .44 * g]; R.reflet.set([fx, .34, fz, .26 * mo * lum]) }
  lueur(0, fx, fy + .19, fz - .20, R ? .52 : .44, [2.0, 1.10, .34], (R ? .28 : .8) * lum, -1); if (R) lueur(35, fx, fy + .24, fz - .24, .95, [2.0, 1.10, .34], .04 * lum, -1); lueur(1, fx, fy + .05, fz + .02, .30, [1.8, .85, .22], (R ? .10 : .5) * lum, -1);
  for (let i = 0; i < 28; i++) { const b = al[i + 10], w = mod(h / (1.3 + b[0] * 1.3) + b[1], 1), g = b[2] * 6.28 + 2.2 * w; s.copie('etincelle', i, fx + cos(g) * (.03 + .13 * w) * (.4 + b[3]) + .12 * w * w, fy + .14 + (.35 + .75 * b[4]) * Math.pow(w, .8) * Math.sqrt(vif), fz + sin(g) * (.03 + .1 * w), (1 - w * w) * (.45 + .6 * b[3]) * fin, q[i], [1, lerp(.62, .22, w), lerp(.2, .02, w)], lerp(.8, -.7, w)) }
  for (let i = 0; i < 14; i++) {
    const b = al[i + 60], E = e.etoiles[i], w = mod(h / 15.4 + i / 14, 1), v = borne(w / .46), g = 1 - (1 - v) ** 2.4, x = lerp(lerp(fx, fx + .5 * (b[0] - .3), g), lerp(fx + .5 * (b[0] - .3), E[0], g), g), y = lerp(lerp(fy + .2, 2.3 + b[1], g), lerp(2.3 + b[1], E[1], g), g), z = lerp(lerp(fz, -2.2, g), lerp(-2.2, E[2], g), g) + .06 * sin(h * 2 + i) * (1 - v), k = lisse(0, .03, w) * lisse(1, .92, w), c_ = lisse(.35, .95, v), p = .75 + .25 * sin(h * 3.1 + i * 2.4);
    s.copie('etincelle', 28 + i, x, y, z, k * lerp(.8, .95, c_) * (v < 1 ? 1 : p) * lerp(fin, 1, c_), q[i], [1, lerp(.5, .95, c_), lerp(.12, 1.1, c_)], lerp(.6, 1.6, c_)); lueur(2 + i, x, y, z, lerp(lerp(.055, .030, mo), .042, c_), [lerp(3, 1.8, c_), lerp(1.4, 2.1, c_), lerp(.6, 2.8, c_)], .20 * k * p * lerp(1, lerp(.30, 1, c_), mo), -1)
  }
  // ---- éclairage du chemin, balise, fumée de l'usine
  n.lampes.forEach(([x, y, z, g, A], i) => lueur(60 + i, x, y, z + (i > 12 ? 0 : .02), i > 12 ? .044 : .066, [3.0, 1.5 + g * .2, .4 + g * .2], .25 * ici(A))); const e9 = ici(9), bl = Math.pow(.5 + .5 * sin(h * 2.4), 6) * e9; s.eclat('portique', .25 * e9 + 1.6 * bl); lueur(29, tx + .36, ty + 1.175, tz - .06, .085, [4.2, .62, .34], .5 * bl);
  const e6 = ici(6); for (let i = 0; i < 12; i++) { const w = mod(h * .11 + i / 12, 1), [x, y, z] = n.fumee, b = al[i + 20]; volute(x + w * lerp(.55, -.46, mo) + .05 * w * sin(i * 7 + h * .5), y + .02 + w * lerp(.50, .40, mo) + .03 * sin(i * 3) * w, z - .06 * w + .05 * w * (b[0] - .5), lerp(.028, .036, mo) + lerp(.15, .17, mo) * w, .62, .62, .70, lerp(.50, .66, mo) * e6 * lisse(0, .10, w) * lisse(1, .30, w), b[1]) }
  vie(s, e, h, a, ici, volute, lueur, dt, mo);
  // ---- vapeur avant l'allumage
  const vap = page ? (e.tir.q === 0 || u < ALLUME + .3 && u > 0 ? .4 * lisse(6.5, 7.2, a) + .6 * lisse(7.45, 7.8, a) : 0) : Math.max(lisse(25.6, 28, u), lisse(5.0, 4.4, u) * (u < 10 ? 1 : 0)); if (vap > 0) for (let i = 0; i < 14; i++) { const w = mod(h * .40 + i / 14, 1), k = i % 2, b = al[i + 80]; volute(tx + (k ? .10 : -.09) + (k ? 1 : -.7) * w * (.26 + .16 * b[2]), ty + (k ? .52 : .09) - w * (k ? .22 : .03) + .05 * b[1], tz + .09 + .10 * w, .022 + .12 * w, .95, 1., 1.08, .42 * vap * lisse(0, .12, w) * lisse(1, .25, w), b[3]) }
  // ---- nuée du décollage : elle roule au sol, déborde du palier, se dissipe ; puis la colonne laissée par la fusée
  if (f > 0 && f < 16) {
    for (let i = 0; i < 62; i++) { const b = al[i + 90], te = .02 + 3.3 * (i / 62) ** 1.15, g = f - te, l = 5 + 4.5 * b[0]; if (g <= 0 || g > l) continue; const an = b[1] * TAU, D = (.34 + 1.05 * b[2]) * (1 - exp(-g * .95)), de = Math.max(0, D - .56), r = (.075 + .17 * b[4]) * (1 - exp(-g * 2.2)) * (1 + .11 * g); volute(tx + cos(an) * D * 1.12 + .03 * g, ty + .02 + r * .55 + (.03 + .16 * b[3]) * (1 - exp(-g * .5)) - .55 * lisse(0, .9, de), tz + sin(an) * D * .72, r, .86, .87, .92, .80 * lisse(0, .22, g) * lisse(l, l * .30, g), i === 31 ? .21 : b[3]) }
    for (let i = 0; i < 48; i++) { const te = PART - ALLUME + T.te[i] * V_, g = f - te, b = al[i + 150], l = 3.4 + 3.2 * b[0]; if (g <= 0 || g > l) continue; const w = dist(T.te[i]) * T.l, o = sur(T, w), k = page ? 1 : lerp(1, .22, lisse(.75, 2.5, w)), r = (.062 + .040 * b[4]) * k * (.62 + .38 * (1 - exp(-g * 4))) * (1 + .50 * g), rc = (.17 + .28 * lisse(.2, .9, w)) * k; volute(o.p[0] - o.d[0] * rc + .055 * g * (b[1] - .1) + .045 * (b[3] - .5) * k, Math.max(ty + .06, o.p[1] - rc * o.d[1]) - .03 * g, o.p[2] - o.d[2] * rc + .05 * (b[2] - .5) * k, r, .90, .90, .95, .74 * lisse(.02, .16, g) * lisse(l, l * .22, g), b[2]) }
  }
  for (let i = 0; i < 18; i++) { const b = al[i + 40], g = f - b[0] * 1.6, w = g / (.7 + b[1] * .5), k = b[2] * TAU; if (w <= 0 || w >= 1) s.copie('etincelle', 42 + i, 0, -9, 0, 0); else s.copie('etincelle', 42 + i, tx + cos(k) * (.12 + 1.0 * w * b[3]), ty + .05 + .7 * b[4] * w - 1.0 * w * w, tz + .1 + sin(k) * (.1 + .6 * w), (1 - w) * 1.1, q[i], [1, .5, .12], .8) }
  const pf = ech > .06 ? V.add(m.p, V.mul(m.d, -.02 * ech)) : m.p; lueur(30, pf[0], pf[1] - .06 * ech, pf[2] + .08, .10 + .21 * ech, [3.0, 1.75, .80], .40 * force * lerp(.6, 1, ech)); lueur(31, pf[0], pf[1] - .12 * ech, pf[2] + .2, .2 + .62 * ech, [1.05, .92, .80], .13 * force * ech);
  const pt = page ? 0 : lisse(1.7, 2.7, c) * (vol ? 1 : 0); lueur(32, m.p[0], m.p[1], m.p[2] + .06, .095, [4.4, 4.2, 4.4], pt * (1 + .2 * sin(h * 9))); for (let i = 0; i < 12; i++) { if (!pt) { lueur(40 + i, 0, -9, 0, 0, [0, 0, 0], 0); continue } const w = sur(T, c - .03 - i * .055).p, k = 1 - i / 12; lueur(40 + i, w[0], w[1], w[2] + .04, .022 + .03 * k, [2.6, 2.3, 2.4], .55 * pt * k * k) }
  lueur(33, tx, ty - .03, tz + .10, .34, [2.2, 1.5, 1.1], .5 * puits);
  // ---- le ciel : Mars tourne, la station attend
  const or = orb, g = page ? u - PART - VOL2 : u - ARRIVE, choc = !page && g > 0 ? exp(-g * 1.6) : 0, S = V.lerp(STATION, ORB, or), pres = mo > .5 && a > 7, Ma = mo > .5 ? V.lerp(e.mars[0], e.mars[1], lisse(1.6, 2.4, a)) : MARS;
  if (pres) s.poser('mars', 0, -9, 0, 0, 0, 0, 0); else s.poser('mars', Ma[0], Ma[1] + .015 * sin(h * .4), Ma[2], h * 5, 0, 14, mo > .5 ? 1.75 : 1); if (pres) planete(s, e, a, mo, h); else { s.poser('colonie', 0, -9, 0, 0, 0, 0, 0); e.surMars = null }
  colonie(s, e, h, a, lueur);
  s.poser('station', S[0] - .035 * choc * sin(g * 5) + .03 * sin(h * .21), S[1] + .02 * sin(h * .33), S[2], 24 + 7 * sin(h * .17), 14 + 3 * sin(h * .23), -9 + 5 * choc * sin(g * 4), lerp(1, 2.35, or) * lerp(1, lisse(7.45, 7.85, a), mo)); s.eclat('station', (1 + 2.2 * choc) * ici(8.6)); lueur(34, STATION[0], STATION[1], STATION[2] + .1, .08 + .17 * choc, [3.0, 3.0, 3.4], .85 * choc); if (R) R.nf = nf
}
/** La colonie vit : un véhicule fait l'aller-retour, les serres et le grand dôme luisent, la Terre est une étoile bleue. */
function colonie(s, e, h, a, lueur) {
  const t = e.surMars, n = e.n, v = eveil(10, a, .3); if (!t) { s.poser('rover_mars', 0, -9, 0, 0, 0, 0, 0); return }
  const L = e.piste || (e.piste = ligne(n.mars.rover)), [d, sens] = navette(h, L.l, .022, 3), o = sur(L, d), u = V.norm(o.p), f = V.mul(V.norm(V.sub(o.d, V.mul(u, V.dot(o.d, u)))), sens), c = t(o.p), q = repere(V.sub(t(V.add(o.p, f)), c), V.sub(t(V.add(o.p, u)), c)); s.poserQ('rover_mars', c[0], c[1], c[2], q, RM);
  n.mars.serres.forEach((p, i) => { const w = t(V.mul(p, 1.02)); lueur(40 + i, w[0], w[1], w[2], .085, [.9, 1.0, .35], .14 * v) });
  const T = viseur(trajet(n.ages, a), .40, .60, 40), k = lisse(8.7, 9, a) * lisse(9.6, 9.3, a); lueur(45, T[0], T[1], T[2], .34, [2.0, 3.4, 6.0], 1.1 * k * (.92 + .08 * sin(h * 2.1)))
}
/** Quaternion d'un repère : avant (axe x du modèle), haut (axe y). */
function repere(x, y) { x = V.norm(x); const z = V.norm(V.cross(x, y)); y = V.cross(z, x); const t = x[0] + y[1] + z[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4] } if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s] } if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s] } const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s] }
// lanterne qui accompagne le visiteur : x, y, z, force, blanche
const CHAUD = [1, .62, .30], FROID = [.80, .90, 1.05], CLES = [null, [-1.16, .84, -2.22, .050], [-.34, 1.20, -2.74, .060], [1.40, 1.06, -1.62, .070], [1.80, .40, -.38, .105], [2.72, 1.52, -1.58, .170], [3.20, 1.36, -2.08, .085], [1.46, 1.70, -3.10, .050], [1.86, 2.02, -3.34, .050, 1], null, [ORB[0] - 2.2, ORB[1] + 1.5, ORB[2] + 3.4, .42, 1, .16]];
// ------------------------------------------------------------------ la vie de chaque âge
const TEINTE = [1.25, 1.1, 1.0], PRE = [[-1.10, -2.11, 30], [-1.00, -2.20, 150], [-1.16, -2.27, 250], [-1.44, -2.18, -30], [-.93, -2.08, 95], [-1.06, -2.33, 10]];
function vie(s, e, h, a, ici, volute, lueur, dt, mo) {
  const { n, pas, al, route, rail } = e, ombre = (k, c = TEINTE, f = 1) => { k = lerp(.30, 1, k) * f; return [c[0] * k, c[1] * k, c[2] * k] };
  const marche = (nom, i, L, k, ech, A, c) => { const [d, sens, va] = k, o = sur(L, d), v = ici(A), ph = mod(d / (ech * 1.9), 1); s.copie(nom, i, o.p[0], o.p[1] + (va ? .018 * ech * Math.abs(cos(ph * TAU)) : 0), o.p[2], ech, tourne(cap(o.d[0] * sens, o.d[2] * sens)), ombre(v, c), va ? -2 - ph : 0) };
  // 1 : on rapporte du bois au feu, l'éclaireur part vers la colline, une pirogue remonte le chenal
  marche('gens_a', 0, pas.bois, navette(h, pas.bois.l, .085, 2.2), .112, 1, [1.6, 1.15, .85]); marche('gens_a', 1, pas.eclaireur, navette(h + 3, pas.eclaireur.l, .075, 3.5), .108, 1.4); s.nombre('gens_a', 2);
  { const u = h * .045, x = -3.45 + .10 * sin(u * 1.3), z = -.95 + .62 * sin(u), dz = cos(u) * .62 * .045, dx = .10 * 1.3 * cos(u * 1.3) * .045, c = cap(dx, dz); s.poser('pirogue', x, .004 + .004 * sin(h * 1.7), z, c, 2 * sin(h * 2.1), 0); s.sillage(0, x, z, Math.atan2(dz, dx), .35) }
  // 2 : le village, les chèvres, le char à bœufs sur la route, la barque
  marche('gens_b', 0, pas.village, navette(h, pas.village.l, .055, 2.5), .070, 2); marche('gens_b', 1, pas.village, navette(h + 21, pas.village.l, .047, 4), .066, 2); s.nombre('gens_b', 2);
  for (let i = 0; i < 6; i++) { const b = al[i + 5], [x, z, c] = PRE[i], u = h * (.10 + .05 * b[0]) + b[1] * 9; s.copie('chevre', i, x + .022 * sin(u), .421, z + .016 * cos(u * 1.3), .060 + .008 * b[2], tourne(c + 26 * sin(u * .8)), ombre(ici(2))) }
  { const [d, sens] = navette(h, 1.05, .035, 5), o = sur(route, 1.05 + d); s.copie('char', 0, o.p[0], o.p[1], o.p[2], .050, tourne(cap(o.d[0], o.d[2]) + (sens < 0 ? 180 : 0)), ombre(ici(2.4))) }
  { const u = h * .05, x = -.35 + .5 * sin(u), z = -.42 + .10 * cos(u * 1.4), dx = cos(u), dz = -.28 * sin(u * 1.4); s.poser('barque', x, .004 + .005 * sin(h * 1.3), z, cap(dx, dz), 2.5 * sin(h * 1.1), 0); s.sillage(1, x, z, Math.atan2(dz, dx), .5) }
  // 3 : l'agora ; 4 : les arbres tombent un à un devant les champs, la rue, la charrette, les cochons
  n.arbres.forEach(([x, y, z, k, c], i) => { const w = mo * lisse(2.74 + .26 * mod(i * .618, 1), 2.40 + .26 * mod(i * .618, 1), a); if (w < .01) s.copie('pin', i, 0, -9, 0, 0); else s.copie('pin', i, x, y, z, k * w, Q.yxz(c, 0, 70 * (1 - w)), ombre(ici(1.5))) });
  for (let i = 0; i < 3; i++) marche('gens_c', i, pas.agora, navette(h + i * 7.3, pas.agora.l, .045 + .006 * i, 2 + i), .062, 3); s.nombre('gens_c', 3);
  for (let i = 0; i < 3; i++) marche('gens_d', i, pas.rue, navette(h + i * 8.7, pas.rue.l, .042 + .005 * i, 2 + i), .050, 4); s.nombre('gens_d', 3);
  { const [d, sens] = navette(h + 6, 1.1, .05, 4), o = sur(route, 2.15 + d * .75); s.copie('charrette', 0, o.p[0], o.p[1], o.p[2], .040, tourne(cap(o.d[0], o.d[2]) + (sens < 0 ? 180 : 0)), ombre(ici(4))) }
  for (let i = 0; i < 3; i++) { const b = al[i + 15]; s.copie('cochon', i, .60 + .10 * b[1], .76, -2.02 + .06 * b[2], .046, tourne(b[3] * 360 + 20 * sin(h * .4 + i * 2)), ombre(ici(4))) }
  // 5 : la caraque entre dans l'anse, le moulin tourne
  e.tc = a > 2.8 && a < 5.3 ? (e.tc || 0) + dt : 0;
  { const u = h * .06, k = mo, v = ici(5), w = 1 - exp(-e.tc / 30), dx = lerp(-sin(u), -.80, k), dz = lerp(.12 * cos(u), .60, k), x = lerp(2.35 + 1.0 * cos(u), 1.34 - .34 * w, k), z = lerp(-.36 + .12 * sin(u), -.40 + .255 * w, k), c = cap(dx, dz), R_ = e.R && e.R.reflet;
    s.copie('caraque', 0, x, -.004 + .006 * sin(h * .9), z, lerp(1, .92, k), Q.mul(tourne(c), Q.yxz(0, 1.8 * sin(h * .8), 1.6 * sin(h * .6))), ombre(v, [1.95, 1.74, 1.50])); s.sillage(2, x, z, Math.atan2(dz, dx), .8);
    s.poser('ailes', ...n.moulin, 0, 0, h * 26);
    const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; lueur(16, x - .30 * ux, .262, z - .30 * uz + .03, lerp(.050, .034, k), [3.2, 1.9, .7], lerp(.30, .22, k) * v); if (R_) R_.set([x - .30 * ux, .24, z - .30 * uz, .034 * v * k], 4) }
  // 6 : le train fait la navette sur le viaduc
  if (e.age !== undefined && (a < 4.35 || e.ht === undefined)) e.ht = 31.4; else e.ht = (e.ht ?? 0) + dt;
  { const h = e.ht, C = 28, S = u => { u = mod(u, C); return lerp(.78, rail.l - .66, lisse(0, 10, u) - lisse(14, 24, u)) }, d = S(h), v = Math.abs(S(h + .1) - S(h - .1)) * 5, e6 = ici(6); for (const [nom, x, l] of [['loco', .3768, .22], ['wagon0', -.0432, .10], ['wagon1', -.2769, .10], ['wagon2', -.5107, .10]]) { const p = sur(rail, d + x + l).p, r = sur(rail, d + x - l).p; s.poser(nom, (p[0] + r[0]) / 2, p[1], (p[2] + r[2]) / 2, cap(p[0] - r[0], p[2] - r[2])); s.eclat(nom, e6) }
    for (let i = 0; i < 8; i++) { const w = mod(h * .55 + i / 8, 1), g = w / .55, o = sur(rail, S(h - g) + .47).p; volute(o[0] + .03 * w, o[1] + .13 + .17 * w, o[2], .016 + .058 * w, .92, .90, .92, .55 * e6 * lerp(.35, 1, borne(v * 6)) * lisse(0, .08, w) * lisse(1, .3, w), al[i][2]) } }
  for (let i = 0; i < 2; i++) marche('gens_f', i, pas.usine, navette(h + i * 11, pas.usine.l, .042 + .006 * i, 2 + i), .042, 6); marche('gens_f', 2, pas.arcades, navette(h + 4, pas.arcades.l, .045, 3), .042, 6); marche('gens_f', 3, pas.trottoir, navette(h, pas.trottoir.l, .03, 3), .040, 7); s.nombre('gens_f', 4);
  // 7 : les délégués montent les degrés du conseil
  for (let i = 0; i < 3; i++) { const L = pas['palais' + i % 2], d = mod(h * .034 + i * L.l * .37, L.l); marche('gens_g', i, L, [d, 1, 1], .040 * lisse(0, .05, d) * lisse(0, .035, L.l - d), 7) } s.nombre('gens_g', 3);
  const libre = 1 - mo * lisse(4.7, 5.0, a) * lisse(7.0, 6.75, a); // pas de voiture sous le nez du visiteur devant l'usine et le conseil
  // 7 à 9 : les voitures montent et descendent la grande courbe
  const auto = (nom, i, L, d, sens, a0, a1, ech, A) => { if (L === route) ech *= libre; const o = sur(L, d), nx = -o.d[2] * sens * .036, nz = o.d[0] * sens * .036, v = ici(A); s.copie(nom, i, o.p[0] + nx, o.p[1] + .003, o.p[2] + nz, ech * lisse(0, .12, d - a0) * lisse(0, .12, a1 - d) * lisse(.3, .7, v), Q.mul(tourne(cap(o.d[0] * sens, o.d[2] * sens)), Q.axe([0, 0, 1], Math.asin(borne(o.d[1] * sens, -1, 1)) * 180 / Math.PI)), ombre(v), v < .5 ? -1 : 0) };
  const boucle = (h_, v, p, a0, l) => { const u = mod(h_ * v + p * 2 * l, 2 * l); return u < l ? [a0 + u, 1] : [a0 + 2 * l - u, -1] }, av = e.pas.avenue;
  for (let i = 0; i < 2; i++) auto('auto_a', i, route, ...boucle(h, .12, .05 + i * .4, 4.35, 2), 4.35, 6.35, .036, 7); for (let i = 0; i < 4; i++) i < 3 ? auto('auto_b', i, av, ...boucle(h, .13, .1 + i * .25, 0, av.l), 0, av.l, .033, 8) : auto('auto_b', i, route, ...boucle(h, .12, .25, 4.35, 2), 4.35, 6.35, .034, 8); for (let i = 0; i < 3; i++) i ? auto('auto_c', i, route, ...boucle(h, .12, .45 + i * .2, 4.35, 2), 4.35, 6.35, .036, 9) : auto('auto_c', i, av, ...boucle(h, .13, .1 + 3 * .25, 0, av.l), 0, av.l, .034, 9);
  { const u = h * .22, x = 2.55 + .85 * cos(u), z = -2.2 + .75 * sin(u), v = ici(7); s.poser('biplan', x, 1.95 + .06 * sin(u * 2.3) + (v < .02 ? -20 : 0), z, cap(-sin(u), cos(u) * .88), 22, 0) }
  const e8 = ici(8); for (let i = 0; i < 4; i++) { const w = mod(h * .035 + i * .25, 1), p = [-4 + 8 * w, 3.0 + .5 * sin(w * 3.1) + .16 * i, -4.6], k = e8 * lisse(0, .06, w) * lisse(1, .94, w); lueur(52 + i, ...p, .035, [2.4, 2.5, 3.0], .7 * (1 - mo) * k * (.7 + .3 * sin(h * 5 + i)));
    const f = mod(h * .015 + i * .25, 1), y_ = lerp(-54, 8, f) * Math.PI / 180, z_ = (26.5 + (i % 2 ? 3.2 : -2.2) - 10 * (f - .5) ** 2) * Math.PI / 180, d_ = 1.75 + .18 * (i % 3), v = mo * lisse(6.3, 6.75, a) * lisse(7.74, 7.42, a) * lisse(0, .07, f) * lisse(1, .93, f); if (v < .01) s.copie('satellite', i, 0, -9, 0, 0); else s.copie('satellite', i, 1.62 + d_ * sin(y_) * cos(z_), 1.80 + d_ * sin(z_), -2.60 - d_ * cos(y_) * cos(z_), .125 * v, Q.yxz(34 - 40 * f + 9 * sin(h * .11 + i), 30 + 6 * sin(h * .13 + i * 2), -10 + 14 * f), [1.7, 1.7, 1.8]) }
  n.mats.forEach(([x, y, z], i) => { s.copie('rotor', i, x, y, z, .0074, Q.axe([0, 0, 1], h * (38 + 7 * i) + i * 40), ombre(ici(9), [1.2, 1.2, 1.25])) });
  for (let i = 0; i < 3; i++) marche('gens_i', i, pas.dalle, navette(h + i * 5, pas.dalle.l, .02 + .003 * i, 4), .038, 9); for (let i = 0; i < 2; i++) marche('gens_i', 3 + i, pas.bureau, navette(h + i * 12, pas.bureau.l, .040 + .006 * i, 2.5), .038, 8); s.nombre('gens_i', 5)
}
