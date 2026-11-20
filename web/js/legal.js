/* Contenido de las paginas legales: aviso legal, politica de privacidad y
 * politica de cookies, en espanol e ingles.
 *
 * Los datos del titular se toman de window.PARKING_LEGAL (web/config.js) y se
 * sustituyen en el texto con {titular}, {cif}, {domicilio}, {email}...
 * Los valores que siguen siendo de ejemplo se marcan en amarillo para que se
 * vea de un vistazo que hay que sustituirlos antes de publicar.
 */
import { t, getLang, onChange } from './idioma.js';

const L = window.PARKING_LEGAL || {};

/* Claves cuyo valor actual sigue siendo un ejemplo. */
const PENDIENTES = ['cif', 'domicilio', 'email', 'telefono', 'delegado', 'registro'];

function sustituir(texto) {
  let salida = texto;
  ['titular', 'cif', 'domicilio', 'email', 'telefono', 'delegado', 'registro', 'web'].forEach(k => {
    const valor = L[k] || '';
    // Dentro de href (mailto:/tel:) va el valor limpio: un <mark> ahí rompe el enlace.
    salida = salida.split('mailto:{' + k + '}').join('mailto:' + valor)
                   .split('tel:{' + k + '}').join('tel:' + valor.replace(/\s/g, ''));
    const rep = PENDIENTES.includes(k)
      ? '<mark class="pendiente" title="Dato pendiente de sustituir por el real">' + valor + '</mark>'
      : valor;
    salida = salida.split('{' + k + '}').join(rep);
  });
  return salida;
}

const AVISO_ES = `
<h2>1. Titular del sitio</h2>
<p>Este sitio web es de {titular}, con CIF {cif} y domicilio a efectos de notificaciones en {domicilio}. Para cualquier consulta relacionada con el servicio puedes usar el formulario de contacto de esta web o escribirnos a <a href="mailto:{email}">{email}</a> o llamar al <a href="tel:{telefono}">{telefono}</a>.</p>

<h2>2. Condiciones de uso</h2>
<p>El acceso a este sitio web es gratuito y no requiere registro previo para consultar parkings, tarifas y plazas libres. El uso de las funcionalidades de cliente (cuenta, vehiculos, reservas y pago) exige crear una cuenta y aceptar las condiciones de reserva que se muestran en el momento de confirmar una plaza.</p>
<p>El usuario se obliga a:<br>
a) facilitar datos veraces y mantenerlos actualizados.<br>
b) no suplantar la identidad de terceros ni registrar matriculas que no le pertenezcan.<br>
c) usar el servicio de forma que no dañe a la actividad de los parkings ni del sistema de control de acceso.<br>
d) pagar las reservas que confirme y las penalizaciones por exceso de tiempo que se generen a la salida.</p>
<p>El servicio se ofrece "en el estado en que se encuentra". No podemos garantizar la disponibilidad ininterrumpida ni que el sistema de lectura de matriculas y control de barrera funcione de forma permanente, ya que depende de la red y del funcionamiento de los lectores. En caso de incidencia en el acceso, puedes solicitar la baja de la reserva o la revision manual de los accesos.</p>

<h2>3. Propiedad intelectual</h2>
<p>El codigo, el diseño, los textos, las imagenes y el resto de elementos de esta web son propiedad de {titular} o se utilizan bajo licencia. No esta permitido reproducir, distribuir, comunicar o transformar estos contenidos sin autorizacion previa, salvo los usos previstos en la normativa de derechos de autor.</p>
<p>Los nombres y marcas de terceros que aparecen en esta web pertenecen a sus respectivos titulares y se utilizan unicamente para identificar los servicios de terceros que se ofrecen o a los que se esta vinculado.</p>

<h2>4. Responsabilidad</h2>
<p>{titular} no responde de los danos derivados de:<br>
a) la falta de disponibilidad o el fallo de las redes de telecomunicaciones.<br>
b) la suspension temporal del servicio por mantenimiento, mejoras o causas de fuerza mayor.<br>
c) el uso indebido del portal o el acceso por terceros no autorizados a las credenciales del usuario.<br>
d) errores tipograficos en la informacion publicada.</p>
<p>La web se ofrece con fines informativos y de reserva. Las tarifas y la disponibilidad que se muestran en pantalla son las vigentes en el momento de la consulta; la reserva confirmada es la que prevalece.</p>

<h2>5. Enlaces a terceros y recursos externos</h2>
<p>Esta web incluye el mapa de OpenStreetMap y recursos tipograficos y de JavaScript servidos por CDN de terceros. Al acceder a esos recursos, tus datos pueden ser tratados por el proveedor correspondiente conforme a sus propias politicas de privacidad. Puedes consultar el detalle en la <a href="cookies.html">politica de cookies</a>.</p>

<h2>6. Publicidad</h2>
<p>Esta web no muestra publicidad ni enlaces de afiliados. Los unicos enlaces externos son los necesarios para el funcionamiento del mapa y de las tipografias.</p>

<h2>7. Legislacion aplicable y jurisdiccion</h2>
<p>Este aviso se rige por la legislacion espanola. Para cualquier controversia, las partes se someten a los juzgados y tribunales que resulten aplicables conforme a la normativa vigente, respetando en todo caso el fuero que corresponda a las personas consumidoras.</p>

<h2>8. Contacto</h2>
<p>Puedes exercise tus derechos o resolver cualquier duda sobre el servicio en <a href="mailto:{email}">{email}</a> o en el <a href="tel:{telefono}">{telefono}</a>. Los datos de contacto aparecen tambien en la <a href="privacidad.html">politica de privacidad</a>.</p>
`;

const PRIVACIDAD_ES = `
<h2>1. Responsable del tratamiento</h2>
<p>El responsable del tratamiento de los datos personales es {titular} con CIF {cif} y domicilio en {domicilio}. Para cualquier ejercicio de derechos puedes escribir a <a href="mailto:{delegado}">{delegado}</a> o a <a href="mailto:{email}">{email}</a>.</p>

<h2>2. Que datos tratamos y con que finalidad</h2>
<p>Tratamos unicamente los datos necesarios para prestar el servicio de reserva de plazas y el control de acceso:</p>
<ul>
  <li><strong>Cuenta y perfil:</strong> nombre, apellidos, DNI/NIE, email, telefono y vehiculos (matricula, marca, modelo y color). Base legal: ejecucion del contrato (art. 6.1.b RGPD) y cumplimiento de obligaciones legales de identificacion.</li>
  <li><strong>Reservas y pagos:</strong> localizador, parking, franja horaria, importe, metodo de pago (solo tipo y alias, nunca el numero completo de la tarjeta ni el CVV), estado de la reserva y fecha de aceptacion de las condiciones. Base legal: ejecucion del contrato.</li>
  <li><strong>Accesos al parking:</strong> matricula leida, fecha y hora, tipo de acceso (entrada o salida), resultado y motivo. Base legal: ejecucion del contrato y legitimo interes en mantener la trazabilidad y la seguridad del aparcamiento.</li>
  <li><strong>Registro de auditoria:</strong> acciones realizadas sobre los datos y direccion IP de origen. Base legal: legitimo interes en la seguridad y la trazabilidad de la aplicacion, conforme al art. 29 de la LOPDGDD.</li>
  <li><strong>Navegacion y cookies:</strong> idioma elegido y decision sobre las cookies. Base legal: consentimiento (art. 6.1.a RGPD) y, para lo estrictamente necesario, interes legitimo en el funcionamiento del sitio.</li>
</ul>
<p>No tratamos categorias especiales de datos. El DNI/NIE se cifra en el servidor y la tarjeta de pago nunca se almacena: solo se guardan el tipo de medio y un alias que eliges tu.</p>

<h2>3. Origen de los datos</h2>
<p>Los datos los facilita el propio usuario al registrarse y al crear la reserva. La matricula leida en la barrera la genera el lector del parking, no el usuario.</p>

<h2>4. Destinatarios y transferencias internacionales</h2>
<p>Los datos se tratan en servidores de <strong>Supabase</strong> (proveedor con servidores en la Union Europea) y se sirven desde <strong>Vercel</strong>. No cedemos tus datos a terceros con fines comerciales ni hacemos perfiles publicitarios.</p>
<p>El mapa de OpenStreetMap se carga desde un servidor externo, lo que supone que el proveedor de este recurso puede conocer tu direccion IP. Puedes evitarlo si no aceptas las cookies de terceros en el panel de preferencias. No hay transferencias internacionales fuera del Espacio Economico Europeo en nuestros proveedores principales.</p>

<h2>5. Conservacion</h2>
<p>Los datos de la cuenta y del perfil se conservan mientras la cuenta este activa. Las reservas y los registros de acceso se conservan durante el plazo de <strong>5 anos</strong> por obligacion legal (art. 30.3.a de la LOPDGDD, como plazo de prescripcion de las acciones para exigir responsabilidad). Las reservas nunca se borran del historico: se cancelan, lo que conserva la trazabilidad.</p>

<h2>6. Seguridad</h2>
<p>Las contrasenas se guardan cifradas con hash <em>bcrypt</em>, nunca en claro. El DNI/NIE se cifra con AES. El acceso a la base de datos esta protegido por politicas de seguridad a nivel de fila (RLS) de Supabase, de modo que cada usuario solo ve lo que le corresponde. La web se sirve por HTTPS con cabeceras de seguridad y la conexion con la base de datos utiliza la clave publica de solo lectura.</p>

<h2>7. Tus derechos</h2>
<p>Puedes ejercer en cualquier momento los derechos de acceso, rectificacion, supresion, limitacion, oposicion y portabilidad escribiendo a <a href="mailto:{delegado}">{delegado}</a> o a <a href="mailto:{email}">{email}</a>. Incluye en el mensaje tu nombre, el email con el que te registraste y el derecho que quieres ejercer.</p>
<p>Si consideras que no hemos atendido correctamente tu solicitud, puedes reclamar ante la Agencia Espanola de Proteccion de Datos (www.aepd.es).</p>

<h2>8. Menores de edad</h2>
<p>El servicio es para personas mayores de 18 anos. No tratamos conscientemente datos de menores de esa edad. Si crees que un menor nos ha facilitado datos, contacta con nosotros y los eliminaremos.</p>

<h2>9. Cambios en esta politica</h2>
<p>Actualizaremos esta politica cuando cambien el tratamiento o la normativa aplicable. La fecha de la ultima actualizacion aparece al principio de la pagina.</p>
`;

const COOKIES_ES = `
<h2>1. Que son las cookies</h2>
<p>Las cookies son pequenos archivos que el navegador guarda en tu equipo y que permiten que esta web funcione y remember tus preferencias. Algunas son necesarias y no se pueden desactivar; otras solo se cargan si nos das tu consentimiento.</p>

<h2>2. Cookies y almacen local que usa esta web</h2>
<div class="tabla-wrap"><table>
  <thead><tr><th scope="col">Nombre</th><th scope="col">Proposito</th><th scope="col">Tipo</th><th scope="col">Duracion</th><th scope="col">Categoria</th></tr></thead>
  <tbody>
    <tr><td><code>pm_consent</code></td><td>Guarda que decision tomaste sobre las cookies, para no volver a preguntartelo.</td><td>Cookie propia</td><td>12 meses</td><td>Necesaria</td></tr>
    <tr><td><code>pm_idioma</code></td><td>Recuerda si elegiste espanol o ingles.</td><td>Almacenamiento local</td><td>Hasta que lo borres</td><td>Necesaria</td></tr>
    <tr><td><code>pm_consent</code></td><td>Permisos que has concedido a cada categoria de cookies.</td><td>Almacenamiento local</td><td>Hasta que lo borres</td><td>Necesaria</td></tr>
    <tr><td><code>sb-qyxjqopmgjambavznnqo-auth-token</code></td><td>Mantiene tu sesion iniciada y tu token de acceso a la base de datos.</td><td>Almacenamiento local</td><td>Hasta que cierres sesion</td><td>Necesaria</td></tr>
  </tbody>
</table></div>
<p>La cookie <code>pm_consent</code> es la unica cookie que este sitio escribe directamente en tu navegador. Las demas preferencias se guardan en el almacenamiento local del navegador, que es tecnologicamente equivalente y sirve para la misma finalidad. Puedes borrarlas desde la configuracion de tu navegador.</p>

<h2>3. Categorias de cookies</h2>
<ul>
  <li><strong>Necesarias:</strong> permiten el funcionamiento basico (sesion, idioma y decision sobre cookies). Siempre estan activas.</li>
  <li><strong>Analiticas:</strong> permiten medir de forma agregada como se usa la web. Ahora mismo <strong>no hay ninguna activa</strong>, pero el sistema esta preparado para activarlas cuando el equipo lo decida.</li>
  <li><strong>Marketing:</strong> permitiran mostrar comunicaciones relevantes. Ahora mismo <strong>no hay ninguna activa</strong>.</li>
</ul>

<h2>4. Recursos de terceros que se cargan</h2>
<p>Esta web carga recursos de terceros que no instalan cookies, pero que si ven tu direccion IP al conectarse con ellos:</p>
<ul>
  <li><strong>Google Fonts</strong> (fonts.googleapis.com y fonts.gstatic.com): tipografia del sitio.</li>
  <li><strong>cdnjs.cloudflare.com</strong>: animaciones (GSAP y ScrollTrigger).</li>
  <li><strong>cdn.jsdelivr.net</strong>: cliente de Supabase y escena 3D (three.js).</li>
  <li><strong>openstreetmap.org</strong>: mapa de ubicacion de los parkings.</li>
</ul>
<p>El mapa de OpenStreetMap se muestra dentro de un <em>iframe</em> con la politica de referencias desactivada (<code>referrerpolicy="no-referrer"</code>). Si en el futuro se incorpora una herramienta de analitica o de publicidad, su script permanecera bloqueado hasta que aceptes esa categoria.</p>

<h2>5. Como gestionamos tu consentimiento</h2>
<p>La primera vez que entras te mostramos un aviso con tres botones: <strong>Aceptar todo</strong>, <strong>Solo las necesarias</strong> y <strong>Preferencias</strong>, donde puedes activar o desactivar cada categoria por separado. Tu decision se guarda y ya no te molestamos.</p>
<p>Puedes cambiar tu decision en cualquier momento desde esta misma pagina, con el boton de <strong>preferencias de cookies</strong>. Si cambias tu decision, recargamos la pagina para que los cambios se apliquen de verdad.</p>
<p>Retirar el consentimiento es tan facil como darlo, y no penaliza al usuario.</p>

<h2>6. Como borrar cookies desde tu navegador</h2>
<p>Puedes borrar las cookies y los datos del sitio desde la configuracion de tu navegador (en Chrome, el icono de la llave o de informacion de la pagina &gt; Cookies y datos de sitios &gt; Gestionar datos). Ten en cuenta que, si borras las cookies necesarias, se cerrara tu sesion.</p>
`;

/* ------------------------------ versión inglesa ------------------------------ */

const AVISO_EN = `
<h2>1. Website owner</h2>
<p>This website is operated by {titular}, with tax identification number {cif} and registered address for notices at {domicilio}. For anything about the service you can use the contact details below: write to <a href="mailto:{email}">{email}</a> or call <a href="tel:{telefono}">{telefono}</a>.</p>

<h2>2. Terms of use</h2>
<p>Access to this website is free and no registration is needed to browse car parks, rates and free spaces. Using the customer features (account, vehicles, bookings and payment) requires creating an account and accepting the booking terms shown when you confirm a space.</p>
<p>You agree to:<br>
a) provide truthful details and keep them up to date.<br>
b) not impersonate third parties or register plates that are not yours.<br>
c) use the service in a way that does not disrupt the car parks or the access control system.<br>
d) pay for the bookings you confirm and for any overstay charge arising on exit.</p>
<p>The service is provided "as is". We cannot guarantee uninterrupted availability, nor that the plate reading and barrier control will work at all times, since it depends on the network and on the readers. If there is a problem at the entrance you can request a cancellation of the booking or a manual review of the access log.</p>

<h2>3. Intellectual property</h2>
<p>The code, design, texts, images and all other elements of this website belong to {titular} or are used under licence. Reproducing, distributing, publishing or transforming them without prior permission is not allowed, except for the uses permitted by copyright law.</p>
<p>Third party names and brands shown on this website belong to their respective owners and are only used to identify the third party services offered or linked to.</p>

<h2>4. Liability</h2>
<p>{titular} is not liable for damage arising from:<br>
a) lack of availability or network failures.<br>
b) temporary suspension of the service for maintenance, improvements or force majeure.<br>
c) misuse of the site, or access by third parties not authorised to use your credentials.<br>
d) typographical errors in the published information.</p>
<p>The website is provided for information and booking purposes. The rates and availability shown on screen are the ones in force at the time you look; the confirmed booking is what prevails.</p>

<h2>5. Third party links and external resources</h2>
<p>This website embeds the OpenStreetMap map and loads fonts and JavaScript from third party CDNs. When those resources are loaded, your data may be processed by the relevant provider under its own privacy policy. See the <a href="cookies.html">cookie policy</a> for the details.</p>

<h2>6. Advertising</h2>
<p>This website shows no advertising and no affiliate links. The only external links are the ones needed for the map and the fonts to work.</p>

<h2>7. Applicable law and jurisdiction</h2>
<p>This notice is governed by Spanish law. Any dispute will be submitted to the courts that apply under the rules in force, always respecting the jurisdiction that corresponds to consumer users.</p>

<h2>8. Contact</h2>
<p>You can exercise your rights or ask any question about the service at <a href="mailto:{email}">{email}</a> or <a href="tel:{telefono}">{telefono}</a>. The same contact details appear in the <a href="privacidad.html">privacy policy</a>.</p>
`;

const PRIVACIDAD_EN = `
<h2>1. Data controller</h2>
<p>The controller of your personal data is {titular}, with tax identification number {cif} and registered address at {domicilio}. To exercise any right, write to <a href="mailto:{delegado}">{delegado}</a> or to <a href="mailto:{email}">{email}</a>.</p>

<h2>2. What data we process and why</h2>
<p>We only process the data needed to run the parking booking service and access control:</p>
<ul>
  <li><strong>Account and profile:</strong> first name, surname, ID number, email, phone and vehicles (plate, make, model and colour). Legal basis: performance of the contract (art. 6.1.b GDPR) and compliance with legal identification obligations.</li>
  <li><strong>Bookings and payments:</strong> reference, car park, time slot, amount, payment method (only the type and an alias, never the full card number or the CVV), booking status and the time the terms were accepted. Legal basis: performance of the contract.</li>
  <li><strong>Parking accesses:</strong> plate read, date and time, type of access (entry or exit), result and reason. Legal basis: performance of the contract and legitimate interest in keeping a trace of the car park and keeping it secure.</li>
  <li><strong>Audit log:</strong> actions carried out on the data and the source IP address. Legal basis: legitimate interest in the security and traceability of the application, under art. 29 of the Spanish data protection law.</li>
  <li><strong>Browsing and cookies:</strong> the language you choose and your cookie decision. Legal basis: consent (art. 6.1.a GDPR) and, for what is strictly necessary, legitimate interest in the site working properly.</li>
</ul>
<p>We do not process special categories of data. Your ID number is encrypted on the server and the payment card is never stored: only the payment type and an alias you choose are kept.</p>

<h2>3. Where the data comes from</h2>
<p>You provide the data yourself when you register and when you book. The plate read at the barrier is generated by the car park reader, not by you.</p>

<h2>4. Recipients and international transfers</h2>
<p>The data is processed on <strong>Supabase</strong> servers (a provider with servers in the European Union) and served from <strong>Vercel</strong>. We do not sell your data to third parties and we do not build advertising profiles.</p>
<p>The OpenStreetMap map is loaded from an external server, which means that provider can see your IP address. You can avoid this by not accepting third party cookies in the preferences panel. Our main providers do not transfer data outside the European Economic Area.</p>

<h2>5. Retention</h2>
<p>Account and profile data is kept while the account is active. Bookings and access logs are kept for <strong>5 years</strong> because of a legal obligation (art. 30.3.a of the Spanish data protection law, as a limitation period for claims). Bookings are never deleted from the history: they are cancelled, which keeps the traceability.</p>

<h2>6. Security</h2>
<p>Passwords are stored hashed with <em>bcrypt</em>, never in plain text. Your ID number is encrypted with AES. Access to the database is protected by Supabase row level security (RLS), so each user only sees what belongs to them. The site is served over HTTPS with security headers, and the connection to the database uses a read-only public key.</p>

<h2>7. Your rights</h2>
<p>You can exercise your rights of access, rectification, erasure, restriction, objection and portability at any time by writing to <a href="mailto:{delegado}">{delegado}</a> or <a href="mailto:{email}">{email}</a>. Please include your name, the email you registered with and the right you want to exercise.</p>
<p>If you think we have not handled your request properly, you can complain to the Spanish Data Protection Agency (www.aepd.es).</p>

<h2>8. Minors</h2>
<p>The service is for people over 18. We do not knowingly process data from minors. If you believe a minor has given us data, contact us and we will delete it.</p>

<h2>9. Changes to this policy</h2>
<p>We will update this policy when the processing or the applicable rules change. The date of the last update is shown at the top of the page.</p>
`;

const COOKIES_EN = `
<h2>1. What cookies are</h2>
<p>Cookies are small files your browser stores on your device. They let this website work and remember your preferences. Some are required and cannot be switched off; the rest only load if you consent.</p>

<h2>2. Cookies and local storage used by this site</h2>
<div class="tabla-wrap"><table>
  <thead><tr><th scope="col">Name</th><th scope="col">Purpose</th><th scope="col">Type</th><th scope="col">Duration</th><th scope="col">Category</th></tr></thead>
  <tbody>
    <tr><td><code>pm_consent</code></td><td>Stores the cookie decision you made so we do not ask again.</td><td>First party cookie</td><td>12 months</td><td>Essential</td></tr>
    <tr><td><code>pm_idioma</code></td><td>Remembers whether you chose Spanish or English.</td><td>Local storage</td><td>Until you clear it</td><td>Essential</td></tr>
    <tr><td><code>pm_consent</code></td><td>Permissions you granted to each cookie category.</td><td>Local storage</td><td>Until you clear it</td><td>Essential</td></tr>
    <tr><td><code>sb-qyxjqopmgjambavznnqo-auth-token</code></td><td>Keeps you logged in and holds your database access token.</td><td>Local storage</td><td>Until you log out</td><td>Essential</td></tr>
  </tbody>
</table></div>
<p><code>pm_consent</code> is the only cookie this site writes directly to your browser. The other preferences are kept in the browser's local storage, which is technically equivalent and serves the same purpose. You can clear them from your browser settings.</p>

<h2>3. Cookie categories</h2>
<ul>
  <li><strong>Essential:</strong> they make the basic service work (session, language and your cookie decision). They are always active.</li>
  <li><strong>Analytics:</strong> they let us measure in aggregate how the site is used. <strong>None is active right now</strong>, but the system is ready to enable them when the team decides to.</li>
  <li><strong>Marketing:</strong> they will allow relevant communications to be shown. <strong>None is active right now</strong>.</li>
</ul>

<h2>4. Third party resources that are loaded</h2>
<p>This site loads third party resources that do not set cookies but that do see your IP address when you connect to them:</p>
<ul>
  <li><strong>Google Fonts</strong> (fonts.googleapis.com and fonts.gstatic.com): the site fonts.</li>
  <li><strong>cdnjs.cloudflare.com</strong>: animations (GSAP and ScrollTrigger).</li>
  <li><strong>cdn.jsdelivr.net</strong>: the Supabase client and the 3D scene (three.js).</li>
  <li><strong>openstreetmap.org</strong>: map showing where the car parks are.</li>
</ul>
<p>The OpenStreetMap map is shown in an <em>iframe</em> with the referrer policy disabled (<code>referrerpolicy="no-referrer"</code>). If an analytics or advertising tool is added in the future, its script stays blocked until you accept that category.</p>

<h2>5. How we handle your consent</h2>
<p>The first time you visit, we show a notice with three buttons: <strong>Accept all</strong>, <strong>Essential only</strong> and <strong>Preferences</strong>, where you can switch each category on or off. Your choice is stored and we will not ask again.</p>
<p>You can change your decision at any time from this page, with the <strong>cookie preferences</strong> button. If you change it, we reload the page so the change really takes effect.</p>
<p>Withdrawing consent is as easy as giving it, and users are not penalised for it.</p>

<h2>6. How to clear cookies from your browser</h2>
<p>You can clear cookies and site data from your browser settings (in Chrome: the key or page info icon &gt; Cookies and site data &gt; Manage data). Bear in mind that clearing the essential cookies will log you out.</p>
`;

const DOCUMENTOS = {
  aviso: { es: AVISO_ES, en: AVISO_EN, titulo: { es: 'Aviso legal', en: 'Legal notice' } },
  privacidad: { es: PRIVACIDAD_ES, en: PRIVACIDAD_EN, titulo: { es: 'Política de privacidad', en: 'Privacy policy' } },
  cookies: { es: COOKIES_ES, en: COOKIES_EN, titulo: { es: 'Política de cookies', en: 'Cookie policy' } }
};

/* Dibuja el documento que toca en el idioma activo. */
export function pintarDocumento(clave, destino) {
  const doc = DOCUMENTOS[clave];
  if (!doc) return;
  const lang = getLang();
  destino.innerHTML = sustituir(doc[lang] || doc.es);
}

/* Bloque de datos de contacto del titular. */
function pintarContacto(destino) {
  const campos = [
    ['leg.etq_titular', L.titular, null],
    ['leg.etq_cif', L.cif, null],
    ['leg.etq_domicilio', L.domicilio, null],
    ['leg.etq_email', L.email, L.email ? 'mailto:' + L.email : null],
    ['leg.etq_telefono', L.telefono, L.telefono ? 'tel:' + L.telefono : null]
  ];
  destino.innerHTML = campos.filter(c => c[1]).map(c => {
    const clave = c[0].replace('leg.etq_', '').toLowerCase();
    const valor = PENDIENTES.includes(clave) ? '<mark class="pendiente">' + c[1] + '</mark>' : c[1];
    return '<div><span class="etq">' + t(c[0]) + '</span>' +
      (c[2] ? '<a href="' + c[2] + '">' + valor + '</a>' : '<span>' + valor + '</span>') + '</div>';
  }).join('');
}

/* Pinta la pagina legal entera: titulo, fecha, contacto y cuerpo. */
export function pintarPagina(clave) {
  const doc = DOCUMENTOS[clave];
  if (!doc) return;
  const lang = getLang();
  const titulo = document.getElementById('titulo');
  if (titulo) titulo.textContent = doc.titulo[lang] || doc.titulo.es;
  const act = document.getElementById('actualizado');
  if (act) act.textContent = t('leg.actualizado', { fecha: lang === 'en' ? (L.aviso_en || L.aviso) : L.aviso });
  const contacto = document.getElementById('contacto');
  if (contacto) pintarContacto(contacto);
  const cuerpo = document.getElementById('cuerpo-legal');
  if (cuerpo) pintarDocumento(clave, cuerpo);
}

/* Arranque automatico: la pagina indica que documento muestra en data-doc. */
function iniciar() {
  const clave = document.body.dataset.doc;
  if (!clave) return;
  pintarPagina(clave);
  onChange(() => pintarPagina(clave));
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
else iniciar();

export const titulos = Object.fromEntries(Object.entries(DOCUMENTOS).map(([k, v]) => [k, v.titulo]));
export { sustituir, t };
