# 08 · Fase 3 (IoT): barrera física con ESP32, cámara y MQTT

## Arquitectura

```mermaid
flowchart LR
  CAM[Cámara / webcam] --> APP[app_barrera.py<br/>OpenCV + fast-alpr]
  APP -- "rpc barrera_entrada / salida<br/>HTTPS + clave dispositivo" --> SB[(Supabase<br/>PostgreSQL)]
  APP -- "parking/1/barrera/entrada/cmd<br/>MQTT TLS 8883" --> MQ[Mosquitto<br/>usuario+contraseña, ACL, TLS]
  MQ -- cmd --> ESP[ESP32 MicroPython<br/>servo SG90 + LEDs]
  ESP -- "…/estado (retain, LWT)" --> MQ
```

1. La cámara capta el coche; `fast-alpr` detecta la placa y lee el texto. Se acepta cuando coincide con el formato español y se lee igual en 3 frames seguidos.
2. La app llama a `barrera_entrada` o `barrera_salida` en Supabase (la misma lógica que el simulador web: reserva pagada, plazas, cobro de exceso).
3. Si la BD devuelve `abrir: true`, la app publica `{"accion":"abrir", ...}` en `parking/<id>/barrera/<sentido>/cmd`.
4. La ESP32, suscrita a ese topic, sube el servo 90°, enciende el LED verde 6 s y baja. Publica su estado (`abierta`, `cerrada`, `offline` por Last Will).

## Tecnologías

| Pieza | Tecnología |
|---|---|
| Placa | ESP32 DevKit (ESP32-WROOM-32) con MicroPython 1.23+ |
| Actuador | Servo SG90 (barrera) + LED verde/rojo |
| Broker | Eclipse Mosquitto 2 en Docker |
| App | Python 3.10+, OpenCV, fast-alpr (YOLOv9 + OCR ONNX), paho-mqtt 2, requests |
| BD | Supabase (RPC existentes `barrera_entrada` / `barrera_salida`) |

## Montaje

| Componente | Pin ESP32 |
|---|---|
| Servo SG90 señal (naranja) | GPIO 13 |
| Servo + (rojo) | 5V / VIN |
| Servo − (marrón) | GND |
| LED verde (+ resistencia 220 Ω) | GPIO 2 |
| LED rojo (+ resistencia 220 Ω) | GPIO 4 |

GND común entre servo y ESP32. Si el servo hace reiniciar la placa, aliméntalo aparte (5 V) uniendo masas.

## 1. Firmware MicroPython

```bash
pip install esptool mpremote
# Descargar ESP32_GENERIC-<versión>.bin de https://micropython.org/download/ESP32_GENERIC/
esptool.py --chip esp32 --port COM3 erase_flash
esptool.py --chip esp32 --port COM3 --baud 460800 write_flash -z 0x1000 ESP32_GENERIC-<versión>.bin
mpremote connect COM3 run iot/firmware/test_led.py      # comprobación: parpadea el LED
```

(En Windows el puerto es `COMx`, mira el Administrador de dispositivos; puede hacer falta el driver CP210x o CH340.)

## 2. Broker MQTT seguro

```bash
cd iot/mosquitto
./generar_certs.sh 192.168.1.50     # IP del PC con Mosquitto
./crear_usuarios.sh                 # contraseñas de app_parking, barrera_p1, monitor
docker compose up -d
docker logs -f mosquitto_parking
```

Seguridad aplicada:

- **Usuario y contraseña**: `allow_anonymous false`; `passwd` guarda hashes PBKDF2-SHA512 (`mosquitto_passwd`).
- **ACL** (`config/acl`): la app solo escribe órdenes y lee estados; la barrera del parking 1 solo lee órdenes del parking 1 y escribe su estado; `monitor` solo lee. Una barrera no puede abrir otra ni falsificar órdenes.
- **Encriptación**: solo se abre el puerto 8883 con TLS 1.2+. CA propia; la ESP32 y la app **validan** el certificado del broker (`CERT_REQUIRED`), así que no vale un broker falso.
- Además: la clave del dispositivo de Supabase (bcrypt) sigue protegiendo la API, los secretos van en `config.py` / `.env` fuera de Git, la barrera arranca y queda cerrada ante cualquier error (fallo seguro) y tiene watchdog y reconexión.

Prueba de ACL (debe fallar en silencio / desconectar):

```bash
mosquitto_pub -h 192.168.1.50 -p 8883 --cafile certs/ca.crt -u barrera_p1 -P <pass> \
  -t parking/1/barrera/entrada/cmd -m '{"accion":"abrir"}'   # denegado por la ACL
mosquitto_sub -h 192.168.1.50 -p 8883 --cafile certs/ca.crt -u monitor -P <pass> -t 'parking/#' -v
```

## 3. Subir el programa a la ESP32

```bash
cp iot/firmware/config.example.py iot/firmware/config.py   # y rellénalo
mpremote connect COM3 cp iot/mosquitto/certs/ca.der :ca.der
mpremote connect COM3 cp iot/firmware/config.py :config.py
mpremote connect COM3 cp iot/firmware/boot.py :boot.py
mpremote connect COM3 cp iot/firmware/main.py :main.py
mpremote connect COM3 reset && mpremote connect COM3 repl   # ver los logs
```

Si `umqtt` no existe en tu firmware: `mpremote connect COM3 mip install umqtt.simple`.

## 4. Aplicación con cámara

```bash
cd iot/app
python -m venv .venv && .venv\Scripts\activate     # Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env                               # y rellénalo
python app_barrera.py                               # cámara: eliges ENTRAR o SALIR para cada coche
python app_barrera.py --manual                      # demo por teclado (e/s + matrícula)
```

## Demo para la presentación

| Matrícula | Situación | Resultado esperado |
|---|---|---|
| Con reserva web activa | Entra dentro de su franja | Abre · "Reserva válida" |
| Sin reserva, parking con plazas | Entra | Abre · "Entrada sin reserva" (se cobra a la salida) |
| Ya dentro | Vuelve a entrar | No abre · "El vehículo ya está dentro" |
| Cualquiera en salida | Tiene estancia en curso | Abre · cobro de exceso o estancia |
| Sin estancia | Sale | No abre |
| — | Se apaga el broker o la WiFi | No abre (fallo seguro), estado `offline` |

## Notas de la puesta en marcha real (11/12/2026)

- **Driver CH340**: la versión 3.9 de Windows no abría el puerto con la placa clónica; funciona con la **3.5.2019.1** (Catálogo de Microsoft Update).
- **Red**: las WiFi del instituto y de móviles aíslan a los clientes (la ESP32 no ve el PC). Usamos la **zona con cobertura inalámbrica móvil de Windows** (SSID `parking`, 2,4 GHz): el PC es `192.168.137.1` y el certificado del broker se genera para esa IP. Regla de firewall: TCP 8883 solo desde `192.168.137.0/24`.
- **Hora**: TLS valida las fechas del certificado; `boot.py` pone la hora por NTP (sin ella da *"certificate validity starts in the future"*). El país se fija a `ES` para poder usar los canales 12 y 13.
- **Una sola placa**: `SENTIDO = "ambas"` suscribe a `parking/1/barrera/+/cmd` y la misma barrera abre en entrada y salida.
- Mosquitto en Windows: copia `config/mosquitto.windows.conf.example` como `mosquitto.windows.conf`, ajusta la ruta y arranca `mosquitto.exe -c config/mosquitto.windows.conf` (versión nativa, sin Docker).

Prueba superada: entrada sin reserva (abre), segunda entrada (no abre, "ya está dentro"), salida con cobro de 0,04 € (abre), salida sin estancia (no abre). OCR de la placa `1234 BCD` leída correctamente con confianza 1,0.

### Interfaz de la app

Para cada coche: 1) elige el **parking** (Rambla Nova, Estació o Serrallo, con sus plazas libres al momento; clic o teclas 1-3), 2) **ENTRAR** o **SALIR** (clic o E / S), 3) enseña la matrícula. Con el resultado vuelve a la elección de parking. Los textos se dibujan con Pillow y Segoe UI para que salgan acentos, ñ y €. **V** o el botón *VOLVER* regresa sin leer; **Q** cierra. Las reglas las aplica la base de datos y la app las explica al conductor:

| Situación | Mensaje | Barrera |
|---|---|---|
| Entrar estando fuera | Entrada sin reserva / Reserva válida | Abre |
| Entrar estando dentro | Ya estás dentro: no puedes entrar otra vez | No abre |
| Salir estando dentro | Salida con cobro (importe) / sin cargo | Abre |
| Salir sin haber entrado (en ese parking) | No has entrado en este parking: no puedes salir | No abre |

### Varios parkings con una sola placa

- La app guarda una clave de barrera por parking: `CLAVES_DISPOSITIVO=1:…,2:…,3:…` en `.env`.
- La orden va a `parking/<id>/barrera/<sentido>/cmd`. En la maqueta, la ESP32 usa `ID_PARKING = "todos"` y se suscribe a `parking/+/barrera/+/cmd`.
- Para eso tiene su propio usuario MQTT, **`barrera_maqueta`**, con la misma ACL que una barrera real (solo leer órdenes y publicar estados) pero para cualquier parking. En una instalación real cada barrera usaría su usuario de parking (`barrera_p1`, …).

### Panel de administración en tiempo real

`admin.html` se actualiza solo (indicador **● En directo**): ocupación, últimos accesos y reservas.

- Refresco automático cada 3 s mientras la pestaña está visible; no repinta la tabla de reservas si estás cambiando un estado.
- Además se suscribe a **Supabase Realtime** (`acceso` y `reserva`). Para activarlo, ejecuta en el SQL Editor el bloque final de `supabase/schema.sql` (añade las dos tablas a la publicación `supabase_realtime`). Realtime respeta RLS: solo los administradores reciben los cambios.
