const fs = require("fs");
const path = require("path");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS telemetria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  device_id TEXT,
  velocidad_real REAL,
  setpoint_velocidad REAL,
  conteo_piezas INTEGER,
  conteo_rechazos INTEGER,
  peso_pieza REAL,
  presencia_objeto INTEGER,
  temp_motor REAL,
  corriente_motor REAL,
  estado_motor INTEGER,
  estado_desviador INTEGER,
  emergencia INTEGER,
  modo_operacion TEXT,
  pos_pieza REAL,
  wifi_rssi INTEGER
);
CREATE TABLE IF NOT EXISTS alarmas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  codigo TEXT,
  mensaje TEXT,
  activa INTEGER
);
CREATE TABLE IF NOT EXISTS comandos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts INTEGER NOT NULL,
  origen TEXT,
  topico TEXT,
  payload TEXT
);
CREATE INDEX IF NOT EXISTS idx_telemetria_ts ON telemetria(ts);
`;

async function openDatabase(file) {
  const initSqlJs = require("sql.js");
  const SQL = await initSqlJs();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = fs.existsSync(file) ? new SQL.Database(fs.readFileSync(file)) : new SQL.Database();
  db.exec(SCHEMA);

  function persist() {
    const data = db.export();
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, Buffer.from(data));
    fs.renameSync(tmp, file);
  }

  function insertTelemetry(t) {
    db.run(
      `INSERT INTO telemetria (
        ts, device_id, velocidad_real, setpoint_velocidad, conteo_piezas, conteo_rechazos,
        peso_pieza, presencia_objeto, temp_motor, corriente_motor, estado_motor,
        estado_desviador, emergencia, modo_operacion, pos_pieza, wifi_rssi
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        t.ts, t.deviceId, t.velocidad_real, t.setpoint_velocidad, t.conteo_piezas,
        t.conteo_rechazos, t.peso_pieza, t.presencia_objeto, t.temp_motor, t.corriente_motor,
        t.estado_motor, t.estado_desviador, t.emergencia, t.modo_operacion, t.pos_pieza, t.wifi_rssi,
      ]
    );
    const cuenta = db.exec("SELECT COUNT(*) AS n FROM telemetria");
    const total = cuenta.length ? cuenta[0].values[0][0] : 0;
    if (total > 20000) {
      db.run("DELETE FROM telemetria WHERE id < (SELECT MIN(id) FROM (SELECT id FROM telemetria ORDER BY id DESC LIMIT 20000))");
    }
  }

  function insertAlarma(a) {
    db.run("INSERT INTO alarmas (ts, codigo, mensaje, activa) VALUES (?,?,?,?)", [
      a.ts, a.codigo, a.mensaje, a.activa ? 1 : 0,
    ]);
  }

  function insertComando(c) {
    db.run("INSERT INTO comandos (ts, origen, topico, payload) VALUES (?,?,?,?)", [
      c.ts, c.origen, c.topico, c.payload,
    ]);
  }

  function historial(limit) {
    const stmt = db.prepare(
      `SELECT ts, velocidad_real, setpoint_velocidad, temp_motor, corriente_motor,
              peso_pieza, conteo_piezas, conteo_rechazos, estado_motor
       FROM telemetria ORDER BY id DESC LIMIT ?`
    );
    stmt.bind([limit]);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows.reverse();
  }

  function contar(tabla) {
    const row = db.exec(`SELECT COUNT(*) AS n FROM ${tabla}`);
    if (!row.length) return 0;
    return row[0].values[0][0];
  }

  return { persist, insertTelemetry, insertAlarma, insertComando, historial, contar };
}

module.exports = { openDatabase };
