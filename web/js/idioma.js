/* Acceso al motor de idiomas desde los modulos ES.
 * El motor (js/i18n.js) es un script clasico del <head>: los modulos lo
 * leen de window.I18n a traves de este archivo.
 */
const I = window.I18n || {
  t: (k) => k,
  getLang: () => 'es',
  setLang: () => { },
  apply: () => { },
  onChange: () => { }
};

export const t = (clave, vars) => I.t(clave, vars);
export const getLang = () => I.getLang();
export const setLang = l => I.setLang(l);
export const onChange = fn => I.onChange(fn);

/* Formato de numeros y fechas segun el idioma activo. */
export const locale = () => (getLang() === 'en' ? 'en-GB' : 'es-ES');

/* Traduce los estados de la base de datos (activa, pendiente_pago, ...).
 * Si no hay traduccion devuelve el valor con los guiones bajos en espacios. */
export function estado(valor) {
  const k = 'est.' + valor;
  const s = I.t(k);
  return s === k ? String(valor ?? '').replace(/_/g, ' ') : s;
}
