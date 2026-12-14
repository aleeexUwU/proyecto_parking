# Parking Tarragona · Mèdol Sistemes · Fase 3 (IoT)
# Barrera física con ESP32 + MicroPython. Se suscribe por MQTT (TLS + usuario/contraseña)
# a parking/<id>/barrera/<sentido>/cmd y abre la barrera cuando recibe {"accion": "abrir"}.
import json, time, ssl, machine, network
from machine import Pin, PWM
from umqtt.simple import MQTTClient
import config

# SENTIDO = "ambas": una sola placa atiende entrada y salida (maqueta con una barrera)
# ID_PARKING = "todos": la maqueta hace de barrera de cualquier parking
SUB = "+" if config.SENTIDO == "ambas" else config.SENTIDO
PK  = "+" if config.ID_PARKING == "todos" else str(config.ID_PARKING)
PK_DEF = "1" if PK == "+" else PK          # parking para el Last Will y el estado inicial
T_CMD    = "parking/%s/barrera/%s/cmd" % (PK, SUB)
T_ESTADO = "parking/%s/barrera/%s/estado" % (PK_DEF, "entrada" if SUB == "+" else SUB)
CLIENT_ID = "esp32-p%s-%s" % (config.ID_PARKING, config.SENTIDO)

led_v = Pin(config.PIN_LED_V, Pin.OUT)
led_r = Pin(config.PIN_LED_R, Pin.OUT)
servo = PWM(Pin(config.PIN_SERVO), freq=50)

def angulo(grados):
    # SG90: 0,5 ms (0°) .. 2,5 ms (180°) en un periodo de 20 ms
    us = 500 + int(grados * 2000 / 180)
    servo.duty_u16(int(us * 65535 / 20000))

def barrera(abierta):
    angulo(90 if abierta else 0)
    led_v.value(1 if abierta else 0)
    led_r.value(0 if abierta else 1)

def publicar(cliente, estado, extra=None, sentido=None, parking=None):
    sentido = sentido or (config.SENTIDO if SUB != "+" else "entrada")
    parking = parking or PK_DEF
    msg = {"estado": estado, "parking": int(parking), "sentido": sentido}
    if extra: msg.update(extra)
    try:
        cliente.publish("parking/%s/barrera/%s/estado" % (parking, sentido),
                        json.dumps(msg), retain=True, qos=1)
    except Exception as e:
        print("No se pudo publicar estado:", e)

cliente = None
pendiente = None   # orden recibida; se ejecuta fuera del callback

def al_recibir(topic, msg):
    global pendiente
    try:
        datos = json.loads(msg)
    except ValueError:
        print("Mensaje no válido:", msg); return
    print("Orden:", datos)
    if datos.get("accion") == "abrir":
        partes = topic.decode().split("/")
        datos["_parking"], datos["_sentido"] = partes[1], partes[3]
        pendiente = datos

def contexto_tls():
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.verify_mode = ssl.CERT_REQUIRED          # valida el certificado del broker con nuestra CA
    with open(config.CA_FILE, "rb") as f:
        ctx.load_verify_locations(cadata=f.read())
    return ctx

def conectar_mqtt():
    c = MQTTClient(CLIENT_ID, config.MQTT_HOST, port=config.MQTT_PORT,
                   user=config.MQTT_USER, password=config.MQTT_PASS,
                   keepalive=30, ssl=contexto_tls())
    # Last Will: si la ESP32 se cae, el broker publica "offline"
    c.set_last_will(T_ESTADO, json.dumps({"estado": "offline", "parking": int(PK_DEF),
                                          "sentido": config.SENTIDO}), retain=True, qos=1)
    c.set_callback(al_recibir)
    c.connect()
    c.subscribe(T_CMD, qos=1)
    print("MQTT conectado a %s:%d, escuchando %s" % (config.MQTT_HOST, config.MQTT_PORT, T_CMD))
    publicar(c, "cerrada")
    return c

def abrir_y_cerrar(orden):
    print("ABRIENDO barrera:", orden.get("matricula"), orden.get("motivo"))
    barrera(True)
    sentido, parking = orden.get("_sentido"), orden.get("_parking")
    publicar(cliente, "abierta", {"matricula": orden.get("matricula"), "motivo": orden.get("motivo")}, sentido, parking)
    t = time.time()
    while time.time() - t < config.SEGUNDOS_ABIERTA:
        cliente.check_msg()        # mantiene viva la conexión mientras está abierta
        time.sleep(0.1)
    barrera(False)
    publicar(cliente, "cerrada", None, sentido, parking)
    print("Barrera cerrada")

def principal():
    global cliente, pendiente
    barrera(False)                  # fallo seguro: arranca cerrada
    wdt = machine.WDT(timeout=120000)
    ultimo_ping = time.time()
    while True:
        wdt.feed()
        try:
            if cliente is None:
                if not network.WLAN(network.STA_IF).isconnected():
                    import boot; boot.conectar_wifi()
                cliente = conectar_mqtt()
            cliente.check_msg()
            if pendiente:
                orden, pendiente = pendiente, None
                abrir_y_cerrar(orden)
            if time.time() - ultimo_ping > 15:
                cliente.ping(); ultimo_ping = time.time()
            time.sleep(0.05)
        except Exception as e:
            print("Error, reconectando en 5 s:", e)
            barrera(False)
            try: cliente.disconnect()
            except Exception: pass
            cliente = None
            time.sleep(5)

principal()
