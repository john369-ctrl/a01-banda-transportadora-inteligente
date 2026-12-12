const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const base = "http://127.0.0.1:8080";
const imgDir = path.join(__dirname, "..", "img");
const chrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(ruta, body) {
  const respuesta = await fetch(base + ruta, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!respuesta.ok) throw new Error(`${ruta} ${respuesta.status} ${await respuesta.text()}`);
  return respuesta.json();
}

async function hasta(descripcion, predicado, timeoutMs) {
  const inicio = Date.now();
  while (Date.now() - inicio < timeoutMs) {
    const estado = await api("/api/estado");
    if (predicado(estado)) return estado;
    await esperar(300);
  }
  throw new Error("Tiempo agotado: " + descripcion);
}

async function main() {
  fs.mkdirSync(imgDir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
    args: ["--hide-scrollbars", "--force-device-scale-factor=1", "--window-size=1920,1080"],
  });
  const page = await browser.newPage();

  const archivo = path.join(__dirname, "arquitectura.html").replace(/\\/g, "/");
  await page.goto("file:///" + archivo, { waitUntil: "networkidle0" });
  await page.screenshot({ path: path.join(imgDir, "A01_fig01_arquitectura.png") });

  await api("/api/simular", { falla: "normal" });
  await api("/api/ack", {});
  await api("/api/cmd", { comando: "emergencia", valor: 0 });
  await api("/api/cmd", { comando: "desviador", valor: 0 });
  await api("/api/cmd", { comando: "modo", valor: "auto" });
  await api("/api/cmd", { comando: "velocidad", valor: 65 });
  await api("/api/cmd", { comando: "motor", valor: 1 });
  await hasta(
    "línea en marcha con una pieza",
    (e) => e.online && e.telemetry && e.telemetry.velocidad_real > 30 && e.telemetry.pos_pieza >= 0 && e.alarmas.length === 0,
    25000
  );

  await page.goto(base, { waitUntil: "networkidle0" });
  await page.waitForFunction(
    () => window.__a01 && window.__a01.online && window.__a01.telemetry && window.__a01.telemetry.velocidad_real > 25,
    { timeout: 15000 }
  );
  await esperar(1200);
  const figura2 = await api("/api/estado");
  await page.screenshot({ path: path.join(imgDir, "A01_fig02_dashboard.png") });

  await page.evaluate(() => {
    const slider = document.getElementById("rango-vel");
    slider.value = "85";
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    slider.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForFunction(() => document.getElementById("cmd-log").innerText.includes("cmd/velocidad = 85"), { timeout: 10000 });
  const figura3 = await hasta("consigna 85 aplicada", (e) => e.telemetry.setpoint_velocidad === 85 && e.telemetry.velocidad_real > 45, 10000);
  await esperar(700);
  await page.screenshot({ path: path.join(imgDir, "A01_fig03_control_bidireccional.png") });

  await page.click("#btn-atasco");
  await page.waitForFunction(() => document.getElementById("alarmas").innerText.includes("R2 Atasco"), { timeout: 15000 });
  await esperar(500);
  const figura4 = await api("/api/estado");
  await page.screenshot({ path: path.join(imgDir, "A01_fig04_alarma_atasco.png") });
  fs.mkdirSync(path.join(__dirname, "..", "resultados"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "resultados", "figuras.json"), JSON.stringify({ figura2, figura3, figura4 }, null, 2));

  await api("/api/simular", { falla: "normal" });
  await api("/api/ack", {});
  await browser.close();

  for (const nombre of fs.readdirSync(imgDir).filter((n) => n.endsWith(".png"))) {
    const buf = fs.readFileSync(path.join(imgDir, nombre));
    console.log(nombre, buf.readUInt32BE(16) + "x" + buf.readUInt32BE(20));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
