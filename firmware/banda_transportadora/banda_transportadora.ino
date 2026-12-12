/*
 * A01 — Banda transportadora inteligente
 * Firmware ESP32 (Arduino) con el mismo contrato MQTT que el gemelo digital.
 *
 * Librerías: PubSubClient (Nick O'Leary) y ArduinoJson 6 o 7.
 * La lógica de rechazo por peso vive en la plataforma. Este firmware aplica
 * los comandos y, además, detiene el motor en local si hay emergencia,
 * sobretemperatura, sobrecarga o atasco, para no depender del enlace.
 *
 * Pines:
 *   18 PWM motor, 19 enable motor, 21 desviador, 22 lámpara de alarma
 *   16 barrera (LOW = objeto), 17 paro físico (LOW = emergencia)
 *   25 tacómetro (flanco), 26 prueba de atasco (LOW = forzar)
 *   34 peso ADC, 35 corriente ADC, 32 temperatura ADC
 */

#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>

const char* WIFI_SSID = "IOT_UTMACH";
const char* WIFI_PASS = "cambiar_clave";
const char* MQTT_HOST = "192.168.1.50";
const uint16_t MQTT_PORT = 1884;
const char* MQTT_USER = "banda01";
const char* MQTT_PASS = "BandaA01-2026";
const char* DEVICE_ID = "esp32-banda-01";

const char* TOPIC_TELEMETRIA = "a01/banda/01/telemetria";
const char* TOPIC_COMANDOS = "a01/banda/01/cmd/#";

const int PIN_PWM = 18;
const int PIN_ENABLE = 19;
const int PIN_DESVIADOR = 21;
const int PIN_ALARMA = 22;
const int PIN_PRESENCIA = 16;
const int PIN_EMERGENCIA_FISICA = 17;
const int PIN_TACO = 25;
const int PIN_PRUEBA_ATASCO = 26;
const int PIN_PESO = 34;
const int PIN_CORRIENTE = 35;
const int PIN_TEMP = 32;

const float PESO_MIN = 350.0f;
const float PESO_MAX = 650.0f;
const float TEMP_PARO = 80.0f;
const float CORRIENTE_PARO = 2.8f;

volatile uint32_t pulsos = 0;
bool encoderVivo = false;

bool motor = false;
int setpoint = 40;
bool desviador = false;
bool emergencia = false;
String modo = "auto";
uint32_t conteoPiezas = 0;
uint32_t conteoRechazos = 0;
bool presenciaAnterior = false;
float velReal = 0;
uint32_t jamDesde = 0;
uint32_t ultimaPublicacion = 0;

WiFiClient wifi;
PubSubClient mqtt(wifi);

void IRAM_ATTR onPulso() { pulsos++; }

float leerPeso() {
  return (analogRead(PIN_PESO) / 4095.0f) * 1500.0f;
}

float leerCorriente() {
  return (analogRead(PIN_CORRIENTE) / 4095.0f) * 5.0f;
}

float leerTemperatura() {
  // En Wokwi el potenciómetro representa la NTC: 20 °C a 110 °C.
  return 20.0f + (analogRead(PIN_TEMP) / 4095.0f) * 90.0f;
}

void escribirPwm(int duty) {
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWrite(PIN_PWM, duty);
#else
  ledcWrite(0, duty);
#endif
}

void aplicarSalidas(bool alarma) {
  float objetivo = (emergencia || !motor) ? 0 : setpoint;
  escribirPwm((int)(objetivo * 255.0f / 100.0f));
  digitalWrite(PIN_ENABLE, motor && !emergencia ? HIGH : LOW);
  digitalWrite(PIN_DESVIADOR, desviador ? HIGH : LOW);
  digitalWrite(PIN_ALARMA, alarma ? HIGH : LOW);
}

void publicar(float peso, bool presencia, float temp, float corriente, float pos) {
#if ARDUINOJSON_VERSION_MAJOR >= 7
  JsonDocument doc;
#else
  StaticJsonDocument<512> doc;
#endif
  doc["deviceId"] = DEVICE_ID;
  doc["velocidad_real"] = velReal;
  doc["setpoint_velocidad"] = setpoint;
  doc["conteo_piezas"] = conteoPiezas;
  doc["conteo_rechazos"] = conteoRechazos;
  doc["peso_pieza"] = presencia ? peso : 0;
  doc["presencia_objeto"] = presencia ? 1 : 0;
  doc["temp_motor"] = temp;
  doc["corriente_motor"] = corriente;
  doc["estado_motor"] = motor ? 1 : 0;
  doc["estado_desviador"] = desviador ? 1 : 0;
  doc["emergencia"] = emergencia ? 1 : 0;
  doc["modo_operacion"] = modo;
  doc["pos_pieza"] = pos;
  doc["wifi_rssi"] = WiFi.RSSI();

  char buffer[512];
  serializeJson(doc, buffer);
  mqtt.publish(TOPIC_TELEMETRIA, buffer);

  pubNum("velocidad_real", velReal, 1);
  pubNum("setpoint_velocidad", setpoint, 0);
  pubNum("conteo_piezas", conteoPiezas, 0);
  pubNum("conteo_rechazos", conteoRechazos, 0);
  pubNum("peso_pieza", presencia ? peso : 0, 0);
  pubNum("presencia_objeto", presencia ? 1 : 0, 0);
  pubNum("temp_motor", temp, 1);
  pubNum("corriente_motor", corriente, 2);
  pubNum("estado_motor", motor ? 1 : 0, 0);
  pubNum("estado_desviador", desviador ? 1 : 0, 0);
  pubNum("emergencia", emergencia ? 1 : 0, 0);
  pubNum("modo_operacion", strcmp(modo, "auto") == 0 ? 1 : 0, 0);
  pubNum("pos_pieza", pos, 1);
  pubNum("wifi_rssi", WiFi.RSSI(), 0);
  pubNum("enlace", 1, 0);
}

void pubNum(const char* nombre, float valor, int decimales) {
  char topic[64];
  char cuerpo[16];
  snprintf(topic, sizeof(topic), "a01/banda/01/up/%s", nombre);
  snprintf(cuerpo, sizeof(cuerpo), "%.*f", decimales, valor);
  mqtt.publish(topic, cuerpo);
}

void callback(char* topic, byte* payload, unsigned int length) {
  char mensaje[48];
  unsigned int n = length < sizeof(mensaje) - 1 ? length : sizeof(mensaje) - 1;
  memcpy(mensaje, payload, n);
  mensaje[n] = '\0';

  String t(topic);
  if (t.endsWith("/motor")) motor = strcmp(mensaje, "1") == 0;
  else if (t.endsWith("/velocidad")) setpoint = constrain(atoi(mensaje), 0, 100);
  else if (t.endsWith("/desviador")) desviador = strcmp(mensaje, "1") == 0;
  else if (t.endsWith("/emergencia")) {
    emergencia = strcmp(mensaje, "1") == 0;
    if (emergencia) {
      motor = false;
      setpoint = 0;
    }
  } else if (t.endsWith("/modo")) {
    if (strcmp(mensaje, "auto") == 0 || strcmp(mensaje, "1") == 0) modo = "auto";
    if (strcmp(mensaje, "manual") == 0 || strcmp(mensaje, "0") == 0) modo = "manual";
  } else if (t.endsWith("/reset_conteo")) {
    conteoPiezas = 0;
    conteoRechazos = 0;
  }
}

void intentarMqtt() {
  static uint32_t ultimoIntento = 0;
  if (mqtt.connected() || millis() - ultimoIntento < 2000) return;
  ultimoIntento = millis();
  if (mqtt.connect(DEVICE_ID, MQTT_USER, MQTT_PASS)) {
    mqtt.subscribe(TOPIC_COMANDOS, 1);
  }
}

void setup() {
  pinMode(PIN_ENABLE, OUTPUT);
  pinMode(PIN_DESVIADOR, OUTPUT);
  pinMode(PIN_ALARMA, OUTPUT);
  pinMode(PIN_PRESENCIA, INPUT_PULLUP);
  pinMode(PIN_EMERGENCIA_FISICA, INPUT_PULLUP);
  pinMode(PIN_PRUEBA_ATASCO, INPUT_PULLUP);
  pinMode(PIN_TACO, INPUT);
#if defined(ESP_ARDUINO_VERSION_MAJOR) && ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttach(PIN_PWM, 20000, 8);
#else
  ledcSetup(0, 20000, 8);
  ledcAttachPin(PIN_PWM, 0);
#endif
  attachInterrupt(digitalPinToInterrupt(PIN_TACO), onPulso, RISING);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) delay(400);

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(callback);
  mqtt.setBufferSize(512);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) WiFi.reconnect();
  if (!mqtt.connected()) intentarMqtt();
  else mqtt.loop();

  if (digitalRead(PIN_EMERGENCIA_FISICA) == LOW) {
    emergencia = true;
    motor = false;
    setpoint = 0;
  }

  bool presencia = digitalRead(PIN_PRESENCIA) == LOW || digitalRead(PIN_PRUEBA_ATASCO) == LOW;
  bool forzarAtasco = digitalRead(PIN_PRUEBA_ATASCO) == LOW;
  float peso = leerPeso();
  float temp = leerTemperatura();
  float corriente = leerCorriente();

  uint32_t cuenta = pulsos;
  pulsos = 0;
  if (cuenta > 0) encoderVivo = true;
  float objetivo = (emergencia || !motor || forzarAtasco) ? 0 : setpoint;
  if (encoderVivo) velReal = min(100.0f, cuenta * 10.0f);
  else velReal += (objetivo - velReal) * 0.25f;
  if (forzarAtasco) velReal = 0;

  if (presencia && !presenciaAnterior && desviador && (peso < PESO_MIN || peso > PESO_MAX)) {
    // El conteo de rechazo se cierra cuando la pieza sale del sensor con desviador activo.
  }
  if (!presencia && presenciaAnterior) {
    if (desviador) conteoRechazos++;
    else conteoPiezas++;
  }
  presenciaAnterior = presencia;

  if (motor && presencia && velReal < 5.0f) {
    if (jamDesde == 0) jamDesde = millis();
    if (millis() - jamDesde > 4000) motor = false;
  } else {
    jamDesde = 0;
  }
  if (temp >= TEMP_PARO || corriente >= CORRIENTE_PARO) motor = false;

  bool alarma = emergencia || temp >= 70.0f || corriente >= CORRIENTE_PARO || (motor == false && jamDesde > 0);
  aplicarSalidas(alarma);

  if (millis() - ultimaPublicacion >= 500) {
    float pos = presencia ? 70.0f : -1.0f;
    publicar(peso, presencia, temp, corriente, pos);
    ultimaPublicacion = millis();
  }
}
