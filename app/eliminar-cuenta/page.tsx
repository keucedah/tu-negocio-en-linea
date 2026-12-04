import type { Metadata } from "next";
import Link from "next/link";
import Legal, { Contacto } from "@/components/Legal";
import CorreoCopiable from "@/components/CorreoCopiable";
import { obtenerAjustes } from "@/lib/panel/datos";

export const revalidate = 3600;

/** Nombre de la App en Google Play. */
const NOMBRE_APP = "Negocios HN";
const CORREO = "contacto@tunegocioenlineahn.com";

export const metadata: Metadata = {
  title: "Eliminar tu cuenta",
  description: `Cómo eliminar tu cuenta de la App ${NOMBRE_APP} y de Tu Negocio en Línea HN, qué datos se borran y cuáles se conservan.`,
  alternates: { canonical: "/eliminar-cuenta" },
};

export default async function EliminarCuenta() {
  const ajustes = await obtenerAjustes();
  const n = ajustes.nombre_negocio;
  const correo = ajustes.correo || CORREO;
  return (
    <Legal ajustes={ajustes} titulo="Eliminar tu cuenta">
      <p>
        Esta página explica cómo eliminar tu cuenta de la App <b>{NOMBRE_APP}</b> (Google Play) y de <b>{n}</b>, la plataforma de tiendas en
        línea de la que forma parte la App. Es la misma cuenta en la App y en el sitio web.
      </p>

      <h2>1. Desde la App (lo más rápido)</h2>
      <ol>
        <li>Abre la App {NOMBRE_APP} e inicia sesión.</li>
        <li>Toca el ícono de tu cuenta (arriba a la derecha) para abrir el <b>menú de usuario</b>.</li>
        <li>Entra a <b>Configuración</b>.</li>
        <li>Toca <b>Eliminar cuenta</b> y confirma dos veces.</li>
      </ol>
      <p>La cuenta se borra en ese momento. Si tienes un plan pagado que se renueva solo, la App te pedirá cancelar primero la renovación en “Mi plan”.</p>

      <h2>2. Sin la App</h2>
      <p>
        Escríbenos al correo <CorreoCopiable correo={correo} className="underline" /> <b>desde el correo con el que te registraste</b>, con el asunto
        “Eliminar mi cuenta”. Si tienes tienda, indica su nombre o su dirección web. Para proteger tu cuenta podemos pedirte que confirmes que eres tú.
        La eliminamos en un plazo máximo de 15 días y te avisamos cuando esté hecho.
      </p>
      <p>También puedes pedirlo por los otros medios de contacto:</p>
      <Contacto ajustes={ajustes} />

      <h2>3. Qué datos se borran</h2>
      <ul>
        <li><b>Tu cuenta:</b> correo y contraseña. Ya no podrás iniciar sesión.</li>
        <li><b>Tu perfil:</b> nombre y celular.</li>
        <li><b>Tus datos de entrega:</b> dirección, departamento, municipio y aldea o colonia.</li>
        <li>
          <b>Tu tienda, si tienes una:</b> datos del negocio, logo, portada, banners, categorías, productos, fotos, precios y anuncios. La tienda deja
          de verse en internet.
        </li>
      </ul>
      <p>Tu carrito se guarda solo en tu teléfono; se borra al desinstalar la App. Los pedidos que enviaste por WhatsApp nunca pasan por nosotros: quedan solo en tu WhatsApp y en el de la tienda.</p>

      <h2>4. Qué datos se conservan y por cuánto tiempo</h2>
      <ul>
        <li>
          <b>Pagos y recibos de planes</b> (si alguna vez pagaste un plan): el registro del pago, el nombre del negocio y los datos de contacto que
          aparecen en el recibo se conservan, marcados como cuenta cancelada, <b>hasta 5 años</b> por obligaciones legales y fiscales de Honduras.
          Después se borran.
        </li>
        <li>
          <b>Copias de seguridad:</b> la base de datos guarda copias automáticas por seguridad. Tus datos desaparecen de ellas en un máximo de{" "}
          <b>30 días</b>.
        </li>
        <li>
          <b>Datos que no te identifican:</b> contadores anónimos (por ejemplo, cuántas veces se vio un anuncio) y los nombres de aldeas o colonias de la
          lista de lugares, que no llevan tu nombre ni tus datos.
        </li>
      </ul>

      <h2>5. Borrar algunos datos sin eliminar la cuenta</h2>
      <p>
        En la App puedes cambiar o vaciar tus datos de entrega y quitar el logo de tu tienda desde Configuración. Para borrar otros datos sin cerrar tu
        cuenta, escríbenos al mismo correo. Más detalles en la <Link href="/privacidad">política de privacidad</Link>.
      </p>
    </Legal>
  );
}
