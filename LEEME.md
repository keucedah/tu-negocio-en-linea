# Tu Negocio en Línea HN

Plataforma SaaS de catálogos en línea: tu página, tu panel de clientes y la tienda de cada cliente en un solo proyecto (Next.js + Supabase).

- `supabase/vitrina.sql`: base de datos completa. Se ejecuta una vez en un proyecto de Supabase nuevo.
- `.env.example`: variables que van en Vercel. `SUPABASE_SERVICE_ROLE_KEY` solo en Vercel, nunca en GitHub ni con `NEXT_PUBLIC_`.
- Sin variables, el sitio abre en modo demostración con datos de ejemplo.

Los pasos completos están en la guía `guia-plataforma.pdf`.

## Novedades de la 3.6.1: solo 6 países

- Al registrarse y en los formularios del panel solo se puede elegir **Honduras, Guatemala, El Salvador, Nicaragua, Costa Rica y Estados Unidos**. Los registros viejos de otros países se siguen viendo y editando igual.
- **Estados Unidos**: el estado se elige de la lista (50 estados, Washington D. C. y Puerto Rico) y la ciudad se escribe.
- En Supabase: si ya ejecutaste `actualizacion-3.6.sql`, ejecuta solo `supabase/actualizacion-3.6.1-eeuu.sql`. Si todavía no, ejecuta los de la 3.6 (abajo): ya traen a Estados Unidos.

## Novedades de la 3.6: lista de países, departamentos, municipios y aldeas

**Antes de subir el código**, en Supabase > SQL Editor ejecuta, en este orden:
1. `supabase/actualizacion-3.6.sql` (países, departamentos y municipios; corrige los registros que ya hay).
2. `supabase/actualizacion-3.6-aldeas.sql` (aldeas y caseríos de Honduras).

Los dos se pueden ejecutar más de una vez.

- **Lista guardada en Supabase**, la misma para el sitio y la App:
  - Honduras: 18 departamentos y 298 municipios.
  - Guatemala: 22 departamentos y 340 municipios.
  - El Salvador: 14 departamentos y 262 distritos (los antiguos municipios), agrupados en sus 44 municipios.
  - Nicaragua: 15 departamentos y 2 regiones autónomas, con 153 municipios.
  - Costa Rica: 7 provincias y 84 cantones.
- **Registro:** en esos países el departamento y el municipio se eligen de la lista, con el nombre de cada país
  (Departamento, Provincia, Municipio, Distrito, Cantón). En otros países se siguen escribiendo.
- **Aldeas:** al escribir la aldea salen sugerencias de la lista del municipio, sin importar tildes, mayúsculas
  ni errores pequeños ("concexcion de maria" sugiere "Concepción de María"). Si no está, se guarda como la
  escribió y se le sugiere a los siguientes.
  - Precarga: 10,648 aldeas y caseríos de Honduras de GeoNames (CC BY 4.0), con el código de municipio del INE.
    No es la lista completa del INE y algunos nombres vienen sin tildes.
- **Panel > Aldeas:** nuevas por revisar, posibles repetidas y por municipio. Corregir o unir una aldea también
  la corrige en clientes, tiendas y compradores.
- **Registros que ya había:** los municipios mal escritos que se agregaron a mano ("Goascoran", "guascoran")
  se unen al oficial y se pasan sus tiendas, clientes, delivery, publicidad y compradores. País, departamento,
  municipio y aldea quedan escritos igual que en la lista.
- **App:** `app_ubicaciones(version)` entrega la lista completa; la App la baja una vez y solo otra vez cuando cambia.

## Novedades de la 3.5: plan Gratis sin vencimiento, orden por plan y cuentas en la App

**Antes, ejecuta en Supabase > SQL Editor el archivo `supabase/actualizacion-3.5.sql`** (necesita los de la 3.4).
Se puede ejecutar más de una vez. Después sube el código (GitHub → Vercel).

- **Plan Gratis sin vencimiento:** quien se registra en `/registro` (o en la App para todos) queda **activo** en el plan
  *Gratis*: su tienda es pública, puede tener hasta 5 productos y **ya no se borra a los 7 días**. Se quitó la limpieza
  diaria (`/api/limpiar-pruebas` y el cron de `vercel.json`). Al pagar un plan, el límite sube al de su plan, como antes.
- **Los que estaban en la prueba de 7 días pasan a Gratis:** el SQL activa a los clientes que se registraron solos, sin
  plan y sin licencia de Freemius, y publica su tienda con 5 productos. Los que pagaron y se les venció siguen suspendidos.
- **Si deja de pagar, pasa a Gratis (no se suspende):** cuando la suscripción de Freemius vence, se cancela o se
  reembolsa, el cliente queda *activo* en Gratis y su tienda sigue pública. Solo el administrador suspende a mano.
  El SQL pasa a Gratis a los que ya estaban suspendidos por falta de pago en línea.
- **Productos de más se ocultan, no se borran:** si una tienda tiene más productos que su plan (por ejemplo 8 en Gratis),
  se ven los más nuevos hasta el límite y los demás quedan ocultos para los visitantes, `/tiendas` y la App. El dueño
  los sigue viendo en su panel con un aviso. Al pagar un plan vuelven a verse todos; si borra uno visible, aparece el
  siguiente oculto. Mientras pase del límite no puede agregar productos nuevos.
- **Orden por plan:** cada tienda tiene una *prioridad* que se calcula sola con el precio de su plan (el plan más alto
  primero, luego Pro, luego los planes inferiores y al final las gratis). Se usa en la lista de tiendas (`/tiendas`),
  en el buscador de productos (primero las tiendas de plan más alto y luego el precio más bajo) y en la App para todos.
  Si cambias el plan de un cliente, su estado o el precio de un plan, el orden se corrige solo.
- **Registro con ubicación completa y logo:** el formulario pide país (lista), departamento (lista, en Honduras) o
  provincia, municipio o ciudad, aldea (opcional), celular (WhatsApp) y el logo (opcional, se puede subir después).
  En Honduras, si el municipio no está en la lista, se agrega solo. Arriba lleva el aviso de que el formulario es para
  registrar su negocio en línea y aparecer en la App. La ficha del cliente muestra la ubicación.
- **Página principal:** aviso *Empieza gratis, sin fecha de vencimiento* con el botón *Registrar mi negocio*.
- **Cuentas para la App para todos** (rutas nuevas, la App manda el token de la sesión de Supabase):
  - `POST /api/cuenta/vendedor`: registro de vendedor (los mismos datos y reglas que `/registro`).
  - `POST /api/cuenta/comprador`: registro de comprador (nombres, apellidos, celular, ubicación, dirección y referencia).
    `PUT` guarda o cambia sus datos de entrega.
  - `GET /api/cuenta`: perfil, negocio (con la dirección de la tienda), plan y planes. `DELETE /api/cuenta`: elimina la
    cuenta (no deja si tiene un plan pagado que se renueva solo; si el cliente tiene pagos, su ficha queda *Cancelado*).
  - `POST /api/cuenta/negocio`: cambia el nombre de la tienda y el logo. `POST /api/cuenta/clave`: cambia la contraseña.
- **Tabla nueva `compradores`:** datos de entrega de cada comprador; cada uno ve y cambia solo los suyos.
- Archivos nuevos: `supabase/actualizacion-3.5.sql`, `lib/cuentas/*`, `app/api/cuenta/**`. Cambian: `app/registro/*`,
  `app/[tienda]/admin/page.tsx`, `components/tienda/admin/SeccionPlan.tsx`, `lib/prueba.ts`, `lib/freemius.ts`,
  `lib/panel/tiendas.ts`, `lib/panel/types.ts`, `lib/directorio.ts`, `app/page.tsx`, `app/admin/clientes/[id]/page.tsx`,
  `vercel.json`, `package.json`. Se borra `app/api/limpiar-pruebas`.

## Novedades de la 3.3: promoción en la instalación, pago anual y dominio propio opcional

**Antes, ejecuta en Supabase > SQL Editor el archivo `supabase/actualizacion-3.3.sql`** (necesita el de la 3.2).
Se puede ejecutar más de una vez. Después sube el código (GitHub → Vercel). Sin el SQL el sitio sigue igual que antes:
sin promociones y con 10 % anual calculado, pero no se puede guardar "pago anual" en un cliente.

- **Panel → Planes → Promoción en la instalación:** casilla *Activar promoción*, descuento en %, fecha final opcional y
  texto corto. En la página, el plan muestra la instalación con el precio normal tachado y el nuevo (100 % = GRATIS).
  Al pasar la fecha se apaga sola. La mensualidad no cambia.
- **Pago anual:** selector *Mensual | Anual* arriba de los planes. Anual = 12 meses con el descuento de Ajustes
  (10 % al empezar), con el precio sin descuento tachado, lo que equivale al mes y cuánto ahorra.
- **Panel → Ajustes:** *Descuento por pago anual (%)*. 0 = no se muestra el selector.
- **Ficha del cliente:** *Forma de pago: Mensual / Anual*. Anual: la cuota sugerida es la del año, el pago adelanta
  12 meses y el mensaje de cobro pide el monto anual. Conserva el descuento mientras siga anual.
  El descuento es solo sobre el plan: el dominio propio se cobra completo (12 × la mensualidad del dominio).
- **Contratar:** elige mensual o anual, y el total muestra la promoción de la instalación. Todo va en el WhatsApp.
- **Dominio:** la página aclara que todos los planes incluyen la dirección `tunegocioenlineahn.com/tu-tienda` y que el
  dominio propio .com es opcional (+ L 135/mes).
- Archivos nuevos: `supabase/actualizacion-3.3.sql` (también al final de `vitrina.sql`), `lib/promos.ts`,
  `components/panel/PeriodoPlanes.tsx`. Cambian: `app/page.tsx`, `components/panel/SolicitarPlan.tsx`,
  `app/admin/planes/page.tsx`, `app/admin/ajustes/page.tsx`, `app/admin/acciones.ts`, `app/admin/clientes/[id]/page.tsx`,
  `app/admin/clientes/nuevo/page.tsx`, `components/panel/FormularioCliente.tsx`, `components/panel/ListaClientes.tsx`,
  `components/panel/SeccionTienda.tsx`, `lib/negocio.ts`, `lib/panel/filas.ts`, `lib/panel/datos.ts`,
  `lib/panel/types.ts`, `lib/panel/demo.ts`, `package.json`.

## Novedades de la 3.2: comisionistas con carnet, precio de la App propia y paneles más rápidos

**Antes, ejecuta en Supabase > SQL Editor el archivo `supabase/actualizacion-3.2.sql`** (proyecto tu-negocio-en-linea).
Se puede ejecutar más de una vez. Después sube el código (GitHub → Vercel). Si subes el código antes del SQL, el sitio
sigue funcionando: solo la sección Comisionistas te pide ejecutar el SQL.

- **Panel → Comisionistas:** agregar, editar, dar de baja o eliminar comisionistas con foto, nombre, identidad, dirección,
  celular, zona y notas. El código se pone solo (V01, V02…).
- **Carnet con QR:** botón *Imprimir carnet* (tamaño tarjeta, 85.6 × 54 mm, frente y reverso). Imprime con escala 100 %.
- **Verificación:** el QR abre `/verificar/…` y dice *Comisionista autorizado*, *NO autorizado* (dado de baja) o *Carnet no
  válido*. Solo muestra foto, nombre, código y zona; nunca identidad, dirección ni celular. Se lee al momento.
- **Carnet perdido:** *Crear QR nuevo* en la ficha: el carnet anterior deja de ser válido.
- **Página principal:** la tarjeta de instalación dice que la App Android propia cuesta aparte (pago único), y un aviso
  dice que con cualquier plan la tienda aparece en la tienda oficial, pronto en Google Play y después en App Store.
- **Ajustes:** nuevo precio *App Android propia* (L 3,000 al empezar). Sale en la página y en el total de *Contratar*.
- **Más rápido:** la sesión y el permiso de administrador se revisan al mismo tiempo (antes uno tras otro), una sola vez por
  página, y el middleware usa `getClaims`. La ficha del cliente y el panel de productos de cada tienda piden sus datos en
  paralelo.
- Nuevo paquete: `qrcode` (por eso cambia `package.json`).
- Archivos nuevos: `supabase/actualizacion-3.2.sql` (también al final de `vitrina.sql`), `app/admin/acciones-comisionistas.ts`,
  `app/admin/comisionistas/**`, `app/verificar/[token]/page.tsx`, `components/panel/Carnet.tsx`,
  `components/panel/FormularioComisionista.tsx`, `components/panel/BotonImprimir.tsx`, `lib/panel/comisionistas.ts`, `lib/qr.ts`.
  Cambian: `app/page.tsx`, `components/panel/SolicitarPlan.tsx`, `app/admin/ajustes/page.tsx`, `app/admin/acciones.ts`,
  `app/admin/layout.tsx`, `components/panel/MenuAdmin.tsx`, `app/admin/clientes/[id]/page.tsx`, `app/[tienda]/admin/page.tsx`,
  `lib/supabase/server.ts`, `middleware.ts`, `lib/panel/datos.ts`, `lib/panel/types.ts`, `lib/panel/demo.ts`, `lib/slug.ts`,
  `next.config.mjs`, `package.json`.

## Novedades de la 3.1: "Ver tiendas" en el sitio oficial

**Antes, ejecuta en Supabase > SQL Editor el archivo `supabase/actualizacion-3.1.sql`** (necesita el de la 3.0).
Se puede ejecutar más de una vez. Después sube el código (GitHub → Vercel).

- **Página nueva `/tiendas`** (www.tunegocioenlineahn.com/tiendas), con el mismo estilo de la App para todos:
  buscador, departamento y municipio, categorías (los tipos de negocio con cuántas tiendas hay) y cada tienda
  en su tarjetita con sus colores, logo, tipo, municipio y cuántos productos tiene.
- **Salen todas las tiendas activas** que tienes creadas, tengan los productos que tengan. Se leen de 1000 en
  1000, así no se corta la lista. Las **suspendidas no salen**: desaparecen en máximo 5 minutos, o al momento
  si guardas cualquier cambio en el panel.
- **Se filtra al momento:** mientras escribes, las tiendas se filtran por nombre, tipo o municipio, y un
  instante después salen los productos con esa palabra (los más baratos primero, máximo 60). Al elegir
  departamento, municipio o categoría la lista cambia sola, sin botón ni recargar la página.
- **Al tocar una tienda** se abre la tienda tal como está hoy (por ejemplo `/inversiones-avelar`), con una
  franja arriba: **"Regresar a la lista de tiendas"**. No sale en el dominio propio de una tienda ni en su panel.
- **"Ver tiendas"** en el menú del sitio oficial, como botón en el celular y en la portada. En `/tiendas` hay
  **"Regresar al sitio oficial"** arriba y abajo.
- **Encender o apagar:** Panel → **Ajustes** → sección *Ver tiendas* → casilla *Mostrar “Ver tiendas” en el sitio
  oficial* → Guardar. Apagado, desaparecen el botón, la página `/tiendas` y la franja dentro de las tiendas.
- **Privacidad:** la lista muestra solo nombre, logo, colores, tipo, municipio y cantidad de productos. El
  WhatsApp sigue saliendo solo dentro de cada tienda. Nunca salen planes, pagos, dueños ni delivery.
- `/tiendas` está en el sitemap para Google (si está encendido). Las búsquedas y filtros no se guardan en Google.
- "tiendas" queda reservada: ninguna tienda nueva puede usar esa dirección.
- Archivos: nuevos `supabase/actualizacion-3.1.sql` (también al final de `vitrina.sql`), `app/tiendas/page.tsx`,
  `app/api/tiendas/route.ts`, `components/directorio/ListaTiendas.tsx`, `components/tienda/BarraLista.tsx`,
  `lib/directorio.ts`, `lib/directorioComun.ts`; cambian `app/page.tsx`, `app/[tienda]/layout.tsx`,
  `app/admin/ajustes/page.tsx`, `app/admin/acciones.ts`, `app/sitemap.ts`, `lib/panel/datos.ts`,
  `lib/panel/types.ts`, `lib/panel/demo.ts`, `middleware.ts`, `lib/slug.ts`.

## Novedades de la 3.0: base de datos lista para la App para todos

**Antes, ejecuta en Supabase > SQL Editor del proyecto tu-negocio-en-linea (no en "ferreteria") el archivo
`supabase/actualizacion-3.0.sql`.** Se puede ejecutar más de una vez sin dañar nada. El código del sitio no
cambia: solo sube el archivo SQL. El sitio, las Apps de tiendas y la App del delivery siguen igual.

- **Fecha del último cambio** (`actualizado_en`) en tiendas, categorías, productos, delivery, anuncios y
  publicidad. Se pone sola cada vez que algo cambia, desde tu panel o desde el panel de cada tienda. Los
  contadores (veces que eligen a un delivery, vistas y clics de la publicidad) no la mueven.
- **Registro de lo borrado** (tabla `app_borrados`): cada producto, categoría, tienda, delivery, anuncio o
  publicidad que se borra queda anotado 90 días, para que la App lo quite del celular. Nadie lo puede leer
  directo; solo sale por la función de la App.
- **Si una tienda suspendida vuelve a activarse**, sus productos y categorías cuentan como cambiados y la App
  los vuelve a bajar.
- **`app_datos(desde)`**: en una sola llamada entrega tipos de negocio, departamentos, municipios, tiendas
  activas, categorías, delivery visibles, anuncios vigentes, publicidad vigente y lo borrado. Sin `desde`
  entrega todo; con la hora de la última vez, solo lo que cambió. Siempre manda la lista completa de tiendas
  activas y delivery visibles, así la App quita los suspendidos.
- **`app_productos(desde, despues_de, limite)`**: los productos de las tiendas activas en páginas de hasta
  5,000, para que la descarga no se corte aunque haya decenas de miles de productos.
- De los delivery entrega lo mismo que ya ve la App de tiendas: nunca la identidad, el enlace personal,
  los pagos ni las notas.
- Archivos: nuevo `supabase/actualizacion-3.0.sql`; `supabase/vitrina.sql` lo trae al final para proyectos nuevos.

## Novedades de la 2.9: botón "Contratar" en cada plan

No necesita SQL. Solo sube los archivos. Las Apps Android no cambian.

- Cada plan de la página principal tiene un botón verde **Contratar**. Abre una ventana donde el interesado escribe
  su nombre, celular, nombre y tipo de negocio y dirección; elige el plan (ya viene marcado el que tocó), si quiere
  la **App Android con su marca y logo**, si quiere **dominio propio** y cómo prefiere pagar
  (transferencia, depósito o efectivo). Abajo ve el total: instalación y mensualidad.
- Al tocar **Solicitar por WhatsApp** se abre tu WhatsApp con todo escrito, y la solicitud también queda guardada en
  **Admin › Solicitudes** por si la persona no llega a enviar el mensaje.
- Tu número de cuenta no aparece en la página: le mandas los datos para pagar por WhatsApp.
- Archivo nuevo: `components/panel/SolicitarPlan.tsx`. Cambia: `app/page.tsx`.

## Novedades de la 2.8: cierre de sesión por inactividad

No necesita SQL. Solo sube los archivos. Las Apps Android no cambian: siguen abiertas hasta que el usuario toque "Cerrar sesión".

- **Panel de la plataforma** (`/admin`) y **panel de cada tienda** (`/tienda/admin` y la página para editar un producto):
  si pasan **30 minutos** sin clics, teclas, scroll ni toques, sale el aviso **"Tiempo de espera agotado"** con una
  cuenta regresiva de **3 minutos** y dos botones: **Continuar sesión** y **Cerrar sesión**.
- Si no toca nada, la sesión se cierra sola al llegar a 0:00 y vuelve a la página principal (o a la tienda).
- Con el aviso abierto solo cuentan sus botones: un clic fuera no lo quita.
- Varias pestañas abiertas cuentan como una sola: lo que haga en una mantiene viva la sesión en todas, y al
  cerrar en una se cierran todas. Si la computadora se suspende más de 33 minutos, al volver la sesión se cierra.
- Para cambiar los tiempos: `MINUTOS_SIN_USO` y `MINUTOS_AVISO` en `components/CierreInactividad.tsx`.
- La tienda pública (lo que ven los compradores) no cambia: no tiene sesión.

## Novedades de la 2.7: tallas o medidas según el tipo de negocio

**Antes de subir esta versión, ejecuta en Supabase > SQL Editor del proyecto tu-negocio-en-linea (no en "ferreteria")
`supabase/actualizacion-2.7.sql`.** Se puede ejecutar más de una vez.

- Cada **tipo de negocio** tiene su palabra y sus grupos (Admin › Tipos de negocio):
  - Ferretería: **medida**, con Pulgadas, Milímetros, Cable (calibre), Pintura y Largo.
  - Ropa y calzado: **talla**, con los grupos de siempre.
  - Farmacia, perfumería, abarrotería y agroveterinaria: **presentación** (mg, ml, lb…).
  - Repuestos: **medida** (llantas, aceite). Celulares, librería y mueblería: **opción** (color, capacidad, tamaño).
  - Los demás (Panadería, Otro…): **opción**, sin grupos: el dueño las escribe.
- El panel del dueño dice "Tiene medidas" (o la palabra de su tipo) y muestra solo sus grupos. Debajo salen las
  medidas que ese dueño ya escribió en otros productos, para marcarlas de un toque.
- La tienda, el carrito y los mensajes de WhatsApp (a la tienda y al delivery) usan la misma palabra:
  "Elegir medida", "(medida 3/4")".
- Las tallas o medidas que ya tienen los productos no cambian. Cada una puede tener hasta 20 letras.
- La App de la tienda 4.5 también usa la palabra. Las Apps anteriores siguen funcionando y dicen "talla".

## Novedades de la 2.6.1: Privacidad y Términos

No necesita SQL. Solo sube los archivos.

- Páginas nuevas **/privacidad** (Política de privacidad) y **/terminos** (Términos y condiciones). Toman tu nombre,
  dirección, WhatsApp y correo de Admin › Ajustes.
- Enlaces a las dos al pie de la página principal, una nota "Al enviar aceptas nuestra Política de privacidad" bajo el
  formulario de demostración y un enlace "Privacidad" al pie de cada tienda.
- Las dos entran al sitemap. Las direcciones "privacidad" y "terminos" quedan reservadas (ninguna tienda puede usarlas).
- Para cambiar un texto: `app/privacidad/page.tsx` y `app/terminos/page.tsx`. La fecha está en `components/Legal.tsx`.

## Novedades de la 2.6: App del delivery

**Antes de subir el sitio**, ejecuta `supabase/actualizacion-2.6.sql` en el SQL Editor del proyecto
**tu-negocio-en-linea** (no en "ferreteria"), después de la 2.5. Se puede ejecutar más de una vez.

- **App del delivery** (carpeta `app-mototaxista`): una sola App para todos. Entra pegando su enlace
  personal (el de `/mototaxi/...`). Ve su estado, se pone **Disponible** u **Ocupado** (vuelve solo a
  Disponible a las 2 horas) y escribe al administrador por WhatsApp. "Nuevo enlace" la cierra.
- **Tiendas (web y App 4.4)**: los ocupados salen en gris con la marca "Ocupado" y no se pueden elegir.
  **Los suspendidos ya no salen.** La lista se actualiza cada minuto.
- **Admin › Delivery**: marca "Ocupado hasta las …" en cada delivery que lo esté.

## Novedades de la 2.5: mototaxis y publicidad

**Antes de subir el sitio**, ejecuta `supabase/actualizacion-2.5.sql` en el SQL Editor del proyecto
**tu-negocio-en-linea** (no en "ferreteria"). Se puede ejecutar más de una vez sin dañar nada.
Si subes el sitio sin el SQL, sigue funcionando pero sin las partes nuevas.

- **Municipios**: vienen los 18 departamentos y Langue (Valle). Agregas más desde Admin › Delivery ›
  Municipios o al editar un cliente ("+ Nuevo municipio"); no deja repetir nombres.
- **Clientes**: "Dirección de la tienda" y municipio. **Asigna el municipio a cada cliente que ya tienes**,
  si no, su tienda no muestra delivery.
- **Delivery** (Admin › Delivery): código automático MT-001, fotos de la persona y de la moto,
  permiso para publicar sus datos, municipios extra, cuota especial, pagos con recibo en PDF (MT001-0001),
  aviso de cobro por WhatsApp y un enlace personal donde ve su estado (`/mototaxi/...`, no sale en Google).
  Si no paga, deja de salir en las tiendas (2.6). La identidad nunca sale de la base de datos.
- **Tienda**: el carrito tiene "Enviar con delivery". El cliente elige un delivery de su municipio, se
  descarga una imagen con el pedido y se abre WhatsApp del delivery. Viene encendido en todas las tiendas.
  **Solo el administrador** lo apaga o enciende, en la ficha del cliente ("Servicio de delivery en su tienda").
  El dueño solo ve si está activado (2.5.1).
- **Publicidad** (Admin › Publicidad): anuncios pagados de otras tiendas u otros negocios. Salen solo en
  tiendas con un plan que tenga marcado "Muestra publicidad de otras tiendas" (Básico y Pro), nunca en la
  tienda que se anuncia ni en tiendas del mismo tipo de negocio. Se puede limitar a un municipio y a fechas.
  Cuenta vistas y clics. Los anuncios propios (sorteos y premios) siguen igual en todos los planes.
- **Ajustes**: mensualidad del delivery (L 50) y precio de carga extra de productos (L 150 por cada 50).
- **Página principal**: Instalación incluye "Te cargamos tus primeros 100 productos sin costo"; los planes
  sin publicidad lo dicen.

## Novedades de la 2.4.2: SEO (Google)

No cambia la base de datos ni la App.

- `robots.txt` y `sitemap.xml` se generan solos (`app/robots.ts` y `app/sitemap.ts`). El sitemap trae la página
  principal, cada tienda activa y todos sus productos, y se actualiza solo. **Borra `public/robots.txt` y
  `public/sitemap.xml` si los tienes**: chocan con los automáticos.
- Cada página tiene su dirección oficial (canónica) con www, título y descripción para Google y vista previa
  al compartir en WhatsApp y Facebook. Las páginas de producto llevan nombre, precio y foto.
- Los paneles y las páginas para entrar llevan "noindex": Google las saca de los resultados.
- En Vercel, `URL_SITIO` debe ser `https://www.tunegocioenlineahn.com` (con www).

## Novedades de la 2.4.1

**Antes de subir esta versión, ejecuta en Supabase > SQL Editor del proyecto tu-negocio-en-linea `supabase/actualizacion-2.4.1.sql`.**

- Cada banner puede tener, además, una imagen para celular de 1200 × 600 píxeles (2:1), con letras más grandes.
  En pantallas de menos de 640 píxeles de ancho (celular en vertical) se ve esa; en computadora, tablet o
  celular acostado se ve la de 1600 × 400. Es opcional: si no la subes, en el celular se ve la de computadora.
- El navegador descarga solo la imagen que va a mostrar.
- La App no cambia.

## Novedades de la 2.4

**Antes de subir esta versión, ejecuta en Supabase > SQL Editor del proyecto tu-negocio-en-linea `supabase/actualizacion-2.4.sql`.**

- Cada tienda puede tener hasta 3 banners. Con más de uno, pasan solos cada 4 segundos como carrusel,
  con puntitos para cambiar y deslizando con el dedo en el celular. Al pasar el puntero, el banner se
  agranda un poco y el carrusel se detiene.
- Los banners son más bajos (proporción 4:1, medida recomendada 1600 × 400 píxeles) y tienen el mismo ancho
  que las tarjetas de productos. Siempre se ven completos.
- En Apariencia se puede elegir el color de fondo del título y el texto de la portada, igual que el color
  principal y el de la barra. El color del texto se pone solo (oscuro o blanco) para que se lea bien.
- La App no cambia: sigue mostrando el primer banner.

## Novedades de la 2.3.1

El banner de la tienda se ve siempre completo, en su proporción (1600 × 600), en celular, computadora y con
cualquier zoom del navegador; ya no se corta arriba ni abajo. El título y el texto de la portada van en una
franja debajo del banner, para no tapar lo que trae la imagen. No cambia la base de datos ni la App: solo
sube `app/[tienda]/page.tsx` y `components/tienda/admin/FormularioApariencia.tsx` (y `package.json`).

## Novedades de la 2.3

**Antes de subir esta versión, ejecuta en Supabase > SQL Editor `supabase/actualizacion-2.3.sql`.**
Se puede ejecutar más de una vez. Para instalar desde cero basta con `vitrina.sql`, que ya lo incluye.
La App Android no cambia.

Recibos en PDF (panel de administración):
- Cada cliente tiene su serie de 4 letras, sacada de la primera letra de cada palabra del negocio
  (Ferretería El Sol → FESO), y su propia numeración: FESO-0001, FESO-0002… Si dos clientes dan las mismas
  letras, la del segundo termina en número (FES2). La serie no cambia aunque se cambie el nombre, y un número
  usado no se repite aunque se borre el pago. Los pagos que ya existían se numeran por fecha.
- Botones **Enviar recibo** y **PDF** en cada pago (ficha del cliente y pestaña Pagos). En el celular se
  comparte directo a WhatsApp; en la computadora se descarga y se abre el chat del cliente para arrastrarlo.
- El recibo lleva tus datos, los del cliente, concepto, plan, forma de pago, nota, total, el monto en letras
  y "Servicio pagado hasta". El plan y la fecha se guardan al registrar el pago, así el recibo no cambia después.

Anuncios (pestaña **Anuncios**):
- Sorteos, regalías y promociones con hasta 4 imágenes o un video por enlace, texto y botón
  **Quiero participar** (abre tu WhatsApp con el nombre del anuncio y de la tienda, o el enlace que pongas).
- Salen en un carrusel debajo de la portada de las tiendas (todas o las que elijas) y, si se marca, en tu
  página principal. Tienen botón **Compartir**, fechas de inicio y fin, y se pueden pausar.
- Medida recomendada de las imágenes: 1600 × 900 px (16:9). Se ajustan a cualquier pantalla y siempre se
  guardan en WebP (máximo 1600 px). No salen en la App.

## Novedades de la 2.2.1

Arreglo pequeño que salió en la prueba de carga: al abrir una tienda, el pie de página aparecía arriba y
saltaba hacia abajo cuando llegaba la lista de productos. Ahora la lista reserva su espacio desde el inicio
(`app/[tienda]/page.tsx`). No cambia la base de datos: solo sube los archivos.

## Novedades de la 2.2

**Antes de subir esta versión, ejecuta en Supabase > SQL Editor `supabase/actualizacion-2.2.sql`**
(y `optimizacion-2.1.sql` si todavía no lo hiciste). Agrega las columnas de precio y tallas; se puede
ejecutar más de una vez. Para instalar desde cero basta con `vitrina.sql`, que ya lo incluye.

Precio y tallas (panel del dueño y tienda):
- Casilla **Mostrar precio** al agregar o editar un producto. Si no se marca, la tienda no muestra precio.
- Casilla **Tiene tallas**: salen las tallas comunes (Ropa, Calzado, Pantalón, Niños, Bebé) para marcar y un
  campo para escribir las que falten ("46, Única…"). Hasta 40 tallas por producto.
- En la tienda, el precio y las tallas salen en la tarjeta. Con tallas, el botón dice **Elegir talla** y el
  cliente toca la suya; en la página del producto la talla es obligatoria. Cada talla va en su propia línea
  del carrito, y el mensaje de WhatsApp lleva talla, precio y total.
- La App 4.2 muestra lo mismo (ver su LEEME).

Movimiento:
- Página principal: el teléfono de la portada pasa solo por las pantallas de la tienda y muestra el aviso
  "¡Nuevo pedido!"; las secciones aparecen al bajar; las tarjetas de planes se levantan y el plan del medio
  sale como **Recomendado** (con tres planes o más).
- Tiendas: botón flotante de WhatsApp con pulso; tarjetas que aparecen al bajar, se levantan y hacen zoom;
  la foto vuela al carrito; etiqueta **Nuevo** en lo subido en los últimos 7 días (`DIAS_NUEVO`,
  `app/[tienda]/page.tsx`).
- Si el visitante activó "menos animaciones" en su teléfono o computadora, todo se ve quieto.

## Actualizar de la 2.0 a la 2.1 (optimización)

1. En Supabase > SQL Editor pega todo `supabase/optimizacion-2.1.sql` y pulsa **Run**. Se puede correr más de una vez.
2. Sube estos archivos a GitHub como siempre; Vercel publica solo.

El orden importa: primero el SQL (la tienda nueva usa la búsqueda y el conteo de categorías de la base).
