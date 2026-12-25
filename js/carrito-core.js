/*
 * carrito-core.js — Lógica compartida del carrito (100% navegador, localStorage).
 * Guarda solo { catalogo_id, cantidad } y resuelve nombre, descripción breve,
 * precio, unidad, imagen y disponibilidad contra data/materiales.json vigente
 * cada vez que se consulta. Expone window.Carrito y emite el evento
 * "carrito:cambio" en document.
 */
(() => {
  "use strict";

  const CLAVE_CARRITO = "lm_carrito_v2";
  const CLAVE_PEDIDO = "lm_pedido_v1";
  const URL_MATERIALES = "data/materiales.json";
  const EVENTO = "carrito:cambio";
  const MAX_CANTIDAD = 9999;
  const DEFECTOS_CONFIG = { moneda: "USD", idioma: "es-US", nombre_negocio: "" };

  let promesaMateriales = null;

  /* ===== localStorage tolerante ===== */
  function leerJson(clave, defecto) {
    try {
      const crudo = window.localStorage.getItem(clave);
      if (!crudo) return defecto;
      const datos = JSON.parse(crudo);
      return datos ?? defecto;
    } catch (error) {
      return defecto;
    }
  }

  function escribirJson(clave, valor) {
    try {
      window.localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch (error) {
      console.warn("No se pudo guardar en localStorage:", error);
      return false;
    }
  }

  function normalizarCantidad(valor) {
    const numero = Math.floor(Number(valor));
    if (!Number.isFinite(numero) || numero < 1) return 1;
    return Math.min(numero, MAX_CANTIDAD);
  }

  function textoMaterial(valor) {
    if (typeof valor === "string") return valor.trim();
    if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
    return "";
  }

  function numeroPrecio(valor) {
    if (valor === null || valor === undefined || valor === "") return null;
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : null;
  }

  function normalizarCarrito(datos) {
    if (!Array.isArray(datos)) return [];
    const porId = new Map();
    for (const item of datos) {
      if (!item || typeof item !== "object") continue;
      const id = textoMaterial(item.catalogo_id) || textoMaterial(item.id);
      if (!id) continue;
      const cantidad = normalizarCantidad(item.cantidad);
      const previo = porId.get(id);
      if (previo) previo.cantidad = Math.min(previo.cantidad + cantidad, MAX_CANTIDAD);
      else porId.set(id, { catalogo_id: id, cantidad });
    }
    return Array.from(porId.values());
  }

  function leerCarrito() {
    return normalizarCarrito(leerJson(CLAVE_CARRITO, []));
  }

  function emitir() {
    try {
      document.dispatchEvent(new CustomEvent(EVENTO, { detail: { carrito: leerCarrito() } }));
    } catch (error) {
      /* sin CustomEvent disponible */
    }
  }

  function guardarCarrito(carrito) {
    const limpio = normalizarCarrito(carrito);
    escribirJson(CLAVE_CARRITO, limpio);
    emitir();
    return limpio;
  }

  /* ===== Operaciones ===== */
  function agregar(catalogoId, cantidad) {
    const clave = textoMaterial(catalogoId);
    if (!clave) return leerCarrito();
    const sumar = normalizarCantidad(cantidad ?? 1);
    const carrito = leerCarrito();
    const existente = carrito.find((item) => item.catalogo_id === clave);
    if (existente) existente.cantidad = Math.min(existente.cantidad + sumar, MAX_CANTIDAD);
    else carrito.push({ catalogo_id: clave, cantidad: sumar });
    return guardarCarrito(carrito);
  }

  function actualizarCantidad(catalogoId, cantidad) {
    const clave = textoMaterial(catalogoId);
    const carrito = leerCarrito();
    const item = carrito.find((linea) => linea.catalogo_id === clave);
    if (!item) return carrito;
    item.cantidad = normalizarCantidad(cantidad);
    return guardarCarrito(carrito);
  }

  function eliminar(catalogoId) {
    const clave = textoMaterial(catalogoId);
    return guardarCarrito(leerCarrito().filter((linea) => linea.catalogo_id !== clave));
  }

  function vaciar() {
    return guardarCarrito([]);
  }

  /* Total de unidades = suma de cantidades (cajas/piezas); NO es el contador visible. */
  function totalUnidades(carrito) {
    return (Array.isArray(carrito) ? carrito : leerCarrito()).reduce((suma, item) => {
      const cantidad = Number(item && item.cantidad);
      return suma + (Number.isFinite(cantidad) && cantidad > 0 ? Math.floor(cantidad) : 0);
    }, 0);
  }

  /* Artículos distintos = número de líneas/IDs diferentes en el carrito (contador visible). */
  function contarArticulos(carrito) {
    const lista = Array.isArray(carrito) ? normalizarCarrito(carrito) : leerCarrito();
    return lista.length;
  }

  /* ===== Catálogo vigente ===== */
  async function cargarMateriales() {
    if (!promesaMateriales) {
      promesaMateriales = fetch(URL_MATERIALES, { cache: "no-store" })
        .then((respuesta) => {
          if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
          return respuesta.json();
        })
        .then((datos) => (Array.isArray(datos) ? datos.filter((m) => m && typeof m === "object") : []))
        .catch((error) => {
          console.warn("No se pudo cargar el catálogo para el carrito:", error);
          promesaMateriales = null;
          return [];
        });
    }
    return promesaMateriales;
  }

  /* Resuelve el carrito guardado contra la lista de materiales vigente. */
  function resolver(carrito, materiales) {
    const lista = Array.isArray(materiales) ? materiales : [];
    const porId = new Map();
    for (const material of lista) {
      const clave = textoMaterial(material && material.catalogo_id);
      if (clave) porId.set(clave.toLowerCase(), material);
    }
    return (Array.isArray(carrito) ? carrito : []).map((item) => {
      const clave = textoMaterial(item.catalogo_id);
      const material = porId.get(clave.toLowerCase()) || null;
      const precio = material ? numeroPrecio(material.catalogo_precio) : null;
      const precioValido = precio !== null;
      const cantidad = normalizarCantidad(item.cantidad);
      const disponible = Boolean(material) && precioValido;
      return {
        catalogo_id: material ? textoMaterial(material.catalogo_id) || clave : clave,
        cantidad,
        material,
        disponible,
        catalogo_nombre: material ? textoMaterial(material.catalogo_nombre) : "",
        catalogo_descripcion: material ? textoMaterial(material.catalogo_descripcion) : "",
        catalogo_unidad: material ? textoMaterial(material.catalogo_unidad) : "",
        img: material ? textoMaterial(material.img) : "",
        precioUnitario: precioValido ? precio : null,
        totalLinea: disponible ? Math.round(precio * cantidad * 100) / 100 : null,
      };
    });
  }

  function totalPedido(items) {
    const suma = (Array.isArray(items) ? items : []).reduce((acumulado, item) => {
      return acumulado + (item && item.disponible && Number.isFinite(item.totalLinea) ? item.totalLinea : 0);
    }, 0);
    return Math.round(suma * 100) / 100;
  }

  /* ===== Pedido local (folio consistente mientras el carrito no cambie) ===== */
  function fechaIso(fecha) {
    const f = fecha instanceof Date ? fecha : new Date();
    const y = f.getFullYear();
    const m = String(f.getMonth() + 1).padStart(2, "0");
    const d = String(f.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatearFecha(iso, idioma) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
    if (!m) return String(iso ?? "");
    const esIngles = /^en/i.test(String(idioma ?? ""));
    return esIngles ? `${m[2]}/${m[3]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
  }

  /* Firma estable del contenido: ID y cantidad ordenados. */
  function firmaCarrito(carrito) {
    const partes = (Array.isArray(carrito) ? carrito : [])
      .map((item) => `${textoMaterial(item.catalogo_id)}:${normalizarCantidad(item.cantidad)}`)
      .sort();
    return partes.join("|");
  }

  function aleatorio4() {
    const valores = new Uint32Array(1);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(valores);
      return String(1000 + (valores[0] % 9000));
    }
    return String(1000 + Math.floor(Math.random() * 9000));
  }

  function obtenerPedido(carrito) {
    const lista = Array.isArray(carrito) ? carrito : leerCarrito();
    const firma = firmaCarrito(lista);
    if (!firma) return null;
    const guardado = leerJson(CLAVE_PEDIDO, null);
    if (
      guardado &&
      typeof guardado === "object" &&
      guardado.firma === firma &&
      typeof guardado.folio === "string" &&
      guardado.folio &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(guardado.fecha ?? ""))
    ) {
      return { folio: guardado.folio, fecha: guardado.fecha, firma };
    }
    const hoy = fechaIso(new Date());
    const pedido = {
      folio: `PED-${hoy.replace(/-/g, "")}-${aleatorio4()}`,
      fecha: hoy,
      firma,
    };
    escribirJson(CLAVE_PEDIDO, pedido);
    return pedido;
  }

  /* ===== Resumen de texto compacto para SMS / WhatsApp ===== */
  function formatearPrecioSimple(valor) {
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return "—";
    return "$" + numero.toFixed(2);
  }

  function resumenPedido(items, pedido, config) {
    const cfg = { ...DEFECTOS_CONFIG, ...(config || {}) };
    const esIngles = /^en/i.test(String(cfg.idioma || ""));
    const etiquetaTotal = esIngles ? "Estimated value, not exact" : "Valor estimado no exacto";
    const lineas = [];
    lineas.push(
      `${esIngles ? "Order" : "Pedido"} ${pedido.folio} · ${formatearFecha(pedido.fecha, cfg.idioma)}`
    );
    if (cfg.nombre_negocio) lineas.push(cfg.nombre_negocio);
    let n = 0;
    const compacto = (valor) => String(valor ?? "").replace(/\s+/g, " ").trim();
    for (const item of Array.isArray(items) ? items : []) {
      if (!item || !item.disponible) continue;
      n++;
      const unidad = compacto(item.catalogo_unidad);
      const id = compacto(item.catalogo_id);
      const nombre = compacto(item.catalogo_nombre);
      const descripcion = compacto(item.catalogo_descripcion);
      const detalle = [nombre, descripcion].filter(Boolean).join(" — ");
      const precioConUnidad = `${formatearPrecioSimple(item.precioUnitario)}${unidad ? ` / ${unidad}` : ""}`;
      lineas.push(
        `${n}) ${item.cantidad} x ${id}${detalle ? ` — ${detalle}` : ""} — ${precioConUnidad} = ${formatearPrecioSimple(item.totalLinea)}`
      );
    }
    lineas.push(
      `${etiquetaTotal}: ${formatearPrecioSimple(totalPedido(items))} ${cfg.moneda === "USD" ? "USD" : cfg.moneda}`
    );
    lineas.push(esIngles ? "Order subject to availability." : "Pedido sujeto a disponibilidad.");
    return lineas.join("\n");
  }

  window.Carrito = {
    EVENTO,
    CLAVE_CARRITO,
    leerCarrito,
    agregar,
    actualizarCantidad,
    eliminar,
    vaciar,
    totalUnidades,
    contarArticulos,
    cargarMateriales,
    resolver,
    totalPedido,
    obtenerPedido,
    resumenPedido,
    formatearFecha,
    fechaIso,
  };
})();
