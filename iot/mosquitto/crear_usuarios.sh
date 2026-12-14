#!/usr/bin/env bash
# Crea config/passwd con contraseñas hasheadas (PBKDF2-SHA512) para los 3 usuarios de la ACL.
set -euo pipefail
cd "$(dirname "$0")"
: > config/passwd
for u in app_parking barrera_p1 barrera_maqueta monitor; do
  read -rsp "Contraseña para $u: " p; echo
  docker run --rm -v "$PWD/config:/c" eclipse-mosquitto:2 mosquitto_passwd -b /c/passwd "$u" "$p"
done
echo "config/passwd creado."
