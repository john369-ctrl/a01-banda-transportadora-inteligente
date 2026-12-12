const http = require("http");
const path = require("path");
const net = require("net");
const express = require("express");
const mqtt = require("mqtt");
const { WebSocketServer } = require("ws");
const config = require("./config");
const { openDatabase } = require("./db");
const { createRules } = require("./rules");

const COMANDOS = new Set(["motor", "velocidad", "desviador", "emergencia", "modo", "reset_conteo"]);
const FALLAS = new Set(["normal", "atasco", "sobrecarga", "sobretemp", "desconexion", "peso_alto", "peso_bajo"]);

function permitido(user, accion, topic) {
  if (user === "plataforma") return topic.startsWith("a01/banda/");
  if (user === "banda01") {
    if (accion === "publish") {
      return topic === `${config.topicBase}/telemetria` || topic.startsWith(`${config.topicBase}/up/`);
    }
    return topic.startsWith(`${config.topicBase}/cmd`);
  }
  if (user === "hmi") {
    if (accion === "publish") return topic.startsWith(`${config.topicBase}/cmd/`);
    return topic.startsWith(`${config.topicBase}/`);
  }
  return false;
}

async function startBroker() {
  const { Aedes } = await import("aedes");
  const broker = await Aedes.createBroker({
    authenticate(client, username, password, done) {
      const user = username ? username.toString() : "";
      const pass = password ? password.toString() : "";
      if (config.users[user] && config.users[user] === pass) {
        client.user = user;
        done(null, true);
      } else {
        const error = new Error("Credenciales MQTT rechazadas");
        error.returnCode = 4;
        done(error, false);
      }
    },
    authorizePublish(client, packet, done) {
      if (client.user && permitido(client.user, "publish", packet.topic)) done(null);
      else done(new Error("ACL de publicación"));
    },
    authorizeSubscribe(client, sub, done) {
      if (client.user && permitido(client.user, "subscribe", sub.topic)) done(null, sub);
      else done(new Error("ACL de suscripción"));
    },
  });
  const server = net.createServer(broker.handle);
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.mqttPort, "0.0.0.0", () => {
      console.log(`Broker MQTT 3.1.1 en puerto ${config.mqttPort}`);
      resolve(server);
    });
  });
}

function clampVelocidad(valor) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, Math.round(n)));
}

async function main() {
  const db = await openDatabase(path.join(__dirname, "..", "data", "historial.sqlite"));
  if (process.env.MQTT_EMBEDDED !== "0") {
    await startBroker();
  }

  const app = express();
  app.use(express.json());

  const runtime = {
    online: false,
    lastSeen: 0,
    startedAt: Date.now(),
    telemetry: null,
    alarmas: [],
    comandos: [],
    ppm: 0,
    ventanaConteo: [],
    eventosCalidad: 0,
  };

  const sockets = new Set();

  function estado() {
    return {
      type: "estado",
      online: runtime.online,
      telemetry: runtime.telemetry,
      alarmas: runtime.alarmas,
      comandos: runtime.comandos.slice(0, 8),
      ppm: runtime.ppm,
      eventosCalidad: runtime.eventosCalidad,
      serverTs: Date.now(),
      topicos: {
        telemetria: `${config.topicBase}/telemetria`,
        comandos: `${config.topicBase}/cmd/#`,
      },
    };
  }

  function broadcast() {
    const payload = JSON.stringify(estado());
    for (const ws of sockets) {
      if (ws.readyState === 1) ws.send(payload);
    }
  }

  let client;

  function publishCmd(comando, valor, origen, retain = true) {
    const topic = `${config.topicBase}/cmd/${comando}`;
    const payload = String(valor);
    client.publish(topic, payload, { qos: 1, retain });
    const registro = { ts: Date.now(), origen, topico: topic, payload };
    runtime.comandos.unshift(registro);
    runtime.comandos = runtime.comandos.slice(0, 40);
    db.insertComando(registro);
    broadcast();
  }

  const rules = createRules({
    publish: (comando, valor, origen) => publishCmd(comando, valor, origen, true),
  });

  function aplicarAlarmas(lista) {
    for (const alarma of lista) {
      if (!alarma.actualizada) db.insertAlarma(alarma);
      if (alarma.activa && !alarma.actualizada) {
        client.publish(
          `${config.topicBase}/alarmas`,
          JSON.stringify(alarma),
          { qos: 0, retain: false }
        );
      }
    }
    const snap = rules.snapshot();
    runtime.alarmas = snap.alarmas;
    runtime.eventosCalidad = snap.eventosCalidad;
  }

  function onTelemetry(t) {
    t.ts = Date.now();
    runtime.telemetry = t;
    runtime.lastSeen = t.ts;
    runtime.online = true;
    runtime.ventanaConteo.push({ ts: t.ts, conteo: Number(t.conteo_piezas) || 0 });
    const corte = t.ts - 60000;
    runtime.ventanaConteo = runtime.ventanaConteo.filter((p) => p.ts >= corte);
    if (runtime.ventanaConteo.length >= 2) {
      const primero = runtime.ventanaConteo[0];
      const minutos = (t.ts - primero.ts) / 60000;
      runtime.ppm = minutos > 0 ? (t.conteo_piezas - primero.conteo) / minutos : 0;
    }
    db.insertTelemetry(t);
    aplicarAlarmas(rules.onTelemetry(t));
    broadcast();
  }

  const mqttUrl = process.env.MQTT_URL || `mqtt://127.0.0.1:${config.mqttPort}`;
  client = mqtt.connect(mqttUrl, {
    username: "plataforma",
    password: config.users.plataforma,
    clientId: "plataforma-a01",
    reconnectPeriod: 1000,
    connectTimeout: 5000,
  });

  client.on("connect", () => {
    console.log(`Plataforma conectada a ${mqttUrl}`);
    client.subscribe(`${config.topicBase}/telemetria`, { qos: 0 });
  });
  client.on("error", (err) => console.error("MQTT:", err.message));
  client.on("message", (_topic, payload) => {
    try {
      onTelemetry(JSON.parse(payload.toString()));
    } catch (err) {
      console.error("Telemetría inválida:", err.message);
    }
  });

  setInterval(() => {
    const esperando = Date.now() - runtime.startedAt < config.heartbeatMs + 2000;
    if (esperando && !runtime.telemetry) return;
    if (Date.now() - runtime.lastSeen > config.heartbeatMs) {
      if (runtime.online || runtime.alarmas.every((a) => a.codigo !== "comunicacion")) {
        runtime.online = false;
        aplicarAlarmas(rules.onHeartbeatLost());
        broadcast();
      }
    }
  }, 1000);

  setInterval(() => db.persist(), 3000);

  app.get("/api/estado", (_req, res) => res.json(estado()));
  app.get("/api/historial", (req, res) => {
    const limit = Math.max(1, Math.min(2000, Number(req.query.limit) || 180));
    res.json(db.historial(limit));
  });
  app.get("/api/salud", (_req, res) => {
    res.json({
      ok: true,
      filasTelemetria: db.contar("telemetria"),
      filasAlarmas: db.contar("alarmas"),
      filasComandos: db.contar("comandos"),
      online: runtime.online,
    });
  });

  app.post("/api/cmd", (req, res) => {
    const comando = String(req.body.comando || "");
    if (!COMANDOS.has(comando)) return res.status(400).json({ error: "Comando no permitido" });
    let valor = req.body.valor;
    if (comando === "velocidad") {
      valor = clampVelocidad(valor);
      if (valor === null) return res.status(400).json({ error: "Velocidad inválida" });
    } else if (comando === "modo") {
      if (valor !== "auto" && valor !== "manual") return res.status(400).json({ error: "Modo inválido" });
    } else if (comando === "reset_conteo") {
      valor = 1;
    } else {
      valor = Number(valor) === 1 ? 1 : 0;
    }
    if (comando === "emergencia" && Number(valor) === 1) {
      publishCmd("emergencia", 1, "hmi", true);
      publishCmd("motor", 0, "hmi", true);
      publishCmd("velocidad", 0, "hmi", true);
    } else {
      publishCmd(comando, valor, "hmi", comando !== "reset_conteo");
    }
    res.json({ ok: true });
  });

  app.post("/api/ack", (_req, res) => {
    aplicarAlarmas(rules.ack());
    broadcast();
    res.json({ ok: true });
  });

  app.post("/api/simular", (req, res) => {
    const falla = String(req.body.falla || "");
    if (!FALLAS.has(falla)) return res.status(400).json({ error: "Falla no reconocida" });
    publishCmd("simular", falla, "laboratorio", false);
    res.json({ ok: true, falla });
  });

  app.use(express.static(path.join(__dirname, "..", "public")));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  wss.on("connection", (ws) => {
    sockets.add(ws);
    ws.send(JSON.stringify(estado()));
    ws.on("close", () => sockets.delete(ws));
  });

  server.listen(config.httpPort, "0.0.0.0", () => {
    console.log(`A01 listo http://127.0.0.1:${config.httpPort}`);
  });

  function cerrar() {
    try { db.persist(); } catch (_) { /* el proceso ya está saliendo */ }
    process.exit(0);
  }
  process.on("SIGINT", cerrar);
  process.on("SIGTERM", cerrar);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
