/*
 * faq.js — Panel de Preguntas frecuentes (FAQ) del sitio.
 * Carga data/faq.json de forma tolerante, filtra por texto y categoría y
 * muestra las respuestas en un acordeón accesible. Las preguntas y respuestas
 * se muestran tal cual vienen del JSON (español); la interfaz usa i18n.js.
 * Sin librerías externas; el DOM se construye con createElement/textContent.
 */
(() => {
  "use strict";

  const DATA_URL = "data/faq.json";
  const TIEMPO_CARGA_MS = 11000;
  const CATEGORIA_OTROS = "Otros servicios";

  const CATEGORIAS = [
    { nombre: "Pedidos y envíos", clave: "faq.cat.pedidos" },
    { nombre: "Pisos y materiales", clave: "faq.cat.pisos" },
    { nombre: "Molduras y medidas", clave: "faq.cat.molduras" },
    { nombre: "Cálculos e instalación", clave: "faq.cat.calculos" },
    { nombre: "Pagos y ubicación", clave: "faq.cat.pagos" },
    { nombre: "Empresa y contacto", clave: "faq.cat.empresa" },
    { nombre: "Combinación de colores", clave: "faq.cat.colores" },
    { nombre: "Otros servicios", clave: "faq.cat.otros" },
  ];
  const CLAVE_CATEGORIA = new Map(CATEGORIAS.map((c) => [c.nombre, c.clave]));
  const ORDEN_CATEGORIA = new Map(CATEGORIAS.map((c, i) => [c.nombre, i]));

  const boton = document.getElementById("faq-abrir");
  const panel = document.getElementById("faq-panel");
  const fondo = document.getElementById("faq-fondo");
  const cerrarBtn = document.getElementById("faq-cerrar");
  const input = document.getElementById("faq-buscar");
  const categoriasEl = document.getElementById("faq-categorias");
  const listaEl = document.getElementById("faq-lista");
  const estadoEl = document.getElementById("faq-estado");
  if (!boton || !panel || !fondo || !cerrarBtn || !input || !categoriasEl || !listaEl || !estadoEl) {
    return;
  }

  /* ===== Textos de interfaz (i18n con respaldo en español) ===== */
  function tr(clave, defecto) {
    try {
      if (window.I18n && typeof window.I18n.t === "function") {
        const valor = window.I18n.t(clave);
        if (typeof valor === "string" && valor && valor !== clave) return valor;
      }
    } catch (error) {
      /* sin i18n: se usa el texto en español */
    }
    return defecto;
  }

  function etiquetaCategoria(nombre) {
    const clave = CLAVE_CATEGORIA.get(nombre);
    return clave ? tr(clave, nombre) : String(nombre || tr("faq.cat.otros", CATEGORIA_OTROS));
  }

  function normalizar(texto) {
    return String(texto ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ===== Estado ===== */
  let entradas = [];
  let estadoCarga = "inicial"; // inicial | cargando | ok | error
  let promesaCarga = null;
  let controladorCarga = null;
  let categoriaActiva = "*";
  let consulta = "";
  let ultimoFoco = null;
  const abiertos = new Set();

  function construirEntradas(datos) {
    if (!Array.isArray(datos)) return [];
    const salida = [];
    const vistos = new Set();
    const vistosSeguros = new Set();
    for (const item of datos) {
      if (!item || typeof item !== "object") continue;
      const pregunta = typeof item.pregunta === "string" ? item.pregunta.trim() : "";
      const respuesta = typeof item.respuesta === "string" ? item.respuesta.trim() : "";
      if (!pregunta || !respuesta) continue;
      /* Normaliza la categoría una sola vez: agrupar, contar, etiquetar y filtrar usan este valor. */
      const categoriaCruda = typeof item.categoria === "string" ? item.categoria.trim() : "";
      const categoria = categoriaCruda || CATEGORIA_OTROS;
      const baseId = item.id !== undefined && item.id !== null && String(item.id).trim()
        ? String(item.id).trim()
        : `item-${salida.length + 1}`;
      let id = baseId;
      let sufijo = 2;
      while (vistos.has(id)) {
        id = `${baseId}-${sufijo}`;
        sufijo += 1;
      }
      vistos.add(id);
      const baseSeguro = id.replace(/[^A-Za-z0-9_-]/g, "-") || "item";
      let idSeguro = baseSeguro;
      if (vistosSeguros.has(idSeguro)) {
        /* Deduplica incluyendo el índice para evitar colisiones tipo "a b" vs "a-b". */
        let indice = salida.length + 1;
        do {
          idSeguro = `${baseSeguro}-${indice}`;
          indice += 1;
        } while (vistosSeguros.has(idSeguro));
      }
      vistosSeguros.add(idSeguro);
      salida.push({
        id,
        idSeguro,
        pregunta,
        respuesta,
        categoria,
        busqueda: normalizar(`${pregunta} ${respuesta} ${categoria}`),
      });
    }
    return salida;
  }

  function cargar(forzar) {
    if (forzar) {
      if (controladorCarga) {
        try {
          controladorCarga.abort();
        } catch (error) {
          /* ya abortado */
        }
        controladorCarga = null;
      }
      promesaCarga = null;
      estadoCarga = "inicial";
    }
    if (promesaCarga) return promesaCarga;
    estadoCarga = "cargando";
    render();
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
    const actual = fetch(DATA_URL, {
      cache: "no-store",
      signal: controlador ? controlador.signal : undefined,
    })
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
        return respuesta.json();
      })
      .then((datos) => {
        if (controladorCarga !== controlador) return entradas;
        entradas = construirEntradas(datos);
        estadoCarga = "ok";
        render();
        return entradas;
      })
      .catch((error) => {
        if (controladorCarga !== controlador) return entradas;
        console.warn("No se pudo cargar data/faq.json; se muestra el aviso de error.", error);
        entradas = [];
        estadoCarga = "error";
        promesaCarga = null;
        render();
        return [];
      })
      .finally(() => {
        if (temporizador) window.clearTimeout(temporizador);
        if (controladorCarga === controlador) controladorCarga = null;
      });
    promesaCarga = actual;
    return promesaCarga;
  }

  /* ===== Filtro y agrupación ===== */
  function tokensConsulta() {
    const q = normalizar(consulta);
    return q ? q.split(" ") : [];
  }

  function filtrar() {
    const tokens = tokensConsulta();
    return entradas.filter((entrada) => {
      if (categoriaActiva !== "*" && entrada.categoria !== categoriaActiva) return false;
      if (tokens.length && !tokens.every((token) => entrada.busqueda.includes(token))) return false;
      return true;
    });
  }

  function categoriasConConteo() {
    const conteos = new Map();
    for (const entrada of entradas) {
      const nombre = entrada.categoria;
      conteos.set(nombre, (conteos.get(nombre) || 0) + 1);
    }
    const ordenadas = Array.from(conteos.keys()).sort((a, b) => {
      const ia = ORDEN_CATEGORIA.has(a) ? ORDEN_CATEGORIA.get(a) : 99;
      const ib = ORDEN_CATEGORIA.has(b) ? ORDEN_CATEGORIA.get(b) : 99;
      return ia - ib || a.localeCompare(b, "es");
    });
    return ordenadas.map((nombre) => ({ nombre, total: conteos.get(nombre) }));
  }

  /* ===== Foco ===== */
  function enfocarCategoria(clave) {
    const botonCat = Array.from(categoriasEl.querySelectorAll("[data-categoria]")).find(
      (nodo) => nodo.getAttribute("data-categoria") === clave
    );
    if (botonCat) {
      botonCat.focus();
      return;
    }
    try {
      panel.focus();
    } catch (error) {
      /* sin foco disponible */
    }
  }

  function recordarFoco() {
    const activo = document.activeElement;
    if (!activo || !panel.contains(activo)) return null;
    if (activo === panel) return { tipo: "panel" };
    if (activo === input) return { tipo: "input" };
    const categoria = activo.closest ? activo.closest("[data-categoria]") : null;
    if (categoria) return { tipo: "categoria", clave: categoria.getAttribute("data-categoria") };
    const botonPregunta = activo.closest ? activo.closest(".faq-pregunta") : null;
    if (botonPregunta) {
      const item = botonPregunta.closest(".faq-item");
      if (item) return { tipo: "item", id: item.getAttribute("data-faq-id") };
    }
    if (activo.id) return { tipo: "id", id: activo.id };
    return { tipo: "panel" };
  }

  function restaurarFoco(token) {
    if (!token) return;
    if (token.tipo === "categoria") {
      enfocarCategoria(token.clave);
      return;
    }
    if (token.tipo === "input") {
      input.focus();
      return;
    }
    if (token.tipo === "item") {
      const item = Array.from(listaEl.querySelectorAll(".faq-item")).find(
        (nodo) => nodo.getAttribute("data-faq-id") === token.id
      );
      const botonPregunta = item ? item.querySelector(".faq-pregunta") : null;
      if (botonPregunta) {
        botonPregunta.focus();
        return;
      }
    }
    if (token.tipo === "id") {
      const nodo = document.getElementById(token.id);
      if (nodo && panel.contains(nodo) && typeof nodo.focus === "function") {
        nodo.focus();
        return;
      }
    }
    try {
      panel.focus();
    } catch (error) {
      /* sin foco disponible */
    }
  }

  /* ===== Render ===== */
  function crearChevron() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "m6 9 6 6 6-6");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    svg.appendChild(path);
    return svg;
  }

  function crearBotonCategoria(clave, etiqueta, total, activa) {
    const botonCat = document.createElement("button");
    botonCat.type = "button";
    botonCat.className = "faq-categoria";
    botonCat.setAttribute("data-categoria", clave);
    botonCat.setAttribute("aria-pressed", activa ? "true" : "false");
    const texto = document.createElement("span");
    texto.textContent = etiqueta;
    const cuenta = document.createElement("span");
    cuenta.className = "faq-categoria-count";
    cuenta.textContent = String(total);
    botonCat.appendChild(texto);
    botonCat.appendChild(cuenta);
    botonCat.addEventListener("click", () => {
      if (categoriaActiva === clave) return;
      categoriaActiva = clave;
      renderCategorias();
      renderLista();
      enfocarCategoria(clave);
    });
    return botonCat;
  }

  function renderCategorias() {
    if (estadoCarga !== "ok") {
      categoriasEl.replaceChildren();
      return;
    }
    const disponibles = categoriasConConteo();
    if (categoriaActiva !== "*" && !disponibles.some((c) => c.nombre === categoriaActiva)) {
      categoriaActiva = "*";
    }
    const botones = [
      crearBotonCategoria("*", tr("faq.todas", "Todas"), entradas.length, categoriaActiva === "*"),
    ];
    for (const categoria of disponibles) {
      botones.push(crearBotonCategoria(
        categoria.nombre,
        etiquetaCategoria(categoria.nombre),
        categoria.total,
        categoriaActiva === categoria.nombre
      ));
    }
    categoriasEl.replaceChildren(...botones);
  }

  function crearItem(entrada) {
    const item = document.createElement("article");
    item.className = "faq-item";
    item.setAttribute("data-faq-id", entrada.id);

    const envoltura = document.createElement("h4");
    envoltura.className = "faq-pregunta-wrap";

    const botonPregunta = document.createElement("button");
    botonPregunta.type = "button";
    botonPregunta.className = "faq-pregunta";
    botonPregunta.id = `faq-preg-${entrada.idSeguro}`;
    botonPregunta.setAttribute("aria-controls", `faq-resp-${entrada.idSeguro}`);
    const estabaAbierto = abiertos.has(entrada.id);
    botonPregunta.setAttribute("aria-expanded", estabaAbierto ? "true" : "false");

    const texto = document.createElement("span");
    texto.className = "faq-pregunta-texto";
    texto.textContent = entrada.pregunta;

    const chevron = document.createElement("span");
    chevron.className = "faq-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.appendChild(crearChevron());

    botonPregunta.appendChild(texto);
    botonPregunta.appendChild(chevron);
    envoltura.appendChild(botonPregunta);

    const respuesta = document.createElement("div");
    respuesta.className = "faq-respuesta";
    respuesta.id = `faq-resp-${entrada.idSeguro}`;
    respuesta.setAttribute("role", "region");
    respuesta.setAttribute("aria-labelledby", botonPregunta.id);
    respuesta.textContent = entrada.respuesta;
    respuesta.hidden = !estabaAbierto;

    botonPregunta.addEventListener("click", () => {
      const abierto = botonPregunta.getAttribute("aria-expanded") === "true";
      if (abierto) {
        abiertos.delete(entrada.id);
        botonPregunta.setAttribute("aria-expanded", "false");
        respuesta.hidden = true;
      } else {
        abiertos.add(entrada.id);
        botonPregunta.setAttribute("aria-expanded", "true");
        respuesta.hidden = false;
      }
    });

    item.appendChild(envoltura);
    item.appendChild(respuesta);
    return item;
  }

  function mostrarMensaje(texto, esError) {
    estadoEl.replaceChildren();
    estadoEl.hidden = false;
    estadoEl.className = "faq-estado" + (esError ? " faq-estado--error" : "");
    const parrafo = document.createElement("span");
    parrafo.textContent = texto;
    estadoEl.appendChild(parrafo);
  }

  function renderLista() {
    listaEl.replaceChildren();
    if (estadoCarga === "cargando" || estadoCarga === "inicial") {
      mostrarMensaje(tr("faq.cargando", "Cargando preguntas frecuentes…"), false);
      return;
    }
    if (estadoCarga === "error") {
      mostrarMensaje(
        tr("faq.error", "No se pudieron cargar las preguntas frecuentes. Revisa tu conexión e inténtalo de nuevo."),
        true
      );
      const reintentar = document.createElement("button");
      reintentar.type = "button";
      reintentar.className = "faq-reintentar";
      reintentar.textContent = tr("faq.reintentar", "Reintentar");
      reintentar.addEventListener("click", () => cargar(true));
      estadoEl.appendChild(reintentar);
      return;
    }
    if (!entradas.length) {
      mostrarMensaje(tr("faq.vacio", "Aún no hay preguntas frecuentes disponibles."), false);
      return;
    }
    const filtradas = filtrar();
    if (!filtradas.length) {
      mostrarMensaje(tr("faq.sinResultados", "No se encontraron preguntas."), false);
      return;
    }
    estadoEl.hidden = true;
    estadoEl.replaceChildren();

    const grupos = new Map();
    for (const entrada of filtradas) {
      const nombre = entrada.categoria;
      if (!grupos.has(nombre)) grupos.set(nombre, []);
      grupos.get(nombre).push(entrada);
    }
    const nombres = Array.from(grupos.keys()).sort((a, b) => {
      const ia = ORDEN_CATEGORIA.has(a) ? ORDEN_CATEGORIA.get(a) : 99;
      const ib = ORDEN_CATEGORIA.has(b) ? ORDEN_CATEGORIA.get(b) : 99;
      return ia - ib || a.localeCompare(b, "es");
    });

    const fragmento = document.createDocumentFragment();
    for (const nombre of nombres) {
      const grupo = document.createElement("section");
      grupo.className = "faq-grupo";
      grupo.setAttribute("data-faq-categoria", nombre);
      const titulo = document.createElement("h3");
      titulo.className = "faq-grupo-titulo";
      titulo.textContent = etiquetaCategoria(nombre);
      grupo.appendChild(titulo);
      for (const entrada of grupos.get(nombre)) grupo.appendChild(crearItem(entrada));
      fragmento.appendChild(grupo);
    }
    listaEl.appendChild(fragmento);
  }

  function render() {
    renderCategorias();
    renderLista();
  }

  /* ===== Abrir / cerrar el panel ===== */
  function enfocables() {
    return Array.from(
      panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((nodo) => !nodo.hidden && !nodo.closest("[hidden]"));
  }

  function abrir() {
    if (!panel.hidden) return;
    ultimoFoco = document.activeElement && document.activeElement !== document.body
      ? document.activeElement
      : boton;
    panel.hidden = false;
    fondo.hidden = false;
    document.documentElement.classList.add("faq-abierto");
    document.body.classList.add("faq-abierto");
    boton.setAttribute("aria-expanded", "true");
    if (estadoCarga === "inicial") cargar(false);
    else render();
    try {
      panel.focus();
    } catch (error) {
      /* sin foco disponible */
    }
  }

  function cerrar(devolverFoco) {
    if (panel.hidden) return;
    panel.hidden = true;
    fondo.hidden = true;
    document.documentElement.classList.remove("faq-abierto");
    document.body.classList.remove("faq-abierto");
    boton.setAttribute("aria-expanded", "false");
    if (devolverFoco && ultimoFoco && typeof ultimoFoco.focus === "function") {
      try {
        ultimoFoco.focus();
      } catch (error) {
        /* sin foco disponible */
      }
    }
    ultimoFoco = null;
  }

  /* ===== Eventos ===== */
  boton.addEventListener("click", () => {
    if (panel.hidden) abrir();
    else cerrar(true);
  });
  cerrarBtn.addEventListener("click", () => cerrar(true));
  fondo.addEventListener("click", () => cerrar(true));

  input.addEventListener("input", () => {
    consulta = input.value;
    renderLista();
  });

  document.addEventListener("keydown", (evento) => {
    if (panel.hidden) return;
    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrar(true);
      return;
    }
    if (evento.key !== "Tab") return;
    const lista = enfocables();
    if (!lista.length) {
      evento.preventDefault();
      panel.focus();
      return;
    }
    const primero = lista[0];
    const ultimo = lista[lista.length - 1];
    const activo = document.activeElement;
    const dentro = Boolean(activo && panel.contains(activo));
    if (!dentro) {
      /* Si el foco quedó fuera del panel, Tab siempre envuelve dentro. */
      evento.preventDefault();
      (evento.shiftKey ? ultimo : primero).focus();
      return;
    }
    if (evento.shiftKey && (activo === primero || activo === panel)) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && (activo === ultimo || activo === panel)) {
      evento.preventDefault();
      primero.focus();
    }
  });

  document.addEventListener("idioma:cambio", () => {
    const foco = recordarFoco();
    render();
    restaurarFoco(foco);
  });
})();
