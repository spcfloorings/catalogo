/*
 * carrito-pagina.js — Pantalla del carrito (carrito.html).
 * Lista los artículos guardados con su precio y unidad (catalogo_unidad),
 * permite cambiar cantidades, eliminar, vaciar y abrir el diálogo "Enviar
 * pedido" con las tres opciones: SMS (recomendada), WhatsApp o descarga del
 * PDF en español/inglés. Todo ocurre en el navegador.
 */
(() => {
  "use strict";

  const porId = (id) => document.getElementById(id);
  const tr = (clave, parametros) => window.I18n.t(clave, parametros);
  const lista = porId("carrito-lista");
  const vacio = porId("carrito-vacio");
  const pie = porId("carrito-pie");
  const estado = porId("carrito-estado");
  const resumen = porId("carrito-resumen");
  const totalEl = porId("carrito-total");
  const btnVaciar = porId("carrito-vaciar");
  const btnEnviar = porId("carrito-enviar");
  const modal = porId("pedido-modal");
  const fondo = porId("pedido-fondo");
  const btnCerrarModal = porId("pedido-cerrar");
  const folioEl = porId("pedido-folio");
  const fechaEl = porId("pedido-fecha");
  const totalModalEl = porId("pedido-total");
  const btnSms = porId("opcion-sms");
  const avisoSms = porId("aviso-sms");
  const btnWhatsapp = porId("opcion-whatsapp");
  const avisoWhatsapp = porId("aviso-whatsapp");
  const selectIdioma = porId("pdf-idioma");
  const btnPdf = porId("opcion-pdf");

  if (!lista || !vacio || !pie || !modal || !fondo || !window.Carrito) return;

  const CONFIG_DEFECTO = {
    nombre_negocio: "",
    telefono_llamadas: "",
    telefono_sms: "",
    whatsapp: "",
    correo_contacto: "",
    moneda: "USD",
    idioma: "es-US",
  };

  let config = { ...CONFIG_DEFECTO };
  let materiales = [];
  let focoPendiente = null;
  let ultimoFocoModal = null;
  let idPulso = null;
  let cerrandoModal = false;
  let temporizadorCierre = null;

  function formatearMonto(valor) {
    if (window.SitioConfig && typeof window.SitioConfig.formatearMonto === "function") {
      return window.SitioConfig.formatearMonto(valor, config);
    }
    const numero = Number(valor);
    return Number.isFinite(numero) ? `$${numero.toFixed(2)}` : "—";
  }

  function idiomaActivo() {
    return window.I18n && window.I18n.idioma() === "en" ? "en" : "es";
  }

  function configResumen() {
    return { ...config, idioma: idiomaActivo() === "en" ? "en-US" : "es-US" };
  }

  /* Número para el enlace del pedido por SMS: E.164 de EE. UU. (+1 si son 10 dígitos). */
  function telefonoE164(valor) {
    const digitos = String(valor ?? "").replace(/\D+/g, "");
    if (!digitos) return "";
    if (digitos.length === 10) return "+1" + digitos;
    if (digitos.length === 11 && digitos.startsWith("1")) return "+" + digitos;
    return (String(valor).trim().startsWith("+") ? "+" : "") + digitos;
  }

  function anunciar(mensaje) {
    if (window.CarritoUI && typeof window.CarritoUI.anunciar === "function") {
      window.CarritoUI.anunciar(mensaje);
    }
  }

  function mostrarEstado(mensaje, esError = false) {
    if (!estado) return;
    if (!mensaje) {
      estado.hidden = true;
      estado.textContent = "";
      estado.classList.remove("estado--error");
      return;
    }
    estado.textContent = mensaje;
    estado.classList.toggle("estado--error", esError);
    estado.hidden = false;
  }

  /* ===== Construcción de una línea del carrito ===== */
  function crearLinea(item, pulsar = false) {
    const idVisible = String(item.catalogo_id || "").trim() || tr("carrito.sinId");
    const nombreVisible = String(item.catalogo_nombre || "").trim() || tr("carrito.sinNombre");
    const fila = document.createElement("article");
    fila.className =
      "carrito-item" +
      (item.disponible ? "" : " carrito-item--no-disponible") +
      (pulsar ? " carrito-item--pulso" : "");
    fila.setAttribute("data-id", item.catalogo_id);

    const media = document.createElement("div");
    media.className = "carrito-item-media";
    if (item.img) {
      const imagen = document.createElement("img");
      imagen.src = item.img;
      imagen.alt = `ID ${idVisible} — ${nombreVisible}`;
      imagen.width = 160;
      imagen.height = 160;
      imagen.loading = "lazy";
      imagen.decoding = "async";
      media.append(imagen);
    } else {
      const sinImagen = document.createElement("span");
      sinImagen.className = "carrito-item-sin-imagen";
      sinImagen.textContent = tr("carrito.sinImagen");
      media.append(sinImagen);
    }

    const info = document.createElement("div");
    info.className = "carrito-item-info";
    const id = document.createElement("p");
    id.className = "carrito-item-id";
    id.textContent = tr("catalogo.idTexto", { id: idVisible });
    const nombre = document.createElement("h2");
    nombre.className = "carrito-item-nombre";
    nombre.textContent = nombreVisible;
    info.append(id, nombre);
    if (item.catalogo_descripcion) {
      const descripcion = document.createElement("p");
      descripcion.className = "carrito-item-descripcion";
      descripcion.textContent = item.catalogo_descripcion;
      info.append(descripcion);
    }

    /* Precio unitario con su magnitud/unidad: "$3.19 / LFR". */
    const precio = document.createElement("p");
    precio.className = "carrito-item-precio";
    if (item.disponible) {
      const monto = document.createElement("span");
      monto.className = "carrito-item-precio-monto";
      monto.textContent = formatearMonto(item.precioUnitario);
      precio.append(monto);
      if (item.catalogo_unidad) {
        precio.append(document.createTextNode(" "));
        const unidad = document.createElement("span");
        unidad.className = "carrito-item-unidad";
        unidad.textContent = `/ ${item.catalogo_unidad}`;
        precio.append(unidad);
      }
    } else {
      precio.textContent = tr("carrito.noDisponible");
    }
    info.append(precio);

    if (!item.disponible) {
      const aviso = document.createElement("p");
      aviso.className = "carrito-item-aviso";
      aviso.textContent = tr("carrito.noDisponibleAviso");
      info.append(aviso);
    }

    const cantidad = document.createElement("div");
    cantidad.className = "carrito-item-cantidad";
    cantidad.setAttribute("role", "group");
    cantidad.setAttribute("aria-label", tr("carrito.cantidadAria", { id: idVisible }));

    const restar = document.createElement("button");
    restar.type = "button";
    restar.className = "cantidad-btn";
    restar.setAttribute("data-accion", "restar");
    restar.setAttribute("aria-label", tr("carrito.restarAria", { id: idVisible }));
    restar.textContent = "−";
    restar.disabled = !item.disponible || item.cantidad <= 1;

    const entrada = document.createElement("input");
    entrada.type = "number";
    entrada.className = "cantidad-input";
    entrada.inputMode = "numeric";
    entrada.min = "1";
    entrada.max = "9999";
    entrada.step = "1";
    entrada.value = String(item.cantidad);
    entrada.setAttribute("aria-label", tr("carrito.cantidadAria", { id: idVisible }));
    entrada.disabled = !item.disponible;

    const sumar = document.createElement("button");
    sumar.type = "button";
    sumar.className = "cantidad-btn";
    sumar.setAttribute("data-accion", "sumar");
    sumar.setAttribute("aria-label", tr("carrito.sumarAria", { id: idVisible }));
    sumar.textContent = "+";
    sumar.disabled = !item.disponible;

    cantidad.append(restar, entrada, sumar);

    const totalLinea = document.createElement("p");
    totalLinea.className = "carrito-item-total";
    const etiquetaTotal = document.createElement("span");
    etiquetaTotal.className = "carrito-item-total-etiqueta";
    etiquetaTotal.textContent = tr("carrito.totalLinea");
    totalLinea.append(
      etiquetaTotal,
      document.createTextNode(" " + (item.disponible ? formatearMonto(item.totalLinea) : "—"))
    );

    const eliminar = document.createElement("button");
    eliminar.type = "button";
    eliminar.className = "carrito-item-eliminar";
    eliminar.setAttribute("data-accion", "eliminar");
    eliminar.setAttribute("aria-label", tr("carrito.eliminarAria", { id: idVisible }));
    eliminar.textContent = tr("carrito.eliminar");

    fila.append(media, info, cantidad, totalLinea, eliminar);
    return fila;
  }

  /* ===== Render ===== */
  function aplicarFocoPendiente() {
    if (!focoPendiente) return;
    const pendiente = focoPendiente;
    focoPendiente = null;
    if (pendiente.tipo === "vacio") {
      const enlace = vacio.querySelector("a");
      if (enlace) enlace.focus();
      return;
    }
    if (pendiente.tipo === "input") {
      const entrada = Array.from(lista.querySelectorAll("input.cantidad-input")).find(
        (nodo) => nodo.closest("[data-id]")?.getAttribute("data-id") === pendiente.id
      );
      if (entrada) {
        entrada.focus();
        try {
          entrada.select();
        } catch (error) {
          /* sin selección disponible */
        }
      }
      return;
    }
    if (pendiente.tipo === "boton") {
      const boton = Array.from(lista.querySelectorAll(`button[data-accion="${pendiente.accion}"]`)).find(
        (nodo) =>
          !nodo.disabled && nodo.closest("[data-id]")?.getAttribute("data-id") === pendiente.id
      );
      if (boton) boton.focus();
      else if (!vacio.hidden) vacio.querySelector("a")?.focus();
      else if (btnEnviar) btnEnviar.focus();
      return;
    }
    if (pendiente.tipo === "lista") {
      if (!vacio.hidden) vacio.querySelector("a")?.focus();
      else if (btnEnviar) btnEnviar.focus();
    }
  }

  function render() {
    const carrito = window.Carrito.leerCarrito();
    const items = window.Carrito.resolver(carrito, materiales);
    const hayItems = items.length > 0;
    const disponibles = items.filter((item) => item.disponible);
    const total = window.Carrito.totalPedido(items);
    const articulos = window.Carrito.contarArticulos(carrito);
    const pulsoId = idPulso;
    idPulso = null;

    lista.hidden = !hayItems;
    vacio.hidden = hayItems;
    pie.hidden = !hayItems;
    lista.replaceChildren(
      ...items.map((item) => crearLinea(item, pulsoId !== null && pulsoId === item.catalogo_id))
    );

    resumen.textContent = hayItems
      ? tr(articulos === 1 ? "carrito.resumenUno" : "carrito.resumenVarios", { n: articulos })
      : "";
    totalEl.textContent = formatearMonto(total);
    btnEnviar.disabled = disponibles.length === 0;
    btnVaciar.disabled = !hayItems;

    if (!hayItems) {
      mostrarEstado("");
    } else if (disponibles.length === 0) {
      mostrarEstado(tr("carrito.sinDisponibles"), true);
    } else {
      mostrarEstado("");
    }
    aplicarFocoPendiente();
  }

  /* ===== Eventos de la lista ===== */
  function idDe(nodo) {
    const fila = nodo.closest("[data-id]");
    return fila ? fila.getAttribute("data-id") : "";
  }

  function cantidadActual(id) {
    const encontrado = window.Carrito.leerCarrito().find((item) => item.catalogo_id === id);
    return encontrado ? encontrado.cantidad : 0;
  }

  lista.addEventListener("click", (evento) => {
    const boton = evento.target.closest("button[data-accion]");
    if (!boton || boton.disabled) return;
    const id = idDe(boton);
    if (!id) return;
    const accion = boton.getAttribute("data-accion");
    const actual = cantidadActual(id);
    if (accion === "sumar") {
      focoPendiente = { tipo: "boton", accion: "sumar", id };
      idPulso = id;
      window.Carrito.actualizarCantidad(id, actual + 1);
    } else if (accion === "restar") {
      if (actual <= 1) return;
      focoPendiente = { tipo: "boton", accion: "restar", id };
      idPulso = id;
      window.Carrito.actualizarCantidad(id, actual - 1);
    } else if (accion === "eliminar") {
      focoPendiente = { tipo: "lista" };
      window.Carrito.eliminar(id);
      anunciar(tr("carrito.eliminadoAviso"));
    }
  });

  lista.addEventListener("change", (evento) => {
    const entrada = evento.target.closest("input.cantidad-input");
    if (!entrada || entrada.disabled) return;
    const id = idDe(entrada);
    if (!id) return;
    const crudo = String(entrada.value).trim();
    const numero = Math.floor(Number(crudo));
    if (!crudo || !Number.isFinite(numero) || numero < 1) {
      entrada.value = String(cantidadActual(id) || 1);
      return;
    }
    const limitado = Math.min(numero, 9999);
    focoPendiente = { tipo: "input", id };
    idPulso = id;
    window.Carrito.actualizarCantidad(id, limitado);
  });

  if (btnVaciar) {
    btnVaciar.addEventListener("click", () => {
      if (vacio.hidden === false) return;
      const confirmar = window.confirm(tr("carrito.confirmarVaciar"));
      if (!confirmar) {
        btnVaciar.focus();
        return;
      }
      focoPendiente = { tipo: "vacio" };
      window.Carrito.vaciar();
      anunciar(tr("carrito.vaciadoAviso"));
    });
  }

  /* ===== Diálogo "Enviar pedido" ===== */
  function enfocablesModal() {
    return Array.from(
      modal.querySelectorAll('button:not([disabled]), select:not([disabled]), a[href], input:not([disabled])')
    ).filter((nodo) => !nodo.hidden && !nodo.closest("[hidden]"));
  }

  function prepararOpcion(boton, aviso, disponible, url, mensaje) {
    if (!boton) return;
    boton.disabled = !disponible;
    boton.dataset.url = disponible ? url : "";
    boton.classList.toggle("opcion-envio--deshabilitada", !disponible);
    if (aviso) {
      aviso.textContent = disponible ? "" : mensaje;
      aviso.hidden = disponible;
    }
  }

  function datosPedidoActual() {
    const carrito = window.Carrito.leerCarrito();
    const items = window.Carrito.resolver(carrito, materiales).filter((item) => item.disponible);
    if (!items.length) return null;
    const pedido = window.Carrito.obtenerPedido(carrito);
    if (!pedido) return null;
    return { carrito, items, pedido, total: window.Carrito.totalPedido(items) };
  }

  function configurarOpcionesEnvio(items, pedido) {
    const Sitio = window.SitioConfig;
    if (!pedido) return;
    const resumenTexto = window.Carrito.resumenPedido(items, pedido, configResumen());

    const smsOk = Boolean(Sitio && Sitio.esTelefono(config.telefono_sms));
    /* Abre la app de mensajes del teléfono con el resumen listo para enviar al número del negocio. */
    const smsUrl = smsOk
      ? `tel:${telefonoE164(config.telefono_sms)}?body=${encodeURIComponent(resumenTexto)}`
      : "";
    prepararOpcion(btnSms, avisoSms, smsOk, smsUrl, tr("modal.smsNoDisponible"));

    const whatsappDigitos = Sitio ? Sitio.soloDigitos(config.whatsapp) : "";
    const whatsappOk = Boolean(Sitio && Sitio.esTelefono(config.whatsapp));
    const whatsappUrl = whatsappOk
      ? `https://wa.me/${whatsappDigitos}?text=${encodeURIComponent(resumenTexto)}`
      : "";
    prepararOpcion(btnWhatsapp, avisoWhatsapp, whatsappOk, whatsappUrl, tr("modal.whatsappNoDisponible"));
  }

  function abrirModal() {
    const datos = datosPedidoActual();
    if (!datos) return;
    const { items, pedido, total } = datos;

    if (temporizadorCierre) {
      window.clearTimeout(temporizadorCierre);
      temporizadorCierre = null;
    }
    cerrandoModal = false;
    modal.classList.remove("modal--saliendo");
    fondo.classList.remove("modal-fondo--saliendo");

    if (folioEl) folioEl.textContent = pedido.folio;
    if (fechaEl) fechaEl.textContent = window.Carrito.formatearFecha(pedido.fecha, configResumen().idioma);
    if (totalModalEl) totalModalEl.textContent = formatearMonto(total);
    if (selectIdioma) selectIdioma.value = idiomaActivo();

    configurarOpcionesEnvio(items, pedido);

    if (btnPdf) btnPdf.disabled = !window.PdfOrden || items.length === 0;

    ultimoFocoModal =
      document.activeElement && document.activeElement !== document.body
        ? document.activeElement
        : btnEnviar;
    fondo.hidden = false;
    modal.hidden = false;
    document.documentElement.classList.add("modal-abierto");
    document.body.classList.add("modal-abierto");

    const opciones = Array.from(
      modal.querySelectorAll(".modal-opciones button:not([disabled])")
    );
    try {
      (opciones[0] || modal).focus();
    } catch (error) {
      /* sin foco disponible */
    }
  }

  function cerrarModal(devolverFoco = true) {
    if (modal.hidden || cerrandoModal) return;
    cerrandoModal = false;
    if (temporizadorCierre) {
      window.clearTimeout(temporizadorCierre);
      temporizadorCierre = null;
    }
    modal.hidden = true;
    fondo.hidden = true;
    modal.classList.remove("modal--saliendo");
    fondo.classList.remove("modal-fondo--saliendo");
    document.documentElement.classList.remove("modal-abierto");
    document.body.classList.remove("modal-abierto");
    if (devolverFoco) {
      const destino =
        ultimoFocoModal && ultimoFocoModal !== document.body ? ultimoFocoModal : btnEnviar;
      if (destino && typeof destino.focus === "function") {
        try {
          destino.focus();
        } catch (error) {
          /* sin foco disponible */
        }
      }
    }
    ultimoFocoModal = null;
  }

  if (btnEnviar) btnEnviar.addEventListener("click", abrirModal);
  if (btnCerrarModal) btnCerrarModal.addEventListener("click", () => cerrarModal());
  fondo.addEventListener("click", () => cerrarModal());

  document.addEventListener("keydown", (evento) => {
    if (modal.hidden) return;
    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrarModal();
      return;
    }
    if (evento.key !== "Tab") return;
    const listaFoco = enfocablesModal();
    if (!listaFoco.length) {
      evento.preventDefault();
      modal.focus();
      return;
    }
    const primero = listaFoco[0];
    const ultimo = listaFoco[listaFoco.length - 1];
    const activo = document.activeElement;
    if (evento.shiftKey && (activo === primero || activo === modal)) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && activo === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  });

  if (btnSms) {
    btnSms.addEventListener("click", () => {
      if (btnSms.disabled || !btnSms.dataset.url) return;
      window.location.href = btnSms.dataset.url;
    });
  }

  if (btnWhatsapp) {
    btnWhatsapp.addEventListener("click", () => {
      if (btnWhatsapp.disabled || !btnWhatsapp.dataset.url) return;
      window.open(btnWhatsapp.dataset.url, "_blank", "noopener");
    });
  }

  if (btnPdf) {
    btnPdf.addEventListener("click", () => {
      if (btnPdf.disabled || !window.PdfOrden) return;
      const datos = datosPedidoActual();
      if (!datos) return;
      const idioma = selectIdioma && selectIdioma.value === "en" ? "en" : "es";
      window.PdfOrden.descargar({
        idioma,
        folio: datos.pedido.folio,
        fecha: datos.pedido.fecha,
        negocio: config.nombre_negocio,
        moneda: config.moneda,
        items: datos.items.map((item) => ({
          catalogo_id: item.catalogo_id,
          catalogo_nombre: item.catalogo_nombre,
          catalogo_descripcion: item.catalogo_descripcion,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario,
          catalogo_unidad: item.catalogo_unidad,
          totalLinea: item.totalLinea,
        })),
        total: datos.total,
      });
      anunciar(tr("carrito.descargandoPdf"));
    });
  }

  /* ===== Arranque ===== */
  document.addEventListener("carrito:cambio", () => {
    render();
  });
  window.addEventListener("storage", (evento) => {
    if (evento.key === "lm_carrito_v2") render();
  });
  document.addEventListener("idioma:cambio", () => {
    if (selectIdioma) selectIdioma.value = idiomaActivo();
    render();
    if (!modal.hidden) {
      const datos = datosPedidoActual();
      if (datos) {
        if (fechaEl) fechaEl.textContent = window.Carrito.formatearFecha(datos.pedido.fecha, configResumen().idioma);
        configurarOpcionesEnvio(datos.items, datos.pedido);
      }
    }
  });

  (async () => {
    if (window.SitioConfig) {
      config = await window.SitioConfig.cargar();
    }
    materiales = await window.Carrito.cargarMateriales();
    if (selectIdioma) selectIdioma.value = idiomaActivo();
    render();
    if (window.CarritoUI) window.CarritoUI.actualizarContadores();
  })();
})();
