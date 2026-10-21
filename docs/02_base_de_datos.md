# 02 · Base de datos

Fuente: `supabase/schema.sql` (script idempotente: se puede volver a ejecutar sin romper nada). Los nombres siguen el E/R del Sprint 1 (`Sprint1_REVISADO/05_modelo_er.mmd`) en `snake_case` y en castellano.

## Diagrama E/R

```mermaid
erDiagram
  AUTH_USERS ||--o| CLIENTE : "id"
  AUTH_USERS ||--o| ADMINISTRADOR : "id"
  CLIENTE ||--o{ VEHICULO : tiene
  CLIENTE ||--o{ METODO_PAGO : tiene
  CLIENTE |o--o{ RESERVA : hace
  VEHICULO |o--o{ RESERVA : "se usa en"
  PARKING ||--o{ PLAZA : contiene
  PARKING ||--o{ TARIFA : aplica
  PARKING ||--o{ RESERVA : recibe
  PARKING ||--o{ DISPOSITIVO : "tiene barrera"
  PARKING ||--o{ ACCESO : registra
  PLAZA |o--o{ RESERVA : asignada
  RESERVA ||--o{ PAGO : genera
  METODO_PAGO |o--o{ PAGO : usa
  DISPOSITIVO |o--o{ ACCESO : lee
  RESERVA |o--o{ ACCESO : justifica

  CLIENTE { uuid id PK "= auth.users.id" text nombre text apellidos text dni text email text telefono timestamptz fecha_alta boolean activo }
  ADMINISTRADOR { uuid id PK "= auth.users.id" text nombre text rol boolean activo }
  VEHICULO { int id_vehiculo PK uuid id_cliente FK text matricula UK text marca text modelo text color boolean activo }
  PARKING { int id_parking PK text nombre text direccion text ciudad numeric latitud numeric longitud boolean activo }
  PLAZA { int id_plaza PK int id_parking FK text codigo text tipo boolean reservable text estado }
  TARIFA { int id_tarifa PK int id_parking FK text concepto numeric precio timestamptz vigente_desde timestamptz vigente_hasta }
  RESERVA { int id_reserva PK text localizador UK uuid id_cliente FK int id_vehiculo FK text matricula int id_parking FK int id_plaza FK text origen timestamptz entrada_prevista timestamptz salida_prevista timestamptz entrada_real timestamptz salida_real numeric importe_base numeric gastos_gestion text estado timestamptz fecha_aceptacion_condiciones timestamptz fecha_creacion }
  METODO_PAGO { int id_metodo PK uuid id_cliente FK text tipo text alias timestamptz fecha_alta }
  PAGO { int id_pago PK int id_reserva FK int id_metodo FK text concepto numeric importe text estado timestamptz fecha }
  DISPOSITIVO { int id_dispositivo PK int id_parking FK text nombre text clave_hash }
  ACCESO { int id_acceso PK int id_parking FK int id_dispositivo FK int id_reserva FK text matricula_leida text tipo text resultado text motivo timestamptz fecha }
  LOG_AUDITORIA { bigint id_log PK timestamptz fecha uuid usuario text accion jsonb detalle }
```

`log_auditoria` no tiene claves foráneas: guarda `auth.uid()` (o `null` si la acción la hace un dispositivo) y un `jsonb` con el detalle.

## Diccionario de datos

Convenciones: `PK` clave primaria, `FK` clave foránea, `UK` única. Los `int ... identity` son autoincrementales.

### cliente

Se crea sola con el trigger `on_auth_user_created` cuando alguien se registra (copia `nombre`, `apellidos`, `telefono` y `dni` de los metadatos del `signUp`).

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id` | uuid | no | — | PK, FK `auth.users(id)` on delete cascade |
| `nombre` | text | no | `''` | |
| `apellidos` | text | no | `''` | |
| `dni` | text | sí | | |
| `email` | text | sí | | copia de `auth.users.email` |
| `telefono` | text | sí | | |
| `fecha_alta` | timestamptz | no | `now()` | |
| `activo` | boolean | no | `true` | |

### administrador

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id` | uuid | no | — | PK, FK `auth.users(id)` on delete cascade |
| `nombre` | text | no | | |
| `rol` | text | no | `'gestor'` | `superadmin` o `gestor` |
| `activo` | boolean | no | `true` | `es_admin()` solo cuenta los activos |

### vehiculo

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_vehiculo` | int identity | no | | PK |
| `id_cliente` | uuid | no | | FK `cliente` on delete cascade; índice |
| `matricula` | text | no | | UK; `check ~ '^[A-Z0-9]+$'`; el trigger `vehiculo_normalizar` la pasa a mayúsculas y quita espacios y guiones |
| `marca`, `modelo`, `color` | text | sí | | |
| `activo` | boolean | no | `true` | la web da de baja con `activo = false`, no borra |

### parking

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_parking` | int identity | no | | PK |
| `nombre` | text | no | | |
| `direccion` | text | no | | |
| `ciudad` | text | no | `'Tarragona'` | |
| `latitud`, `longitud` | numeric(9,6) | no | | |
| `activo` | boolean | no | `true` | `v_parkings` solo muestra activos |

Datos demo: 1 Parking Rambla Nova, 2 Parking Estació, 3 Parking Serrallo.

### plaza

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_plaza` | int identity | no | | PK |
| `id_parking` | int | no | | FK `parking` on delete cascade |
| `codigo` | text | no | | UK junto con `id_parking` (`P01`...`P20`) |
| `tipo` | text | no | `'normal'` | `normal`, `PMR`, `electrica`, `moto` |
| `reservable` | boolean | no | `true` | |
| `estado` | text | no | `'operativa'` | `operativa` o `fuera_servicio` |

Datos demo: 20 plazas por parking. P01-P02 PMR, P03-P05 eléctricas, P06-P08 motos, resto normales. P19 no reservable y P20 fuera de servicio. Por tanto hay **18 plazas útiles** por parking.

### tarifa

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_tarifa` | int identity | no | | PK |
| `id_parking` | int | no | | FK `parking` on delete cascade |
| `concepto` | text | no | | `minuto` (€/min) o `gastos_gestion` (fracción, 0,10 = 10 %) |
| `precio` | numeric(10,4) | no | | `>= 0` |
| `vigente_desde` | timestamptz | no | `now()` | |
| `vigente_hasta` | timestamptz | sí | | `null` = vigente; debe ser > `vigente_desde` |

Se usa la tarifa con `vigente_desde <= now()` y sin caducar, la más reciente. Al cambiar una tarifa desde el panel admin se cierra la vigente y se inserta una nueva, así queda el histórico. Demo: 0,04 €/min y 0,10 de gastos de gestión desde 01/01/2026.

### reserva

Representa tanto las reservas web como las entradas sin reserva.

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_reserva` | int identity | no | | PK |
| `localizador` | text | no | | UK, formato `TK-AAAA-NNNN` (año + id con 4 cifras) |
| `id_cliente` | uuid | sí | | FK `cliente` on delete set null; `null` en `sin_reserva` |
| `id_vehiculo` | int | sí | | FK `vehiculo` on delete set null |
| `matricula` | text | no | | normalizada; índice `(matricula, estado)` |
| `id_parking` | int | no | | FK `parking` |
| `id_plaza` | int | sí | | FK `plaza` |
| `origen` | text | no | | `web` o `sin_reserva` |
| `entrada_prevista` | timestamptz | no | | |
| `salida_prevista` | timestamptz | sí | | `null` en `sin_reserva`; si existe, > entrada |
| `entrada_real`, `salida_real` | timestamptz | sí | | las pone la barrera |
| `importe_base`, `gastos_gestion` | numeric(10,2) | no | `0` | |
| `estado` | text | no | | ver ciclo de vida |
| `fecha_aceptacion_condiciones` | timestamptz | sí | | cuándo aceptó las condiciones |
| `fecha_creacion` | timestamptz | no | `now()` | |

Ciclo de vida:

```mermaid
stateDiagram-v2
  [*] --> activa: crear_reserva (web)
  [*] --> en_curso: barrera_entrada sin reserva
  activa --> cancelada: cancelar_reserva (antes de la entrada)
  activa --> en_curso: barrera_entrada (desde 30 min antes hasta la salida prevista)
  en_curso --> finalizada: barrera_salida
  cancelada --> [*]
  finalizada --> [*]
```

`no_presentado` lo pone `marcar_no_presentados()`, que pg_cron ejecuta cada 15 min: las reservas `activa` cuya `salida_prevista` ya pasó liberan su plaza. `pendiente_pago` existe en el `check` pero no se usa (el pago es simulado e inmediato). `crear_reserva` acepta un sexto parámetro opcional `p_metodo` (id de `metodo_pago` del propio cliente) que se guarda en el pago.

### metodo_pago

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_metodo` | int identity | no | | PK |
| `id_cliente` | uuid | no | | FK `cliente` on delete cascade |
| `tipo` | text | no | `'tarjeta'` | |
| `alias` | text | sí | | |
| `fecha_alta` | timestamptz | no | `now()` | |

La tabla existe pero la web aún no la usa: el pago es simulado.

### pago

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_pago` | int identity | no | | PK |
| `id_reserva` | int | no | | FK `reserva` on delete cascade |
| `id_metodo` | int | sí | | FK `metodo_pago` on delete set null |
| `concepto` | text | no | | `reserva`, `exceso_tiempo`, `estancia`, `reembolso` |
| `importe` | numeric(10,2) | no | | `>= 0` |
| `estado` | text | no | `'ok'` | `ok`, `fallido`, `reembolsado` |
| `fecha` | timestamptz | no | `now()` | |

### dispositivo

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_dispositivo` | int identity | no | | PK |
| `id_parking` | int | no | | FK `parking` on delete cascade |
| `nombre` | text | no | | UK junto con `id_parking` |
| `clave_hash` | text | no | | `crypt(clave, gen_salt('bf'))` |

### acceso

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_acceso` | int identity | no | | PK |
| `id_parking` | int | no | | FK `parking`; índice `(id_parking, fecha desc)` |
| `id_dispositivo` | int | sí | | FK `dispositivo` on delete set null |
| `id_reserva` | int | sí | | FK `reserva` on delete set null |
| `matricula_leida` | text | no | | ya normalizada |
| `tipo` | text | no | | `entrada` o `salida` |
| `resultado` | text | no | | `permitido` o `denegado` |
| `motivo` | text | sí | | mismo texto que devuelve la RPC |
| `fecha` | timestamptz | no | `now()` | |

### log_auditoria

| Columna | Tipo | Nulo | Por defecto | Notas |
|---|---|---|---|---|
| `id_log` | bigint identity | no | | PK |
| `fecha` | timestamptz | no | `now()` | |
| `usuario` | uuid | sí | | `auth.uid()`; `null` si es un dispositivo |
| `accion` | text | no | | `crear_reserva`, `cancelar_reserva`, `barrera_entrada`, `barrera_salida` |
| `detalle` | jsonb | sí | | |

### Vista v_parkings

Lectura pública (`anon` y `authenticated`) de los parkings activos: `id_parking`, `nombre`, `direccion`, `ciudad`, `latitud`, `longitud`, `plazas_total` (operativas y reservables), `plazas_libres_ahora` (`plazas_libres(id, now(), now()+1 min)`), `precio_minuto` y `gastos_gestion` vigentes. Se crea con `security_invoker = off` porque solo expone datos públicos.

## Políticas RLS

RLS está activado en las 12 tablas. `es_admin()` devuelve `true` si `auth.uid()` está en `administrador` con `activo = true`.

| Tabla | Política | Operación | Condición |
|---|---|---|---|
| `cliente` | `cliente_propio` | select | `id = auth.uid()` |
| | `cliente_editar` | update | `id = auth.uid()` (using y with check) |
| | `cliente_admin` | all | `es_admin()` |
| `administrador` | `admin_propio` | select | `id = auth.uid()` |
| | `admin_admin` | all | `es_admin()` |
| `vehiculo` | `vehiculo_propio` | all | `id_cliente = auth.uid() or es_admin()` |
| `metodo_pago` | `metodo_propio` | all | `id_cliente = auth.uid() or es_admin()` |
| `parking` | `parking_lectura` / `parking_admin` | select / all | `true` / `es_admin()` |
| `plaza` | `plaza_lectura` / `plaza_admin` | select / all | `true` / `es_admin()` |
| `tarifa` | `tarifa_lectura` / `tarifa_admin` | select / all | `true` / `es_admin()` |
| `reserva` | `reserva_propia` | select | `id_cliente = auth.uid()` |
| | `reserva_admin` | all | `es_admin()` |
| `pago` | `pago_propio` | select | existe una reserva del pago con `id_cliente = auth.uid()` |
| | `pago_admin` | all | `es_admin()` |
| `acceso` | `acceso_admin` | all | `es_admin()` |
| `dispositivo` | `dispositivo_admin` | all | `es_admin()` |
| `log_auditoria` | `log_admin` | all | `es_admin()` |

El cliente no puede insertar ni modificar reservas o pagos directamente: solo con `crear_reserva` y `cancelar_reserva`.

## Funciones y triggers

| Nombre | Tipo | Qué hace |
|---|---|---|
| `es_admin()` | función SQL, security definer | `true` si el usuario actual es administrador activo |
| `normalizar_matricula()` | trigger `vehiculo_normalizar` (before insert/update of matricula) | `upper()` y quita espacios y guiones |
| `crear_cliente_desde_auth()` | trigger `on_auth_user_created` (after insert en `auth.users`) | crea la fila de `cliente` con los metadatos del registro |

## RPC

Todas devuelven `json` (salvo `plazas_libres`, que devuelve `int`). Los errores se lanzan con `RAISE EXCEPTION`: por la API llegan como HTTP 400 con `code: "P0001"` y `message` en castellano.

| Función | Quién puede llamarla |
|---|---|
| `calcular_precio`, `plazas_libres` | `anon`, `authenticated` |
| `crear_reserva`, `cancelar_reserva` | `authenticated` |
| `barrera_entrada`, `barrera_salida` | `anon`, `authenticated` (con clave de dispositivo) |

### calcular_precio(p_parking int, p_entrada timestamptz, p_salida timestamptz)

Devuelve `{minutos, importe_base, gastos_gestion, total}` con la tarifa vigente del parking.

| Error | Cuándo |
|---|---|
| `La salida debe ser posterior a la entrada` | alguna fecha es `null` o salida <= entrada |
| `El parking N no tiene tarifa vigente` | no hay tarifa `minuto` vigente |

Si no hay `gastos_gestion` vigente, se toma 0.

### plazas_libres(p_parking int, p_entrada timestamptz, p_salida timestamptz)

Cuenta las plazas `operativa` y `reservable` del parking sin ninguna reserva `activa` o `en_curso` que se solape con el tramo. Una reserva sin salida prevista (`sin_reserva` en curso) ocupa la plaza hasta que sale. Error: `La salida debe ser posterior a la entrada`.

### crear_reserva(p_parking int, p_vehiculo int, p_entrada timestamptz, p_salida timestamptz, p_acepta boolean)

Devuelve `{id_reserva, localizador, total}`.

Reglas, en orden de comprobación:

| Regla | Error |
|---|---|
| Hay sesión | `Debes iniciar sesión para reservar` |
| `p_acepta = true` | `Debes aceptar las condiciones` |
| Entrada en el futuro | `La entrada debe ser futura` |
| Salida > entrada | `La salida debe ser posterior a la entrada` |
| Vehículo activo y del usuario | `El vehículo no existe o no es tuyo` |
| Parking activo (se bloquea la fila con `for update`) | `Parking no disponible` |
| Hay plaza libre en el tramo (la de código menor) | `No hay plazas libres en ese horario` |

Si todo va bien: inserta la reserva en estado `activa` con origen `web`, un `pago` con concepto `reserva` por el total (pago simulado, estado `ok`) y una línea en `log_auditoria`.

### cancelar_reserva(p_id int)

Devuelve `{ok: true}`.

| Regla | Error |
|---|---|
| Hay sesión | `Debes iniciar sesión` |
| La reserva existe y es del usuario | `Reserva no encontrada` |
| Estado `activa` | `Solo se pueden cancelar reservas activas` |
| Aún no ha llegado la entrada prevista | `La reserva ya ha empezado` |

Pone la reserva en `cancelada` (no se borra), inserta un `pago` `reembolso` por `importe_base + gastos_gestion` y registra en `log_auditoria`.

### barrera_entrada(p_parking int, p_matricula text, p_clave text)

Devuelve `{abrir, motivo, localizador, tipo}`. La matrícula se normaliza (mayúsculas, sin espacios ni guiones).

1. Clave incorrecta para ese parking → error `Clave de dispositivo no válida`. Matrícula vacía → error `Matrícula vacía`.
2. Si la matrícula ya tiene una reserva `en_curso` (en cualquier parking) → `abrir: false`, `El vehículo ya está dentro`.
3. Si tiene una reserva `activa` en este parking y ahora está entre `entrada_prevista - 30 min` y `salida_prevista` → pasa a `en_curso` con `entrada_real = now()`; `abrir: true`, `Reserva válida`, `tipo: reserva`.
4. Si no, y hay una plaza libre ahora → crea una reserva `sin_reserva` en `en_curso`; `abrir: true`, `Entrada sin reserva`, `tipo: sin_reserva`.
5. Si no → `abrir: false`, `Parking completo`.

Siempre inserta en `acceso` (permitido o denegado) y en `log_auditoria`.

### barrera_salida(p_parking int, p_matricula text, p_clave text)

Devuelve `{abrir, motivo, localizador, minutos, importe}`.

1. Clave incorrecta → error `Clave de dispositivo no válida`.
2. Sin reserva `en_curso` de esa matrícula en ese parking → `abrir: false`, `No hay ninguna estancia en curso para esta matrícula`.
3. Si es `web`: cobra solo el exceso sobre `salida_prevista` (pago `exceso_tiempo`). Si es `sin_reserva`: cobra toda la estancia desde `entrada_real` (pago `estancia`) y guarda los importes en la reserva.
4. Pone `finalizada` y `salida_real = now()`; `abrir: true`, con motivo `Salida con cobro` o `Salida sin cargo`.

Siempre inserta en `acceso` y en `log_auditoria`.

Nota: a diferencia de la entrada, `barrera_salida` no lanza error con la matrícula vacía; simplemente no encuentra estancia y deniega.

## Fórmula de precio

```text
minutos        = ceil((salida - entrada) en minutos)
importe_base   = round(minutos × precio_minuto, 2)
gastos_gestion = round(minutos × precio_minuto × gastos_gestion, 2)
total          = importe_base + gastos_gestion
```

Ejemplo con la tarifa demo (0,04 €/min, gestión 10 %) y 120 minutos:

| Concepto | Cálculo | Resultado |
|---|---|---|
| Minutos | 12:00 − 10:00 | 120 |
| Importe base | 120 × 0,04 | 4,80 € |
| Gastos de gestión | 120 × 0,04 × 0,10 | 0,48 € |
| **Total** | 4,80 + 0,48 | **5,28 €** |

Los minutos se redondean hacia arriba: 1 min y 1 s cuenta como 2 minutos. Este caso exacto lo comprueba `tests.sql`.
