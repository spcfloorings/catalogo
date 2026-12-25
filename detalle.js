(() => {
  "use strict";

  /* ===== Configuración ===== */
  const DATA_URL = "data/materiales.json";
  const CONFIG_DEFECTO = { moneda: "USD", idioma: "es-US" };
  let configSitio = { ...CONFIG_DEFECTO };
  const tr = (clave, parametros) => window.I18n.t(clave, parametros);

  /*
   * Botón de consulta (opcional):
   * - whatsapp: solo dígitos con lada de país. Ej.: "5215512345678".
   * - correo: dirección de correo. Ej.: "ventas@tudominio.com".
   * Se usa WhatsApp si está configurado; si no, correo. Si ambos están vacíos, el botón no se muestra.
   */
  const CONSULTA = {
    whatsapp: "",
    correo: "",
  };

  function formatearMonto(valor) {
    if (window.SitioConfig && typeof window.SitioConfig.formatearMonto === "function") {
      try {
        return window.SitioConfig.formatearMonto(valor, configSitio);
      } catch (error) {
        /* Se usa el respaldo USD de abajo. */
      }
    }
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return "—";
    try {
      return new Intl.NumberFormat(CONFIG_DEFECTO.idioma, {
        style: "currency",
        currency: CONFIG_DEFECTO.moneda,
      }).format(numero);
    } catch (error) {
      return `$${numero.toFixed(2)}`;
    }
  }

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

  function precioNumerico(material) {
    const crudo = material?.catalogo_precio;
    if (crudo === null || crudo === undefined || crudo === "") return null;
    const valor = Number(crudo);
    return Number.isFinite(valor) ? valor : null;
  }

  /* Precio visible en la ficha: "$1.29 / SF" o "Precio no disponible". */
  function formatearPrecio(material) {
    const precio = precioNumerico(material);
    if (precio === null) return tr("detalle.precioNoDisponible");
    const base = formatearMonto(precio);
    const unidad = unidadMaterial(material);
    return unidad ? `${base} / ${unidad}` : base;
  }

  function crear(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined && texto !== null) nodo.textContent = texto;
    return nodo;
  }

  function crearBotonVolver() {
    const enlace = crear("a", "btn btn--primario", tr("detalle.volverCatalogo"));
    enlace.href = "index.html";
    return enlace;
  }

  function crearAviso({ icono = "?", titulo, mensaje, esError = false }) {
    const caja = crear("div", `aviso${esError ? " aviso--error" : ""}`);
    caja.append(crear("span", "aviso-icono", icono));
    caja.append(crear("h1", "aviso-titulo", titulo));
    caja.append(crear("p", "aviso-texto", mensaje));
    caja.append(crearBotonVolver());
    return caja;
  }

  function mostrarAviso(contenedor, opciones) {
    contenedor.className = "detalle detalle--aviso";
    contenedor.replaceChildren(crearAviso(opciones));
  }

  function crearBotonConsulta(material) {
    const idTexto = idMaterial(material) || tr("catalogo.sinId");
    const mensaje = tr("detalle.consultaMensaje", { id: idTexto });

    if (CONSULTA.whatsapp) {
      const numero = CONSULTA.whatsapp.replace(/\D/g, "");
      const enlace = crear("a", "btn btn--consulta", tr("detalle.consultarWhatsapp"));
      enlace.href = `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
      enlace.target = "_blank";
      enlace.rel = "noopener";
      return enlace;
    }

    if (CONSULTA.correo) {
      const asunto = tr("detalle.consultaAsunto", { id: idTexto });
      const enlace = crear("a", "btn btn--consulta", tr("detalle.consultarCorreo"));
      enlace.href = `mailto:${CONSULTA.correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(mensaje)}`;
      return enlace;
    }

    return null;
  }

  /* Etiqueta base para alt y aria-label: nombre (ID …) con tolerancia a ausencias. */
  function etiquetaMaterial(material) {
    const id = idMaterial(material);
    const nombre = nombreMaterial(material);
    if (nombre && id) return `${nombre} (${tr("detalle.etiquetaId", { id })})`;
    if (nombre) return nombre;
    if (id) return tr("detalle.etiquetaId", { id });
    return tr("detalle.etiquetaMaterial");
  }

  /* ===== Galería de imágenes ===== */

  /* Rutas visibles y ordenadas: `imagenes` (nuevo) y, si falta, `img` (miniatura). */
  function rutasImagenes(material) {
    const rutas = [];
    const agregar = (valor) => {
      let ruta = "";
      if (typeof valor === "string") {
        ruta = valor.trim();
      } else if (valor && typeof valor === "object") {
        if (valor.mostrar === false || valor.mostrar === 0) return;
        ruta = textoLimpio(valor.ruta ?? valor.url ?? valor.src ?? valor.archivo ?? valor.archivo_local);
      }
      if (ruta && !rutas.includes(ruta)) rutas.push(ruta);
    };
    if (Array.isArray(material?.imagenes)) material.imagenes.forEach(agregar);
    if (!rutas.length) agregar(material?.img);
    return rutas;
  }

  function crearGaleria(material, etiqueta) {
    const rutas = rutasImagenes(material);
    const media = crear("figure", "detalle-media");

    if (!rutas.length) {
      media.append(crear("span", "detalle-sin-imagen", tr("detalle.sinImagenDisponible")));
      return media;
    }

    const principal = crear("div", "galeria-principal");
    const imagen = document.createElement("img");
    imagen.className = "galeria-imagen";
    imagen.src = rutas[0];
    imagen.alt =
      rutas.length > 1
        ? tr("detalle.imgAlt", { etiqueta, n: 1, total: rutas.length })
        : etiqueta;
    imagen.width = 800;
    imagen.height = 800;
    imagen.decoding = "async";

    const marcador = crear("span", "detalle-sin-imagen", tr("detalle.imagenNoDisponible"));
    marcador.hidden = true;

    imagen.addEventListener("error", () => {
      imagen.hidden = true;
      marcador.hidden = false;
    });
    imagen.addEventListener("load", () => {
      marcador.hidden = true;
      imagen.hidden = false;
    });

    principal.append(imagen, marcador);
    media.append(principal);

    if (rutas.length > 1) {
      const tira = crear("div", "galeria-miniaturas");
      tira.setAttribute("role", "group");
      tira.setAttribute("aria-label", tr("detalle.miniaturasAria", { etiqueta }));
      const botones = [];
      let activo = 0;

      const seleccionar = (indice, enfocar = false) => {
        if (indice < 0 || indice >= botones.length) return;
        const boton = botones[indice];
        if (boton.disabled) return;
        activo = indice;
        botones.forEach((b, i) => b.setAttribute("aria-pressed", i === activo ? "true" : "false"));
        marcador.hidden = true;
        imagen.hidden = false;
        imagen.src = rutas[indice];
        imagen.alt = tr("detalle.imgAlt", { etiqueta, n: indice + 1, total: rutas.length });
        if (enfocar) boton.focus();
      };

      rutas.forEach((ruta, indice) => {
        const boton = crear("button", "galeria-mini");
        boton.type = "button";
        boton.setAttribute("aria-pressed", indice === 0 ? "true" : "false");
        boton.setAttribute(
          "aria-label",
          tr("detalle.verImagenAria", { n: indice + 1, total: rutas.length })
        );
        boton.title = tr("detalle.imagenTitulo", { n: indice + 1 });

        const mini = document.createElement("img");
        mini.src = ruta;
        mini.alt = "";
        mini.width = 96;
        mini.height = 96;
        mini.loading = "lazy";
        mini.decoding = "async";

        const fallo = crear("span", "galeria-mini-fallo", tr("detalle.sinImagenMini"));
        fallo.hidden = true;
        mini.addEventListener("error", () => {
          mini.hidden = true;
          fallo.hidden = false;
          boton.classList.add("galeria-mini--fallo");
          boton.disabled = true;
          boton.setAttribute(
            "aria-label",
            tr("detalle.imagenNoDisponibleAria", { n: indice + 1 })
          );
          if (indice === activo) {
            imagen.hidden = true;
            marcador.hidden = false;
          }
        });

        boton.append(mini, fallo);
        boton.addEventListener("click", () => seleccionar(indice));
        botones.push(boton);
        tira.append(boton);
      });

      tira.addEventListener("keydown", (evento) => {
        const tecla = evento.key;
        if (tecla !== "ArrowLeft" && tecla !== "ArrowRight" && tecla !== "Home" && tecla !== "End") return;
        evento.preventDefault();
        const habilitados = botones
          .map((boton, indice) => ({ boton, indice }))
          .filter(({ boton }) => !boton.disabled);
        if (!habilitados.length) return;
        let pos = habilitados.findIndex(({ indice }) => indice === activo);
        if (pos < 0) pos = 0;
        if (tecla === "ArrowLeft") pos = (pos - 1 + habilitados.length) % habilitados.length;
        else if (tecla === "ArrowRight") pos = (pos + 1) % habilitados.length;
        else if (tecla === "Home") pos = 0;
        else if (tecla === "End") pos = habilitados.length - 1;
        seleccionar(habilitados[pos].indice, true);
      });

      media.append(tira);
    }

    return media;
  }

  /* ===== Video de YouTube (opcional) ===== */
  const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;

  /* Acepta video_url (watch?v=, youtu.be/, shorts/, embed/, live/). */
  function extraerIdYouTube(material) {
    const url = textoLimpio(material?.video_url).replace(/\s+/g, "");
    if (!url) return "";
    if (ID_YOUTUBE.test(url)) return url;
    const partes =
      /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\/([^#]*)/i.exec(url);
    if (!partes) return "";
    const host = partes[1].toLowerCase();
    const resto = partes[2];
    const ruta =
      host === "youtu.be"
        ? /^([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/i.exec(resto)
        : /^(?:watch\?(?:[^&]*&)*v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/i.exec(resto);
    return ruta ? ruta[1] : "";
  }

  function crearVideo(material, etiqueta) {
    const id = extraerIdYouTube(material);
    if (!id) return null;

    const seccion = crear("section", "detalle-video");
    const etiquetaVideo = tr("detalle.videoAria", { etiqueta });
    seccion.setAttribute("aria-label", etiquetaVideo);
    seccion.append(crear("h2", "detalle-video-titulo", tr("detalle.videoTitulo")));

    const marco = crear("div", "detalle-video-marco");
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${id}`;
    iframe.title = etiquetaVideo;
    iframe.loading = "lazy";
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    marco.append(iframe);
    seccion.append(marco);
    return seccion;
  }

  function renderizarDetalle(contenedor, material) {
    const idVisible = idMaterial(material);
    const nombreVisible = nombreMaterial(material);
    const categoria = categoriaMaterial(material);
    const descripcionTexto = descripcionMaterial(material);
    const etiqueta = etiquetaMaterial(material);
    document.title = tr("titulo.detalle", {
      nombre: nombreVisible || idVisible || tr("detalle.etiquetaMaterial"),
    });

    const media = crearGaleria(material, etiqueta);

    const info = crear("section", "detalle-info");
    info.setAttribute("aria-label", tr("detalle.infoAria", { etiqueta }));

    const etiquetas = crear("div", "detalle-etiquetas");
    if (categoria) etiquetas.append(crear("span", "chip chip--categoria", categoria));
    if (idVisible) {
      etiquetas.append(crear("span", "chip chip--id", tr("catalogo.idTexto", { id: idVisible })));
    }
    if (etiquetas.childElementCount) info.append(etiquetas);

    const titulo = crear("h1", "detalle-nombre", nombreVisible || etiqueta);

    /* Bloque de precio destacado: etiqueta + precio con unidad. */
    const bloquePrecio = crear("div", "detalle-precio-bloque");
    bloquePrecio.append(crear("span", "detalle-precio-etiqueta", tr("detalle.precioEtiqueta")));
    bloquePrecio.append(crear("p", "detalle-precio", formatearPrecio(material)));
    info.append(titulo, bloquePrecio);

    if (descripcionTexto) {
      const descripcion = crear("p", "detalle-descripcion", descripcionTexto);
      info.append(descripcion);
    }

    const video = crearVideo(material, etiqueta);
    if (video) info.append(video);

    const acciones = crear("div", "detalle-acciones");
    if (window.CarritoUI && idVisible) {
      acciones.append(window.CarritoUI.crearBotonAgregar(material));
    }
    const boton = crearBotonConsulta(material);
    if (boton) acciones.append(boton);
    if (acciones.childElementCount) info.append(acciones);

    contenedor.className = "detalle";
    contenedor.replaceChildren(media, info);
  }

  /* Permite repintar el detalle (o el aviso) al cambiar de idioma. */
  let repintar = null;

  async function iniciar() {
    const contenedor = document.getElementById("detalle");
    if (!contenedor) return;

    const parametros = new URLSearchParams(window.location.search);
    const idBuscado = (parametros.get("id") || parametros.get("sku") || "").trim();

    const avisoSinId = () => {
      document.title = tr("titulo.detalleSinId");
      mostrarAviso(contenedor, {
        icono: "?",
        titulo: tr("detalle.noEncontradoTitulo"),
        mensaje: tr("detalle.sinIdMensaje"),
      });
    };

    if (!idBuscado) {
      repintar = avisoSinId;
      repintar();
      return;
    }

    try {
      if (window.SitioConfig && typeof window.SitioConfig.cargar === "function") {
        const cargada = await window.SitioConfig.cargar();
        configSitio = {
          ...CONFIG_DEFECTO,
          ...(cargada && typeof cargada === "object" ? cargada : {}),
        };
      }
    } catch (error) {
      configSitio = { ...CONFIG_DEFECTO };
    }

    try {
      const respuesta = await fetch(DATA_URL, { cache: "no-store" });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const datos = await respuesta.json();
      if (!Array.isArray(datos)) throw new Error("El catálogo debe ser una lista de materiales");

      const buscado = idBuscado.toLowerCase();
      const material = datos.find(
        (item) => item && typeof item === "object" && idMaterial(item).toLowerCase() === buscado
      );

      if (!material) {
        repintar = () => {
          document.title = tr("titulo.detalleSinId");
          mostrarAviso(contenedor, {
            icono: "?",
            titulo: tr("detalle.noEncontradoTitulo"),
            mensaje: tr("detalle.noExisteMensaje", { id: idBuscado }),
          });
        };
        repintar();
        return;
      }

      repintar = () => renderizarDetalle(contenedor, material);
      repintar();
    } catch (error) {
      console.error("No se pudo cargar el material:", error);
      repintar = () => {
        document.title = tr("titulo.detalleError");
        mostrarAviso(contenedor, {
          icono: "!",
          titulo: tr("detalle.errorTitulo"),
          mensaje: tr("detalle.errorMensaje"),
          esError: true,
        });
      };
      repintar();
    }
  }

  document.addEventListener("idioma:cambio", () => {
    if (typeof repintar === "function") repintar();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
