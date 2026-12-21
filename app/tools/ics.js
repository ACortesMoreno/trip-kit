// Genera calendario.ics a partir de data.js. Uso: node tools/ics.js
const fs = require('fs'), path = require('path');
global.window = {}; require(path.join(__dirname, '..', 'data.js'));
const T = window.TRIP;
// Horas de data.js = zona fija del viaje (T.tzOffset, por defecto +01:00) → UTC
const TZ = T.tzOffset || '+01:00';
const utc = s => { const d = new Date(s + ':00' + TZ); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
const plus = (s, m) => new Date(new Date(s + ':00Z').getTime() + m * 60e3).toISOString().slice(0, 16); // suma minutos a una hora local
const escT = t => String(t).replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
const fold = l => { const out = []; while (Buffer.byteLength(l) > 74) { let n = 74; while (Buffer.byteLength(l.slice(0, n)) > 74 || /[\uD800-\uDBFF]/.test(l[n - 1])) n--; out.push(l.slice(0, n)); l = ' ' + l.slice(n); } out.push(l); return out.join('\r\n'); };
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const ev = (a, i) => [
  'BEGIN:VEVENT', `UID:tripkit-${a.at.replace(/\D/g, '')}-${a.title.normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').slice(0, 24).toLowerCase()}@tripkit`, `DTSTAMP:${stamp}`,
  `DTSTART:${utc(a.at)}`, `DTEND:${utc(a.end || plus(a.at, 15))}`,
  `SUMMARY:${escT(a.title)}`, a.place ? `LOCATION:${escT(a.place)}` : null,
  'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escT(a.title)}`, `TRIGGER:-PT${a.before || 0}M`, 'END:VALARM',
  'END:VEVENT'
].filter(Boolean);
const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//tripkit//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escT(T.title || 'Viaje')}`, ...T.alarms.flatMap(ev), 'END:VCALENDAR'];
fs.writeFileSync(path.join(__dirname, '..', 'calendario.ics'), lines.map(fold).join('\r\n') + '\r\n');
console.log('calendario.ics:', T.alarms.length, 'avisos');
