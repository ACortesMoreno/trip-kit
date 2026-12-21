// Datos del viaje: la única fuente de verdad de la app.
// Plantilla vacía: el agente la rellena en la fase 3 (ver phases/3-itinerary.md).
// Cada clave está explicada en app/README.md. Horas en hora local del viaje: 'AAAA-MM-DDTHH:MM'.
window.TRIP = {
  title: 'Mi viaje',
  start: '2099-01-01T09:00',   // salida
  end: '2099-01-03T21:00',     // vuelta
  travellers: [],              // ['Ana', 'Luis']
  // dog: 'Nombre',            // solo si viaja un perro: activa sus pantallas
  // sosPerson: 'Ana',         // para quién es la ficha médica SOS (necesita «sos»)
  audio: false,                // true si hay audios grabados en audio/; si no, voz del navegador
  tzOffset: '+01:00',          // zona horaria fija del viaje
  updated: '',                 // cambiar al editar: así se ve qué móvil tiene los datos al día

  // Etapas: idioma local y ciudad del tiempo hasta 'until'.
  // { until: '2099-01-03T12:00', lang: 'fr', wx: 'ciudad', where: 'Ciudad' }
  stages: [
    { until: '2199-01-01T00:00', lang: 'es', wx: null, where: 'Casa' }
  ],
  // { ciudad: { name: 'Ciudad', lat: 0, lon: 0, from: 'AAAA-MM-DD', to: 'AAAA-MM-DD' } }
  cities: {},
  docs: [],
  hotels: [],
  flights: [],
  fare: null,
  // train: { ... },           // opcional, un tren
  days: [],
  contacts: [],
  ifWrong: [],
  dogRules: [],
  dogCarry: [],
  security: [],
  transport: [],
  sos: [],
  toHere: {},
  phrases: [],
  expensesNote: '',
  checklist: [],
  alarms: [],
  links: []
};
