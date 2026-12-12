const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const imgDir = path.join(__dirname, "..", "img");

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(ruta, body) {
  const respuesta = await fetch("http://127.0.0.1:8080" + ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!respuesta.ok) throw new Error(`${ruta} ${respuesta.status}`);
  return respuesta.json();
}

async function main() {
  fs.mkdirSync(imgDir, { recursive: true });
  await api("/api/simular", { falla: "normal" });
  await api("/api/ack", {});
  await api("/api/cmd", { comando: "emergencia", valor: 0 });
  await api("/api/cmd", { comando: "desviador", valor: 0 });
  await api("/api/cmd", { comando: "modo", valor: "auto" });
  await api("/api/cmd", { comando: "velocidad", valor: 40 });
  await api("/api/cmd", { comando: "motor", valor: 1 });
  const limite = Date.now() + 25000;
  let telemetria = null;
  while (Date.now() < limite) {
    const respuesta = await fetch("http://127.0.0.1:8080/api/estado");
    const estado = await respuesta.json();
    const t = estado.telemetry || {};
    const limpio = t.estado_motor === 1
      && t.modo_operacion === "auto"
      && t.velocidad_real > 20
      && t.corriente_motor < 2
      && t.emergencia !== 1
      && (!estado.alarmas || estado.alarmas.length === 0);
    if (limpio) {
      telemetria = t;
      break;
    }
    await esperar(400);
  }
  if (!telemetria) throw new Error("La línea no quedó en marcha limpia para la captura");
  await esperar(1200);

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
    args: ["--hide-scrollbars", "--window-size=1920,1080"],
  });
  const page = await browser.newPage();

  await page.goto("http://127.0.0.1:8080", { waitUntil: "networkidle0" });
  await page.waitForFunction(() => {
    const texto = document.getElementById("vel-real");
    return texto && Number(texto.textContent) > 10;
  }, { timeout: 20000 });
  await esperar(800);
  const visual = await page.evaluate(() => ({
    velocidad: document.getElementById("vel-real").textContent,
    consigna: document.getElementById("vel-set").textContent,
    temp: document.getElementById("temp").textContent,
    corriente: document.getElementById("corriente").textContent,
  }));
  await page.screenshot({ path: path.join(imgDir, "A01_fig02_dashboard.png") });

  await page.goto("http://localhost:5000/Login", { waitUntil: "networkidle0" });
  const cajas = await page.$$("input");
  await cajas[0].type("admin");
  await cajas[1].type("scada");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.pathname !== "/Login", { timeout: 20000 });
  await page.waitForFunction(() => {
    const marco = document.querySelector("iframe");
    const texto = marco && marco.contentDocument ? marco.contentDocument.body.innerText : "";
    const match = texto.match(/Velocidad real\s+([0-9]+(?:[.,][0-9]+)?)/);
    return match && Number(match[1].replace(",", ".")) > 15;
  }, { timeout: 25000 });
  await esperar(600);
  await page.screenshot({ path: path.join(imgDir, "A01_fig03_control_bidireccional.png") });

  await page.evaluate(() => {
    const marco = document.querySelector("iframe");
    const boton = marco && marco.contentDocument && marco.contentDocument.querySelector(".item-cmd");
    if (boton) boton.click();
  });
  await esperar(700);
  await page.screenshot({ path: path.join(imgDir, "A01_fig04_alarma_atasco.png") });

  await browser.close();
  const salida = path.join(__dirname, "..", "resultados", "capturas_final.json");
  fs.mkdirSync(path.dirname(salida), { recursive: true });
  fs.writeFileSync(salida, JSON.stringify({ visual, tomado: new Date().toISOString() }, null, 2));
  console.log(JSON.stringify(visual));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
