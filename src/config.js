/** Umbrales y contrato MQTT compartidos por la plataforma y el gemelo digital. */
module.exports = {
  deviceId: "esp32-banda-01",
  topicBase: "a01/banda/01",
  httpPort: Number(process.env.PORT || 8080),
  /** 1883 es el puerto MQTT estándar. En este PC ya hay un Mosquitto del sistema en 1883. */
  mqttPort: Number(process.env.MQTT_PORT || 1884),
  pesoMin: 350,
  pesoMax: 650,
  tempAlarma: 70,
  tempRele: 60,
  tempParo: 80,
  corrienteParo: 2.8,
  atascoVelocidad: 5,
  atascoMuestras: 8,
  heartbeatMs: 8000,
  telemetryMs: 500,
  users: {
    banda01: "BandaA01-2026",
    plataforma: "PlataformaA01-2026",
    hmi: "HmiA01-2026",
  },
};
