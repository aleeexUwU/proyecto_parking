"""Parking Tarragona · Fase 3 · Aplicación de barrera.

Cámara -> lectura de matrícula (fast-alpr) -> RPC de Supabase (barrera_entrada / barrera_salida)
-> si la BD dice abrir, orden MQTT (TLS) a la ESP32 de esa barrera.

Uso:
  python app_barrera.py --sentido entrada          # con cámara
  python app_barrera.py --sentido salida --manual  # escribiendo matrículas (demo sin cámara)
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


# ---------- Bucles ----------
def modo_manual(cliente, sentido):
    print("Escribe una matrícula (vacío para salir):")
    while (m := input("> ").strip().upper().replace(" ", "").replace("-", "")):
        procesar(cliente, sentido, m)


def modo_camara(cliente, sentido):
    import cv2
    from fast_alpr import ALPR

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
    candidata, veces = None, 0
    recientes = {}  # matrícula -> último procesado (evita repetir la misma en 15 s)
    aviso = None    # (texto1, texto2, color, hasta) que se muestra en la ventana
    print("Cámara activa. Pulsa q para salir.")
    while True:
        ok, frame = cap.read()
        if not ok:
            time.sleep(0.1); continue
        leida = None
        for r in alpr.predict(frame):
            texto = re.sub(r"[^A-Z0-9]", "", (r.ocr.text or "").upper()) if r.ocr else ""
            if RE_MATRICULA.match(texto):
                leida = texto
                b = r.detection.bounding_box
                cv2.rectangle(frame, (b.x1, b.y1), (b.x2, b.y2), (0, 255, 0), 2)
                cv2.putText(frame, texto, (b.x1, b.y1 - 8), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 0), 2)
                break
        veces = veces + 1 if leida and leida == candidata else (1 if leida else 0)
        candidata = leida
        if candidata and veces >= LECTURAS_IGUALES and time.time() - recientes.get(candidata, 0) > 15:
            recientes[candidata] = time.time()
            res = procesar(cliente, sentido, candidata)
            ok = bool(res.get("abrir"))
            importe = f" - {res['importe']:.2f} EUR" if res.get("importe") else ""
            aviso = (("ABRIENDO " if ok else "DENEGADO ") + candidata,
                     (res.get("motivo") or "") + importe,
                     (0, 160, 0) if ok else (0, 0, 200), time.time() + 5)
        if aviso and time.time() < aviso[3]:
            h, w = frame.shape[:2]
            cv2.rectangle(frame, (0, h - 130), (w, h), aviso[2], -1)
            cv2.putText(frame, aviso[0], (20, h - 75), cv2.FONT_HERSHEY_SIMPLEX, 1.6, (255, 255, 255), 4)
            txt = aviso[1].encode("ascii", "replace").decode()  # OpenCV no pinta tildes
            cv2.putText(frame, txt, (20, h - 25), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2)
        cv2.putText(frame, f"{sentido.upper()} - pulsa q para salir", (10, 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2)
        cv2.imshow(f"Barrera {sentido} - parking {ID_PARKING}", frame)
        if cv2.waitKey(1) & 0xFF == ord("q"):
            break
    cap.release(); cv2.destroyAllWindows()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--sentido", choices=["entrada", "salida"], default="entrada")
    ap.add_argument("--manual", action="store_true", help="introducir matrículas por teclado")
    args = ap.parse_args()
    cli = conectar_mqtt()
    try:
        (modo_manual if args.manual else modo_camara)(cli, args.sentido)
    finally:
        cli.loop_stop(); cli.disconnect()
