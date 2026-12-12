const config = require("./config");

/**
 * Espejo de laboratorio de las reglas de Rapid SCADA.
 * La configuración del caso A01 está en ModAutoControl.xml:
 * calidad, atasco con retardo, temperatura con banda muerta, sobrecarga
 * y enclavamiento de emergencia. El gemelo solo obedece el downlink.
 */
function createRules({ publish }) {
  const state = {
    prevPresencia: 0,
    jamSamples: 0,
    overCurrentSamples: 0,
    rechazoActivo: false,
    holdingReject: false,
    tailStart: 0,
    lastSent: {},
    alarmas: new Map(),
    eventosCalidad: 0,
  };

  function setAlarm(codigo, mensaje, activa) {
    const previa = state.alarmas.get(codigo);
    if (activa) {
      const created = !previa;
      state.alarmas.set(codigo, { codigo, mensaje, ts: previa ? previa.ts : Date.now(), activa: true });
      if (created) return { codigo, mensaje, activa: true, ts: Date.now() };
      if (previa.mensaje !== mensaje) {
        state.alarmas.get(codigo).mensaje = mensaje;
        return { codigo, mensaje, activa: true, ts: Date.now(), actualizada: true };
      }
      return null;
    }
    if (previa) {
      state.alarmas.delete(codigo);
      return { codigo, mensaje: mensaje || previa.mensaje, activa: false, ts: Date.now() };
    }
    return null;
  }

  function enforce(comando, valor, actual) {
    const desired = String(valor);
    if (String(actual) === desired) return null;
    const now = Date.now();
    if (state.lastSent[comando] && state.lastSent[comando].valor === desired && now - state.lastSent[comando].ts < 1200) {
      return null;
    }
    state.lastSent[comando] = { valor: desired, ts: now };
    publish(comando, desired, "reglas");
    return { comando, valor: desired };
  }

  function onTelemetry(t) {
    const cambios = [];
    const now = Date.now();
    const presencia = Number(t.presencia_objeto) === 1;
    const rising = presencia && state.prevPresencia === 0;
    state.prevPresencia = presencia ? 1 : 0;
    const peso = Number(t.peso_pieza);
    const fuera = peso > 0 && (peso < config.pesoMin || peso > config.pesoMax);

    if (rising && fuera) {
      state.eventosCalidad += 1;
      cambios.push(setAlarm(
        "calidad",
        `R1 Calidad: peso ${peso.toFixed(0)} g fuera de [${config.pesoMin}, ${config.pesoMax}] g.` +
          (t.modo_operacion === "auto" ? " Desviador activado." : " Modo manual: solo aviso."),
        true
      ));
      if (t.modo_operacion === "auto") state.rechazoActivo = true;
    } else if (rising && peso > 0) {
      cambios.push(setAlarm("calidad", "", false));
    }

    if (state.rechazoActivo && !presencia) {
      if (!state.tailStart) state.tailStart = now;
      if (now - state.tailStart > 900) {
        state.rechazoActivo = false;
        state.tailStart = 0;
      }
    } else {
      state.tailStart = 0;
    }

    if (state.rechazoActivo) {
      state.holdingReject = true;
      enforce("desviador", 1, t.estado_desviador);
    } else if (state.holdingReject) {
      enforce("desviador", 0, t.estado_desviador);
      if (Number(t.estado_desviador) === 0) state.holdingReject = false;
    }

    if (Number(t.emergencia) === 1) {
      enforce("motor", 0, t.estado_motor);
      enforce("velocidad", 0, t.setpoint_velocidad);
    }

    const motorOn = Number(t.estado_motor) === 1 && Number(t.emergencia) === 0;
    const vel = Number(t.velocidad_real);
    if (motorOn && presencia && vel < config.atascoVelocidad) state.jamSamples += 1;
    else state.jamSamples = 0;

    if (state.jamSamples >= config.atascoMuestras) {
      const segundos = (config.atascoMuestras * config.telemetryMs) / 1000;
      enforce("motor", 0, t.estado_motor);
      cambios.push(setAlarm(
        "atasco",
        `R2 Atasco: objeto presente y velocidad < ${config.atascoVelocidad} % durante ${segundos.toFixed(0)} s. Motor detenido.`,
        true
      ));
    }

    const corriente = Number(t.corriente_motor);
    if (corriente >= config.corrienteParo) state.overCurrentSamples += 1;
    else state.overCurrentSamples = 0;
    if (state.overCurrentSamples >= 3) {
      enforce("motor", 0, t.estado_motor);
      cambios.push(setAlarm(
        "sobrecarga",
        `R4 Sobrecarga: corriente ${corriente.toFixed(2)} A ≥ ${config.corrienteParo.toFixed(1)} A. Motor detenido.`,
        true
      ));
    }

    const temp = Number(t.temp_motor);
    if (temp >= config.tempParo) {
      enforce("motor", 0, t.estado_motor);
      cambios.push(setAlarm(
        "sobretemp",
        `R3 Paro térmico: ${temp.toFixed(1)} °C ≥ ${config.tempParo} °C. Motor detenido.`,
        true
      ));
    } else if (temp >= config.tempAlarma) {
      if (Number(t.setpoint_velocidad) > 30) enforce("velocidad", 30, t.setpoint_velocidad);
      cambios.push(setAlarm(
        "sobretemp",
        `R3 Temperatura: ${temp.toFixed(1)} °C ≥ ${config.tempAlarma} °C. Consigna limitada a 30 % (rearme a ${config.tempRele} °C).`,
        true
      ));
    } else if (temp <= config.tempRele) {
      cambios.push(setAlarm("sobretemp", "", false));
    }

    cambios.push(setAlarm("comunicacion", "", false));
    return cambios.filter(Boolean);
  }

  function onHeartbeatLost() {
    const alarma = setAlarm(
      "comunicacion",
      `R5 Comunicación: sin telemetría por más de ${config.heartbeatMs / 1000} s. Dispositivo fuera de línea.`,
      true
    );
    return alarma ? [alarma] : [];
  }

  function ack() {
    state.jamSamples = 0;
    state.overCurrentSamples = 0;
    state.rechazoActivo = false;
    state.holdingReject = false;
    state.tailStart = 0;
    publish("desviador", "0", "reglas");
    const cerradas = [];
    for (const codigo of ["atasco", "sobrecarga", "calidad", "sobretemp"]) {
      const alarma = setAlarm(codigo, "", false);
      if (alarma) cerradas.push(alarma);
    }
    return cerradas;
  }

  function snapshot() {
    return {
      alarmas: [...state.alarmas.values()],
      eventosCalidad: state.eventosCalidad,
    };
  }

  return { onTelemetry, onHeartbeatLost, ack, snapshot };
}

module.exports = { createRules };
