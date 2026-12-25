/*
 * site-config.js — Configuración pública del sitio (data/site-config.json).
 * Carga tolerante: si el archivo falta o falla, usa valores por defecto (vacíos)
 * sin romper la página. Expone window.SitioConfig.
 */
(() => {
  "use strict";

  const URL_CONFIG = "data/site-config.json";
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

  function cargar() {
    if (promesa) return promesa;
    promesa = fetch(URL_CONFIG, { cache: "no-store" })
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error("HTTP " + respuesta.status);
        return respuesta.json();
      })
      .catch((error) => {
        console.warn("No se pudo cargar data/site-config.json; se usan valores por defecto.", error);
        return {};
      })
      .then(normalizar);
    return promesa;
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

  function esTelefono(valor) {
    return soloDigitos(valor).length >= 5;
  }

  function esCorreo(valor) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto(valor));
  }

  function formatearMonto(valor, config) {
    const numero = Number(valor);
    if (!Number.isFinite(numero)) return "—";
    const moneda = (config && config.moneda) || DEFECTOS.moneda;
    const idioma = (config && config.idioma) || DEFECTOS.idioma;
    try {
      return new Intl.NumberFormat(idioma, { style: "currency", currency: moneda }).format(numero);
    } catch (error) {
      return `$${numero.toFixed(2)}`;
    }
  }

  window.SitioConfig = {
    DEFECTOS,
    cargar,
    normalizar,
    soloDigitos,
    telefonoEnlace,
    esTelefono,
    esCorreo,
    formatearMonto,
  };
})();
