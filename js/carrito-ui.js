/*
 * carrito-ui.js - Piezas compartidas de interfaz del carrito:
 * contador de la cabecera, botón "Agregar al carrito" y anuncios accesibles.
 */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const EVENTO = (window.Carrito && window.Carrito.EVENTO) || "carrito:cambio";
  const CLAVE_CARRITO = (window.Carrito && window.Carrito.CLAVE_CARRITO) || "lm_carrito_v2";

  const RESPALDO = {
    "catalogo.agregar": "Agregar al carrito",
    "catalogo.agregado": "Agregado",
    "catalogo.noGuardado": "No se pudo guardar",
    "catalogo.agregarAria": "Agregar {id} al carrito",
    "catalogo.agregadoAviso": "{id} se agregó al carrito.",
    "carrito.errorGuardar":
      "No se pudo guardar el carrito en este navegador (almacenamiento lleno o bloqueado). El cambio solo dura esta sesión.",
    "cabecera.verCarritoVacio": "Ver carrito, vacío",
    "cabecera.verCarritoUno": "Ver carrito, 1 artículo",
    "cabecera.verCarritoVarios": "Ver carrito, {n} artículos",
  };

  function tr(clave, parametros) {
    try {
      if (window.I18n && typeof window.I18n.t === "function") {
        const valor = window.I18n.t(clave, parametros);
        if (typeof valor === "string" && valor && valor !== clave) return valor;
      }
    } catch (error) {
      /* sin i18n: respaldo local */
    }
    let texto = Object.prototype.hasOwnProperty.call(RESPALDO, clave) ? RESPALDO[clave] : clave;
    if (parametros && typeof parametros === "object") {
      for (const nombre of Object.keys(parametros)) {
        texto = texto.split(`{${nombre}}`).join(String(parametros[nombre] ?? ""));
      }
    }
    return texto;
  }

  function crearIconoCarrito(tamano = 18) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(tamano));
    svg.setAttribute("height", String(tamano));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const ruta = document.createElementNS(SVG_NS, "path");
    ruta.setAttribute("d", "M3 4h2.2l2.3 10.2a1.5 1.5 0 0 0 1.46 1.18h8.2a1.5 1.5 0 0 0 1.46-1.15L20.5 7.5H6.1");
    ruta.setAttribute("fill", "none");
    ruta.setAttribute("stroke", "currentColor");
    ruta.setAttribute("stroke-width", "1.9");
    ruta.setAttribute("stroke-linecap", "round");
    ruta.setAttribute("stroke-linejoin", "round");
    svg.append(ruta);
    for (const cx of ["9.5", "17.3"]) {
      const circulo = document.createElementNS(SVG_NS, "circle");
      circulo.setAttribute("cx", cx);
      circulo.setAttribute("cy", "19.5");
      circulo.setAttribute("r", "1.4");
      circulo.setAttribute("fill", "currentColor");
      svg.append(circulo);
    }
    return svg;
  }

  function anunciar(mensaje) {
    if (!document.body) return;
    let region = document.getElementById("carrito-anuncio");
    if (!region) {
      region = document.createElement("p");
      region.id = "carrito-anuncio";
      region.className = "sr-only";
      region.setAttribute("aria-live", "polite");
      region.setAttribute("role", "status");
      document.body.append(region);
    }
    region.textContent = "";
    window.setTimeout(() => {
      region.textContent = mensaje;
    }, 30);
  }

  function etiquetaCarrito(total) {
    if (total === 0) return tr("cabecera.verCarritoVacio");
    if (total === 1) return tr("cabecera.verCarritoUno");
    return tr("cabecera.verCarritoVarios", { n: total });
  }

  let ultimoTotal = null;

  function actualizarContadores(animar = false) {
    if (!window.Carrito) return;
    /* Artículos distintos en el carrito (líneas/IDs), no la suma de cantidades. */
    const articulos = window.Carrito.contarArticulos();
    const vacio = articulos === 0;
    for (const nodo of document.querySelectorAll("[data-carrito-contador]")) {
      nodo.textContent = String(articulos);
      nodo.hidden = vacio;
    }
    for (const enlace of document.querySelectorAll("[data-carrito-enlace]")) {
      enlace.setAttribute("aria-label", etiquetaCarrito(articulos));
    }
    ultimoTotal = articulos;
  }

  function crearBotonAgregar(material) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "btn-agregar";
    const clave = String((material && material.catalogo_id) || "").trim();
    const nombreVisible = String((material && material.catalogo_nombre) || "").trim();
    const idMaterial = clave || nombreVisible || "material";
    boton.setAttribute("aria-label", tr("catalogo.agregarAria", { id: idMaterial }));
    boton.append(crearIconoCarrito(18));
    const etiqueta = document.createElement("span");
    etiqueta.textContent = tr("catalogo.agregar");
    boton.append(etiqueta);

    let temporizador = null;
    const restaurar = () => {
      etiqueta.textContent = tr("catalogo.agregar");
      boton.classList.remove("btn-agregar--agregado");
    };

    boton.addEventListener("click", () => {
      if (!window.Carrito || !material || !clave) return;
      try {
        window.Carrito.agregar(clave, 1);
      } catch (error) {
        /* No se confirma como agregado: se muestra el error y se conserva el respaldo en memoria. */
        etiqueta.textContent = tr("catalogo.noGuardado");
        boton.title = tr("carrito.errorGuardar");
        anunciar(tr("carrito.errorGuardar"));
        if (temporizador) window.clearTimeout(temporizador);
        temporizador = window.setTimeout(() => {
          restaurar();
          boton.title = "";
          temporizador = null;
        }, 2200);
        return;
      }
      etiqueta.textContent = tr("catalogo.agregado");
      boton.classList.add("btn-agregar--agregado");
      anunciar(tr("catalogo.agregadoAviso", { id: idMaterial }));
      if (temporizador) window.clearTimeout(temporizador);
      temporizador = window.setTimeout(() => {
        restaurar();
        temporizador = null;
      }, 1600);
    });
    return boton;
  }

  document.addEventListener(EVENTO, () => actualizarContadores(true));
  document.addEventListener("idioma:cambio", () => actualizarContadores(false));
  /* El evento storage se emite en window; key === null significa almacenamiento limpiado. */
  window.addEventListener("storage", (evento) => {
    if (!evento) return;
    if (evento.key !== null && evento.key !== CLAVE_CARRITO) return;
    actualizarContadores(true);
  });
  window.addEventListener("pageshow", (evento) => {
    if (evento && evento.persisted) actualizarContadores(false);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => actualizarContadores(false));
  } else {
    actualizarContadores(false);
  }

  window.CarritoUI = { crearBotonAgregar, actualizarContadores, anunciar };
})();
