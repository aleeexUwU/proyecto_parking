# API de barrera para la ESP32 (fase 3)

Dos llamadas REST a Supabase. Siempre `POST`, cuerpo JSON y estas cabeceras:

| Cabecera | Valor |
|---|---|
| `apikey` | anon key del proyecto |
| `Authorization` | `Bearer <anon key>` |
| `Content-Type` | `application/json` |

`p_clave` es la clave del dispositivo de ese parking (demo: `demo-esp32-<id_parking>`; cambiarla en producción). La matrícula se normaliza en el servidor (mayúsculas, sin espacios ni guiones).

## Entrada

```bash
curl -X POST "https://<proyecto>.supabase.co/rest/v1/rpc/barrera_entrada" \
  -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"p_parking": 1, "p_matricula": "1234 ABC", "p_clave": "demo-esp32-1"}'
```

```json
{"abrir": true, "motivo": "Reserva válida", "localizador": "TK-2026-0007", "tipo": "reserva"}
{"abrir": true, "motivo": "Entrada sin reserva", "localizador": "TK-2026-0008", "tipo": "sin_reserva"}
{"abrir": false, "motivo": "El vehículo ya está dentro", "localizador": null, "tipo": null}
{"abrir": false, "motivo": "Parking completo", "localizador": null, "tipo": null}
```

## Salida

```bash
curl -X POST "https://<proyecto>.supabase.co/rest/v1/rpc/barrera_salida" \
  -H "apikey: <ANON_KEY>" -H "Authorization: Bearer <ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"p_parking": 1, "p_matricula": "1234ABC", "p_clave": "demo-esp32-1"}'
```

```json
{"abrir": true, "motivo": "Salida con cobro", "localizador": "TK-2026-0008", "minutos": 120, "importe": 5.28}
{"abrir": true, "motivo": "Salida sin cargo", "localizador": "TK-2026-0007", "minutos": 0, "importe": 0}
{"abrir": false, "motivo": "No hay ninguna estancia en curso para esta matrícula", "localizador": null, "minutos": 0, "importe": 0}
```

## Errores

Clave incorrecta o matrícula vacía: HTTP `400` con
`{"code": "P0001", "message": "Clave de dispositivo no válida", ...}`.
En la ESP32: si el HTTP no es 200, no abrir y mostrar `message`. Solo abrir si `abrir` es `true`.
