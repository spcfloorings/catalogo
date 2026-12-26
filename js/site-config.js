/*
 * site-config.js — Configuración pública del sitio (data/site-config.json).
 * Carga tolerante: si el archivo falta, tarda demasiado o falla, usa valores
 * por defecto (vacíos) sin romper la página. Expone window.SitioConfig.
 */
(() => {
  "use strict";

  const URL_CONFIG = "data/site-config.json";
  const TIEMPO_CONFIG_MS = 11000;
  const DEFECTOS = {
    nombre_negocio: "",
    telefono_llamadas: "",
    telefono_sms: "",
    whatsapp: "",
    correo_contacto: "",
    moneda: "USD",
    idioma: "es-US",
  };

  const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");

  function normalizar(datos) {
    const d = datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
    return {
      nombre_negocio: texto(d.nombre_negocio),
      telefono_llamadas: texto(d.telefono_llamadas),
      telefono_sms: texto(d.telefono_sms),
      whatsapp: texto(d.whatsapp),
      correo_contacto: texto(d.correo_contacto),
      moneda: (texto(d.moneda) || DEFECTOS.moneda).toUpperCase(),
      idioma: texto(d.idioma) || DEFECTOS.idioma,
    };
  }

  let promesa = null;

  function pedirConfig() {
    const controlador = typeof AbortController === "function" ? new AbortController() : null;
    let temporizador = null;
    if (controlador) {
      temporizador = setTimeout(() => {
        try {
          controlador.abort();
        } catch (error) {
          /* ya abortado */
        }
      }, TIEMPO_CONFIG_MS);
    }
    return fetch(URL_CONFIG, {
      cache: "no-store",
      signal: controlador ? controlador.signal : undefined,
    })
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
        return respuesta.json().then((datos) => ({ ok: true, datos }));
      })
      .catch((error) => {
        console.warn("No se pudo cargar data/site-config.json; se usan valores por defecto.", error);
        return { ok: false, datos: {} };
      })
      .finally(() => {
        if (temporizador) clearTimeout(temporizador);
      });
  }

  function cargar(forzar) {
    if (promesa && !forzar) return promesa;
    const actual = pedirConfig().then((resultado) => {
      /* Si falló, no se cachea el fallo para permitir reintentos. */
      if (!resultado.ok && promesa === actual) promesa = null;
      return normalizar(resultado.datos);
    });
    promesa = actual;
    return actual;
  }

  function soloDigitos(valor) {
    return String(valor ?? "").replace(/\D+/g, "");
  }

  /* Número para enlaces tel:/sms: conserva el "+" inicial si el dato lo trae. */
  function telefonoEnlace(valor) {
    const crudo = texto(valor);
    const digitos = soloDigitos(crudo);
    if (!digitos) return "";
    return (crudo.startsWith("+") ? "+" : "") + digitos;
  }

  /*
   * Normaliza a E.164 de EE. UU.: 10 dígitos → +1XXXXXXXXXX; 11 que empiezan
   * por 1 → +1XXXXXXXXXX; si ya trae "+" o código de país (11–15 dígitos) se
   * conserva. Devuelve "" si no es un teléfono válido.
   */
  function normalizarTelefonoE164(valor) {
    const crudo = texto(valor);
    const digitos = soloDigitos(crudo);
    if (!digitos) return "";
    if (digitos.length === 10) return "+1" + digitos;
    if (digitos.length === 11 && digitos.startsWith("1")) return "+" + digitos;
    if (crudo.startsWith("+") && digitos.length >= 8 && digitos.length <= 15) return "+" + digitos;
    if (digitos.length >= 11 && digitos.length <= 15) return "+" + digitos;
    return "";
  }

  /* Solo dígitos listos para https://wa.me/<digitos>; "" si no es válido. */
  function whatsappEnlace(valor) {
    const digitos = soloDigitos(normalizarTelefonoE164(valor));
    if (digitos.length < 10 || digitos.length > 15) return "";
    return digitos;
  }

  function esTelefono(valor) {
    const digitos = soloDigitos(valor);
    return digitos.length >= 7 && digitos.length <= 15;
  }

  function esWhatsapp(valor) {
    return Boolean(whatsappEnlace(valor));
  }

  /*
   * URL sms: que abre la app de mensajes con el cuerpo listo.
   * iOS/iPadOS usa "&body="; Android y otros usan "?body=".
   */
  function construirSmsUrl(numero, textoMensaje, esIOS) {
    const e164 = normalizarTelefonoE164(numero);
    if (!e164) return "";
    const cuerpo = encodeURIComponent(String(textoMensaje ?? ""));
    return esIOS ? `sms:${e164}&body=${cuerpo}` : `sms:${e164}?body=${cuerpo}`;
  }

  function esCorreo(valor) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto(valor));
  }

  function montoValido(valor) {
    if (typeof valor !== "number" && typeof valor !== "string") return false;
    if (typeof valor === "string" && !valor.trim()) return false;
    return Number.isFinite(Number(valor));
  }

  function formatearMonto(valor, config, decimalesMax) {
    if (!montoValido(valor)) return "—";
    const numero = Number(valor);
    const moneda = (config && config.moneda) || DEFECTOS.moneda;
    const idioma = (config && config.idioma) || DEFECTOS.idioma;
    const maximo = Number.isInteger(decimalesMax) && decimalesMax >= 2
      ? Math.min(decimalesMax, 4)
      : 2;
    try {
      return new Intl.NumberFormat(idioma, {
        style: "currency",
        currency: moneda,
        minimumFractionDigits: 2,
        maximumFractionDigits: maximo,
      }).format(numero);
    } catch (error) {
      const textoNumero = numero.toFixed(maximo);
      return moneda === "USD" ? `$${textoNumero}` : `${moneda} ${textoNumero}`;
    }
  }

  window.SitioConfig = {
    DEFECTOS,
    cargar,
    normalizar,
    soloDigitos,
    telefonoEnlace,
    normalizarTelefonoE164,
    whatsappEnlace,
    esTelefono,
    esWhatsapp,
    construirSmsUrl,
    esCorreo,
    formatearMonto,
  };
})();
