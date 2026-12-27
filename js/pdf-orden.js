/*
 * pdf-orden.js — Generador local del PDF "Cotización rápida" / "Quick Quote".
 * Sin librerías externas ni CDN: escribe un PDF 1.4 válido en el navegador con
 * las fuentes base Helvetica / Helvetica-Bold (WinAnsiEncoding), por lo que
 * acentos, ñ y signos del español se muestran correctamente en cualquier visor.
 * Expone window.PdfOrden.
 */
(() => {
  "use strict";

  const ANCHO = 612; // Carta (Letter), puntos
  const ALTO = 792;
  const MARGEN_X = 42;
  const MARGEN_INF = 42;
  const ANCHO_CONTENIDO = ANCHO - MARGEN_X * 2; // 528
  const PAD_X = 5;
  const PAD_Y = 4.5;
  const INTERLINEA = 1.28;

  const COLUMNAS = [
    { clave: "id", titulo: { es: "ID", en: "ID" }, ancho: 82, alineacion: "left" },
    { clave: "nombre", titulo: { es: "Nombre", en: "Name" }, ancho: 186, alineacion: "left" },
    { clave: "cantidad", titulo: { es: "Cantidad", en: "Qty" }, ancho: 52, alineacion: "right" },
    { clave: "unitario", titulo: { es: "Unitario", en: "Unit price" }, ancho: 112, alineacion: "right" },
    { clave: "total", titulo: { es: "Total", en: "Total" }, ancho: 96, alineacion: "right" },
  ];

  const TEXTOS = {
    es: {
      titulo: "Cotización rápida",
      folio: "Folio",
      fecha: "Fecha",
      cliente: "Cliente",
      direccion: "Dirección",
      total: "Total",
      totalEstimado: "Total estimado",
      nota: "Todo está sujeto a existencias disponibles, precios actualizados y fechas de entrega confirmadas. Este pedido está sujeto a aprobación de proveedores disponibles; no se garantiza su disponibilidad a menos que ya haya consultado a personal autorizado de inventario.",
      pagina: (n, total) => `Página ${n} de ${total}`,
      archivo: (folio) => `Cotizacion-Rapida-${folio}.pdf`,
    },
    en: {
      titulo: "Quick Quote",
      folio: "Folio",
      fecha: "Date",
      cliente: "Customer",
      direccion: "Address",
      total: "Total",
      totalEstimado: "Estimated total",
      nota: "Everything is subject to available stock, updated prices, and confirmed delivery dates. This order is subject to approval by available suppliers; availability is not guaranteed unless you have already consulted authorized inventory personnel.",
      pagina: (n, total) => `Page ${n} of ${total}`,
      archivo: (folio) => `Quick-Quote-${folio}.pdf`,
    },
  };

  /* ===== Codificación WinAnsi (cp1252) ===== */
  const CP1252_EXTRA = {
    0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
    0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
    0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
    0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
    0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
    0x017e: 0x9e, 0x0178: 0x9f,
  };

  function bytesWinAnsi(texto) {
    const salida = [];
    for (const caracter of String(texto ?? "")) {
      let codigo = caracter.codePointAt(0);
      if (codigo === 0x09 || codigo === 0x0a || codigo === 0x0d) codigo = 0x20;
      if (codigo < 0x20) continue;
      if (codigo === 0xa0) codigo = 0x20;
      if (codigo >= 0x80 && codigo <= 0x9f) codigo = 0x3f;
      else if (codigo > 0xff) codigo = CP1252_EXTRA[codigo] || 0x3f;
      salida.push(codigo);
    }
    return salida;
  }

  function escaparPdf(texto) {
    let salida = "";
    for (const byte of bytesWinAnsi(texto)) {
      if (byte === 0x28 || byte === 0x29 || byte === 0x5c) {
        salida += "\\" + String.fromCharCode(byte);
      } else if (byte >= 32 && byte <= 126) {
        salida += String.fromCharCode(byte);
      } else {
        salida += "\\" + byte.toString(8).padStart(3, "0");
      }
    }
    return salida;
  }

  /* Anchos aproximados (em) de Helvetica para la estimación sin canvas. */
  const ANCHOS_HELVETICA = {
    " ": 0.278, ".": 0.278, ",": 0.278, ":": 0.278, ";": 0.278, "!": 0.333, "|": 0.259,
    "i": 0.222, "l": 0.222, "j": 0.222, "I": 0.278, "f": 0.278, "t": 0.278, "r": 0.333,
    "m": 0.833, "w": 0.722, "M": 0.833, "W": 0.944, "O": 0.778, "Q": 0.778, "G": 0.778,
    "D": 0.722, "H": 0.722, "N": 0.722, "U": 0.722, "@": 1.0, "-": 0.333, "(": 0.333, ")": 0.333,
  };

  function anchoEm(caracter) {
    if (Object.prototype.hasOwnProperty.call(ANCHOS_HELVETICA, caracter)) {
      return ANCHOS_HELVETICA[caracter];
    }
    const codigo = caracter.codePointAt(0);
    if (codigo >= 48 && codigo <= 57) return 0.556; // dígitos
    if (codigo >= 65 && codigo <= 90) return 0.667; // mayúsculas
    if (caracter === "…") return 1.0;
    return 0.5;
  }

  /* ===== Medición y ajuste de líneas ===== */
  let contextoMedida;
  function medirTexto(texto, negrita, tamano) {
    if (contextoMedida === undefined) {
      contextoMedida = null;
      try {
        if (typeof document !== "undefined") {
          contextoMedida = document.createElement("canvas").getContext("2d");
        }
      } catch (error) {
        contextoMedida = null;
      }
    }
    if (contextoMedida) {
      contextoMedida.font = `${negrita ? "bold " : ""}${tamano}px Helvetica, Arial, sans-serif`;
      try {
        return contextoMedida.measureText(texto).width;
      } catch (error) {
        /* usa la estimación siguiente */
      }
    }
    let em = 0;
    for (const caracter of String(texto)) em += anchoEm(caracter);
    return em * tamano * (negrita ? 1.06 : 1);
  }

  function envolver(texto, negrita, tamano, anchoMax) {
    const limpio = String(texto ?? "")
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+/g, " ")
      .trim();
    if (!limpio) return [];
    const lineas = [];
    for (const parrafo of limpio.split("\n")) {
      const palabras = parrafo.split(" ").filter(Boolean);
      if (!palabras.length) continue;
      let actual = "";
      const empujar = () => {
        if (actual) {
          lineas.push(actual);
          actual = "";
        }
      };
      for (const palabra of palabras) {
        const candidato = actual ? actual + " " + palabra : palabra;
        if (medirTexto(candidato, negrita, tamano) <= anchoMax) {
          actual = candidato;
          continue;
        }
        if (actual) empujar();
        if (medirTexto(palabra, negrita, tamano) <= anchoMax) {
          actual = palabra;
          continue;
        }
        let trozo = "";
        for (const caracter of palabra) {
          if (trozo && medirTexto(trozo + caracter, negrita, tamano) > anchoMax) {
            lineas.push(trozo);
            trozo = caracter;
          } else {
            trozo += caracter;
          }
        }
        actual = trozo;
      }
      empujar();
    }
    return lineas;
  }

  /* ===== Utilidades de formato ===== */
  const numeroPdf = (valor) => String(Math.round(valor * 100) / 100);

  function formatearFecha(iso, idioma) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
    if (!m) return String(iso ?? "");
    return idioma === "en" ? `${m[2]}/${m[3]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
  }

  function formatearMonto(valor, moneda) {
    if (valor === null || valor === undefined || valor === "") return "—";
    if (typeof valor === "string" && !valor.trim()) return "—";
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return "—";
    const texto = numero.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    return moneda === "USD" ? `$${texto}` : `${moneda} ${texto}`;
  }

  function formatearUnitario(item, moneda) {
    const monto = formatearMonto(item && item.precioUnitario, moneda);
    const unidad = String((item && item.catalogo_unidad) || "").replace(/\s+/g, " ").trim();
    if (!unidad || monto === "—") return monto;
    return `${monto} / ${unidad}`;
  }

  /* ===== Construcción del contenido de las páginas ===== */
  function construirPaginas(datos) {
    const idioma = datos && datos.idioma === "en" ? "en" : "es";
    const T = TEXTOS[idioma];
    const folio = String((datos && datos.folio) || "").trim();
    const fecha = formatearFecha(datos && datos.fecha, idioma);
    const negocio = String((datos && datos.negocio) || "").trim();
    const moneda = String((datos && datos.moneda) || "USD").toUpperCase();
    const items = Array.isArray(datos && datos.items) ? datos.items : [];
    const total = Number(datos && datos.total) || 0;
    const datosCliente =
      datos && datos.cliente && typeof datos.cliente === "object" ? datos.cliente : {};
    const limpiar = (valor) => String(valor ?? "").replace(/\s+/g, " ").trim();
    const cliente = limpiar(datosCliente.nombre);
    const direccion = limpiar(datosCliente.direccion);

    const columnas = [];
    let cursorX = MARGEN_X;
    for (const columna of COLUMNAS) {
      columnas.push({ ...columna, x: cursorX });
      cursorX += columna.ancho;
    }
    const anchosInteriores = columnas.map((c) => c.ancho - PAD_X * 2);

    const paginas = [];
    let ops = [];
    let y = 0;

    function textoIzq(x, yBase, cadena, negrita, tamano, gris) {
      const g = numeroPdf(gris);
      ops.push(
        `BT ${g} ${g} ${g} rg ${negrita ? "/F2" : "/F1"} ${numeroPdf(tamano)} Tf 1 0 0 1 ${numeroPdf(x)} ${numeroPdf(yBase)} Tm (${escaparPdf(cadena)}) Tj ET`
      );
    }
    function textoDer(xDerecha, yBase, cadena, negrita, tamano, gris) {
      textoIzq(xDerecha - medirTexto(cadena, negrita, tamano), yBase, cadena, negrita, tamano, gris);
    }
    function textoCentro(xCentro, yBase, cadena, negrita, tamano, gris) {
      textoIzq(xCentro - medirTexto(cadena, negrita, tamano) / 2, yBase, cadena, negrita, tamano, gris);
    }
    function linea(x1, y1, x2, y2, gris, grosor) {
      const g = numeroPdf(gris);
      ops.push(`${g} ${g} ${g} RG ${numeroPdf(grosor)} w ${numeroPdf(x1)} ${numeroPdf(y1)} m ${numeroPdf(x2)} ${numeroPdf(y2)} l S`);
    }
    function rect(x, yRect, ancho, alto, gris) {
      const g = numeroPdf(gris);
      ops.push(`${g} ${g} ${g} rg ${numeroPdf(x)} ${numeroPdf(yRect)} ${numeroPdf(ancho)} ${numeroPdf(alto)} re f`);
    }

    function dibujarCabeceraTabla() {
      const altura = 20;
      rect(MARGEN_X, y - altura, ANCHO_CONTENIDO, altura, 0.93);
      linea(MARGEN_X, y - altura, ANCHO - MARGEN_X, y - altura, 0.55, 0.7);
      const yBase = y - 13.5;
      for (const col of columnas) {
        const etiqueta = col.titulo[idioma];
        if (col.alineacion === "right") textoDer(col.x + col.ancho - PAD_X, yBase, etiqueta, true, 8.3, 0.08);
        else if (col.alineacion === "center") textoCentro(col.x + col.ancho / 2, yBase, etiqueta, true, 8.3, 0.08);
        else textoIzq(col.x + PAD_X, yBase, etiqueta, true, 8.3, 0.08);
      }
      y -= altura;
    }

    function nuevaPagina(primera) {
      ops = [];
      paginas.push(ops);
      if (primera) {
        textoIzq(MARGEN_X, ALTO - 58, T.titulo, true, 18, 0.05);
        if (negocio) textoDer(ANCHO - MARGEN_X, ALTO - 56, negocio, true, 10, 0.2);
        textoIzq(MARGEN_X, ALTO - 78, `${T.folio}: ${folio}`, false, 9, 0.22);
        textoDer(ANCHO - MARGEN_X, ALTO - 78, `${T.fecha}: ${fecha}`, false, 9, 0.22);
        let yCabecera = ALTO - 78;
        const lineasExtra = [];
        if (cliente) {
          lineasExtra.push(...envolver(`${T.cliente}: ${cliente}`, false, 9, ANCHO_CONTENIDO));
        }
        if (direccion) {
          lineasExtra.push(...envolver(`${T.direccion}: ${direccion}`, false, 9, ANCHO_CONTENIDO));
        }
        for (const lineaExtra of lineasExtra) {
          yCabecera -= 14;
          textoIzq(MARGEN_X, yCabecera, lineaExtra, false, 9, 0.22);
        }
        yCabecera -= 10;
        linea(MARGEN_X, yCabecera, ANCHO - MARGEN_X, yCabecera, 0.6, 0.9);
        y = yCabecera;
      } else {
        textoIzq(MARGEN_X, ALTO - 50, T.titulo, true, 11, 0.12);
        textoDer(ANCHO - MARGEN_X, ALTO - 50, `${T.folio}: ${folio}`, false, 8.5, 0.3);
        linea(MARGEN_X, ALTO - 58, ANCHO - MARGEN_X, ALTO - 58, 0.6, 0.8);
        y = ALTO - 58;
      }
      dibujarCabeceraTabla();
    }

    function celdasDeItem(item) {
      const id = String((item && item.catalogo_id) || "").trim();
      const nombre = String((item && item.catalogo_nombre) || "").trim();
      const cantidad = String((item && item.cantidad) ?? "");
      const unitario = formatearUnitario(item, moneda);
      const totalLinea = formatearMonto(item && item.totalLinea, moneda);

      const porColumna = (indice, texto, tamano = 8.5, gris = 0.1) =>
        envolver(texto, false, tamano, anchosInteriores[indice]).map((l) => ({
          texto: l,
          negrita: false,
          tamano,
          gris,
        }));

      const nombreLineas = envolver(nombre, true, 8.6, anchosInteriores[1]).map((l) => ({
        texto: l,
        negrita: true,
        tamano: 8.6,
        gris: 0.06,
      }));
      if (!nombreLineas.length) {
        nombreLineas.push({ texto: "—", negrita: true, tamano: 8.5, gris: 0.06 });
      }

      return [
        porColumna(0, id),
        nombreLineas,
        porColumna(2, cantidad),
        porColumna(3, unitario),
        porColumna(4, totalLinea),
      ];
    }

    function alturaCeldas(celdas) {
      let maxima = 0;
      for (const lineas of celdas) {
        let altura = 0;
        for (const l of lineas) altura += l.tamano * INTERLINEA;
        if (altura > maxima) maxima = altura;
      }
      return Math.max(maxima, 10) + PAD_Y * 2;
    }

    /*
     * Divide una fila demasiado alta en dos segmentos: el prefijo de líneas que
     * cabe en `cupo` (alto de texto disponible) y el resto para la página siguiente.
     * Devuelve null si no cabe ni una línea o si no habría progreso.
     */
    function partirCeldas(celdas, cupo) {
      if (!(cupo > 0)) return null;
      const prefijo = [];
      const resto = [];
      let lineasTomadas = 0;
      let maxAlto = 0;
      for (const lineas of celdas) {
        let alto = 0;
        let i = 0;
        while (i < lineas.length) {
          const h = lineas[i].tamano * INTERLINEA;
          if (i === 0 && h > cupo) return null;
          if (i > 0 && alto + h > cupo) break;
          alto += h;
          i += 1;
        }
        prefijo.push(lineas.slice(0, i));
        resto.push(lineas.slice(i));
        lineasTomadas += i;
        if (alto > maxAlto) maxAlto = alto;
      }
      const quedan = resto.some((lineas) => lineas.length > 0);
      if (!lineasTomadas || !quedan) return null;
      return { prefijo, resto, alto: maxAlto + PAD_Y * 2 };
    }

    function dibujarFila(celdas, altura, cerrarFila = true) {
      const ySuperior = y;
      for (let i = 0; i < columnas.length; i++) {
        const col = columnas[i];
        let cursor = ySuperior - PAD_Y;
        for (const l of celdas[i]) {
          const yBase = cursor - l.tamano * 0.8;
          if (col.alineacion === "right") textoDer(col.x + col.ancho - PAD_X, yBase, l.texto, l.negrita, l.tamano, l.gris);
          else if (col.alineacion === "center") textoCentro(col.x + col.ancho / 2, yBase, l.texto, l.negrita, l.tamano, l.gris);
          else textoIzq(col.x + PAD_X, yBase, l.texto, l.negrita, l.tamano, l.gris);
          cursor -= l.tamano * INTERLINEA;
        }
      }
      y -= altura;
      if (cerrarFila) linea(MARGEN_X, y, ANCHO - MARGEN_X, y, 0.84, 0.5);
    }

    nuevaPagina(true);

    const LIMITE_INFERIOR = MARGEN_INF + 14;
    const Y_TRAS_CABECERA_PAGINA = ALTO - 58 - 20;
    for (const item of items) {
      let restantes = celdasDeItem(item);
      let intentos = 0;
      while (restantes) {
        intentos += 1;
        const alto = alturaCeldas(restantes);
        if (y - alto >= LIMITE_INFERIOR) {
          dibujarFila(restantes, alto, true);
          restantes = null;
          break;
        }
        /* La fila no cabe completa: se parte entre esta página y la siguiente. */
        const cupo = y - LIMITE_INFERIOR - PAD_Y * 2;
        const parte = partirCeldas(restantes, cupo);
        if (parte) {
          dibujarFila(parte.prefijo, parte.alto, false);
          restantes = parte.resto;
          nuevaPagina(false);
          continue;
        }
        /* No cabe ni una línea: si la página ya tiene contenido, se abre otra. */
        const enPaginaNueva = Math.abs(y - Y_TRAS_CABECERA_PAGINA) < 0.01;
        if (!enPaginaNueva && intentos < 100) {
          nuevaPagina(false);
          continue;
        }
        /* Salvaguarda extrema: una sola línea más alta que la página. */
        dibujarFila(restantes, alto, true);
        restantes = null;
      }
    }

    /* Cierre: total y nota obligatoria al pie */
    const notaLineas = envolver(T.nota, false, 7.8, ANCHO_CONTENIDO - 16);
    let alturaNota = 0;
    for (const _l of notaLineas) alturaNota += 7.8 * 1.32;
    const requerido = 8 + 20 + 16 + alturaNota + 18;
    if (y - requerido < MARGEN_INF + 14) nuevaPagina(false);

    y -= 10;
    const montoTotal = formatearMonto(total, moneda);
    const anchoMontoTotal = medirTexto(montoTotal, true, 10.5);
    textoDer(
      columnas[4].x + columnas[4].ancho - PAD_X - anchoMontoTotal - 12,
      y - 9,
      `${T.totalEstimado}:`,
      true,
      10,
      0.14
    );
    textoDer(columnas[4].x + columnas[4].ancho - PAD_X, y - 9, montoTotal, true, 10.5, 0.05);
    y -= 17;
    linea(MARGEN_X, y, ANCHO - MARGEN_X, y, 0.4, 1);

    y -= 20;
    const notaX = MARGEN_X + 8;
    for (const lineaNota of notaLineas) {
      textoIzq(notaX, y - 7.8 * 0.8, lineaNota, false, 7.8, 0.35);
      y -= 7.8 * 1.32;
    }

    /* Pie de página: numeración */
    const totalPaginas = paginas.length;
    paginas.forEach((opsPagina, indice) => {
      const etiqueta = T.pagina(indice + 1, totalPaginas);
      const anchoEtiqueta = medirTexto(etiqueta, false, 7.5);
      opsPagina.push(
        `BT 0.5 0.5 0.5 rg /F1 7.5 Tf 1 0 0 1 ${numeroPdf((ANCHO - anchoEtiqueta) / 2)} 26 Tm (${escaparPdf(etiqueta)}) Tj ET`
      );
    });

    return paginas;
  }

  /* ===== Ensamblado del archivo PDF ===== */
  function ensamblarPdf(paginas) {
    const objetos = [];
    objetos[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    objetos[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objetos[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";

    const idsPaginas = [];
    let siguiente = 5;
    for (const opsPagina of paginas) {
      const idPagina = siguiente++;
      const idContenido = siguiente++;
      idsPaginas.push(idPagina);
      const flujo = opsPagina.join("\n");
      objetos[idContenido] = `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`;
      objetos[idPagina] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ANCHO} ${ALTO}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${idContenido} 0 R >>`;
    }
    objetos[2] = `<< /Type /Pages /Kids [${idsPaginas.map((id) => `${id} 0 R`).join(" ")}] /Count ${idsPaginas.length} >>`;

    const bytes = [];
    const empujar = (texto) => {
      for (let i = 0; i < texto.length; i++) bytes.push(texto.charCodeAt(i) & 0xff);
    };
    empujar("%PDF-1.4\n");
    bytes.push(0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a);

    const offsets = [];
    for (let i = 1; i < objetos.length; i++) {
      offsets[i] = bytes.length;
      empujar(`${i} 0 obj\n${objetos[i]}\nendobj\n`);
    }
    const inicioXref = bytes.length;
    empujar(`xref\n0 ${objetos.length}\n`);
    empujar("0000000000 65535 f \n");
    for (let i = 1; i < objetos.length; i++) {
      empujar(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }
    empujar(`trailer\n<< /Size ${objetos.length} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF\n`);
    return new Uint8Array(bytes);
  }

  /* ===== API pública ===== */
  function generarBytes(datos) {
    return ensamblarPdf(construirPaginas(datos || {}));
  }

  function generarBlob(datos) {
    return new Blob([generarBytes(datos)], { type: "application/pdf" });
  }

  function nombreArchivo(datos) {
    const idioma = datos && datos.idioma === "en" ? "en" : "es";
    const folio = String((datos && datos.folio) || "pedido").replace(/[^A-Za-z0-9._-]+/g, "-") || "pedido";
    return TEXTOS[idioma].archivo(folio);
  }

  function descargar(datos) {
    const blob = generarBlob(datos);
    const url = URL.createObjectURL(blob);
    const nombre = nombreArchivo(datos);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombre;
    enlace.rel = "noopener";
    enlace.style.display = "none";
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return nombre;
  }

  window.PdfOrden = { generarBytes, generarBlob, descargar, nombreArchivo, TEXTOS };
})();
