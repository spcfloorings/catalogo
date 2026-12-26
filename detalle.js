(() => {
  "use strict";

  /* ===== Configuración ===== */
  const DATA_URL = "data/materiales.json";
  const TIEMPO_CARGA_MS = 11000;
  const CONFIG_DEFECTO = { moneda: "USD", idioma: "es-US", whatsapp: "", correo_contacto: "" };
  let configSitio = { ...CONFIG_DEFECTO };

  /* Respaldo local de textos (español) si i18n.js no cargó o falla. */
  const RESPALDO = {
    "titulo.detalle": "Lista de material — {nombre}",
    "titulo.detalleSinId": "Lista de material — Material no encontrado",
    "titulo.detalleError": "Lista de material — Error de carga",
    "catalogo.sinId": "Sin ID",
    "catalogo.idTexto": "ID: {id}",
    "detalle.cargando": "Cargando material…",
    "detalle.reintentar": "Reintentar",
    "detalle.precioNoDisponible": "Precio no disponible",
    "detalle.precioEtiqueta": "Precio por unidad",
    "detalle.volverCatalogo": "Volver al catálogo",
    "detalle.noEncontradoTitulo": "Material no encontrado",
    "detalle.sinIdMensaje": "La dirección no incluye un ID. Elige un material desde el catálogo.",
    "detalle.noExisteMensaje":
      "No existe un material con el ID «{id}». Revisa el enlace o vuelve al catálogo.",
    "detalle.errorTitulo": "No se pudo cargar el material",
    "detalle.errorMensaje": "Revisa tu conexión y recarga la página para intentarlo de nuevo.",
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
    "detalle.consultaMensaje": "Hola, quiero información sobre el material con ID {id}.",
    "detalle.consultaAsunto": "Consulta sobre el material con ID {id}",
    "detalle.etiquetaMaterial": "Material",
    "detalle.etiquetaId": "ID {id}",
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

  /*
   * Botón de consulta (opcional):
   * - whatsapp: solo dígitos con lada de país. Ej.: "5215512345678".
   * - correo: dirección de correo. Ej.: "ventas@tudominio.com".
   * La configuración del sitio (data/site-config.json) es la fuente normal:
   * whatsapp primero y, si no es válido, correo_contacto. Estas constantes
   * quedan solo como override manual si estuvieran definidas.
   */
  const CONSULTA = {
    whatsapp: "",
    correo: "",
  };

  function formatearMonto(valor) {
    if (typeof valor !== "number" && typeof valor !== "string") return "—";
    if (typeof valor === "string" && !valor.trim()) return "—";
    if (!Number.isFinite(Number(valor))) return "—";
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
    if (typeof crudo !== "number" && typeof crudo !== "string") return null;
    if (typeof crudo === "string" && !crudo.trim()) return null;
    const valor = Number(crudo);
    return Number.isFinite(valor) && valor >= 0 ? valor : null;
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

  function crearAviso({ icono = "?", titulo, mensaje, esError = false, textoAccion, alAccion }) {
    const caja = crear("div", `aviso${esError ? " aviso--error" : ""}`);
    caja.append(crear("span", "aviso-icono", icono));
    caja.append(crear("h1", "aviso-titulo", titulo));
    caja.append(crear("p", "aviso-texto", mensaje));
    if (typeof alAccion === "function" && textoAccion) {
      const reintentar = crear("button", "btn btn--secundario", textoAccion);
      reintentar.type = "button";
      reintentar.addEventListener("click", alAccion);
      caja.append(reintentar);
    }
    caja.append(crearBotonVolver());
    return caja;
  }

  function mostrarAviso(contenedor, opciones) {
    contenedor.className = "detalle detalle--aviso";
    contenedor.replaceChildren(crearAviso(opciones));
  }

  /* WhatsApp válido como solo dígitos (10–15) listos para wa.me; "" si no sirve. */
  function numeroWhatsappValido(valor) {
    const Sitio = window.SitioConfig;
    if (Sitio && typeof Sitio.whatsappEnlace === "function") return Sitio.whatsappEnlace(valor);
    const digitos = textoLimpio(valor).replace(/\D+/g, "");
    if (digitos.length === 10) return "1" + digitos;
    if (digitos.length === 11 && digitos.startsWith("1")) return digitos;
    return digitos.length >= 11 && digitos.length <= 15 ? digitos : "";
  }

  function correoValido(valor) {
    const Sitio = window.SitioConfig;
    if (Sitio && typeof Sitio.esCorreo === "function") return Sitio.esCorreo(valor);
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(textoLimpio(valor));
  }

  function crearBotonConsulta(material) {
    const idTexto = idMaterial(material) || tr("catalogo.sinId");
    const mensaje = tr("detalle.consultaMensaje", { id: idTexto });

    const whatsapp =
      numeroWhatsappValido(CONSULTA.whatsapp) ||
      numeroWhatsappValido(configSitio.whatsapp);
    if (whatsapp) {
      const enlace = crear("a", "btn btn--consulta", tr("detalle.consultarWhatsapp"));
      enlace.href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`;
      enlace.target = "_blank";
      enlace.rel = "noopener";
      return enlace;
    }

    const correo = correoValido(CONSULTA.correo)
      ? textoLimpio(CONSULTA.correo)
      : correoValido(configSitio.correo_contacto)
        ? textoLimpio(configSitio.correo_contacto)
        : "";
    if (correo) {
      const asunto = tr("detalle.consultaAsunto", { id: idTexto });
      const enlace = crear("a", "btn btn--consulta", tr("detalle.consultarCorreo"));
      enlace.href = `mailto:${correo}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(mensaje)}`;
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
  /* Estado que sobrevive a los repintados (cambio de idioma): imagen activa y fallidas. */
  let galeriaEstado = { activo: 0, fallidas: new Set() };

  function primeraRuta(...valores) {
    for (const valor of valores) {
      const texto = textoLimpio(valor);
      if (texto) return texto;
    }
    return "";
  }

  /* Rutas visibles y ordenadas: `imagenes` (nuevo) y, si falta, `img` (miniatura). */
  function rutasImagenes(material) {
    const rutas = [];
    const agregar = (valor) => {
      let ruta = "";
      if (typeof valor === "string") {
        ruta = valor.trim();
      } else if (valor && typeof valor === "object") {
        if (valor.mostrar === false || valor.mostrar === 0) return;
        /* Ignora cadenas vacías: `"" ?? valor.url` no debe ganar. */
        ruta = primeraRuta(valor.ruta, valor.url, valor.src, valor.archivo, valor.archivo_local);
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

    const estado = galeriaEstado;
    if (!(estado.fallidas instanceof Set)) estado.fallidas = new Set();
    const total = rutas.length;
    let activo = Number.isInteger(estado.activo) && estado.activo >= 0 && estado.activo < total
      ? estado.activo
      : 0;
    estado.activo = activo;
    const botones = [];

    const etiquetaPrincipal = (indice) =>
      total > 1 ? tr("detalle.imgAlt", { etiqueta, n: indice + 1, total }) : etiqueta;

    function marcarBotonFallo(indice) {
      const boton = botones[indice];
      if (!boton) return;
      boton.disabled = true;
      boton.classList.add("galeria-mini--fallo");
      boton.setAttribute("aria-label", tr("detalle.imagenNoDisponibleAria", { n: indice + 1 }));
      const mini = boton.querySelector("img");
      if (mini) mini.hidden = true;
      const fallo = boton.querySelector(".galeria-mini-fallo");
      if (fallo) fallo.hidden = false;
    }

    const principal = crear("div", "galeria-principal");
    const imagen = document.createElement("img");
    imagen.className = "galeria-imagen";
    imagen.alt = etiquetaPrincipal(activo);
    imagen.width = 800;
    imagen.height = 800;
    imagen.decoding = "async";
    let rutaVisible = rutas[activo];

    const marcador = crear("span", "detalle-sin-imagen", tr("detalle.imagenNoDisponible"));
    marcador.hidden = true;

    function mostrarImagen(indice) {
      const ruta = rutas[indice];
      rutaVisible = ruta;
      imagen.alt = etiquetaPrincipal(indice);
      if (estado.fallidas.has(ruta)) {
        imagen.hidden = true;
        marcador.hidden = false;
        return;
      }
      marcador.hidden = true;
      imagen.hidden = false;
      imagen.src = ruta;
    }

    imagen.addEventListener("error", () => {
      if (rutaVisible) estado.fallidas.add(rutaVisible);
      imagen.hidden = true;
      marcador.hidden = false;
      const indiceFallido = rutas.indexOf(rutaVisible);
      if (indiceFallido >= 0) marcarBotonFallo(indiceFallido);
    });
    imagen.addEventListener("load", () => {
      if (rutaVisible && estado.fallidas.has(rutaVisible)) return;
      marcador.hidden = true;
      imagen.hidden = false;
    });

    if (estado.fallidas.has(rutas[activo])) {
      imagen.hidden = true;
      marcador.hidden = false;
    } else {
      imagen.src = rutas[activo];
    }

    principal.append(imagen, marcador);
    media.append(principal);

    if (total > 1) {
      const tira = crear("div", "galeria-miniaturas");
      tira.setAttribute("role", "group");
      tira.setAttribute("aria-label", tr("detalle.miniaturasAria", { etiqueta }));

      const seleccionar = (indice, enfocar = false) => {
        if (indice < 0 || indice >= botones.length) return;
        const boton = botones[indice];
        if (!boton || boton.disabled) return;
        activo = indice;
        estado.activo = indice;
        botones.forEach((b, i) => b.setAttribute("aria-pressed", i === activo ? "true" : "false"));
        mostrarImagen(indice);
        if (enfocar && boton) boton.focus();
      };

      rutas.forEach((ruta, indice) => {
        const boton = crear("button", "galeria-mini");
        boton.type = "button";
        boton.setAttribute("aria-pressed", indice === activo ? "true" : "false");
        boton.setAttribute("aria-label", tr("detalle.verImagenAria", { n: indice + 1, total }));
        boton.title = tr("detalle.imagenTitulo", { n: indice + 1 });

        const mini = document.createElement("img");
        mini.alt = "";
        mini.width = 96;
        mini.height = 96;
        mini.loading = "lazy";
        mini.decoding = "async";

        const fallo = crear("span", "galeria-mini-fallo", tr("detalle.sinImagenMini"));
        fallo.hidden = true;

        boton.append(mini, fallo);
        boton.addEventListener("click", () => seleccionar(indice));
        botones.push(boton);

        if (estado.fallidas.has(ruta)) {
          mini.hidden = true;
          fallo.hidden = false;
          boton.disabled = true;
          boton.classList.add("galeria-mini--fallo");
          boton.setAttribute("aria-label", tr("detalle.imagenNoDisponibleAria", { n: indice + 1 }));
        } else {
          mini.addEventListener("error", () => {
            estado.fallidas.add(ruta);
            marcarBotonFallo(indice);
            if (indice === activo) {
              imagen.hidden = true;
              marcador.hidden = false;
            }
          });
          mini.src = ruta;
        }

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
  let intentoInicio = 0;

  function campoConfig(valor, defecto = "") {
    if (typeof valor === "string") return valor.trim() || defecto;
    if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
    return defecto;
  }

  function normalizarConfigSitio(cargada) {
    const d = cargada && typeof cargada === "object" && !Array.isArray(cargada) ? cargada : {};
    return {
      moneda: campoConfig(d.moneda, CONFIG_DEFECTO.moneda).toUpperCase(),
      idioma: campoConfig(d.idioma, CONFIG_DEFECTO.idioma),
      whatsapp: campoConfig(d.whatsapp),
      correo_contacto: campoConfig(d.correo_contacto),
    };
  }

  function mostrarCargando(contenedor) {
    contenedor.className = "detalle";
    contenedor.replaceChildren(crear("p", "cargando", tr("detalle.cargando")));
  }

  function pedirJson(url, ms) {
    const controlador = typeof AbortController === "function" ? new AbortController() : null;
    let temporizador = null;
    if (controlador) {
      temporizador = window.setTimeout(() => {
        try {
          controlador.abort();
        } catch (error) {
          /* ya abortado */
        }
      }, ms);
    }
    return fetch(url, {
      cache: "no-store",
      signal: controlador ? controlador.signal : undefined,
    })
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        return respuesta.json();
      })
      .finally(() => {
        if (temporizador) window.clearTimeout(temporizador);
      });
  }

  async function iniciar() {
    const contenedor = document.getElementById("detalle");
    if (!contenedor) return;
    const miIntento = ++intentoInicio;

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

    mostrarCargando(contenedor);
    repintar = () => mostrarCargando(contenedor);

    /* Lanza ambas cargas en paralelo; cada una con su propio timeout. */
    const pedirMateriales = pedirJson(DATA_URL, TIEMPO_CARGA_MS).then(
      (datos) => ({ ok: true, datos }),
      (error) => ({ ok: false, error })
    );

    try {
      if (window.SitioConfig && typeof window.SitioConfig.cargar === "function") {
        const cargada = await window.SitioConfig.cargar();
        if (miIntento !== intentoInicio) return;
        configSitio = normalizarConfigSitio(cargada);
      } else {
        configSitio = { ...CONFIG_DEFECTO };
      }
    } catch (error) {
      if (miIntento !== intentoInicio) return;
      configSitio = { ...CONFIG_DEFECTO };
    }

    const resultado = await pedirMateriales;
    if (miIntento !== intentoInicio) return;

    const mostrarError = (error) => {
      console.error("No se pudo cargar el material:", error);
      repintar = () => {
        document.title = tr("titulo.detalleError");
        mostrarAviso(contenedor, {
          icono: "!",
          titulo: tr("detalle.errorTitulo"),
          mensaje: tr("detalle.errorMensaje"),
          esError: true,
          textoAccion: tr("detalle.reintentar"),
          alAccion: () => {
            iniciar();
          },
        });
      };
      repintar();
    };

    if (!resultado.ok) {
      mostrarError(resultado.error);
      return;
    }
    const datos = resultado.datos;
    if (!Array.isArray(datos)) {
      mostrarError(new Error("El catálogo debe ser una lista de materiales"));
      return;
    }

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

    galeriaEstado = { activo: 0, fallidas: new Set() };
    repintar = () => renderizarDetalle(contenedor, material);
    repintar();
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
