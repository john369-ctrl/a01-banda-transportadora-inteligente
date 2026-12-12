const fs = require("fs");
const path = require("path");
const {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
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
const ancho = 9638;
const borde = { style: BorderStyle.SINGLE, size: 4, color: "BFCFDC" };
const bordes = { top: borde, bottom: borde, left: borde, right: borde };

function titulo(texto) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: "1B4F72", space: 1 } },
    spacing: { before: 320, after: 140 },
    children: [new TextRun({ text: texto, font: "Calibri", size: 32, bold: true, color: "1B4F72" })],
  });
}

function subtitulo(texto) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 80 },
    children: [new TextRun({ text: texto, font: "Calibri", size: 26, bold: true, color: "1A5276" })],
  });
}

function parrafo(texto) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { after: 140, line: 288 },
    children: [new TextRun({ text: texto, font: "Calibri", size: 22 })],
  });
}

function paso(numero, texto) {
  return new Paragraph({
    spacing: { after: 80, line: 288 },
    children: [
      new TextRun({ text: numero + ". ", bold: true, font: "Calibri", size: 22, color: "1B4F72" }),
      new TextRun({ text: texto, font: "Calibri", size: 22 }),
    ],
  });
}

function nota(texto) {
  return new Paragraph({
    shading: { type: ShadingType.CLEAR, fill: "FEF9E7" },
    spacing: { before: 60, after: 140 },
    children: [
      new TextRun({ text: "Qué debe ver el ingeniero. ", bold: true, font: "Calibri", size: 22, color: "7D6608" }),
      new TextRun({ text: texto, font: "Calibri", size: 22 }),
    ],
  });
}

function decir(texto) {
  return new Paragraph({
    spacing: { after: 160 },
    children: [
      new TextRun({ text: "Puede decir: ", italics: true, bold: true, font: "Calibri", size: 22, color: "1A5276" }),
      new TextRun({ text: texto, italics: true, font: "Calibri", size: 22 }),
    ],
  });
}

function celda(texto, w, encabezado) {
  return new TableCell({
    width: { size: w, type: WidthType.DXA },
    borders: bordes,
    shading: { type: ShadingType.CLEAR, fill: encabezado ? "1B4F72" : "FFFFFF" },
    margins: { top: 50, bottom: 50, left: 80, right: 80 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({
      children: [new TextRun({
        text: texto,
        font: "Calibri",
        size: 20,
        bold: Boolean(encabezado),
        color: encabezado ? "FFFFFF" : "1C2833",
      })],
    })],
  });
}

function tabla(filas, anchos) {
  return new Table({
    width: { size: ancho, type: WidthType.DXA },
    columnWidths: anchos,
    rows: filas.map((fila, i) => new TableRow({
      tableHeader: i === 0,
      cantSplit: true,
      children: fila.map((texto, k) => celda(texto, anchos[k], i === 0)),
    })),
  });
}

const bloques = [];

bloques.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { after: 60 },
  children: [new TextRun({ text: "MANUAL DE DEMOSTRACIÓN", bold: true, font: "Calibri", size: 36, color: "1B4F72" })],
}));
bloques.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { after: 40 },
  children: [new TextRun({ text: "A01 · Banda transportadora inteligente", bold: true, font: "Calibri", size: 28, color: "1A5276" })],
}));
bloques.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { after: 200 },
  children: [new TextRun({
    text: "John Efren Medina Tachon  ·  Jim Joser Jaramillo Cajilima",
    font: "Calibri",
    size: 22,
    color: "566573",
  })],
}));
bloques.push(parrafo("Este manual abre el caso A01 delante del ingeniero: Rapid SCADA 6, el dashboard integrado Webstation, el enlace MQTT y las fallas. El gemelo se comporta como el ESP32 y obedece los mismos comandos. No hace falta el banco físico."));
bloques.push(parrafo("En esta computadora Webstation ya queda en http://localhost:5000. Usuario admin, clave scada. Proyecto: rapidscada/A01/A01.rsproj. Repositorio: https://github.com/john369-ctrl/a01-banda-transportadora-inteligente"));

bloques.push(titulo("Enlaces del día de la exposición"));
bloques.push(parrafo("Abra estos dos enlaces y déjelos en pestañas distintas. El primero es la plataforma que pide el caso. El segundo es la banda que se ve mover. Si alguno no carga, haga doble clic en iniciar_webstation.bat, espere unos diez segundos y vuelva a abrirlos."));
bloques.push(tabla([
  ["Qué abrir", "Enlace"],
  ["Webstation, vista Banda", "http://localhost:5000"],
  ["Usuario de Webstation", "admin"],
  ["Clave de Webstation", "scada"],
  ["Mímico: la banda en movimiento", "http://127.0.0.1:8080"],
  ["Repositorio", "https://github.com/john369-ctrl/a01-banda-transportadora-inteligente"],
  ["Si las páginas no abren", "Doble clic en iniciar_webstation.bat"],
], [4200, 5438]));

bloques.push(titulo("1. Antes de entrar al aula"));
bloques.push(paso("1", "Instale Rapid SCADA 6 para Windows, con Server, Communicator y Webstation. Si en Server, Modules no aparece Automatic Control, instale ese módulo. La clave inicial de Webstation es admin / scada. Cámbiela después de la defensa."));
bloques.push(paso("2", "Confirme que Node.js está instalado. En una terminal, node -v debe responder una versión. En la carpeta del proyecto, si viene de GitHub, ejecute npm install una sola vez."));
bloques.push(paso("3", "Cierre ventanas negras viejas del proyecto. El broker del laboratorio usa el puerto 1884, porque el 1883 ya está ocupado en este PC."));
bloques.push(paso("4", "Tenga a mano el informe Word. El ingeniero puede pedir el enlace de GitHub y la carpeta rapidscada/A01."));

bloques.push(titulo("2. Abrir el sistema"));
bloques.push(paso("1", "Abra el navegador en http://localhost:5000. Si la página no carga, haga doble clic en iniciar_webstation.bat y espere a que se abra sola."));
bloques.push(paso("2", "Inicie sesión con el usuario admin y la clave scada."));
bloques.push(paso("3", "Queda abierta la vista Banda. La primera fila es el dispositivo ESP32 banda 01. Enlace debe valer 1 y la temperatura debe moverse alrededor de 32 °C o más si el motor está en marcha."));
bloques.push(nota("Si Enlace no vale 1, cierre las ventanas negras viejas y vuelva a ejecutar iniciar_webstation.bat. El broker usa el puerto 1884."));
bloques.push(decir("Esta es Webstation, el dashboard integrado del caso A01. El gemelo publica cada tag y Communicator lo muestra en el canal."));

bloques.push(titulo("3. Recorrido de Webstation"));
bloques.push(parrafo("En la vista Banda, señale estas filas. El número es el canal:"));
bloques.push(tabla([
  ["Canal", "Qué decir"],
  ["101 a 115", "Medidas: velocidad, consigna, conteos, peso, presencia, temperatura, corriente, motor, desviador, emergencia, modo, posición, RSSI y enlace."],
  ["120 y 121", "Calculados en Server. 120 es atasco. 121 es peso fuera de rango y modo automático."],
  ["201", "Orden de motor. 1 marcha, 0 paro."],
  ["202", "Consigna de velocidad, de 0 a 100."],
  ["203", "Desviador. Lo mueve la regla de calidad."],
  ["204", "Emergencia operativa. 1 detiene, 0 no rearranca solo."],
  ["205", "Modo. 1 automático, 0 manual."],
  ["207", "Falla del gemelo. 0 normal, 1 peso alto, 2 atasco, 3 sobrecarga, 4 sobretemperatura, 5 corte de enlace."],
], [2200, 7438]));
bloques.push(decir("El comando no sale del navegador hacia el pin. Webstation se lo entrega a Server, Communicator lo publica en cmd/ y el gemelo confirma el estado en el canal de entrada."));

bloques.push(titulo("4. Demostrar la marcha y la velocidad"));
bloques.push(paso("1", "En la fila Orden de motor, canal 201, pulse el cohete rojo. Escriba 1 y pulse Execute."));
bloques.push(paso("2", "El canal 109, estado del motor, pasa a 1. El canal 101, velocidad real, sube hacia la consigna. La corriente, canal 108, se acerca a 1 A."));
bloques.push(paso("3", "En Orden de velocidad, canal 202, pulse el cohete, escriba 85 y pulse Execute. El canal 102 pasa a 85 y el 101 lo sigue sin saltar de golpe."));
bloques.push(paso("4", "Baje el canal 202 a 40. La velocidad real baja hacia 40."));
bloques.push(nota("Hay ida y vuelta: el comando cambia la consigna y la siguiente telemetría devuelve la velocidad medida."));

bloques.push(titulo("5. Demostrar el rechazo por peso"));
bloques.push(paso("1", "Deje el motor en 1 y el canal 205 en 1, modo automático."));
bloques.push(paso("2", "Envíe el canal 207 con valor 1. La siguiente pieza sale a 820 g. La que ya va en la banda no cambia."));
bloques.push(paso("3", "Cuando el canal 106, presencia, valga 1, el canal 105 muestra cerca de 820. El canal 121 pasa a 1 y el módulo ordena el desviador."));
bloques.push(paso("4", "El canal 110 pasa a 1 y, al salir la pieza, el canal 104 de rechazos suma uno."));
bloques.push(paso("5", "Para el modo manual, envíe el canal 205 con valor 0 y otra vez el 207 con valor 1. El aviso puede existir, pero el desviador no debe activarse solo. Vuelva el canal 205 a 1."));
bloques.push(decir("La regla de calidad está escrita en ModAutoControl.xml. En este equipo el módulo está instalado, pero sin clave de registro no ejecuta. El mismo umbral corre en src/rules.js, publica cmd/desviador y Webstation muestra el canal 110 en 1."));

bloques.push(titulo("6. Demostrar atasco, sobrecarga y temperatura"));
bloques.push(paso("1", "Con el motor en marcha, envíe el canal 207 con valor 2. La presencia queda en 1 y la velocidad cae a 0. A los cuatro segundos el canal 109 pasa a 0: el módulo paró el motor."));
bloques.push(paso("2", "Envíe el canal 207 con valor 0 y otra vez el 201 con valor 1."));
bloques.push(paso("3", "Envíe el canal 207 con valor 3. La corriente supera 2,8 A y, cerca de un segundo después, el motor queda en 0."));
bloques.push(paso("4", "Normalice con el canal 207 en 0, dé marcha con el 201 en 1 y suba el 202 a 80. Envíe el canal 207 con valor 4. Sobre 70 °C el módulo baja la consigna a 30. La banda muerta suelta el aviso al bajar a 60 °C. Si llega a 80 °C, el motor se detiene y no arranca solo."));
bloques.push(decir("El retardo del atasco y la banda muerta de la temperatura están escritos en ModAutoControl.xml. En este equipo los aplica src/rules.js, con los mismos segundos y los mismos grados. El ESP32 no decide el rechazo."));

bloques.push(titulo("7. Demostrar el enlace y la emergencia"));
bloques.push(paso("1", "Envíe el canal 207 con valor 5. El gemelo deja de publicar unos doce segundos. A los ocho, Server marca el dispositivo no confiable y el canal de enlace deja de renovarse."));
bloques.push(paso("2", "Espere la reconexión. El canal 115 vuelve a 1."));
bloques.push(paso("3", "Con la banda en marcha, envíe el canal 204 con valor 1. El enclavamiento pone motor y consigna en 0."));
bloques.push(paso("4", "Envíe el canal 204 con valor 0. La banda no arranca. Envíe el canal 201 con valor 1 para mostrar que el rearranque lo decide el operador."));
bloques.push(decir("Este paro es de supervisión. El corte de potencia de la máquina sigue siendo el pulsador cableado."));

bloques.push(titulo("8. Para qué sirve Rapid SCADA"));
bloques.push(parrafo("Rapid SCADA es el sistema de supervisión del caso. No dibuja la banda: vigila el proceso. Webstation es su pantalla. Communicator habla MQTT con el dispositivo. Server guarda los canales, el histórico y los eventos. El operador mira números, manda marchas y consulta la tendencia sin abrir el código."));
bloques.push(parrafo("El mímico de http://127.0.0.1:8080 es la maqueta visual del laboratorio. Sirve para que se vea la caja avanzar, el motor girar y el desviador moverse. La nota la pone Webstation. Si los dos no coinciden, manda el valor de la vista Banda."));

bloques.push(titulo("9. Cómo se conectan el uno con el otro"));
bloques.push(paso("1", "El gemelo, o el ESP32 real, publica cada medio segundo en a01/banda/01/up/velocidad_real, up/peso_pieza y el resto de tags. También manda un JSON en a01/banda/01/telemetria, que usa el mímico."));
bloques.push(paso("2", "Communicator, con el usuario plataforma y el puerto 1884, se suscribe a esos tópicos y entrega cada número a Server. Ahí nace el canal 101, el 105, el 115 y los demás."));
bloques.push(paso("3", "Webstation solo lee Server. Por eso la vista Banda muestra lo mismo que el mímico, con el redondeo del instante."));
bloques.push(paso("4", "Un comando hace el camino inverso. El cohete de Webstation llega a Server, Communicator publica a01/banda/01/cmd/motor o cmd/velocidad, y el gemelo aplica el valor. El mímico se entera por el mismo broker, en el WebSocket del puerto 8080."));
bloques.push(parrafo("No hay un cable entre las dos ventanas del navegador. Las dos miran el broker de 127.0.0.1:1884. Por eso un 1 escrito en el canal 201 enciende la banda de la otra pestaña."));

bloques.push(titulo("10. Cómo se programó"));
bloques.push(tabla([
  ["Pieza", "Dónde está y qué hace"],
  ["Gemelo", "src/sim.js. Publica los tags numéricos y obedece cmd/. Acepta modo 1 o 0, y el canal simular de 0 a 5."],
  ["Reglas de laboratorio", "src/rules.js y los umbrales de src/config.js. Mismo criterio que el XML: peso 350 a 650 g, atasco 4 s, 70 °C, 80 °C y 2,8 A."],
  ["Página visual", "public/index.html, public/app.js y public/styles.css. Dibuja la banda y manda los botones al broker."],
  ["Firmware", "firmware/banda_transportadora/banda_transportadora.ino. El mismo contrato, para el ESP32 físico y Wokwi."],
  ["Canales y MQTT", "rapidscada/A01/. DrvMqttClient_001.xml suscribe up/ y publica cmd/. Cnl.xml define los canales 101 a 207."],
  ["Reglas del caso", "rapidscada/A01/Instances/Default/ScadaServer/Config/ModAutoControl.xml. Es la configuración pedida. El módulo carga, pero sin clave de registro no corre."],
  ["Arranque", "iniciar_webstation.bat levanta el broker, el gemelo, Server, Communicator y Webstation, y abre http://localhost:5000."],
], [2800, 6838]));

bloques.push(titulo("11. Cómo cambiar un valor"));
bloques.push(subtitulo("Cambiar la velocidad el día de la exposición"));
bloques.push(paso("1", "En Webstation, canal 202, cohete rojo, escriba un número de 0 a 100 y pulse Execute. La vista Banda y el mímico pasan a esa consigna."));
bloques.push(paso("2", "En el mímico también vale el deslizador Consigna de velocidad. Publica el mismo cmd/velocidad. No hace falta tocar código."));
bloques.push(paso("3", "Marcha y paro: canal 201 en 1 o en 0. En el mímico son los botones Marcha y Paro."));
bloques.push(subtitulo("Cambiar un umbral"));
bloques.push(parrafo("El peso aceptado está en src/config.js, pesoMinG y pesoMaxG, hoy 350 y 650. La temperatura de aviso es tempAlarmaC 70, la de suelta 60 y la de paro 80. La corriente de paro es corrienteMaxA 2.8. El atasco espera jamSamples muestras de 500 ms, hoy 8, o sea 4 s. Si se cambia un número ahí, hay que cambiar el mismo número en ModAutoControl.xml, en el disparador del canal 120, 121, 107 o 108, para que la configuración del caso y el espejo de laboratorio no se contradigan. Después se reinicia la ventana negra del proyecto."));
bloques.push(subtitulo("Cambiar el modo o inyectar una falla"));
bloques.push(parrafo("Canal 205: 1 automático, 0 manual. En manual el peso fuera de rango no mueve el desviador. Canal 207: 0 normal, 1 peso de 820 g, 2 atasco, 3 sobrecarga, 4 sobretemperatura, 5 corte de enlace. En el mímico son los botones de Pruebas de laboratorio. Esas pruebas solo las atiende el gemelo."));

bloques.push(titulo("12. Cerrar"));
bloques.push(paso("1", "Abra la tendencia de los canales 101, 107 y 108. Esa curva sale del archivo histórico de Server."));
bloques.push(paso("2", "Si piden la configuración, muestre ModAutoControl.xml, DrvMqttClient_001.xml y el firmware."));
bloques.push(paso("3", "Si piden el repositorio, abra https://github.com/john369-ctrl/a01-banda-transportadora-inteligente"));
bloques.push(paso("4", "Para apagar, detenga Webstation, Communicator y Server, y cierre las dos ventanas negras."));

bloques.push(titulo("13. Si algo no se ve"));
bloques.push(tabla([
  ["Síntoma", "Qué hacer"],
  ["Webstation no abre", "Confirme que el servicio o el sitio de Webstation está iniciado. El usuario inicial es admin y la clave scada."],
  ["La vista Banda no tiene datos", "Revise la línea MQTT: 127.0.0.1, puerto 1884, usuario plataforma, clave PlataformaA01-2026. Transmita de nuevo la configuración."],
  ["El puerto 1884 está en uso", "Cierre las ventanas negras anteriores y vuelva a ejecutar iniciar_webstation.bat."],
  ["La banda del mímico se traba", "Recargue http://127.0.0.1:8080. La animación no debe reiniciarse en cada telemetría."],
  ["El desviador no actúa", "El canal 205 debe estar en 1. El peso alto es la pieza siguiente, no la que ya está en el sensor."],
  ["Después de una falla no camina", "Canal 207 en 0 y después canal 201 en 1. Quitar la emergencia no enciende el motor."],
  ["No aparece el módulo de reglas", "Instale Automatic Control y vuelva a transmitir ModAutoControl.xml."],
], [3600, 6038]));

bloques.push(parrafo("Las pruebas de laboratorio solo las atiende el gemelo. En el ESP32 real se usan los pulsadores y potenciómetros del diagrama Wokwi, y la plataforma aplica las mismas reglas."));

const doc = new Document({
  title: "Manual de demostración A01",
  creator: "John Efren Medina Tachon y Jim Joser Jaramillo Cajilima",
  description: "Pasos para abrir y demostrar la banda transportadora inteligente",
  styles: {
    default: { document: { run: { font: "Calibri", size: 22 } } },
    paragraphStyles: [
      {
        id: "Heading1",
        name: "Heading 1",
        basedOn: "Normal",
        next: "Normal",
        quickStyle: true,
        paragraph: { spacing: { before: 320, after: 140 }, outlineLevel: 0 },
        run: { font: "Calibri", size: 32, bold: true, color: "1B4F72" },
      },
      {
        id: "Heading2",
        name: "Heading 2",
        basedOn: "Normal",
        next: "Normal",
        quickStyle: true,
        paragraph: { spacing: { before: 240, after: 80 }, outlineLevel: 1 },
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
          children: [new TextRun({
            text: "UTMACH  ·  Manual de demostración  ·  A01 Banda transportadora inteligente",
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

Packer.toBuffer(doc).then((buffer) => {
  const salida = path.join(root, "Manual_demostracion_ingeniero.docx");
  fs.writeFileSync(salida, buffer);
  console.log(salida, buffer.length);
});
