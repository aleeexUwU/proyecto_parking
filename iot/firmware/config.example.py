# Copia este fichero como config.py, rellénalo y súbelo a la ESP32.
# config.py está en .gitignore: NUNCA lo subas a GitHub.
WIFI_SSID = "<ssid>"
WIFI_PASS = "<password wifi>"

MQTT_HOST = "192.168.1.50"   # IP del PC/servidor con Mosquitto (debe coincidir con el SAN del certificado)
MQTT_PORT = 8883             # puerto TLS
MQTT_USER = "barrera_p1"
MQTT_PASS = "<password mqtt de la barrera>"
CA_FILE   = "ca.der"         # CA del broker en formato DER (lo genera iot/mosquitto/generar_certs.sh)

ID_PARKING = 1              # número de parking, o "todos" para la maqueta (usuario barrera_maqueta)
SENTIDO    = "ambas"       # "entrada", "salida" o "ambas" (una placa para las dos)

PIN_SERVO  = 13              # señal del servo SG90 (cable naranja)
PIN_LED_V  = 2               # LED verde (o el integrado): barrera abierta
PIN_LED_R  = 4               # LED rojo: barrera cerrada
SEGUNDOS_ABIERTA = 6
