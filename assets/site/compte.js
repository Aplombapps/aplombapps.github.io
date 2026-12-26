// Le grand compteur d'une page : une année, une heure, ou un nombre avec son unité. Le même code écrit les pages fixes (fabrique/construire.mjs) et le compteur vivant (aplomb.js).
/** v : valeur. f : 'an', 'heure' (minutes depuis minuit) ou un gabarit où {n} est le nombre, ou deux : [singulier, pluriel]. l : langue. av : « av. J.-C. ». pose : le compteur est arrêté ; sinon les grands nombres sautent de dix en dix. */
export function compte(v, f, l, av, pose = true) {
  if (f === 'heure') { const m = Math.round(v), h = Math.floor(m / 60), k = String(m % 60).padStart(2, '0'); return l === 'fr' ? `${h}<small class="h">h</small>${k}` : `${h}:${k}` }
  const k = !pose && Math.abs(v) > 3000 ? 10 : 1, n = Math.round(v / k) * k, t = String(Math.abs(n)), g = t.length > (f === 'an' ? 4 : 3) ? t.slice(0, -3) + (l === 'fr' ? '\u00a0' : ',') + t.slice(-3) : t;
  if (f === 'an') return n < 0 ? `${g} <small>${av}</small>` : g; if (Array.isArray(f)) f = f[(l === 'fr' ? Math.abs(n) < 2 : n === 1) ? 0 : 1]; return f.replace('{n}', (n < 0 ? '−' : '') + g).replace(/^<small>/, '<small class="av">')
}
