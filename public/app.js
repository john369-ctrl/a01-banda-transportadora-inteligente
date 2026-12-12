const serie = { vel: [], temp: [], amp: [], t: [] };
let arrastrando = false;
let toastTimer = 0;

const $ = (id) => document.getElementById(id);

function toast(texto) {
  const el = $("toast");
  el.textContent = texto;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

async function post(ruta, cuerpo) {
  const respuesta = await fetch(ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo || {}),
  });
  if (!respuesta.ok) throw new Error(await respuesta.text());
  return respuesta.json();
}

async function comando(comandoNombre, valor, aviso) {
  await post("/api/cmd", { comando: comandoNombre, valor });
  toast(aviso || `Downlink ${comandoNombre} = ${valor}`);
}

function pintar(estado) {
  window.__a01 = estado;
  const t = estado.telemetry;
  $("badge-online").textContent = estado.online ? "En línea" : "Sin comunicación";
  $("badge-online").className = "pill " + (estado.online ? "ok" : "bad");
  $("reloj").textContent = new Date().toLocaleTimeString("es-EC", { hour12: false });

  if (!t) return;
  $("badge-modo").textContent = t.modo_operacion === "manual" ? "MANUAL" : "AUTO";
  $("device-label").textContent = t.deviceId || "esp32-banda-01";
  $("vel-real").textContent = Number(t.velocidad_real).toFixed(1);
  $("vel-set").textContent = Number(t.setpoint_velocidad).toFixed(0);
  $("temp").textContent = Number(t.temp_motor).toFixed(1);
  $("corriente").textContent = Number(t.corriente_motor).toFixed(2);
  $("peso").textContent = t.presencia_objeto ? Number(t.peso_pieza).toFixed(0) : "—";
  $("ppm").textContent = Number(estado.ppm || 0).toFixed(1);
  $("n-ok").textContent = t.conteo_piezas;
  $("n-nok").textContent = t.conteo_rechazos;

  const tempEl = $("temp").parentElement;
  tempEl.className = "kpi" + (t.temp_motor >= 70 ? " bad" : t.temp_motor >= 60 ? " warn" : "");
  const ampEl = $("corriente").parentElement;
  ampEl.className = "kpi" + (t.corriente_motor >= 2.8 ? " bad" : "");
  const pesoEl = $("peso").parentElement;
  const fuera = t.presencia_objeto && (t.peso_pieza < 350 || t.peso_pieza > 650);
  pesoEl.className = "kpi" + (fuera ? " bad" : t.presencia_objeto ? " good" : "");

  $("motor-vis").classList.toggle("on", t.estado_motor === 1 && t.emergencia !== 1);
  animarBanda(Number(t.velocidad_real) || 0);
  $("paddle").classList.toggle("on", t.estado_desviador === 1);
  $("line").classList.toggle("estop", t.emergencia === 1);
  $("mimic") && $("line").parentElement.classList.toggle("estop", t.emergencia === 1);

  const caja = $("box");
  if (t.pos_pieza >= 0) {
    caja.classList.add("show");
    caja.style.left = `${Math.max(4, Math.min(96, t.pos_pieza))}%`;
    caja.classList.toggle("bad", t.peso_pieza > 0 && (t.peso_pieza < 350 || t.peso_pieza > 650));
    $("box-w").textContent = t.presencia_objeto ? `${Math.round(t.peso_pieza)} g` : "";
  } else {
    caja.classList.remove("show");
  }

  $("btn-motor").textContent = t.estado_motor === 1 ? "Paro" : "Marcha";
  $("btn-motor").classList.toggle("off", t.estado_motor !== 1);
  $("btn-motor").disabled = t.emergencia === 1;
  $("btn-auto").classList.toggle("on", t.modo_operacion !== "manual");
  $("btn-manual").classList.toggle("on", t.modo_operacion === "manual");
  if (!arrastrando) {
    $("rango-vel").value = t.setpoint_velocidad;
    $("slider-val").textContent = `${t.setpoint_velocidad} %`;
  }

  const lista = $("alarmas");
  const firmaAlarmas = (estado.alarmas || []).map((alarma) => alarma.mensaje).join("|") || "vacio";
  if (lista.dataset.firma !== firmaAlarmas) {
    lista.dataset.firma = firmaAlarmas;
    lista.innerHTML = "";
    if (!estado.alarmas || estado.alarmas.length === 0) {
      lista.innerHTML = '<li class="vacio">Sin alarmas activas</li>';
    } else {
      for (const alarma of estado.alarmas) {
        const li = document.createElement("li");
        li.textContent = alarma.mensaje;
        lista.appendChild(li);
      }
    }
  }

  const log = $("cmd-log");
  const firmaCmd = (estado.comandos || []).map((cmd) => `${cmd.ts}|${cmd.payload}`).join("|");
  if (log.dataset.firma !== firmaCmd) {
    log.dataset.firma = firmaCmd;
    log.innerHTML = "";
    for (const cmd of estado.comandos || []) {
      const li = document.createElement("li");
      li.className = "down";
      const hora = new Date(cmd.ts).toLocaleTimeString("es-EC", { hour12: false });
      li.textContent = `${hora}  ${cmd.origen}  →  ${cmd.topico.split("/").slice(-2).join("/")} = ${cmd.payload}`;
      log.appendChild(li);
    }
  }

  serie.vel.push(Number(t.velocidad_real));
  serie.temp.push(Number(t.temp_motor));
  serie.amp.push(Number(t.corriente_motor) * 10);
  const maxPuntos = 120;
  if (serie.vel.length > maxPuntos) {
    serie.vel.shift();
    serie.temp.shift();
    serie.amp.shift();
  }
  dibujar();
}

function dibujar() {
  const canvas = $("tendencia");
  const anchoCss = canvas.clientWidth;
  const altoCss = canvas.clientHeight;
  if (!anchoCss || !altoCss) return;
  const dpr = window.devicePixelRatio || 1;
  const pxAncho = Math.floor(anchoCss * dpr);
  const pxAlto = Math.floor(altoCss * dpr);
  if (canvas.width !== pxAncho || canvas.height !== pxAlto) {
    canvas.width = pxAncho;
    canvas.height = pxAlto;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, anchoCss, altoCss);
  ctx.strokeStyle = "#243444";
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = 16 + ((altoCss - 28) * i) / 3;
    ctx.beginPath();
    ctx.moveTo(36, y);
    ctx.lineTo(anchoCss - 8, y);
    ctx.stroke();
  }
  trazo(ctx, serie.vel, "#1fce8a", anchoCss, altoCss, 100);
  trazo(ctx, serie.temp, "#f0a202", anchoCss, altoCss, 100);
  trazo(ctx, serie.amp, "#49c2ff", anchoCss, altoCss, 40);
}

function trazo(ctx, datos, color, ancho, alto, maximo) {
  if (datos.length < 2) return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  datos.forEach((valor, i) => {
    const x = 36 + ((ancho - 48) * i) / (datos.length - 1);
    const y = 12 + (alto - 28) * (1 - Math.max(0, Math.min(maximo, valor)) / maximo);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function animarBanda(velocidad) {
  const belt = $("belt");
  const corre = velocidad > 1;
  if (belt.classList.contains("run") !== corre) belt.classList.toggle("run", corre);
  if (!corre) return;
  const animacion = belt.getAnimations()[0];
  if (!animacion) return;
  const tasa = Math.max(0.4, Math.min(3.2, velocidad / 45));
  if (Math.abs(animacion.playbackRate - tasa) > 0.08) animacion.playbackRate = tasa;
}

function conectar() {
  const protocolo = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${protocolo}://${location.host}/ws`);
  ws.onmessage = (evento) => pintar(JSON.parse(evento.data));
  ws.onclose = () => setTimeout(conectar, 1000);
}

$("btn-motor").onclick = () => {
  const encendido = window.__a01 && window.__a01.telemetry && window.__a01.telemetry.estado_motor === 1;
  comando("motor", encendido ? 0 : 1);
};
$("btn-emergencia").onclick = () => comando("emergencia", 1, "Downlink emergencia = 1 · motor y consigna a 0");
$("btn-reponer").onclick = () => comando("emergencia", 0, "Emergencia repuesta. La marcha sigue en paro.");
$("btn-auto").onclick = () => comando("modo", "auto");
$("btn-manual").onclick = () => comando("modo", "manual");
$("btn-ack").onclick = async () => { await post("/api/ack"); toast("Alarmas reconocidas"); };
$("btn-reset").onclick = () => comando("reset_conteo", 1, "Downlink reset_conteo = 1");
$("rango-vel").addEventListener("pointerdown", () => { arrastrando = true; });
$("rango-vel").addEventListener("input", () => { $("slider-val").textContent = `${$("rango-vel").value} %`; });
$("rango-vel").addEventListener("change", () => {
  arrastrando = false;
  comando("velocidad", Number($("rango-vel").value), `Downlink cmd/velocidad = ${$("rango-vel").value}`);
});

async function simular(falla, texto) {
  await post("/api/simular", { falla });
  toast(texto);
}
$("btn-peso").onclick = () => simular("peso_alto", "Siguiente pieza forzada a 820 g");
$("btn-atasco").onclick = () => simular("atasco", "Falla inyectada: atasco");
$("btn-sobrecarga").onclick = () => simular("sobrecarga", "Falla inyectada: sobrecarga");
$("btn-sobretemp").onclick = () => simular("sobretemp", "Falla inyectada: sobretemperatura");
$("btn-corte").onclick = () => simular("desconexion", "Corte de enlace del gemelo durante 12 s");
$("btn-normal").onclick = () => simular("normal", "Gemelo en condición normal");

fetch("/api/historial?limit=120")
  .then((r) => r.json())
  .then((filas) => {
    for (const fila of filas) {
      serie.vel.push(fila.velocidad_real);
      serie.temp.push(fila.temp_motor);
      serie.amp.push(fila.corriente_motor * 10);
    }
    dibujar();
  })
  .catch(() => {});

window.addEventListener("resize", dibujar);
conectar();
