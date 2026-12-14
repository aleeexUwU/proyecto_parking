"""Parking Tarragona · Fase 3 · Aplicación de barrera.

Cámara -> lectura de matrícula (fast-alpr) -> RPC de Supabase (barrera_entrada / barrera_salida)
-> si la BD dice abrir, orden MQTT (TLS) a la ESP32 de esa barrera.

Uso:
  python app_barrera.py            # interfaz con cámara: para cada coche eliges ENTRAR o SALIR
  python app_barrera.py --manual   # sin cámara: eliges e/s y escribes la matrícula
"""
import argparse, json, os, re, sys, time
import requests
import paho.mqtt.client as mqtt
from dotenv import load_dotenv

load_dotenv()
SUPABASE = os.environ["SUPABASE_URL"].rstrip("/")
ANON = os.environ["SUPABASE_ANON_KEY"]
CLAVE = os.environ["CLAVE_DISPOSITIVO"]
ID_PARKING = int(os.getenv("ID_PARKING", "1"))
LECTURAS_IGUALES = int(os.getenv("LECTURAS_IGUALES", "3"))
# Matrícula española actual (1234ABC, sin vocales) y antiguas provinciales (T1234AB)
RE_MATRICULA = re.compile(r"^(\d{4}[BCDFGHJKLMNPRSTVWXYZ]{3}|[A-Z]{1,2}\d{4}[A-Z]{1,2})$")


# ---------- MQTT ----------
def conectar_mqtt():
    c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"app-parking-{os.getpid()}")
    c.username_pw_set(os.environ["MQTT_USER"], os.environ["MQTT_PASS"])
    c.tls_set(ca_certs=os.environ["MQTT_CA"])  # valida el certificado del broker
    c.on_message = lambda _c, _u, m: print(f"  [estado] {m.topic}: {m.payload.decode()}")
    c.connect(os.environ["MQTT_HOST"], int(os.getenv("MQTT_PORT", "8883")), keepalive=30)
    c.subscribe(f"parking/{ID_PARKING}/barrera/+/estado", qos=1)
    c.loop_start()
    return c


def ordenar_abrir(cliente, sentido, matricula, motivo):
    topic = f"parking/{ID_PARKING}/barrera/{sentido}/cmd"
    orden = {"accion": "abrir", "matricula": matricula, "motivo": motivo, "ts": int(time.time())}
    info = cliente.publish(topic, json.dumps(orden), qos=1)
    info.wait_for_publish(5)
    print(f"  -> MQTT {topic}: {orden}")


# ---------- Supabase ----------
def consultar_bd(sentido, matricula):
    r = requests.post(
        f"{SUPABASE}/rest/v1/rpc/barrera_{sentido}",
        headers={"apikey": ANON, "Authorization": f"Bearer {ANON}", "Content-Type": "application/json"},
        json={"p_parking": ID_PARKING, "p_matricula": matricula, "p_clave": CLAVE},
        timeout=8,
    )
    if r.status_code == 200:
        return r.json()
    msg = r.json().get("message", r.text) if r.headers.get("content-type", "").startswith("application/json") else r.text
    return {"abrir": False, "motivo": f"Error {r.status_code}: {msg}"}


def procesar(cliente, sentido, matricula):
    print(f"\n[{time.strftime('%H:%M:%S')}] {sentido.upper()} matrícula {matricula}")
    try:
        res = consultar_bd(sentido, matricula)
    except requests.RequestException as e:
        res = {"abrir": False, "motivo": f"Sin conexión con la BD ({e.__class__.__name__})"}
    extra = f" · {res['importe']:.2f} €" if res.get("importe") else ""
    print(f"  BD: abrir={res.get('abrir')} · {res.get('motivo')} · {res.get('localizador') or ''}{extra}")
    if res.get("abrir"):  # fallo seguro: solo se abre con respuesta explícita de la BD
        ordenar_abrir(cliente, sentido, matricula, res.get("motivo"))
    else:
        print("  Barrera CERRADA")
    return res


# ---------- Mensajes claros para el conductor ----------
def explicar(sentido, res):
    motivo = res.get("motivo") or ""
    if "ya está dentro" in motivo:
        return "Ya estas dentro: no puedes entrar otra vez"
    if "ninguna estancia" in motivo:
        return "No has entrado: no puedes salir"
    importe = f" - {res['importe']:.2f} EUR" if res.get("importe") else ""
    return motivo + importe


# ---------- Bucles ----------
def modo_manual(cliente, sentido=None):
    print("Para cada coche elige [e]ntrar o [s]alir y escribe la matrícula (vacío para terminar).")
    while True:
        op = sentido or input("¿Entrar o salir? (e/s): ").strip().lower()[:1]
        if op not in ("e", "s", "entrada", "salida"):
            if op == "": break
            print("Escribe e o s"); continue
        s = "entrada" if op in ("e", "entrada") else "salida"
        m = input(f"Matrícula para {s.upper()}: ").strip().upper().replace(" ", "").replace("-", "")
        if not m: break
        res = procesar(cliente, s, m)
        print("  ->", ("ABIERTA: " if res.get("abrir") else "DENEGADO: ") + explicar(s, res))


VERDE, AZUL, ROJO, BLANCO, NEGRO = (60, 170, 40), (200, 120, 20), (40, 40, 210), (255, 255, 255), (30, 30, 30)


def boton(cv2, img, rect, texto, color, escala=1.6):
    x1, y1, x2, y2 = rect
    cv2.rectangle(img, (x1, y1), (x2, y2), color, -1)
    cv2.rectangle(img, (x1, y1), (x2, y2), BLANCO, 3)
    (tw, th), _ = cv2.getTextSize(texto, cv2.FONT_HERSHEY_SIMPLEX, escala, 4)
    cv2.putText(img, texto, (x1 + (x2 - x1 - tw) // 2, y1 + (y2 - y1 + th) // 2),
                cv2.FONT_HERSHEY_SIMPLEX, escala, BLANCO, 4)


def dentro(rect, punto):
    return punto and rect[0] <= punto[0] <= rect[2] and rect[1] <= punto[1] <= rect[3]


def modo_camara(cliente, sentido_inicial=None):
    import cv2
    from fast_alpr import ALPR

    print("Cargando el reconocedor de matrículas...")
    alpr = ALPR(detector_model="yolo-v9-t-384-license-plate-end2end", ocr_model="cct-xs-v1-global-model")
    fuente = os.getenv("CAMARA", "0")
    if fuente.isdigit():  # cámara del portátil / USB
        cap = cv2.VideoCapture(int(fuente), cv2.CAP_DSHOW if os.name == "nt" else cv2.CAP_ANY)
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280); cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
    else:                 # cámara IP (rtsp/http)
        cap = cv2.VideoCapture(fuente)
    if not cap.isOpened():
        sys.exit("No se puede abrir la cámara")
    for _ in range(30):   # los primeros fotogramas salen oscuros mientras ajusta la exposición
        cap.read()

    VENTANA = f"Barrera - parking {ID_PARKING}"
    cv2.namedWindow(VENTANA)
    clic = {"p": None}
    cv2.setMouseCallback(VENTANA, lambda ev, x, y, *_: clic.update(p=(x, y)) if ev == cv2.EVENT_LBUTTONDOWN else None)

    sentido = sentido_inicial   # None = pantalla de elegir
    candidata, veces = None, 0
    aviso = None                # (texto1, texto2, color, hasta)
    print("Interfaz abierta: elige ENTRAR o SALIR (también teclas E / S; V para volver; Q para cerrar).")
    while True:
        ok, frame = cap.read()
        if not ok:
            time.sleep(0.1); continue
        h, w = frame.shape[:2]
        punto, clic["p"] = clic["p"], None
        tecla = cv2.waitKey(1) & 0xFF

        if sentido is None:
            # ---- Pantalla de selección: imagen de la cámara oscurecida + dos botones grandes ----
            img = (frame * 0.35).astype(frame.dtype)
            cv2.putText(img, "PARKING TARRAGONA", (w // 2 - 260, 110), cv2.FONT_HERSHEY_SIMPLEX, 1.6, BLANCO, 4)
            cv2.putText(img, "Que quieres hacer?", (w // 2 - 200, 180), cv2.FONT_HERSHEY_SIMPLEX, 1.3, BLANCO, 3)
            b_ent = (w // 2 - 480, 260, w // 2 - 40, 480)
            b_sal = (w // 2 + 40, 260, w // 2 + 480, 480)
            boton(cv2, img, b_ent, "ENTRAR", VERDE, 2.2)
            boton(cv2, img, b_sal, "SALIR", AZUL, 2.2)
            cv2.putText(img, "Haz clic o pulsa E / S   -   Q para cerrar", (w // 2 - 330, 560),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.9, BLANCO, 2)
            if aviso and time.time() < aviso[3]:   # resultado del coche anterior
                cv2.rectangle(img, (0, h - 110), (w, h), aviso[2], -1)
                cv2.putText(img, aviso[0], (20, h - 60), cv2.FONT_HERSHEY_SIMPLEX, 1.3, BLANCO, 3)
                cv2.putText(img, aviso[1], (20, h - 20), cv2.FONT_HERSHEY_SIMPLEX, 0.9, BLANCO, 2)
            if dentro(b_ent, punto) or tecla in (ord("e"), ord("E")):
                sentido = "entrada"; candidata, veces = None, 0
            elif dentro(b_sal, punto) or tecla in (ord("s"), ord("S")):
                sentido = "salida"; candidata, veces = None, 0
            elif tecla in (ord("q"), ord("Q")):
                break
            cv2.imshow(VENTANA, img)
            continue

        # ---- Modo lectura: busca la matrícula ----
        leida = None
        for r in alpr.predict(frame):
            texto = re.sub(r"[^A-Z0-9]", "", (r.ocr.text or "").upper()) if r.ocr else ""
            if RE_MATRICULA.match(texto):
                leida = texto
                b = r.detection.bounding_box
                cv2.rectangle(frame, (b.x1, b.y1), (b.x2, b.y2), (0, 255, 0), 3)
                cv2.putText(frame, texto, (b.x1, b.y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 255, 0), 3)
                break
        veces = veces + 1 if leida and leida == candidata else (1 if leida else 0)
        candidata = leida

        color = VERDE if sentido == "entrada" else AZUL
        cv2.rectangle(frame, (0, 0), (w, 70), color, -1)
        cv2.putText(frame, ("ENTRADA" if sentido == "entrada" else "SALIDA") + ": ensena la matricula a la camara",
                    (15, 47), cv2.FONT_HERSHEY_SIMPLEX, 1.1, BLANCO, 3)
        b_volver = (w - 190, 85, w - 15, 145)
        boton(cv2, frame, b_volver, "VOLVER", NEGRO, 0.9)
        if candidata:
            cv2.putText(frame, f"Leyendo {candidata} ({veces}/{LECTURAS_IGUALES})", (15, h - 20),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)
        cv2.imshow(VENTANA, frame)

        if dentro(b_volver, punto) or tecla in (ord("v"), ord("V"), 27):
            sentido = None; continue
        if tecla in (ord("q"), ord("Q")):
            break
        if candidata and veces >= LECTURAS_IGUALES:
            res = procesar(cliente, sentido, candidata)
            abre = bool(res.get("abrir"))
            aviso = (("ABRIENDO - " if abre else "DENEGADO - ") + candidata,
                     explicar(sentido, res).encode("ascii", "replace").decode(),
                     VERDE if abre else ROJO, time.time() + 6)
            sentido, candidata, veces = None, None, 0   # siguiente coche: volver a elegir
    cap.release(); cv2.destroyAllWindows()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--sentido", choices=["entrada", "salida"], help="opcional: empezar ya en ese modo")
    ap.add_argument("--manual", action="store_true", help="introducir matrículas por teclado")
    args = ap.parse_args()
    cli = conectar_mqtt()
    try:
        (modo_manual if args.manual else modo_camara)(cli, args.sentido)
    finally:
        cli.loop_stop(); cli.disconnect()
