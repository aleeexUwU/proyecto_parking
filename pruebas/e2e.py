"""E2E: buzón mail.tm -> registro -> confirmar -> login -> vehículo -> reservar -> editar -> cancelar -> barrera."""
import json, re, sys, time, random, string, urllib.request
from datetime import datetime, timedelta
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "https://proyectoparking-web.vercel.app"
MT = "https://api.mail.tm"

def req(method, url, body=None, tok=None):
    h = {"Content-Type": "application/json", "User-Agent": "e2e-test"}
    if tok: h["Authorization"] = "Bearer " + tok
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers=h, method=method)
    with urllib.request.urlopen(r) as resp:
        t = resp.read(); return json.loads(t) if t else {}

dom = req("GET", MT + "/domains")["hydra:member"][0]["domain"]
user = "e2e" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
email, pw = f"{user}@{dom}", "Prueba-" + user + "!9"
req("POST", MT + "/accounts", {"address": email, "password": pw})
tok = req("POST", MT + "/token", {"address": email, "password": pw})["token"]
print("buzon", email)
mat = "%04d" % random.randint(0, 9999) + "".join(random.choices("BCDFGHJKLMNPRSTVWXYZ", k=3))

log = []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1366, "height": 900}); pg = ctx.new_page()
    pg.on("pageerror", lambda e: log.append(f"pageerror: {e}"))
    pg.on("console", lambda m: log.append(f"console.error: {m.text}") if m.type == "error" else None)
    pg.on("response", lambda r: log.append(f"http {r.status}: {r.url}") if r.status >= 400 and "favicon" not in r.url else None)

    def step(n): print(f"--- {n}", *log, sep="\n    ") if log else print(f"--- {n} OK"); log.clear()

    pg.goto(BASE + "/auth.html"); pg.wait_for_timeout(1000)
    pg.fill("#r-nombre", "Prueba"); pg.fill("#r-apellidos", "E2E Sprint2"); pg.fill("#r-dni", "12345678Z")
    pg.fill("#r-tel", "600000000"); pg.fill("#r-email", email); pg.fill("#r-pass", pw)
    pg.click("#f-reg button[type=submit]"); pg.wait_for_timeout(3000)
    print("registro msg:", pg.inner_text("#m-reg") if pg.is_visible("#m-reg") else "(oculto)")
    step("registro")

    link = None
    for _ in range(30):
        msgs = req("GET", MT + "/messages", tok=tok)["hydra:member"]
        if msgs:
            m = req("GET", MT + "/messages/" + msgs[0]["id"], tok=tok)
            body = (m.get("text") or "") + " ".join(m.get("html") or [])
            link = re.search(r"https://[^\s\"'<>]+verify[^\s\"'<>]+", body).group(0).replace("&amp;", "&")
            break
        time.sleep(3)
    print("confirmacion:", bool(link))
    pg.goto(link); pg.wait_for_timeout(3000); print("tras confirmar ->", pg.url[:80])
    step("confirmar email")

    pg.goto(BASE + "/auth.html"); pg.wait_for_timeout(800)
    pg.fill("#l-email", email); pg.fill("#l-pass", pw); pg.click("#f-login button[type=submit]")
    pg.wait_for_timeout(3500); print("login ->", pg.url)
    if "cuenta" not in pg.url: pg.goto(BASE + "/cuenta.html")
    pg.wait_for_timeout(2500); print("saludo:", pg.inner_text("#saludo"))
    step("login + cuenta")

    pg.fill("#v-mat", mat); pg.fill("#v-marca", "Seat"); pg.fill("#v-modelo", "Ibiza"); pg.fill("#v-color", "Rojo")
    pg.click("#f-veh button[type=submit]"); pg.wait_for_timeout(2500)
    print("vehiculos:", pg.inner_text("#t-veh").replace("\n", " | ")[:120])
    step("alta vehiculo")

    ent = (datetime.now() + timedelta(days=2)).replace(hour=10, minute=0, second=0, microsecond=0)
    pg.select_option("#r-parking", index=0)
    pg.fill("#r-ent", ent.strftime("%Y-%m-%dT%H:%M")); pg.fill("#r-sal", (ent + timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M"))
    pg.dispatch_event("#r-sal", "input"); pg.dispatch_event("#r-sal", "change"); pg.wait_for_timeout(2000)
    print("libres:", pg.inner_text("#r-libres"), "total:", pg.inner_text("#r-total"))
    pg.check("#r-acepta"); pg.click("#f-res button[type=submit]"); pg.wait_for_timeout(3000)
    print("ticket abierto:", pg.is_visible("#dlg-ticket"))
    if pg.is_visible("#dlg-ticket"): pg.keyboard.press("Escape")
    print("reservas:", pg.inner_text("#t-res").replace("\n", " | ")[:200])
    step("reservar")

    # Ticket desde el icono del botón
    pg.locator("[data-imprimir] svg").first.click(); pg.wait_for_timeout(800)
    print("ticket via icono:", pg.is_visible("#dlg-ticket"))
    if pg.is_visible("#dlg-ticket"): pg.keyboard.press("Escape")
    step("ticket icono")

    pg.click("[data-editar]"); pg.wait_for_timeout(1200)
    pg.fill("#ed-sal", (ent + timedelta(hours=3)).strftime("%Y-%m-%dT%H:%M")); pg.dispatch_event("#ed-sal", "input"); pg.wait_for_timeout(1500)
    print("editar det:", pg.inner_text("#ed-det"))
    pg.click("#f-editar button[type=submit]"); pg.wait_for_timeout(2500)
    print("reservas:", pg.inner_text("#t-res").replace("\n", " | ")[:200])
    step("editar")

    pg.click("[data-cancelar]"); pg.wait_for_timeout(800)
    btns = pg.locator("dialog[open] button"); print("confirm dialog botones:", btns.all_inner_texts())
    pg.locator("dialog[open] button.btn-peligro").click(); pg.wait_for_timeout(2500)
    print("reservas:", pg.inner_text("#t-res").replace("\n", " | ")[:200])
    step("cancelar")

    # Barrera: entrada y salida sin reserva
    pg.goto(BASE + "/barrera.html"); pg.wait_for_timeout(1500)
    for accion in ["entrada", "salida"]:
        pg.fill("#b-mat", mat)
        if not pg.input_value("#b-clave"): pg.fill("#b-clave", "demo-esp32-1")
        btn = pg.locator(f"#f-bar button:has-text('{accion.capitalize()}')")
        if btn.count() == 0: btn = pg.locator("#f-bar button").nth(0 if accion == "entrada" else 1)
        btn.click(); pg.wait_for_timeout(9000)
        print(accion, "display:", pg.inner_text("#display").replace("\n", " ")[:150])
    step("barrera")

    # Idioma EN en cuenta
    pg.goto(BASE + "/cuenta.html"); pg.wait_for_timeout(2500)
    pg.evaluate("localStorage.setItem('pm_idioma','en')"); pg.reload(); pg.wait_for_timeout(5000)
    print("EN reservas:", pg.inner_text("#t-res").replace("\n", " | ")[:200])
    step("idioma EN")
    pg.screenshot(path="e2e_cuenta.png", full_page=True)
    b.close()
print("cuenta de prueba:", email)
