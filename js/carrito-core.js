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
  const TIEMPO_CARGA_MS = 11000;
  const MAX_NOMBRE_RESUMEN = 60;
  const MAX_ID_RESUMEN = 40;
  const MAX_UNIDAD_RESUMEN = 24;
  const MAX_CLIENTE_RESUMEN = 60;
  const MAX_DIRECCION_RESUMEN = 120;
  const MAX_CARACTERES_RESUMEN = 1600;
  const DEFECTOS_CONFIG = { moneda: "USD", idioma: "es-US", nombre_negocio: "" };

  let promesaMateriales = null;
  let controladorMateriales = null;
  let intentoMateriales = 0;
  let catalogoPorId = new Map();

  /* Respaldo en memoria si localStorage falla (lleno o bloqueado). */
  let memoriaCarrito = [];
  let usarMemoriaCarrito = false;
  let pedidoMemoria = null;
  let ignorarPedidoGuardado = false;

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

  function borrarJson(clave) {
    try {
      window.localStorage.removeItem(clave);
      return true;
    } catch (error) {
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

  /* Precio válido: finito, numérico y no negativo. null si no sirve. */
  function numeroPrecio(valor) {
    if (typeof valor !== "number" && typeof valor !== "string") return null;
    if (typeof valor === "string" && !valor.trim()) return null;
    const numero = Number(valor);
    return Number.isFinite(numero) && numero >= 0 ? numero : null;
  }

  /* ===== Enteros decimales (sin errores binarios de medios céntimos) ===== */
  function escalarDecimal(valor, decimales) {
    const numero = Number(valor);
    if (!Number.isFinite(numero) || numero < 0) return null;
    let texto = String(numero);
    if (/e/i.test(texto)) texto = numero.toFixed(Math.min(decimales + 4, 20));
    const [entera, decimal = ""] = texto.split(".");
    const relleno = (decimal + "0".repeat(decimales + 1)).slice(0, decimales + 1);
    const base = 10 ** decimales;
    let escalado = Number(entera) * base + Number(relleno.slice(0, decimales) || "0");
    if (Number(relleno[decimales] || "0") >= 5) escalado += 1;
    return escalado;
  }

  /* Diezmilésimas de la moneda (hasta 4 decimales en el precio unitario). */
  function escalarPrecio4(precio) {
    return escalarDecimal(precio, 4);
  }

  /* Centavos enteros a partir de un monto (redondeo half-up). */
  function centavosDe(valor) {
    return escalarDecimal(valor, 2);
  }

  /* Total de línea en centavos: (precio en 1/10000) × cantidad → centavos. */
  function totalLineaCentavos(unidades4, cantidad) {
    const producto = unidades4 * cantidad;
    return Math.floor((producto + 50) / 100);
  }

  function normalizarCarrito(datos) {
    if (!Array.isArray(datos)) return [];
    const porId = new Map();
    for (const item of datos) {
      if (!item || typeof item !== "object") continue;
      const crudo = textoMaterial(item.catalogo_id) || textoMaterial(item.id);
      if (!crudo) continue;
      const id = canonizarId(crudo);
      const clave = id.toLowerCase();
      const cantidad = normalizarCantidad(item.cantidad);
      const previo = porId.get(clave);
      if (previo) previo.cantidad = Math.min(previo.cantidad + cantidad, MAX_CANTIDAD);
      else porId.set(clave, { catalogo_id: id, cantidad });
    }
    return Array.from(porId.values());
  }

  function registrarCatalogo(materiales) {
    const mapa = new Map();
    for (const material of Array.isArray(materiales) ? materiales : []) {
      const id = textoMaterial(material && material.catalogo_id);
      if (id) mapa.set(id.toLowerCase(), material);
    }
    catalogoPorId = mapa;
  }

  /* Devuelve el ID canónico del catálogo si se conoce; si no, el ID limpio. */
  function canonizarId(valor) {
    const texto = textoMaterial(valor);
    if (!texto) return "";
    const material = catalogoPorId.get(texto.toLowerCase());
    if (material) return textoMaterial(material.catalogo_id) || texto;
    return texto;
  }

  function leerCarrito() {
    if (usarMemoriaCarrito) return normalizarCarrito(memoriaCarrito);
    try {
      const crudo = window.localStorage.getItem(CLAVE_CARRITO);
      if (!crudo) {
        memoriaCarrito = [];
        /* Carrito vacío (p. ej. vaciado en otra pestaña): invalida el pedido recordado. */
        pedidoMemoria = null;
        ignorarPedidoGuardado = true;
        return [];
      }
      const normalizado = normalizarCarrito(JSON.parse(crudo));
      memoriaCarrito = normalizado;
      if (!normalizado.length) {
        pedidoMemoria = null;
        ignorarPedidoGuardado = true;
      }
      return normalizado;
    } catch (error) {
      return normalizarCarrito(memoriaCarrito);
    }
  }

  function emitir(persistido = true) {
    try {
      document.dispatchEvent(
        new CustomEvent(EVENTO, { detail: { carrito: leerCarrito(), persistido } })
      );
    } catch (error) {
      /* sin CustomEvent disponible */
    }
  }

  function guardarCarrito(carrito) {
    const limpio = normalizarCarrito(carrito);
    memoriaCarrito = limpio;
    const persistido = escribirJson(CLAVE_CARRITO, limpio);
    usarMemoriaCarrito = !persistido;
    if (!limpio.length) {
      /* Al vaciar: invalida el pedido guardado para no reutilizar folio. */
      pedidoMemoria = null;
      ignorarPedidoGuardado = true;
      borrarJson(CLAVE_PEDIDO);
    }
    emitir(persistido);
    if (!persistido) {
      const error = new Error("No se pudo guardar el carrito en este navegador.");
      error.name = "ErrorPersistencia";
      error.codigo = "sin_persistencia";
      throw error;
    }
    return limpio;
  }

  /* ===== Operaciones ===== */
  function agregar(catalogoId, cantidad) {
    const crudo = textoMaterial(catalogoId);
    if (!crudo) return leerCarrito();
    const clave = canonizarId(crudo);
    const objetivo = clave.toLowerCase();
    const sumar = normalizarCantidad(cantidad ?? 1);
    const carrito = leerCarrito();
    const existente = carrito.find((item) => item.catalogo_id.toLowerCase() === objetivo);
    if (existente) {
      existente.cantidad = Math.min(existente.cantidad + sumar, MAX_CANTIDAD);
    } else {
      carrito.push({ catalogo_id: clave, cantidad: sumar });
    }
    return guardarCarrito(carrito);
  }

  function actualizarCantidad(catalogoId, cantidad) {
    const crudo = textoMaterial(catalogoId);
    if (!crudo) return leerCarrito();
    const objetivo = canonizarId(crudo).toLowerCase();
    const carrito = leerCarrito();
    const item = carrito.find((linea) => linea.catalogo_id.toLowerCase() === objetivo);
    if (!item) return carrito;
    item.cantidad = normalizarCantidad(cantidad);
    return guardarCarrito(carrito);
  }

  function eliminar(catalogoId) {
    const crudo = textoMaterial(catalogoId);
    if (!crudo) return leerCarrito();
    const objetivo = canonizarId(crudo).toLowerCase();
    return guardarCarrito(
      leerCarrito().filter((linea) => linea.catalogo_id.toLowerCase() !== objetivo)
    );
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
  function cargarMateriales(forzar = false) {
    if (!forzar && promesaMateriales) return promesaMateriales;
    if (forzar && controladorMateriales) {
      try {
        controladorMateriales.abort();
      } catch (error) {
        /* ya abortado */
      }
      controladorMateriales = null;
    }
    const miIntento = ++intentoMateriales;
    const controlador = typeof AbortController === "function" ? new AbortController() : null;
    controladorMateriales = controlador;
    let temporizador = null;
    if (controlador) {
      temporizador = setTimeout(() => {
        try {
          controlador.abort();
        } catch (error) {
          /* ya abortado */
        }
      }, TIEMPO_CARGA_MS);
    }
    const promesa = (async () => {
      try {
        const respuesta = await fetch(URL_MATERIALES, {
          cache: "no-store",
          signal: controlador ? controlador.signal : undefined,
        });
        if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
        const datos = await respuesta.json();
        if (!Array.isArray(datos)) throw new Error("El catálogo debe ser una lista de materiales");
        const materiales = datos.filter((m) => m && typeof m === "object");
        if (miIntento !== intentoMateriales) {
          return { ok: false, materiales: [], error: new Error("Carga reemplazada"), cancelado: true };
        }
        registrarCatalogo(materiales);
        return { ok: true, materiales };
      } catch (error) {
        console.warn("No se pudo cargar el catálogo para el carrito:", error);
        if (miIntento === intentoMateriales) promesaMateriales = null;
        return { ok: false, materiales: [], error };
      } finally {
        if (temporizador) clearTimeout(temporizador);
        if (controladorMateriales === controlador) controladorMateriales = null;
      }
    })();
    promesaMateriales = promesa;
    return promesa;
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
      const clave = textoMaterial(item && item.catalogo_id);
      const material = porId.get(clave.toLowerCase()) || null;
      const idCanonico = material ? textoMaterial(material.catalogo_id) || clave : clave;
      const precio = material ? numeroPrecio(material.catalogo_precio) : null;
      const unidades4 = precio !== null ? escalarPrecio4(precio) : null;
      const precioValido = unidades4 !== null;
      const cantidad = normalizarCantidad(item && item.cantidad);
      const disponible = Boolean(material) && precioValido;
      const precioUnitario = precioValido ? unidades4 / 10000 : null;
      const totalLinea = disponible ? totalLineaCentavos(unidades4, cantidad) / 100 : null;
      return {
        catalogo_id: idCanonico,
        cantidad,
        material: material || null,
        disponible,
        catalogo_nombre: material ? textoMaterial(material.catalogo_nombre) : "",
        catalogo_descripcion: material ? textoMaterial(material.catalogo_descripcion) : "",
        catalogo_unidad: material ? textoMaterial(material.catalogo_unidad) : "",
        img: material ? textoMaterial(material.img) : "",
        precioUnitario,
        totalLinea,
      };
    });
  }

  function totalPedido(items) {
    let totalCentavos = 0;
    for (const item of Array.isArray(items) ? items : []) {
      if (!item || !item.disponible || !Number.isFinite(item.totalLinea)) continue;
      const centavos = centavosDe(item.totalLinea);
      if (centavos !== null) totalCentavos += centavos;
    }
    return totalCentavos / 100;
  }

  /* ===== Pedido local (folio consistente mientras el carrito y el día no cambien) ===== */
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

  /* Firma estable del contenido + día: ID normalizado y cantidad ordenados. */
  function firmaCarrito(carrito) {
    const partes = [];
    for (const item of Array.isArray(carrito) ? carrito : []) {
      if (!item || typeof item !== "object") continue;
      const id = textoMaterial(item.catalogo_id);
      if (!id) continue;
      partes.push(`${id.toLowerCase()}:${normalizarCantidad(item.cantidad)}`);
    }
    if (!partes.length) return "";
    partes.sort();
    return `${fechaIso(new Date())}#${partes.join("|")}`;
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
    const lista = Array.isArray(carrito) ? normalizarCarrito(carrito) : leerCarrito();
    const firma = firmaCarrito(lista);
    if (!firma) return null;
    const guardado =
      pedidoMemoria || (ignorarPedidoGuardado ? null : leerJson(CLAVE_PEDIDO, null));
    if (
      guardado &&
      typeof guardado === "object" &&
      guardado.firma === firma &&
      typeof guardado.folio === "string" &&
      guardado.folio &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(guardado.fecha ?? ""))
    ) {
      const pedidoGuardado = { folio: guardado.folio, fecha: guardado.fecha, firma };
      pedidoMemoria = pedidoGuardado;
      return pedidoGuardado;
    }
    const hoy = fechaIso(new Date());
    const pedido = {
      folio: `PED-${hoy.replace(/-/g, "")}-${aleatorio4()}`,
      fecha: hoy,
      firma,
    };
    pedidoMemoria = pedido;
    const persistido = escribirJson(CLAVE_PEDIDO, pedido);
    if (persistido) ignorarPedidoGuardado = false;
    return pedido;
  }

  /* ===== Resumen de texto compacto para SMS / WhatsApp ===== */
  function monedaDe(cfg) {
    const texto = typeof cfg.moneda === "string" ? cfg.moneda.trim().toUpperCase() : "";
    return texto || DEFECTOS_CONFIG.moneda;
  }

  function formatearMontoResumen(valor, cfg) {
    if (valor === null || valor === undefined || valor === "") return "—";
    if (typeof valor === "string" && !valor.trim()) return "—";
    const numero = typeof valor === "number" ? valor : Number(valor);
    if (!Number.isFinite(numero)) return "—";
    const moneda = monedaDe(cfg);
    const idioma = String(cfg.idioma || DEFECTOS_CONFIG.idioma);
    try {
      const formateado = new Intl.NumberFormat(idioma, {
        style: "currency",
        currency: moneda,
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      }).format(numero);
      /* Deja explícita la moneda configurada si el formato solo muestra símbolo. */
      return formateado.toUpperCase().includes(moneda) ? formateado : `${formateado} ${moneda}`;
    } catch (error) {
      const texto = numero.toFixed(2);
      return moneda === "USD" ? `$${texto} USD` : `${moneda} ${texto}`;
    }
  }

  function truncarTexto(texto, maximo) {
    const cadena = String(texto ?? "");
    if (!Number.isFinite(maximo) || maximo <= 0) return "";
    if (cadena.length <= maximo) return cadena;
    if (maximo === 1) return "…";
    return cadena.slice(0, maximo - 1).trimEnd() + "…";
  }

  /*
   * Resumen compacto y diseñado para SMS / WhatsApp.
   * cliente = { nombre, direccion } es opcional; sin él se envía sin datos de cliente.
   */
  function resumenPedido(items, pedido, config, cliente) {
    const cfg = { ...DEFECTOS_CONFIG, ...(config || {}) };
    const esIngles = /^en/i.test(String(cfg.idioma || ""));
    const compacto = (valor) => String(valor ?? "").replace(/\s+/g, " ").trim();
    const avisoRecorte = esIngles
      ? "… (summary shortened; download the PDF for full details)"
      : "… (resumen recortado; descarga el PDF para ver el detalle completo)";
    const datosCliente = cliente && typeof cliente === "object" ? cliente : {};
    const nombreCliente = truncarTexto(compacto(datosCliente.nombre), MAX_CLIENTE_RESUMEN);
    const direccionCliente = truncarTexto(compacto(datosCliente.direccion), MAX_DIRECCION_RESUMEN);
    const listaItems = (Array.isArray(items) ? items : []).filter(
      (item) => item && item.disponible
    );
    const etiquetaCantidad = esIngles ? "Qty." : "Cant.";
    const etiquetaSinNombre = esIngles ? "Unnamed material" : "Material sin nombre";

    const cabecera = [
      `🧾 ${esIngles ? "Order No." : "Pedido N.º"} ${compacto(pedido && pedido.folio)}`,
      `📅 ${formatearFecha(pedido && pedido.fecha, cfg.idioma)}`,
    ];
    if (cfg.nombre_negocio) cabecera.push(`🏪 ${compacto(cfg.nombre_negocio)}`);
    if (nombreCliente) cabecera.push(`👤 ${nombreCliente}`);
    if (direccionCliente) cabecera.push(`📍 ${direccionCliente}`);

    const pie = [
      `💰 ${esIngles ? "Estimated total" : "Total estimado"}: ${formatearMontoResumen(
        totalPedido(items),
        cfg
      )}`,
      `⚠️ ${esIngles ? "Order subject to availability." : "Pedido sujeto a disponibilidad."}`,
    ];

    const partes = listaItems.map((item) => {
      const unidad = truncarTexto(compacto(item.catalogo_unidad), MAX_UNIDAD_RESUMEN);
      const unitario = formatearMontoResumen(item.precioUnitario, cfg);
      return {
        id: truncarTexto(compacto(item.catalogo_id), MAX_ID_RESUMEN) || "—",
        nombre: compacto(item.catalogo_nombre),
        cantidad: normalizarCantidad(item.cantidad),
        unitario: unidad ? `${unitario} / ${unidad}` : unitario,
        monto: formatearMontoResumen(item.totalLinea, cfg),
      };
    });

    const armar = (nombres, incluidos, conAviso) => {
      const lineas = cabecera.slice();
      if (incluidos > 0) {
        lineas.push("");
        for (let i = 0; i < incluidos; i++) {
          const parte = partes[i];
          const nombre = nombres[i] || etiquetaSinNombre;
          lineas.push(`• ${parte.id} · ${nombre}`);
          lineas.push(
            `   ${etiquetaCantidad}: ${parte.cantidad} · ${parte.unitario} · Total: ${parte.monto}`
          );
        }
      }
      if (conAviso) lineas.push(avisoRecorte);
      lineas.push("");
      lineas.push(...pie);
      return lineas.join("\n");
    };

    let nombres = partes.map((parte) => truncarTexto(parte.nombre, MAX_NOMBRE_RESUMEN));
    let incluidos = partes.length;
    let mensaje = armar(nombres, incluidos, false);

    if (mensaje.length > MAX_CARACTERES_RESUMEN) {
      /* 1) Reparte el espacio entre los nombres; 2) si no cabe, conserva los primeros artículos. */
      const minimos = partes.map(() => "…");
      while (
        incluidos > 0 &&
        armar(minimos.slice(0, incluidos), incluidos, true).length > MAX_CARACTERES_RESUMEN
      ) {
        incluidos -= 1;
      }
      if (incluidos > 0) {
        let bajo = 1;
        let alto = MAX_NOMBRE_RESUMEN;
        let mejor = 1;
        while (bajo <= alto) {
          const medio = Math.floor((bajo + alto) / 2);
          const prueba = nombres.slice(0, incluidos).map((n) => truncarTexto(n, medio));
          if (armar(prueba, incluidos, true).length <= MAX_CARACTERES_RESUMEN) {
            mejor = medio;
            bajo = medio + 1;
          } else {
            alto = medio - 1;
          }
        }
        nombres = nombres.slice(0, incluidos).map((n) => truncarTexto(n, mejor));
      } else {
        nombres = [];
      }
      mensaje = armar(nombres, incluidos, true);
      if (mensaje.length > MAX_CARACTERES_RESUMEN) {
        /* Garantía final: conserva folio, fecha, cliente, total y aviso. */
        mensaje = armar([], 0, true);
        if (mensaje.length > MAX_CARACTERES_RESUMEN) {
          mensaje = truncarTexto(mensaje, MAX_CARACTERES_RESUMEN);
        }
      }
    }
    return mensaje;
  }

  window.Carrito = {
    EVENTO,
    CLAVE_CARRITO,
    CLAVE_PEDIDO,
    LIMITE_RESUMEN: MAX_CARACTERES_RESUMEN,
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
