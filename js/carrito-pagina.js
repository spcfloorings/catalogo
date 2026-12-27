/*
 * carrito-pagina.js — Pantalla del carrito (carrito.html).
 * Lista los artículos guardados con su precio y unidad (catalogo_unidad),
 * permite cambiar cantidades, eliminar, vaciar y abrir el diálogo "Enviar
 * pedido" en dos pasos: datos opcionales de cliente (nombre/dirección) y
 * opciones de envío: SMS (recomendada), WhatsApp o descarga de la Cotización
 * rápida en PDF en español/inglés. Todo ocurre en el navegador.
 */
(() => {
  "use strict";

  const porId = (id) => document.getElementById(id);
  const tr = (clave, parametros) => {
    try {
      if (window.I18n && typeof window.I18n.t === "function") {
        return window.I18n.t(clave, parametros);
      }
    } catch (error) {
      /* sin i18n: se muestra la clave como último recurso */
    }
    return clave;
  };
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
  const avisoPdf = porId("aviso-pdf");
  const pasoDatos = porId("pedido-paso-datos");
  const pasoEnvio = porId("pedido-paso-envio");
  const formDatos = porId("pedido-form-datos");
  const inputNombre = porId("pedido-cliente-nombre");
  const inputDireccion = porId("pedido-cliente-direccion");
  const btnSinNombre = porId("pedido-sin-nombre");
  const btnCambiarDatos = porId("pedido-cambiar-datos");
  const resumenClienteEl = porId("pedido-cliente-resumen");
  const tituloDatos = porId("pedido-titulo-datos");
  const tituloEnvio = porId("pedido-titulo-envio");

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
  const CLAVE_CARRITO = window.Carrito.CLAVE_CARRITO || "lm_carrito_v2";
  const CLAVE_CLIENTE = "lm_cliente_pedido_v1";
  const MAX_NOMBRE_CLIENTE = 60;
  const MAX_DIRECCION_CLIENTE = 120;

  let config = { ...CONFIG_DEFECTO };
  let materiales = [];
  let estadoMateriales = "cargando"; // cargando | ok | error
  let intentoCarga = 0;
  let focoPendiente = null;
  let ultimoFocoModal = null;
  let idPulso = null;
  let cerrandoModal = false;
  let temporizadorCierre = null;
  let pasoModal = "datos"; // datos | envio
  let clientePedido = leerClienteGuardado();
  let clienteConfirmado = { nombre: "", direccion: "" };

  function normalizarDatoCliente(valor, maximo) {
    const texto = String(valor ?? "").replace(/\s+/g, " ").trim();
    if (!texto) return "";
    return texto.length > maximo ? texto.slice(0, maximo).trimEnd() : texto;
  }

  /* Preferencias de cliente en clave propia y tolerante; nunca afecta lm_carrito_v2. */
  function leerClienteGuardado() {
    try {
      const crudo = window.localStorage.getItem(CLAVE_CLIENTE);
      if (!crudo) return { nombre: "", direccion: "" };
      const datos = JSON.parse(crudo);
      return {
        nombre: normalizarDatoCliente(datos && datos.nombre, MAX_NOMBRE_CLIENTE),
        direccion: normalizarDatoCliente(datos && datos.direccion, MAX_DIRECCION_CLIENTE),
      };
    } catch (error) {
      return { nombre: "", direccion: "" };
    }
  }

  function guardarClientePedido(datos) {
    try {
      if (!datos.nombre && !datos.direccion) {
        window.localStorage.removeItem(CLAVE_CLIENTE);
        return;
      }
      window.localStorage.setItem(CLAVE_CLIENTE, JSON.stringify(datos));
    } catch (error) {
      /* almacenamiento no disponible: los datos viven solo en memoria */
    }
  }

  function mismoId(a, b) {
    return String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
  }

  function campoConfig(valor, defecto = "") {
    if (typeof valor === "string") return valor.trim() || defecto;
    if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
    return defecto;
  }

  function normalizarConfig(cargada) {
    const d = cargada && typeof cargada === "object" && !Array.isArray(cargada) ? cargada : {};
    return {
      nombre_negocio: campoConfig(d.nombre_negocio),
      telefono_llamadas: campoConfig(d.telefono_llamadas),
      telefono_sms: campoConfig(d.telefono_sms),
      whatsapp: campoConfig(d.whatsapp),
      correo_contacto: campoConfig(d.correo_contacto),
      moneda: campoConfig(d.moneda, CONFIG_DEFECTO.moneda).toUpperCase(),
      idioma: campoConfig(d.idioma, CONFIG_DEFECTO.idioma),
    };
  }

  function formatearMonto(valor) {
    if (typeof valor !== "number" && typeof valor !== "string") return "—";
    if (typeof valor === "string" && !valor.trim()) return "—";
    if (!Number.isFinite(Number(valor))) return "—";
    if (window.SitioConfig && typeof window.SitioConfig.formatearMonto === "function") {
      try {
        return window.SitioConfig.formatearMonto(valor, config, 4);
      } catch (error) {
        /* se usa el respaldo de abajo */
      }
    }
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return "—";
    const moneda = config.moneda || CONFIG_DEFECTO.moneda;
    try {
      return new Intl.NumberFormat(config.idioma || CONFIG_DEFECTO.idioma, {
        style: "currency",
        currency: moneda,
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      }).format(numero);
    } catch (error) {
      return moneda === "USD" ? `$${numero.toFixed(2)}` : `${moneda} ${numero.toFixed(2)}`;
    }
  }

  function idiomaActivo() {
    return window.I18n && window.I18n.idioma() === "en" ? "en" : "es";
  }

  function configResumen() {
    return { ...config, idioma: idiomaActivo() === "en" ? "en-US" : "es-US" };
  }

  /* iOS/iPadOS requiere "&body=" en el enlace sms:; Android y otros usan "?body=". */
  function esDispositivoIOS() {
    return typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(String(navigator.userAgent || ""));
  }

  function anunciar(mensaje) {
    if (window.CarritoUI && typeof window.CarritoUI.anunciar === "function") {
      window.CarritoUI.anunciar(mensaje);
    }
  }

  function mostrarEstado(mensaje, esError = false, accion = null) {
    if (!estado) return;
    estado.replaceChildren();
    if (!mensaje) {
      estado.hidden = true;
      estado.classList.remove("estado--error");
      return;
    }
    estado.classList.toggle("estado--error", esError);
    const texto = document.createElement("span");
    texto.textContent = mensaje;
    estado.append(texto);
    if (accion && accion.texto && typeof accion.alClick === "function") {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "btn btn--secundario";
      boton.textContent = accion.texto;
      boton.style.marginTop = "10px";
      boton.addEventListener("click", accion.alClick);
      estado.append(boton);
    }
    estado.hidden = false;
  }

  function manejarFalloGuardado(error) {
    if (!error || error.name !== "ErrorPersistencia") {
      console.error("No se pudo actualizar el carrito:", error);
    }
    const mensaje = tr("carrito.errorGuardar");
    mostrarEstado(mensaje, true);
    anunciar(mensaje);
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
      const entrada = Array.from(lista.querySelectorAll("input.cantidad-input")).find((nodo) =>
        mismoId(nodo.closest("[data-id]")?.getAttribute("data-id"), pendiente.id)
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
          !nodo.disabled && mismoId(nodo.closest("[data-id]")?.getAttribute("data-id"), pendiente.id)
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

  function reintentarCarga() {
    if (estadoMateriales === "cargando") return;
    recargarTodo(true);
  }

  function render() {
    const carrito = window.Carrito.leerCarrito();
    const articulos = window.Carrito.contarArticulos(carrito);

    if (estadoMateriales === "cargando") {
      lista.hidden = true;
      vacio.hidden = true;
      pie.hidden = true;
      resumen.textContent = "";
      totalEl.textContent = "";
      if (btnEnviar) btnEnviar.disabled = true;
      if (btnVaciar) btnVaciar.disabled = true;
      mostrarEstado(tr("carrito.cargandoCatalogo"));
      return;
    }

    if (estadoMateriales === "error" && carrito.length > 0) {
      /* Un fallo de carga no marca los artículos como "ya no disponibles". */
      lista.hidden = true;
      vacio.hidden = true;
      pie.hidden = true;
      resumen.textContent = tr(articulos === 1 ? "carrito.resumenUno" : "carrito.resumenVarios", {
        n: articulos,
      });
      totalEl.textContent = "";
      if (btnEnviar) btnEnviar.disabled = true;
      if (btnVaciar) btnVaciar.disabled = true;
      mostrarEstado(tr("carrito.errorCatalogo"), true, {
        texto: tr("carrito.reintentar"),
        alClick: reintentarCarga,
      });
      return;
    }

    const items = estadoMateriales === "ok" ? window.Carrito.resolver(carrito, materiales) : [];
    const hayItems = items.length > 0;
    const disponibles = items.filter((item) => item.disponible);
    const total = window.Carrito.totalPedido(items);
    const pulsoId = idPulso;
    idPulso = null;

    lista.hidden = !hayItems;
    vacio.hidden = hayItems;
    pie.hidden = !hayItems;
    lista.replaceChildren(
      ...items.map((item) => crearLinea(item, pulsoId !== null && mismoId(pulsoId, item.catalogo_id)))
    );

    resumen.textContent = hayItems
      ? tr(articulos === 1 ? "carrito.resumenUno" : "carrito.resumenVarios", { n: articulos })
      : "";
    totalEl.textContent = formatearMonto(total);
    if (btnEnviar) btnEnviar.disabled = disponibles.length === 0;
    if (btnVaciar) btnVaciar.disabled = !hayItems;

    if (!hayItems) {
      mostrarEstado("");
    } else if (disponibles.length === 0) {
      mostrarEstado(tr("carrito.sinDisponibles"), true);
    } else {
      mostrarEstado("");
    }
    aplicarFocoPendiente();
  }

  /* ===== Carga de configuración y catálogo ===== */
  async function cargarConfig(forzar = false) {
    let cargada = null;
    if (window.SitioConfig && typeof window.SitioConfig.cargar === "function") {
      try {
        cargada = await window.SitioConfig.cargar(forzar);
      } catch (error) {
        cargada = null;
      }
    }
    config = normalizarConfig(cargada);
  }

  async function recargarTodo(forzar = false) {
    const miIntento = ++intentoCarga;
    estadoMateriales = "cargando";
    render();

    const promesaConfig = cargarConfig(forzar);
    const promesaMateriales = window.Carrito.cargarMateriales(forzar);
    await promesaConfig;
    let resultado = null;
    try {
      resultado = await promesaMateriales;
    } catch (error) {
      resultado = { ok: false, materiales: [], error };
    }
    if (miIntento !== intentoCarga) return;

    if (resultado && resultado.ok) {
      materiales = Array.isArray(resultado.materiales) ? resultado.materiales : [];
      estadoMateriales = "ok";
    } else {
      materiales = [];
      estadoMateriales = "error";
    }
    if (selectIdioma) selectIdioma.value = idiomaActivo();
    render();
    sincronizarModal();
    if (window.CarritoUI && typeof window.CarritoUI.actualizarContadores === "function") {
      window.CarritoUI.actualizarContadores(false);
    }
  }

  /* ===== Eventos de la lista ===== */
  function idDe(nodo) {
    const fila = nodo.closest("[data-id]");
    return fila ? fila.getAttribute("data-id") : "";
  }

  function cantidadActual(id) {
    const encontrado = window.Carrito.leerCarrito().find((item) =>
      mismoId(item.catalogo_id, id)
    );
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
      try {
        window.Carrito.actualizarCantidad(id, actual + 1);
      } catch (error) {
        manejarFalloGuardado(error);
      }
    } else if (accion === "restar") {
      if (actual <= 1) return;
      focoPendiente = { tipo: "boton", accion: "restar", id };
      idPulso = id;
      try {
        window.Carrito.actualizarCantidad(id, actual - 1);
      } catch (error) {
        manejarFalloGuardado(error);
      }
    } else if (accion === "eliminar") {
      focoPendiente = { tipo: "lista" };
      try {
        window.Carrito.eliminar(id);
        anunciar(tr("carrito.eliminadoAviso"));
      } catch (error) {
        manejarFalloGuardado(error);
      }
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
    try {
      window.Carrito.actualizarCantidad(id, limitado);
    } catch (error) {
      manejarFalloGuardado(error);
    }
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
      try {
        window.Carrito.vaciar();
        anunciar(tr("carrito.vaciadoAviso"));
      } catch (error) {
        manejarFalloGuardado(error);
      }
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
    if (estadoMateriales !== "ok") return null;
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
    const resumenTexto = window.Carrito.resumenPedido(
      items,
      pedido,
      configResumen(),
      clienteConfirmado
    );

    const smsOk = Boolean(Sitio && Sitio.esTelefono(config.telefono_sms));
    /* Abre la app de mensajes del teléfono con el resumen listo para enviar al número del negocio. */
    const smsUrl = smsOk && typeof Sitio.construirSmsUrl === "function"
      ? Sitio.construirSmsUrl(config.telefono_sms, resumenTexto, esDispositivoIOS())
      : "";
    prepararOpcion(btnSms, avisoSms, smsOk && Boolean(smsUrl), smsUrl, tr("modal.smsNoDisponible"));

    const whatsappDigitos =
      Sitio && typeof Sitio.whatsappEnlace === "function" ? Sitio.whatsappEnlace(config.whatsapp) : "";
    const whatsappOk = Boolean(whatsappDigitos);
    const whatsappUrl = whatsappOk
      ? `https://wa.me/${whatsappDigitos}?text=${encodeURIComponent(resumenTexto)}`
      : "";
    prepararOpcion(btnWhatsapp, avisoWhatsapp, whatsappOk, whatsappUrl, tr("modal.whatsappNoDisponible"));
  }

  function actualizarBotonPdf(items) {
    const pdfOk = Boolean(window.PdfOrden) && Array.isArray(items) && items.length > 0;
    if (btnPdf) btnPdf.disabled = !pdfOk;
    if (avisoPdf) {
      avisoPdf.textContent = pdfOk ? "" : tr("modal.pdfNoDisponible");
      avisoPdf.hidden = pdfOk;
    }
  }

  function pintarResumenCliente() {
    if (!resumenClienteEl) return;
    const lineas = [];
    if (clienteConfirmado.nombre) {
      lineas.push(`👤 ${tr("modal.clienteNombre", { nombre: clienteConfirmado.nombre })}`);
    }
    if (clienteConfirmado.direccion) {
      lineas.push(`📍 ${tr("modal.clienteDireccion", { direccion: clienteConfirmado.direccion })}`);
    }
    resumenClienteEl.textContent = lineas.join("\n");
    resumenClienteEl.hidden = lineas.length === 0;
  }

  function mostrarPasoModal(paso, datosPrefill) {
    const enDatos = paso !== "envio";
    pasoModal = enDatos ? "datos" : "envio";
    if (pasoDatos) pasoDatos.hidden = !enDatos;
    if (pasoEnvio) pasoEnvio.hidden = enDatos;
    if (tituloDatos) tituloDatos.hidden = !enDatos;
    if (tituloEnvio) tituloEnvio.hidden = enDatos;
    if (modal) {
      modal.setAttribute(
        "aria-describedby",
        enDatos ? "pedido-descripcion-datos" : "pedido-descripcion"
      );
    }
    if (enDatos) {
      if (datosPrefill) {
        if (inputNombre) inputNombre.value = datosPrefill.nombre || "";
        if (inputDireccion) inputDireccion.value = datosPrefill.direccion || "";
      }
      try {
        (inputNombre || modal).focus();
      } catch (error) {
        /* sin foco disponible */
      }
      return;
    }
    pintarResumenCliente();
    const opciones = Array.from(
      modal.querySelectorAll(".modal-opciones button:not([disabled])")
    );
    try {
      (opciones[0] || modal).focus();
    } catch (error) {
      /* sin foco disponible */
    }
  }

  function confirmarDatosEnvio() {
    const datos = datosPedidoActual();
    if (!datos) {
      cerrarModal(false);
      return false;
    }
    configurarOpcionesEnvio(datos.items, datos.pedido);
    actualizarBotonPdf(datos.items);
    return true;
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

    clienteConfirmado = { ...clientePedido };
    if (folioEl) folioEl.textContent = pedido.folio;
    if (fechaEl) fechaEl.textContent = window.Carrito.formatearFecha(pedido.fecha, configResumen().idioma);
    if (totalModalEl) totalModalEl.textContent = formatearMonto(total);
    if (selectIdioma) selectIdioma.value = idiomaActivo();

    configurarOpcionesEnvio(items, pedido);
    actualizarBotonPdf(items);

    ultimoFocoModal =
      document.activeElement && document.activeElement !== document.body
        ? document.activeElement
        : btnEnviar;
    fondo.hidden = false;
    modal.hidden = false;
    document.documentElement.classList.add("modal-abierto");
    document.body.classList.add("modal-abierto");

    mostrarPasoModal("datos", clientePedido);
  }

  /* Refresca el modal abierto cuando el carrito cambia (misma pestaña u otra). */
  function sincronizarModal() {
    if (modal.hidden || cerrandoModal) return;
    if (estadoMateriales !== "ok") {
      cerrarModal(false);
      return;
    }
    const datos = datosPedidoActual();
    if (!datos) {
      cerrarModal(false);
      return;
    }
    const { items, pedido, total } = datos;
    if (folioEl) folioEl.textContent = pedido.folio;
    if (fechaEl) fechaEl.textContent = window.Carrito.formatearFecha(pedido.fecha, configResumen().idioma);
    if (totalModalEl) totalModalEl.textContent = formatearMonto(total);
    configurarOpcionesEnvio(items, pedido);
    actualizarBotonPdf(items);
    pintarResumenCliente();
  }

  function cerrarModal(devolverFoco = true) {
    if (modal.hidden || cerrandoModal) return;
    cerrandoModal = false;
    if (temporizadorCierre) {
      window.clearTimeout(temporizadorCierre);
      temporizadorCierre = null;
    }
    pasoModal = "datos";
    clienteConfirmado = { nombre: "", direccion: "" };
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

  if (formDatos) {
    formDatos.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const datos = {
        nombre: normalizarDatoCliente(inputNombre && inputNombre.value, MAX_NOMBRE_CLIENTE),
        direccion: normalizarDatoCliente(
          inputDireccion && inputDireccion.value,
          MAX_DIRECCION_CLIENTE
        ),
      };
      clientePedido = { ...datos };
      clienteConfirmado = { ...datos };
      guardarClientePedido(clientePedido);
      if (inputNombre) inputNombre.value = datos.nombre;
      if (inputDireccion) inputDireccion.value = datos.direccion;
      if (confirmarDatosEnvio()) mostrarPasoModal("envio");
    });
  }

  if (btnSinNombre) {
    btnSinNombre.addEventListener("click", () => {
      clienteConfirmado = { nombre: "", direccion: "" };
      if (confirmarDatosEnvio()) mostrarPasoModal("envio");
    });
  }

  if (btnCambiarDatos) {
    btnCambiarDatos.addEventListener("click", () => {
      mostrarPasoModal("datos", clienteConfirmado);
    });
  }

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
    const dentro = Boolean(activo && modal.contains(activo));
    if (!dentro) {
      evento.preventDefault();
      (evento.shiftKey ? ultimo : primero).focus();
      return;
    }
    if (evento.shiftKey && (activo === primero || activo === modal)) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && (activo === ultimo || activo === modal)) {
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
      const url = btnWhatsapp.dataset.url;
      let ventana = null;
      try {
        ventana = window.open(url, "_blank");
        if (ventana) {
          try {
            ventana.opener = null;
          } catch (error) {
            /* sin acceso a opener */
          }
        }
      } catch (error) {
        ventana = null;
      }
      if (!ventana) {
        /* Ventana bloqueada: se usa la misma pestaña como respaldo. */
        anunciar(tr("modal.whatsappSinVentana"));
        window.location.href = url;
      }
    });
  }

  if (btnPdf) {
    btnPdf.addEventListener("click", () => {
      if (btnPdf.disabled) return;
      if (!window.PdfOrden) {
        actualizarBotonPdf([]);
        anunciar(tr("modal.pdfNoDisponible"));
        return;
      }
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
          catalogo_unidad: item.catalogo_unidad,
          cantidad: item.cantidad,
          precioUnitario: item.precioUnitario,
          totalLinea: item.totalLinea,
        })),
        total: datos.total,
        cliente: { ...clienteConfirmado },
      });
      anunciar(tr("carrito.descargandoPdf"));
    });
  }

  /* ===== Arranque ===== */
  document.addEventListener("carrito:cambio", () => {
    render();
    sincronizarModal();
  });
  window.addEventListener("storage", (evento) => {
    if (!evento) return;
    if (evento.key === null || evento.key === CLAVE_CLIENTE) {
      clientePedido = leerClienteGuardado();
      if (modal.hidden === false && pasoModal === "datos") {
        if (inputNombre) inputNombre.value = clientePedido.nombre;
        if (inputDireccion) inputDireccion.value = clientePedido.direccion;
      }
      if (evento.key === CLAVE_CLIENTE) return;
    }
    if (evento.key !== null && evento.key !== CLAVE_CARRITO) return;
    render();
    sincronizarModal();
  });
  document.addEventListener("idioma:cambio", () => {
    if (selectIdioma) selectIdioma.value = idiomaActivo();
    render();
    sincronizarModal();
  });
  window.addEventListener("pageshow", (evento) => {
    if (!evento || !evento.persisted) return;
    recargarTodo(true);
  });

  recargarTodo(false);
})();
