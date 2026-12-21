// Trip Telegram bot: forwards every message (text or photo) to Claude Code in
// non-interactive mode (`claude -p`), with the trip context in /work (CLAUDE.md + data.js).
// Read-only tools + web search; one resumed session per chat. No dependencies: Node 22.
// Replies are in Spanish; translate the strings below if you need another language.
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, readdir, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';

const TOKEN = process.env.TELEGRAM_TOKEN;
const PAIR_CODE = process.env.PAIR_CODE || '';
const MAX_USERS = Number(process.env.MAX_USERS || 2);
const MODEL = process.env.CLAUDE_MODEL || 'sonnet';
const DATA = process.env.DATA_DIR || '/data';
const WORK = process.env.WORK_DIR || '/work';
const API = `https://api.telegram.org/bot${TOKEN}`;
const FOTOS = join(DATA, 'fotos');
const STATE = join(DATA, 'state.json');
const TIMEOUT_MS = 240_000;

if (!TOKEN) { console.error('Falta TELEGRAM_TOKEN'); process.exit(1); }

let state = { users: {}, sessions: {}, offset: 0 };
try { state = { ...state, ...JSON.parse(await readFile(STATE, 'utf8')) }; } catch {}
const save = () => writeFile(STATE, JSON.stringify(state, null, 2));
await mkdir(FOTOS, { recursive: true });

async function tg(method, body) {
  const r = await fetch(`${API}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) console.error(`[tg] ${method}: ${j.description || r.status}`);
  return j.result;
}

async function send(chat_id, text) {
  text = (text || '').trim() || '(sin respuesta)';
  for (let i = 0; i < text.length; i += 4000) {
    const part = text.slice(i, i + 4000);
    // Intenta con Markdown simple; si Telegram lo rechaza, en texto plano.
    const ok = await tg('sendMessage', { chat_id, text: part, parse_mode: 'Markdown' });
    if (!ok) await tg('sendMessage', { chat_id, text: part });
  }
}

async function download(file_id) {
  const f = await tg('getFile', { file_id });
  if (!f?.file_path) throw new Error('getFile falló');
  const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.file_path}`);
  const ext = (f.file_path.split('.').pop() || 'jpg').toLowerCase();
  const path = join(FOTOS, `${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`);
  await writeFile(path, Buffer.from(await r.arrayBuffer()));
  return path;
}

function hora() {
  return new Date().toLocaleString('es-ES', { timeZone: process.env.TZ || 'Europe/Madrid', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function runClaude(prompt, sessionId) {
  return new Promise((resolve) => {
    const args = ['-p', prompt, '--output-format', 'json', '--model', MODEL,
      '--allowedTools', 'Read', 'Glob', 'Grep', 'WebSearch', 'WebFetch',
      '--disallowedTools', 'Bash', 'Edit', 'Write', 'NotebookEdit', 'Task', 'Agent'];
    if (sessionId) args.push('--resume', sessionId);
    const p = spawn('claude', args, { cwd: WORK, env: process.env });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const t = setTimeout(() => p.kill('SIGTERM'), TIMEOUT_MS);
    p.on('close', (code) => {
      clearTimeout(t);
      try {
        const j = JSON.parse(out);
        resolve({ text: j.result, session: j.session_id, error: j.is_error ? (j.result || 'error') : null });
      } catch {
        resolve({ text: null, session: null, error: (err || out || `salida ${code}`).slice(-500) });
      }
    });
  });
}

const queues = new Map(); // chat_id -> Promise (un mensaje a la vez por chat)

async function handle(msg) {
  const chat = msg.chat.id;
  const uid = String(msg.from.id);
  const name = msg.from.first_name || 'Alguien';
  const isGroup = msg.chat.type !== 'private';
  let text = (msg.text || msg.caption || '').trim();
  const mentioned = BOT_USER && new RegExp(`@${BOT_USER}\\b`, 'i').test(text);
  const replyToBot = msg.reply_to_message?.from?.username?.toLowerCase() === BOT_USER?.toLowerCase();
  if (BOT_USER) text = text.replace(new RegExp(`@${BOT_USER}\\b`, 'ig'), '').trim();
  text = text.replace(/^\/(\w+)@\w+/, '/$1');

  // Emparejar: "/start <código>" (máx. MAX_USERS personas).
  if (!state.users[uid]) {
    if (isGroup && !/^\/start\b/.test(text)) return; // en grupos, ignora a quien no está emparejado
    const code = text.replace(/^\/start\s*/, '').trim();
    if (PAIR_CODE && code === PAIR_CODE && Object.keys(state.users).length < MAX_USERS) {
      state.users[uid] = name; await save();
      console.log(`[pair] ${name} (${uid})`);
      return send(chat, `Hola ${name} 👋 Ya puedes escribirme o mandarme fotos sobre el viaje. /nuevo empieza una conversación desde cero.`);
    }
    console.log(`[deny] ${name} (${uid})`);
    return send(chat, 'Este bot es privado.');
  }

  if (text === '/nuevo' || text === '/start') {
    delete state.sessions[chat]; await save();
    return send(chat, 'Conversación nueva. ¿En qué os ayudo?');
  }
  if (isGroup && (text === '/silencio' || text === '/todo')) {
    state.quiet = state.quiet || {};
    state.quiet[chat] = text === '/silencio'; await save();
    return send(chat, state.quiet[chat]
      ? 'Vale: en este grupo solo respondo si me mencionáis (@' + BOT_USER + '), me respondéis a un mensaje o empezáis con «bot». /todo para volver a responder a todo.'
      : 'Vale: respondo a todos los mensajes del grupo. /silencio para que solo responda cuando me llaméis.');
  }
  if (isGroup && state.quiet?.[chat]) {
    const llamado = mentioned || replyToBot || /^bot\b[,:]?/i.test(text);
    if (!llamado) return;
    text = text.replace(/^bot\b[,:]?\s*/i, '');
  }

  // «mac: …» → no lo contesta el bot: lo deja en /data/inbox.jsonl para Claude en el Mac
  // (que gestiona el WhatsApp del hotel y responde por este mismo chat).
  if (/^mac\b\s*[:,]?/i.test(text)) {
    const body = text.replace(/^mac\b\s*[:,]?\s*/i, '');
    const line = JSON.stringify({ t: new Date().toISOString(), chat, who: state.users[uid] || name, text: body }) + '\n';
    await writeFile(join(DATA, 'inbox.jsonl'), line, { flag: 'a' });
    console.log(`[mac] ${state.users[uid] || name}: ${body.slice(0, 60)}`);
    return send(chat, '📨 Pasado a Claude del Mac.');
  }

  const fotos = [];
  try {
    if (msg.photo?.length) fotos.push(await download(msg.photo.at(-1).file_id));
    else if (msg.document && /^image\//.test(msg.document.mime_type || '')) fotos.push(await download(msg.document.file_id));
  } catch (e) { console.error('[foto]', e.message); }

  if (!text && !fotos.length) {
    return send(chat, 'De momento solo entiendo texto y fotos (los audios todavía no).');
  }

  const who = state.users[uid] || name;
  let prompt = `[${who} · ${hora()}]\n${text || '¿Qué ves en esta foto? Ayúdanos con lo que sea útil para el viaje.'}`;
  if (fotos.length) prompt += `\n\nFoto adjunta (léela con Read): ${fotos.join(', ')}`;

  await tg('sendChatAction', { chat_id: chat, action: 'typing' });
  const typing = setInterval(() => tg('sendChatAction', { chat_id: chat, action: 'typing' }), 4500);
  const t0 = Date.now();
  let r = await runClaude(prompt, state.sessions[chat]);
  if (r.error && state.sessions[chat]) {
    // La sesión guardada puede haberse perdido: reintenta sin ella.
    console.error('[claude] reintento sin sesión:', r.error);
    r = await runClaude(prompt, null);
  }
  clearInterval(typing);
  console.log(`[msg] ${who}: ${text.slice(0, 60)}${fotos.length ? ' +foto' : ''} → ${((Date.now() - t0) / 1000).toFixed(1)} s${r.error ? ' ERROR' : ''}`);
  if (r.session) { state.sessions[chat] = r.session; await save(); }
  if (r.error && !r.text) return send(chat, `⚠️ No he podido responder (${r.error.slice(0, 200)}). Prueba otra vez o /nuevo.`);
  return send(chat, r.text);
}

async function limpiarFotos() {
  // Borra fotos de más de 7 días.
  for (const f of await readdir(FOTOS).catch(() => [])) {
    const p = join(FOTOS, f);
    const s = await stat(p).catch(() => null);
    if (s && Date.now() - s.mtimeMs > 7 * 864e5) await unlink(p).catch(() => {});
  }
}
setInterval(limpiarFotos, 6 * 3600e3);

const me = await tg('getMe', {});
const BOT_USER = me?.username || '';
console.log(`Bot en marcha (modelo ${MODEL}, ${Object.keys(state.users).length} usuarios)`);
for (;;) {
  try {
    const ups = await tg('getUpdates', { offset: state.offset, timeout: 50, allowed_updates: ['message'] });
    for (const u of ups || []) {
      state.offset = u.update_id + 1; await save();
      const m = u.message;
      if (!m || !['private', 'group', 'supergroup'].includes(m.chat.type)) continue;
      const prev = queues.get(m.chat.id) || Promise.resolve();
      const next = prev.then(() => handle(m)).catch((e) => console.error('[handle]', e));
      queues.set(m.chat.id, next);
    }
  } catch (e) {
    console.error('[poll]', e.message);
    await new Promise((r) => setTimeout(r, 5000));
  }
}
