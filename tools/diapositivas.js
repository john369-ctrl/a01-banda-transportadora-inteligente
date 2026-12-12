const path = require("path");
const PptxGenJS = require("pptxgenjs");

const root = path.join(__dirname, "..");
const img = (nombre) => path.join(root, "img", nombre);

const pptx = new PptxGenJS();
pptx.defineLayout({ name: "A01", width: 13.333, height: 7.5 });
pptx.layout = "A01";
pptx.author = "John Efren Medina Tachon y Jim Joser Jaramillo Cajilima";
pptx.title = "A01 Banda transportadora inteligente";
pptx.subject = "Exposición Internet de las Cosas, Paralelo B, UTMACH";

const fondo = "0E1A24";
const panel = "152838";
const ambar = "E0A100";
const texto = "F4F7F8";
const suave = "9BB0C0";
const verde = "3DDC97";

function base(slide, seccion) {
  slide.background = { color: fondo };
  slide.addShape(pptx.ShapeType.rect, {
    x: 0, y: 0, w: 0.12, h: 7.5, fill: { color: ambar },
  });
  slide.addText("UTMACH  ·  Internet de las Cosas  ·  Paralelo B  ·  A01", {
    x: 0.4, y: 7.15, w: 9.2, h: 0.24,
    fontFace: "Calibri", fontSize: 11, color: suave, margin: 0,
  });
  if (seccion) {
    slide.addText(seccion, {
      x: 9.4, y: 7.15, w: 3.5, h: 0.24,
      fontFace: "Calibri", fontSize: 11, color: suave, align: "right", margin: 0,
    });
  }
}

function titulo(slide, linea) {
  slide.addText(linea, {
    x: 0.45, y: 0.28, w: 12.4, h: 0.55,
    fontFace: "Calibri", fontSize: 28, bold: true, color: texto, margin: 0,
  });
}

const s1 = pptx.addSlide();
base(s1);
s1.addText("CASO A01", {
  x: 0.5, y: 1.7, w: 12, h: 0.35,
  fontFace: "Calibri", fontSize: 16, color: ambar, bold: true, margin: 0,
});
s1.addText("Banda transportadora\ninteligente", {
  x: 0.5, y: 2.15, w: 12, h: 1.8,
  fontFace: "Calibri", fontSize: 48, bold: true, color: texto, margin: 0,
});
s1.addText("Rapid SCADA 6  ·  Webstation  ·  MQTT  ·  Gemelo del ESP32", {
  x: 0.5, y: 4.2, w: 12, h: 0.4,
  fontFace: "Calibri", fontSize: 18, color: verde, margin: 0,
});
s1.addText("John Efren Medina Tachon\nJim Joser Jaramillo Cajilima", {
  x: 0.5, y: 5.15, w: 8, h: 0.8,
  fontFace: "Calibri", fontSize: 18, color: texto, margin: 0,
});
s1.addText("Universidad Técnica de Machala", {
  x: 0.5, y: 6.15, w: 8, h: 0.35,
  fontFace: "Calibri", fontSize: 16, color: suave, margin: 0,
});

const s2 = pptx.addSlide();
base(s2, "Qué vamos a mostrar");
titulo(s2, "Dos ventanas, un solo proceso");
s2.addShape(pptx.ShapeType.roundRect, {
  x: 0.45, y: 1.3, w: 6.0, h: 2.5, fill: { color: panel }, rectRadius: 0.08,
});
s2.addText("PLATAFORMA DEL CASO", {
  x: 0.7, y: 1.5, w: 5.5, h: 0.3,
  fontFace: "Calibri", fontSize: 13, bold: true, color: ambar, margin: 0,
});
s2.addText("http://localhost:5000", {
  x: 0.7, y: 1.95, w: 5.5, h: 0.45,
  fontFace: "Calibri", fontSize: 22, bold: true, color: texto, margin: 0,
});
s2.addText("Usuario admin   ·   clave scada\nVista Banda: canales, comandos e histórico", {
  x: 0.7, y: 2.55, w: 5.5, h: 0.8,
  fontFace: "Calibri", fontSize: 16, color: suave, margin: 0,
});
s2.addShape(pptx.ShapeType.roundRect, {
  x: 6.85, y: 1.3, w: 6.0, h: 2.5, fill: { color: panel }, rectRadius: 0.08,
});
s2.addText("LA BANDA EN MOVIMIENTO", {
  x: 7.1, y: 1.5, w: 5.5, h: 0.3,
  fontFace: "Calibri", fontSize: 13, bold: true, color: ambar, margin: 0,
});
s2.addText("http://127.0.0.1:8080", {
  x: 7.1, y: 1.95, w: 5.5, h: 0.45,
  fontFace: "Calibri", fontSize: 22, bold: true, color: texto, margin: 0,
});
s2.addText("Mímico del laboratorio\nLa caja avanza, el motor gira y el desviador se mueve", {
  x: 7.1, y: 2.55, w: 5.5, h: 0.8,
  fontFace: "Calibri", fontSize: 16, color: suave, margin: 0,
});
s2.addText("Si una página no carga: doble clic en iniciar_webstation.bat y esperar unos diez segundos.", {
  x: 0.5, y: 4.15, w: 12.3, h: 0.4,
  fontFace: "Calibri", fontSize: 16, color: texto, margin: 0,
});
s2.addText("Un comando escrito en Webstation se ve en la otra pestaña porque las dos hablan con el mismo broker MQTT, en 127.0.0.1:1884.", {
  x: 0.5, y: 4.7, w: 12.3, h: 0.7,
  fontFace: "Calibri", fontSize: 18, color: verde, margin: 0,
});

const s3 = pptx.addSlide();
base(s3, "El proceso");
titulo(s3, "Qué vigila la banda");
const casos = [
  ["Calidad", "Peso entre 350 y 650 g. Fuera de rango, y solo en automático, sale por el desviador."],
  ["Atasco", "Objeto presente y velocidad bajo 5 % durante 4 s. La plataforma para el motor."],
  ["Temperatura", "Aviso a 70 °C y consigna a 30 %. Paro a 80 °C. El aviso se suelta al bajar a 60 °C."],
  ["Corriente", "Si pasa de 2,8 A cerca de un segundo, el motor se detiene."],
  ["Emergencia", "El canal 204 en 1 corta motor y consigna. Soltarla no rearranca: hace falta otra marcha."],
  ["Enlace", "Sin telemetría durante 8 s, Server marca el dispositivo no confiable."],
];
casos.forEach((fila, i) => {
  const y = 1.15 + i * 0.9;
  s3.addShape(pptx.ShapeType.roundRect, {
    x: 0.45, y, w: 12.4, h: 0.78, fill: { color: panel }, rectRadius: 0.06,
  });
  s3.addText(fila[0], {
    x: 0.7, y: y + 0.18, w: 2.3, h: 0.42,
    fontFace: "Calibri", fontSize: 18, bold: true, color: ambar, margin: 0,
  });
  s3.addText(fila[1], {
    x: 3.1, y: y + 0.14, w: 9.4, h: 0.5,
    fontFace: "Calibri", fontSize: 16, color: texto, margin: 0,
  });
});

const s4 = pptx.addSlide();
base(s4, "Arquitectura");
titulo(s4, "Cómo está armado");
s4.addImage({
  path: img("A01_fig01_arquitectura.png"),
  x: 0.4, y: 1.05, w: 8.55, h: 4.81,
});
const capas = [
  ["ESP32 o gemelo", "Publica up/ cada 500 ms y obedece cmd/."],
  ["Broker MQTT", "Puerto 1884. Usuarios banda01, plataforma y hmi."],
  ["Communicator", "Cliente MQTT. Traduce tópicos a canales."],
  ["Server", "Canales, histórico y eventos. Reglas en el XML."],
  ["Webstation", "La pantalla del operador. No abre MQTT."],
];
capas.forEach((fila, i) => {
  const y = 1.1 + i * 1.05;
  s4.addText(fila[0], {
    x: 9.15, y, w: 3.8, h: 0.32,
    fontFace: "Calibri", fontSize: 15, bold: true, color: ambar, margin: 0,
  });
  s4.addText(fila[1], {
    x: 9.15, y: y + 0.32, w: 3.8, h: 0.5,
    fontFace: "Calibri", fontSize: 13, color: texto, margin: 0,
  });
});

const s5 = pptx.addSlide();
base(s5, "Conexión");
titulo(s5, "De la banda a la pantalla, y de vuelta");
const pasos = [
  ["1", "Subida", "El gemelo publica a01/banda/01/up/velocidad_real y el resto de tags. El mímico usa además el JSON de telemetría."],
  ["2", "Entrada", "Communicator, usuario plataforma, entrega cada número a Server. Nacen los canales 101 a 115."],
  ["3", "Pantalla", "Webstation lee Server. Por eso la vista Banda y el mímico muestran la misma velocidad."],
  ["4", "Bajada", "El cohete del canal 201 llega a Server. Communicator publica a01/banda/01/cmd/motor. El gemelo aplica el valor y la otra pestaña se mueve."],
];
pasos.forEach((fila, i) => {
  const y = 1.2 + i * 1.35;
  s5.addShape(pptx.ShapeType.ellipse, {
    x: 0.5, y: y + 0.1, w: 0.7, h: 0.7, fill: { color: ambar },
  });
  s5.addText(fila[0], {
    x: 0.5, y: y + 0.22, w: 0.7, h: 0.45,
    fontFace: "Calibri", fontSize: 20, bold: true, color: fondo, align: "center", margin: 0,
  });
  s5.addText(fila[1], {
    x: 1.5, y, w: 10.8, h: 0.4,
    fontFace: "Calibri", fontSize: 20, bold: true, color: texto, margin: 0,
  });
  s5.addText(fila[2], {
    x: 1.5, y: y + 0.42, w: 11, h: 0.7,
    fontFace: "Calibri", fontSize: 16, color: suave, margin: 0,
  });
});

const s6 = pptx.addSlide();
base(s6, "Mímico");
titulo(s6, "La banda que se ve mover");
s6.addImage({
  path: img("A01_fig02_dashboard.png"),
  x: 0.35, y: 1.05, w: 8.7, h: 4.89,
});
s6.addText("Sesión del 12 de diciembre", {
  x: 9.25, y: 1.2, w: 3.7, h: 0.35,
  fontFace: "Calibri", fontSize: 14, bold: true, color: ambar, margin: 0,
});
const datos = [
  ["Modo", "Automático, en línea"],
  ["Consigna", "40 %"],
  ["Velocidad real", "40,1 %"],
  ["Temperatura", "46,6 °C"],
  ["Corriente", "0,80 A"],
  ["Pieza", "537 g, dentro de rango"],
  ["Alarmas", "Ninguna"],
];
datos.forEach((fila, i) => {
  const y = 1.7 + i * 0.62;
  s6.addText(fila[0], {
    x: 9.25, y, w: 3.7, h: 0.24,
    fontFace: "Calibri", fontSize: 12, color: suave, margin: 0,
  });
  s6.addText(fila[1], {
    x: 9.25, y: y + 0.22, w: 3.7, h: 0.28,
    fontFace: "Calibri", fontSize: 16, bold: true, color: texto, margin: 0,
  });
});

const s7 = pptx.addSlide();
base(s7, "Webstation");
titulo(s7, "La misma muestra, en Rapid SCADA");
s7.addImage({
  path: img("A01_fig03_control_bidireccional.png"),
  x: 0.35, y: 1.05, w: 8.7, h: 4.89,
});
const canales = [
  ["101 Velocidad real", "40"],
  ["102 Consigna", "40"],
  ["105 Peso", "537 g"],
  ["109 Motor", "1, en marcha"],
  ["112 Modo", "1, automático"],
  ["115 Enlace", "1, en línea"],
];
canales.forEach((fila, i) => {
  const y = 1.2 + i * 0.85;
  s7.addText(fila[0], {
    x: 9.25, y, w: 3.7, h: 0.25,
    fontFace: "Calibri", fontSize: 13, color: suave, margin: 0,
  });
  s7.addText(fila[1], {
    x: 9.25, y: y + 0.26, w: 3.7, h: 0.35,
    fontFace: "Calibri", fontSize: 20, bold: true, color: texto, margin: 0,
  });
});

const s8 = pptx.addSlide();
base(s8, "Comando");
titulo(s8, "La orden sale de Webstation");
s8.addImage({
  path: img("A01_fig04_comando_webstation.png"),
  x: 0.35, y: 1.0, w: 8.5, h: 4.78,
});
s8.addText("Canal 201", {
  x: 9.1, y: 1.2, w: 3.8, h: 0.35,
  fontFace: "Calibri", fontSize: 14, color: ambar, bold: true, margin: 0,
});
s8.addText("Orden de motor", {
  x: 9.1, y: 1.55, w: 3.8, h: 0.4,
  fontFace: "Calibri", fontSize: 22, bold: true, color: texto, margin: 0,
});
s8.addText("Se escribe 1 o 0 y se pulsa Execute. El navegador no habla MQTT.", {
  x: 9.1, y: 2.15, w: 3.8, h: 1.1,
  fontFace: "Calibri", fontSize: 15, color: suave, margin: 0,
});
s8.addText("Communicator publica\na01/banda/01/cmd/motor", {
  x: 9.1, y: 3.4, w: 3.8, h: 0.8,
  fontFace: "Calibri", fontSize: 16, bold: true, color: verde, margin: 0,
});
s8.addText("La consigna es el canal 202, de 0 a 100. El mímico también puede mover ese mismo comando con el deslizador.", {
  x: 9.1, y: 4.4, w: 3.8, h: 1.3,
  fontFace: "Calibri", fontSize: 15, color: texto, margin: 0,
});

const s9 = pptx.addSlide();
base(s9, "Reglas");
titulo(s9, "Dónde están escritas las reglas");
s9.addText("El archivo que pide el caso es ModAutoControl.xml: peso, atasco de 4 s, 70 °C, 80 °C, 2,8 A y el enclavamiento de emergencia.", {
  x: 0.5, y: 1.15, w: 12.3, h: 0.8,
  fontFace: "Calibri", fontSize: 18, color: texto, margin: 0,
});
s9.addShape(pptx.ShapeType.roundRect, {
  x: 0.45, y: 2.15, w: 6.0, h: 3.5, fill: { color: panel }, rectRadius: 0.08,
});
s9.addText("EN ESTE EQUIPO", {
  x: 0.7, y: 2.4, w: 5.5, h: 0.35,
  fontFace: "Calibri", fontSize: 14, bold: true, color: ambar, margin: 0,
});
s9.addText("El módulo Automatic Control está instalado. Falta la clave de registro, así que no ejecuta. No se fabricó una licencia.", {
  x: 0.7, y: 2.95, w: 5.5, h: 1.5,
  fontFace: "Calibri", fontSize: 18, color: texto, margin: 0,
});
s9.addText("Las órdenes que se ven las publica src/rules.js, con los mismos umbrales.", {
  x: 0.7, y: 4.55, w: 5.5, h: 0.8,
  fontFace: "Calibri", fontSize: 16, color: suave, margin: 0,
});
s9.addShape(pptx.ShapeType.roundRect, {
  x: 6.85, y: 2.15, w: 6.0, h: 3.5, fill: { color: panel }, rectRadius: 0.08,
});
s9.addText("QUÉ SE DEFIENDE", {
  x: 7.1, y: 2.4, w: 5.5, h: 0.35,
  fontFace: "Calibri", fontSize: 14, bold: true, color: ambar, margin: 0,
});
s9.addText("La configuración del proyecto A01: canales, cliente MQTT, vista Banda y el XML de las reglas.", {
  x: 7.1, y: 2.95, w: 5.5, h: 1.5,
  fontFace: "Calibri", fontSize: 18, color: texto, margin: 0,
});
s9.addText("Webstation muestra el efecto. El gemelo solo obedece el comando.", {
  x: 7.1, y: 4.55, w: 5.5, h: 0.8,
  fontFace: "Calibri", fontSize: 16, color: suave, margin: 0,
});

const s10 = pptx.addSlide();
base(s10, "Programación");
titulo(s10, "Dónde está cada programa");
const piezas = [
  ["src/sim.js", "Gemelo. Publica los tags y obedece cmd/. Simula las fallas 0 a 5."],
  ["src/rules.js", "Espejo de los umbrales. Publica el comando solo si el estado todavía no coincide."],
  ["src/config.js", "350 a 650 g, 70 °C, 80 °C, 2,8 A y 4 s de atasco."],
  ["public/", "El mímico: la banda, los botones y la tendencia."],
  ["firmware/", "El mismo contrato para el ESP32 físico y para Wokwi."],
  ["rapidscada/A01/", "Canales, DrvMqttClient, vista Banda y ModAutoControl.xml."],
];
piezas.forEach((fila, i) => {
  const col = i < 3 ? 0 : 1;
  const row = i % 3;
  const x = 0.45 + col * 6.4;
  const y = 1.25 + row * 1.8;
  s10.addShape(pptx.ShapeType.roundRect, {
    x, y, w: 6.1, h: 1.6, fill: { color: panel }, rectRadius: 0.08,
  });
  s10.addText(fila[0], {
    x: x + 0.25, y: y + 0.25, w: 5.6, h: 0.4,
    fontFace: "Consolas", fontSize: 18, bold: true, color: ambar, margin: 0,
  });
  s10.addText(fila[1], {
    x: x + 0.25, y: y + 0.75, w: 5.6, h: 0.6,
    fontFace: "Calibri", fontSize: 15, color: texto, margin: 0,
  });
});

const s11 = pptx.addSlide();
base(s11, "Demostración");
titulo(s11, "Orden de la exposición");
const demo = [
  ["1", "Abrir http://localhost:5000 con admin / scada. Mostrar la vista Banda y el enlace en 1."],
  ["2", "Abrir http://127.0.0.1:8080 al lado. Canal 201 en 1: el motor gira en las dos ventanas."],
  ["3", "Canal 202 en 70 y luego en 40. La velocidad real sigue a la consigna."],
  ["4", "Canal 207 en 1. La siguiente pieza sale a 820 g y el desviador la aparta."],
  ["5", "Canal 204 en 1. Para todo. Volverlo a 0 no arranca: hay que mandar otra vez el canal 201."],
];
demo.forEach((fila, i) => {
  const y = 1.15 + i * 1.05;
  s11.addText(fila[0], {
    x: 0.5, y, w: 0.6, h: 0.7,
    fontFace: "Calibri", fontSize: 28, bold: true, color: ambar, margin: 0,
  });
  s11.addText(fila[1], {
    x: 1.3, y: y + 0.08, w: 11.4, h: 0.7,
    fontFace: "Calibri", fontSize: 18, color: texto, margin: 0,
  });
});

const s12 = pptx.addSlide();
base(s12);
s12.addText("Repositorio", {
  x: 0.5, y: 1.8, w: 12, h: 0.35,
  fontFace: "Calibri", fontSize: 16, color: ambar, bold: true, margin: 0,
});
s12.addText("github.com/john369-ctrl/\na01-banda-transportadora-inteligente", {
  x: 0.5, y: 2.25, w: 12, h: 1.4,
  fontFace: "Calibri", fontSize: 28, bold: true, color: texto, margin: 0,
});
s12.addText("Informe, manual, firmware, proyecto Rapid SCADA y el mímico.", {
  x: 0.5, y: 4.0, w: 12, h: 0.4,
  fontFace: "Calibri", fontSize: 18, color: suave, margin: 0,
});
s12.addText("John Efren Medina Tachon  ·  Jim Joser Jaramillo Cajilima", {
  x: 0.5, y: 5.3, w: 12, h: 0.4,
  fontFace: "Calibri", fontSize: 18, color: texto, margin: 0,
});

pptx.writeFile({ fileName: path.join(root, "Presentacion_A01_Banda_Transportadora.pptx") })
  .then((archivo) => console.log(archivo))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
