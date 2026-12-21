#!/bin/sh
# Tras editar la app o data.js: comprueba que todo carga, regenera el calendario
# y cambia la versión del service worker para que los móviles se actualicen.
set -e
cd "$(dirname "$0")/.."
node --check data.js
node -e 'global.window={};require("./data.js");const T=window.TRIP;if(!T||!T.days||!T.flights||!T.hotels||!T.stages)process.exit(1)' || { echo "data.js no carga bien: NO publicar"; exit 1; }
node --check app.js
node --check sw.js
node tools/ics.js
node tools/check-plan.js
# Todo lo de SHELL debe existir (si falta uno, la app no se instala sin conexión)
# y cada documento precargado (T.docs) debe estar en SHELL. Con T.audio, avisa si faltan audios.
node -e '
const fs=require("fs");global.window={};require("./data.js");const T=window.TRIP;
const sw=fs.readFileSync("sw.js","utf8");const shell=eval(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1]);
const bad=[];
shell.filter(u=>u!=="./").forEach(u=>{if(!fs.existsSync(u))bad.push("falta en disco: "+u)});
(T.docs||[]).forEach(d=>{if(!shell.includes(d.file))bad.push("doc fuera de SHELL: "+d.file)});
if(T.audio){const langs=[...new Set(T.phrases.flatMap(p=>Object.keys(p)))].filter(k=>/^[a-z]{2}$/.test(k)&&k!=="es");
  const miss=[];for(const l of langs){T.phrases.forEach((_,i)=>{const f=`audio/${l}/p${i}.mp3`;if(!fs.existsSync(f))miss.push(f)});if(!fs.existsSync(`audio/${l}/sos.mp3`))miss.push(`audio/${l}/sos.mp3`)}
  if(miss.length)console.warn("Aviso: faltan "+miss.length+" audios (se usará la voz del navegador), p. ej. "+miss[0])}
if(bad.length){console.error(bad.join("\n"));process.exit(1)}
' || { echo "Archivos sin conexión incompletos: NO publicar"; exit 1; }
v="tripkit-v2-$(date +%Y%m%d-%H%M%S)"
sed -i.bak "s/^const VERSION = '.*';/const VERSION = '$v';/" sw.js
sed -i.bak "s/^window.APP_VERSION = '\([0-9.]*\).*';/window.APP_VERSION = '\1 · $(date +%d%m-%H%M)';/" app.js
rm -f sw.js.bak app.js.bak
echo "OK · versión: $v"
