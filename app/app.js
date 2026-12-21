'use strict';
window.APP_VERSION = '2.1 · 2112-0822';
const T = window.TRIP;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- hora ----------
// Todo el viaje usa una zona horaria fija (T.tzOffset, por defecto UTC+1). Las horas de data.js se leen
// siempre así, aunque el móvil tenga puesta otra zona.
const TZ = /^[+-]\d{2}:\d{2}$/.test(T.tzOffset || '') ? T.tzOffset : '+01:00';
const TZ_MS = (TZ[0] === '-' ? -1 : 1) * (+TZ.slice(1, 3) * 60 + +TZ.slice(4, 6)) * 60e3;
const D = s => new Date(s.length === 10 ? `${s}T00:00${TZ}` : s.length === 16 ? `${s}${TZ}` : s);
const qs = new URLSearchParams(location.search);
const NOW_OVERRIDE = (() => { const v = qs.get('now'); if (!v) return null; const d = D(v); return isNaN(d) ? null : d; })();
const now = () => NOW_OVERRIDE ? new Date(NOW_OVERRIDE) : new Date();
const cet = d => new Date(d.getTime() + TZ_MS); // leer con getUTC* = hora local del viaje
const ymd = d => { const c = cet(d); return `${c.getUTCFullYear()}-${String(c.getUTCMonth() + 1).padStart(2, '0')}-${String(c.getUTCDate()).padStart(2, '0')}`; };
const hhmm = d => { const c = cet(d); return `${String(c.getUTCHours()).padStart(2, '0')}:${String(c.getUTCMinutes()).padStart(2, '0')}`; };
const DOW = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fday = s => { const c = cet(D(s)); return `${DOW[c.getUTCDay()]} ${c.getUTCDate()} ${MON[c.getUTCMonth()]}`; };
const hm = s => s.slice(11, 16);
const addMin = (s, m) => hhmm(new Date(D(s).getTime() + m * 60e3));
const ago = ts => { const m = Math.round((Date.now() - ts) / 60e3); return m < 60 ? `hace ${m} min` : m < 48 * 60 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
const ICON = { flight: '✈️', train: '🚄', hotel: '🛏️', visit: '📍', food: '🍝', move: '🚶', note: '📝' };
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ---------- almacenamiento local ----------
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('tk:' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('tk:' + k, JSON.stringify(v)); } catch { toast('No se pudo guardar (sin espacio)'); } }
};

// ---------- enlaces ----------
const mapsApp = () => store.get('maps', 'google');
const gm = {
  dir: p => mapsApp() === 'apple' ? `https://maps.apple.com/?daddr=${encodeURIComponent(p)}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p)}`,
  embed: p => `https://maps.google.com/maps?q=${encodeURIComponent(p)}&z=14&output=embed`,
  route: pts => mapsApp() === 'apple'
    ? `https://maps.apple.com/?saddr=${pts[0].ll.join(',')}&daddr=${pts.slice(1).map(p => p.ll.join(',')).join('+to:')}&dirflg=w`
    : `https://www.google.com/maps/dir/${pts.map(p => p.ll.join(',')).join('/')}/data=!4m2!4m1!3e2`
};
const ext = (href, label, cls = 'btn sm ghost') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>`;
const photoBtn = it => (it.photo || ((it.type === 'visit' || it.type === 'food') && it.place)) ? ext('https://www.google.com/search?tbm=isch&q=' + encodeURIComponent(it.photo || it.place), '📷 Fotos') : '';
const tel = p => `tel:${p.replace(/\s/g, '')}`;
const fmtPhone = p => { const m = p.match(/^\+(34|39|33)(\d+)$/); if (!m) return p; const d = m[2]; return `+${m[1]} ` + (m[1] === '33' ? d.replace(/^(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5') : d.replace(/(\d{3})(?=\d{2,})/g, '$1 ')); };
const flightStatus = no => `https://www.flightradar24.com/data/flights/${no.toLowerCase()}`;

// ---------- documentos (IndexedDB) ----------
const db = (() => {
  let p = null;
  const open = () => p ??= new Promise((res, rej) => {
    const r = indexedDB.open('tripkit', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' });
    r.onsuccess = () => { const d = r.result; d.onclose = () => { p = null; }; d.onversionchange = () => { d.close(); p = null; }; res(d); };
    r.onerror = () => { p = null; rej(r.error); };
    r.onblocked = () => { p = null; rej(new Error('blocked')); };
  });
  const once = async (mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction('docs', mode), out = fn(t.objectStore('docs'));
      t.oncomplete = () => res(out.result ?? out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
    });
  };
  // iOS pierde a veces la conexión al volver de segundo plano: reabrir y reintentar una vez.
  const tx = async (mode, fn) => { try { return await once(mode, fn); } catch (e) { p = null; return once(mode, fn); } };
  return { all: () => tx('readonly', s => s.getAll()), put: doc => tx('readwrite', s => s.put(doc)), del: id => tx('readwrite', s => s.delete(id)) };
})();

// ---------- utilidades de interfaz ----------
function toast(msg, action) {
  $$('.toast').forEach(t => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
  t.textContent = msg;
  if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.fn(); t.remove(); }; t.append(b); }
  (sheet.open ? sheet : document.body).append(t); setTimeout(() => t.remove(), action ? 5000 : 2200);
}
async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Copiado: ' + text); } catch { toast(text); } }
const copyBtn = v => `<button class="copy" data-copy="${esc(v)}">Copiar</button>`;

let wake = null;
async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator) {
      if (wake && !wake.released) return;
      const w = await navigator.wakeLock.request('screen');
      if (!sheet.open) return w.release(); // se cerró mientras se pedía
      wake = w;
    } else if (!on && wake) { const w = wake; wake = null; await w.release(); }
  } catch { }
}
const sheet = $('#sheet');
let sheetUrls = [];
function openSheet(html, { full = false, awake = false } = {}) {
  $('#sheetBody').innerHTML = (full ? '<div class="sheettop"><button class="btn sm ghost" data-close>✕ Cerrar</button></div>' : '') + html; sheet.classList.toggle('full', full); if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0; $('#sheetBody h2, #sheetBody .big-show')?.focus({ preventScroll: true });
  if (awake) keepAwake(true);
}
sheet.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) return sheet.close();
  if (e.target !== sheet) return;
  const r = sheet.getBoundingClientRect(); // cerrar solo si se toca el fondo oscuro, fuera de la hoja
  if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) sheet.close();
});
sheet.addEventListener('close', () => {
  stopAudio();
  keepAwake(false); sheetUrls.forEach(u => URL.revokeObjectURL(u)); sheetUrls = []; $$('#sheetBody canvas').forEach(c => { c.width = c.height = 0; }); $('#sheetBody').innerHTML = '';
  clearInterval(turnTimer);
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && sheet.open && $('#sheetBody [data-awake]')) keepAwake(true); });

// ---------- lógica del viaje ----------
const legAt = s => T.flights.flatMap(f => f.legs).find(l => l.dep === s);
function itemEnd(it, nextAt) {
  if (it.end) return D(`${it.date}T${it.end}`);
  if (it.type === 'flight') { const l = legAt(`${it.date}T${it.t}`); if (l) return D(l.arr); }
  if (it.type === 'train' && TR) return D(TR.arr);
  const dur = { visit: 2, food: 1.5, move: 1, hotel: 1, note: 1 }[it.type] ?? 2;
  return new Date(Math.min(it.at.getTime() + dur * 3600e3, nextAt ? nextAt.getTime() + 30 * 60e3 : Infinity));
}
const allItems = () => {
  const l = T.days.flatMap(d => d.items.map((it, i) => ({ ...it, date: d.date, at: D(`${d.date}T${it.t}`), day: d, key: `${d.date}#${i}` })));
  l.forEach((it, i) => { it.end = itemEnd(it, l[i + 1]?.at); });
  return l;
};
function nowNext(n = now()) {
  const items = allItems(); let cur = null, next = null;
  for (const it of items) { if (it.at <= n) cur = it; else { next = it; break; } }
  if (cur && n > cur.end) cur = null;
  return { cur, next };
}
const stage = (n = now()) => T.stages.find(s => n < D(s.until)) || T.stages.at(-1);
const hotelNow = (n = now()) => T.hotels.find(h => n >= D(h.arrive) && n < D(h.until)) || null;
const flightById = id => T.flights.find(f => f.id === id);
const allLegs = () => T.flights.flatMap(f => f.legs.map(l => ({ ...l, f })));
const nextLeg = (n = now()) => allLegs().find(l => D(l.arr) > n) || null;
// Perro, SOS, tren y aerolínea salen de data.js; si faltan, sus botones y pantallas no aparecen.
const DOG = T.dog || '';
const SOS = T.sosPerson && T.sos?.length ? T.sosPerson : '';
const TR = T.train || null;
const trainKind = TR ? (String(TR.no || '').split(' ')[0] || 'Tren') : '';
const trainTitle = TR ? `${trainKind} ${TR.fromCity || TR.from} → ${TR.toCity || TR.to}` : '';
const trainStation = TR ? (TR.station || TR.from) : '';
const AIR = T.fare?.airline || 'la aerolínea';
const dogPhrases = () => DOG ? T.phrases.filter(p => p.dog) : [];
const others = who => T.travellers.filter(p => p !== who);

// ---------- tiempo ----------
const WMO = c => c === 0 ? ['☀️', 'Despejado'] : c <= 2 ? ['🌤️', 'Poco nuboso'] : c === 3 ? ['☁️', 'Nublado'] : c <= 48 ? ['🌫️', 'Niebla'] : c <= 57 ? ['🌦️', 'Llovizna'] : c <= 67 ? ['🌧️', 'Lluvia'] : c <= 77 ? ['🌨️', 'Nieve'] : c <= 82 ? ['🌦️', 'Chubascos'] : ['⛈️', 'Tormenta'];
async function weather(cityKey) {
  const c = T.cities[cityKey]; if (!c) return null;
  const key = 'wx:' + cityKey, cached = store.get(key);
  if (cached && Date.now() - cached.ts < 3 * 3600e3) return cached;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max&current=temperature_2m,weather_code&timezone=auto&forecast_days=16`;
    const r = await fetch(u, { signal: AbortSignal.timeout?.(8000) }); if (!r.ok) throw 0;
    const j = await r.json(); const v = { ts: Date.now(), daily: j.daily, current: j.current };
    store.set(key, v); return v;
  } catch { return cached || null; }
}
function wxDays(w, from, to) {
  if (!w) return '<p class="mut sm">Sin datos del tiempo (sin conexión).</p>';
  const d = w.daily, out = [];
  d.time.forEach((t, i) => {
    if (t < from || t > to) return;
    const [ic, lab] = WMO(d.weather_code[i]), pp = d.precipitation_probability_max[i];
    out.push(`<div><span class="xs mut">${fday(t)}</span><b>${ic}</b>${Math.round(d.temperature_2m_min[i])}°/${Math.round(d.temperature_2m_max[i])}°<br><span class="xs ${pp >= 50 ? 'chip warn' : 'mut'}">💧${pp ?? '–'}%</span><br><span class="xs mut">${lab}</span></div>`);
  });
  const age = Date.now() - w.ts > 6 * 3600e3 ? `<p class="xs mut">Datos de ${ago(w.ts)}.</p>` : '';
  return (out.length ? `<div class="wx">${out.join('')}</div>` : '<p class="mut sm">Aún no hay previsión para estas fechas (sale a 16 días vista).</p>') + age;
}

// ---------- tareas con hora ----------
function tasksDue(n = now()) {
  const st = store.get('chk', {});
  const started = n >= D(T.start.slice(0, 10)); // desde el día de salida, lo de «antes de salir» atrasado ya no se enseña
  // primero lo atrasado que aún se puede hacer (tiene 'hide'), luego lo que vence antes, al final lo atrasado sin remedio
  const rank = c => { if (/^Check-in/.test(c.text) && c.at && D(c.at) <= n) return -1e15 + D(c.due).getTime(); const due = c.due ? D(c.due) : null; return !due ? 1e14 : due >= n ? due.getTime() : c.hide ? due.getTime() - 1e13 : 1e15 + due.getTime(); };
  return T.checklist.filter(c => c.group !== 'Maleta' && !st[c.id] && (!c.at || D(c.at) <= n) && (!c.hide || D(c.hide) > n) && !(started && c.group === 'Antes de salir' && (!c.due || (D(c.due) < n && !c.hide))))
    .sort((a, b) => rank(a) - rank(b));
}
const taskHtml = c => {
  const late = c.due && D(c.due) < now();
  return `<label class="chk"><input type="checkbox" data-chk="${c.id}"><span>${esc(c.text)}${c.due ? ` <span class="chip ${late ? 'warn' : ''}">${late ? 'pasado' : 'antes de'} ${fday(c.due.slice(0, 10))} ${hm(c.due)}</span>` : ''}</span></label>${c.link ? `<div class="btns" style="margin:0 0 8px 34px">${ext(c.link, c.linkLabel || 'Abrir')}</div>` : ''}`;
};

// ---------- vistas ----------
const views = {};
let viewSeq = 0;

function airportCard(l) {
  const n = now(), docs = (window._docs || []).filter(d => d.leg === l.no), dep = D(l.dep);
  const status = n >= dep ? `<span class="chip ok">En vuelo · llega ${hm(l.arr)}</span>` : n >= dep - 40 * 60e3 ? '<span class="chip warn">¡Embarcando ya!</span>' : `<span class="chip ice">✈️ Próximo vuelo · en ${fmtLeft(dep - n)}</span>`;
  const prev = allLegs().find(x => x.f.id === l.f.id && x.arr <= l.dep && D(l.dep) - D(x.arr) < 3 * 3600e3);
  const conn = prev && n < dep ? `<p class="sm warnbox" style="margin:8px 0 0">🔁 Conexión en ${esc(l.fromName)} ${l.fromT}: ${Math.round((D(l.dep) - D(prev.arr)) / 60e3)} min entre vuelos. Seguir los carteles de «Conexiones / Connecting flights». Si se pierde, ${esc(AIR)} recoloca (misma reserva).</p>` : '';
  const nxt = allLegs().find(x => x.f.id === l.f.id && x.dep >= l.arr && D(x.dep) - D(l.arr) < 3 * 3600e3);
  const after = nxt && n >= dep ? `<p class="sm warnbox" style="margin:8px 0 0">🔁 Luego: ${nxt.no} a ${esc(nxt.toName)}, sale a las ${hm(nxt.dep)} (${Math.round((D(nxt.dep) - D(l.arr)) / 60e3)} min de conexión).</p>` : '';
  return `<div class="card airport"><div class="row sp">${status}<span class="mut sm">${fday(l.dep.slice(0, 10))}</span></div>${conn}${after}
    <div class="leg"><div><div class="ap">${l.from}</div><div class="tm">${hm(l.dep)}</div><div class="xs mut">${esc(l.fromName)} ${l.fromT}</div></div>
    <div class="mid">${l.no}<br>✈️</div><div class="r"><div class="ap">${l.to}</div><div class="tm">${hm(l.arr)}</div><div class="xs mut">${esc(l.toName)} ${l.toT}</div></div></div>
    <dl class="kv"><dt>Localizador</dt><dd><span class="code sm2">${l.f.id}</span> ${copyBtn(l.f.id)}</dd><dt>Embarque</dt><dd>hacia las ${addMin(l.dep, -40)} (mirar la tarjeta)</dd><dt>Puerta cierra</dt><dd>hacia las ${addMin(l.dep, -20)}</dd></dl>
    <div class="btns">${docs.map(d => `<button class="btn sm" data-open="${d.id}">🎫 ${esc(d.name)}</button>`).join('') || `<a class="btn sm ghost" href="#docs">🎫 Guardar tarjeta</a>`}
    ${ext(flightStatus(l.no), '📡 Estado')}${T.security?.length ? '<button class="btn sm ghost" data-sheet="security">🛂 Control</button>' : ''}<a class="btn sm ghost" href="#mas/problemas">⚠️ Si algo falla</a></div></div>`;
}
const fmtLeft = ms => { const m = Math.max(0, Math.round(ms / 60e3)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const trainLeg = r => `<div class="leg"><div><div class="ap">${esc(r.fromCode || '')}</div><div class="tm">${hm(r.dep)}</div><div class="xs mut">${esc(r.from)}</div></div><div class="mid">${esc(r.no)}<br>🚄</div><div class="r"><div class="ap">${esc(r.toCode || '')}</div><div class="tm">${hm(r.arr)}</div><div class="xs mut">${esc(r.to)}</div></div></div>`;
function trainNowCard() {
  const r = TR, n = now(), dep = D(r.dep), docs = (window._docs || []).filter(d => d.leg === trainKind);
  return `<div class="card airport"><div class="row sp"><span class="chip ${n >= dep ? 'ok' : 'ice'}">${n >= dep ? `🚄 En el tren · llega ${hm(r.arr)}` : `🚄 ${esc(trainKind)} · sale en ${fmtLeft(dep - n)}`}</span><span class="mut sm">${fday(r.date)}</span></div>
    ${trainLeg(r)}
    <dl class="kv"><dt>Localizador</dt><dd><span class="code sm2">${esc(r.id)}</span> ${copyBtn(r.id)}</dd>${DOG && r.dog ? `<dt>${esc(DOG)}</dt><dd>${esc(r.dog)}</dd>` : ''}<dt>Acceso</dt><dd>control de equipajes; llegar 30 min antes</dd></dl>
    <div class="btns">${docs.map(d => `<button class="btn" data-open="${d.id}">🎫 ${esc(d.name)}</button>`).join('') || `<a class="btn ghost" href="#docs">🎫 Guardar el billete del ${esc(trainKind)}</a>`}${ext(gm.dir(trainStation), '🧭 Estación')}</div></div>`;
}

const emptyTrip = () => !T.days?.length && !T.flights?.length && !T.hotels?.length;
const emptyView = () => { $('#view').innerHTML = `<div class="card"><h2>Viaje sin planificar</h2><p>Esta app se rellena desde <code>data.js</code>. Abre el repositorio con tu agente de IA y pídele: <i>«Vamos a planear un viaje. Empieza por la fase 0.»</i></p><p class="mut sm">Mientras tanto ya puedes usar Docs, Gastos y Ajustes.</p></div>`; };
views.hoy = async () => {
  if (emptyTrip()) return emptyView();
  const seq = viewSeq, n = now(), today = ymd(n), start = D(T.start), end = D(T.end);
  window._docs = (await allDocs()).docs;
  if (seq !== viewSeq) return;
  const st = stage(n);
  let hero;
  if (n < start) {
    const f0 = T.flights?.[0], from = f0?.legs[0], to = f0?.legs.at(-1);
    const sub = from ? `${fday(from.dep.slice(0, 10))} · ${hm(from.dep)} · ${esc(from.fromName)} → ${esc(to.toName)}` : `${fday(T.start.slice(0, 10))} · ${hm(T.start)}`;
    hero = `<div class="card hero"><div class="mut sm">Salimos en</div><div class="big" id="countdown">${countdown()}</div><div class="mut sm">${sub}</div></div>`;
  } else if (n > end) {
    hero = `<div class="card hero"><div class="big">¡En casa! 🏠</div><div class="mut sm">Viaje terminado. Mira los gastos en Más.</div></div>`;
  } else {
    const day = T.days.find(d => d.date === today);
    hero = `<div class="card hero"><div class="mut sm">${fday(today)} · Día ${T.days.indexOf(day) + 1} de ${T.days.length}${day?.title?.includes(st.where) ? '' : ' · ' + esc(st.where)}</div><div class="big" style="font-size:30px">${esc(day?.title || '')}</div>${day?.weather ? `<div class="mut sm">${esc(day.weather)}</div>` : ''}</div>`;
  }
  const { cur, next } = nowNext(n);
  const item = (it, lab) => it ? `<div class="card"><div class="row sp"><span class="chip ${lab === 'Ahora' ? 'ok' : 'ice'}">${lab}</span><span class="mut sm">${fday(it.date)} · ${it.t}</span></div>
    <h3 style="margin-top:8px"><span class="ico">${ICON[it.type]}</span>${esc(it.title)}</h3>${it.text ? `<p class="sm" style="margin:6px 0 0">${esc(it.text)}</p>` : ''}${it.wait && DOG ? `<p class="sm mut" style="margin:4px 0 0">🐕 Esperar en: ${esc(it.wait)}</p>` : ''}
    <div class="btns">${it.place ? ext(gm.dir(it.place), '🧭 Cómo llegar', 'btn sm') : ''}${it.ref ? `<button class="btn sm ghost" data-ref="${esc(it.ref)}">🎫 Reserva</button>` : ''}${taxiBtn(it)}${it.turns && DOG ? `<button class="btn sm ghost" data-turns="${it.key}">⏱️ Por turnos</button>` : ''}${photoBtn(it)}${it.link ? ext(it.link, '🌐 Web') : ''}<a class="btn sm ghost" href="#plan/${it.date}">Día completo</a></div></div>` : '';
  // tarjeta de aeropuerto: si el próximo vuelo sale en menos de 8 h (o estamos en él)
  const nl = nextLeg(n), showAirport = nl && D(nl.dep) - n < 8 * 3600e3;
  const showTrain = !!TR && !showAirport && n < D(TR.arr) && D(TR.dep) - n < 4 * 3600e3;
  const tc = T.cities[T.tides?.city], tide = store.get('tide', '');
  const showTide = tide && tc && n < new Date(D(tc.to).getTime() + 864e5) && n > new Date(D(tc.from).getTime() - 864e5);
  const taxiIt = [cur, next].find(it => it?.taxi && Math.abs(it.at - n) < 3 * 3600e3);
  const hotel = hotelNow(n);
  const tiles = [
    hotel && `<button class="q" data-ref="${hotel.id}"><span>🛏️</span>Hotel: llamar, ir</button>`,
    taxiIt ? `<button class="q" data-taxito="${esc(taxiIt.taxi)}" data-taxilang="${stage(taxiIt.at).lang}"><span>🚕</span>Taxi: ${esc(taxiIt.taxiShort || 'destino')}</button>`
      : hotel && `<button class="q" data-taxi="${hotel.id}"><span>🚕</span>Para el taxi</button>`,
    DOG && dogPhrases().length && `<button class="q" data-show-dog><span>🐕</span>Frase ${esc(DOG)}</button>`,
    SOS && `<a class="q" href="#mas/sos"><span>🩸</span>SOS ${esc(SOS)}</a>`,
    `<a class="q urgent" href="tel:112"><span>🆘</span>112</a>`,
    !showAirport && nl ? `<button class="q" data-ref="${nl.f.id}"><span>✈️</span>${nl.no} · ${fday(nl.dep.slice(0, 10)).split(' ').slice(1).join(' ')}</button>` : `<a class="q" href="#docs"><span>🪪</span>Documentos</a>`,
    !hotel && `<a class="q" href="#mas/transporte"><span>🚌</span>Transporte</a>`
  ].filter(Boolean).slice(0, 6);
  const due = tasksDue(n).filter(c => !c.due || D(c.due) >= n || c.hide), todo = due.slice(0, 4);
  const city = st.wx, c = T.cities[city];
  const skipNext = (showAirport && next?.type === 'flight') || (showTrain && next?.type === 'train');
  const skipCur = (showAirport && cur?.type === 'flight') || (showTrain && cur?.type === 'train') || n > end;
  liveCard = showAirport ? () => airportCard(nl) : showTrain ? trainNowCard : null;
  $('#view').innerHTML = hero + (skipCur ? '' : item(cur, 'Ahora')) + (skipNext ? '' : item(next, 'Siguiente')) +
    (showAirport ? airportCard(nl) : '') + (showTrain ? trainNowCard() : '') +
    (showTide ? `<div class="card"><div class="row sp"><h2>🌊 Agua alta</h2><a class="sm" href="#mas/aguaalta">Más</a></div><p class="sm" style="margin:0;white-space:pre-wrap">${esc(tide)}</p></div>` : '') +
    `<div class="quick">${tiles.join('')}</div>` +
    (n < start && start - n < 36 * 3600e3 ? (() => { const st2 = store.get('chk', {}), m = T.checklist.filter(c => c.group === 'Maleta'), k = m.filter(c => st2[c.id]).length; return `<a class="btn wide ${k < m.length ? '' : 'ghost'}" href="#mas/checklist" style="margin-bottom:12px">🧳 Maleta: ${k} de ${m.length} listo</a>`; })() : '') +
    (todo.length ? `<div class="card"><div class="row sp"><h2>Pendiente</h2><a class="sm" href="#mas/checklist">${due.length > todo.length ? `Ver las ${due.length}` : 'Ver todo'}</a></div>${todo.map(taskHtml).join('')}</div>` : '') +
    `<div class="card"><h2>Tiempo en ${c.name}</h2><div id="wx">Cargando…</div></div>
    <p class="xs mut center">Datos del viaje: ${esc(T.updated)} · app ${window.APP_VERSION}</p>`;
  $('#view').dataset.sig = sigHoy();
  const w = await weather(city);
  const wx = $('#wx'); if (!wx || seq !== viewSeq) return;
  if (!w) { wx.closest('.card').remove(); return; }
  wx.innerHTML = (w?.current && Date.now() - w.ts < 3 * 3600e3 ? `<p class="sm" style="margin:0 0 8px">Ahora: <b>${Math.round(w.current.temperature_2m)} °C</b> ${WMO(w.current.weather_code).join(' ')}</p>` : '') + wxDays(w, today > c.from ? today : c.from, c.to);
};
function countdown() { const ms = D(T.start) - now(), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d > 0 ? `${d} d ${h} h` : `${h} h ${m} min`; }
function sigHoy() { const n = now(), { cur, next } = nowNext(n), nl = nextLeg(n), tx = [cur, next].find(it => it?.taxi && Math.abs(it.at - n) < 3 * 3600e3); return [cur?.key, next?.key, tx?.key, nl?.no, nl && D(nl.dep) - n < 8 * 3600e3, nl && n >= D(nl.dep) - 40 * 60e3, nl && n >= D(nl.dep), TR && D(TR.dep) - n < 4 * 3600e3, hotelNow(n)?.id, stage(n).until, tasksDue(n).map(t => t.id).join()].join('|'); }

const taxiBtn = it => it.taxi ? `<button class="btn sm ghost" data-taxito="${esc(it.taxi)}" data-taxilang="${stage(it.at).lang}">🚕 Taxi</button>` : '';
views.plan = (arg) => {
  if (!T.days?.length) return emptyView();
  const n = now(), today = ymd(n);
  const sel = arg || (T.days.some(d => d.date === today) ? today : T.days[0].date);
  const day = T.days.find(d => d.date === sel) || T.days[0];
  const { cur } = nowNext(n);
  const tabs = T.days.map(d => `<button aria-pressed="${d.date === day.date}" data-day="${d.date}">${fday(d.date).split(' ').slice(0, 2).join(' ')}<small>${esc(T.cities[d.city].name)}</small></button>`).join('');
  const items = allItems().filter(i => i.date === day.date);
  const pts = items.filter(i => i.ll).filter((p, k, a) => !k || p.ll.join() !== a[k - 1].ll.join());
  const list = items.map(it => {
    const past = it.at < n - 2 * 3600e3 && it.key !== cur?.key;
    const extra = `${it.ref ? `<button class="btn sm ghost" data-ref="${esc(it.ref)}">🎫 Reserva</button>` : ''}${taxiBtn(it)}${it.turns && DOG ? `<button class="btn sm ghost" data-turns="${it.key}">⏱️ Turnos</button>` : ''}${photoBtn(it)}${it.link ? ext(it.link, '🌐 Web') : ''}`;
    return `<li class="${it.key === cur?.key ? 'now' : past ? 'past' : ''}"><div class="h">${it.t}</div><div><div class="row sp" style="align-items:flex-start"><div><span class="ico">${ICON[it.type]}</span><b>${esc(it.title)}</b>${it.turns && DOG ? ' <span class="chip warn">turnos</span>' : ''}</div>${it.place ? `<a class="iconbtn" href="${esc(gm.dir(it.place))}" target="_blank" rel="noopener" aria-label="Cómo llegar a ${esc(it.title)}">🧭</a>` : ''}</div>
      ${it.text ? `<div class="sm">${esc(it.text)}</div>` : ''}${it.wait && DOG ? `<div class="sm mut">🐕 Esperar en: ${esc(it.wait)}</div>` : ''}
      ${extra ? `<div class="btns" style="margin-top:6px">${extra}</div>` : ''}</div></li>`;
  }).join('');
  $('#view').innerHTML = `<div class="daytabs">${tabs}</div>
    <div class="card"><div class="row sp wrap"><h2>${esc(day.title)}</h2><span class="mut sm">${fday(day.date)}</span></div>
    ${day.weather ? `<p class="sm" style="margin:0 0 6px">🌦️ ${esc(day.weather)}</p>` : ''}<ul class="tl">${list}</ul></div>
    ${pts.length > 1 ? `<div class="card"><div class="row sp"><h2>Mapa del día</h2>${ext(gm.route(pts), 'Ruta andando', 'btn sm')}</div>
      <p class="xs mut" style="margin:0 0 4px">«Ruta andando» abre el mapa con las paradas del día en orden. Cada letra es una parada:</p>
      <ol class="sm" style="margin:0 0 8px;padding-left:0;list-style:none">${pts.map((p, k) => `<li><b>${String.fromCharCode(65 + k)}</b> · ${p.t} ${esc(p.title)}</li>`).join('')}</ol>
      <p class="xs mut" style="margin:0 0 8px">Sirve para ver el orden y las distancias. Algunos tramos no se hacen andando (bus, barco o metro): miradlos en el plan.</p>
      <div id="mapbox"><button class="btn ghost wide" id="loadmap">🗺️ Ver mapa aquí (necesita conexión)</button></div></div>` : ''}`;
  $('#loadmap')?.addEventListener('click', () => { $('#mapbox').innerHTML = `<iframe class="map" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa" src="${gm.embed(pts[0].place)}"></iframe>`; });
  $('.daytabs [aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
};

function flightCard(f) {
  const legs = f.legs.map(l => `<div class="leg"><div><div class="ap">${l.from}</div><div class="tm">${hm(l.dep)}</div><div class="xs mut">${esc(l.fromName)} ${l.fromT}</div></div>
    <div class="mid">${l.no}<br>✈️<br>${esc(l.plane)}</div><div class="r"><div class="ap">${l.to}</div><div class="tm">${hm(l.arr)}</div><div class="xs mut">${esc(l.toName)} ${l.toT}</div></div></div>
    <div class="btns" style="margin:0 0 8px">${ext(flightStatus(l.no), `📡 Estado ${l.no}`)}${(window._docs || []).filter(d => d.leg === l.no).map(d => `<button class="btn sm" data-open="${d.id}">🎫 ${esc(d.name)}</button>`).join('')}</div>`).join('<hr class="dash">');
  return `<div class="card" id="r-${esc(f.id)}"><div class="row sp"><h2>✈️ ${fday(f.date)}</h2><span class="chip ok">Confirmado</span></div>
    <div class="row sp"><div><div class="xs mut">Localizador</div><div class="code">${esc(f.id)}</div></div>${copyBtn(f.id)}</div>
    ${legs}<dl class="kv"><dt>Check-in</dt><dd>abre ${(o => `${fday(ymd(o))} a las ${hhmm(o)}`)(new Date(D(f.legs[0].dep) - 864e5))} (24 h antes)</dd>${DOG && f.dog ? `<dt>${esc(DOG)}</dt><dd>${esc(f.dog)}</dd>` : ''}</dl>
    <div class="btns">${T.fare?.checkin ? ext(T.fare.checkin, 'Check-in', 'btn sm') : ''}${T.fare?.manage ? ext(T.fare.manage, 'Gestionar') : ''}</div>
    <details class="more"><summary>Más datos: billetes, precio, notas</summary><p class="sm" style="margin:4px 0">${esc(f.note)}</p>
    <dl class="kv">${Object.entries(f.tickets).map(([k, v]) => `<dt>Billete ${esc(k)}</dt><dd>${esc(v)} ${copyBtn(v)}</dd>`).join('')}<dt>Precio</dt><dd>${esc(f.price)} (${T.travellers.length === 2 ? 'los 2' : 'total'})</dd></dl></details></div>`;
}
function hotelCard(h) {
  return `<div class="card" id="r-${h.id}"><div class="row sp"><h2>🛏️ ${esc(h.name)}</h2><span class="chip ok">Confirmado</span></div>
    <p class="sm mut" style="margin:0">${esc(h.area)} · ${fday(h.from)} → ${fday(h.to)} · ${h.nights} noches</p>
    <dl class="kv"><dt>Nº reserva</dt><dd>${esc(h.ref)} ${copyBtn(h.ref)}</dd>${h.pin ? `<dt>PIN ${esc(h.booking || '')}</dt><dd>${esc(h.pin)} ${copyBtn(h.pin)}</dd>` : ''}<dt>Dirección</dt><dd>${esc(h.address)}</dd>
    <dt>Check-in</dt><dd>${esc(h.checkin)}</dd><dt>Check-out</dt><dd>${esc(h.checkout)}</dd>${h.dryer ? `<dt>Secador</dt><dd>${esc(h.dryer)}</dd>` : ''}</dl>
    <div class="btns">${ext(gm.dir(h.address), '🧭 Cómo llegar', 'btn sm')}${h.phone ? `<a class="btn sm ghost" href="${tel(h.phone)}">📞 ${fmtPhone(h.phone)}</a>` : ''}<button class="btn sm ghost" data-taxi="${h.id}">🚕 Para el taxi</button>${h.photos ? ext(h.photos, '📷 Fotos') : ''}</div>
    <details class="more"><summary>Más datos: habitación, pago, cancelación, notas</summary>
    <dl class="kv"><dt>Reservado en</dt><dd>${esc(h.booking)}</dd><dt>Habitación</dt><dd>${esc(h.room)}</dd><dt>Pago</dt><dd>${esc(h.price)}</dd><dt>Cancelar</dt><dd>${esc(h.cancel)}</dd></dl>
    <ul class="plain sm">${(h.notes || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></details></div>`;
}
function trainCard() {
  const r = TR;
  return `<div class="card" id="r-${esc(r.id)}"><div class="row sp"><h2>🚄 ${fday(r.date)}</h2><span class="chip ok">Confirmado</span></div>
    <div class="row sp"><div><div class="xs mut">Localizador ${esc(r.operator || '')}</div><div class="code">${esc(r.id)}</div></div>${copyBtn(r.id)}</div>
    ${trainLeg(r)}
    <dl class="kv">${r.fare ? `<dt>Tarifa</dt><dd>${esc(r.fare)}</dd>` : ''}${r.seats ? `<dt>Plazas</dt><dd>${esc(r.seats)}</dd>` : ''}${DOG && r.dog ? `<dt>${esc(DOG)}</dt><dd>${esc(r.dog)}</dd>` : ''}${r.price ? `<dt>Precio</dt><dd>${esc(r.price)}</dd>` : ''}</dl>
    ${r.note ? `<p class="sm" style="margin:4px 0">${esc(r.note)}</p>` : ''}
    <div class="btns">${(window._docs || []).filter(d => d.leg === trainKind).map(d => `<button class="btn sm" data-open="${d.id}">🎫 ${esc(d.name)}</button>`).join('')}${r.phone ? `<a class="btn sm ghost" href="${tel(r.phone)}">📞 ${esc(r.operator || 'Llamar')}</a>` : ''}${ext(gm.dir(trainStation), '🧭 Estación')}</div></div>`;
}
views.reservas = async () => {
  if (!T.flights?.length && !T.hotels?.length && !T.train) return emptyView();
  const seq = viewSeq;
  window._docs = (await allDocs()).docs;
  if (seq !== viewSeq) return;
  const f = T.fare;
  const all = [...T.flights.map(x => ({ at: x.legs[0].dep, id: x.id, chip: `✈️ ${fday(x.date).split(' ').slice(1).join(' ')}`, html: () => flightCard(x) })),
    ...T.hotels.map(h => ({ at: h.arrive, id: h.id, chip: `🛏️ ${esc(T.cities[h.city]?.name || h.name)}`, html: () => hotelCard(h) })),
    ...(TR ? [{ at: TR.dep, id: TR.id, chip: `🚄 ${esc(trainKind)}`, html: trainCard }] : [])].sort((a, b) => a.at < b.at ? -1 : 1);
  $('#view').innerHTML = `<div class="chips idx">${all.map(r => `<a class="chipbtn" href="#reservas" data-jump="r-${esc(r.id)}">${r.chip}</a>`).join('')}${f ? '<a class="chipbtn" href="#reservas" data-jump="r-fare">🧳 Equipaje</a>' : ''}</div>` +
    all.map(r => r.html()).join('') +
    (f ? `<details class="card" id="r-fare"><summary><h2>🧳 Equipaje y tarifa ${esc(f.airline || '')}</h2></summary><p class="sm mut" style="margin:6px 0 0">${esc(f.name)}</p>
    <ul class="plain sm">${(f.incl || []).map(x => `<li>✅ ${esc(x)}</li>`).join('')}${(f.excl || []).map(x => `<li>❌ ${esc(x)}</li>`).join('')}${(f.rules || []).map(x => `<li>ℹ️ ${esc(x)}</li>`).join('')}</ul>
    ${f.phone ? `<a class="btn sm ghost" href="${tel(f.phone)}">📞 ${esc(f.airline || 'Llamar')} ${fmtPhone(f.phone)}</a>` : ''}</details>` : '');
};

// ---------- documentos ----------
const DOC_CATS = [...T.travellers, ...(DOG ? [DOG] : []), 'Billetes', 'Otros'];
const EXT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/heic': 'heic', 'image/webp': 'webp', 'image/gif': 'gif' };
const preDocs = () => (T.docs || []).map(d => ({ ...d, pre: true, leg: d.leg || '', thumbUrl: d.thumb || d.file.replace(/\.(\w+)$/, '-th.$1') }));
const loadBlob = async d => { if (!d.blob) { const r = await fetch(d.file); if (!r.ok) throw new Error('doc'); d.blob = await r.blob(); } return d; };
const allDocs = async () => { const own = await db.all().catch(() => null); return { docs: [...preDocs(), ...(own || [])], err: !own }; };
const docFile = d => new File([d.blob], `${d.name}.${EXT[d.type] || 'bin'}`, { type: d.type });
const legOptions = () => [['', 'Ninguno'], ...allLegs().map(l => [l.no, `${l.no} · ${fday(l.dep.slice(0, 10))} ${l.from}→${l.to}`]), ...(TR ? [[trainKind, `${trainTitle} · ${fday(TR.date)}`]] : [])];
let pdfjsP = null;
const pdfjs = () => pdfjsP ??= import('./vendor/pdfjs/pdf.min.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.js', location.href).href; return m; });
async function makeThumb(file) {
  try {
    let src;
    if (file.type.startsWith('image/')) src = await createImageBitmap(file);
    else if (file.type === 'application/pdf') {
      const lib = await pdfjs(), pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
      try {
        const pg = await pdf.getPage(1), vp = pg.getViewport({ scale: 240 / pg.getViewport({ scale: 1 }).width });
        src = document.createElement('canvas'); src.width = vp.width; src.height = vp.height;
        await pg.render({ canvasContext: src.getContext('2d'), viewport: vp }).promise;
      } finally { pdf.destroy(); }
    } else return null;
    const s = Math.min(1, 240 / Math.max(src.width, src.height)), c = document.createElement('canvas');
    c.width = Math.round(src.width * s); c.height = Math.round(src.height * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
  } catch { return null; }
}
views.docs = async () => {
  const seq = viewSeq;
  const { docs, err } = await allDocs();
  if (seq !== viewSeq) return;
  window._docs = docs;
  const by = c => docs.filter(d => d.cat === c).sort((a, b) => (b.pre ? 1 : 0) - (a.pre ? 1 : 0) || a.name.localeCompare(b.name));
  const legName = Object.fromEntries(legOptions());
  const warnIOS = isIOS && !standalone ? `<div class="card warnbox"><b>Ojo en iPhone:</b> lo que guardes aquí desde Safari no aparece en la app instalada (y al revés). Instala primero la app (Compartir → Añadir a pantalla de inicio) y guarda los documentos desde ella.</div>` : '';
  $('#view').innerHTML = warnIOS + (err ? `<div class="card warnbox"><b>No se pudieron leer los documentos.</b> No se han borrado: cierra la app del todo y vuelve a abrirla.</div>` : '') +
    `<details class="card" ${docs.length ? '' : 'open'}><summary><h2>➕ Guardar un documento</h2></summary>
    <p class="sm mut" style="margin:6px 0">Foto o PDF. Se guarda <b>solo en este móvil</b>: funciona sin conexión y no se sube a ningún sitio. Consejo: la tarjeta de embarque, mejor como captura de pantalla.</p>
    <label class="f" for="dcat">Es de…</label><select id="dcat">${DOC_CATS.map(c => `<option>${esc(c)}</option>`).join('')}</select>
    <label class="f" for="dname">Nombre</label><input id="dname" type="text" placeholder="Ej.: Pasaporte, Embarque ${esc(T.travellers[0] || '')}">
    <label class="f" for="dleg">¿Es para un vuelo o el tren?</label><select id="dleg">${legOptions().map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>
    <div class="btns"><label class="btn wide"><input id="dfile" type="file" accept="image/*,application/pdf" hidden>📎 Elegir foto o PDF</label></div></details>` +
    DOC_CATS.map(c => { const l = by(c); return l.length ? `<div class="card"><h2>${DOG && c === DOG ? '🐕 ' : ''}${esc(c)}</h2>${l.map(d => `<div class="doc">
      <button class="th" data-open="${d.id}" aria-label="Ver ${esc(d.name)}">${d.pre ? `<img alt="" src="${d.thumbUrl}">` : d.thumb ? `<img alt="" data-thumb="${d.id}">` : d.type.startsWith('image/') ? '🖼️' : '📄'}</button>
      <button class="grow docname" data-open="${d.id}"><b>${esc(d.name)}</b><span class="xs mut">${d.pre ? 'Ya incluido en la app · ' : ''}${d.leg ? esc(legName[d.leg] || d.leg) + ' · ' : ''}${d.size > 1048576 ? (d.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(d.size / 1024)) + ' KB'}</span></button>
      ${d.pre ? '' : `<button class="iconbtn" data-del="${d.id}" aria-label="Borrar ${esc(d.name)}">🗑️</button>`}</div>`).join('')}</div>` : ''; }).join('') +
    (docs.some(d => !d.pre) ? `<div class="btns center"><button class="btn ghost" id="shareall">📤 Pasar al otro móvil los que guardaste tú</button></div>` : `<p class="empty">${docs.length ? 'Añadid aquí las tarjetas de embarque cuando las tengáis.' : `Guardad aquí pasaportes, DNI${DOG ? `, papeles de ${esc(DOG)}` : ''} y tarjetas de embarque, en cada móvil.`}</p>`);
  docs.filter(d => d.pre).forEach(d => loadBlob(d).catch(() => { }));
  $$('[data-thumb]').forEach(img => { const d = docs.find(x => x.id === img.dataset.thumb); const u = URL.createObjectURL(d.thumb); img.src = u; img.onload = () => URL.revokeObjectURL(u); });
  $('#dfile').onchange = async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const type = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : /\.(jpe?g|png|heic|webp)$/i.test(file.name) ? 'image/jpeg' : 'application/octet-stream');
    toast('Guardando…');
    const doc = { id: crypto.randomUUID?.() || String(Date.now()), name: $('#dname').value.trim() || file.name.replace(/\.[^.]+$/, ''), cat: $('#dcat').value, leg: $('#dleg').value, type, size: file.size, blob: file, added: Date.now() };
    doc.thumb = await makeThumb(file);
    try { await db.put(doc); navigator.storage?.persist?.(); toast('Guardado ✓'); }
    catch (er) { toast(er?.name === 'QuotaExceededError' ? 'No hay espacio en el móvil' : 'No se pudo guardar. Prueba otra vez.'); }
    if (location.hash.startsWith('#docs')) views.docs();
  };
  $('#shareall')?.addEventListener('click', () => {
    const own = docs.filter(d => !d.pre), files = own.map(docFile).filter(f => navigator.canShare?.({ files: [f] }));
    if (!files.length) return toast('Este navegador no deja compartir archivos');
    navigator.share({ files, title: 'Documentos del viaje' }).catch(() => { });
    if (files.length < own.length) toast(`${own.length - files.length} no se pueden compartir: pásalos a mano`);
  });
};
async function openDoc(id) {
  let d = (window._docs || []).find(x => x.id === id);
  if (!d) { window._docs = (await allDocs()).docs; d = window._docs.find(x => x.id === id); }
  if (!d) return toast('No se encuentra el documento');
  try { await loadBlob(d); } catch { return toast('No se pudo abrir: ábrelo una vez con conexión'); }
  const file = docFile(d);
  const share = navigator.canShare?.({ files: [file] });
  const shareBtn = share ? `<button class="btn ghost" data-share="${d.id}">📤 ${d.type === 'application/pdf' ? 'Abrir en otra app / compartir' : 'Compartir'}</button>` : '';
  if (d.type.startsWith('image/')) {
    const url = URL.createObjectURL(d.blob); sheetUrls.push(url);
    openSheet(`<h2 tabindex="-1" data-awake>${esc(d.name)}</h2><img class="viewer-img" src="${url}" alt="${esc(d.name)}"><div class="btns">${shareBtn}</div>`, { full: true, awake: true });
  } else if (d.type === 'application/pdf') {
    openSheet(`<h2 tabindex="-1" data-awake>${esc(d.name)}</h2><div class="pdf" id="pdfv"><p class="mut sm">Abriendo PDF…</p></div><div class="btns">${shareBtn}</div>`, { full: true, awake: true });
    const box = $('#pdfv'), w = box.clientWidth || 360, dpr = Math.min(devicePixelRatio || 1, 2);
    let pdf = null;
    try {
      const lib = await pdfjs(), data = await d.blob.arrayBuffer();
      if (!box.isConnected) return;
      pdf = await lib.getDocument({ data }).promise;
      box.innerHTML = '';
      for (let i = 1; i <= pdf.numPages && box.isConnected; i++) {
        const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: w * dpr / pg.getViewport({ scale: 1 }).width });
        const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; box.append(c);
        await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      }
    } catch { if (box.isConnected) box.innerHTML = '<p class="sm">No se pudo mostrar el PDF aquí. Usa «Abrir en otra app».</p>'; }
    finally { pdf?.destroy(); }
  } else openSheet(`<h2 tabindex="-1">${esc(d.name)}</h2><p>Este archivo no se puede ver aquí.</p><div class="btns">${shareBtn}</div>`);
}

// ---------- más ----------
views.mas = (sub) => {
  if (sub && subviews[sub]) return subviews[sub]();
  $('#view').innerHTML = `<input id="q" type="search" aria-label="Buscar en el viaje" placeholder="🔍 Buscar en todo el viaje (ej.: museo, farmacia, PIN)" autocomplete="off"><div id="qres"></div>
    <div id="menus"><h3 class="grp">Urgente</h3><div class="card menu">
    ${SOS ? `<a href="#mas/sos"><span>🩸</span>SOS ${esc(SOS)} (ficha médica)</a>` : ''}
    <a href="#mas/contactos"><span>📞</span>Contactos y emergencias</a>
    <a href="#mas/problemas"><span>⚠️</span>Si algo sale mal (vuelo, pérdida…)</a></div>
    <h3 class="grp">En ruta</h3><div class="card menu">
    <a href="#mas/transporte"><span>🚌</span>Transporte: aeropuertos y hoteles</a>
    ${DOG ? `<a href="#mas/perro"><span>🐕</span>${esc(DOG)}: dónde entra y frases</a>` : ''}
    <a href="#mas/frases"><span>💬</span>Frases útiles</a>
    ${T.tides ? `<a href="#mas/aguaalta"><span>🌊</span>Agua alta${T.cities[T.tides.city] ? ' en ' + esc(T.cities[T.tides.city].name) : ''}</a>` : ''}
    <a href="#mas/tiempo"><span>🌦️</span>Tiempo de todo el viaje</a></div>
    <h3 class="grp">Organizar</h3><div class="card menu">
    <a href="#mas/checklist"><span>✅</span>Checklist y maleta</a>
    <a href="#mas/gastos"><span>💶</span>Gastos</a>
    <a href="#mas/calendario"><span>⏰</span>Alarmas en el calendario</a>
    <a href="#mas/enlaces"><span>🔗</span>Enlaces útiles</a>
    <a href="#mas/ajustes"><span>⚙️</span>Ajustes y copia de seguridad</a></div></div>
    <p class="xs mut center">Trip Kit · app ${window.APP_VERSION} · datos ${esc(T.updated)}</p><p class="xs mut center" id="offl"></p>`;
  offlineStatus().then(t => { const el = $('#offl'); if (el) el.textContent = t; });
  $('#q').addEventListener('input', e => { const q = e.target.value; $('#menus').hidden = q.trim().length > 1; $('#qres').innerHTML = searchHtml(q); });
};
// Búsqueda en todos los datos del viaje
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function searchHtml(q) {
  q = norm(q.trim()); if (q.length < 2) return '';
  const R = [], hit = (...xs) => xs.some(x => norm(x).includes(q));
  allItems().forEach(it => hit(it.title, it.text, it.place, it.wait) && R.push([`${ICON[it.type]} ${it.title}`, `${fday(it.date)} · ${it.t}`, `#plan/${it.date}`]));
  T.hotels.forEach(h => hit(h.name, h.address, h.ref, h.room, h.cancel, h.dryer, 'hotel pin secador', ...h.notes) && R.push([`🛏️ ${h.name}`, `${h.area} · reserva y PIN`, '#reservas']));
  T.flights.forEach(f => hit(f.id, f.note, 'vuelo localizador billete', T.fare?.airline, ...f.legs.flatMap(l => [l.no, l.fromName, l.toName, l.from, l.to])) && R.push([`✈️ Vuelo ${f.id}`, f.legs.map(l => `${l.no} ${l.from}→${l.to}`).join(' · '), '#reservas']));
  TR && hit(TR.id, TR.from, TR.to, TR.no, TR.operator, 'tren') && R.push([`🚄 ${trainTitle}`, `${fday(TR.date)} · ${hm(TR.dep)}`, '#reservas']);
  T.contacts.forEach(c => hit(c.name, c.note, c.group, c.phone) && R.push([`📞 ${c.name}`, `${c.group}${c.phone ? ' · ' + fmtPhone(c.phone) : ''}`, '#mas/contactos']));
  T.phrases.filter(p => DOG || !p.dog).forEach(p => hit(...LANGS.map(([k]) => p[k]), p.es) && R.push([`💬 ${p.es}`, 'Frase', '#mas/frases']));
  DOG && (T.dogRules || []).forEach(r => hit(r.where, r.text, 'perro ' + DOG) && R.push([`🐕 ${r.where}`, r.text, '#mas/perro']));
  T.transport.forEach(t => hit(t.title, t.main, t.tip, ...t.alt) && R.push([`🚌 ${t.title}`, t.when, '#mas/transporte']));
  (T.docs || []).forEach(d => hit(d.name, d.cat, 'documento') && R.push([`🪪 ${d.name}`, d.cat, '#docs']));
  T.checklist.forEach(c => hit(c.text) && R.push([`✅ ${c.text}`, c.group, '#mas/checklist']));
  (T.ifWrong || []).forEach(x => hit(x) && R.push(['⚠️ Si algo sale mal', x.replace(/<[^>]+>/g, '').slice(0, 90), '#mas/problemas']));
  return R.length ? `<div class="card menu res">${R.slice(0, 40).map(([t, s, h]) => `<a href="${h}"><div class="grow"><div>${esc(t)}</div><div class="xs mut" style="font-weight:500">${esc(s)}</div></div></a>`).join('')}</div>` : '<p class="empty">Nada con esa palabra.</p>';
}
async function offlineStatus() {
  try { const keys = await caches.keys(), c = keys.find(k => k.startsWith('tripkit-')), cc = c && await caches.open(c), ok = cc && (await Promise.all(['app.js', 'data.js', 'vendor/pdfjs/pdf.worker.min.js'].map(u => cc.match(u)))).every(Boolean); return navigator.serviceWorker?.controller && ok ? '✓ Lista para usar sin conexión' : 'Aún no está guardada para usar sin conexión: ábrela una vez con internet.'; } catch { return ''; }
}
// Idiomas de las frases: los que aparecen en T.phrases además del español (es = idioma de la app).
const FLAG = { it: '🇮🇹', fr: '🇫🇷', en: '🇬🇧', es: '🇪🇸', de: '🇩🇪', pt: '🇵🇹', nl: '🇳🇱', ca: '🏳️', el: '🇬🇷', hr: '🇭🇷' };
const LANGS = [...new Set(T.phrases.flatMap(p => Object.keys(p)))].filter(k => /^[a-z]{2}$/.test(k) && k !== 'es').map(k => [k, `${FLAG[k] || ''} ${k.toUpperCase()}`.trim()]);
let lang = store.get('lang', null); if (!LANGS.some(([k]) => k === lang)) lang = LANGS[0]?.[0] || 'es';
function phraseList(list) {
  return `<div class="lang">${LANGS.map(([k, l]) => `<button data-lang="${k}" aria-pressed="${lang === k}">${l}</button>`).join('')}</div>` +
    list.map(p => { const i = T.phrases.indexOf(p); return `<div class="phrase"><div class="xs mut">${esc(p.es)}</div><div class="t">${esc(p[lang])}</div><div class="btns" style="margin-top:4px"><button class="btn sm ghost" data-big="${i}">Mostrar grande</button><button class="btn sm ghost" data-say="${i}">🔊 Escuchar</button></div></div>`; }).join('');
}
// Audios grabados opcionales (p. ej. ElevenLabs), solo si T.audio es true: audio/<idioma>/p<n>.mp3
// (frases, mismo índice que T.phrases) y audio/<idioma>/sos.mp3 (las frases SOS seguidas).
// El service worker los guarda al oírlos la primera vez. Si falta un archivo, lee la voz del navegador.
const REC = T.audio ? LANGS.map(([k]) => k) : [];
const player = new Audio(); player.preload = 'none';
function stopAudio() { player.onerror = null; player.pause(); window.speechSynthesis?.cancel(); }
function playRec(file, fallbackText, l) {
  stopAudio();
  if (!REC.includes(l)) return say(fallbackText, l);
  player.src = `audio/${l}/${file}.mp3`;
  player.onerror = () => { player.onerror = null; say(fallbackText, l); };
  player.play().catch(e => { if (e?.name !== 'AbortError' && player.onerror) { player.onerror = null; say(fallbackText, l); } });
}
const playSos = l => playRec('sos', (T.sos || []).map(p => p[l]).join(' '), l);
function say(text, l) {
  if (!('speechSynthesis' in window)) return toast('Este móvil no puede leer en voz alta');
  const code = { it: 'it-IT', fr: 'fr-FR', en: 'en-GB', es: 'es-ES', de: 'de-DE', pt: 'pt-PT', nl: 'nl-NL' }[l] || l;
  const voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith(code.slice(0, 2)));
  const u = new SpeechSynthesisUtterance(text); u.lang = code; if (voice) u.voice = voice; u.rate = 0.9;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
  if (!voice && speechSynthesis.getVoices().length) toast('No hay voz en ese idioma: usa «Mostrar grande»');
  else if (isIOS) toast('Si no suena, quita el modo silencio');
}
'speechSynthesis' in window && speechSynthesis.getVoices();

// Turnos para visitas donde el perro quizá no entra (items con turns: true)
let turnTimer = null;
function openTurns(key) {
  const it = allItems().find(i => i.key === key); if (!it) return;
  const body = () => {
    const s = store.get('turn', null);
    if (!s || s.key !== key) return `<p class="sm">Uno entra y el otro espera fuera con ${esc(DOG)}. Luego cambiáis.</p>
      ${it.wait ? `<p class="sm"><b>Dónde esperar:</b> ${esc(it.wait)}</p>` : ''}
      <div class="btns">${T.travellers.map(p => `<button class="btn" data-turn-start="${esc(p)}">Entra ${esc(p)}</button>`).join('')}</div>`;
    const min = Math.floor((Date.now() - s.t) / 60e3);
    return `<div class="big-show" style="font-size:44px">${esc(s.who)} dentro<br><span class="mut" style="font-size:28px">${min} min</span></div>
      <div class="btns center">${others(s.who).map(p => `<button class="btn" data-turn-start="${esc(p)}">Cambio: entra ${esc(p)}</button>`).join('')}<button class="btn ghost" data-turn-end>Terminar</button></div>`;
  };
  openSheet(`<h2 tabindex="-1">⏱️ ${esc(it.title)}</h2><div id="turnbody">${body()}</div>`);
  clearInterval(turnTimer); turnTimer = setInterval(() => { const b = $('#turnbody'); if (b) b.innerHTML = body(); }, 30e3);
  sheet.dataset.turnKey = key;
}

const subviews = {
  sos() {
    if (!SOS) { $('#title').textContent = 'SOS'; $('#view').innerHTML = '<p class="empty">No hay ficha SOS en este viaje (falta sosPerson o sos en data.js).</p>'; return; }
    $('#title').textContent = 'SOS ' + SOS;
    const l = stage().lang, notes = store.get('sos', '');
    $('#view').innerHTML = `<div class="card sos"><div class="lang">${[...LANGS, ['es', `${FLAG.es} ES`]].map(([k, f]) => `<button data-sos="${k}" aria-pressed="${k === l}">${f}</button>`).join('')}</div>
      <div id="sostext">${sosText(l)}</div><div class="btns"><button class="btn" id="sossay">🔊 Escuchar</button><button class="btn ghost" id="sosfull">⛶ Pantalla completa</button></div></div>
      <div class="btns" style="margin-bottom:12px"><a class="btn wide urgent" href="tel:112">🆘 Llamar al 112</a></div>
      <div class="card"><h2>Notas médicas (solo en este móvil)</h2><p class="xs mut">Medicación, dosis, alergias, teléfono de contacto… Se guarda solo aquí y se enseña debajo de la ficha.</p>
      <textarea id="sosnotes" aria-label="Notas médicas de ${esc(SOS)}" rows="4" placeholder="Ej.: insulina X, alérgica a…, contacto ${esc(others(SOS)[0] || '')} +34…">${esc(notes)}</textarea>
      <div class="btns"><button class="btn sm" id="sossave">Guardar</button></div></div>`;
    $('#sossay').onclick = () => playSos($('[data-sos][aria-pressed=true]')?.dataset.sos || l);
    $('#sosfull').onclick = () => { const k = $('[data-sos][aria-pressed=true]')?.dataset.sos || l; openSheet(`<div tabindex="-1" data-awake>${sosText(k)}</div><div class="btns"><button class="btn" data-say-sos="${k}">🔊 Escuchar</button><a class="btn wide urgent" href="tel:112">🆘 112</a></div>`, { full: true, awake: true }); };
    $('#sossave').onclick = () => { store.set('sos', $('#sosnotes').value.trim()); toast('Guardado'); subviews.sos(); };
  },
  perro() {
    if (!DOG) { location.hash = '#mas'; return; }
    $('#title').textContent = DOG;
    $('#view').innerHTML = `<div class="card"><h2>¿Puede entrar?</h2><ul class="list">${(T.dogRules || []).map(r => `<li><span class="chip ${r.ok === 'sí' ? 'ok' : 'warn'}">${r.ok === 'sí' ? 'Sí' : '¿?'}</span><div class="grow"><b>${esc(r.where)}</b><div class="sm mut">${esc(r.text)}</div></div></li>`).join('')}</ul></div>
      ${T.security?.length ? `<div class="card"><h2>🛂 En el control del aeropuerto</h2>${securityHtml()}</div>` : ''}
      ${T.dogCarry?.length ? `<div class="card"><h2>Llevar siempre</h2><ul class="plain sm">${T.dogCarry.map(x => `<li>${esc(x)}</li>`).join('')}</ul><a class="btn sm" href="#docs">Ver documentos</a></div>` : ''}
      ${dogPhrases().length ? `<div class="card"><h2>Frases</h2>${phraseList(dogPhrases())}</div>` : ''}`;
  },
  transporte() {
    $('#title').textContent = 'Transporte';
    $('#view').innerHTML = T.transport.map(t => `<div class="card"><div class="row sp wrap"><h2>${esc(t.title)}</h2><span class="mut sm">${esc(t.when)}</span></div>
      <p class="sm" style="margin:6px 0"><b>Mejor opción:</b> ${esc(t.main)}</p>${t.alt.map(a => `<p class="sm mut" style="margin:4px 0">• ${esc(a)}</p>`).join('')}
      ${t.tip ? `<p class="sm warnbox" style="margin:8px 0 0">💡 ${esc(t.tip)}</p>` : ''}
      <div class="btns">${t.to ? ext(gm.dir(t.to), '🧭 Cómo llegar', 'btn sm') : ''}${t.taxi ? `<button class="btn sm ghost" data-taxito="${esc(t.taxi)}" data-taxilang="${t.lang || 'en'}">🚕 Enseñar al taxista</button>` : ''}${t.link ? ext(t.link, '🌐 Web') : ''}</div></div>`).join('');
  },
  aguaalta() {
    $('#title').textContent = 'Agua alta';
    const A = T.tides, mine = store.get('tide', '');
    if (!A) { location.hash = '#mas'; return; }
    $('#view').innerHTML = `<div class="card"><h2>¿Qué es?</h2><p class="sm">${esc(A.intro)}</p><ul class="list">${A.levels.map(([cm, t]) => `<li><span class="chip ${parseInt(cm) >= 110 ? 'warn' : ''}">${esc(cm)}</span><div class="grow sm">${esc(t)}</div></li>`).join('')}</ul></div>
      <div class="card"><h2>Consejos</h2><ul class="plain sm">${A.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="card"><h2>Previsión</h2><p class="sm mut">Mirarla los días antes de llegar. Apúntala aquí para tenerla sin conexión.</p>
      <textarea id="tide" aria-label="Mis notas de agua alta" rows="2" placeholder="Ej.: 16 dic: +95 cm a las 9:40">${esc(mine)}</textarea><div class="btns"><button class="btn sm" id="tidesave">Guardar</button>${ext(A.link, '🌐 Centro Maree')}</div></div>`;
    $('#tidesave').onclick = () => { store.set('tide', $('#tide').value.trim()); toast('Guardado'); };
  },
  frases() { $('#title').textContent = 'Frases'; $('#view').innerHTML = `<div class="card">${phraseList(T.phrases.filter(p => DOG || !p.dog))}</div>`; },
  gastos() {
    $('#title').textContent = 'Gastos';
    const ex = cleanGastos(store.get('gastos', [])), P = T.travellers;
    const paid = Object.fromEntries(P.map(p => [p, 0])); let total = 0;
    ex.forEach(e => { paid[e.who] += e.amt; total += e.amt; });
    const share = total / P.length, diff = paid[P[0]] - share;
    const bal = P.length === 2
      ? (Math.abs(diff) < 0.01 ? 'Estáis en paz.' : `${esc(diff > 0 ? P[1] : P[0])} debe <b>${eur(Math.abs(diff))}</b> a ${esc(diff > 0 ? P[0] : P[1])}.`)
      : P.map(p => { const d = paid[p] - share; return Math.abs(d) < 0.01 ? `${esc(p)}: en paz` : `${esc(p)}: ${d > 0 ? 'le deben' : 'debe'} ${eur(Math.abs(d))}`; }).join(' · ');
    const last = store.get('gwho', P[0]);
    $('#view').innerHTML = `<div class="card hero"><div class="mut sm">Gastado en el viaje</div><div class="big">${eur(total)}</div><div class="sm">${P.map(p => `${esc(p)}: ${eur(paid[p])}`).join(' · ')}</div><div class="sm" style="margin-top:6px">${bal}</div></div>
      <div class="card"><h2>Añadir gasto</h2><div class="grid2"><div><label class="f" for="gamt">Importe €</label><input id="gamt" type="text" inputmode="decimal" placeholder="0,00" autocomplete="off"></div>
      <div><label class="f" for="gwho">Pagó</label><select id="gwho">${P.map(p => `<option ${p === last ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div></div>
      <label class="f" for="gwhat">Concepto</label><input id="gwhat" type="text" placeholder="Ej.: cena, taxi, museo">
      <div class="chips">${['☕ Café', '🍝 Comida', '🚇 Transporte', '🎟️ Entradas', '🛒 Súper'].map(c => `<button class="chipbtn" data-gq="${c}">${c}</button>`).join('')}</div>
      <div class="btns"><button class="btn wide" id="gadd">Añadir</button></div></div>
      <div class="card"><h2>Lista</h2>${ex.length ? `<ul class="list">${ex.slice().reverse().map(e => `<li><div class="grow"><b>${esc(e.what || 'Gasto')}</b><div class="xs mut">${fday(e.date)} · pagó ${esc(e.who)}</div></div><b>${eur(e.amt)}</b><button class="iconbtn" data-gdel="${e.id}" aria-label="Borrar">✕</button></li>`).join('')}</ul>` : '<p class="empty">Sin gastos todavía.</p>'}
      <p class="xs mut">${T.expensesNote ? esc(T.expensesNote) + ' ' : ''}Los gastos se guardan en este móvil: pásalos al otro en Ajustes.</p></div>`;
    $('#gadd').onclick = () => {
      const amt = parseAmount($('#gamt').value); if (!(amt > 0 && amt < 1e5)) return toast('Importe no válido (ej.: 12,50)');
      store.set('gwho', $('#gwho').value);
      const all = store.get('gastos', []); all.push({ id: Date.now(), amt: Math.round(amt * 100) / 100, who: $('#gwho').value, what: $('#gwhat').value.trim(), date: ymd(now()) });
      store.set('gastos', all); toast('Añadido'); subviews.gastos();
    };
  },
  checklist() {
    $('#title').textContent = 'Checklist';
    const st = store.get('chk', {}), groups = [...new Set(T.checklist.map(c => c.group))];
    $('#view').innerHTML = groups.map(g => { const l = T.checklist.filter(c => c.group === g), done = l.filter(c => st[c.id]).length;
      return `<div class="card"><div class="row sp"><h2>${g}</h2><span class="chip">${done}/${l.length}</span></div>${l.map(c => `<label class="chk ${st[c.id] ? 'done' : ''}"><input type="checkbox" data-chk="${c.id}" ${st[c.id] ? 'checked' : ''}><span>${esc(c.text)}${c.due ? ` <span class="xs mut">(antes de ${fday(c.due.slice(0, 10))} ${hm(c.due)})</span>` : ''}</span></label>`).join('')}</div>`; }).join('') +
      '<p class="xs mut center">Cada móvil guarda su checklist. Para juntarlas: Ajustes → Exportar / Importar.</p>';
  },
  async tiempo() {
    $('#title').textContent = 'Tiempo';
    const order = (T.cityOrder || Object.keys(T.cities)).filter(k => T.cities[k]);
    $('#view').innerHTML = order.map(k => `<div class="card"><h2>${T.cities[k].name}</h2><div id="wx-${k}">Cargando…</div></div>`).join('') + '<p class="xs mut">Previsión de Open-Meteo. Se guarda para verla sin conexión.</p>';
    await Promise.all(order.map(async k => { const w = await weather(k), el = $('#wx-' + k); if (el) el.innerHTML = wxDays(w, T.cities[k].from, T.cities[k].to); }));
  },
  contactos() {
    $('#title').textContent = 'Contactos';
    const here = stage().contacts || stage().where, groups = [...new Set(T.contacts.map(c => c.group))];
    const w = g => g === here ? 0 : g === 'Siempre' ? 1 : 2;
    groups.sort((a, b) => w(a) - w(b));
    const telify = s => esc(s).replace(/(\+?\d[\d ]{6,}\d)/g, m => `<a href="tel:${m.replace(/ /g, '')}">${m}</a>`);
    $('#view').innerHTML = `<a class="btn wide ghost" href="#mas/problemas" style="margin-bottom:12px">⚠️ Si algo sale mal: qué hacer</a>` + groups.map((g, i) => `<details class="card" ${w(g) < 2 ? 'open' : ''}><summary><h2>${esc(g)} <span class="xs mut">(${T.contacts.filter(c => c.group === g).length})</span></h2></summary><ul class="list">${T.contacts.filter(c => c.group === g).map(c => `<li><div class="grow"><b>${esc(c.name)}</b>${c.note ? `<div class="sm mut">${telify(c.note)}</div>` : ''}<div class="sm mut">${c.phone ? fmtPhone(c.phone) : esc(c.email || '')}</div></div>${c.phone ? `<a class="btn sm ${c.urgent ? 'urgent' : 'ghost'}" href="${tel(c.phone)}">Llamar</a>` : c.email ? `<a class="btn sm ghost" href="mailto:${esc(c.email)}">Email</a>` : ''}${c.place ? ext(gm.dir(c.place), '🧭') : ''}</li>`).join('')}</ul></details>`).join('');
  },
  problemas() {
    $('#title').textContent = 'Si algo sale mal';
    $('#view').innerHTML = `<div class="card"><ul class="plain">${T.ifWrong.map(x => `<li style="margin:8px 0">${x}</li>`).join('')}</ul></div>
      <div class="btns"><a class="btn ghost" href="#mas/contactos">📞 Contactos</a><a class="btn urgent" href="tel:112">🆘 112</a></div>`;
  },
  calendario() {
    $('#title').textContent = 'Alarmas';
    $('#view').innerHTML = `<div class="card"><h2>⏰ Avisos en el calendario del móvil</h2>
      <p class="sm">La app no puede despertaros, pero el calendario sí, aunque no haya conexión. Este archivo mete en vuestro calendario los momentos clave con aviso: taxis de madrugada, cuándo abre cada check-in, salir al aeropuerto, el tren…</p>
      <div class="btns"><a class="btn wide" href="calendario.ics" target="_blank" rel="noopener">📅 Añadir al calendario</a></div>
      <p class="xs mut"><b>iPhone:</b> toca el botón y luego «Añadir todo». <b>Android:</b> se descarga; ábrelo desde Descargas con la app de calendario. Si no lo abre, importadlo en calendar.google.com desde el ordenador (Configuración → Importar). Hacedlo en los dos móviles.</p></div>
      <div class="card"><h2>Avisos que trae</h2><ul class="list">${T.alarms.map(a => `<li><div class="grow"><b>${esc(a.title)}</b><div class="xs mut">${fday(a.at.slice(0, 10))} · ${hm(a.at)} · aviso ${a.before ? a.before + ' min antes' : 'a esa hora'}</div></div></li>`).join('')}</ul></div>`;
  },
  enlaces() { $('#title').textContent = 'Enlaces'; $('#view').innerHTML = `<div class="card menu">${T.links.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener"><span>🔗</span>${esc(l.name)}</a>`).join('')}</div>`; },
  async ajustes() {
    $('#title').textContent = 'Ajustes';
    const m = mapsApp();
    let quota = '';
    try { const e = await navigator.storage.estimate(); quota = `Usado: ${(e.usage / 1048576).toFixed(1)} MB.`; const p = await navigator.storage.persisted?.(); quota += p ? ' Guardado protegido ✓' : ''; } catch { }
    $('#view').innerHTML = `<div class="card"><h2>Mapas</h2><p class="sm mut">Con qué app abrir «Cómo llegar».</p>
      <div class="lang"><button data-maps="google" aria-pressed="${m === 'google'}">Google Maps</button><button data-maps="apple" aria-pressed="${m === 'apple'}">Apple Maps</button></div></div>
      <div class="card"><h2>Pasar gastos y checklist al otro móvil</h2><p class="sm mut">Exporta aquí, mándate el archivo (WhatsApp, AirDrop…) y en el otro móvil pulsa Importar. Se juntan, no se borra nada.</p>
      <div class="btns"><button class="btn" id="exp">Exportar</button><label class="btn ghost"><input id="imp" type="file" accept=".json,application/json,text/plain" hidden>Importar</label></div></div>
      <div class="card"><h2>Documentos</h2><p class="sm mut">Se guardan solo en este móvil. Para pasarlos al otro: Docs → «Pasar todos al otro móvil». ${quota}</p></div>
      <div class="card"><h2>Estado</h2><p class="sm" id="offl2">…</p><p class="xs mut">App ${window.APP_VERSION} · datos ${esc(T.updated)}</p><button class="btn sm ghost" id="reload">Buscar actualización</button></div>`;
    offlineStatus().then(t => { const el = $('#offl2'); if (el) el.textContent = t; });
    $('#reload').onclick = async () => { try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch { return toast('Sin conexión: prueba luego'); } location.reload(); };
    $('#exp').onclick = async () => {
      const data = JSON.stringify({ app: 'tripkit', gastos: store.get('gastos', []), chk: store.get('chk', {}) });
      const file = new File([data], 'viaje-copia.json', { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch(() => { });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    };
    $('#imp').onchange = async e => {
      try {
        const f = e.target.files[0]; e.target.value = ''; const j = JSON.parse(await f.text());
        const mine = cleanGastos(store.get('gastos', [])), ids = new Set(mine.map(x => x.id)), add = cleanGastos(j.gastos || []).filter(x => !ids.has(x.id));
        store.set('gastos', [...mine, ...add].sort((a, b) => a.id - b.id));
        const chk = store.get('chk', {}); for (const [k, v] of Object.entries(j.chk || {})) if (v === true && T.checklist.some(c => c.id === k)) chk[k] = true;
        store.set('chk', chk); toast(`Importado: ${add.length} gastos nuevos`);
      } catch { toast('Archivo no válido'); }
    };
  }
};
function parseAmount(v) {
  let t = String(v).replace(/[\s€]/g, '');
  if (/,/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56 → 1234.56
  return /^\d+(\.\d{1,2})?$/.test(t) ? parseFloat(t) : NaN;
}
const eur = x => x.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
function cleanGastos(list) {
  return (Array.isArray(list) ? list : []).filter(e => e && Number.isFinite(e.amt) && e.amt > 0 && T.travellers.includes(e.who) && Number.isFinite(+e.id) && /^\d{4}-\d{2}-\d{2}$/.test(e.date))
    .map(e => ({ id: +e.id, amt: +e.amt, who: e.who, what: String(e.what || '').slice(0, 80), date: e.date }));
}
function sosText(l) {
  const notes = store.get('sos', '');
  return `<div class="sos-big">${(T.sos || []).map(p => `<p>${esc(p[l])}</p>`).join('')}</div>${notes ? `<div class="sos-notes">${esc(notes)}</div>` : ''}`;
}
function securityHtml() { return `<ul class="plain sm">${(T.security || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; }

// ---------- eventos globales ----------
const bigPhrase = (p, l, extra = '') => openSheet(`<div class="big-show" tabindex="-1" data-awake>${esc(p[l])}</div>${l === 'es' ? '' : `<p class="mut center">${esc(p.es)}</p>`}<div class="btns center"><button class="btn" data-say="${T.phrases.indexOf(p)}" data-say-lang="${l}">🔊 Escuchar</button></div>${extra}`, { full: true, awake: true });
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-copy]'); if (!t) return;
  const ds = t.dataset;
  if (ds.copy) return copy(ds.copy);
  if (ds.day) return location.hash = '#plan/' + ds.day;
  if (ds.ref) {
    const f = flightById(ds.ref), h = T.hotels.find(x => x.id === ds.ref);
    return openSheet(f ? flightCard(f) : h ? hotelCard(h) : TR && ds.ref === TR.id ? trainCard() : '');
  }
  if (ds.open) return openDoc(ds.open);
  if (ds.del) {
    const d = (window._docs || []).find(x => x.id === ds.del);
    if (d && confirm(`¿Borrar «${d.name}» de este móvil?`)) db.del(ds.del).then(views.docs).catch(() => toast('No se pudo borrar'));
    return;
  }
  if (ds.share) { const d = window._docs.find(x => x.id === ds.share); return navigator.share({ files: [docFile(d)] }).catch(() => { }); }
  if (ds.lang) { lang = ds.lang; store.set('lang', lang); return route(); }
  if (ds.maps) { store.set('maps', ds.maps); return subviews.ajustes(); }
  if (ds.sos) { $$('[data-sos]').forEach(b => b.setAttribute('aria-pressed', b === t)); $('#sostext').innerHTML = sosText(ds.sos); return; }
  if (ds.forcelang) return dogSheet(ds.forcelang);
  if (ds.big != null) return bigPhrase(T.phrases[+ds.big], lang);
  if (ds.showDog != null) return dogSheet(stage().lang);
  if (ds.cert != null) {
    const docs = window._docs || preDocs(), c = docs.find(d => d.id === 'pre-cert') || docs.find(d => d.cat === DOG && /certific/i.test(d.name)) || docs.find(d => d.cat === DOG);
    if (c) return openDoc(c.id);
    sheet.close(); location.hash = '#docs'; return toast(`Guarda aquí el certificado de ${DOG}`);
  }
  if (ds.say != null) { const i = +ds.say, l = ds.sayLang || lang; return playRec(`p${i}`, T.phrases[i][l] || T.phrases[i].es, l); }
  if (ds.saySos) return playSos(ds.saySos);
  if (ds.taxi) { const h = T.hotels.find(x => x.id === ds.taxi); return taxiSheet(h.address, h.name, stage(D(h.arrive)).lang); }
  if (ds.taxito) return taxiSheet(ds.taxito, '', ds.taxilang);
  if (ds.sheet === 'security') return openSheet(`<h2 tabindex="-1">🛂 Control${DOG ? ' con ' + esc(DOG) : ''}</h2>${securityHtml()}${DOG && dogPhrases().length ? `<div class="btns"><button class="btn ghost" data-show-dog>🐕 Frase ${esc(DOG)}</button></div>` : ''}`);
  if (ds.turns) return openTurns(ds.turns);
  if (ds.turnStart) { store.set('turn', { key: sheet.dataset.turnKey, who: ds.turnStart, t: Date.now() }); return openTurns(sheet.dataset.turnKey); }
  if (ds.turnEnd != null) { store.set('turn', null); return sheet.close(); }
  if (ds.gq) { $('#gwhat').value = ds.gq.replace(/^\S+\s/, ''); return $('#gamt').focus(); }
  if (ds.gdel) {
    const all = store.get('gastos', []), gone = all.find(x => x.id === +ds.gdel);
    store.set('gastos', all.filter(x => x.id !== +ds.gdel)); subviews.gastos();
    return toast('Gasto borrado', { label: 'Deshacer', fn: () => { store.set('gastos', [...store.get('gastos', []), gone].sort((a, b) => a.id - b.id)); subviews.gastos(); } });
  }
});
// Frase grande del perro: la primera frase con dog: true y, debajo, la que tenga extra: true.
function dogSheet(l) {
  const dp = dogPhrases(); if (!dp.length) return;
  const p2 = dp.find(p => p.extra && p !== dp[0]), i2 = T.phrases.indexOf(p2);
  const alt = p2 ? `<p class="center" style="font-size:22px;font-weight:700">${esc(p2[l] || p2.es)}</p><div class="btns center"><button class="btn sm ghost" data-say="${i2}" data-say-lang="${l}">🔊 Escuchar esta</button></div>` : '';
  bigPhrase(dp[0], dp[0][l] ? l : 'es', `${alt}<div class="btns center">${[...LANGS, ['es', `${FLAG.es} ES`]].map(([k, f]) => `<button class="btn sm ${k === l ? '' : 'ghost'}" data-forcelang="${k}">${f}</button>`).join('')}<button class="btn" data-cert>📄 Ver certificado</button></div>`);
}
function taxiSheet(address, name, l) {
  const pre = T.toHere[l] || T.toHere.en;
  openSheet(`<p class="center mut" style="font-size:22px;margin:8px 0">${esc(pre)}</p><div class="big-show" tabindex="-1" style="font-size:min(9vw,44px)" data-awake>${name ? esc(name) + '<br>' : ''}${esc(address)}</div>`, { full: true, awake: true });
}
document.addEventListener('change', e => {
  const c = e.target.closest('[data-chk]'); if (!c) return;
  const st = store.get('chk', {}); st[c.dataset.chk] = c.checked; store.set('chk', st);
  c.closest('.chk')?.classList.toggle('done', c.checked);
});

// ---------- router ----------
const TITLES = { hoy: 'Hoy', plan: 'Plan', reservas: 'Reservas', docs: 'Documentos', mas: 'Más' };
function route() {
  viewSeq++; stopAudio();
  const [tab = 'hoy', arg] = location.hash.slice(1).split('/');
  const v = views[tab] ? tab : 'hoy';
  $('#title').textContent = TITLES[v];
  $('#back').hidden = !(v === 'mas' && arg && subviews[arg]);
  $$('.tabs a').forEach(a => a.dataset.tab === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (sheet.open) sheet.close();
  views[v](arg); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
document.addEventListener('click', e => { const j = e.target.closest('[data-jump]'); if (!j) return; e.preventDefault(); document.getElementById(j.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
const net = () => { $('#net').hidden = navigator.onLine; };
addEventListener('online', net); addEventListener('offline', net);
document.title = T.title || document.title;
net(); route();
// Hoy: actualizar la cuenta atrás cada minuto y repintar solo si cambia lo que toca.
let liveCard = null;
function tick() {
  if (!(location.hash || '#hoy').startsWith('#hoy') || sheet.open) return;
  const cd = $('#countdown'); if (cd) cd.textContent = countdown();
  if ($('#view').dataset.sig !== sigHoy()) return views.hoy();
  // con tarjeta de vuelo o tren solo se actualiza esa tarjeta (el resto, como el tiempo, se queda)
  const card = $('#view .airport'); if (card && liveCard) card.outerHTML = liveCard();
}
setInterval(tick, 60e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => r.update?.()).catch(() => { });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !hadController) return; reloaded = true;
    toast('App actualizada', { label: 'Recargar', fn: () => location.reload() });
  });
}
