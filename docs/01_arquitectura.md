# 01 · Arquitectura

## Visión general

Hay cuatro clientes (navegador del cliente, navegador del administrador, simulador de barrera y, en la fase 3, la ESP32) que hablan **directamente** con Supabase. No hay servidor de aplicación propio: Vercel solo sirve ficheros estáticos y la lógica vive en la base de datos (funciones RPC y políticas RLS).

```mermaid
flowchart LR
  subgraph Clientes
    U[Navegador cliente<br/>index / auth / cuenta]
    A[Navegador admin<br/>admin.html]
    S[Simulador barrera<br/>barrera.html]
    E[ESP32 + lector de matrícula<br/>fase 3]
  end
  V[Vercel<br/>HTML/CSS/JS estático<br/>HTTPS]
  subgraph Supabase
    AU[Auth<br/>usuarios y JWT]
    R[PostgREST<br/>/rest/v1]
    DB[(PostgreSQL<br/>tablas + RLS + RPC)]
  end
  U -- descarga la web --> V
  A -- descarga la web --> V
  S -- descarga la web --> V
  U -- login / signUp --> AU
  U -- select / rpc con JWT --> R
  A -- select / insert / update con JWT --> R
  S -- rpc barrera_* + clave --> R
  E -- POST rpc barrera_* + clave --> R
  AU --> DB
  R --> DB
```

## Flujos principales

### Reserva desde la web

```mermaid
sequenceDiagram
  actor C as Cliente
  participant W as Web (cuenta.html)
  participant SB as Supabase
  C->>W: Elige parking, vehículo, entrada y salida
  W->>SB: rpc plazas_libres + rpc calcular_precio
  SB-->>W: plazas libres y total
  C->>W: Acepta condiciones y confirma
  W->>SB: rpc crear_reserva (JWT del cliente)
  SB->>SB: valida, bloquea el parking, asigna plaza, inserta reserva + pago + log
  SB-->>W: {id_reserva, localizador, total}
  W-->>C: "Reserva confirmada. Localizador TK-AAAA-NNNN"
```

### Barrera (simulador o ESP32)

```mermaid
sequenceDiagram
  participant B as Barrera
  participant SB as Supabase
  B->>SB: rpc barrera_entrada(parking, matrícula, clave)
  SB->>SB: comprueba la clave (bcrypt) y busca reserva o plaza libre
  SB-->>B: {abrir, motivo, localizador, tipo}
  Note over B: abre solo si abrir = true
  B->>SB: rpc barrera_salida(parking, matrícula, clave)
  SB->>SB: calcula exceso o estancia, inserta pago, finaliza
  SB-->>B: {abrir, motivo, localizador, minutos, importe}
```

## Por qué Supabase + Vercel

| Necesidad | Opción del enunciado | Elegido | Motivo |
|---|---|---|---|
| Base de datos relacional | MySQL | PostgreSQL (Supabase) | SQL estándar, claves foráneas, `check`, funciones PL/pgSQL y RLS nativo |
| Panel de la BD | phpMyAdmin | Supabase Studio (Table Editor + SQL Editor) | Incluido, sin instalar ni exponer nada |
| Backend / API | Apache + PHP | PostgREST (API REST automática) + RPC | Las reglas de negocio están en SQL, en un solo sitio, y las usan igual la web y la ESP32 |
| Login | sesiones PHP + `password_hash` | Supabase Auth (contraseñas con hash + JWT) | Gestión de contraseñas y confirmación por email ya resueltas |
| Servidor web + SSL | Apache + certificado | Vercel (HTTPS automático; HSTS en `vercel.json`) | Certificado y renovación automáticos |

Ventajas para el equipo: no hay servidor que parchear, desplegar es hacer push a GitHub y la base de datos es la única fuente de verdad. Inconvenientes: dependemos de dos servicios externos en su plan gratuito y la monitorización es un job de GitHub Actions (`.github/workflows/monitor.yml`), no un Zabbix propio. Ver [07_cumplimiento_enunciado.md](07_cumplimiento_enunciado.md).

## Seguridad

### Anon key pública

`web/config.js` contiene la URL y la **anon key** de Supabase. Es pública por diseño: cualquiera que abra la web la ve. Lo que protege los datos no es esa clave, sino:

- **RLS** (Row Level Security) activado en las 12 tablas. Sin una política que lo permita, los roles `anon` y `authenticated` no ven ni modifican nada.
- **Permisos de funciones**: primero `revoke execute on all functions in schema public from public, anon, authenticated` y después `grant` solo de las RPC necesarias. `crear_reserva` y `cancelar_reserva` solo se conceden a `authenticated`.

La `service_role` key **nunca** va en la web ni en la ESP32.

### RLS (resumen)

| Tabla | Cliente | Anónimo | Admin |
|---|---|---|---|
| `cliente` | lee y edita su fila | — | todo |
| `vehiculo`, `metodo_pago` | CRUD de lo suyo | — | todo |
| `parking`, `plaza`, `tarifa` | lectura | lectura | todo |
| `reserva`, `pago` | solo lectura de lo suyo (se escribe vía RPC) | — | todo |
| `acceso`, `dispositivo`, `log_auditoria` | — | — | todo |
| `administrador` | se ve a sí mismo | — | todo |

Detalle en [02_base_de_datos.md](02_base_de_datos.md#políticas-rls).

### Funciones `security definer`

Las RPC se ejecutan con los permisos del propietario (saltan RLS). Así pueden insertar en `reserva` y `pago` aunque el cliente no tenga permiso de escritura directa. A cambio, cada función:

- fija `search_path` para que nadie le cuele funciones de otro esquema;
- comprueba ella misma la identidad (`auth.uid()`) o la clave del dispositivo;
- valida los parámetros y lanza `RAISE EXCEPTION` con mensaje en castellano.

`es_admin()` también es `security definer`: así las políticas pueden consultar `administrador` sin entrar en recursión de RLS.

### Clave de dispositivo con bcrypt

Cada barrera tiene una fila en `dispositivo` con `clave_hash = crypt(clave, gen_salt('bf'))` (bcrypt, extensión `pgcrypto`). Las RPC de barrera comparan con `crypt(p_clave, clave_hash)`; la clave en claro no se guarda. Cada clave está ligada a **un parking**: la del parking 1 no sirve en el 2 (lo comprueba `tests.sql`).

Las claves demo `demo-esp32-<id_parking>` son públicas (están en este repo y el simulador las rellena solo). **Hay que cambiarlas antes de un uso real**:

```sql
update dispositivo set clave_hash = crypt('<clave-larga-aleatoria>', gen_salt('bf'))
 where id_parking = 1;
```

### Otras medidas

- Cabeceras HTTP en `web/vercel.json`: `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` y `Permissions-Policy`.
- La web escapa todo el texto que pinta (`esc()` en `js/supabase.js`) para evitar XSS.
- `crear_reserva` y `barrera_entrada` bloquean la fila del parking (`for update`) para que dos peticiones simultáneas no reciban la misma plaza.
- Auditoría: reservas, cancelaciones y lecturas de barrera quedan en `log_auditoria`; todas las lecturas de barrera, también en `acceso`.
