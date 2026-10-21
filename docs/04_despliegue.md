# 04 · Despliegue

Despliegue actual:

| Pieza | Dónde |
|---|---|
| Base de datos y Auth | Supabase, proyecto `qyxjqopmgjambavznnqo` (<https://qyxjqopmgjambavznnqo.supabase.co>) |
| Web | Vercel: <https://proyectoparking-web.vercel.app/> |
| Código | GitHub: <https://github.com/aleeexUwU/proyecto_parking> |

Esta guía explica cómo montarlo desde cero (por ejemplo, en un proyecto nuevo de Supabase).

## 1. Crear el proyecto de Supabase

1. Entra en <https://supabase.com/dashboard> y pulsa **New project**.
2. Elige organización, nombre (por ejemplo `parking-tarragona`), una contraseña de base de datos fuerte (guárdala en un gestor de contraseñas, no en el repo) y la región más cercana (Europa).
3. Espera a que el proyecto termine de aprovisionarse.

## 2. Aplicar el esquema

1. En el proyecto, abre **SQL Editor** → **New query**.
2. Pega el contenido completo de `supabase/schema.sql` y pulsa **Run**.
3. Comprueba en **Table Editor** que existen las 12 tablas (`cliente`, `administrador`, `vehiculo`, `parking`, `plaza`, `tarifa`, `reserva`, `metodo_pago`, `pago`, `dispositivo`, `acceso`, `log_auditoria`) y la vista `v_parkings`, con 3 parkings y 60 plazas de ejemplo.

El script es idempotente: si cambias algo, puedes volver a ejecutarlo entero.

## 3. Ejecutar las pruebas

1. Nueva query en **SQL Editor** con el contenido de `supabase/tests.sql`. **Run**.
2. Resultado esperado: termina sin error y en los mensajes aparecen `OK calcular_precio`, `OK barrera_entrada`, `OK barrera_salida` y `OK clave incorrecta`.
3. Las pruebas van dentro de `begin ... rollback`: no dejan datos.

Detalle en [06_pruebas.md](06_pruebas.md).

## 4. Crear el usuario administrador

1. Regístrate en la web (`auth.html`) con el email que será administrador, o créalo en **Authentication → Users → Add user**.
2. En **SQL Editor**, cambiando el email:

   ```sql
   insert into administrador (id, nombre, rol)
     select id, 'Admin', 'superadmin' from auth.users where email = 'tu@email.com'
     on conflict (id) do nothing;
   ```

3. Entra en `admin.html` con ese usuario.

## 5. Cambiar las claves de los dispositivos

Las claves demo `demo-esp32-1`, `-2` y `-3` son públicas. Para un uso real, cámbialas (una por parking) y guárdalas fuera del repositorio:

```sql
update dispositivo set clave_hash = crypt('<clave-larga-aleatoria>', gen_salt('bf'))
 where id_parking = 1;
```

Si se cambian, el simulador `barrera.html` deja de funcionar con la clave que rellena solo: hay que escribir la nueva a mano.

## 6. Configurar web/config.js

1. En Supabase: **Project Settings → API** (o **Data API**). Copia la **Project URL** y la clave **anon / public**.
2. Edita `web/config.js`:

   ```js
   window.PARKING_CONFIG = {
     SUPABASE_URL: 'https://<ref-del-proyecto>.supabase.co',
     SUPABASE_ANON_KEY: '<anon key>'
   };
   ```

La anon key es pública (va en el navegador). **Nunca** pongas aquí la `service_role` key.

## 7. Desplegar en Vercel

1. Sube el repositorio a GitHub (ya está en <https://github.com/aleeexUwU/proyecto_parking>).
2. En <https://vercel.com/new>, **Import Git Repository** y elige el repo.
3. Configura:

   | Opción | Valor |
   |---|---|
   | Framework Preset | Other |
   | Root Directory | `web` |
   | Build Command | vacío (no hay build) |
   | Output Directory | vacío / por defecto |

4. **Deploy**. Vercel da una URL `https://<nombre>.vercel.app` con HTTPS. La actual es <https://proyectoparking-web.vercel.app/>.
5. A partir de aquí, cada push a `main` redespliega solo. `web/vercel.json` aplica `cleanUrls` y las cabeceras de seguridad.

## 8. Configurar las URL de Auth en Supabase (paso manual)

> Estado: pendiente, lo hace Alex a mano.

Sin esto, los enlaces de confirmación de registro (y de recuperación de contraseña) apuntan a `localhost`.

1. Supabase → **Authentication → URL Configuration**.
2. **Site URL**: `https://proyectoparking-web.vercel.app`
3. **Redirect URLs**: añade
   - `https://proyectoparking-web.vercel.app/**`
   - `http://localhost:8080/**` (para pruebas en local)
4. **Save**.
5. Comprobación: registra un usuario nuevo y verifica que el enlace del email lleva a la URL de Vercel.

## 9. Ejecución local

No hace falta instalar nada salvo un servidor de ficheros estáticos. Los módulos ES no funcionan abriendo el HTML con `file://`.

```bash
# desde la carpeta parking-web
python -m http.server -d web 8080
```

Abre <http://localhost:8080>. La web local usa el mismo Supabase que indique `web/config.js`.

## Problemas frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| Aviso "Supabase sin configurar" | `config.js` vacío o con `PEGAR` | Paso 6 |
| Al registrarse no se puede entrar | Confirmación de email activada | Confirmar desde el email o desactivarla en **Authentication → Providers → Email** |
| El email de confirmación lleva a `localhost` | Site URL sin configurar | Paso 8 |
| `admin.html` dice "solo para administradores" | El usuario no está en `administrador` | Paso 4 |
| Barrera: "Clave de dispositivo no válida" | Clave de otro parking o cambiada | Usar la clave de ese parking |
| `404` en Vercel | Root Directory no es `web` | Revisar el paso 7 |
