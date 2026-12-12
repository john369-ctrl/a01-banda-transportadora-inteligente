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
      text: "Implementación práctica mediante Rapid SCADA 6 y el dashboard integrado Webstation",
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
    ["Paralelo y autores", "Paralelo B. John Efren Medina Tachon y Jim Joser Jaramillo Cajilima"],
    ["Docente / editor", "Docente de Internet de las Cosas — Universidad Técnica de Machala"],
    ["Plataforma IoT principal", "Rapid SCADA 6, modalidad self-hosted. Communicator con cliente MQTT, Server y módulo Automatic Control."],
    ["Herramienta de dashboard / HMI", "Webstation, dashboard integrado de Rapid SCADA. Vista de tabla Banda, canales en vivo, comandos e histórico."],
    ["Protocolos de comunicación", "MQTT v3.1.1 entre el ESP32 y Communicator. Webstation habla con Server."],
    ["Hardware y simulador", "ESP32 DevKit V1, barrera IR, celda de carga, NTC, ACS712, tacómetro, motor DC con PWM y desviador. Gemelo digital Node.js y diagrama Wokwi."],
    ["Repositorio", "https://github.com/john369-ctrl/a01-banda-transportadora-inteligente"],
  ], [2800, 6838]));
  bloques.push(new Paragraph({ spacing: { after: 120 }, children: [] }));

  bloques.push(titulo("2. Descripción del Proceso Industrial y Variables"));
  bloques.push(parrafo("La banda transportadora de este caso mueve cajas en una línea de empaque. Un motor de corriente continua arrastra la banda. Una barrera infrarroja detecta cada pieza al pasar por el punto de inspección, una celda de carga estima su peso y un tacómetro mide la velocidad real. La temperatura de la carcasa y la corriente del motor vigilan el accionamiento. Si la pieza está fuera del rango de 350 g a 650 g, un desviador la aparta de las aceptadas. El operador puede poner la línea en marcha, fijar la consigna de velocidad, cambiar entre modo automático y manual, y ordenar un paro."));
  bloques.push(parrafo("Sin una capa IoT, ese estado se queda en el tablero de la máquina. Un atasco, un motor caliente o una racha de cajas fuera de peso se descubren cuando alguien está frente a la línea. La consigna de velocidad hay que cambiarla en sitio, y no queda un historial para explicar un rechazo o una parada. En empaque y logística interna eso se traduce en producto no conforme que sigue de largo, en paros largos y en poca trazabilidad del turno."));
  bloques.push(parrafo("La automatización propuesta separa la medición del criterio. El ESP32, o su gemelo digital con el mismo contrato MQTT, publica la telemetría. Rapid SCADA aplica las reglas de calidad y de protección y devuelve comandos a los actuadores. Webstation muestra los canales en vivo, consulta el histórico y permite el control descendente. El paro de emergencia de la pantalla es un paro operativo de supervisión: el corte de potencia de la máquina debe seguir haciéndolo un circuito cableado, independiente de la red."));

  bloques.push(subtitulo("2.1. Matriz de Variables de Monitoreo y Control (Tags)"));
  bloques.push(parrafo("La base de tópicos es a01/banda/01. El dispositivo identificado es esp32-banda-01. Cada variable numérica se publica en a01/banda/01/up/<tag> para que el cliente MQTT de Rapid SCADA la lleve a un canal. El mismo ciclo también publica el JSON en a01/banda/01/telemetria. Los comandos viajan en a01/banda/01/cmd/<comando>. El modo automático vale 1 y el manual vale 0, porque Webstation envía números."));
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
  bloques.push(parrafo("La capa de red es Wi-Fi IEEE 802.11 y MQTT 3.1.1. No hay acceso anónimo. El dispositivo banda01 publica a01/banda/01/telemetria y a01/banda/01/up/#, y se suscribe a a01/banda/01/cmd/#. El usuario plataforma, que usa Communicator, puede leer y escribir toda la rama a01/banda/#. La telemetría usa QoS 0, porque se renueva cada 500 ms. Los comandos usan QoS 1 y retain, de modo que un ESP32 que se reconecta recibe la última marcha, consigna y posición del desviador. La simulación de fallas no se retiene."));
  bloques.push(parrafo("La plataforma asignada al caso A01 es Rapid SCADA 6. Communicator abre un cliente MQTT hacia el broker, el dispositivo DrvMqttClient traduce cada tópico up/ a una etiqueta y cada comando de canal a un PUBLISH en cmd/. Server guarda los canales, calcula el atasco y la calidad, y el módulo Automatic Control dispara las órdenes. Webstation es el dashboard integrado: la vista Banda lista las etiquetas del dispositivo y los canales de salida 201 a 207 envían la marcha, la consigna, el desviador, la emergencia, el modo, el reinicio de conteos y la falla de laboratorio."));
  bloques.push(figura("A01_fig01_arquitectura.png"));
  bloques.push(pie("Figura 1. Arquitectura IoT del caso A01: ESP32, MQTT y Rapid SCADA con Webstation."));

  bloques.push(titulo("4. Guía Paso a Paso de Implementación"));
  bloques.push(subtitulo("4.1. Despliegue y Configuración de la Plataforma"));
  bloques.push(parrafo("El proyecto está en rapidscada/A01/A01.rsproj. En este equipo corre Rapid SCADA 6.5.1 Community, con Server, Communicator y Webstation en http://localhost:5000. El usuario de la vista es admin y la clave inicial es scada. El módulo Automatic Control 6.1.2 está copiado en ScadaServer/Mod y carga al arrancar, pero el registro ModAutoControl_Reg.xml no existe, así que el propio módulo avisa que la ejecución normal no es posible. No se inventó una clave. Por eso las órdenes automáticas que se ven en la banda las publica src/rules.js, con los mismos umbrales que ModAutoControl.xml. Webstation muestra el resultado en los canales."));
  bloques.push(parrafo("El broker del laboratorio escucha en el puerto 1884, porque el 1883 ya lo ocupaba otro servicio. Communicator apunta a 127.0.0.1:1884 con el usuario plataforma. La clave se escribe en el Administrador, en la línea MQTT, para que Rapid SCADA la guarde cifrada: PlataformaA01-2026. Después se transmite la configuración y se arrancan Server, Communicator y Webstation. El gemelo se lanza con npm run sim y publica en el mismo broker. Webstation se abre con el usuario admin y la clave inicial scada, y se entra a la vista Banda."));
  bloques.push(parrafo("El broker no acepta clientes anónimos. La lista de control usada es:"));
  bloques.push(codigo(mosquitto));
  bloques.push(tabla([
    ["Usuario MQTT", "Clave de laboratorio", "Permiso"],
    ["banda01", "BandaA01-2026", "Publica telemetría y lee comandos"],
    ["plataforma", "PlataformaA01-2026", "Lee y escribe a01/banda/#"],
    ["hmi", "HmiA01-2026", "Publica comandos y lee telemetría y alarmas"],
  ], [2400, 3200, 4038]));
  bloques.push(parrafo("Estas claves son de laboratorio y deben cambiarse antes de cualquier uso fuera del aula. El prototipo no termina TLS en el puerto 8883. En una planta, el broker debería escuchar 8883 con certificado y Webstation debería quedar detrás de HTTPS, en la VLAN de supervisión. El usuario admin de Webstation no debe conservar la clave inicial scada."));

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
  bloques.push(parrafo("El uplink numérico y el JSON llevan los mismos campos. En el ESP32, pos_pieza vale 70 mientras la barrera está ocupada y −1 en caso contrario. El gemelo, que conoce toda la banda, publica la posición continua en el canal 113."));
  bloques.push(codigo(publicar));
  bloques.push(parrafo("Ejemplo real de telemetría del ensayo automático del lazo MQTT:"));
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
  bloques.push(parrafo("Las reglas del caso están escritas en rapidscada/A01/Instances/Default/ScadaServer/Config/ModAutoControl.xml. El gemelo no las calcula: obedece el downlink. El canal calculado 121 vale 1 cuando el modo es automático y el peso sale de 350 g a 650 g. El canal 120 vale 1 cuando el motor está en marcha, hay objeto y la velocidad es menor a 5 %. La temperatura usa banda muerta de 10 °C: dispara sobre 70 °C y se normaliza al bajar a 60 °C. La emergencia es un enclavamiento: si el canal 111 pasa de cero, la regla ordena motor 0 y consigna 0. Si no llega telemetría, Server marca el dispositivo no confiable a los 8 s (UnrelIfInactive) y la línea invalida los datos con DataLifetime de 8 s. En este equipo el módulo no ejecuta esas órdenes porque falta la clave de registro. src/rules.js publica los mismos comandos para que la demostración se vea. La configuración que se defiende sigue siendo la de Rapid SCADA. El firmware solo repite los paros de protección si se pierde el enlace."));
  bloques.push(tabla([
    ["Regla", "Condición", "Acción"],
    ["R1 Calidad", "Flanco de presencia, modo auto, peso fuera de " + config.pesoMin + " g a " + config.pesoMax + " g", "Activa el desviador hasta que la pieza abandona el sensor y 0,9 s más. En manual solo avisa."],
    ["R2 Atasco", "Motor en marcha, objeto presente y velocidad bajo " + config.atascoVelocidad + " % durante " + (config.atascoMuestras * config.telemetryMs / 1000) + " s", "Publica motor = 0 y deja la alarma enclavada hasta el reconocimiento."],
    ["R3 Temperatura", "Temp ≥ " + config.tempAlarma + " °C, rearme ≤ " + config.tempRele + " °C. Paro si ≥ " + config.tempParo + " °C", "Limita la consigna a 30 % o detiene el motor. La histéresis evita el ciclado."],
    ["R4 Sobrecarga", "Corriente ≥ " + num(config.corrienteParo, 1) + " A durante tres muestras", "Detiene el motor y enclava la alarma."],
    ["R5 Comunicación", "Sin telemetría por más de " + (config.heartbeatMs / 1000) + " s", "Marca el dispositivo fuera de línea. Se borra sola al volver el JSON."],
  ], [1600, 4200, 3838]));
  bloques.push(parrafo("Cada comando de una regla se publica solo si el estado reportado todavía no coincide, y se reintenta como máximo cada 1,2 s. Así la plataforma no inunda el broker ni pelea en cada ciclo con una orden que el dispositivo ya aplicó. Reconocer las alarmas suelta el desviador y limpia los enclavamientos. No rearma el motor: la marcha la vuelve a ordenar el operador."));
  bloques.push(parrafo("El histórico oficial es el de Rapid SCADA: datos actuales, archivo de minuto, archivo de hora y archivo de eventos, con el módulo ModArcBasic. Webstation consulta esas series al abrir la tendencia de un canal. La retención de los archivos periódicos del proyecto queda en 365 días. El ensayo local también dejó una copia de laboratorio en SQLite, data/historial.sqlite, con tope de 20 000 muestras; esa copia no sustituye el archivo del Server."));

  bloques.push(subtitulo("4.4. Diseño del Dashboard y Control Bidireccional (Downlink)"));
  bloques.push(parrafo("El dashboard del caso es la vista Banda de Webstation. Muestra las etiquetas del dispositivo ESP32 banda 01: velocidad, consigna, conteos, peso, presencia, temperatura, corriente, estado del motor, desviador, emergencia, modo, posición, RSSI y enlace. Los canales de salida están rotulados. El 201 ordena el motor, el 202 la consigna de 0 a 100, el 203 el desviador, el 204 la emergencia, el 205 el modo (1 automático, 0 manual), el 206 reinicia los conteos y el 207 inyecta una falla del gemelo. La tendencia de un canal se abre desde el mismo Webstation y lee el archivo histórico."));
  bloques.push(parrafo("El control descendente sale de Webstation hacia Server y de ahí a Communicator. Communicator publica en a01/banda/01/cmd/<comando> con QoS 1. El navegador no abre un cliente MQTT. El paro de emergencia es el canal 204 en 1; el enclavamiento del módulo acompaña con motor 0 y consigna 0. Volver a poner el canal 204 en 0 no enciende el motor: la marcha se ordena otra vez con el canal 201 en 1."));
  bloques.push(parrafo("El canal 207 solo lo atiende el gemelo. El valor 0 normaliza, 1 prepara peso alto de 820 g, 2 atasco, 3 sobrecarga, 4 sobretemperatura y 5 corte de enlace. En el ESP32 físico el atasco se fuerza con el pulsador del GPIO 26 y los potenciómetros del diagrama Wokwi recorren peso, corriente y temperatura."));

  bloques.push(titulo("5. Pruebas de Funcionamiento y Resultados"));
  bloques.push(parrafo("La prueba automática está en src/verificar.js y se lanzó con npm run verificar el " + cuando + ". El script espera cada condición sobre el lazo MQTT, así que los números de la tabla salen del gemelo en marcha y no de un cálculo aparte. Esa corrida usó el espejo de laboratorio de las reglas, src/rules.js, porque el módulo ModAutoControl de este equipo está instalado pero sin clave de registro y no ejecuta. Las figuras 2, 3 y 4 son de la sesión posterior, ya con Webstation y el mímico abiertos a la vez, el 12 de diciembre de 2026."));
  bloques.push(tabla([
    ["Prueba", "Resultado observado"],
    ["Marcha con consigna 60 %", "La velocidad real iba en " + num(prueba.marcha.velocidad_real, 1) + " % durante la rampa, con " + num(prueba.marcha.temp_motor, 1) + " °C y " + num(prueba.marcha.corriente_motor, 2) + " A."],
    ["R1 peso de 820 g", "Desviador = " + prueba.rechazo.desviador + ". El conteo de rechazos pasó de " + prueba.rechazo.rechazosAntes + " a " + prueba.rechazo.rechazos + ". " + prueba.rechazo.alarma],
    ["R2 atasco", "A los " + num(prueba.atasco.demora_s, 1) + " s la velocidad quedó en " + num(prueba.atasco.velocidad_real, 1) + " %, la presencia en " + prueba.atasco.presencia + " y el motor en " + prueba.atasco.motor + ". " + prueba.atasco.alarma],
    ["R4 sobrecarga", "La alarma registró el disparo y el motor quedó en " + prueba.sobrecarga.motor + ". " + prueba.sobrecarga.alarma],
    ["R5 corte de enlace", "Con el gemelo desconectado, online = " + prueba.comunicacion.online + ". " + prueba.comunicacion.alarma + " Al volver la telemetría, la alarma se retiró."],
    ["Historial", prueba.historial.filasTelemetria + " filas de telemetría, " + prueba.historial.filasAlarmas + " de alarmas y " + prueba.historial.filasComandos + " de comandos en SQLite."],
  ], [2800, 6838]));
  bloques.push(parrafo("La Figura 2 es el mímico de la línea, en http://127.0.0.1:8080. La banda estaba en automático y en línea, con consigna 40 %, velocidad real 40,1 %, carcasa a 46,6 °C y corriente 0,80 A. Sobre la banda iba una pieza de 537 g, dentro del rango de 350 a 650 g. No había alarmas. El botón verde indica que el motor está en marcha y la caja se desplaza hacia el desviador. Esa ventana es la que se abre el día de la exposición para ver la banda moverse. No sustituye a Webstation: las dos leen el mismo estado."));
  bloques.push(figura("A01_fig02_dashboard.png"));
  bloques.push(pie("Figura 2. Mímico de la línea en marcha: consigna 40 %, velocidad real 40,1 % y pieza de 537 g."));
  bloques.push(parrafo("La Figura 3 es la misma muestra, tomada enseguida en Webstation, http://localhost:5000, vista Banda, con el usuario admin. El canal 101 marca 40, el 102 marca 40, las piezas aceptadas son 2, el peso es 537 g, la presencia es 1, la temperatura es 46 °C, la corriente es 0,83 A, el estado del motor es 1, el modo automático es 1 y el enlace es 1. La diferencia de décimas entre 40,1 y 40, o entre 0,80 A y 0,83 A, es el instante de cada captura: Communicator redondea el valor que acaba de recibir. Los dos programas no tienen una base propia; ambos salen del tópico a01/banda/01/up/."));
  bloques.push(figura("A01_fig03_control_bidireccional.png"));
  bloques.push(pie("Figura 3. Webstation, vista Banda, con los mismos tags de la Figura 2: velocidad 40, peso 537 g, motor 1 y enlace 1."));
  bloques.push(parrafo("La Figura 4 es el cuadro de comando de Webstation sobre el canal 201, Orden de motor, del dispositivo ESP32 banda 01. El operador escribe 1 o 0 y pulsa Execute. Ese valor no viaja del navegador al pin: Webstation se lo entrega a Server, Communicator lo publica en a01/banda/01/cmd/motor con QoS 1 y el gemelo confirma el nuevo estado en el canal 109. La consigna se cambia igual, en el canal 202. En el ensayo de la tabla, esa misma vía llevó la consigna de " + t2.setpoint_velocidad + " % a " + t3.setpoint_velocidad + " % y la velocidad real quedó en " + num(t3.velocidad_real, 1) + " %. El atasco de la tabla, con motor en " + prueba.atasco.motor + " y presencia en " + prueba.atasco.presencia + ", usa el canal 207 con valor 2 y se ve en el mímico como alarma R2."));
  bloques.push(figura("A01_fig04_comando_webstation.png"));
  bloques.push(pie("Figura 4. Comando descendente desde Webstation: canal 201, Orden de motor, listo para Execute."));

  bloques.push(titulo("6. Análisis Crítico de la Plataforma IoT"));
  bloques.push(parrafo("La plataforma evaluada es Rapid SCADA 6 con Webstation, que es el dashboard integrado asignado al caso A01. Es software libre y self-hosted. El límite práctico es el PC donde corren Server, Communicator y el broker, no una cuota de un proveedor."));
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
        "Rapid SCADA es libre, corre en el PC del laboratorio y ya trae Webstation, histórico y usuarios. El control descendente es un comando de canal que Communicator publica por MQTT con QoS 1. Las reglas de umbral, banda muerta, retardo y enclavamiento se arman en Automatic Control sin programar el ESP32. El mismo firmware numérico sirve con este broker o con otro que respete los tópicos up/ y cmd/.",
      ]),
      filaAnalisis("Limitaciones de la capa gratuita", [
        "Hace falta instalar Server, Communicator, Webstation y el módulo Automatic Control; no es una cuenta en la nube. En este PC el instalador oficial no estaba disponible y Webstation no llegó a ejecutarse, así que la evidencia medida es del lazo MQTT y no de una sesión del dashboard. No hay TLS en el puerto del broker. La clave inicial de Webstation y las claves MQTT son de aula. El archivo histórico depende del disco del servidor, no de un plan gratuito con tope de dispositivos.",
      ]),
      filaAnalisis("Dificultad del control bidireccional", [
        "Media-baja una vez creado el dispositivo MQTT. El canal de salida 202 publica cmd/velocidad y el dispositivo devuelve la velocidad real en el canal 101. En la sesión de Webstation la consigna y la velocidad real coincidieron en 40. En el ensayo automático la consigna pasó a " + t3.setpoint_velocidad + " % y la velocidad real llegó a " + num(t3.velocidad_real, 1) + " %. Hay que cuidar el retain, el código de comando y que la suscripción de lectura no se confunda con el tópico de escritura.",
      ]),
      filaAnalisis("Curva de aprendizaje", [
        "Media-alta. Hay que entender canales, etiquetas MQTT, la línea de Communicator y los disparadores del módulo, además del firmware. El Administrador concentra esa configuración y Webstation evita armar un tablero aparte. Quien ya usó el IDE de Arduino y un broker local puede seguir el gemelo; el paso nuevo es subir el proyecto A01 y escribir la clave del usuario plataforma.",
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
    "[2] Rapid Software LLC, “Rapid SCADA documentation,” versión 6. [En línea]. Disponible: https://rapidscada.net/docs/en/latest/",
    "[3] Rapid Software LLC, “Automatic Control Module.” [En línea]. Disponible: https://rapidscada.net/docs/en/latest/modules/mod-auto-control",
    "[4] Espressif Systems, “ESP32 Series Datasheet.” [En línea]. Disponible: https://www.espressif.com/sites/default/files/documentation/esp32_datasheet_en.pdf",
    "[5] N. O’Leary, “PubSubClient: A client library for MQTT.” [En línea]. Disponible: https://github.com/knolleary/pubsubclient",
    "[6] B. Blanchon, “ArduinoJson.” [En línea]. Disponible: https://arduinojson.org/",
    "[7] Rapid Software LLC, “MQTT Client Driver.” [En línea]. Disponible: https://github.com/RapidScada/scada-v6",
    "[8] Eclipse Foundation, “Eclipse Mosquitto documentation.” [En línea]. Disponible: https://mosquitto.org/documentation/",
    "[9] Espressif Systems, “ESP32 Arduino core.” [En línea]. Disponible: https://docs.espressif.com/projects/arduino-esp32/",
    "[10] IEC, IEC 62264-1:2013, Enterprise-control system integration — Part 1: Models and terminology, 2013.",
    "[11] Rapid Software LLC, “Webstation,” documentación de Rapid SCADA 6. [En línea]. Disponible: https://rapidscada.net/docs/en/latest/",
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
