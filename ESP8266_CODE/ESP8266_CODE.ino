#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>

// ── LCD ───────────────────────────────────────────────────────
LiquidCrystal_I2C lcd(0x27, 16, 2);

// ── WiFi ──────────────────────────────────────────────────────
const char* ssid     = "ECE- Netgear";
const char* password = "ece@nitttrc";

// ── Server ────────────────────────────────────────────────────
const char* serverIP   = "192.168.14.157";
const int   serverPort = 5000;

// ── Sensor pins ───────────────────────────────────────────────
#define TRIG  D5
#define ECHO  D6
#define IRPIN D7

// ── Slot config ───────────────────────────────────────────────
const char* slot1Id = "A-01";   // Ultrasonic
const char* slot2Id = "A-02";   // IR

#define US_THRESHOLD  10.0   // cm — tweak as needed

// ── State (only POST when status changes) ─────────────────────
String lastSlot1 = "";
String lastSlot2 = "";

// ─────────────────────────────────────────────────────────────
void connectWiFi() {
  Serial.print("Connecting to WiFi");
  WiFi.begin(ssid, password);
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED && tries < 40) {
    delay(500);
    Serial.print(".");
    tries++;
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nWiFi connected — " + WiFi.localIP().toString());
  } else {
    Serial.println("\nWiFi failed — restarting");
    ESP.restart();
  }
}

// ─────────────────────────────────────────────────────────────
bool postUpdate(const char* slotNumber, const char* sensorId,
                float distance, const String& status) {

  WiFiClient client;
  HTTPClient http;

  String url = String("http://") + serverIP + ":" + serverPort + "/api/update";
  http.begin(client, url);
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(5000);

  String payload = "{\"distance\":"      + String(distance, 2)   +
                   ",\"slotNumber\":\"" + String(slotNumber)     + "\"" +
                   ",\"sensorId\":\""   + String(sensorId)       + "\"" +
                   ",\"status\":\""     + status                 + "\"}";

  Serial.println("[POST] " + payload);
  int code = http.POST(payload);

  if (code == 200 || code == 201) {
    Serial.println("[POST] OK " + String(code));
    http.end();
    return true;
  } else if (code < 0) {
    Serial.println("[POST] Failed: " + HTTPClient::errorToString(code));
  } else {
    Serial.println("[POST] HTTP error: " + String(code));
  }
  http.end();
  return false;
}

// ─────────────────────────────────────────────────────────────
void setup() {
  Serial.begin(115200);
  delay(200);

  // LCD
  Wire.begin();
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0); lcd.print(" Smart Parking  ");
  lcd.setCursor(0, 1); lcd.print("  Loading...    ");
  delay(1500);

  // Sensor pins
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(IRPIN, INPUT);

  // WiFi
  lcd.clear();
  lcd.setCursor(0, 0); lcd.print("Connecting WiFi");
  connectWiFi();

  lcd.clear();
  lcd.setCursor(0, 0); lcd.print("WiFi OK!");
  lcd.setCursor(0, 1); lcd.print(WiFi.localIP().toString());
  delay(2000);
  lcd.clear();
}

// ─────────────────────────────────────────────────────────────
void loop() {

  // ── Reconnect if dropped ────────────────────────────────────
  if (WiFi.status() != WL_CONNECTED) {
    lcd.setCursor(0, 1); lcd.print("WiFi lost...    ");
    WiFi.begin(ssid, password);
    delay(3000);
    return;
  }

  // ── Slot 1 — Ultrasonic ─────────────────────────────────────
  digitalWrite(TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG, LOW);

  long duration = pulseIn(ECHO, HIGH, 30000);
  float distance = duration * 0.034 / 2.0;
  String slot1Status = (distance > 0 && distance < US_THRESHOLD) ? "occupied" : "free";

  // ── Slot 2 — IR ─────────────────────────────────────────────
  bool irDetected = (digitalRead(IRPIN) == LOW);
  String slot2Status = irDetected ? "occupied" : "free";
  float irDistance = irDetected ? 5.0 : 100.0;

  // ── Serial debug ────────────────────────────────────────────
  Serial.printf("S1 dist=%.1fcm [%s]  |  S2 IR=%s [%s]\n",
    distance,
    slot1Status.c_str(),
    irDetected ? "LOW" : "HIGH",
    slot2Status.c_str());

  // ── POST only on status change ──────────────────────────────
  if (slot1Status != lastSlot1) {
    if (postUpdate(slot1Id, "HC-SR04", distance, slot1Status))
      lastSlot1 = slot1Status;
  }
  if (slot2Status != lastSlot2) {
    if (postUpdate(slot2Id, "IR-SENSOR", irDistance, slot2Status))
      lastSlot2 = slot2Status;
  }

  // ── LCD ─────────────────────────────────────────────────────
  lcd.setCursor(0, 0);
  lcd.print("S1:");
  lcd.print(slot1Status == "occupied" ? "Occ " : "Free");
  lcd.print(" S2:");
  lcd.print(slot2Status == "occupied" ? "Occ " : "Free");

  lcd.setCursor(0, 1);
  int total = (slot1Status == "occupied" ? 1 : 0) +
              (slot2Status == "occupied" ? 1 : 0);
  if (total == 0)      lcd.print("All slots free! ");
  else if (total == 2) lcd.print("Parking full!   ");
  else                 lcd.print("1 slot occupied ");

  delay(500);
}