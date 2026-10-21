# 03 · Web

Web estática en `web/`, publicada en <https://proyectoparking-web.vercel.app/>. Cada página HTML carga un módulo JS propio; todos importan `js/supabase.js`.

> La estética de la web se está rehaciendo. Este documento describe la **estructura y las funciones** de cada página, no el aspecto.

## Módulo común: js/supabase.js

- Crea el cliente `sb` con `supabase-js` 2.45.4 (CDN jsDelivr) a partir de `window.PARKING_CONFIG` (`config.js`).
- Si `config.js` no está rellenado, muestra el aviso "Supabase sin configurar" y las páginas no cargan datos.
- Helpers: `$` (querySelector), `eur` (formato €), `fecha` (formato es-ES), `esc` (escapa HTML), `isoLocal` (para `datetime-local`), `msg` (mensajes ok/error), `usuario()` (sesión actual).
- Barra de navegación: marca la página activa y, con sesión, cambia "Entrar" por "Salir" (cierra la sesión y vuelve al inicio).

## Mapa de páginas

```mermaid
flowchart LR
  I[index.html<br/>Inicio] -->|Reservar aquí ?parking=N| C[cuenta.html<br/>Mi cuenta]
  I --> A[auth.html<br/>Entrar / Registro]
  A -->|?next=| C
  A -->|?next=admin.html| AD[admin.html<br/>Administración]
  C -.sin sesión.-> A
  AD -.sin sesión.-> A
  I --> B[barrera.html<br/>Simulador barrera]
```

| Página | Acceso | Datos que usa |
|---|---|---|
| `index.html` | público | `v_parkings`, rpc `calcular_precio` |
| `auth.html` | público | Supabase Auth (`signInWithPassword`, `signUp`) |
| `cuenta.html` | cliente con sesión | `cliente`, `vehiculo`, `reserva`, `v_parkings`, rpc `plazas_libres`, `calcular_precio`, `crear_reserva`, `cancelar_reserva` |
| `barrera.html` | público (necesita la clave del dispositivo) | `v_parkings`, rpc `barrera_entrada`, `barrera_salida` |
| `admin.html` | usuario en `administrador` activo | `administrador`, `v_parkings`, `parking`, `plaza`, `tarifa`, `reserva`, `acceso` |

`vercel.json` activa `cleanUrls` (se puede entrar como `/cuenta` sin `.html`) y añade las cabeceras de seguridad.

## index.html (inicio)

- Lista los parkings activos de `v_parkings`: nombre, dirección, plazas libres ahora, plazas totales y precio por minuto. Cada uno tiene un botón "Reservar aquí" que lleva a `cuenta.html?parking=N#reservar`.
- Calculadora de precio: parking + entrada + salida → llama a `calcular_precio` y muestra el total. No necesita sesión.

## auth.html (entrar y registrarse)

- **Entrar**: email + contraseña con `signInWithPassword`. "Invalid login credentials" se traduce a "Email o contraseña incorrectos."
- **Registro**: nombre, apellidos, DNI (se pasa a mayúsculas), teléfono, email y contraseña con `signUp`. Estos campos van como metadatos y el trigger `crear_cliente_desde_auth` crea la fila en `cliente`.
- Si Supabase tiene activada la confirmación de email, se muestra "Cuenta creada. Revisa tu email para confirmarla y después entra." Si no, entra directamente.
- Tras entrar redirige al parámetro `?next=` o, por defecto, a `cuenta.html`. Si ya hay sesión, redirige sin mostrar el formulario.
- Valida los campos con la validación nativa del navegador y enfoca el primero incorrecto.

## cuenta.html (mi cuenta)

Sin sesión redirige a `auth.html?next=cuenta.html`. Saluda con nombre y apellidos de `cliente`.

### Vehículos

- Tabla de vehículos activos del cliente.
- Alta: matrícula (se normaliza: mayúsculas, sin espacios ni guiones; 4-10 letras o números), marca, modelo y color. Matrícula repetida (error `23505`) → "Esa matrícula ya está registrada."
- Baja: pone `activo = false` (no borra, para no perder el histórico de reservas).

### Reservar

- Selector de parking (precargado con `?parking=`), vehículo, entrada y salida (por defecto: la próxima hora en punto y dos horas de duración).
- Al cambiar cualquier campo (con 300 ms de espera) llama a `plazas_libres` y `calcular_precio` y muestra las plazas libres y el total con gestión incluida.
- Hay que marcar "acepto las condiciones". Confirmar llama a `crear_reserva`; si va bien muestra el localizador y el total. Los errores de la RPC se muestran tal cual (están en castellano).

### Mis reservas

- Tabla con localizador, parking, matrícula, entrada y salida previstas, total y estado.
- **Cancelar**: solo aparece si la reserva está `activa` y aún no ha empezado. Pide confirmación y llama a `cancelar_reserva`.
- **Justificante**: rellena un bloque imprimible (localizador, cliente con DNI, parking, matrícula, fechas, importe base, gastos, total, estado y fecha de aceptación de condiciones) y abre `window.print()`. Desde el diálogo de impresión se puede guardar como PDF.

## Flujo del cliente

```mermaid
flowchart TD
  R[Registro en auth.html] --> CE{¿Confirmación de email activa?}
  CE -- sí --> M[Confirmar desde el email] --> L[Entrar]
  CE -- no --> CU
  L --> CU[cuenta.html]
  CU --> V[Añadir vehículo]
  V --> RS[Elegir parking y horario<br/>ver plazas libres y precio]
  RS --> AC[Aceptar condiciones y confirmar]
  AC --> OK[Reserva activa · localizador TK-AAAA-NNNN]
  OK --> J[Imprimir justificante]
  OK --> CA{¿Antes de la entrada?}
  CA -- sí --> CN[Cancelar → reembolso]
  OK --> BA[Llegar al parking<br/>la barrera lee la matrícula]
```

## barrera.html (simulador de barrera)

Sustituye a la ESP32 mientras no existe la fase 3. Hace exactamente las mismas llamadas que hará el dispositivo.

- Campos: parking, matrícula y clave del dispositivo. Al elegir parking, la clave se rellena sola con la demo `demo-esp32-<id>`.
- Dos botones: **Entrada** (`barrera_entrada`) y **Salida** (`barrera_salida`).
- Un display muestra "BIENVENIDO" / "BUEN VIAJE" / "ACCESO DENEGADO", el motivo, el localizador y, en la salida, minutos e importe. Si la RPC da error (por ejemplo, clave incorrecta) muestra "ERROR" y el mensaje.
- La barrera dibujada sube si `abrir` es `true` y baja sola a los 6 segundos.

## admin.html (administración)

Sin sesión redirige a `auth.html?next=admin.html`. Si el usuario no está en `administrador` como activo, muestra "Esta zona es solo para administradores" y no carga nada más. Aunque alguien forzara la página, RLS no le devolvería datos.

| Sección | Qué hace |
|---|---|
| Cabecera | Nombre y rol del administrador |
| Ocupación | Por parking: ocupadas, libres, totales y % de ocupación (desde `v_parkings`) |
| Buscar reservas | Filtros por matrícula (parcial), estado y día de entrada; últimas 100. Muestra localizador, matrícula, parking, origen, entrada prevista, entrada y salida reales y estado |
| Últimos accesos | Los 25 últimos registros de `acceso`: fecha, parking, matrícula, tipo, resultado y motivo |
| Parkings | Alta y edición (nombre, dirección, ciudad, latitud, longitud). No se borran: se activan o desactivan |
| Plazas | Del parking seleccionado: alta (código, tipo, reservable), poner fuera de servicio / operativa, marcar reservable / no reservable |
| Tarifas | Histórico del parking seleccionado. Nueva tarifa: cierra la vigente (`vigente_hasta = ahora`) e inserta la nueva desde ahora |

Lo que el panel **no** hace todavía: cambiar a mano el estado de una reserva, gestionar clientes, administradores o dispositivos (se hace desde Supabase Studio).

## Flujo del administrador

```mermaid
flowchart TD
  L[Entrar con usuario administrador] --> P[admin.html]
  P --> O[Ver ocupación]
  P --> B[Buscar reservas por matrícula / estado / fecha]
  P --> AC[Revisar últimos accesos de barrera]
  P --> PK[Alta / edición / activar-desactivar parkings]
  P --> PL[Plazas: alta, fuera de servicio, reservable]
  P --> T[Nueva tarifa, conservando el histórico]
```
