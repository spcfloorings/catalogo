/*
 * carrito-ui.js - Piezas compartidas de interfaz del carrito:
 * contador de la cabecera, botón "Agregar al carrito" y anuncios accesibles.
 */
(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const tr = (clave, parametros) => (window.I18n ? window.I18n.t(clave, parametros) : clave);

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
    boton.addEventListener("click", () => {
      if (!window.Carrito || !material || !clave) return;
      window.Carrito.agregar(clave, 1);
      etiqueta.textContent = tr("catalogo.agregado");
      boton.classList.add("btn-agregar--agregado");
      anunciar(tr("catalogo.agregadoAviso", { id: idMaterial }));
      if (temporizador) window.clearTimeout(temporizador);
      temporizador = window.setTimeout(() => {
        etiqueta.textContent = tr("catalogo.agregar");
        boton.classList.remove("btn-agregar--agregado");
        temporizador = null;
      }, 1600);
    });
    return boton;
  }

  document.addEventListener("carrito:cambio", () => actualizarContadores(true));
  document.addEventListener("idioma:cambio", () => actualizarContadores(false));
  document.addEventListener("storage", (evento) => {
    if (evento.key === "lm_carrito_v2") actualizarContadores(true);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => actualizarContadores(false));
  } else {
    actualizarContadores(false);
  }

  window.CarritoUI = { crearBotonAgregar, actualizarContadores, anunciar };
})();
