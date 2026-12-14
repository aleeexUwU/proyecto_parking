#!/usr/bin/env bash
# Genera una CA propia y el certificado del broker. Uso: ./generar_certs.sh <IP_DEL_BROKER>
set -euo pipefail
export MSYS_NO_PATHCONV=1   # Git Bash en Windows: no convertir "/CN=..." en ruta
IP="${1:?Indica la IP del PC con Mosquitto, p. ej. 192.168.1.50}"
mkdir -p certs && cd certs
openssl req -x509 -new -nodes -newkey rsa:2048 -days 825 -keyout ca.key -out ca.crt \
  -subj "/CN=Parking Tarragona CA"
openssl req -new -nodes -newkey rsa:2048 -keyout server.key -out server.csr -subj "/CN=$IP"
printf "subjectAltName=IP:%s\nextendedKeyUsage=serverAuth\n" "$IP" > ext.cnf
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
  -out server.crt -days 825 -sha256 -extfile ext.cnf
openssl x509 -in ca.crt -outform der -out ca.der     # para la ESP32
chmod 644 server.key   # el contenedor de mosquitto lo lee con su usuario
rm -f server.csr ext.cnf
echo "Hecho. Copia certs/ca.der a la ESP32 y certs/ca.crt a la app. NO subas ca.key ni server.key."
