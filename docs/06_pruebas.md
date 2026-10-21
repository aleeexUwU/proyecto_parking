# 06 · Pruebas

## Pruebas automáticas de base de datos (supabase/tests.sql)

Se ejecutan en el SQL Editor de Supabase después de `schema.sql`. Todo va dentro de `begin ... rollback`, así que no dejan datos. Cada bloque usa `ASSERT`: si una comprobación falla, la ejecución se para con el mensaje del fallo.

| # | Qué comprueba | Cómo |
|---|---|---|
| 1 | `calcular_precio` | 10:00 → 12:00 en el parking 1 da 120 min, base 4,80, gastos 0,48, total 5,28 |
| 2 | Entrada sin reserva | `barrera_entrada(1, 'tst-0001 z', 'demo-esp32-1')` abre con `tipo = sin_reserva`, normaliza a `TST0001Z`, ocupa una plaza (`plazas_libres` baja en 1) y registra un `acceso` permitido |
| 3 | Doble entrada | La misma matrícula otra vez se deniega y queda un `acceso` denegado |
| 4 | Salida con cobro | Simula 120 min dentro; `barrera_salida` abre, cobra 120 min = 5,28 €, deja la reserva `finalizada` con `salida_real` y crea el `pago` `estancia` de 5,28 |
| 5 | Clave incorrecta | `clave-mala` lanza `Clave de dispositivo no válida`; la clave del parking 1 en el parking 2 también da error |

Resultado registrado: ejecutado en el proyecto remoto `qyxjqopmgjambavznnqo` el 21/10/2026, sin errores.

### Cómo ejecutarlos

1. Supabase → **SQL Editor** → **New query**.
2. Pega `supabase/tests.sql` y pulsa **Run**.
3. Debe terminar sin error. En los mensajes (notices) aparecen `OK calcular_precio`, `OK barrera_entrada`, `OK barrera_salida` y `OK clave incorrecta`.

### Qué no cubren

- `crear_reserva` y `cancelar_reserva` (necesitan un usuario autenticado; se prueban a mano desde la web).
- Entrada con reserva web (ventana de 30 minutos) y cobro de exceso.
- Políticas RLS vistas desde otro usuario.
- Parking completo.

Estos casos están en el plan manual.

## Plan de pruebas manual de la web

URL: <https://proyectoparking-web.vercel.app/> (o local en `http://localhost:8080`). La columna **Resultado** la rellena el equipo al ejecutar cada prueba (OK / FALLO + observaciones y captura).

### Público

| ID | Caso | Pasos | Esperado | Resultado |
|---|---|---|---|---|
| P01 | Ver parkings | Abrir `index.html` sin sesión | Aparecen los 3 parkings con plazas libres, totales (18) y precio/min | |
| P02 | Calcular precio | En la calculadora: parking 1, entrada 10:00, salida 12:00 | Total 5,28 € | |
| P03 | Salida antes que entrada | Calculadora con salida anterior a la entrada | Mensaje de error, sin precio | |
| P04 | Sin configuración | Servir la web con `config.js` vacío | Aviso "Supabase sin configurar" | |

### Registro y sesión

| ID | Caso | Pasos | Esperado | Resultado |
|---|---|---|---|---|
| A01 | Registro | `auth.html` → rellenar todos los campos → crear cuenta | Mensaje de cuenta creada (o entra directo) y aparece la fila en `cliente` con nombre, apellidos, DNI y teléfono | |
| A02 | Campo obligatorio vacío | Registro dejando un campo obligatorio vacío | Mensaje "Revisa el campo..." y foco en ese campo | |
| A03 | Login incorrecto | Entrar con una contraseña errónea | "Email o contraseña incorrectos." | |
| A04 | Login correcto | Entrar con un usuario válido | Redirige a `cuenta.html`; la navegación muestra "Salir" | |
| A05 | Página protegida sin sesión | Abrir `cuenta.html` sin sesión | Redirige a `auth.html?next=cuenta.html` | |
| A06 | Cerrar sesión | Pulsar "Salir" | Vuelve al inicio sin sesión | |
| A07 | Email de confirmación | Registrar un email real con la confirmación activada | El enlace del correo lleva a la URL de Vercel | |

### Vehículos

| ID | Caso | Pasos | Esperado | Resultado |
|---|---|---|---|---|
| V01 | Alta | Añadir `1234 abc` | Aparece como `1234ABC` | |
| V02 | Matrícula inválida | Añadir `AB` | Error "entre 4 y 10 letras o números" | |
| V03 | Duplicada | Añadir una matrícula que ya existe (propia o de otro cliente) | "Esa matrícula ya está registrada." | |
| V04 | Baja | Dar de baja un vehículo | Desaparece de la lista y del selector de reserva | |

### Reservas

| ID | Caso | Pasos | Esperado | Resultado |
|---|---|---|---|---|
| R01 | Previsualización | Cambiar parking/horas | Se actualizan plazas libres y total | |
| R02 | Sin aceptar condiciones | Confirmar sin marcar la casilla | Error, no se crea la reserva | |
| R03 | Reserva correcta | Vehículo, mañana 10:00-12:00, aceptar y confirmar | Localizador `TK-2026-NNNN`, total 5,28 €, aparece en "Mis reservas" como `activa` | |
| R04 | Entrada en el pasado | Reservar con entrada anterior a ahora | "La entrada debe ser futura" | |
| R05 | Parking completo | Ocupar todas las plazas de un tramo (o dejarlas fuera de servicio desde admin) y reservar | "No hay plazas libres en ese horario" | |
| R06 | Justificante | Pulsar "Justificante" | Diálogo de impresión con los datos de la reserva; se puede guardar en PDF | |
| R07 | Cancelar | Cancelar una reserva activa futura | Pasa a `cancelada`; existe un `pago` `reembolso` | |
| R08 | No cancelable | Reserva cancelada o ya empezada | No aparece el botón Cancelar | |
| R09 | Aislamiento RLS | Con el usuario B, intentar ver reservas del usuario A | B solo ve las suyas | |

### Barrera (simulador)

| ID | Caso | Pasos | Esperado | Resultado |
|---|---|---|---|---|
| B01 | Entrada con reserva | Reserva que empiece en menos de 30 min → Entrada con su matrícula | "BIENVENIDO", "Reserva válida", localizador; reserva `en_curso` | |
| B02 | Entrada sin reserva | Matrícula sin reserva → Entrada | "Entrada sin reserva", se crea reserva `sin_reserva` | |
| B03 | Ya dentro | Repetir Entrada con la misma matrícula | "ACCESO DENEGADO", "El vehículo ya está dentro" | |
| B04 | Salida en plazo | Salida de B01 antes de la salida prevista | "Salida sin cargo", 0 € | |
| B05 | Salida con exceso | Salida de una reserva web pasada su salida prevista | "Salida con cobro" con los minutos de exceso | |
| B06 | Salida sin estancia | Salida de una matrícula que no está dentro | "No hay ninguna estancia en curso..." | |
| B07 | Clave incorrecta | Cambiar la clave y pulsar Entrada | "ERROR Clave de dispositivo no válida" | |
| B08 | Cierre automático | Entrada permitida | La barrera sube y baja sola a los 6 s | |

### Administración

| ID | Caso | Pasos | Esperado | Resultado |
|---|---|---|---|---|
| D01 | Usuario no admin | Entrar en `admin.html` con un cliente | "Esta zona es solo para administradores" | |
| D02 | Acceso admin | Entrar con el administrador | Nombre y rol, todas las secciones visibles | |
| D03 | Ocupación | Tras B02 | La ocupación del parking sube en 1 | |
| D04 | Buscar | Filtrar por matrícula parcial, estado y fecha | Solo salen las reservas que cumplen el filtro | |
| D05 | Accesos | Tras las pruebas B | Aparecen las lecturas permitidas y denegadas con su motivo | |
| D06 | Alta / edición de parking | Añadir un parking y editarlo | Se guarda y aparece en la lista | |
| D07 | Desactivar parking | Desactivar uno | Desaparece de `index.html` | |
| D08 | Plaza fuera de servicio | Cambiar una plaza a fuera de servicio | Bajan las plazas totales y libres | |
| D09 | Nueva tarifa | Poner 0,05 €/min | La anterior queda con `vigente_hasta`; la calculadora usa 0,05 | |

### Seguridad básica

| ID | Caso | Pasos | Esperado | Resultado |
|---|---|---|---|---|
| S01 | HTTPS y cabeceras | Revisar en DevTools → Network las cabeceras de la web de Vercel | HTTPS válido y cabeceras de `vercel.json` presentes | |
| S02 | API anónima | `curl` a `/rest/v1/reserva` solo con la anon key | Lista vacía `[]` (RLS) | |
| S03 | RPC reservada | Llamar a `crear_reserva` con la anon key sin sesión | Error de permisos | |
