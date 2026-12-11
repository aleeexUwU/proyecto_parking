# 07 · Cumplimiento del enunciado (Sprint 2)

El enunciado oficial del Sprint 2 pide una pila clásica **Apache + PHP + MySQL + SSL + monitorización**. El equipo ha usado **Supabase + Vercel**. Esta tabla explica qué pieza cubre cada requisito y en qué estado está, sin dar nada por hecho que no lo esté.

Leyenda: **Hecho** · **Parcial** · **Pendiente**.

## Equivalencias de la infraestructura

| Requisito del enunciado | Cómo se cumple | Estado |
|---|---|---|
| Servidor web Apache | Vercel sirve la web estática (`web/`) desde <https://proyectoparking-web.vercel.app/>. Redespliegue automático con cada push a `main` | Hecho |
| Lenguaje de servidor PHP | No hay PHP. La lógica de servidor son funciones PL/pgSQL (RPC) en Postgres, expuestas por la API REST de Supabase (PostgREST) | Hecho (equivalente) |
| Base de datos MySQL | PostgreSQL gestionado por Supabase. Mismo modelo relacional (tablas, PK, FK, `check`, índices); SQL estándar con pocas diferencias de sintaxis | Hecho (equivalente) |
| phpMyAdmin | Supabase Studio: Table Editor (ver y editar filas) y SQL Editor (ejecutar scripts). El esquema se aplica con `schema.sql` desde ahí | Hecho (equivalente) |
| Certificado SSL / HTTPS | Vercel emite y renueva el certificado automáticamente; HSTS configurado en `vercel.json`. Supabase también va siempre por HTTPS | Hecho |
| Monitorización | Supabase ofrece en su panel informes de uso, logs (API, Auth, Postgres) y *advisors* de seguridad y rendimiento. Vercel ofrece logs de despliegues y de peticiones. Además, `.github/workflows/monitor.yml` comprueba cada 30 min que las 5 páginas den 200 y que la API devuelva los parkings y calcule 5,28 € para 120 min; si falla, GitHub avisa por email. No es un Zabbix/Nagios en servidor aparte | Parcial: monitor con alertas hecho; falta Zabbix si el profe lo exige |
| Copias de seguridad | Las copias automáticas de Supabase dependen del plan contratado (comprobar cuáles tiene el nuestro en Database → Backups). El esquema completo es reproducible con `schema.sql` desde Git. No hay copia propia de los datos programada ni probada | Parcial |

## Funcionalidad (casos de uso del Sprint 1)

| Requisito | Cómo se cumple | Estado |
|---|---|---|
| CU1 Consultar parkings y tarifas | `index.html` con `v_parkings` y calculadora (`calcular_precio`) | Hecho |
| CU2 Registro | `auth.html` + trigger `crear_cliente_desde_auth` | Hecho |
| CU3 Login con contraseña con hash | Supabase Auth (las contraseñas se guardan con hash) | Hecho |
| CU4 Perfil y vehículos | Alta y baja de vehículos en `cuenta.html`, matrícula única normalizada. Editar el perfil desde la web no está implementado (RLS sí lo permite) | Parcial |
| CU4 Métodos de pago | Alta/baja en Mi cuenta (solo tipo + alias, nunca número ni CVV) y selector al reservar (`p_metodo`) | Hecho (pago simulado) |
| CU5 Reservar con validación de solape y plazas | `crear_reserva` (bloqueo del parking + comprobación de solapes) | Hecho |
| CU6 Aceptar condiciones y pagar | Aceptación obligatoria y guardada con fecha; pago **simulado** (se registra un `pago` ok, sin pasarela real) | Parcial (pago simulado) |
| CU7 PDF / justificante de reserva | Justificante imprimible con `window.print()` (se puede guardar como PDF). No se genera un PDF en el servidor | Hecho (por impresión) |
| CU8 Ver, editar y cancelar reservas, sin borrar | "Mis reservas" + `editar_reserva` (vehículo y horario, cobra o devuelve la diferencia) + `cancelar_reserva` (estado `cancelada` y reembolso) | Hecho |
| CU9 Lectura de matrícula en la entrada | `barrera_entrada` + simulador `barrera.html` | Hecho (simulado) |
| CU10 Salida y cobro del exceso | `barrera_salida`: exceso en reservas web, estancia completa sin reserva | Hecho (simulado) |
| CU11 CRUD de parkings y plazas | `admin.html`: alta y edición, activar/desactivar (no se borra), plazas y tarifas | Hecho |
| CU12 Buscar y filtrar reservas | `admin.html` por matrícula, estado y fecha | Hecho |
| CU13 Modificar estado de una reserva | Desplegable de estado en la búsqueda del panel de admin, con confirmación | Hecho |
| Precio = minutos × tarifa × 1,10 | `calcular_precio`; 120 min = 5,28 € comprobado en `tests.sql` | Hecho |
| Localizador `TK-AAAA-XXXX` | Generado en `crear_reserva` y `barrera_entrada` | Hecho |

## Seguridad

| Requisito | Cómo se cumple | Estado |
|---|---|---|
| Control de acceso por rol | RLS en las 12 tablas + `es_admin()`; zona admin protegida | Hecho |
| Contraseñas cifradas | Supabase Auth; claves de dispositivo con bcrypt (`pgcrypto`) | Hecho |
| Auditoría | `log_auditoria` y `acceso` | Hecho |
| Sin secretos en el repositorio | Solo la anon key (pública por diseño). Las claves demo de dispositivo son públicas y hay que cambiarlas para un uso real | Parcial (cambiar claves demo) |
| Configuración de Auth para producción | Site URL y Redirect URLs con la URL de Vercel | Hecho (21/10/2026) |

## Pruebas y documentación

| Requisito | Cómo se cumple | Estado |
|---|---|---|
| Pruebas de la BD | `tests.sql` superado en remoto el 21/10/2026 | Hecho |
| Pruebas de la web | Plan manual en [06_pruebas.md](06_pruebas.md) | Pendiente de ejecutar y rellenar |
| Capturas | Huecos en el README | Pendiente (tras el rediseño visual) |
| Documentación técnica | `README.md`, `CONTRATO.md` y `docs/` | Hecho |

## Fase 3 (fuera del Sprint 2)

| Requisito | Estado |
|---|---|
| ESP32 + lector de matrícula llamando a `barrera_entrada` / `barrera_salida` | Pendiente. API lista; sketch en borrador en [05_api_esp32.md](05_api_esp32.md) |

## Sprint 3 (IoT)

| Requisito | Cómo se cumple | Estado |
|---|---|---|
| Firmware MicroPython + test LED | `iot/firmware/test_led.py`, guía en [08](08_iot_esp32_mqtt.md) | Código hecho, falta probar en placa |
| Conectar barrera y abrir con orden | `iot/firmware/main.py` (servo SG90 + LEDs, MQTT) | Código hecho, falta probar en placa |
| Leer matrícula y consultar la BD | `iot/app/app_barrera.py` (OpenCV + fast-alpr + RPC) | Código hecho, falta probar |
| Servidor MQTT | Mosquitto en Docker (`iot/mosquitto`) | Configurado |
| Usuario/contraseña, ACL, encriptación | `passwd`, `acl`, TLS 8883 con CA propia | Configurado |
