"""Parking Tarragona · Fase 3 · Aplicación de barrera.

Cámara -> lectura de matrícula (fast-alpr) -> RPC de Supabase (barrera_entrada / barrera_salida)
-> si la BD dice abrir, orden MQTT (TLS) a la ESP32 de esa barrera.

Uso:
  python app_barrera.py            # interfaz con cámara: para cada coche eliges parking y ENTRAR o SALIR
  python app_barrera.py --manual   # sin cámara: eliges e/s y escribes la matrícula
"""
import argparse, json, os, re, sys, time
import requests
import paho.mqtt.client as mqtt
from dotenv import load_dotenv

load_dotenv()
SUPABASE = os.environ["SUPABASE_URL"].rstrip("/")
ANON = os.environ["SUPABASE_ANON_KEY"]
ID_PARKING = int(os.getenv("ID_PARKING", "1"))
# Clave de barrera de cada parking: CLAVES_DISPOSITIVO=1:clave1,2:clave2,3:clave3
CLAVES = {int(k): v for k, v in (x.split(":", 1) for x in os.getenv("CLAVES_DISPOSITIVO", "").split(",") if ":" in x)}
if os.getenv("CLAVE_DISPOSITIVO"):
    CLAVES.setdefault(ID_PARKING, os.environ["CLAVE_DISPOSITIVO"])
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
    c.subscribe("parking/+/barrera/+/estado", qos=1)
    c.loop_start()
    return c


def ordenar_abrir(cliente, parking, sentido, matricula, motivo):
    topic = f"parking/{parking}/barrera/{sentido}/cmd"
    orden = {"accion": "abrir", "matricula": matricula, "motivo": motivo, "ts": int(time.time())}
    info = cliente.publish(topic, json.dumps(orden), qos=1)
    info.wait_for_publish(5)
    print(f"  -> MQTT {topic}: {orden}")


# ---------- Supabase ----------
def cargar_parkings():
    r = requests.get(f"{SUPABASE}/rest/v1/v_parkings?select=id_parking,nombre,plazas_libres_ahora,plazas_total&order=id_parking",
                     headers={"apikey": ANON, "Authorization": f"Bearer {ANON}"}, timeout=8)
    r.raise_for_status()
    return [p for p in r.json() if p["id_parking"] in CLAVES]


def consultar_bd(parking, sentido, matricula):
    r = requests.post(
        f"{SUPABASE}/rest/v1/rpc/barrera_{sentido}",
        headers={"apikey": ANON, "Authorization": f"Bearer {ANON}", "Content-Type": "application/json"},
        json={"p_parking": parking, "p_matricula": matricula, "p_clave": CLAVES[parking]},
        timeout=8,
    )
    if r.status_code == 200:
        return r.json()
    msg = r.json().get("message", r.text) if r.headers.get("content-type", "").startswith("application/json") else r.text
    return {"abrir": False, "motivo": f"Error {r.status_code}: {msg}"}


def procesar(cliente, parking, sentido, matricula):
    print(f"\n[{time.strftime('%H:%M:%S')}] PARKING {parking} · {sentido.upper()} matrícula {matricula}")
    try:
        res = consultar_bd(parking, sentido, matricula)
    except requests.RequestException as e:
        res = {"abrir": False, "motivo": f"Sin conexión con la BD ({e.__class__.__name__})"}
    extra = f" · {res['importe']:.2f} €" if res.get("importe") else ""
    print(f"  BD: abrir={res.get('abrir')} · {res.get('motivo')} · {res.get('localizador') or ''}{extra}")
    if res.get("abrir"):  # fallo seguro: solo se abre con respuesta explícita de la BD
        ordenar_abrir(cliente, parking, sentido, matricula, res.get("motivo"))
    else:
        print("  Barrera CERRADA")
    return res


# ---------- Mensajes claros para el conductor ----------
def explicar(sentido, res):
    motivo = res.get("motivo") or ""
    if "ya está dentro" in motivo:
        return "Ya estás dentro: no puedes entrar otra vez"
    if "ninguna estancia" in motivo:
        return "No has entrado en este parking: no puedes salir"
    importe = f" · {res['importe']:.2f} €" if res.get("importe") else ""
    return motivo + importe


# ---------- Modo teclado (sin cámara) ----------
def modo_manual(cliente, sentido=None):
    parkings = cargar_parkings()
    print("Para cada coche: parking, entrar o salir y matrícula (vacío para terminar).")
    while True:
        for p in parkings:
            print(f"  {p['id_parking']}) {p['nombre']} · {p['plazas_libres_ahora']} libres")
        num = input("Parking: ").strip()
        if not num: break
        if not num.isdigit() or int(num) not in CLAVES:
            print("Parking no válido"); continue
        op = sentido or input("¿Entrar o salir? (e/s): ").strip().lower()[:1]
        if op not in ("e", "s"):
            print("Escribe e o s"); continue
        s = "entrada" if op == "e" else "salida"
        m = input(f"Matrícula para {s.upper()}: ").strip().upper().replace(" ", "").replace("-", "")
        if not m: break
        res = procesar(cliente, int(num), s, m)
        print("  ->", ("ABIERTA: " if res.get("abrir") else "DENEGADO: ") + explicar(s, res))


# ---------- Interfaz gráfica sobre la imagen de la cámara ----------
VERDE, AZUL, ROJO, BLANCO, OSCURO, GRIS = (40, 170, 60), (30, 120, 200), (210, 50, 50), (255, 255, 255), (35, 40, 48), (90, 95, 105)
FUENTES = {"normal": ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"], "negrita": ["segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"]}


class Lienzo:
    """Dibuja con Pillow (fuentes TrueType: acentos, ñ y €) sobre un fotograma de OpenCV."""
    _cache = {}

    def __init__(self, frame_bgr, oscurecer=1.0):
        from PIL import Image, ImageDraw
        rgb = frame_bgr[:, :, ::-1]
        if oscurecer < 1.0:
            rgb = (rgb * oscurecer).astype(rgb.dtype)
        self.img = Image.fromarray(rgb.copy())
        self.d = ImageDraw.Draw(self.img)
        self.w, self.h = self.img.size

    def fuente(self, tam, negrita=False):
        from PIL import ImageFont
        clave = (tam, negrita)
        if clave not in self._cache:
            for nombre in FUENTES["negrita" if negrita else "normal"]:
                for ruta in (nombre, os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts", nombre)):
                    try:
                        self._cache[clave] = ImageFont.truetype(ruta, tam); break
                    except OSError:
                        pass
                if clave in self._cache: break
            else:
                self._cache[clave] = ImageFont.load_default()
        return self._cache[clave]

    def texto(self, xy, txt, tam=28, color=BLANCO, negrita=False, centro=False):
        f = self.fuente(tam, negrita)
        x, y = xy
        if centro:
            x0, y0, x1, y1 = self.d.textbbox((0, 0), txt, font=f)
            x, y = x - (x1 - x0) // 2 - x0, y - (y1 - y0) // 2 - y0
        self.d.text((x, y), txt, font=f, fill=color)

    def caja(self, rect, color, borde=None):
        self.d.rounded_rectangle(rect, radius=18, fill=color, outline=borde, width=4 if borde else 0)

    def boton(self, rect, titulo, subtitulo=None, color=AZUL, tam=54):
        self.caja(rect, color, BLANCO)
        cx, cy = (rect[0] + rect[2]) // 2, (rect[1] + rect[3]) // 2
        if subtitulo:
            self.texto((cx, cy - 18), titulo, tam, negrita=True, centro=True)
            self.texto((cx, cy + 36), subtitulo, 24, centro=True)
        else:
            self.texto((cx, cy), titulo, tam, negrita=True, centro=True)
        return rect

    def franja(self, aviso):
        if aviso and time.time() < aviso[3]:
            self.d.rectangle((0, self.h - 120, self.w, self.h), fill=aviso[2])
            self.texto((24, self.h - 108), aviso[0], 40, negrita=True)
            self.texto((24, self.h - 50), aviso[1], 28)

    def bgr(self):
        import numpy as np
        return np.asarray(self.img)[:, :, ::-1].copy()


def dentro(rect, punto):
    return bool(punto) and rect[0] <= punto[0] <= rect[2] and rect[1] <= punto[1] <= rect[3]


def modo_camara(cliente, sentido_inicial=None):
    import cv2
    from fast_alpr import ALPR

    parkings = cargar_parkings()
    if not parkings:
        sys.exit("No hay parkings con clave de barrera en CLAVES_DISPOSITIVO (.env)")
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

    VENTANA = "Barrera - Parking Tarragona"
    cv2.namedWindow(VENTANA)
    clic = {"p": None}
    cv2.setMouseCallback(VENTANA, lambda ev, x, y, *_: clic.update(p=(x, y)) if ev == cv2.EVENT_LBUTTONDOWN else None)

    pantalla = "parking"          # parking -> sentido -> lectura -> parking ...
    parking = None                # dict del parking elegido
    sentido = sentido_inicial
    candidata, veces, aviso = None, 0, None
    ultimo_refresco = time.time()
    print("Interfaz abierta: elige parking, luego ENTRAR o SALIR. Q cierra.")
    while True:
        ok, frame = cap.read()
        if not ok:
            time.sleep(0.1); continue
        punto, clic["p"] = clic["p"], None
        tecla = cv2.waitKey(1) & 0xFF
        if tecla in (ord("q"), ord("Q")):
            break

        if pantalla == "parking":
            if time.time() - ultimo_refresco > 10:      # plazas libres al día
                try: parkings = cargar_parkings()
                except requests.RequestException: pass
                ultimo_refresco = time.time()
            L = Lienzo(frame, 0.3)
            L.texto((L.w // 2, 90), "Parking Tarragona", 56, negrita=True, centro=True)
            L.texto((L.w // 2, 160), "¿A qué parking vas?", 36, centro=True)
            n = len(parkings); ancho = min(380, (L.w - 80 - (n - 1) * 30) // n)
            x = (L.w - (n * ancho + (n - 1) * 30)) // 2
            botones = []
            for i, p in enumerate(parkings):
                libres = p["plazas_libres_ahora"]
                rect = (x, 240, x + ancho, 470)
                L.boton(rect, p["nombre"].replace("Parking ", ""), f"{libres} de {p['plazas_total']} plazas libres",
                        AZUL if libres else GRIS, 40)
                L.texto((rect[0] + 18, rect[1] + 12), str(i + 1), 26, negrita=True)
                botones.append((rect, p)); x += ancho + 30
            L.texto((L.w // 2, 540), "Haz clic en un parking o pulsa 1, 2, 3…   ·   Q para cerrar", 24, centro=True)
            L.franja(aviso)
            cv2.imshow(VENTANA, L.bgr())
            for i, (rect, p) in enumerate(botones):
                if dentro(rect, punto) or tecla == ord(str(i + 1)):
                    parking = p
                    pantalla = "lectura" if sentido_inicial else "sentido"
                    sentido = sentido_inicial; candidata, veces = None, 0
            continue

        if pantalla == "sentido":
            L = Lienzo(frame, 0.3)
            L.texto((L.w // 2, 90), parking["nombre"], 52, negrita=True, centro=True)
            L.texto((L.w // 2, 160), "¿Qué quieres hacer?", 36, centro=True)
            b_ent = L.boton((L.w // 2 - 480, 240, L.w // 2 - 40, 460), "ENTRAR", color=VERDE, tam=64)
            b_sal = L.boton((L.w // 2 + 40, 240, L.w // 2 + 480, 460), "SALIR", color=AZUL, tam=64)
            b_vol = L.boton((L.w // 2 - 160, 500, L.w // 2 + 160, 570), "← Cambiar parking", color=OSCURO, tam=26)
            L.texto((L.w // 2, 610), "Clic o teclas E / S   ·   V cambia de parking   ·   Q cierra", 22, centro=True)
            L.franja(aviso)
            cv2.imshow(VENTANA, L.bgr())
            if dentro(b_ent, punto) or tecla in (ord("e"), ord("E")):
                sentido, pantalla, candidata, veces = "entrada", "lectura", None, 0
            elif dentro(b_sal, punto) or tecla in (ord("s"), ord("S")):
                sentido, pantalla, candidata, veces = "salida", "lectura", None, 0
            elif dentro(b_vol, punto) or tecla in (ord("v"), ord("V"), 27):
                pantalla = "parking"
            continue

        # ---- pantalla de lectura: busca la matrícula ----
        leida, caja_m = None, None
        for r in alpr.predict(frame):
            texto = re.sub(r"[^A-Z0-9]", "", (r.ocr.text or "").upper()) if r.ocr else ""
            if RE_MATRICULA.match(texto):
                b = r.detection.bounding_box
                leida, caja_m = texto, (b.x1, b.y1, b.x2, b.y2)
                break
        veces = veces + 1 if leida and leida == candidata else (1 if leida else 0)
        candidata = leida

        L = Lienzo(frame)
        color = VERDE if sentido == "entrada" else AZUL
        L.d.rectangle((0, 0, L.w, 76), fill=color)
        L.texto((20, 14), f"{'ENTRADA' if sentido == 'entrada' else 'SALIDA'} · {parking['nombre']}", 34, negrita=True)
        L.texto((L.w - 20 - 420, 22), "Enseña la matrícula a la cámara", 26)
        b_vol = L.boton((L.w - 210, 92, L.w - 16, 150), "← Volver", color=OSCURO, tam=26)
        if caja_m:
            L.d.rectangle(caja_m, outline=(0, 255, 0), width=4)
            L.texto((caja_m[0], max(80, caja_m[1] - 44)), candidata, 34, (0, 255, 0), negrita=True)
        if candidata:
            L.texto((20, L.h - 50), f"Leyendo {candidata}… ({veces}/{LECTURAS_IGUALES})", 28, (255, 230, 0))
        cv2.imshow(VENTANA, L.bgr())

        if dentro(b_vol, punto) or tecla in (ord("v"), ord("V"), 27):
            pantalla = "sentido" if not sentido_inicial else "parking"; continue
        if candidata and veces >= LECTURAS_IGUALES:
            res = procesar(cliente, parking["id_parking"], sentido, candidata)
            abre = bool(res.get("abrir"))
            aviso = (("ABRIENDO · " if abre else "DENEGADO · ") + candidata + " · " + parking["nombre"],
                     explicar(sentido, res), VERDE if abre else ROJO, time.time() + 6)
            pantalla, candidata, veces = "parking", None, 0   # siguiente coche: volver a elegir
            ultimo_refresco = 0
    cap.release(); cv2.destroyAllWindows()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--sentido", choices=["entrada", "salida"], help="opcional: saltar la elección de entrar/salir")
    ap.add_argument("--manual", action="store_true", help="introducir matrículas por teclado")
    args = ap.parse_args()
    cli = conectar_mqtt()
    try:
        (modo_manual if args.manual else modo_camara)(cli, args.sentido)
    finally:
        cli.loop_stop(); cli.disconnect()
