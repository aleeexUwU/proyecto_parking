# Parking Tarragona

> Web de reservas de plazas de aparcamiento en Tarragona con control de barrera por matrícula. Proyecto de ASIX2 (0379) del equipo **Mèdol Sistemes**: Iker, Òscar y Àlex.

Un visitante consulta los parkings, las plazas libres y la tarifa. Un cliente registrado da de alta sus vehículos, reserva una plaza por tramo horario, la cancela o imprime el justificante. La barrera (ahora simulada en la web; en la fase 3, una ESP32 con lector de matrícula) abre o deniega el paso y cobra la estancia o el exceso de tiempo. Un administrador gestiona parkings, plazas y tarifas y consulta reservas y accesos.

## Capturas

> Pendiente: añadir capturas de la web publicada.

| Página | Captura |
|---|---|
| Inicio (`index.html`) | _pendiente_ |
| Entrar / registro (`auth.html`) | _pendiente_ |
| Mi cuenta (`cuenta.html`) | _pendiente_ |
| Simulador de barrera (`barrera.html`) | _pendiente_ |
| Administración (`admin.html`) | _pendiente_ |

## Stack

| Capa | Tecnología |
|---|---|
| Base de datos | PostgreSQL gestionado por **Supabase** (proyecto `qyxjqopmgjambavznnqo`) |
| Autenticación | Supabase Auth (email + contraseña) |
| Lógica de negocio | Funciones PL/pgSQL (RPC) `security definer` + políticas RLS |
| Frontend | HTML + CSS + JavaScript (módulos ES), sin build; `supabase-js` v2 por CDN |
| Hosting web | **Vercel** (estático, HTTPS automático): <https://proyectoparking-web.vercel.app/> |
| Barrera (fase 3) | ESP32 + lector de matrícula que llama a la API REST de Supabase |

## Estructura

```text
parking-web/
├── CONTRATO.md          # contrato backend <-> frontend (tablas, RPC, reglas)
├── README.md
├── docs/                # documentación detallada
├── supabase/
│   ├── schema.sql       # tablas, RLS, funciones, vista, permisos y datos demo (idempotente)
│   ├── tests.sql        # pruebas con ASSERT dentro de una transacción con rollback
│   └── ESP32_API.md     # resumen de la API de barrera
└── web/                 # raíz publicada en Vercel
    ├── index.html  auth.html  cuenta.html  barrera.html  admin.html
    ├── config.js        # URL + anon key de Supabase
    ├── vercel.json      # cleanUrls y cabeceras de seguridad
    ├── css/  img/
    └── js/              # supabase.js (cliente y helpers) + un módulo por página
```

## Arranque rápido

1. En un proyecto de Supabase, abre **SQL Editor** y ejecuta `supabase/schema.sql`. Después ejecuta `supabase/tests.sql`: debe terminar sin errores.
2. Pon la URL y la anon key del proyecto en `web/config.js`.
3. Sirve la carpeta `web` en local:

   ```bash
   python -m http.server -d web 8080
   ```

4. Abre <http://localhost:8080>, crea una cuenta en **Entrar**, añade un vehículo y haz una reserva.

Guía completa (Vercel y usuario administrador incluidos): [docs/04_despliegue.md](docs/04_despliegue.md).

## Documentación

| Documento | Contenido |
|---|---|
| [01 Arquitectura](docs/01_arquitectura.md) | Componentes, flujos, por qué Supabase + Vercel, seguridad |
| [02 Base de datos](docs/02_base_de_datos.md) | Diagrama E/R, diccionario de datos, RLS, RPC, fórmula de precio |
| [03 Web](docs/03_web.md) | Páginas, flujos de usuario, administración, simulador de barrera |
| [04 Despliegue](docs/04_despliegue.md) | Supabase desde cero, Vercel, ejecución local |
| [05 API ESP32](docs/05_api_esp32.md) | Borrador fase 3: secuencia, sketch Arduino, errores |
| [06 Pruebas](docs/06_pruebas.md) | Tests SQL y plan de pruebas manual |
| [07 Cumplimiento del enunciado](docs/07_cumplimiento_enunciado.md) | Requisito, cómo se cumple y estado |
| [08 IoT: ESP32 + MQTT](docs/08_iot_esp32_mqtt.md) | Fase 3: firmware MicroPython, Mosquitto seguro, app con cámara |
| [CONTRATO.md](CONTRATO.md) | Contrato de API entre backend y frontend |

## Estado

- Esquema aplicado y `tests.sql` superado en el proyecto remoto de Supabase el 21/10/2026.
- Web en Vercel: <https://proyectoparking-web.vercel.app/> (cada push a `main` redespliega).
- Auth de Supabase configurada con la URL de Vercel. Monitor cada 30 min en GitHub Actions.
- Código: <https://github.com/aleeexUwU/proyecto_parking>
- Prueba de extremo a extremo superada el 20/11/2026 (registro, reserva, edición, cancelación, barrera, inglés y móvil): [docs/06_pruebas.md](docs/06_pruebas.md).
