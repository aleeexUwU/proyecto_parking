# Parking Tarragona · Sprint 2

Web de reservas (estática, `web/`) + Supabase (`supabase/schema.sql`). Contrato de API: `CONTRATO.md`. API de la ESP32 (fase 3): `supabase/ESP32_API.md`.

- Supabase: proyecto `qyxjqopmgjambavznnqo`. Reaplicar el esquema: pegar `supabase/schema.sql` en el SQL Editor (es idempotente). Tests: `supabase/tests.sql`.
- Vercel: Root Directory = `web`, sin build ni framework.
- Local: `python -m http.server -d web 8080`.
- Hacer admin a un usuario: ver el final de `schema.sql`.
