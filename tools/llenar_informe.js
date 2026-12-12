const fs = require("fs");
const path = require("path");
const {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} = require("docx");

const root = path.join(__dirname, "..");
const config = require("../src/config");
const ancho = 9638;
const borde = { style: BorderStyle.SINGLE, size: 4, color: "BFCFDC" };
const bordes = { top: borde, bottom: borde, left: borde, right: borde };

function num(valor, decimales = 1) {
  return Number(valor).toLocaleString("es-EC", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

function extractFn(relativo, firma) {
  const text = fs.readFileSync(path.join(root, relativo), "utf8");
  const start = text.indexOf(firma);
  if (start < 0) throw new Error("No se encontró " + firma);
  let depth = 0;
  let abierto = false;
  for (let j = text.indexOf("{", start); j < text.length; j++) {
    if (text[j] === "{") {
      depth++;
      abierto = true;
    } else if (text[j] === "}") {
      depth--;
      if (abierto && depth === 0) return text.slice(start, j + 1).trim();
    }
  }
  throw new Error("Función sin cerrar: " + firma);
}

function titulo(texto) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: "1B4F72", space: 1 } },
    spacing: { before: 360, after: 160 },
    children: [new TextRun({ text: texto, font: "Calibri", size: 32, bold: true, color: "1B4F72" })],
  });
}

function subtitulo(texto) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [new TextRun({ text: texto, font: "Calibri", size: 26, bold: true, color: "1A5276" })],
  });
}

function parrafo(texto) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 160, line: 288 },
    children: [new TextRun({ text: texto, font: "Calibri", size: 22 })],
  });
}

function pie(texto) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 40, after: 220 },
    children: [new TextRun({ text: texto, italics: true, font: "Calibri", size: 20, color: "34495E" })],
  });
}

function codigo(texto) {
  const lineas = texto.replace(/\r\n/g, "\n").split("\n");
  return new Paragraph({
    shading: { type: ShadingType.CLEAR, fill: "F4F6F7" },
    spacing: { before: 80, after: 160 },
    children: lineas.map((linea, i) => new TextRun({
      text: linea.length ? linea : " ",
      font: "Consolas",
      size: 15,
      break: i === 0 ? undefined : 1,
    })),
  });
}

function figura(nombre) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 40 },
    children: [
      new ImageRun({
        type: "png",
        data: fs.readFileSync(path.join(root, "img", nombre)),
        transformation: { width: 630, height: 354 },
        altText: { title: nombre, description: nombre, name: nombre },
      }),
    ],
  });
}

function celda(texto, w, opciones = {}) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    borders: bordes,
    shading: { type: ShadingType.CLEAR, fill: opciones.encabezado ? "1B4F72" : (opciones.fondo || "FFFFFF") },
    margins: { top: 50, bottom: 50, left: 70, right: 70 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({
      children: [new TextRun({
        text: String(texto),
        font: "Calibri",
        size: 18,
        bold: Boolean(opciones.encabezado || opciones.negrita),
        color: opciones.encabezado ? "FFFFFF" : "1C2833",
      })],
    })],
  });
}

function celdaLarga(textos, w, encabezado) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    borders: bordes,
    shading: { type: ShadingType.CLEAR, fill: encabezado ? "1B4F72" : "FFFFFF" },
    margins: { top: 70, bottom: 70, left: 90, right: 90 },
    children: textos.map((texto) => new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { after: 80 },
      children: [new TextRun({
        text: texto,
        font: "Calibri",
        size: 20,
        bold: Boolean(encabezado),
        color: encabezado ? "FFFFFF" : "1C2833",
      })],
    })),
  });
}

function tabla(filas, anchos) {
  return new Table({
    width: { size: ancho, type: WidthType.DXA },
    columnWidths: anchos,
    rows: filas.map((fila, indice) => new TableRow({
      tableHeader: indice === 0,
      cantSplit: true,
      children: fila.map((texto, k) => celda(texto, anchos[k], { encabezado: indice === 0, negrita: k === 0 && indice > 0 })),
    })),
  });
}

function ref(texto) {
  return new Paragraph({
    spacing: { after: 120 },
    indent: { left: 420, hanging: 420 },
    children: [new TextRun({ text: texto, font: "Calibri", size: 22 })],
  });
}

async function main() {
  const prueba = JSON.parse(fs.readFileSync(path.join(root, "resultados", "prueba.json"), "utf8"));
  const figuras = JSON.parse(fs.readFileSync(path.join(root, "resultados", "figuras.json"), "utf8"));
  const t2 = figuras.figura2.telemetry;
  const t3 = figuras.figura3.telemetry;
  const t4 = figuras.figura4.telemetry;
  const compose = fs.readFileSync(path.join(root, "docker-compose.yml"), "utf8").trim();
  const mosquitto = fs.readFileSync(path.join(root, "mosquitto", "mosquitto.conf"), "utf8").trim();
  const callback = extractFn("firmware/banda_transportadora/banda_transportadora.ino", "void callback");
  const publicar = extractFn("firmware/banda_transportadora/banda_transportadora.ino", "void publicar");
  const cuando = new Date(prueba.inicio).toLocaleString("es-EC", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Guayaquil",
  });

  const bloques = [];
  bloques.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
    children: [new TextRun({ text: "CAPÍTULO A01: BANDA TRANSPORTADORA INTELIGENTE", bold: true, font: "Calibri", size: 36, color: "1B4F72" })],
  }));
  bloques.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 280 },
    children: [new TextRun({
      text: "Implementación práctica mediante Eclipse Mosquitto 2.0 y HMI web integrada",
      italics: true,
      font: "Calibri",
      size: 24,
      color: "1A5276",
    })],
  }));

  bloques.push(titulo("1. Ficha Técnica del Caso de Estudio"));
  bloques.push(tabla([
    ["Campo", "Detalle"],
    ["Código y título del proceso", "A01 — Banda transportadora inteligente"],
    ["Paralelo y autores", "John Efren Medina Tachon y Jim Joser Jaramillo Cajilima"],
    ["Docente / editor", "Docente de Internet de las Cosas — Universidad Técnica de Machala"],
    ["Plataforma IoT principal", "Eclipse Mosquitto 2.0.21 en Docker y broker MQTT 3.1.1 embebido (Aedes 1.3) para el laboratorio. Modalidad self-hosted."],
    ["Herramienta de dashboard / HMI", "HMI web integrada, servida por el middleware Node.js en el puerto 8080. Actualización por WebSocket."],
    ["Protocolos de comunicación", "MQTT v3.1.1, HTTP/REST y WebSocket"],
    ["Hardware y simulador", "ESP32 DevKit V1, barrera IR, celda de carga, NTC, ACS712, tacómetro, motor DC con PWM y desviador. Gemelo digital Node.js y diagrama Wokwi."],
    ["Repositorio", "https://github.com/john369-ctrl/a01-banda-transportadora-inteligente"],
  ], [2800, 6838]));
  bloques.push(new Paragraph({ spacing: { after: 120 }, children: [] }));

  bloques.push(titulo("2. Descripción del Proceso Industrial y Variables"));
  bloques.push(parrafo("La banda transportadora de este caso mueve cajas en una línea de empaque. Un motor de corriente continua arrastra la banda. Una barrera infrarroja detecta cada pieza al pasar por el punto de inspección, una celda de carga estima su peso y un tacómetro mide la velocidad real. La temperatura de la carcasa y la corriente del motor vigilan el accionamiento. Si la pieza está fuera del rango de 350 g a 650 g, un desviador la aparta de las aceptadas. El operador puede poner la línea en marcha, fijar la consigna de velocidad, cambiar entre modo automático y manual, y ordenar un paro."));
  bloques.push(parrafo("Sin una capa IoT, ese estado se queda en el tablero de la máquina. Un atasco, un motor caliente o una racha de cajas fuera de peso se descubren cuando alguien está frente a la línea. La consigna de velocidad hay que cambiarla en sitio, y no queda un historial para explicar un rechazo o una parada. En empaque y logística interna eso se traduce en producto no conforme que sigue de largo, en paros largos y en poca trazabilidad del turno."));
  bloques.push(parrafo("La automatización propuesta separa la medición del criterio. El ESP32, o su gemelo digital con el mismo contrato MQTT, publica la telemetría. La plataforma aplica las reglas de calidad y de protección y devuelve comandos a los actuadores. La HMI muestra la línea en vivo, guarda el historial y permite el control descendente. El paro de emergencia de la pantalla es un paro operativo de supervisión: el corte de potencia de la máquina debe seguir haciéndolo un circuito cableado, independiente de la red."));

  bloques.push(subtitulo("2.1. Matriz de Variables de Monitoreo y Control (Tags)"));
  bloques.push(parrafo("La base de tópicos es a01/banda/01. El dispositivo identificado es esp32-banda-01. La telemetría viaja en un solo JSON cada 500 ms. Los comandos viajan en tópicos separados para que cada actuador pueda retener su último valor."));
  bloques.push(tabla([
    ["Tag / variable", "Tipo", "Descripción operativa", "Unidad / rango", "Flujo"],
    ["velocidad_real", "Sensor", "Velocidad medida o estimada de la banda", "% (0 a 100)", "Uplink"],
    ["setpoint_velocidad", "Parámetro", "Consigna de velocidad enviada al accionamiento", "% (0 a 100)", "Downlink"],
    ["conteo_piezas", "Sensor", "Piezas aceptadas que ya salieron de la banda", "unidades", "Uplink"],
    ["conteo_rechazos", "Sensor", "Piezas desviadas por calidad", "unidades", "Uplink"],
    ["peso_pieza", "Sensor", "Peso de la pieza frente a la barrera", "g (0 a 1500)", "Uplink"],
    ["presencia_objeto", "Sensor", "Barrera infrarroja ocupada", "Booleano (0/1)", "Uplink"],
    ["temp_motor", "Sensor", "Temperatura de carcasa del motor", "°C (20 a 110)", "Uplink"],
    ["corriente_motor", "Sensor", "Corriente del motor", "A (0 a 5)", "Uplink"],
    ["estado_motor", "Actuador", "Marcha o paro del motor", "Booleano (0/1)", "Downlink"],
    ["estado_desviador", "Actuador", "Compuerta de rechazo", "Booleano (0/1)", "Downlink"],
    ["emergencia", "Actuador", "Paro de emergencia operativo", "Booleano (0/1)", "Downlink"],
    ["modo_operacion", "Parámetro", "Rechazo automático o solo aviso", "auto / manual", "Downlink"],
    ["pos_pieza", "Sensor", "Posición de la pieza sobre la banda", "% (0 a 100, −1 vacía)", "Uplink"],
    ["wifi_rssi", "Sensor", "Nivel de señal Wi-Fi del ESP32", "dBm", "Uplink"],
    ["alarma_atasco", "Alarma", "Objeto presente con banda casi detenida", "Booleano", "Uplink"],
    ["alarma_sobretemp", "Alarma", "Temperatura sobre el umbral, con histéresis", "Booleano", "Uplink"],
    ["alarma_sobrecarga", "Alarma", "Corriente sobre el umbral", "Booleano", "Uplink"],
    ["alarma_comunicacion", "Alarma", "Pérdida de telemetría", "Booleano", "Uplink"],
  ], [1900, 1300, 3338, 2000, 1100]));

  bloques.push(titulo("3. Arquitectura de la Solución IoT"));
  bloques.push(parrafo("La solución tiene cuatro capas y el flujo es bidireccional. En la capa de dispositivos está el ESP32 DevKit V1 con la barrera, la celda de carga, la NTC, el ACS712, el tacómetro, el motor PWM, el desviador y la lámpara de alarma. El firmware publica el estado y aplica los comandos. Si el enlace se cae, el propio ESP32 sigue pudiendo parar el motor por emergencia física, atasco, temperatura de " + config.tempParo + " °C o corriente de " + num(config.corrienteParo, 1) + " A. El rechazo por peso no se decide en el microcontrolador: lo decide la plataforma, para poder cambiar el criterio sin reprogramar cada banda."));
  bloques.push(parrafo("La capa de red es Wi-Fi IEEE 802.11 y MQTT 3.1.1. No hay acceso anónimo. El dispositivo banda01 solo puede publicar a01/banda/01/telemetria y suscribirse a a01/banda/01/cmd/#. La plataforma puede leer y escribir toda la rama a01/banda/#. La telemetría usa QoS 0, porque se renueva cada 500 ms. Los comandos usan QoS 1 y retain, de modo que un ESP32 que se reconecta recibe la última marcha, consigna y posición del desviador. Las fallas inyectadas al gemelo no se retienen."));
  bloques.push(parrafo("La capa de plataforma la forman el broker y un middleware Node.js. El middleware se suscribe a la telemetría, evalúa las reglas, publica los comandos y guarda telemetría, alarmas y comandos en SQLite, con un tope de 20 000 muestras. La capa de aplicación es la HMI del puerto 8080. El navegador recibe el estado por el WebSocket /ws y envía los botones por POST /api/cmd. Ese POST se convierte en un PUBLISH MQTT: el tablero no habla con los pines, habla con el mismo tópico que obedecería el ESP32."));
  bloques.push(figura("A01_fig01_arquitectura.png"));
  bloques.push(pie("Figura 1. Arquitectura IoT implementada para la banda transportadora inteligente sobre Eclipse Mosquitto y el middleware Node.js."));

  bloques.push(titulo("4. Guía Paso a Paso de Implementación"));
  bloques.push(subtitulo("4.1. Despliegue y Configuración de la Plataforma"));
  bloques.push(parrafo("El despliegue de referencia es self-hosted con Docker Compose. Hacen falta Docker Desktop y, para el gemelo o la alternativa sin contenedores, Node.js 22 o superior. En este laboratorio la verificación corrió con Node.js 24. El archivo docker-compose.yml levanta Mosquitto 2.0.21 y el middleware. Al arrancar, el contenedor crea los usuarios MQTT con mosquitto_passwd. El simulador está en el perfil sim para no mezclarlo con un ESP32 real."));
  bloques.push(parrafo("En el equipo de prueba el puerto 1883 ya lo ocupaba un servicio Mosquitto del sistema, y Docker Desktop no estaba en ejecución. Por eso la corrida verificada usó el broker MQTT 3.1.1 embebido del middleware, en el puerto 1884, con los mismos usuarios, la misma ACL y los mismos tópicos. En un equipo libre se publica 1883:1883 y el firmware apunta a ese puerto. Los pasos del laboratorio fueron: npm install, npm start, npm run sim y abrir http://127.0.0.1:8080. El archivo iniciar.bat hace esa secuencia. El despliegue con contenedores es:"));
  bloques.push(codigo("docker compose up --build\ndocker compose --profile sim up"));
  bloques.push(parrafo("Compose de referencia:"));
  bloques.push(codigo(compose));
  bloques.push(parrafo("El broker queda cerrado a clientes anónimos. La configuración usada por la imagen es:"));
  bloques.push(codigo(mosquitto));
  bloques.push(tabla([
    ["Usuario MQTT", "Clave de laboratorio", "Permiso"],
    ["banda01", "BandaA01-2026", "Publica telemetría y lee comandos"],
    ["plataforma", "PlataformaA01-2026", "Lee y escribe a01/banda/#"],
    ["hmi", "HmiA01-2026", "Publica comandos y lee telemetría y alarmas"],
  ], [2400, 3200, 4038]));
  bloques.push(parrafo("Estas claves son de laboratorio y deben cambiarse antes de cualquier uso fuera del aula. El prototipo no termina TLS en el puerto 8883. En una planta, el broker debería escuchar 8883 con certificado y la HMI debería quedar detrás de HTTPS, en la VLAN de supervisión."));

  bloques.push(subtitulo("4.2. Configuración de Dispositivos, Seguridad y Firmware"));
  bloques.push(parrafo("Hay un solo dispositivo lógico, esp32-banda-01. En el banco se editan el SSID, la clave Wi-Fi y la IP del PC que corre la plataforma. El puerto del firmware queda en 1884 para este laboratorio y en 1883 cuando el broker usa el puerto estándar. El sketch está en firmware/banda_transportadora/banda_transportadora.ino y usa PubSubClient y ArduinoJson 6 o 7. El diagrama Wokwi está en wokwi/diagram.json: allí los sensores industriales se sustituyen por potenciómetros y pulsadores, con el mismo mapa de pines."));
  bloques.push(tabla([
    ["Función", "GPIO", "Conexión"],
    ["PWM del motor, 20 kHz", "18", "Enable del driver L298N o equivalente"],
    ["Habilitación del motor", "19", "Entrada de dirección o enable"],
    ["Desviador", "21", "Relé o servo de la compuerta"],
    ["Lámpara de alarma", "22", "Indicador de torre"],
    ["Barrera de presencia", "16", "Entrada con pull-up. LOW = objeto"],
    ["Paro físico", "17", "Pulsador NC hacia GND"],
    ["Tacómetro", "25", "Interrupción por flanco de subida"],
    ["Prueba de atasco", "26", "Pulsador de laboratorio hacia GND"],
    ["Peso", "34", "ADC. Celda de carga acondicionada, 0 a 1500 g"],
    ["Corriente", "35", "ADC del ACS712-05B, 0 a 5 A"],
    ["Temperatura", "32", "ADC de la NTC, mapeada de 20 °C a 110 °C"],
  ], [3200, 1200, 5238]));
  bloques.push(parrafo("El callback de comandos es el tramo de downlink del firmware. Un mensaje retenido de emergencia apaga el motor y pone la consigna en cero antes de volver al lazo de sensores."));
  bloques.push(codigo(callback));
  bloques.push(parrafo("El uplink arma el mismo JSON que publica el gemelo. pos_pieza vale 70 mientras la barrera está ocupada y −1 en caso contrario. El gemelo, que conoce toda la banda, publica la posición continua para animar la HMI."));
  bloques.push(codigo(publicar));
  bloques.push(parrafo("Ejemplo real de telemetría tomado durante la Figura 2:"));
  bloques.push(codigo(JSON.stringify({
    deviceId: t2.deviceId,
    velocidad_real: t2.velocidad_real,
    setpoint_velocidad: t2.setpoint_velocidad,
    conteo_piezas: t2.conteo_piezas,
    conteo_rechazos: t2.conteo_rechazos,
    peso_pieza: t2.peso_pieza,
    presencia_objeto: t2.presencia_objeto,
    temp_motor: t2.temp_motor,
    corriente_motor: t2.corriente_motor,
    estado_motor: t2.estado_motor,
    estado_desviador: t2.estado_desviador,
    emergencia: t2.emergencia,
    modo_operacion: t2.modo_operacion,
    pos_pieza: t2.pos_pieza,
    wifi_rssi: t2.wifi_rssi,
  }, null, 2)));

  bloques.push(subtitulo("4.3. Lógica de Automatización, Reglas y Almacenamiento Histórico"));
  bloques.push(parrafo("Las reglas viven en src/rules.js y se evalúan en cada telemetría. El gemelo no las calcula: solo obedece el downlink. Así la prueba demuestra que el paro y el desviador salen de la plataforma. El firmware repite únicamente los paros de protección, como respaldo si se pierde el enlace."));
  bloques.push(tabla([
    ["Regla", "Condición", "Acción"],
    ["R1 Calidad", "Flanco de presencia, modo auto, peso fuera de " + config.pesoMin + " g a " + config.pesoMax + " g", "Activa el desviador hasta que la pieza abandona el sensor y 0,9 s más. En manual solo avisa."],
    ["R2 Atasco", "Motor en marcha, objeto presente y velocidad bajo " + config.atascoVelocidad + " % durante " + (config.atascoMuestras * config.telemetryMs / 1000) + " s", "Publica motor = 0 y deja la alarma enclavada hasta el reconocimiento."],
    ["R3 Temperatura", "Temp ≥ " + config.tempAlarma + " °C, rearme ≤ " + config.tempRele + " °C. Paro si ≥ " + config.tempParo + " °C", "Limita la consigna a 30 % o detiene el motor. La histéresis evita el ciclado."],
    ["R4 Sobrecarga", "Corriente ≥ " + num(config.corrienteParo, 1) + " A durante tres muestras", "Detiene el motor y enclava la alarma."],
    ["R5 Comunicación", "Sin telemetría por más de " + (config.heartbeatMs / 1000) + " s", "Marca el dispositivo fuera de línea. Se borra sola al volver el JSON."],
  ], [1600, 4200, 3838]));
  bloques.push(parrafo("Cada comando de una regla se publica solo si el estado reportado todavía no coincide, y se reintenta como máximo cada 1,2 s. Así la plataforma no inunda el broker ni pelea en cada ciclo con una orden que el dispositivo ya aplicó. Reconocer las alarmas suelta el desviador y limpia los enclavamientos. No rearma el motor: la marcha la vuelve a ordenar el operador."));
  bloques.push(parrafo("SQLite guarda tres tablas: telemetria, alarmas y comandos. El archivo queda en data/historial.sqlite y se reescribe cada tres segundos. La consulta GET /api/historial alimenta la tendencia de la HMI al abrirla, de modo que el gráfico no depende solo de lo que llegue después de cargar la página. El tope de 20 000 filas de telemetría evita que el archivo crezca sin límite en un servicio gratuito o en un PC de laboratorio."));

  bloques.push(subtitulo("4.4. Diseño del Dashboard y Control Bidireccional (Downlink)"));
  bloques.push(parrafo("La HMI está en public/ y no depende de una red externa para dibujarse. A la izquierda está el mímico de la línea: polea del motor, banda en movimiento, pieza, barrera IR, desviador y contadores de aceptadas y rechazo. Debajo van la velocidad real, la consigna, la temperatura, la corriente, el peso y las piezas por minuto. A la derecha están los mandos, las alarmas con el texto de la regla que disparó, el registro MQTT y los botones de falla del gemelo. Abajo corre la tendencia de velocidad, temperatura y corriente."));
  bloques.push(parrafo("El control descendente no usa un broker dentro del navegador. El botón llama a POST /api/cmd con el comando y el valor. El middleware publica en a01/banda/01/cmd/<comando> con QoS 1. El deslizador de velocidad se envía al soltarlo, para no emitir un mensaje por cada píxel. El paro de emergencia publica tres valores retenidos: emergencia = 1, motor = 0 y velocidad = 0. Reponer emergencia no pone la banda en marcha. El registro de la HMI muestra el origen de cada orden, hmi o reglas, que es la evidencia de que el tablero y el motor de reglas usan el mismo camino."));
  bloques.push(parrafo("Los botones de laboratorio publican en cmd/simular y solo los atiende el gemelo. Sirven para peso alto, atasco, sobrecarga, sobretemperatura, corte de enlace y vuelta a la condición normal. En el ESP32 físico el atasco se fuerza con el pulsador del GPIO 26 y los potenciómetros del diagrama Wokwi recorren peso, corriente y temperatura."));

  bloques.push(titulo("5. Pruebas de Funcionamiento y Resultados"));
  bloques.push(parrafo("La prueba automática está en src/verificar.js y se lanzó con npm run verificar el " + cuando + ". El script espera cada condición sobre la API, así que los números salen del sistema en marcha y no de un cálculo aparte. Después se capturaron las figuras a 1920×1080 px con la HMI abierta: operación normal, cambio de consigna y atasco."));
  bloques.push(tabla([
    ["Prueba", "Resultado observado"],
    ["Marcha con consigna 60 %", "La velocidad real iba en " + num(prueba.marcha.velocidad_real, 1) + " % durante la rampa, con " + num(prueba.marcha.temp_motor, 1) + " °C y " + num(prueba.marcha.corriente_motor, 2) + " A."],
    ["R1 peso de 820 g", "Desviador = " + prueba.rechazo.desviador + ". El conteo de rechazos pasó de " + prueba.rechazo.rechazosAntes + " a " + prueba.rechazo.rechazos + ". " + prueba.rechazo.alarma],
    ["R2 atasco", "A los " + num(prueba.atasco.demora_s, 1) + " s la velocidad quedó en " + num(prueba.atasco.velocidad_real, 1) + " %, la presencia en " + prueba.atasco.presencia + " y el motor en " + prueba.atasco.motor + ". " + prueba.atasco.alarma],
    ["R4 sobrecarga", "La alarma registró el disparo y el motor quedó en " + prueba.sobrecarga.motor + ". " + prueba.sobrecarga.alarma],
    ["R5 corte de enlace", "Con el gemelo desconectado, online = " + prueba.comunicacion.online + ". " + prueba.comunicacion.alarma + " Al volver la telemetría, la alarma se retiró."],
    ["Historial", prueba.historial.filasTelemetria + " filas de telemetría, " + prueba.historial.filasAlarmas + " de alarmas y " + prueba.historial.filasComandos + " de comandos en SQLite."],
  ], [2800, 6838]));
  bloques.push(parrafo("En la HMI en vivo, con consigna " + t2.setpoint_velocidad + " %, la velocidad real estaba en " + num(t2.velocidad_real, 1) + " %, la carcasa en " + num(t2.temp_motor, 1) + " °C y la corriente en " + num(t2.corriente_motor, 2) + " A. El dispositivo figuraba en línea, el desviador en reposo y no había alarmas. Esa es la Figura 2."));
  bloques.push(figura("A01_fig02_dashboard.png"));
  bloques.push(pie("Figura 2. Panel principal de la banda operando en tiempo real, con telemetría, mímico y tendencia."));
  bloques.push(parrafo("Para el control bidireccional se movió la consigna de " + t2.setpoint_velocidad + " % a " + t3.setpoint_velocidad + " %. El registro MQTT anotó el downlink hmi → cmd/velocidad = " + t3.setpoint_velocidad + " y la velocidad real pasó a " + num(t3.velocidad_real, 1) + " %, todavía en seguimiento hacia la nueva consigna. Temperatura " + num(t3.temp_motor, 1) + " °C y corriente " + num(t3.corriente_motor, 2) + " A. El motor siguió en marcha y el desviador en cero. Esa es la Figura 3."));
  bloques.push(figura("A01_fig03_control_bidireccional.png"));
  bloques.push(pie("Figura 3. Control bidireccional: la consigna publicada por la HMI y la velocidad real del dispositivo."));
  bloques.push(parrafo("La falla de atasco se inyectó desde la HMI. A los cuatro segundos de objeto presente con la banda detenida, la regla publicó motor = 0. En la captura la velocidad es " + num(t4.velocidad_real, 1) + " %, el motor está en paro, la presencia vale " + t4.presencia_objeto + " y el peso frente al sensor es " + num(t4.peso_pieza, 0) + " g, dentro de rango: el paro no fue por calidad. La corriente quedó en " + num(t4.corriente_motor, 2) + " A porque el motor ya estaba suelto. La alarma visible es: " + t4Alarm(t4, figuras) + ". Esa es la Figura 4."));
  bloques.push(figura("A01_fig04_alarma_atasco.png"));
  bloques.push(pie("Figura 4. Respuesta al atasco simulado: alarma R2 y paro del motor ordenado por la plataforma."));

  bloques.push(titulo("6. Análisis Crítico de la Plataforma IoT"));
  bloques.push(parrafo("La plataforma evaluada es el conjunto self-hosted Eclipse Mosquitto más el middleware Node.js y la HMI integrada. No es un servicio en la nube con plan gratuito limitado por número de dispositivos: el límite real es el PC donde corre y el diseño que se le dio a propósito."));
  bloques.push(new Table({
    width: { size: ancho, type: WidthType.DXA },
    columnWidths: [2800, 6838],
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [celda("Criterio", 2800, { encabezado: true }), celda("Evaluación", 6838, { encabezado: true })],
      }),
      filaAnalisis("Ventajas principales", [
        "El protocolo es MQTT estándar, así que el mismo firmware sirve con el broker embebido o con Mosquitto. El control descendente sale barato: un PUBLISH QoS 1 y un subscribe en el ESP32. Las reglas están en un archivo legible, con umbrales en src/config.js, y el historial queda en un solo archivo SQLite que se puede copiar del laboratorio. La HMI no pide una cuenta de un proveedor ni un plugin de pago.",
      ]),
      filaAnalisis("Limitaciones de la capa gratuita", [
        "No hay nube multiusuario, ni aplicaciones móviles oficiales, ni alta disponibilidad. El historial se recorta a 20 000 muestras. En esta versión de laboratorio no hay TLS ni inicio de sesión de operador: la red se asume de confianza y la autenticación fuerte está en el broker. Docker Compose es el despliegue previsto, pero en este PC no pudo ejecutarse porque Docker Desktop estaba apagado y el puerto 1883 ya tenía otro Mosquitto.",
      ]),
      filaAnalisis("Dificultad del control bidireccional", [
        "Baja. La HMI no necesita un panel de botones externo ni un conector propietario. POST /api/cmd publica en a01/banda/01/cmd/# y el dispositivo, suscrito a ese filtro, mueve el actuador. La Figura 3 lo muestra: la consigna pasó a " + t3.setpoint_velocidad + " % y la velocidad real llegó a " + num(t3.velocidad_real, 1) + " % en el mismo lazo. Lo que sí hay que cuidar es el retain y no republicar el mismo comando en cada telemetría.",
      ]),
      filaAnalisis("Curva de aprendizaje", [
        "Media. Hay que entender publicación y suscripción, JSON, un poco de JavaScript y el mapa de pines del ESP32. No hace falta un entorno propietario. Quien ya usó el IDE de Arduino y un broker MQTT local puede seguir el firmware y el gemelo en una sesión de laboratorio. Docker suma un paso, por eso el proyecto también arranca con npm start.",
      ]),
      filaAnalisis("Recomendación de uso industrial", [
        "Sirve para una línea piloto, un banco de empaque y la supervisión de pocas bandas, con calidad por peso, consigna remota e historial del turno. No reemplaza el relé de seguridad ni el paro de emergencia cableado, y no debería ser el único control de una línea rápida si no hay un PLC o un variador que sostenga el lazo cuando se cae la red. Antes de sacarla del laboratorio corresponden TLS, claves nuevas, VLAN de planta y un criterio de retención acorde al turno.",
      ]),
    ],
  }));

  bloques.push(titulo("7. Referencias Técnicas"));
  bloques.push(parrafo("Las referencias siguen el estilo IEEE. Cubren el protocolo, el broker, el microcontrolador, las librerías del firmware y las normas de integración entre el control de planta y la supervisión."));
  [
    "[1] OASIS, “MQTT Version 3.1.1 Plus Errata 01,” OASIS Standard, dic. 2015. [En línea]. Disponible: https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/mqtt-v3.1.1.html",
    "[2] R. A. Light, “Mosquitto: server and client implementation of the MQTT protocol,” Journal of Open Source Software, vol. 2, no. 13, p. 265, may. 2017, doi: 10.21105/joss.00265.",
    "[3] Eclipse Foundation, “Eclipse Mosquitto documentation.” [En línea]. Disponible: https://mosquitto.org/documentation/",
    "[4] Espressif Systems, “ESP32 Series Datasheet.” [En línea]. Disponible: https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf",
    "[5] N. O’Leary, “PubSubClient: A client library for MQTT.” [En línea]. Disponible: https://github.com/knolleary/pubsubclient",
    "[6] B. Blanchon, “ArduinoJson.” [En línea]. Disponible: https://arduinojson.org/",
    "[7] Docker Inc., “Compose file reference.” [En línea]. Disponible: https://docs.docker.com/reference/compose-file/",
    "[8] D. R. Hipp, “SQLite documentation.” [En línea]. Disponible: https://www.sqlite.org/docs.html",
    "[9] OpenJS Foundation, “Node.js documentation.” [En línea]. Disponible: https://nodejs.org/docs/latest/api/",
    "[10] IEC, IEC 62264-1:2013, Enterprise-control system integration — Part 1: Models and terminology, 2013.",
    "[11] G. Collina y colaboradores, “Aedes: MQTT broker.” [En línea]. Disponible: https://github.com/moscajs/aedes",
  ].forEach((texto) => bloques.push(ref(texto)));

  const doc = new Document({
    title: "A01 Banda transportadora inteligente",
    description: "Informe de implementación IoT del caso A01",
    creator: "Internet de las Cosas — UTMACH",
    styles: {
      default: { document: { run: { font: "Calibri", size: 22 } } },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickStyle: true,
          paragraph: { spacing: { before: 360, after: 160 }, outlineLevel: 0 },
          run: { font: "Calibri", size: 32, bold: true, color: "1B4F72" },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickStyle: true,
          paragraph: { spacing: { before: 280, after: 120 }, outlineLevel: 1 },
          run: { font: "Calibri", size: 26, bold: true, color: "1A5276" },
        },
      ],
    },
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1000, bottom: 1000, left: 1134, right: 1134, header: 500, footer: 500 },
        },
      },
      headers: {
        default: new Header({
          children: [new Paragraph({
            border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: "1B4F72", space: 6 } },
            spacing: { after: 80 },
            children: [new TextRun({
              text: "UTMACH  ·  Internet de las Cosas  ·  A01 Banda transportadora inteligente",
              font: "Calibri",
              size: 18,
              color: "1B4F72",
            })],
          })],
        }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({ text: "Página ", font: "Calibri", size: 18, color: "566573" }),
              new TextRun({ children: [PageNumber.CURRENT], font: "Calibri", size: 18, color: "566573" }),
              new TextRun({ text: " de ", font: "Calibri", size: 18, color: "566573" }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], font: "Calibri", size: 18, color: "566573" }),
            ],
          })],
        }),
      },
      children: bloques,
    }],
  });

  const buffer = await Packer.toBuffer(doc);
  const salida = path.join(root, "A01_Informe_Banda_Transportadora_Inteligente.docx");
  fs.writeFileSync(salida, buffer);
  console.log("Informe escrito:", salida, buffer.length, "bytes");
}

function t4Alarm(t4, figuras) {
  const alarma = (figuras.figura4.alarmas || []).find((a) => a.codigo === "atasco");
  return alarma ? alarma.mensaje : "R2 Atasco";
}

function filaAnalisis(criterio, textos) {
  return new TableRow({
    cantSplit: true,
    children: [
      celda(criterio, 2800, { negrita: true, fondo: "F8FBFD" }),
      celdaLarga(textos, 6838, false),
    ],
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
