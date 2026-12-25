(() => {
  "use strict";

  /* ===== Configuración del catálogo ===== */
  const DATA_URL = "data/materiales.json";
  const tr = (clave, parametros) => window.I18n.t(clave, parametros);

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

  /* ===== Estado ===== */
  let materiales = [];
  let el = null;

  function mostrarEstado(mensaje, esError = false) {
    el.estado.textContent = mensaje;
    el.estado.classList.toggle("estado--error", esError);
    el.estado.hidden = false;
  }

  function ocultarEstado() {
    el.estado.hidden = true;
    el.estado.textContent = "";
    el.estado.classList.remove("estado--error");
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

    if (visibles.length === 0) {
      mostrarEstado(tr("catalogo.vacio"));
    } else {
      ocultarEstado();
    }
  }

  async function cargarCatalogo() {
    try {
      const respuesta = await fetch(DATA_URL, { cache: "no-store" });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const datos = await respuesta.json();
      if (!Array.isArray(datos)) throw new Error("El catálogo debe ser una lista de materiales");

      materiales = datos.filter((item) => item && typeof item === "object");
      aplicarFiltros();
    } catch (error) {
      console.error("No se pudo cargar el catálogo:", error);
      el.contador.textContent = "";
      el.grid.replaceChildren();
      mostrarEstado(tr("catalogo.error"), true);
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
    if (!el.grid) return;

    el.buscar.addEventListener("input", aplicarFiltros);
    el.buscador.addEventListener("submit", buscarYcerrarTeclado);

    /* El idioma cambia los textos de interfaz; el contenido de producto se conserva. */
    document.addEventListener("idioma:cambio", () => {
      if (materiales.length) aplicarFiltros();
    });

    cargarCatalogo();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
