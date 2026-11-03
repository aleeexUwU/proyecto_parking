# Contrato backend ↔ frontend (Sprint 2)

Stack: Supabase (Postgres + Auth + RLS) · web estática (HTML/CSS/JS, sin build) en Vercel · supabase-js v2 por CDN.
Fase 3: una ESP32 leerá matrículas y llamará a `barrera_entrada` / `barrera_salida` por REST (`POST /rest/v1/rpc/<fn>` con la anon key + `p_clave` del dispositivo).

## Carpetas
- `supabase/schema.sql` — tablas, RLS, funciones, datos de ejemplo (un solo script idempotente que se pega en el SQL Editor).
- `supabase/tests.sql` — comprobaciones con asserts (DO $$ ... ASSERT ... $$).
- `web/` — raíz publicada en Vercel. `web/config.js` define `window.PARKING_CONFIG = { SUPABASE_URL, SUPABASE_ANON_KEY }`.

## Tablas (nombres del E/R del Sprint 1, snake_case, en español)
cliente (id uuid PK = auth.users.id, nombre, apellidos, dni, email, telefono, fecha_alta, activo) — se crea con trigger al registrarse (metadata nombre/apellidos/telefono/dni).
administrador (id uuid PK = auth.users.id, nombre, rol 'superadmin'|'gestor', activo). Helper `es_admin()`.
vehiculo (id_vehiculo, id_cliente, matricula UNIQUE normalizada en mayúsculas sin espacios/guiones, marca, modelo, color, activo).
parking (id_parking, nombre, direccion, ciudad, latitud, longitud, activo). 3 parkings de Tarragona de ejemplo.
plaza (id_plaza, id_parking, codigo, tipo normal|PMR|electrica|moto, reservable, estado operativa|fuera_servicio).
tarifa (id_tarifa, id_parking, concepto 'minuto'|'gastos_gestion', precio, vigente_desde, vigente_hasta). Por defecto minuto 0,04 €, gastos_gestion 0,10 (10 %).
reserva (id_reserva, localizador 'TK-YYYY-XXXX', id_cliente, id_vehiculo, matricula, id_parking, id_plaza, origen web|sin_reserva, entrada_prevista, salida_prevista, entrada_real, salida_real, importe_base, gastos_gestion, estado pendiente_pago|activa|en_curso|finalizada|cancelada|no_presentado, fecha_aceptacion_condiciones, fecha_creacion).
metodo_pago, pago (concepto reserva|exceso_tiempo|estancia|reembolso, importe, estado ok|fallido|reembolsado), acceso (matricula_leida, tipo entrada|salida, resultado permitido|denegado, motivo), dispositivo (id_dispositivo, id_parking, nombre, clave_hash), log_auditoria.

Precio = ceil(minutos) × precio_minuto × (1 + gastos_gestion), 2 decimales. Ej.: 120 min → 120×0,04×1,10 = 5,28 €.

## Lecturas públicas (anon)
Vista `v_parkings`: id_parking, nombre, direccion, ciudad, latitud, longitud, plazas_total, plazas_libres_ahora, precio_minuto, gastos_gestion.

## RPC (todas devuelven json; errores con RAISE EXCEPTION y mensaje en castellano)
- `calcular_precio(p_parking int, p_entrada timestamptz, p_salida timestamptz)` → {minutos, importe_base, gastos_gestion, total}. Pública.
- `plazas_libres(p_parking int, p_entrada timestamptz, p_salida timestamptz)` → int. Pública.
- `crear_reserva(p_parking int, p_vehiculo int, p_entrada timestamptz, p_salida timestamptz, p_acepta boolean)` → {id_reserva, localizador, total}. Requiere login, vehículo propio, entrada futura, salida > entrada, acepta = true, hay plaza libre en el tramo. Inserta reserva 'activa' + pago 'reserva' ok (pago simulado).
- `cancelar_reserva(p_id int)` → {ok}. Solo reserva propia 'activa' y antes de la entrada; pago reembolso.
- `editar_reserva(p_id int, p_vehiculo int, p_entrada timestamptz, p_salida timestamptz)` → {ok, total, diferencia}. Solo reserva propia 'activa' antes de la entrada; mismo parking; conserva la plaza si sigue libre; la diferencia de precio se cobra ('reserva') o se reembolsa ('reembolso').
- `barrera_entrada(p_parking int, p_matricula text, p_clave text)` → {abrir, motivo, localizador, tipo 'reserva'|'sin_reserva'}. Anon + clave de dispositivo válida para ese parking. Si hay reserva 'activa' de esa matrícula en ese parking y now() entre entrada_prevista-30min y salida_prevista → en_curso + entrada_real. Si no, y hay plaza libre → reserva origen 'sin_reserva' en_curso. Si no, denegado. Siempre registra en acceso. Ya dentro (en_curso) → denegado.
- `barrera_salida(p_parking int, p_matricula text, p_clave text)` → {abrir, motivo, localizador, minutos, importe}. Reserva en_curso de la matrícula: web → cobra exceso si now() > salida_prevista (minutos de exceso × precio × (1+gestión)); sin_reserva → cobra toda la estancia. Inserta pago, salida_real, estado finalizada, acceso.
Clave de ejemplo de los dispositivos: `demo-esp32-<id_parking>` (solo para la demo; se cambia en producción).
