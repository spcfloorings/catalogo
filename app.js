(() => {
  "use strict";

  /* ===== Configuración del catálogo ===== */
  const DATA_URL = "data/materiales.json";
  const TIEMPO_CARGA_MS = 11000;

  /* Respaldo local de textos (español) si i18n.js no cargó o falla. */
  const RESPALDO = {
    "catalogo.sinImagen": "Sin imagen",
    "catalogo.sinId": "Sin ID",
    "catalogo.sinNombre": "Material sin nombre",
    "catalogo.verDetalleAria": "ID {id}, {nombre}{categoria}. Ver detalle.",
    "catalogo.imgAlt": "ID {id} — {nombre}",
    "catalogo.idTexto": "ID: {id}",
    "catalogo.contador": "{visibles} de {total} materiales",
    "catalogo.vacio":
      "No se encontraron materiales. Prueba con otro ID, nombre, categoría, descripción, unidad o precio.",
    "catalogo.catalogoVacio": "El catálogo aún no tiene materiales disponibles.",
    "catalogo.cargando": "Cargando catálogo…",
    "catalogo.error": "No se pudo cargar el catálogo. Revisa tu conexión y recarga la página.",
    "catalogo.reintentar": "Reintentar",
  };

  function interpolar(texto, parametros) {
    if (!parametros || typeof parametros !== "object") return texto;
    let salida = texto;
    for (const nombre of Object.keys(parametros)) {
      salida = salida.split(`{${nombre}}`).join(String(parametros[nombre] ?? ""));
    }
    return salida;
  }

  function tr(clave, parametros) {
    try {
      if (window.I18n && typeof window.I18n.t === "function") {
        const valor = window.I18n.t(clave, parametros);
        if (typeof valor === "string" && valor && valor !== clave) return valor;
      }
    } catch (error) {
      /* sin i18n: se usa el respaldo local */
    }
    const base = Object.prototype.hasOwnProperty.call(RESPALDO, clave) ? RESPALDO[clave] : clave;
    return interpolar(base, parametros);
  }

  const normalizar = (texto) =>
    String(texto ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  function textoLimpio(valor) {
    if (typeof valor === "string") return valor.trim();
    if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
    return "";
  }

  /* ===== Campos públicos del producto (esquema catalogo_*) ===== */
  const idMaterial = (material) => textoLimpio(material?.catalogo_id);
  const nombreMaterial = (material) => textoLimpio(material?.catalogo_nombre);
  const categoriaMaterial = (material) => textoLimpio(material?.catalogo_categoria);
  const descripcionMaterial = (material) => textoLimpio(material?.catalogo_descripcion);
  const unidadMaterial = (material) => textoLimpio(material?.catalogo_unidad);
  const precioMaterial = (material) => textoLimpio(material?.catalogo_precio);
  const imagenMaterial = (material) => textoLimpio(material?.img);

  /* Texto de búsqueda normalizado (sin acentos ni mayúsculas) por material. */
  const cacheBusqueda = new WeakMap();
  function textoBusqueda(material) {
    if (cacheBusqueda.has(material)) return cacheBusqueda.get(material);
    const texto = [
      idMaterial(material),
      nombreMaterial(material),
      categoriaMaterial(material),
      descripcionMaterial(material),
      unidadMaterial(material),
      precioMaterial(material),
    ]
      .map(normalizar)
      .join(" ");
    cacheBusqueda.set(material, texto);
    return texto;
  }

  /* ===== Estado: cargando | ok | error ===== */
  let estadoCarga = "cargando";
  let materiales = [];
  let el = null;
  let controladorCarga = null;
  let intentoCarga = 0;

  function mostrarEstado(mensaje, esError = false, accion = null) {
    el.estado.replaceChildren();
    el.estado.classList.toggle("estado--error", esError);
    const texto = document.createElement("span");
    texto.textContent = mensaje;
    el.estado.append(texto);
    if (accion && accion.texto && typeof accion.alClick === "function") {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "btn btn--secundario";
      boton.textContent = accion.texto;
      boton.style.marginTop = "10px";
      boton.addEventListener("click", accion.alClick);
      el.estado.append(boton);
    }
    el.estado.hidden = false;
  }

  function ocultarEstado() {
    el.estado.hidden = true;
    el.estado.replaceChildren();
    el.estado.textContent = "";
    el.estado.classList.remove("estado--error");
  }

  function mostrarCargando() {
    el.grid.replaceChildren();
    el.contador.textContent = "";
    mostrarEstado(tr("catalogo.cargando"));
  }

  function mostrarErrorCarga() {
    el.grid.replaceChildren();
    el.contador.textContent = "";
    mostrarEstado(tr("catalogo.error"), true, {
      texto: tr("catalogo.reintentar"),
      alClick: cargarCatalogo,
    });
  }

  /* Ícono decorativo (sin texto ni precio): etiqueta de material en SVG inline. */
  function crearIconoCatalogo() {
    const contenedor = document.createElement("span");
    contenedor.className = "tarjeta-icono";
    contenedor.setAttribute("aria-hidden", "true");
    contenedor.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
      '<path d="M20.5 13.2l-7.3 7.3a1.5 1.5 0 0 1-2.12 0L4 13.4V4h9.4l7.1 7.1a1.5 1.5 0 0 1 0 2.1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="8.4" cy="8.4" r="1.35" fill="currentColor"/>' +
      "</svg>";
    return contenedor;
  }

  function crearSinImagen() {
    const sinImagen = document.createElement("span");
    sinImagen.className = "tarjeta-sin-imagen";
    sinImagen.textContent = tr("catalogo.sinImagen");
    return sinImagen;
  }

  function crearTarjeta(material) {
    const idTexto = idMaterial(material);
    const nombreTexto = nombreMaterial(material);
    const categoriaTexto = categoriaMaterial(material);
    const descripcionTexto = descripcionMaterial(material);
    const imgTexto = imagenMaterial(material);
    const idVisible = idTexto || tr("catalogo.sinId");
    const nombreVisible = nombreTexto || tr("catalogo.sinNombre");

    const tarjeta = document.createElement("article");
    tarjeta.className = "tarjeta";

    const enlace = document.createElement("a");
    enlace.className = "tarjeta-enlace";
    enlace.href = `material.html?id=${encodeURIComponent(idTexto)}`;
    enlace.setAttribute(
      "aria-label",
      tr("catalogo.verDetalleAria", {
        id: idVisible,
        nombre: nombreVisible,
        categoria: categoriaTexto ? `, ${categoriaTexto}` : "",
      })
    );

    const media = document.createElement("div");
    media.className = "tarjeta-media";

    if (imgTexto) {
      const imagen = document.createElement("img");
      imagen.src = imgTexto;
      imagen.alt = tr("catalogo.imgAlt", { id: idVisible, nombre: nombreVisible });
      imagen.loading = "lazy";
      imagen.decoding = "async";
      imagen.width = 800;
      imagen.height = 800;
      imagen.addEventListener("error", () => {
        imagen.remove();
        media.append(crearSinImagen());
      });
      media.append(imagen);
    } else {
      media.append(crearSinImagen());
    }

    const cuerpo = document.createElement("div");
    cuerpo.className = "tarjeta-cuerpo";

    const cabecera = document.createElement("div");
    cabecera.className = "tarjeta-cabecera";

    const id = document.createElement("p");
    id.className = "tarjeta-id";
    id.textContent = tr("catalogo.idTexto", { id: idVisible });
    cabecera.append(id, crearIconoCatalogo());

    const nombre = document.createElement("h2");
    nombre.className = "tarjeta-nombre";
    nombre.textContent = nombreVisible;

    cuerpo.append(cabecera, nombre);

    if (categoriaTexto) {
      const categoria = document.createElement("p");
      categoria.className = "tarjeta-categoria";
      categoria.textContent = categoriaTexto;
      cuerpo.append(categoria);
    }

    if (descripcionTexto) {
      const descripcion = document.createElement("p");
      descripcion.className = "tarjeta-descripcion";
      descripcion.textContent = descripcionTexto;
      cuerpo.append(descripcion);
    }

    enlace.append(media, cuerpo);
    tarjeta.append(enlace);

    if (window.CarritoUI && idTexto) {
      const acciones = document.createElement("div");
      acciones.className = "tarjeta-acciones";
      acciones.append(window.CarritoUI.crearBotonAgregar(material));
      tarjeta.append(acciones);
    }
    return tarjeta;
  }

  function aplicarFiltros() {
    if (!el) return;
    if (estadoCarga === "error") {
      mostrarErrorCarga();
      return;
    }
    if (estadoCarga !== "ok") return;

    const terminos = normalizar(el.buscar.value).split(/\s+/).filter(Boolean);

    const visibles = terminos.length
      ? materiales.filter((material) => {
          const texto = textoBusqueda(material);
          return terminos.every((termino) => texto.includes(termino));
        })
      : materiales.slice();

    el.grid.replaceChildren(...visibles.map(crearTarjeta));
    el.contador.textContent = tr("catalogo.contador", {
      visibles: visibles.length,
      total: materiales.length,
    });

    if (materiales.length === 0) {
      /* Catálogo realmente vacío: no sugerir "prueba otro ID". */
      mostrarEstado(tr("catalogo.catalogoVacio"));
    } else if (visibles.length === 0) {
      mostrarEstado(tr("catalogo.vacio"));
    } else {
      ocultarEstado();
    }
  }

  async function cargarCatalogo() {
    if (!el) return;
    const miIntento = ++intentoCarga;
    if (controladorCarga) {
      try {
        controladorCarga.abort();
      } catch (error) {
        /* nada que abortar */
      }
    }
    const controlador = typeof AbortController === "function" ? new AbortController() : null;
    controladorCarga = controlador;
    let temporizador = null;
    if (controlador) {
      temporizador = window.setTimeout(() => {
        try {
          controlador.abort();
        } catch (error) {
          /* ya abortado */
        }
      }, TIEMPO_CARGA_MS);
    }

    estadoCarga = "cargando";
    materiales = [];
    mostrarCargando();

    try {
      const respuesta = await fetch(DATA_URL, {
        cache: "no-store",
        signal: controlador ? controlador.signal : undefined,
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const datos = await respuesta.json();
      if (miIntento !== intentoCarga) return;
      if (!Array.isArray(datos)) throw new Error("El catálogo debe ser una lista de materiales");

      materiales = datos.filter((item) => item && typeof item === "object");
      estadoCarga = "ok";
      aplicarFiltros();
    } catch (error) {
      if (miIntento !== intentoCarga) return;
      console.error("No se pudo cargar el catálogo:", error);
      estadoCarga = "error";
      materiales = [];
      mostrarErrorCarga();
    } finally {
      if (temporizador) window.clearTimeout(temporizador);
      if (controladorCarga === controlador) controladorCarga = null;
    }
  }

  function buscarYcerrarTeclado(evento) {
    if (evento) evento.preventDefault();
    aplicarFiltros();
    el.buscar.blur();
  }

  function iniciar() {
    el = {
      buscador: document.getElementById("buscador"),
      buscar: document.getElementById("buscar"),
      contador: document.getElementById("contador"),
      estado: document.getElementById("estado"),
      grid: document.getElementById("grid"),
    };
    if (!el.grid || !el.estado || !el.buscar || !el.buscador) return;

    el.buscar.addEventListener("input", aplicarFiltros);
    el.buscador.addEventListener("submit", buscarYcerrarTeclado);

    /* El idioma cambia los textos de interfaz; el contenido de producto se conserva. */
    document.addEventListener("idioma:cambio", () => {
      if (estadoCarga === "ok") aplicarFiltros();
      else if (estadoCarga === "error") mostrarErrorCarga();
      else mostrarCargando();
    });

    cargarCatalogo();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
