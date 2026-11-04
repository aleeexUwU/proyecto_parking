// URL y anon key del proyecto Supabase (Project Settings > API).
// La anon key es pública por diseño: la seguridad la ponen las políticas RLS.
window.PARKING_CONFIG = {
  SUPABASE_URL: 'https://qyxjqopmgjambavznnqo.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5eGpxb3BtZ2phbWJhdnpubnFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1NDQ4OTgsImV4cCI6MjEwODEyMDg5OH0._bDK7NuzsVmSSDqmnjX1qZo96GTor5BL7RhIClwjmsg'
};

/* Datos del titular y contacto: salen en el pie de pagina y en las paginas
 * legales (aviso legal, politica de privacidad y politica de cookies).
 *
 *  >>> TODO: sustituye estos datos por los reales antes de publicar <<<
 *  Estan marcados como PENDIENTE en las paginas legales para que se vea
 *  claramente que hay que cambiarlos.
 */
window.PARKING_LEGAL = {
  titular: 'Mèdol Sistemes S.L.',                 // TODO: razon social real
  cif: 'B00000000',                              // TODO: CIF/NIF real
  domicilio: 'Carrer Exemple 1, 43001 Tarragona', // TODO: domicilio real
  email: 'contacto@medolsistemes.com',           // TODO: email de contacto real
  telefono: '+34 612 34 56 78',                  // TODO: telefono real
  web: 'https://proyectoparking-web.vercel.app/',
  delegado: 'protecciondatos@medolsistemes.com', // TODO: email del delegado de protección de datos
  registro: 'Registro Mercantil de Tarragona, tomo 000, folio 00, hoja T-000000', // TODO: datos registrales
  aviso: '21 de octubre de 2026',   // fecha de la ultima revision de las paginas legales
  aviso_en: '21 October 2026'
};
