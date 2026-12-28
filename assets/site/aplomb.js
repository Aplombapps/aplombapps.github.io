// Le site Aplomb. Chaque application est une maquette en morceaux dans l'espace : elle n'est entière que d'un seul point de vue, celui où le fil est d'aplomb.
// Les textes sont dans les pages HTML ; ce programme pose la scène dessous et relie les pages entre elles sans les recharger.
import { Moteur, V, M4, RAD, lerp, borne, lisse, mod, hasard, trajet, Ressort } from './moteur.js';
import { $, $$, el, hex, exact, css, affichee, entete, bords, finBords, barre, Reserve, boucle, Corde, cadrer, entre, rayon, camMonde, REDUIT, PARAMS } from './outils.js';
import { Mots, EFFETS } from './lettres.js';
import { compte } from './compte.js';
if (!self.__repli) throw 0; // réseau trop lent : la page est déjà passée en images fixes, le programme arrive trop tard

const CAT = JSON.parse($('#catalogue').textContent), DIT = CAT.mots, corps = document.body;
const ST = [{ id: 'accueil', nom: DIT.accueil, scene: 'accueil', lignes: [], c: CAT.couleur, e: CAT.encre, a: CAT.intro, u: CAT.qui }, ...CAT.apps], N = ST.length;
const HERO = { oeil: [.3, 5.4, 14.8], cible: [.05, 1.12, -2.45], fov: 25 }, R = V.long(V.sub(HERO.oeil, HERO.cible)), C = HERO.cible, ANGLE = 64, W = .40; // W : part du déplacement ressentie par le fil
let derniere = -1; // dernière page ouverte
const st = k => ST[mod(k, N)], indice = id => ST.findIndex(s => s.id === id), titre0 = document.title;
const clair = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2], ecart = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
ST.forEach((s, i) => { s.fondC = hex(s.c); s.encreC = hex(s.e); s.Y = clair(s.encreC); s.fondL = exact(s.fondC); s.encreL = exact(s.encreC); if (s.t) s.tons = s.t.map(([c, e]) => ({ C: hex(c), L: exact(hex(c)), e, E: exact(hex(e)), Y: clair(hex(e)) })); const g = hasard(i * 97 + 5); s.EL = Array.from({ length: 40 }, () => .5 + g() * 1.15) });

// ------------------------------------------------------------------ pages : lues dans leur vrai fichier, gardées en mémoire
const livre = new Map(), extrait = d => ({ main: d.querySelector('main'), titre: d.title, langue: d.querySelector('#langue').getAttribute('href') });
const lire = u => { if (!livre.has(u)) livre.set(u, fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.text() }).then(t => extrait(new DOMParser().parseFromString(t, 'text/html'))).catch(e => { livre.delete(u); throw e })); return livre.get(u) };
livre.set(location.pathname, Promise.resolve(extrait(document)));
const annonce = corps.appendChild(el('<div class="vh" aria-live="polite"></div>')), dit = t => annonce.textContent = t;
/** Panneau : le contenu d'une page de liste, par-dessus la scène. Il n'existe que pendant qu'il est ouvert. Il a sa propre entrée d'historique : le bouton Retour le ferme. deja : cette entrée existe (page rechargée, ou retour depuis une page de la liste). */
let enTrop = false, sourd = -1e4; // enTrop : on quitte le panneau par un de ses liens, la page suivante prend la place de son entrée ; sourd : heure du retour demandé par le programme lui-même
const empile = u => { history[enTrop ? 'replaceState' : 'pushState'](null, '', u); enTrop = false }, laisse = d => { d.parti = enTrop = true; d.close() }, adresseIci = () => ouverte >= 0 ? adresse : CAT.base + (arrive > 0 ? '#' + ST[arrive].id : '');
async function panneau(u, deja) {
  const z = demande; let p; try { p = await lire(u) } catch { if (z === demande) location.href = u; return } if ($('dialog') || z !== demande || mort) return;
  const d = el(`<dialog class="feuille" aria-labelledby="feuille-t"><button type="button" class="ferme">${DIT.fermer}</button><div></div></dialog>`); $('div', d).append(...[...p.main.childNodes].map(n => n.cloneNode(true))); const h = $('h1', d); h.id = 'feuille-t'; h.tabIndex = -1; h.autofocus = true;
  $('.ferme', d).onclick = () => d.close(); d.onclick = e => { const b = d.getBoundingClientRect(); if (e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close() };
  if (!deja) history.pushState({ ...history.state, panneau: u }, ''); d.onclose = () => { d.remove(); if (d.parti) return; sourd = performance.now(); history.back() }; corps.append(d); d.showModal(); corde.pousse(1.1)
}

// ------------------------------------------------------------------ moteur, fil, état
EFFETS.rideau = [`#version 300 es\nout vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`, `#version 300 es\nprecision highp float;in vec2 vU;out vec4 o;uniform vec4 uC;uniform vec4 uG;uniform vec2 uF;void main(){float y=1.-vU.y,a=uG.w*(uG.x>2.5?(1.-smoothstep(uG.y,uG.z,y))*smoothstep(uF.x,uF.y,vU.x):uG.x>1.5?max(1.-smoothstep(uG.y,uG.y+uF.x,y),smoothstep(uG.z-uF.y,uG.z,y)):1.-smoothstep(uG.y,uG.z,uG.x<.5?vU.x:vU.y));a=max(a,uC.a);o=vec4(uC.rgb*a,a);}`];
const toile = el('<canvas id="toile" aria-hidden="true"></canvas>'), sonde = el('<i id="sonde" aria-hidden="true"><b>000</b></i>'); corps.prepend(toile, sonde);
const m = new Moteur(toile, { seuil: 1.5, halo: .3, vignette: 0, dprMax: 2, doux: EFFETS, aLaMain: PARAMS.has('main'), double: /^Apple/.test(navigator.vendor) || PARAMS.has('double'), perdu: () => relance() }), r = new Reserve(m, 5), p = new Ressort(0, 14, 1), corde = new Corde(14, 1.62, 15.5);
// quand la 3D s'arrête, la page redevient une page ordinaire, avec ses images et ses vrais liens. mort : le programme ne touche plus à rien
let mort = false; const relancee = history.state && history.state.relance || 0, simple = self.__repli;
/** Où en est la lecture : la partie sous les yeux, et sa place dans l'écran. */
const lieu = () => { const h = innerHeight, k = NA && sY > pos.ages - h * .4 && sY < pos.suite - h * .5, e = k ? ages[borne(Math.round(A), 0, NA - 1)] : $$('section', page).filter(e => e.getBoundingClientRect().top < h * .4).pop(); return e && [e, k ? h * .16 : e.getBoundingClientRect().top] };
function repli(bref) {
  if (mort) return; let ou; try { ou = page && lieu() } catch { } mort = m.perdu = true; clearInterval(self.__delai); self.__delai = 0; simple();
  try { efface(); if (bref === true) return; if (ou) scrollTo({ top: ou[0].getBoundingClientRect().top + scrollY - ou[1], behavior: 'instant' }); if (!page && (apres || !$('#accueil'))) location.replace((apres ? ST[depart < 0 ? mod(Math.round(vise), N) : depart].u : CAT.base) + '?sans3d') } catch (e) { console.error(e) } // en plein vol, il n'y a pas de page dessous : on va droit à celle qui était demandée
}
self.__repli = r.abandon = repli;
/** Garde : vingt secondes de page visible sans aucune scène, et l'on passe aux images. Un onglet ouvert en arrière-plan n'est pas en panne. */
{ let n = 0; clearInterval(self.__delai); self.__delai = setInterval(() => { if (!document.hidden && ++n >= 20) repli() }, 1000) }
/** Ce que le programme avait écrit sur la page s'efface : textes du récit, couleurs et compteur redeviennent ceux de la page d'origine. */
function efface() {
  const s = ST[Math.max(0, ouverte)], c = $('meta[name=theme-color]'); finBords(); for (const k of ['--ciel', '--ciel-d', '--brume', '--laiton', '--chez', 'background-color']) corps.style.removeProperty(k); corps.style.setProperty('--fond', s.c); corps.style.setProperty('--encre', s.e); if (c) c.content = s.c; if (son) { son.ferme(); son = null } if (compteur) compteur.remove(); compteur = null; ages = []; NA = 0;
  if (page) $$('[style]', page).forEach(e => ['opacity', 'transform', 'visibility', 'pointer-events'].forEach(k => e.style.removeProperty(k)))
}
/** Carte graphique reprise par l'appareil (onglet resté en arrière-plan) : au retour, la page se recharge au même endroit. Si cela recommence dans la minute, on reste en images fixes. */
function relance() {
  if (mort) return; const y = scrollY; repli(true); const f = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', f); if (Date.now() - relancee < 6e4) return location.replace(location.pathname + '?sans3d' + location.hash); history.replaceState({ y, relance: Date.now() }, ''); location.reload() }; document.addEventListener('visibilitychange', f); f()
}
let demande = 0, muet = false; // demande : numéro du dernier geste ; muet : l'adresse n'est pas réécrite
let X = 0, vise = 0, vX = 0, arrive = -1, prise = null, apres = null, depart = -1, monte = 0, geste = 0, signe = 0; // X : position le long des applications ; vise : station demandée ; depart : station à rejoindre une fois sorti de la page
let ouverte = -1, adresse = '', P = 0, sort = false, A = 0, sY = 0, lu = 0, pos = {}, page = null; // P : 0 devant la maquette, 1 dans la page ; A : âge affiché
let T = {}; // mesures de l'écran, refaites au redimensionnement
const etroit = () => T.L <= T.K * 1.15 && T.L <= 1100 || T.L < 821 && T.H > 520, pas = () => T.L * (etroit() ? .8 : .5);
/** Taille de la toile, telle que mesurée en tête d'image : la relire après avoir déplacé la règle obligerait le navigateur à refaire sa mise en page deux fois par image. */
const plan = { get clientWidth() { return T.L }, get clientHeight() { return T.K } };
function mesurer() {
  T = { region: T.region, rid: T.rid, L: toile.clientWidth, K: toile.clientHeight, H: innerHeight, S: sonde.offsetHeight, regle: sonde.offsetWidth, fil: sonde.offsetLeft }; m.cadre = plan; T.grad = etroit() ? T.L * .46 : borne(T.L * .2, 150, 340);
  { const e = $('#accueil .enonce'), z = (s, k) => { const x = $(s); return x && x.offsetWidth ? x.getBoundingClientRect()[k] : 0 }; T.chez = e ? { haut: e.getBoundingClientRect().top, titre: z('#accueil h1', 'bottom'), droite: z('#accueil h1', 'right'), moi: z('#accueil .moi', 'bottom'), noms: z('#noms', 'top') } : null } liens.forEach(a => a._l = a.offsetWidth); regle.style.setProperty('--grad', T.grad + 'px'); X0 = NaN; if (page) reperes(); else place()
}
/** Texte agrandi par le visiteur (réglage « aA » de Safari), ou fenêtre minuscule : quand la composition ne tient plus dans l'écran, la page passe en images fixes, qui s'allongent autant qu'il faut. */
const toise = $('b', sonde), agrandi = () => { const c = document.createElement('canvas').getContext('2d'); c.font = '100px monospace'; return toise.offsetWidth / c.measureText('000').width };
let jauge = false, doute = 0, sur = false; // jauge : vrai une fois les polices en place, avant, les mesures sont fausses ; doute : second contrôle en attente
function place() {
  if (!jauge || mort) return; const E = T.chez, S = sonde.offsetHeight; if (agrandi() < 1.2 && (ouverte >= 0 ? ages.every(e => e.offsetTop + e.offsetHeight <= S + 6) : !E || (etroit() ? E.haut > 124 : E.moi < E.noms))) { clearTimeout(doute); doute = 0; return }
  if (!sur) { doute ||= setTimeout(() => { doute = 0; sur = true; mesurer(); sur = false }, 350); return } // pendant un changement de taille, Safari donne un instant des mesures dépareillées : on ne renonce à la 3D qu'au second contrôle
  const n = innerWidth * innerHeight, revient = agrandi() < 1.2 && matchMedia('(pointer:fine)').matches; repli(); if (revient) addEventListener('resize', () => { if (innerWidth * innerHeight > n * 1.3) location.reload() }) // sur ordinateur, la fenêtre a retrouvé de la place : la 3D revient
}

// ------------------------------------------------------------------ règle graduée, fiche, commandes
const regle = el(`<nav id="regle" aria-label="${DIT.applis}"><ol>${ST.map((s, i) => `<li><a href="${i ? s.u : CAT.base}" data-i="${i}">${s.nom}</a></li>`).join('')}</ol></nav>`), liens = $$('a', regle); let X0 = NaN;
const fiche = el(`<section id="fiche" role="main"><div><h2 class="vh"></h2><p class="accroche"></p><p class="etat"></p></div><a class="entrer" href="#">${DIT.entrer}</a></section>`), croix = el(`<button type="button" id="fermer" aria-label="${DIT.fermer}" title="${DIT.fermer}" hidden><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></button>`), tire = el(`<p id="tirer" aria-hidden="true">${CAT.geste}</p>`);
// « Entrer » avant la règle : une seule tabulation suffit pour l'atteindre
for (const e of [fiche, regle, tire]) corps.insertBefore(e, $('#catalogue'));
$('#tete').before(croix);
function gradue() { // chaque nom glisse avec la règle ; les voisins immédiats restent lisibles contre les bords
  if (X === X0) return; X0 = X; const n = etroit(); regle.style.setProperty('--x', -mod(X * T.grad, T.grad) + 'px');
  liens.forEach((a, i) => { const d = mod(i - X + N / 2, N) - N / 2, q = Math.abs(d), l = a._l / 2 + 20, x0 = T.L / 2 + d * T.grad, x = q < 1.5 ? borne(x0, l, T.L - l) : x0, coupe = 1 - lisse(1, 16, Math.min(x0, T.L - x0) - a._l / 2), /* plus loin que le voisin immédiat, un nom qui ne tient pas en entier s'efface */ o = lisse(.42, .8, q) * (1 - lisse(n ? 1.1 : 2.1, n ? 1.45 : 2.6, q)) * (1 - coupe * lisse(1.1, 1.45, q)); a.style.transform = `translateX(${(x - a._l / 2).toFixed(1)}px)`; a.style.opacity = o.toFixed(2); a.style.pointerEvents = o < .3 ? 'none' : '' })
}
function montre(i) {
  i = mod(i, N); if (arrive === i) return; const s = ST[i]; arrive = i; corps.classList.toggle('chez', !i); $('h2', fiche).textContent = s.nom; $('.accroche', fiche).textContent = s.a; { const z = $('.etat', fiche); z.textContent = s.g ? s.g + ', ' : ''; if (s.m) { const l = el('<a rel="noopener"></a>'); l.href = s.m; l.textContent = s.s; z.append(l) } else if (s.s) z.append(s.s) } const e = $('.entrer', fiche); e.href = s.u; e.setAttribute('aria-label', `${DIT.entrer} : ${s.nom}`); liens.forEach((a, k) => k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  if (ouverte < 0) { document.title = i ? s.nom + ' · Aplomb' : titreAccueil; $('#langue').href = CAT.autre + (i ? '#' + s.id : ''); if (!i) poserAccueil(); if (!apres && !muet) { history.replaceState(null, '', CAT.base + (i ? '#' + s.id : '')); enTrop = false } if (monte > 1) dit(`${s.nom}. ${s.a}`) } if (i && !apres) setTimeout(() => arrive === i && lire(s.u).catch(() => { }), 500)
}
let titreAccueil = $('#accueil') ? titre0 : 'Aplomb';
async function poserAccueil() { if ($('#accueil')) return; try { const q = await lire(CAT.base); titreAccueil = q.titre; if (ouverte < 0 && !$('#accueil')) { corps.insertBefore(q.main, fiche); mesurer() } } catch { } }

// ------------------------------------------------------------------ déplacements
function besoins() { const i = Math.round(vise), L = ouverte >= 0 ? [st(i), ...(lu > .6 ? [st(i + 1)] : [])] : [st(i), st(i + 1), st(i - 1)]; if (X !== vise) L.push(st(Math.round(X))); r.veut([...new Set(L.map(s => s.scene))]) }
function vers(d) { if (ouverte >= 0) return; vise = Math.round(vise) + d; apres = null; depart = -1; touche(); corps.classList.add('passe'); besoins() }
function aller(i, puis = null) { const d = mod(i - Math.round(vise) + N / 2, N) - N / 2; vise = Math.round(vise) + d; apres = puis; depart = -1; touche(); if (Math.abs(vise - X) > .16) corps.classList.add('passe'); if (Math.abs(vise - X) > 2.2) X = vise - Math.sign(d) * 2.2; besoins() }
const touche = () => { demande++; geste = performance.now(); signe = 9 };
async function ouvrir(i, u = ST[i].u, { pousse = true, y = 0 } = {}) {
  if (ouverte === i && adresse === u) return; const suite = () => ouvrir(i, u, { pousse, y }); lire(u).catch(() => { });
  if (ouverte >= 0) { quitter(); if (mod(Math.round(vise), N) !== i) { p.vers(0); sort = true; arrive = -1; apres = suite; depart = i; return } } // d'une page à l'autre : on remonte, le fil balance, on replonge
  if (mod(Math.round(vise), N) !== i || Math.abs(X - vise) > .12) return aller(i, suite);
  const z = demande; let q; try { q = await lire(u) } catch { if (z === demande && ouverte < 0) location.href = u; return } if (ouverte >= 0 || mod(Math.round(vise), N) !== i) return;
  if (pousse) empile(u); installer(i, u, q, y)
}
function installer(i, u, q, y = 0) {
  const s = ST[i]; if (derniere !== i && monte > .5) A = 0; derniere = ouverte = i; adresse = u; page = q.main; page.classList.toggle('venu', monte > .5); sort = false; fen = 0; ouv = 1; prise = null; toile.classList.remove('tenu'); corps.classList.remove('passe'); corps.classList.add('page'); $('#accueil') && $('#accueil').remove(); if (!corps.contains(page)) corps.insertBefore(page, fiche); corps.style.setProperty('--fond', s.c); corps.style.setProperty('--encre', s.e); regle.inert = fiche.inert = true; croix.hidden = false;
  document.title = q.titre; $('#langue').href = q.langue; p.vers(1); reperes(); scrollTo({ top: y, behavior: 'instant' }); defile(); besoins(); if (monte > .5) { page.focus({ preventScroll: true }); corde.pousse(-1.4) } bSon.hidden = !s.son; musique()
}
function quitter() { if (!page) return; page.remove(); page = null; ouverte = -1; adresse = ''; croix.hidden = true; regle.inert = fiche.inert = false; scrollTo({ top: 0, behavior: 'instant' }); bSon.hidden = true; film = false; if (son) { son.ferme(); son = null; setTimeout(() => son || carte.suspend(), 1300) } }
function fermer(pousse = true) { if (ouverte < 0) return; const i = ouverte; quitter(); p.vers(0); sort = true; arrive = -1; if (pousse) empile(CAT.base + (i ? '#' + ST[i].id : '')); muet = !pousse; montre(i); muet = false; poserAccueil(); besoins(); touche() }
const parHash = () => Math.max(0, indice(location.hash.slice(1)));
addEventListener('popstate', () => {
  const d = $('dialog'), moi = performance.now() - sourd < 1500; if (d || moi) { sourd = -1e4; if (d) { d.parti = true; d.close() } history.replaceState({ y: Math.round(scrollY) }, '', adresseIci()); return } // Retour, panneau ouvert : il se ferme, rien d'autre ne bouge
  if (mort) return location.reload(); const u = location.pathname, i = u === CAT.qui ? 0 : ST.findIndex(s => s.u === u); if (u === CAT.base) { const k = parHash(); fermer(false); aller(k) } else if (i >= 0) ouvrir(i, u, { pousse: false, y: (history.state && history.state.y) || 0 }); else location.reload() });

// ------------------------------------------------------------------ lecture d'une page
let compteur = null, dateur = null, ages = [], annees = null, unites = null, change = [], NA = 0; // ages : étapes du récit ; annees : leur valeur au compteur ; unites : une unité par étape, ou rien ; change[i] : l'unité change entre i et i+1 ; NA : leur nombre
const hauteur = e => { let y = 0; for (; e; e = e.offsetParent) y += e.offsetTop; return y };
/** Téléphone : la maquette n'apparaît que dans les vides entre deux textes, et défile avec eux. pos.F : [haut, bas] de chaque vide. fen : le vide montré ; ouv : son ouverture. */
let fen = 0, ouv = 1;
function vides() {
  pos.F = []; let bas = -1e5; $$('section', page).forEach(s => {
    const L = s.classList.contains('ages') ? [s] : [...s.children].filter(e => e.offsetHeight > 2 && getComputedStyle(e).position !== 'absolute'); if (!L.length) return; const y = hauteur(L[0]), z = L[L.length - 1];
    if (!pos.F.length && bas < 0) pos.F.push([bas, y + T.S * .012]); /* la vue s'arrête au titre, jamais derrière */ else if (y - bas > T.S * .28) pos.F.push([bas, y]); bas = hauteur(z) + z.offsetHeight
  }); const o = $('.ouverture', page); { const e = $('h1', page); pos.tit = e ? hauteur(e) : T.S * .5 } pos.seuil = ages.length && etroit() ? [...o.children].filter(e => e.offsetHeight > 2).map(e => [e, Math.max(0, hauteur(e) - T.S * .55)]) : []; if (!pos.seuil.length) for (const e of o.children) if (e._o) { e.style.opacity = ''; e._o = '' } /* écran tourné : le texte d'ouverture ne s'efface plus */ const c = getComputedStyle(o); pos.bord = (o.offsetLeft + o.offsetWidth - parseFloat(c.paddingRight)) / T.L; { const d = $('.ages li>div', page); pos.bordA = d ? d.getBoundingClientRect().right / T.L : .34 } const s = $('.savoir', page); if (s) { const c = getComputedStyle(s); pos.bordS = (s.offsetLeft + s.offsetWidth - parseFloat(c.paddingRight)) / T.L }
}
function fenetre(dt, fixe) {
  let k = fen, m = 0; pos.F.forEach((f, i) => { const v = Math.min(T.S, f[1] - sY) - Math.max(0, f[0] - sY); if (v > m) { m = v; k = i } }); const o = lisse(0, T.S * .12, m);
  if (fixe) { fen = k; ouv = o } else { ouv = lerp(ouv, k === fen ? o : 0, 1 - Math.exp(-dt * 15)); if (k !== fen && ouv < .04) fen = k } return pos.F[fen]
}
function reperes() { // hauteur de chaque partie de la page, une fois en place
  if (mort) return;
  T.liens = $('#acces').getBoundingClientRect().left / T.L;
  const S = $$('section', page), y0 = page.offsetTop; pos = { S: S.map(e => e.offsetTop + y0), fin: Math.max(1, document.documentElement.scrollHeight - innerHeight) }; const g = $('.ages', page); annees = ST[ouverte].ages || null; unites = ST[ouverte].fk ? ST[ouverte].f : null; change = unites ? unites.map((u, i) => String(u) !== String(unites[i + 1])) : [];
  if (g) { pos.ages = g.offsetTop + y0; pos.lages = Math.max(1, g.offsetHeight - T.S); pos.suite = g.offsetTop + y0 + g.offsetHeight; ages = $$('li', g); NA = ages.length; compteur = $('.compteur', g); if (!compteur) { compteur = el('<p class="an compteur" aria-hidden="true"></p>'); g.prepend(compteur) } dateur = null } else { ages = []; NA = 0; compteur = null } const v = $('.savoir', page); pos.jeu = !!$('.jeu', page); pos.fin3d = g && v ? hauteur(v) : 0; vides(); place()
}
let garde = 0; function defile() { const y = scrollY; if (y !== sY) sens = y > sY ? 1 : -1; sY = y; if (attente) arme(attente); placeSon(); lu = borne(sY / pos.fin); clearTimeout(garde); garde = setTimeout(() => { if (ouverte >= 0 && !mort) { history.replaceState({ ...history.state, y: Math.round(scrollY) }, ''); besoins() } }, 220) } addEventListener('scroll', () => page && defile(), { passive: true });
/** Fin d'étape : entre deux étapes, l'ancien texte est parti et le suivant pas encore arrivé. Si la lecture s'arrête là, le récit finit son mouvement tout seul, dans le sens du geste. Un doigt, la molette ou une touche reprennent la main aussitôt. */
let doigts = 0, elan = 0, attente = 0, sens = 1, seul = 0; // seul : heure du dernier mouvement parti tout seul
const arme = ms => { if (!page) return; attente = ms; clearTimeout(elan); elan = setTimeout(finir, ms) };
const reprend = () => { attente = 0; clearTimeout(elan); if (performance.now() - seul < 1200) { seul = 0; scrollTo({ top: scrollY, behavior: 'instant' }) } }; // il s'arrête net sous le doigt
function finir() {
  attente = 0; if (doigts || !page || ouverte < 0 || !NA || mort || REDUIT.matches || $('dialog') || self.visualViewport && visualViewport.scale > 1.01) return;
  const z = (sY - pos.ages) / pos.lages * NA, i = Math.floor(z), x = z - i; if (z < 0 || i > NA - 2 || x < .325 || x > .675) return; // un texte est lisible : on ne touche à rien
  seul = performance.now(); scrollTo({ top: pos.ages + (i + (x > .61 || x > .39 && sens > 0 ? .88 : .12)) / NA * pos.lages, behavior: 'smooth' })
}
addEventListener('touchstart', e => { doigts = e.touches.length; reprend() }, { passive: true }); for (const k of ['touchend', 'touchcancel']) addEventListener(k, e => { doigts = e.touches.length; if (!doigts) arme(140) }, { passive: true });
addEventListener('wheel', () => { reprend(); arme(420) }, { passive: true }); for (const k of ['keydown', 'keyup']) addEventListener(k, e => { if (/^(Arrow(Up|Down)|Page(Up|Down)| )$/.test(e.key)) k === 'keydown' ? reprend() : arme(420) });
/** Étape demandée par le défilement, de 0 à NA : un palier autour de chacune, une montée entre deux. */
const ageVoulu = () => { const z = borne((sY - pos.ages) / pos.lages) * NA, i = Math.min(NA - 1, Math.floor(z)); return i + lisse(.14, .86, z - i) };
/** Valeur du compteur entre deux étapes : la même est écrite à l'écran et donnée à la scène. */
const valeur = a => { const i = borne(Math.floor(a), 0, NA - 2), f = a >= NA - 1 ? 1 : lisse(.26, .74, a - i), k = f < .5 ? i : i + 1; return [change[i] ? annees[k] : lerp(annees[i], annees[i + 1], f), f === 0 || f === 1, f, k, change[i]] };
const date = ([v, pose, , k]) => compte(v, unites ? unites[k] : ST[ouverte].f || 'an', CAT.l, DIT.avant, pose);
/** Grand saut dans le récit (barre de défilement, geste très vif) : la teinte, les textes et le compteur vont droit à l'arrivée au lieu de passer par toutes les étapes, et la page couvre la scène pendant qu'elle les traverse. */
let saut = null; let zT = 0, tF = 0; const tC = [0, 0, 0], tL = [0, 0, 0]; // teinte de l'étape, et sa part dans la page : à la fermeture elle s'efface au lieu de disparaître d'un coup
function sauter(c, dt) {
  const d = Math.abs(c - A), dans = sY >= pos.ages && sY <= pos.suite; if (!saut) { if (d < 1.05 || !dans) return; const k = valeur(A)[3]; saut = { de: k, D: d, v: 0, reste: ST[ouverte].tons ? 1 : 0, encre: ST[ouverte].tons && ST[ouverte].tons[k] } }
  const i = borne(Math.round(c), 0, NA - 1), x = dans ? lisse(1.2, 2.2, d) : 0; saut.c = c; saut.i = i; saut.dt = dt; saut.D = Math.max(saut.D, d); saut.w = borne(1 - d / saut.D); saut.v += (x - saut.v) * (1 - Math.exp(-dt * (x > saut.v ? 18 : 6)));
  saut.nombre = change.slice(Math.min(saut.de, i), Math.max(saut.de, i)).some(Boolean); if (saut.v < .02 && (!dans || d < .2 && saut.reste < .004)) saut = null
}
function ecrireAges(a) {
  ages.forEach((e, i) => { const d = a - i; let o = i === NA - 1 && d > 0 ? 1 - lisse(.25, .55, d) : 1 - lisse(.16, .34, Math.abs(d)); if (saut && i !== saut.i) o = Math.min(o, Math.max(0, (+e._o || 0) - saut.dt * 7)); const t = o.toFixed(2), y = o ? (-d * 46).toFixed(1) : e._y; if (e._o !== t) { e._o = t; e.style.opacity = t } if (e._y !== y) { e._y = y; e.style.transform = `translateY(${y}px)` } });
  if (!compteur) return; const V = saut && saut.nombre ? [annees[saut.w < .5 ? saut.de : saut.i], saut.w < .02 || saut.w > .98, saut.w, saut.w < .5 ? saut.de : saut.i, true] : valeur(a), t = date(V), u = V[4] && !V[1] ? 1 - Math.abs(1 - 2 * V[2]) : 0, y = u ? `translateY(${(V[2] < .5 ? -u : u) * .3}em)` : '', o = ((1 - u) * lisse(pos.ages - T.S * .55, pos.ages - T.S * .1, sY) * (1 - lisse(NA - .75, NA - .4, a)) * (1 - lisse(pos.suite - T.S, pos.suite - T.S * .75, sY))).toFixed(2); if (dateur !== t) { dateur = t; compteur.innerHTML = t } if (compteur._o !== o) { compteur._o = o; compteur.style.opacity = o } if (compteur._y !== y) { compteur._y = y; compteur.style.transform = y } // unités différentes : l'ancien nombre sort par le haut, le nouveau arrive par le bas
}
/** Point de vue de la page, selon la lecture. */
function vue(j) {
  const n = j.notes || {}, d = !ouverte && n.vues ? n.vues[0] : n.plongee || HERO; if (n.ages && ages.length) { if (sY > pos.suite) return n.fin || trajet(n.ages, NA); const a0 = trajet(n.ages, A); return sY < pos.ages ? entre(d, a0, lisse(0, 1, sY / Math.max(1, pos.ages))) : a0 }
  const L = ouverte ? [d, ...(n.vues || [])] : n.vues || [d], h = T.S; if (etroit()) return L[Math.min(fen, L.length - 1)]; let v = 0; for (let i = 1; i < pos.S.length; i++) v += lisse(pos.S[i] - h * .85, pos.S[i] - h * .3, sY); v = borne(v, 0, L.length - 1); const i = Math.min(L.length - 2, Math.floor(v)); return L.length < 2 ? d : entre(L[i], L[i + 1], lisse(0, 1, v - i))
}

// ------------------------------------------------------------------ gestes : souris, doigt, clavier, molette
document.addEventListener('click', e => {
  if (mort || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; const a = e.target.closest('a'); if (!a) return; const g = a.closest('dialog');
  if (a.hash && a.getAttribute('href')[0] === '#') { const v = page && $('video', $(a.hash, page) || page); if (!v) return; e.preventDefault(); v.scrollIntoView({ block: 'center', behavior: 'instant' }); v.focus({ preventScroll: true }); v.play().catch(() => { }); return } // « Voir trente secondes du jeu » : on y va, et le film démarre
  if (a.dataset.ouvre) { e.preventDefault(); return panneau(a.getAttribute('href')) }
  if (a.id === 'logo') { e.preventDefault(); if (ouverte >= 0) fermer(); return aller(0) }
  if (a.dataset.i) { e.preventDefault(); const i = +a.dataset.i; return i === arrive && Math.abs(X - vise) < .1 ? i && ouvrir(i) : aller(i) }
  if (a.classList.contains('entrer')) { e.preventDefault(); return ouvrir(mod(Math.round(vise), N)) }
  if (a.dataset.app) { const i = indice(a.dataset.app), u = a.getAttribute('href'); if (i < 0) return; e.preventDefault(); if (g) { if (ouverte < 0 ? !i && !arrive && !('page' in a.dataset) : ouverte === i && adresse === u) return g.close(); laisse(g) } if (!i && !('page' in a.dataset)) { fermer(); return aller(0) } return ouvrir(i, u) }
  if ('page' in a.dataset) { e.preventDefault(); if (g) { if (!ouverte) return g.close(); laisse(g) } return ouvrir(0) }
});
croix.onclick = () => fermer(); liens.forEach((a, i) => a.addEventListener('focus', () => { if (i && ouverte < 0 && a.matches(':focus-visible')) aller(i) })); // « Accueil » ne s'ouvre qu'à la validation : sa page masque la règle
addEventListener('keydown', e => {
  if (mort || $('dialog') || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key, f = document.activeElement; if (ouverte >= 0) { if (k === 'Escape') { e.preventDefault(); fermer() } return }
  const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[k]; if (d) { e.preventDefault(); vers(d) } else if (k === 'Home') aller(0); else if (k === 'Escape' && apres) { apres = null; arrive = -1; return } /* pendant le vol : la page ne s'ouvre pas */ else { if (k === 'Enter' && f === corps && arrive) ouvrir(mod(Math.round(vise), N)); return }
  const i = mod(Math.round(vise), N); if (i && regle.contains(f)) liens[i].focus({ preventScroll: true }) // le focus suit l'application affichée
});
let roue = 0, repos = 0, rt = 0; addEventListener('wheel', e => { if (mort || ouverte >= 0 || $('dialog') || e.ctrlKey) return; e.preventDefault(); const h = performance.now(), d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (h < repos) { if (Math.abs(d) > 4) repos = Math.max(repos, h + 90); return } roue += d; if (Math.abs(roue) > 45) { vers(Math.sign(roue)); roue = 0; repos = h + 620 } clearTimeout(rt); rt = setTimeout(() => roue = 0, 160) }, { passive: false });
self.visualViewport && visualViewport.addEventListener('resize', () => toile.style.touchAction = visualViewport.scale > 1.01 ? 'auto' : ''); // page agrandie à deux doigts : le doigt la promène
toile.addEventListener('pointerdown', e => { if (ouverte >= 0 || e.button || !e.isPrimary) return; toile.setPointerCapture(e.pointerId); prise = { id: e.pointerId, x: e.clientX, y: e.clientY, X0: X, d: 0, v: 0, t: e.timeStamp, base: Math.round(vise), axe: 0 }; apres = null; touche(); toile.classList.add('tenu') });
toile.addEventListener('pointermove', e => { if (!prise) { if (e.pointerType === 'mouse') survole(e); return } if (e.pointerId !== prise.id) return; const x = e.clientX - prise.x, y = e.clientY - prise.y; if (!prise.axe) { if (Math.hypot(x, y) < 6) return; prise.axe = Math.abs(x) >= Math.abs(y) ? 1 : 2 } const d = prise.axe === 1 ? x : y, dt = Math.max(1, e.timeStamp - prise.t); prise.v = lerp(prise.v, (d - prise.d) / dt, .4); prise.d = d; prise.t = e.timeStamp; corps.classList.add('passe') });
const lache = e => {
  if (!prise || e.pointerId !== prise.id) return; const L = pas(), q = prise; prise = null; toile.classList.remove('tenu'); if (e.type === 'pointercancel') { vise = Math.round(vise); return }
  if (!q.axe) { const z = survole(e), i = mod(Math.round(vise), N); if (z) return ouvrir(indice(z)); if (e.clientX < T.L * .16) return vers(-1); if (e.clientX > T.L * .84) return vers(1); return i ? ouvrir(i) : corde.pousse(e.clientX < T.L / 2 ? 2 : -2) }
  const f = q.X0 - (q.d + q.v * 160) / L; vise = borne(Math.round(f), q.base - 1, q.base + 1); if (vise === q.base && Math.abs(q.d + q.v * 160) > L * .22) vise = q.base - Math.sign(q.d); besoins()
}; toile.addEventListener('pointerup', lache); toile.addEventListener('pointercancel', lache); toile.addEventListener('pointerleave', () => eclaire(''));
// à l'accueil, chaque petit monde du monument est un lien, comme son nom
let zones = {}, vif = ''; const cleZone = id => id.replace(/-/g, '');
function survole(e) { if (arrive || Math.abs(X - vise) > .02 || !zones._) { eclaire(''); return '' } let z = '', dm = 1; for (const s of CAT.apps) { const q = zones[s.id]; if (!q) continue; const d = Math.hypot(e.clientX - q[0], e.clientY - q[1]) / Math.max(q[2] * 1.12, 20); if (d < dm) { dm = d; z = s.id } } eclaire(z); return z }
function eclaire(id) { if (vif === id) return; $$('#noms .vif').forEach(a => a.classList.remove('vif')); vif = id; toile.classList.toggle('lien', !!id); if (id) { const a = $(`#noms [data-app="${id}"]`); a && a.classList.add('vif') } }
document.addEventListener('pointerover', e => { const a = e.target.closest && e.target.closest('#noms [data-app]'); if (a) eclaire(a.dataset.app); else if (e.target.closest && e.target.closest('#noms')) eclaire('') });

// ------------------------------------------------------------------ mise en page de la scène, en pixels
function cadre() {
  const { L, H, regle: b } = T, y = H - b; if (etroit()) { const h = Math.min(L - 44, H * .5), g = borne(H * .076, 44, 92); return { scene: { x0: -10, x1: L + 10, y0: H * .25, y1: y - 24, marge: 1 }, mot: { x: (L - h) / 2, l: h, y: H * .105 }, plomb: g, y, page: { x0: 0, x1: L, y0: 0, y1: lerp(T.S * lerp(.53, .57, T.bas), pos.tit || 0, T.haut || 0) } } }
  const bas = H < 520, yt = Math.max(H * .1, 62), lm = Math.min(L * .74, H * (bas ? .86 : 1.42)), l2 = Math.min(L * .93, H * (bas ? 1.3 : 1.62)); // fenêtre basse, téléphone couché : le titre passe sous les liens
  return { long: { x: (L - l2) / 2, l: l2, y: bas ? yt : Math.max(H * .105, 62) }, scene: { x0: L * .08, x1: L * .92, y0: bas ? yt + 58 : H * .27, y1: y + (bas ? 0 : 8), marge: .74 }, mot: { x: (L - lm) / 2, l: lm, y: yt }, plomb: borne(H * .088, 40, 104), y, page: { x0: L * .36, x1: L, y0: 0, y1: T.S } }
}
/** Contour du monument vu par HERO : gauche, droite, bas du socle, puis hauts de la maison du « A », du feu et de la grue. Mesuré par atelier/etendue.mjs. */
const FIL = [-.8195, 0, -.62, .72, .64]; // place du fil dans le monument, en attendant que la scène la donne : le plomb est là le premier, les lettres s'assemblent autour
const MONUMENT = { g: -.2578, d: .2488, bas: -.1479, maison: .0189, feu: .0402, grue: .1018 };
/** Caméra de l'accueil : le monument aussi grand que le permettent la phrase, les liens et la liste des noms. q : pixels par unité de contour. */
function cadreAccueil() {
  const { L, K, H } = T, M = MONUMENT, l = M.d - M.g, h = M.grue - M.bas, E = T.chez || { haut: H * .52, titre: H * .29, droite: L * .36, moi: H * .34, noms: H * .87 }; let q, x, y;
  if (etroit()) { const y0 = 62, y1 = E.haut - 14; q = Math.max(1, Math.min((L - 24) / l, (y1 - y0) / h)); x = L / 2; y = (y0 + y1 + h * q) / 2 }
  else {
    const x0 = L * .045, x1 = L - x0, y1 = E.noms - borne(H * .032, 8, 34), dessous = Math.min((x1 - x0) / l, (y1 - E.titre - 20) / (M.feu - M.bas), (y1 - E.moi - 8) / (M.maison - M.bas), (y1 - 14) / h), cote = Math.min((x1 - E.droite - 24) / l, (y1 - 54) / h);
    q = Math.max(dessous, cote, 1); x = dessous >= cote ? L / 2 : (E.droite + 24 + x1) / 2; y = y1
  }
  const cx = x - (M.g + M.d) / 2 * q, cy = y + M.bas * q; return { oeil: HERO.oeil, cible: HERO.cible, fov: 2 * Math.atan(K / 2 / q) / RAD, dx: 1 - 2 * cx / L, dy: 2 * cy / K - 1 }
}
const mots = s => { const c = etroit() ? 'e' : 'l'; if (s['mots' + c]) return s['mots' + c]; if (!document.fonts.check('800 40px Archivo')) return null; const seul = s.lignes.length === 1; return s['mots' + c] = new Mots(m, etroit() ? s.lignes : [s.nom], { poids: 850, rapport: etroit() ? (seul ? 3.4 : 3.1) : (seul ? 5.2 : 8.2) }) };
document.fonts.load('850 40px Archivo'); document.fonts.load('850 condensed 40px Archivo');
/** Les morceaux fixes tournent sur eux-mêmes en s'écartant. */
function tourne(s, o, a) {
  const S = o.scene, n = S.np; if (!s.E || s.En !== n) { s.En = n; const g = hasard(n * 31 + 7); s.E = S.boites.map((b, i) => { const gros = S.centres[i] ? Math.min(1, V.long(V.sub(b.slice(3), b.slice(0, 3))) / 5) : .5; return { k: 1 + (g() - .52) * lerp(1.25, .62, gros), r: [(g() - .5) * 150, (g() - .5) * 90, (g() - .5) * 90].map(v => v * lerp(1, .3, gros)) } }) }
  for (let i = 0; i < n; i++) { const E = s.E[i]; S.ecart(i, 1 + (E.k - 1) * a); if (S.j.pieces[i].m || !S.centres[i]) continue; if (a < .004) { if (!E.net) { S.matrice(i, M4.un()); E.net = 1 } continue } E.net = 0; const c = S.centres[i], q = M4.trs(c[0], c[1], c[2], E.r[0] * a, E.r[1] * a, E.r[2] * a); S.matrice(i, M4.mul(q, M4.trs(-c[0], -c[1], -c[2]))) }
}
/** Rideau : la couleur de la page fond sur la scène derrière le texte. axe 0 : depuis la gauche, 1 : depuis le bas, 2 : partout sauf entre deux hauteurs (bords : longueur des deux fondus). */
function rideau(coul, axe, debut, fin, force, tout, bords = [.1, .1]) {
  const g = m.g, q = m.prog('rideau', ...EFFETS.rideau);
  g.useProgram(q.p); g.bindVertexArray(m.vide); g.disable(g.DEPTH_TEST); g.uniform4f(q.u.uC, ...coul, tout); g.uniform4f(q.u.uG, axe, debut, fin, force); g.uniform2f(q.u.uF, ...bords); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST)
}

// ------------------------------------------------------------------ une image
/** Safari ouvre un onglet avant d'avoir placé ses barres : le texte de l'accueil bouge ensuite sans aucun signal. On compare donc sa place à celle qui a servi à composer l'image. */
const deplace = () => { const e = T.chez && !(self.visualViewport && visualViewport.scale > 1.01) && $('#accueil .enonce'); return !!e && Math.abs(e.getBoundingClientRect().top - T.chez.haut) > 1 };
const coul = [0, 0, 0], fond = [0, 0, 0], encre = [0, 0, 0], tri = f => [f(0), f(1), f(2)]; let calme = 0, eteint = 0, style = '', ton = '';
function image(t, dt) {
  if (innerHeight !== T.H || toile.clientWidth !== T.L || toile.clientHeight !== T.K || sonde.offsetHeight !== T.S || ouverte < 0 && deplace()) { const b = T.bas; mesurer(); T.bas = b } T.bas = page && ages.length ? lisse(pos.ages * .3, pos.ages, sY) : 0; T.haut = page && ages.length ? 1 - lisse(T.S * .1, T.S * .7, sY) : 0; // sur téléphone : la scène s'arrête d'abord au-dessus du titre, puis gagne en hauteur pendant les âges
  monte += dt; const { L, K, H } = T, asp = L / K, fixe = REDUIT.matches, n = etroit(), G = cadre(), ndc = y => 1 - 2 * y / K;
  // position : le doigt, sinon un ressort vers la station
  if (prise) { const c = prise.X0 - prise.d / pas(); vX = (c - X) / Math.max(dt, .001); X = lerp(X, c, 1 - Math.exp(-dt * 30)) } else if (fixe) { X = vise; vX = 0 } else { const w = 5.2, h = Math.min(dt, .03); vX += ((vise - X) * w * w - vX * 2 * w * .92) * h; X += vX * h; if (Math.abs(vise - X) < 1e-4 && Math.abs(vX) < 1e-3) { X = vise; vX = 0 } }
  if (!prise && Math.abs(X - vise) < .16) { if (ouverte < 0) montre(Math.round(vise)); corps.classList.remove('passe') } if (apres && depart < 0 && Math.abs(X - vise) < .1 && Math.abs(vX) < .9) { const f = apres; apres = null; f() }
  P = fixe ? (p.v = p.c) : p.pas(dt); if (fixe) p.d = 0; if (depart >= 0 && P < .42) { const i = depart; depart = -1; if (apres) aller(i, apres) } if (sort && P < .3 && !apres) { sort = false; corps.classList.remove('page'); if (arrive > 0 && document.activeElement === corps) $('.entrer', fiche).focus({ preventScroll: true }) } const q = lisse(0, 1, P); gradue();
  // l'invitation : sans geste pendant cinq secondes à l'accueil, le fil bouge un peu, trois fois au plus
  if (!arrive && ouverte < 0 && !fixe && signe < 3 && monte > 6 + signe * 7) { signe++; corde.pousse(signe % 2 ? 2.1 : -2.1) }
  // lecture de la page : âge lissé, rideau
  if (page) { if (ages.length) { const c = sY < pos.ages ? 0 : ageVoulu(); if (fixe) saut = null; else sauter(c, dt); A = fixe ? Math.round(c) : lerp(A, c, 1 - Math.exp(-dt * (sY < pos.ages && A > .5 ? 1.6 : 7))); if (Math.abs(A - c) < .002) A = c; ecrireAges(A) } else saut = null; if (ages.length) { eteint = pos.jeu ? lisse(pos.suite - T.S * .95, pos.suite - T.S * .5, sY) : 0; /* effacé avant que le titre ne passe devant */ if (!n && pos.fin3d) eteint *= 1 - lisse(pos.fin3d - T.S * .45, pos.fin3d - T.S * .08, sY) /* le décor revient quand les légendes sont parties */; for (const [e, y] of pos.seuil) { const o = (1 - lisse(y + T.S * .02, y + T.S * .14, sY)).toFixed(2); if (e._o !== o) { e._o = o; e.style.opacity = o } } if (saut && ST[ouverte].tons && !((r.get(ST[ouverte].scene) || {}).mod || {}).SAUT) eteint = Math.max(eteint, saut.v * .92) } else { eteint = 0; saut = null }
    T.vide = n && (!ages.length || sY > pos.suite) ? fenetre(dt, fixe) : null; if (T.vide) { eteint = 1 - ouv; const h = T.S * (fen ? .05 : 0); const y0 = Math.max(T.vide[0], 0) - sY + (fen ? h : 50), y1 = T.vide[1] - sY - h, c = (y0 + y1) / 2, d = borne(c, -T.S * .35, T.S * 1.35) - c; G.page = { x0: 0, x1: L, y0: y0 + d, y1: y1 + d } } /* 50 : sous les liens du haut ; d : hors de l'écran, la vue s'arrête au bord, sinon le plomb s'étire */
    else if (!n && (!ages.length || sY > pos.suite)) G.page = { ...G.page, x0: L * Math.max(.36, (ages.length ? pos.bordS : pos.bord) - .01) }
    T.region = G.page; const z = K / T.S, w = T.vide; T.rid = n && w ? [2, (w[0] - sY) / K, (w[1] - sY) / K, 1, [.1 / z, (fen ? .11 : .14) / z]] : n ? [1, 1 - lerp(lerp(.545, .585, T.bas), pos.tit / T.S + .05, T.haut) / z, 1 - lerp(lerp(.4, .45, T.bas), pos.tit / T.S - .1, T.haut) / z, 1] : ages.length && sY < pos.suite ? [0, pos.bordA - .02, pos.bordA + Math.min(.27, (1 - pos.bordA) * .4), 1] : [0, (ages.length ? pos.bordS : pos.bord) - .04, (ages.length ? pos.bordS : pos.bord) + .18, 1]
  } else if (P > .001 && T.region) G.page = T.region; /* en sortant, le cadrage et le rideau restent où ils étaient */
  joue();
  // couleurs du passage
  const a0 = Math.floor(X), f = lisse(.32, .68, X - a0), U = st(a0), Z1 = st(a0 + 1); for (let k = 0; k < 3; k++) { coul[k] = lerp(U.fondL[k], Z1.fondL[k], f); fond[k] = lerp(U.fondC[k], Z1.fondC[k], f); encre[k] = lerp(U.encreL[k], Z1.encreL[k], f) } if (!page && zT) { tF += dt; const z = fixe ? 0 : zT * (1 - lisse(0, .5, tF)); if (z > .002) for (let k = 0; k < 3; k++) { coul[k] = lerp(coul[k], tL[k], z); fond[k] = lerp(fond[k], tC[k], z) } else zT = 0 } if (ouverte < 0 && P < .5) { const c = (f < .5 ? U.e : Z1.e) + css(fond); if (c !== style) { style = c; corps.style.setProperty('--encre', f < .5 ? U.e : Z1.e); corps.style.setProperty('--fond', css(fond)) } } else style = '';
  if (page && ages.length && ST[ouverte].tons) { // la page prend la couleur de chaque étape, et retrouve celle du jeu avant et après le récit
    const s = ST[ouverte], a = saut ? saut.c : A, i = borne(Math.floor(a), 0, NA - 1), u = s.tons[i], v = s.tons[Math.min(NA - 1, i + 1)], g = lisse(.26, .74, a - i), vite = saut ? 1 - Math.exp(-dt * 6.5) : 1; let reste = 0; for (let k = 0; k < 3; k++) { const x = lerp(u.C[k], v.C[k], g) - tC[k]; tC[k] += x * vite; tL[k] += (lerp(u.L[k], v.L[k], g) - tL[k]) * vite; reste = Math.max(reste, Math.abs(x) * (1 - vite)) } if (saut) saut.reste = reste; const z = q * lisse(.2, .9, sY / Math.max(1, pos.ages)) * (1 - lisse(pos.suite - T.S, pos.suite - T.S * .4, sY)); zT = z; tF = 0; for (let k = 0; k < 3; k++) { coul[k] = lerp(coul[k], tL[k], z); fond[k] = lerp(fond[k], tC[k], z) }
    const Y = clair(fond), eu = ecart(Y, u.Y), ev = ecart(Y, v.Y), n0 = saut && saut.encre, n1 = saut && s.tons[saut.i], w = n0 ? ecart(Y, n1.Y) >= Math.min(4.5, ecart(Y, n0.Y)) ? n1 : n0 : g < .5 ? eu >= 4.5 || eu >= ev ? u : v : ev >= 4.5 || ev >= eu ? v : u, es = ecart(Y, s.Y), ew = ecart(Y, w.Y), e = z >= 1 ? w.e : z > 0 && Math.max(es, ew) < 4.8 ? Y < .179 ? '#ffffff' : '#000000' : z < .5 ? es >= 4.5 || es >= ew ? s.e : w.e : ew >= 4.5 || ew >= es ? w.e : s.e, c = e + css(fond); /* en entrant dans le récit et en sortant, la couleur la plus lisible ; du blanc ou du noir quand aucune des deux ne suffit */ if (e !== s.e) { const E = e === w.e ? w.E : exact(hex(e)); for (let k = 0; k < 3; k++) encre[k] = E[k] } if (c !== ton) { ton = c; corps.style.setProperty('--encre', e); corps.style.setProperty('--fond', css(fond)) }
  } else { ton = ''; if (page) zT = 0 }
  // où l'on est : à l'accueil (c = 1) ou devant une maquette (c = 0)
  const xm = mod(X, N), c = 1 - lisse(0, 1, Math.min(xm, N - xm)), camS = cadrer(plan, HERO, G.scene, n ? 1.32 : 1.62), camC = cadreAccueil(), cam0 = c > 0 ? entre(camS, camC, c) : camS; let cam = cam0; const demi = Math.tan(cam0.fov * RAD / 2) * asp * R, phi = corde.angle, recul = fixe ? 0 : -phi * .42 * (1 - lisse(0, .22, q)); // vue d'ailleurs que de face, une maquette décalée montrerait ses trous : elle reste assemblée dans la page et pendant le passage
 
  const cote = (n ? Math.max(demi * 1.02 + 1.2, 8.1) : demi * 1.02 + 1.2), vus = [], ici = Math.round(sort ? X : vise); /* maquette que suit la caméra : celle qu'on quitte, puis celle où l'on va */ for (let k = a0 - 1; k <= a0 + 2; k++) { const s = st(k), e = k - X, d = e + recul * (Math.abs(e) < .5 ? 1 : .4), z = Math.abs(d); if (z > 1 || vus.some(v => v.s === s)) continue; const M = M4.mul(M4.trs(C[0] + Math.sign(d) * Math.pow(z, 1.25) * cote, C[1], C[2] - (n ? 5.5 : 4) * z, d * ANGLE), M4.trs(-C[0], -C[1], -C[2])); let a = borne(1 - Math.exp(-Math.max(0, z - .02) * 3.1)); vus.push({ s, k, d, M, a }) }
  const scenes = []; let foyer = null; for (const v of vus) {
    const o = r.get(v.s.scene); if (!o || P > .25 && v.k !== ici) continue; const moi = v.k === ici; if (!v.s.lignes.length) { o.lent = .42; o.etat.survol = cleZone(vif) } const lu_ = v.s.ages && NA && (page && ouverte === mod(v.k, N) || P > .02 && moi && derniere === mod(v.k, N)); o.etat.age = lu_ ? A : undefined; o.etat.compte = lu_ ? valeur(A)[0] : undefined; o.etat.bruit = lu_ && sonne && son && son.nom === v.s.scene ? son.bruit : undefined; if (moi && eteint > .995 && q > .99) { foyer = { o, v }; continue } if (!moi && Math.max(lisse(.4, .96, Math.abs(v.d)), lisse(0, .25, P)) > .999 && (q > .004 || (o.prete = (o.prete || 0) + 1) > 3)) { o.app = Math.min(1, o.app + dt * (o.lent || 1.4)); continue } // voisine entièrement voilée : dessinée trois fois pour être prête, puis laissée en repos ; jamais pendant une fermeture, où le ciel n'a pas encore la couleur du voile
    r.anime(o, dt, Math.abs(v.d) < .5); const app = 1 - lisse(0, 1, o.app), a = Math.max(v.a, app); tourne(v.s, o, a); scenes.push({ scene: o.scene, mod: v.M, eclate: a * (n ? .6 : .9), lueurs: 1 - lisse(.03, .4, a), voile: [...coul, Math.max(lisse(.4, .96, Math.abs(v.d)), app * .9, moi ? 0 : lisse(0, .25, P))] }); if (moi) foyer = { o, v }
  }
  const j = foyer && foyer.o.scene.j, att = !j && P > .001 && st(ici).nuit, /* la scène n'est pas arrivée : son ciel l'attend déjà */ plein = eteint > .5 || n && !!T.vide && (T.vide[1] - sY < T.S * .1 || T.vide[0] - sY > 0); // plein : le haut de l'écran a la couleur de la page
  if (P > .001 && j) { const z = page ? vue(j) : foyer.vue || j.notes.plongee || HERO; if (page) foyer.o.vue = z; cam = entre(cam0, camMonde(foyer.v.M, cadrer(plan, page ? z : foyer.o.vue || z, G.page, j.notes.ages ? .9 : 1.45)), q) }
  const F0 = j ? j.fond : att || [coul, coul], qf = att || foyer && foyer.v.s.lignes.length ? q : 0, ciel = { haut: tri(k => lerp(coul[k], F0[0][k], qf)), bas: tri(k => lerp(coul[k], F0[1][k], qf)) }; /* « Qui je suis » garde le bleu uni de l'accueil */ if (att && q > .3) ciel.etoiles = att[2] * q; if (j && j.notes.ciel && q > .3) { ciel.etoiles = (j.notes.ciel.etoiles || 0) * q; const z = j.notes.ciel.astre; if (z) ciel.astre = [z[0], z[1], z[2], z[3] * q] }
  if (q < .5) entete(coul, f < .5 ? U.e : Z1.e); else entete(n && !plein ? ciel.haut : coul, '', n || plein ? null : ciel.haut); if (n) bords(plein ? coul : ciel.haut, css(affichee(q > 0 && q < 1 ? tri(k => lerp(ciel.bas[k], coul[k], q)) : coul))); /* pendant un passage, le bord bas suit le bas du décor */ else if (P > .5) barre(css(affichee(coul)));
  // le fil : du plafond à la règle ; dans le « l » du monument à l'accueil ; dans la marge quand on lit
  const Z = V.norm(V.sub(cam.oeil, cam.cible)), Xa = V.norm(V.cross([0, 1, 0], Z)), Ya = V.cross(Z, Xa), tg = Math.tan(cam.fov * RAD / 2), /* le fil a sa propre vue, qui se redresse quand une page s'ouvre : le plomb garde la même forme où que la maquette soit cadrée */ vf = { ...cam, dx: cam.dx * (1 - q), dy: cam.dy * (1 - q), fov: lerp(cam.fov, 24, q) }, tf = Math.tan(vf.fov * RAD / 2), monde = (x, y, d) => { const a = (x + vf.dx * asp) * tf, b = (y + vf.dy) * tf; return tri(k => cam.oeil[k] + (Xa[k] * a + Ya[k] * b - Z[k]) * d) };
  let fx = 0, fy = ndc(G.y - 4 - G.plomb), fd = R * .6, fg = G.plomb, fh = 1.12; const ac = r.get('accueil'), nf = ac && ac.scene.j.notes.fil || FIL; if (c > 0) { const v = vus.find(v => !v.s.lignes.length) || { M: M4.un() }, F = V.sub(M4.pt(v.M, [nf[0], nf[3] ?? .74, nf[2]]), cam0.oeil), d = -V.dot(F, Z), g = V.dot(F, Xa) / d / tg - cam0.dx * asp, h = V.dot(F, Ya) / d / tg - cam0.dy; fx = lerp(fx, g, c); fy = lerp(fy, h, c); fd = lerp(fd, d, c); fg = lerp(fg, (nf[4] ?? .62) / d / tg * K / 2, c) }
  if (q > 0) { const g = n ? 38 : 58, y = lerp(T.S * .17, T.S - g - 16, lu); fx = lerp(fx, (T.fil / L * 2 - 1) * asp, q); fy = lerp(fy, ndc(y), q); fd = Math.exp(lerp(Math.log(fd), Math.log(.5), q)); fg = lerp(fg, g, q); fh = lerp(fh, ndc(62), q) }
  const ax = X * W; let long = Math.max(.02, fh - fy); if (q > .9 && !fixe && image.long) { /* un saut loin dans la page : le plomb descend comme il tombe, ou remonte en freinant ; le fil reste tendu */ const o = image.long, e = long - o, v = image.vl || 0; image.vl = e > 0 ? Math.min(5, Math.max(0, v) + 11 * dt) : Math.max(Math.min(0, v) - 40 * dt, -Math.min(7, Math.sqrt(-18 * e))); const z = o + image.vl * dt; if ((long - z) * e <= 0) image.vl = 0; else long = z } else image.vl = 0; image.long = long; let tenu = null; if (prise) { const b = borne(prise.d / H * 2, -long * .62, long * .62); tenu = [ax + b, fh - Math.sqrt(long * long - b * b), 0] } if (!corde.h) { corde.place([ax, fh, 0], long); corde.pousse(2.6) } corde.pas([ax, fh, 0], long, dt, tenu, .2);
  const mo = v => v.s.lignes.length > 1 && G.long || G.mot, titreBas = vus.reduce((y, v) => { const w = v.s.lignes.length && Math.abs(v.d) < .45 && mots(v.s); return w ? Math.max(y, mo(v).y + w.haut * mo(v).l / w.larg + 8) : y }, 0) * (1 - c) * (1 - q);
  // « Tirez le fil. » : contre le fil, jusqu'au premier geste
  { const v = !arrive && ouverte < 0 && signe < 9 && (fixe || monte > 2.2) && !!ac; if (v !== tire.vu) { tire.vu = v; tire.classList.toggle('la', v) } if (v) { const g = n || H < 520, y = lerp(66, (1 - fy) / 2 * K, g ? .2 : .43), h = 1 - 2 * (y + 13) / K; let k = 1; while (k < corde.n && corde.P[k][1] > h) k++; const [x0, y0] = corde.P[k - 1], [x1, y1] = corde.P[k], z = Math.max(1e-4, y0 - y1), o = 13 + Math.abs(x1 - x0) / z * 15; /* le fil à la hauteur du texte, et sa pente */
      const a = `translate(${((fx + lerp(x0, x1, borne((y0 - h) / z)) - ax) / asp / 2 * L + L / 2 + (g ? -o - (tire._l ||= tire.offsetWidth) : o)).toFixed(1)}px,${y.toFixed(1)}px)`; if (a !== tire.ou) tire.style.transform = tire.ou = a } }
  if (monte > .3 && !m.froid && !image.pret && (scenes.length || foyer || monte > 4)) { image.pret = 1; document.documentElement.dataset.pret = '1' } if ((scenes.length || foyer) && self.__delai) { clearInterval(self.__delai); self.__delai = 0 }
  // rien ne bouge plus et la scène est cachée : inutile de redessiner
  const bouge = Math.abs(image.vl) + Math.abs(vX) + Math.abs(p.d) + Math.abs(corde.bas[0] - ax) + Math.abs(sY - (image.y ?? -1)) + (T.L !== image.l); image.y = sY; image.l = T.L; calme = scenes.length || bouge > .002 ? 0 : calme + 1; if (calme > 20 && !PARAMS.has('mesure')) return;
  const suspend = () => {
      const avant = m.vp; if (q > 0) m.vp = M4.mul(M4.persp(vf.fov, asp, q > .02 ? .06 : 2, 260, vf.dx, vf.dy), M4.regard(vf.oeil, vf.cible));
      const lim = lerp(9, Math.max(12, T.fil * 1.38 - 9) * 2 / K, lisse(.5, 1, q)), serre = x => lim * Math.tanh(x / lim); // dans la page, le fil peut se gonfler dans sa marge, jamais passer sur le texte
      const ec = corde.P.map(e => e[0] - ax); if (q > .5) for (let k = 0; k < 4; k++) for (let i = 1, a = ec[0], b; i < ec.length - 1; i++) { b = ec[i]; ec[i] = (a + 2 * b + ec[i + 1]) / 4; a = b } // après une longue chute, le fil fait une onde, pas des plis
      const pts = corde.P.map((e, i) => { const y = (1 - e[1]) / 2 * K, s = monde(serre(ec[i]) + fx, e[1], titreBas ? lerp(R * 1.34, fd, lisse(titreBas - 4, titreBas + 46, y)) : fd); s[3] = n && q < .5 ? lisse(lerp(50, 6, c), lerp(94, 58, c), y) : 1; return s }); const teinte = n && q > .3 ? exact(hex(entete.z === '#fff' ? '#ffffff' : entete.z)) : encre; m.fil(pts, Math.max(1.5, H * .0024) * lerp(1, .8, q), teinte);
      const z = corde.bout * RAD, b = monde(serre(corde.bas[0] - ax) + fx, corde.bas[1], fd), e = fg * 2 / 1.07 / K * tf * fd, u = Math.cos(z), s = Math.sin(z), cx = Xa.map((v, k) => v * u + Ya[k] * s), cy = Xa.map((v, k) => -v * s + Ya[k] * u); m.plomb(new Float32Array([cx[0] * e, cx[1] * e, cx[2] * e, 0, cy[0] * e, cy[1] * e, cy[2] * e, 0, Z[0] * e, Z[1] * e, Z[2] * e, 0, ...b, 1]), cam.oeil, coul.map(v => .25 + v), coul); m.vp = avant
  };
  m.image({
    camera: { ...cam, pres: q > .02 ? .06 : 2, loin: 260 }, scenes, ciel, flou: [0, 1, 0], cache: q * (T.rid ? T.rid[3] : 0) < 1 || !(j || att) ? [] : T.rid[0] === 1 ? [[0, T.rid[1]]] : T.rid[0] === 2 ? [[0, 1 - T.rid[2]], [1 - T.rid[1], 1]] : [], dessus: () => { if (q > .01) return; const g = m.g, o = c > 0 ? lisse(.004, .06, 1 - c) : 0; g.depthRange(0, lerp(1, .25, o)); suspend(); g.depthRange(0, 1) }, // dès que le monument s'ouvre, le plomb qu'on tient passe devant les lettres
    voiles: (m, vp) => {
      for (const v of vus) { if (!v.s.lignes.length || P > .5) continue; const w = mots(v.s), al = (1 - lisse(.1, .4, Math.abs(v.d))) * (1 - lisse(0, .45, P)) * lisse(0, .5, monte); if (!w || al < .01) continue; const g = mo(v), e = g.l / w.larg; w.dessine(vp, [...encre, al], (x, y, i) => M4.pt(v.M, V.add(cam0.oeil, V.mul(rayon(cam0, asp, (g.x + x * e) / L * 2 - 1, ndc(g.y - y * e)), 1.24 * (1 + (v.s.EL[i] - 1) * v.a) * R)))) }
      if (q > .01 && (j || att) && T.rid) rideau(coul, T.rid[0], T.rid[1], T.rid[2], T.rid[3] * q, eteint * q, T.rid[4]);
      if (n && !plein && q > .3 && ages.length) { const g = m.g, b = Math.ceil(m.h * 42 / K); g.enable(g.SCISSOR_TEST); g.scissor(0, m.h - b, m.l, b); rideau(ciel.haut, 2, 11 / K, 2, lisse(.3, 1, q), 0, [31 / K, .1]); g.disable(g.SCISSOR_TEST) } // sous la barre d'état du téléphone, le décor s'efface au lieu d'être coupé net ; couleur pleine sur 11 points, la hauteur que couvre le bandeau (.bord)
      { const h = !plein && ages.length ? .88 * lisse(.45, 1, q) * (1 - lisse(16, 100, sY)) : 0; if (h > .01) { const g = m.g, b = Math.ceil(m.h * 124 / K); g.enable(g.SCISSOR_TEST); g.scissor(0, m.h - b, m.l, b); rideau(ciel.haut, 3, 46 / K, 120 / K, h, 0, n ? [-2, -1] : [T.liens - .13, T.liens - .015]); g.disable(g.SCISSOR_TEST) } } // les liens du haut se lisent sur le ciel, quoi que montre la scène ; ce voile part avec eux
      if (q > .01) { const g = m.g; g.disable(g.BLEND); g.depthMask(true); g.depthRange(0, lerp(1, .02, lisse(.25, .8, q))); suspend(); g.depthRange(0, 1); g.enable(g.BLEND); g.depthMask(false); g.disable(g.CULL_FACE) } // dans la page, le fil passe devant le rideau, puis devant tout le décor : la caméra frôle parfois le sol
    }
  }, fixe ? 8 : t); // animations réduites : l'eau, la fumée et les flammes s'arrêtent aussi
  if (!arrive && ouverte < 0 && !prise && Math.abs(X - vise) < .002 && ac) { if (!zones._ || image.z !== L + H) { image.z = L + H; const q = ac.scene.j.notes.zones || {}; zones = { _: 1 }; for (const s of CAT.apps) { const z = q[cleZone(s.id)]; if (z) { const a = m.ecran(z), b = m.ecran([z[0] + z[3], z[1], z[2]]); zones[s.id] = [a[0], a[1], Math.abs(b[0] - a[0])] } } } } else if (Math.abs(X - vise) > .2) zones = {};
  corps.style.setProperty('--chez', ouverte < 0 && P < .5 ? (1 - lisse(.02, .22, Math.min(xm, N - xm))).toFixed(2) : 0)
}

// ------------------------------------------------------------------ sons du jeu, coupés au départ et chargés seulement si on les demande
let carte = null, lecteur = null, son = null, sonne = false, film = false; const HP = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9.2h3.6L12 5.4v13.2L7.6 14.8H4z" fill="currentColor" stroke-linejoin="round"/>', bSon = el('<button type="button" id="son" hidden></button>'); $('#acces').prepend(bSon);
const montreSon = () => { bSon.innerHTML = HP + (sonne ? '<path d="M15.4 8.8a4.6 4.6 0 0 1 0 6.4M18 6a8.4 8.4 0 0 1 0 12"/></svg>' : '<path d="m16 9.4 5.2 5.2M21.2 9.4 16 14.6"/></svg>'); bSon.setAttribute('aria-label', sonne ? DIT.couper : DIT.son); bSon.title = sonne ? DIT.couper : DIT.son }; montreSon();
function placeSon() { bSon.classList.toggle('fixe', (sonne || bSon.matches(':focus-visible') && bSon.matches('.fixe')) && ouverte >= 0 && sY > 70) } bSon.addEventListener('blur', () => setTimeout(placeSon)); // musique en cours : on peut la couper sans remonter ; au clavier, le bouton reste tant qu'il a le focus
bSon.onclick = () => { sonne = !sonne; montreSon(); placeSon(); try { if (navigator.audioSession) navigator.audioSession.type = sonne ? 'playback' : 'auto' } catch { } /* demandé d'un geste, le son passe aussi quand la sonnerie de l'iPhone est coupée */ if (sonne) { carte ||= new (self.AudioContext || self.webkitAudioContext)(); carte.resume(); musique() } };
/** Chaque jeu a sa musique : celle de la page ouverte remplace la précédente. */
async function musique() { const s = ST[ouverte]; if (!sonne || !s || !s.son || son && son.nom === s.scene) return; lecteur ||= await import('./sons.js'); if (ST[ouverte] !== s || son && son.nom === s.scene) return; if (son) son.ferme(); son = new lecteur.Sons(carte, s.scene, new URL('sons/', import.meta.url).href) }
/** La musique suit l'étape affichée ; elle se tait pendant le film du jeu et hors de la page. */
const joue = () => { if (!son) return; const v = sonne && page && ages.length && !film && son.nom === ST[ouverte].scene ? 1 - .75 * eteint : 0; son.volume(Math.round(v * 20) / 20); if (v) son.age(A) }; for (const e of ['play', 'pause', 'ended']) document.addEventListener(e, x => { if (x.target.tagName === 'VIDEO') film = e === 'play' }, true);

// ------------------------------------------------------------------ départ
{ const g = $('#page'); history.scrollRestoration = 'manual'; mesurer(); new ResizeObserver(() => { if (!page) return; if (sonde.offsetHeight !== T.S || toile.clientWidth !== T.L) mesurer(); else reperes(); defile() }).observe(corps); document.fonts.ready.then(() => { jauge = true; mesurer(); new ResizeObserver(mesurer).observe(toise) }); addEventListener('resize', mesurer);
  if (g) { const u = location.pathname, d = extrait(document), i = u === CAT.qui ? 0 : indice(g.dataset.app), a = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); X = vise = i; p.v = p.c = P = 1; A = ST[i].ages && !ST[i].f ? ST[i].ages.length : 0; /* page ouverte directement : les jeux qui traversent le temps commencent par le remonter */ ouverte = i; montre(i); installer(i, u, d, history.state && history.state.y || (a ? a.getBoundingClientRect().top - document.documentElement.getBoundingClientRect().top /* jamais avec scrollY : Safari glisse déjà vers l’ancre, et les deux mesures ne sont pas prises au même moment */ : 0)); if (ages.length && sY > pos.ages) A = ageVoulu() } else { const i = PARAMS.has('station') ? +PARAMS.get('station') : parHash(); if (i) { X = i - .9; vise = i } besoins(); montre(0) }
  if (history.state && history.state.panneau) panneau(history.state.panneau, true); addEventListener('online', () => mort || r.reprend()); setTimeout(() => mort || $$('#acces [data-ouvre]').forEach(a => lire(a.getAttribute('href')).catch(() => { })), 3500); // les deux listes sont prêtes avant qu'on les demande
  boucle(m, image, repli); self.__etat = () => ({ n: m.scenes.size, mort, X, vise, P, ouverte, A, sY, lu, eteint, calme, phi: corde.angle, chez: T.chez ? T.chez.haut : null, ms: m.stats.ms, ips: self.__ips, dpr: m.dpr, scenes: Object.keys(r.S).filter(k => r.S[k].scene) }); self.__etat.m = m }
