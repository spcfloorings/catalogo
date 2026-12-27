/*
 * i18n.js — Selector de idioma ES / EN del sitio (sin librerías).
 * - Guarda el idioma activo en localStorage (clave lm_idioma_v1).
 * - Traduce textos con data-i18n, atributos con data-i18n-<attr> y
 *   el título de la página con data-titulo-i18n en <body>.
 * - Emite "idioma:cambio" en document para que los módulos dinámicos
 *   vuelvan a pintar sus textos. Por defecto: español.
 * - Los textos de producto (catalogo_nombre / catalogo_descripcion) no
 *   se traducen: vienen tal cual de la base de datos.
 */
(() => {
  "use strict";

  const CLAVE = "lm_idioma_v1";
  const IDIOMAS = ["es", "en"];

  const TEXTOS = {
    es: {
      /* Marca y cabecera */
      "marca.nombre": "Lista de material",
      "marca.inicioAria": "Lista de material, inicio",
      "marca.irCatalogoAria": "Lista de material, ir al catálogo",
      "marca.subCatalogo": "Pisos LVP y complementos",
      "marca.subDetalle": "Catálogo",
      "marca.subCarrito": "Carrito",
      "idioma.etiqueta": "Idioma",
      "idioma.grupoAria": "Idioma del sitio",
      "idioma.aEs": "Ver el sitio en español",
      "idioma.aEn": "Ver el sitio en inglés",
      "cabecera.verCarritoVacio": "Ver carrito, vacío",
      "cabecera.verCarritoUno": "Ver carrito, 1 artículo",
      "cabecera.verCarritoVarios": "Ver carrito, {n} artículos",
      "cabecera.abrirMenu": "Abrir menú",
      "cabecera.volver": "Volver",
      "cabecera.volverAria": "Volver al catálogo",

      /* Menú lateral */
      "menu.titulo": "Menú",
      "menu.cerrar": "Cerrar menú",
      "menu.navAria": "Navegación principal",
      "menu.catalogo": "Catálogo",
      "menu.carrito": "Carrito",
      "menu.contacto": "Contacto",
      "menu.llamar": "Llamar",
      "menu.sms": "Enviar texto",
      "menu.email": "Enviar email",
      "menu.contactoVacio": "Los datos de contacto aún no están configurados.",

      /* Preguntas frecuentes (FAQ) */
      "faq.boton": "Preguntas frecuentes",
      "faq.botonCorto": "FAQ",
      "faq.abrirAria": "Abrir preguntas frecuentes",
      "faq.titulo": "Preguntas frecuentes",
      "faq.subtitulo": "Respuestas sobre pedidos, pagos, pisos, molduras y medidas.",
      "faq.cerrar": "Cerrar preguntas frecuentes",
      "faq.buscarLabel": "Buscar en preguntas frecuentes",
      "faq.buscarPlaceholder": "Buscar pregunta o respuesta…",
      "faq.categoriasAria": "Categorías de preguntas frecuentes",
      "faq.todas": "Todas",
      "faq.cargando": "Cargando preguntas frecuentes…",
      "faq.error":
        "No se pudieron cargar las preguntas frecuentes. Revisa tu conexión e inténtalo de nuevo.",
      "faq.reintentar": "Reintentar",
      "faq.vacio": "Aún no hay preguntas frecuentes disponibles.",
      "faq.sinResultados": "No se encontraron preguntas.",
      "faq.cat.pedidos": "Pedidos y envíos",
      "faq.cat.pisos": "Pisos y materiales",
      "faq.cat.molduras": "Molduras y medidas",
      "faq.cat.calculos": "Cálculos e instalación",
      "faq.cat.pagos": "Pagos y ubicación",
      "faq.cat.empresa": "Empresa y contacto",
      "faq.cat.colores": "Combinación de colores",
      "faq.cat.otros": "Otros servicios",

      /* Títulos y metadatos */
      "titulo.catalogo": "Lista de material",
      "titulo.detalle": "Lista de material — {nombre}",
      "titulo.detalleSinId": "Lista de material — Material no encontrado",
      "titulo.detalleError": "Lista de material — Error de carga",
      "titulo.carrito": "Carrito — Lista de material",
      "meta.catalogo":
        "Catálogo de pisos LVP y materiales relacionados: zócalos, transiciones, pegamentos y niveladores.",
      "meta.detalle":
        "Detalle de un material del catálogo: nombre, ID, precio por unidad, descripción, galería de imágenes y video.",
      "meta.carrito":
        "Carrito de materiales: revisa cantidades y envía tu pedido por mensaje de texto, WhatsApp o descargando la Cotización rápida en PDF.",

      /* Catálogo */
      "catalogo.herramientasAria": "Buscar materiales",
      "catalogo.buscarLabel": "Buscar materiales",
      "catalogo.buscarPlaceholder": "Buscar…",
      "catalogo.buscarBoton": "Buscar",
      "catalogo.gridAria": "Materiales del catálogo",
      "catalogo.contador": "{visibles} de {total} materiales",
      "catalogo.vacio":
        "No se encontraron materiales. Prueba con otro ID, nombre, categoría, descripción, unidad o precio.",
      "catalogo.cargando": "Cargando catálogo…",
      "catalogo.error":
        "No se pudo cargar el catálogo. Revisa tu conexión y recarga la página.",
      "catalogo.reintentar": "Reintentar",
      "catalogo.catalogoVacio": "El catálogo aún no tiene materiales disponibles.",
      "catalogo.noGuardado": "No se pudo guardar",
      "catalogo.sinImagen": "Sin imagen",
      "catalogo.sinId": "Sin ID",
      "catalogo.sinNombre": "Material sin nombre",
      "catalogo.idTexto": "ID: {id}",
      "catalogo.verDetalleAria": "ID {id}, {nombre}{categoria}. Ver detalle.",
      "catalogo.imgAlt": "ID {id} — {nombre}",
      "catalogo.agregarAria": "Agregar {id} al carrito",
      "catalogo.agregar": "Agregar al carrito",
      "catalogo.agregado": "Agregado",
      "catalogo.agregadoAviso": "{id} se agregó al carrito.",

      /* Pie y noscript */
      "pie.catalogo":
        "Lista de material · Catálogo de pisos LVP, zócalos, transiciones y accesorios.",
      "pie.precios": "Precios sujetos a cambio sin previo aviso.",
      "pie.carrito":
        "Precios sujetos a cambio sin previo aviso. El carrito se guarda solo en este navegador.",
      "noscript.catalogo":
        "Este catálogo necesita JavaScript activado para mostrar el detalle del material.",
      "noscript.carrito":
        "El carrito necesita JavaScript activado para funcionar.",

      /* Detalle */
      "detalle.cargando": "Cargando material…",
      "detalle.reintentar": "Reintentar",
      "detalle.precioNoDisponible": "Precio no disponible",
      "detalle.precioEtiqueta": "Precio por unidad",
      "detalle.volverCatalogo": "Volver al catálogo",
      "detalle.noEncontradoTitulo": "Material no encontrado",
      "detalle.sinIdMensaje":
        "La dirección no incluye un ID. Elige un material desde el catálogo.",
      "detalle.noExisteMensaje":
        "No existe un material con el ID «{id}». Revisa el enlace o vuelve al catálogo.",
      "detalle.errorTitulo": "No se pudo cargar el material",
      "detalle.errorMensaje":
        "Revisa tu conexión y recarga la página para intentarlo de nuevo.",
      "detalle.sinImagenDisponible": "Sin imagen disponible",
      "detalle.imagenNoDisponible": "Imagen no disponible",
      "detalle.imgAlt": "{etiqueta} — imagen {n} de {total}",
      "detalle.miniaturasAria": "Miniaturas de {etiqueta}",
      "detalle.verImagenAria": "Ver imagen {n} de {total}",
      "detalle.imagenTitulo": "Imagen {n}",
      "detalle.sinImagenMini": "Sin imagen",
      "detalle.imagenNoDisponibleAria": "Imagen {n} no disponible",
      "detalle.videoAria": "Video de {etiqueta}",
      "detalle.videoTitulo": "Video",
      "detalle.infoAria": "Información de {etiqueta}",
      "detalle.consultarWhatsapp": "Consultar por WhatsApp",
      "detalle.consultarCorreo": "Consultar por correo",
      "detalle.consultaMensaje":
        "Hola, quiero información sobre el material con ID {id}.",
      "detalle.consultaAsunto": "Consulta sobre el material con ID {id}",
      "detalle.etiquetaMaterial": "Material",
      "detalle.etiquetaId": "ID {id}",

      /* Carrito */
      "carrito.titulo": "Tu carrito",
      "carrito.resumenUno": "{n} artículo en el carrito",
      "carrito.resumenVarios": "{n} artículos en el carrito",
      "carrito.cargandoCatalogo": "Cargando catálogo…",
      "carrito.errorCatalogo":
        "No se pudo cargar el catálogo para verificar precios y disponibilidad. Revisa tu conexión e inténtalo de nuevo.",
      "carrito.reintentar": "Reintentar",
      "carrito.errorGuardar":
        "No se pudo guardar el carrito en este navegador (almacenamiento lleno o bloqueado). El cambio solo dura esta sesión.",
      "carrito.vacioAria": "Carrito vacío",
      "carrito.vacioTitulo": "Tu carrito está vacío",
      "carrito.vacioTexto":
        "Agrega materiales desde el catálogo para armar tu pedido.",
      "carrito.explorar": "Explorar el catálogo",
      "carrito.listaAria": "Artículos del carrito",
      "carrito.totalEtiqueta": "Valor estimado no exacto",
      "carrito.nota":
        "Todo está sujeto a existencias disponibles, precios actualizados y fechas de entrega confirmadas. Este pedido está sujeto a aprobación de proveedores disponibles; no se garantiza su disponibilidad a menos que ya haya consultado a personal autorizado de inventario. Al pulsar «Enviar pedido» podrás elegir mensaje de texto, WhatsApp o descargar el PDF de la Cotización rápida.",
      "carrito.vaciar": "Vaciar carrito",
      "carrito.enviar": "Enviar pedido",
      "carrito.sinId": "Sin ID",
      "carrito.sinNombre": "Material sin nombre",
      "carrito.sinImagen": "Sin imagen",
      "carrito.noDisponible": "No disponible en el catálogo",
      "carrito.noDisponibleAviso":
        "Este artículo ya no está disponible. Elimínalo para completar el pedido.",
      "carrito.cantidadAria": "Cantidad de {id}",
      "carrito.restarAria": "Quitar una unidad de {id}",
      "carrito.sumarAria": "Agregar una unidad de {id}",
      "carrito.totalLinea": "Total",
      "carrito.eliminar": "Eliminar",
      "carrito.eliminarAria": "Eliminar {id} del carrito",
      "carrito.eliminadoAviso": "Artículo eliminado del carrito.",
      "carrito.vaciadoAviso": "Carrito vaciado.",
      "carrito.confirmarVaciar":
        "¿Vaciar el carrito? Se quitarán todos los artículos.",
      "carrito.sinDisponibles":
        "Los artículos de tu carrito ya no están disponibles en el catálogo. Elimínalos o vuelve al catálogo.",
      "carrito.descargandoPdf": "Descargando Cotización rápida en PDF.",

      /* Modal de envío */
      "modal.titulo": "¿Cómo quieres enviar tu pedido?",
      "modal.tituloDatos": "Datos para tu pedido",
      "modal.cerrarAria": "Cerrar opciones de envío",
      "modal.descripcion":
        "Elige cómo quieres compartir tu pedido. El sitio no envía nada por sí solo: se abrirá tu app de mensajes, WhatsApp o se descargará la cotización en PDF.",
      "modal.descripcionDatos":
        "Agrega tu nombre y dirección de entrega si quieres que aparezcan en el mensaje y en el PDF. Ambos son opcionales: puedes enviar sin nombre.",
      "modal.nombreEtiqueta": "Nombre",
      "modal.direccionEtiqueta": "Dirección de entrega",
      "modal.opcionalPista": "Opcional",
      "modal.nombrePlaceholder": "Tu nombre (opcional)",
      "modal.direccionPlaceholder": "Calle, número, ciudad (opcional)",
      "modal.continuar": "Continuar",
      "modal.enviarSinNombre": "Enviar sin nombre",
      "modal.cambiarDatos": "Cambiar datos",
      "modal.clienteNombre": "Nombre: {nombre}",
      "modal.clienteDireccion": "Dirección: {direccion}",
      "modal.folio": "Folio",
      "modal.fecha": "Fecha",
      "modal.totalEtiqueta": "Valor estimado no exacto",
      "modal.smsTitulo": "Mensaje de texto (SMS)",
      "modal.recomendado": "Recomendado",
      "modal.smsDesc":
        "Abre la app de mensajes de tu teléfono con el resumen del pedido listo para enviar.",
      "modal.smsNoDisponible":
        "No disponible: el teléfono para mensajes de texto aún no está configurado.",
      "modal.whatsappTitulo": "WhatsApp",
      "modal.whatsappDesc":
        "Abre WhatsApp con el resumen del pedido listo para enviar al número del negocio.",
      "modal.whatsappNoDisponible":
        "No disponible: el número de WhatsApp aún no está configurado.",
      "modal.whatsappSinVentana":
        "No se pudo abrir WhatsApp en una ventana nueva; se abre en esta pestaña.",
      "modal.pdfTitulo": "Descargar PDF (Cotización rápida)",
      "modal.pdfDesc":
        "Elige el idioma de la cotización y descárgala en tu dispositivo.",
      "modal.pdfNoDisponible":
        "No disponible: no se pudo cargar el generador del PDF.",
      "modal.idioma": "Idioma",
      "modal.idiomaEs": "Español",
      "modal.idiomaEn": "English",
      "modal.descargarPdf": "Descargar PDF",
    },

    en: {
      /* Brand and header */
      "marca.nombre": "Material List",
      "marca.inicioAria": "Material List, home",
      "marca.irCatalogoAria": "Material List, go to catalog",
      "marca.subCatalogo": "LVP flooring and complements",
      "marca.subDetalle": "Catalog",
      "marca.subCarrito": "Cart",
      "idioma.etiqueta": "Language",
      "idioma.grupoAria": "Site language",
      "idioma.aEs": "View site in Spanish",
      "idioma.aEn": "View site in English",
      "cabecera.verCarritoVacio": "View cart, empty",
      "cabecera.verCarritoUno": "View cart, 1 item",
      "cabecera.verCarritoVarios": "View cart, {n} items",
      "cabecera.abrirMenu": "Open menu",
      "cabecera.volver": "Back",
      "cabecera.volverAria": "Back to catalog",

      /* Side menu */
      "menu.titulo": "Menu",
      "menu.cerrar": "Close menu",
      "menu.navAria": "Main navigation",
      "menu.catalogo": "Catalog",
      "menu.carrito": "Cart",
      "menu.contacto": "Contact",
      "menu.llamar": "Call",
      "menu.sms": "Send text",
      "menu.email": "Send email",
      "menu.contactoVacio": "Contact details are not configured yet.",

      /* Frequently asked questions (FAQ) */
      "faq.boton": "Frequently asked questions",
      "faq.botonCorto": "FAQ",
      "faq.abrirAria": "Open frequently asked questions",
      "faq.titulo": "Frequently asked questions",
      "faq.subtitulo": "Answers about orders, payments, flooring, moldings and measurements.",
      "faq.cerrar": "Close frequently asked questions",
      "faq.buscarLabel": "Search frequently asked questions",
      "faq.buscarPlaceholder": "Search questions or answers…",
      "faq.categoriasAria": "Frequently asked questions categories",
      "faq.todas": "All",
      "faq.cargando": "Loading frequently asked questions…",
      "faq.error":
        "The frequently asked questions could not be loaded. Check your connection and try again.",
      "faq.reintentar": "Retry",
      "faq.vacio": "No frequently asked questions are available yet.",
      "faq.sinResultados": "No questions found.",
      "faq.cat.pedidos": "Orders and shipping",
      "faq.cat.pisos": "Flooring and materials",
      "faq.cat.molduras": "Moldings and measurements",
      "faq.cat.calculos": "Calculations and installation",
      "faq.cat.pagos": "Payments and location",
      "faq.cat.empresa": "Company and contact",
      "faq.cat.colores": "Color combinations",
      "faq.cat.otros": "Other services",

      /* Titles and metadata */
      "titulo.catalogo": "Material List",
      "titulo.detalle": "Material List — {nombre}",
      "titulo.detalleSinId": "Material List — Material not found",
      "titulo.detalleError": "Material List — Loading error",
      "titulo.carrito": "Cart — Material List",
      "meta.catalogo":
        "Catalog of LVP flooring and related materials: baseboards, transitions, adhesives and levelers.",
      "meta.detalle":
        "Catalog material details: name, ID, price per unit, description, image gallery and video.",
      "meta.carrito":
        "Materials cart: review quantities and send your order by text message, WhatsApp or by downloading the Quick Quote PDF.",

      /* Catalog */
      "catalogo.herramientasAria": "Search materials",
      "catalogo.buscarLabel": "Search materials",
      "catalogo.buscarPlaceholder": "Search…",
      "catalogo.buscarBoton": "Search",
      "catalogo.gridAria": "Catalog materials",
      "catalogo.contador": "{visibles} of {total} materials",
      "catalogo.vacio":
        "No materials found. Try another ID, name, category, description, unit or price.",
      "catalogo.cargando": "Loading catalog…",
      "catalogo.error":
        "The catalog could not be loaded. Check your connection and reload the page.",
      "catalogo.reintentar": "Retry",
      "catalogo.catalogoVacio": "The catalog has no materials available yet.",
      "catalogo.noGuardado": "Could not save",
      "catalogo.sinImagen": "No image",
      "catalogo.sinId": "No ID",
      "catalogo.sinNombre": "Unnamed material",
      "catalogo.idTexto": "ID: {id}",
      "catalogo.verDetalleAria": "ID {id}, {nombre}{categoria}. View details.",
      "catalogo.imgAlt": "ID {id} — {nombre}",
      "catalogo.agregarAria": "Add {id} to cart",
      "catalogo.agregar": "Add to cart",
      "catalogo.agregado": "Added",
      "catalogo.agregadoAviso": "{id} was added to the cart.",

      /* Footer and noscript */
      "pie.catalogo":
        "Material List · Catalog of LVP flooring, baseboards, transitions and accessories.",
      "pie.precios": "Prices subject to change without notice.",
      "pie.carrito":
        "Prices subject to change without notice. The cart is saved only in this browser.",
      "noscript.catalogo":
        "This catalog needs JavaScript enabled to show material details.",
      "noscript.carrito":
        "The cart needs JavaScript enabled to work.",

      /* Details */
      "detalle.cargando": "Loading material…",
      "detalle.reintentar": "Retry",
      "detalle.precioNoDisponible": "Price not available",
      "detalle.precioEtiqueta": "Price per unit",
      "detalle.volverCatalogo": "Back to catalog",
      "detalle.noEncontradoTitulo": "Material not found",
      "detalle.sinIdMensaje":
        "The address does not include an ID. Choose a material from the catalog.",
      "detalle.noExisteMensaje":
        "There is no material with ID “{id}”. Check the link or go back to the catalog.",
      "detalle.errorTitulo": "The material could not be loaded",
      "detalle.errorMensaje":
        "Check your connection and reload the page to try again.",
      "detalle.sinImagenDisponible": "No image available",
      "detalle.imagenNoDisponible": "Image not available",
      "detalle.imgAlt": "{etiqueta} — image {n} of {total}",
      "detalle.miniaturasAria": "Thumbnails of {etiqueta}",
      "detalle.verImagenAria": "View image {n} of {total}",
      "detalle.imagenTitulo": "Image {n}",
      "detalle.sinImagenMini": "No image",
      "detalle.imagenNoDisponibleAria": "Image {n} not available",
      "detalle.videoAria": "Video of {etiqueta}",
      "detalle.videoTitulo": "Video",
      "detalle.infoAria": "Information about {etiqueta}",
      "detalle.consultarWhatsapp": "Ask via WhatsApp",
      "detalle.consultarCorreo": "Ask by email",
      "detalle.consultaMensaje":
        "Hello, I would like information about the material with ID {id}.",
      "detalle.consultaAsunto": "Inquiry about the material with ID {id}",
      "detalle.etiquetaMaterial": "Material",
      "detalle.etiquetaId": "ID {id}",

      /* Cart */
      "carrito.titulo": "Your cart",
      "carrito.resumenUno": "{n} item in cart",
      "carrito.resumenVarios": "{n} items in cart",
      "carrito.cargandoCatalogo": "Loading catalog…",
      "carrito.errorCatalogo":
        "The catalog could not be loaded to check prices and availability. Check your connection and try again.",
      "carrito.reintentar": "Retry",
      "carrito.errorGuardar":
        "The cart could not be saved in this browser (storage full or blocked). This change only lasts for this session.",
      "carrito.vacioAria": "Empty cart",
      "carrito.vacioTitulo": "Your cart is empty",
      "carrito.vacioTexto":
        "Add materials from the catalog to build your order.",
      "carrito.explorar": "Browse the catalog",
      "carrito.listaAria": "Cart items",
      "carrito.totalEtiqueta": "Estimated value, not exact",
      "carrito.nota":
        "Everything is subject to available stock, updated prices, and confirmed delivery dates. This order is subject to approval by available suppliers; availability is not guaranteed unless you have already consulted authorized inventory personnel. When you press “Send order” you can choose text message, WhatsApp or download the Quick Quote PDF.",
      "carrito.vaciar": "Empty cart",
      "carrito.enviar": "Send order",
      "carrito.sinId": "No ID",
      "carrito.sinNombre": "Unnamed material",
      "carrito.sinImagen": "No image",
      "carrito.noDisponible": "Not available in the catalog",
      "carrito.noDisponibleAviso":
        "This item is no longer available. Remove it to complete the order.",
      "carrito.cantidadAria": "Quantity of {id}",
      "carrito.restarAria": "Remove one unit of {id}",
      "carrito.sumarAria": "Add one unit of {id}",
      "carrito.totalLinea": "Total",
      "carrito.eliminar": "Remove",
      "carrito.eliminarAria": "Remove {id} from the cart",
      "carrito.eliminadoAviso": "Item removed from the cart.",
      "carrito.vaciadoAviso": "Cart emptied.",
      "carrito.confirmarVaciar":
        "Empty the cart? All items will be removed.",
      "carrito.sinDisponibles":
        "The items in your cart are no longer available in the catalog. Remove them or go back to the catalog.",
      "carrito.descargandoPdf": "Downloading Quick Quote PDF.",

      /* Send modal */
      "modal.titulo": "How do you want to send your order?",
      "modal.tituloDatos": "Details for your order",
      "modal.cerrarAria": "Close sending options",
      "modal.descripcion":
        "Choose how you want to share your order. The site does not send anything by itself: your messaging app or WhatsApp will open, or the quote PDF will be downloaded.",
      "modal.descripcionDatos":
        "Add your name and delivery address if you want them to appear in the message and PDF. Both are optional: you can send without a name.",
      "modal.nombreEtiqueta": "Name",
      "modal.direccionEtiqueta": "Delivery address",
      "modal.opcionalPista": "Optional",
      "modal.nombrePlaceholder": "Your name (optional)",
      "modal.direccionPlaceholder": "Street, number, city (optional)",
      "modal.continuar": "Continue",
      "modal.enviarSinNombre": "Send without name",
      "modal.cambiarDatos": "Change details",
      "modal.clienteNombre": "Name: {nombre}",
      "modal.clienteDireccion": "Address: {direccion}",
      "modal.folio": "Folio",
      "modal.fecha": "Date",
      "modal.totalEtiqueta": "Estimated value, not exact",
      "modal.smsTitulo": "Text message (SMS)",
      "modal.recomendado": "Recommended",
      "modal.smsDesc":
        "Opens your phone's messaging app with the order summary ready to send.",
      "modal.smsNoDisponible":
        "Unavailable: the phone number for text messages is not configured yet.",
      "modal.whatsappTitulo": "WhatsApp",
      "modal.whatsappDesc":
        "Opens WhatsApp with the order summary ready to send to the business number.",
      "modal.whatsappNoDisponible":
        "Unavailable: the WhatsApp number is not configured yet.",
      "modal.whatsappSinVentana":
        "WhatsApp could not be opened in a new window; opening it in this tab.",
      "modal.pdfTitulo": "Download PDF (Quick Quote)",
      "modal.pdfDesc":
        "Choose the quote language and download it to your device.",
      "modal.pdfNoDisponible":
        "Unavailable: the PDF generator could not be loaded.",
      "modal.idioma": "Language",
      "modal.idiomaEs": "Spanish",
      "modal.idiomaEn": "English",
      "modal.descargarPdf": "Download PDF",
    },
  };

  const ATRIBUTOS = [
    ["aria-label", "data-i18n-aria-label"],
    ["placeholder", "data-i18n-placeholder"],
    ["title", "data-i18n-title"],
    ["alt", "data-i18n-alt"],
    ["content", "data-i18n-content"],
  ];

  function leerGuardado() {
    try {
      const valor = window.localStorage.getItem(CLAVE);
      return IDIOMAS.includes(valor) ? valor : null;
    } catch (error) {
      return null;
    }
  }

  let idiomaActual = leerGuardado() || "es";

  function t(clave, parametros) {
    const tabla = TEXTOS[idiomaActual] || TEXTOS.es;
    let texto = Object.prototype.hasOwnProperty.call(tabla, clave)
      ? tabla[clave]
      : (TEXTOS.es[clave] ?? clave);
    if (parametros && typeof parametros === "object") {
      for (const nombre of Object.keys(parametros)) {
        texto = texto.split(`{${nombre}}`).join(String(parametros[nombre] ?? ""));
      }
    }
    return texto;
  }

  function sincronizarBotones() {
    for (const boton of document.querySelectorAll("[data-idioma]")) {
      const activo = boton.getAttribute("data-idioma") === idiomaActual;
      boton.setAttribute("aria-pressed", activo ? "true" : "false");
      boton.classList.toggle("esta-activo", activo);
    }
  }

  function aplicar() {
    if (!document.body) return;
    for (const nodo of document.querySelectorAll("[data-i18n]")) {
      nodo.textContent = t(nodo.getAttribute("data-i18n"));
    }
    for (const [atributo, selectorDato] of ATRIBUTOS) {
      for (const nodo of document.querySelectorAll(`[${selectorDato}]`)) {
        nodo.setAttribute(atributo, t(nodo.getAttribute(selectorDato)));
      }
    }
    document.documentElement.lang = idiomaActual;
    const claveTitulo = document.body.getAttribute("data-titulo-i18n");
    if (claveTitulo) document.title = t(claveTitulo);
    sincronizarBotones();
  }

  function establecer(idioma) {
    const nuevo = IDIOMAS.includes(idioma) ? idioma : "es";
    if (nuevo === idiomaActual) {
      aplicar();
      return;
    }
    idiomaActual = nuevo;
    try {
      window.localStorage.setItem(CLAVE, nuevo);
    } catch (error) {
      /* almacenamiento no disponible: el idioma vive solo en esta vista */
    }
    aplicar();
    try {
      document.dispatchEvent(
        new CustomEvent("idioma:cambio", { detail: { idioma: idiomaActual } })
      );
    } catch (error) {
      /* sin CustomEvent disponible */
    }
  }

  document.addEventListener("click", (evento) => {
    const boton = evento.target && evento.target.closest
      ? evento.target.closest("[data-idioma]")
      : null;
    if (!boton) return;
    establecer(boton.getAttribute("data-idioma"));
  });

  window.addEventListener("storage", (evento) => {
    if (evento.key !== CLAVE) return;
    const nuevo = IDIOMAS.includes(evento.newValue) ? evento.newValue : "es";
    if (nuevo === idiomaActual) return;
    idiomaActual = nuevo;
    aplicar();
    try {
      document.dispatchEvent(
        new CustomEvent("idioma:cambio", { detail: { idioma: idiomaActual } })
      );
    } catch (error) {
      /* sin CustomEvent disponible */
    }
  });

  aplicar();

  window.I18n = {
    CLAVE,
    idiomas: IDIOMAS.slice(),
    idioma: () => idiomaActual,
    t,
    aplicar,
    establecer,
  };
})();
