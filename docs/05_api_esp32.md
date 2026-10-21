# 05 · API de barrera para la ESP32

> **Borrador de la fase 3.** El backend (RPC `barrera_entrada` y `barrera_salida`) ya existe y está probado (`tests.sql` y simulador `barrera.html`). El firmware de la ESP32 y el lector de matrícula **aún no están hechos ni probados**: el sketch de abajo es un punto de partida.

Resumen rápido de la API: `supabase/ESP32_API.md`. Reglas de negocio completas: [02_base_de_datos.md](02_base_de_datos.md#rpc).

## Petición

| Elemento | Valor |
|---|---|
| Método | `POST` |
| URL entrada | `https://qyxjqopmgjambavznnqo.supabase.co/rest/v1/rpc/barrera_entrada` |
| URL salida | `https://qyxjqopmgjambavznnqo.supabase.co/rest/v1/rpc/barrera_salida` |
| Cabecera `apikey` | anon key del proyecto |
| Cabecera `Authorization` | `Bearer <anon key>` |
| Cabecera `Content-Type` | `application/json` |
| Cuerpo | `{"p_parking": 1, "p_matricula": "1234ABC", "p_clave": "<clave del dispositivo>"}` |

La matrícula se normaliza en el servidor (mayúsculas, sin espacios ni guiones), así que el lector puede enviarla tal como la lee.

## Respuestas

| HTTP | Cuerpo | Qué hace la ESP32 |
|---|---|---|
| 200 | `{"abrir": true, ...}` | Abre la barrera y muestra `motivo` (y `importe` en la salida) |
| 200 | `{"abrir": false, "motivo": "..."}` | No abre; muestra `motivo` |
| 400 | `{"code": "P0001", "message": "Clave de dispositivo no válida"}` | No abre; avisa de fallo de configuración. **No reintentar** |
| 400 | `{"code": "P0001", "message": "Matrícula vacía"}` | No abre; volver a leer |
| 401 / 403 | error de API key | No abre; anon key mal configurada. No reintentar |
| 5xx, timeout, sin WiFi | — | No abre; reintentar con espera (ver más abajo) |

Ejemplos de cuerpos 200:

```json
{"abrir": true,  "motivo": "Reserva válida",      "localizador": "TK-2026-0007", "tipo": "reserva"}
{"abrir": true,  "motivo": "Entrada sin reserva", "localizador": "TK-2026-0008", "tipo": "sin_reserva"}
{"abrir": false, "motivo": "Parking completo",    "localizador": null, "tipo": null}
{"abrir": true,  "motivo": "Salida con cobro",    "localizador": "TK-2026-0008", "minutos": 120, "importe": 5.28}
```

## Secuencia

```mermaid
sequenceDiagram
  participant L as Lector de matrícula
  participant E as ESP32
  participant SB as Supabase (RPC)
  participant B as Barrera (relé / servo)
  L->>E: matrícula leída
  E->>E: ¿misma matrícula hace menos de 10 s? → ignorar
  E->>SB: POST /rest/v1/rpc/barrera_entrada (o _salida)
  alt HTTP 200 y abrir = true
    SB-->>E: {abrir: true, motivo, ...}
    E->>B: abrir
    E->>E: esperar paso del coche / 6 s
    E->>B: cerrar
  else HTTP 200 y abrir = false
    SB-->>E: {abrir: false, motivo}
    E->>E: mostrar motivo, barrera cerrada
  else HTTP 400 / 401
    SB-->>E: {message}
    E->>E: mostrar error, no reintentar
  else timeout / 5xx
    E->>SB: reintento con espera (máx. 3)
  end
```

## Sketch de ejemplo (Arduino ESP32)

Librerías: núcleo ESP32 de Arduino (`WiFi.h`, `WiFiClientSecure.h`, `HTTPClient.h`) y **ArduinoJson** 7. La lectura de matrícula se simula por el monitor serie (`E 1234ABC` o `S 1234ABC`) hasta tener el lector real.

```cpp
// Borrador fase 3 · Parking Tarragona · Mèdol Sistemes
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// --- Configuración (en un fichero secrets.h fuera de Git) ---
const char* WIFI_SSID   = "<ssid>";
const char* WIFI_PASS   = "<password>";
const char* SUPABASE    = "https://qyxjqopmgjambavznnqo.supabase.co";
const char* ANON_KEY    = "<anon key>";
const char* CLAVE_DISP  = "<clave del dispositivo>";
const int   ID_PARKING  = 1;
const int   PIN_BARRERA = 26;   // relé o señal del servo

struct Resultado { bool ok; bool abrir; bool reintentar; String motivo; };

void conectarWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(250);
}

Resultado llamar(const char* fn, const String& matricula) {
  Resultado r = {false, false, true, "Sin conexión"};
  conectarWiFi();
  if (WiFi.status() != WL_CONNECTED) return r;

  WiFiClientSecure cliente;
  cliente.setInsecure();  // shortcut: no valida el certificado; en producción usar setCACert() con la CA raíz
  HTTPClient http;
  http.setTimeout(5000);
  http.begin(cliente, String(SUPABASE) + "/rest/v1/rpc/" + fn);
  http.addHeader("apikey", ANON_KEY);
  http.addHeader("Authorization", String("Bearer ") + ANON_KEY);
  http.addHeader("Content-Type", "application/json");

  JsonDocument cuerpo;
  cuerpo["p_parking"] = ID_PARKING;
  cuerpo["p_matricula"] = matricula;
  cuerpo["p_clave"] = CLAVE_DISP;
  String json; serializeJson(cuerpo, json);

  int codigo = http.POST(json);
  String resp = codigo > 0 ? http.getString() : "";
  http.end();

  JsonDocument doc;
  bool parseado = !deserializeJson(doc, resp);
  if (codigo == 200 && parseado) {
    r = {true, doc["abrir"] | false, false, doc["motivo"] | ""};
    if (doc["importe"].is<float>()) r.motivo += " " + String(doc["importe"].as<float>(), 2) + " EUR";
  } else if (codigo >= 400 && codigo < 500) {
    r = {false, false, false, parseado ? String(doc["message"] | "Error") : "Error " + String(codigo)};
  } else {
    r = {false, false, true, "Error " + String(codigo)};  // 5xx o fallo de red
  }
  return r;
}

Resultado llamarConReintentos(const char* fn, const String& matricula) {
  Resultado r;
  for (int intento = 0; intento < 3; intento++) {
    r = llamar(fn, matricula);
    if (!r.reintentar) break;
    delay(500 * (1 << intento));  // 0,5 s, 1 s, 2 s
  }
  return r;
}

void moverBarrera(bool abrir) { digitalWrite(PIN_BARRERA, abrir ? HIGH : LOW); }

String ultima; unsigned long tUltima = 0;

void procesar(bool entrada, const String& matricula) {
  if (matricula == ultima && millis() - tUltima < 10000) return;  // evita lecturas repetidas
  ultima = matricula; tUltima = millis();
  Resultado r = llamarConReintentos(entrada ? "barrera_entrada" : "barrera_salida", matricula);
  Serial.printf("%s %s -> %s (%s)\n", entrada ? "ENTRADA" : "SALIDA", matricula.c_str(),
                r.abrir ? "ABRIR" : "NO ABRIR", r.motivo.c_str());
  if (r.ok && r.abrir) {   // solo se abre con respuesta 200 y abrir = true
    moverBarrera(true);
    delay(6000);
    moverBarrera(false);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_BARRERA, OUTPUT);
  moverBarrera(false);
  conectarWiFi();
}

void loop() {
  // Simulación del lector: "E 1234ABC" o "S 1234ABC" por el monitor serie
  if (Serial.available()) {
    String linea = Serial.readStringUntil('\n'); linea.trim();
    if (linea.length() > 2) procesar(linea[0] == 'E' || linea[0] == 'e', linea.substring(2));
  }
}
```

## Manejo de errores y reintentos

- **Fallo seguro**: ante cualquier duda (sin red, timeout, error), la barrera **no se abre**. En la salida, un operador debe poder abrir manualmente.
- **Reintentar solo errores transitorios** (sin WiFi, timeout, 5xx), como máximo 3 veces con espera creciente. Los 4xx no se reintentan: repetir no los arregla.
- **Ojo con reintentar la salida**: si la primera petición llegó al servidor pero se perdió la respuesta, la estancia ya está `finalizada` y el reintento devolverá "No hay ninguna estancia en curso". Es seguro (no cobra dos veces), pero hay que tratarlo: mostrar el mensaje y avisar al operador.
- **Lecturas repetidas**: el lector puede leer la misma matrícula varias veces seguidas; el sketch las ignora durante 10 s.
- **Watchdog y reconexión WiFi**: pendientes de añadir en la versión real.

## Notas de seguridad

- La anon key no es secreta, pero la **clave del dispositivo sí**. Guárdala en `secrets.h` (en `.gitignore`) o en NVS/Preferences, nunca en el repositorio.
- Cambia las claves demo `demo-esp32-<id>` antes de instalar nada real (ver [04_despliegue.md](04_despliegue.md#5-cambiar-las-claves-de-los-dispositivos)). En la base de datos solo se guarda el hash bcrypt.
- Cada clave solo sirve para su parking.
- `setInsecure()` desactiva la validación del certificado TLS: vale para la maqueta, pero en una instalación real hay que fijar la CA raíz con `setCACert()`.
- Nunca uses la `service_role` key en el dispositivo.
- Todas las lecturas quedan en `acceso` y `log_auditoria`; el administrador las ve en "Últimos accesos".

## Pendiente en la fase 3

- Elegir lector o cámara de matrícula e integrarlo (sustituir la lectura por serie).
- Montaje físico de la barrera (relé o servo) y sensor de paso del coche.
- Validación TLS con CA, `secrets.h`, watchdog.
- Pruebas reales con la ESP32 (aún no hay resultados).
