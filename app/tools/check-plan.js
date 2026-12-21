// Avisa de saltos largos entre paradas seguidas del plan (como ir a comer lejos y volver).
// Uso: node tools/check-plan.js  (lo llama release.sh; solo avisa, no bloquea).
global.window = {}; require('../data.js'); const T = window.TRIP;
const km = (a, b) => { const r = Math.PI / 180, dl = (b[0] - a[0]) * r, dg = (b[1] - a[1]) * r;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dg / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
let n = 0;
for (const d of T.days) {
  const p = d.items.filter(i => i.ll);
  for (let k = 1; k < p.length; k++) {
    const a = p[k - 1], b = p[k], dist = km(a.ll, b.ll);
    // Ida y vuelta: A→B lejos y luego B→C vuelve cerca de A.
    const back = k + 1 < p.length && dist > 1.5 && km(p[k + 1].ll, a.ll) < dist / 2;
    if (dist > 2.5 || back) { n++; console.log(`⚠️  ${d.date} ${a.t} ${a.title} → ${b.t} ${b.title}: ${dist.toFixed(1)} km${back ? ' y luego se vuelve atrás' : ''}`); }
  }
}
console.log(n ? `Plan: ${n} salto(s) largo(s); revisar que tengan transporte o sentido.` : 'Plan: sin saltos largos entre paradas.');
