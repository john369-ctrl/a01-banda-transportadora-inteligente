/**
 * Gemelo digital del ESP32.
 * Publica la misma telemetría y obedece los mismos tópicos que el firmware.
 * No evalúa las reglas de calidad ni de protección: eso lo hace la plataforma.
 */
const mqtt = require("mqtt");
const config = require("./config");

const mqttUrl = process.env.MQTT_URL || `mqtt://127.0.0.1:${config.mqttPort}`;

const dispositivo = {
  velocidadReal: 0,
  setpoint: 40,
  motor: 0,
  desviador: 0,
  emergencia: 0,
  modo: "auto",
  conteoPiezas: 0,
  conteoRechazos: 0,
  temp: 34,
  corriente: 0,
  presencia: 0,
  peso: 0,
  pos: -1,
  rssi: -64,
};

let pieza = null;
let odom = 0;
let proxima = 3;
let forzarPeso = 0;
let falla = null;
let client = null;
let silencioHasta = 0;

function aleatorio(min, max) {
  return min + Math.random() * (max - min);
}

let generacion = 0;

function conectar() {
  const propia = ++generacion;
  if (client) {
    client.removeAllListeners();
    try { client.end(true); } catch (_) { /* ya estaba cerrado */ }
  }
  client = mqtt.connect(mqttUrl, {
    username: "banda01",
    password: config.users.banda01,
    clientId: config.deviceId,
    reconnectPeriod: 0,
    connectTimeout: 5000,
  });
  client.on("connect", () => {
    console.log(`Gemelo ${config.deviceId} conectado a ${mqttUrl}`);
    client.subscribe(`${config.topicBase}/cmd/#`, { qos: 1 });
  });
  client.on("close", () => {
    if (propia !== generacion || Date.now() < silencioHasta) return;
    setTimeout(() => {
      if (propia !== generacion || Date.now() < silencioHasta) return;
      conectar();
    }, 1000);
  });
  client.on("message", (_topic, payload) => {
    const topic = _topic.toString();
    const valor = payload.toString();
    const comando = topic.split("/").pop();
    if (comando === "motor") dispositivo.motor = valor === "1" ? 1 : 0;
    if (comando === "velocidad") dispositivo.setpoint = Math.max(0, Math.min(100, Number(valor) || 0));
    if (comando === "desviador") dispositivo.desviador = valor === "1" ? 1 : 0;
    if (comando === "emergencia") {
      dispositivo.emergencia = valor === "1" ? 1 : 0;
      if (dispositivo.emergencia) {
        dispositivo.motor = 0;
        dispositivo.setpoint = 0;
      }
    }
    if (comando === "modo") {
      if (valor === "auto" || valor === "1") dispositivo.modo = "auto";
      if (valor === "manual" || valor === "0") dispositivo.modo = "manual";
    }
    if (comando === "reset_conteo") {
      dispositivo.conteoPiezas = 0;
      dispositivo.conteoRechazos = 0;
    }
    if (comando === "simular") aplicarFalla(valor);
  });
  client.on("error", (err) => console.error("Gemelo MQTT:", err.message));
}

function aplicarFalla(valor) {
  const porNumero = {
    0: "normal",
    1: "peso_alto",
    2: "atasco",
    3: "sobrecarga",
    4: "sobretemp",
    5: "desconexion",
  };
  valor = porNumero[valor] || valor;
  if (valor === "normal") {
    falla = null;
    silencioHasta = 0;
    if (!dispositivo.motor && pieza && pieza.pos >= 58 && pieza.pos <= 86) pieza = null;
    return;
  }
  if (valor === "peso_alto") {
    forzarPeso = 820;
    return;
  }
  if (valor === "peso_bajo") {
    forzarPeso = 210;
    return;
  }
  if (valor === "desconexion") {
    falla = "desconexion";
    silencioHasta = Date.now() + 12000;
    if (client) client.end(true);
    setTimeout(() => {
      if (falla === "desconexion") falla = null;
      conectar();
    }, 12000);
    return;
  }
  falla = valor;
}

function tick(dt) {
  const objetivo = dispositivo.emergencia || !dispositivo.motor || falla === "atasco" ? 0 : dispositivo.setpoint;
  dispositivo.velocidadReal += (objetivo - dispositivo.velocidadReal) * (1 - Math.exp(-1.6 * dt));
  if (Math.abs(dispositivo.velocidadReal) < 0.2) dispositivo.velocidadReal = 0;
  if (falla === "atasco") dispositivo.velocidadReal = 0;

  const ambiente = 32;
  const equilibrio = ambiente + (dispositivo.motor ? 6 : 0) + dispositivo.velocidadReal * 0.18;
  dispositivo.temp += (equilibrio - dispositivo.temp) * Math.min(1, 0.35 * dt);
  if (falla === "sobretemp") {
    dispositivo.temp += (86 - dispositivo.temp) * Math.min(1, 0.8 * dt);
  }

  dispositivo.corriente = dispositivo.motor ? 0.28 + dispositivo.velocidadReal * 0.013 : 0.02;
  if (falla === "sobrecarga") dispositivo.corriente += 2.7;
  if (falla === "atasco" && dispositivo.motor) dispositivo.corriente = 2.55;
  dispositivo.rssi = -63 + Math.round(Math.sin(Date.now() / 4000) * 3);

  if (falla !== "atasco") {
    odom += (dispositivo.velocidadReal / 100) * 8 * dt;
  }

  const puedeSoltar = dispositivo.motor && !dispositivo.emergencia && falla !== "atasco" && falla !== "desconexion";
  if (!pieza && puedeSoltar && odom >= proxima) {
    let peso;
    if (forzarPeso) {
      peso = forzarPeso;
      forzarPeso = 0;
    } else {
      peso = aleatorio(450, 590);
    }
    pieza = { pos: 0, peso: Math.round(peso), rechazada: false, contada: false };
    proxima = odom + aleatorio(16, 24);
  }

  if (pieza && falla !== "atasco") {
    pieza.pos += (dispositivo.velocidadReal / 100) * 8 * dt;
    if (dispositivo.desviador && pieza.pos >= 76) pieza.rechazada = true;
    if (pieza.pos >= 100 && !pieza.contada) {
      pieza.contada = true;
      if (pieza.rechazada) dispositivo.conteoRechazos += 1;
      else dispositivo.conteoPiezas += 1;
      pieza = null;
    }
  }

  if (falla === "atasco") {
    if (!pieza) pieza = { pos: 68, peso: 540, rechazada: false, contada: false };
    pieza.pos = 68;
    dispositivo.velocidadReal = 0;
  }

  const enSensor = pieza && pieza.pos >= 58 && pieza.pos <= 86;
  dispositivo.presencia = enSensor ? 1 : 0;
  dispositivo.peso = enSensor ? pieza.peso : 0;
  dispositivo.pos = pieza ? Math.max(0, Math.min(100, pieza.pos)) : -1;
}

function publicar() {
  if (!client || !client.connected || Date.now() < silencioHasta) return;
  const mensaje = {
    deviceId: config.deviceId,
    velocidad_real: Number(dispositivo.velocidadReal.toFixed(1)),
    setpoint_velocidad: dispositivo.setpoint,
    conteo_piezas: dispositivo.conteoPiezas,
    conteo_rechazos: dispositivo.conteoRechazos,
    peso_pieza: dispositivo.peso,
    presencia_objeto: dispositivo.presencia,
    temp_motor: Number(dispositivo.temp.toFixed(1)),
    corriente_motor: Number(dispositivo.corriente.toFixed(2)),
    estado_motor: dispositivo.motor,
    estado_desviador: dispositivo.desviador,
    emergencia: dispositivo.emergencia,
    modo_operacion: dispositivo.modo,
    pos_pieza: dispositivo.pos < 0 ? -1 : Number(dispositivo.pos.toFixed(1)),
    wifi_rssi: dispositivo.rssi,
  };
  client.publish(`${config.topicBase}/telemetria`, JSON.stringify(mensaje), { qos: 0 });
  const up = `${config.topicBase}/up`;
  for (const [clave, valor] of Object.entries(mensaje)) {
    if (clave === "deviceId" || clave === "modo_operacion") continue;
    client.publish(`${up}/${clave}`, String(valor), { qos: 0 });
  }
  client.publish(`${up}/modo_operacion`, mensaje.modo_operacion === "auto" ? "1" : "0", { qos: 0 });
  client.publish(`${up}/enlace`, "1", { qos: 0 });
}

conectar();
let anterior = Date.now();
setInterval(() => {
  const ahora = Date.now();
  const dt = Math.min(0.5, (ahora - anterior) / 1000);
  anterior = ahora;
  tick(dt);
  publicar();
}, config.telemetryMs);
