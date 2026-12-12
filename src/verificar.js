/** Prueba de extremo a extremo: uplink, downlink, reglas e historial. */
const fs = require("fs");
const path = require("path");

const base = process.env.A01_URL || "http://127.0.0.1:8080";

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(ruta, opciones) {
  const respuesta = await fetch(base + ruta, opciones);
  const texto = await respuesta.text();
  let cuerpo = null;
  try { cuerpo = texto ? JSON.parse(texto) : null; } catch (_) { cuerpo = texto; }
  if (!respuesta.ok) throw new Error(`${ruta} → ${respuesta.status} ${texto}`);
  return cuerpo;
}

async function hasta(descripcion, predicado, timeoutMs) {
  const inicio = Date.now();
  let ultimo = null;
  while (Date.now() - inicio < timeoutMs) {
    ultimo = await api("/api/estado");
    if (predicado(ultimo)) return ultimo;
    await esperar(300);
  }
  throw new Error(`Tiempo agotado esperando: ${descripcion}. Último estado: ${JSON.stringify(ultimo && ultimo.telemetry)}`);
}

function tiene(estado, codigo) {
  return (estado.alarmas || []).some((a) => a.codigo === codigo);
}

async function main() {
  const resultados = { inicio: new Date().toISOString() };
  await hasta("dispositivo en línea", (e) => e.online && e.telemetry, 15000);

  await api("/api/cmd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comando: "emergencia", valor: 0 }),
  });
  await api("/api/cmd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comando: "modo", valor: "auto" }),
  });
  await api("/api/cmd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comando: "velocidad", valor: 60 }),
  });
  await api("/api/cmd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comando: "motor", valor: 1 }),
  });

  const marcha = await hasta("velocidad real mayor a 20 %", (e) => e.telemetry && e.telemetry.velocidad_real > 20, 15000);
  resultados.marcha = {
    setpoint: marcha.telemetry.setpoint_velocidad,
    velocidad_real: marcha.telemetry.velocidad_real,
    temp_motor: marcha.telemetry.temp_motor,
    corriente_motor: marcha.telemetry.corriente_motor,
  };

  const conteoAntes = marcha.telemetry.conteo_rechazos;
  await api("/api/simular", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ falla: "peso_alto" }),
  });
  const rechazo = await hasta(
    "desviador por peso alto",
    (e) => e.telemetry && e.telemetry.estado_desviador === 1 && tiene(e, "calidad") && e.telemetry.peso_pieza >= 800,
    30000
  );
  const contado = await hasta(
    "conteo de rechazo",
    (e) => e.telemetry && e.telemetry.conteo_rechazos > conteoAntes,
    15000
  );
  resultados.rechazo = {
    peso: rechazo.telemetry.peso_pieza,
    desviador: rechazo.telemetry.estado_desviador,
    alarma: (rechazo.alarmas.find((a) => a.codigo === "calidad") || {}).mensaje || "",
    rechazos: contado.telemetry.conteo_rechazos,
    rechazosAntes: conteoAntes,
  };

  await api("/api/simular", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ falla: "atasco" }),
  });
  const tAtasco = Date.now();
  const atasco = await hasta("paro por atasco", (e) => tiene(e, "atasco") && e.telemetry.estado_motor === 0, 15000);
  resultados.atasco = {
    demora_s: Number(((Date.now() - tAtasco) / 1000).toFixed(1)),
    velocidad_real: atasco.telemetry.velocidad_real,
    presencia: atasco.telemetry.presencia_objeto,
    motor: atasco.telemetry.estado_motor,
    alarma: atasco.alarmas.find((a) => a.codigo === "atasco").mensaje,
  };

  await api("/api/simular", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ falla: "normal" }),
  });
  await api("/api/ack", { method: "POST" });
  await api("/api/cmd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comando: "velocidad", valor: 50 }),
  });
  await api("/api/cmd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comando: "motor", valor: 1 }),
  });
  await hasta("rearranque", (e) => e.telemetry.estado_motor === 1 && e.telemetry.velocidad_real > 10, 15000);

  await api("/api/simular", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ falla: "sobrecarga" }),
  });
  const sobrecarga = await hasta("paro por sobrecarga", (e) => tiene(e, "sobrecarga") && e.telemetry.estado_motor === 0, 12000);
  resultados.sobrecarga = {
    corriente: sobrecarga.telemetry.corriente_motor,
    motor: sobrecarga.telemetry.estado_motor,
    alarma: sobrecarga.alarmas.find((a) => a.codigo === "sobrecarga").mensaje,
  };

  await api("/api/simular", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ falla: "normal" }),
  });
  await api("/api/ack", { method: "POST" });

  await api("/api/simular", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ falla: "desconexion" }),
  });
  const corte = await hasta("alarma de comunicación", (e) => tiene(e, "comunicacion") && e.online === false, 15000);
  resultados.comunicacion = {
    online: corte.online,
    alarma: corte.alarmas.find((a) => a.codigo === "comunicacion").mensaje,
  };
  await hasta("reconexión del gemelo", (e) => e.online === true, 20000);

  const salud = await api("/api/salud");
  const historial = await api("/api/historial?limit=500");
  resultados.historial = {
    filasTelemetria: salud.filasTelemetria,
    filasAlarmas: salud.filasAlarmas,
    filasComandos: salud.filasComandos,
    muestra: historial.length,
  };
  resultados.fin = new Date().toISOString();
  resultados.ok = true;

  const dir = path.join(__dirname, "..", "resultados");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "prueba.json"), JSON.stringify(resultados, null, 2));
  console.log(JSON.stringify(resultados, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
