# Trip Kit ✈️

*[Read in English](README.md)*

Un kit para planear y vivir un viaje con un agente de IA, desde las primeras preguntas hasta cancelar
la última reserva. También sirve para viajar con perro de asistencia o con una condición médica.

- **Reglas para el agente, por fases** ([AGENTS.md](AGENTS.md), en inglés): preguntas de arranque, cómo encontrar
  la ruta más barata de verdad, cómo reservar sin perder nada, cómo verificar cada sitio, cómo mantener
  el plan al día durante el viaje y cómo cerrarlo. Sirven para Claude Code, Codex o cualquier agente que lea `AGENTS.md`.
- **Una app para el móvil** ([app/](app/)): una PWA sin conexión con itinerario, reservas, transporte, vista «hoy»
  con cuentas atrás, frases con voz, normas del perro en cada sitio, ficha médica SOS y documentos
  que nunca salen del teléfono. Sin compilación ni servidor propio: un `data.js` describe el viaje, y lo escribe el agente.
  La interfaz está en español.
- **Un asistente en el bolsillo:** un Proyecto de Claude (sin montar nada) o un bot de Telegram ([bot/](bot/)) con Claude Code en tu servidor.

## Empezar (sin servidor)
1. Clona el repo y ábrelo con tu agente (por ejemplo, `claude` en la carpeta).
2. Pídele: *«Vamos a planear un viaje. Empieza por la fase 0.»* El agente crea tu `travelers.md` a partir de
   `travelers.example.md`, te pregunta todo lo que necesita en un solo mensaje y avanza fase a fase.
3. Con el plan listo, rellena `app/data.js`. Publica la app en privado con Cloudflare Pages + Access y crea un Proyecto de Claude como asistente ([fase 4](phases/4-travel-tools.md)).

Para ver la app en local: `cd app && python3 -m http.server 8000` y abre `http://localhost:8000`.
Pondrá «Viaje sin planificar» hasta que el agente rellene `data.js`.

## Privacidad
`travelers.md`, `trips/`, `app/docs/` y `app/audio/` no se suben a git. `app/data.js` llevará
códigos de reserva: nunca en una web pública sin protección, y no lo subas si tu copia del repo es pública.
Lo que guardas en la app se queda en ese móvil.
