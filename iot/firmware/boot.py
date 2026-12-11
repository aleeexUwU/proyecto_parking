# Se ejecuta al arrancar: conecta a la WiFi.
import network, time
import config

def conectar_wifi(timeout=20):
    network.country("ES")            # permite los canales 12 y 13 (hotspots en España)
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    if not wlan.isconnected():
        print("Conectando a", config.WIFI_SSID)
        try: wlan.disconnect()          # evita "sta is connecting" al reintentar
        except OSError: pass
        wlan.connect(config.WIFI_SSID, config.WIFI_PASS)
        t = time.time()
        while not wlan.isconnected() and time.time() - t < timeout:
            time.sleep(0.5)
    print("WiFi:", wlan.ifconfig() if wlan.isconnected() else "SIN CONEXIÓN")
    if wlan.isconnected():
        poner_hora()
    return wlan.isconnected()

def poner_hora():
    # TLS comprueba las fechas del certificado: sin hora real la ESP32 cree estar en el año 2000
    import ntptime, machine
    for servidor in ("pool.ntp.org", "time.google.com", "192.168.137.1"):
        try:
            ntptime.host = servidor
            ntptime.settime()
            print("Hora UTC (NTP %s):" % servidor, time.localtime()[:6])
            return True
        except Exception as e:
            print("NTP %s falló: %s" % (servidor, e))
    # Último recurso: una fecha posterior a la emisión del certificado
    machine.RTC().datetime((2026, 12, 12, 0, 12, 0, 0, 0))
    print("Sin NTP: hora fijada a mano")
    return False

conectar_wifi()
