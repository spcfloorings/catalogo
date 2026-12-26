/*
 * menu-lateral.js — Menú lateral (drawer) con navegación y contacto directo.
 * Enlaces 100% estáticos: tel:, sms: (mensaje libre) y mailto: (mensaje libre).
 * Los datos salen de data/site-config.json; si faltan, la opción se oculta.
 */
(() => {
  "use strict";

  const botonAbrir = document.getElementById("menu-abrir");
  const panel = document.getElementById("menu-lateral");
  const fondo = document.getElementById("menu-fondo");
  const botonCerrar = document.getElementById("menu-cerrar");
  if (!botonAbrir || !panel || !fondo || !botonCerrar) return;

  let ultimoFoco = null;
  let cerrando = false;
  let temporizadorCierre = null;

  function enfocables() {
    return Array.from(
      panel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter((nodo) => !nodo.hidden && !nodo.closest("[hidden]"));
  }

  function abrir() {
    if (!panel.hidden && !cerrando) return;
    if (temporizadorCierre) {
      window.clearTimeout(temporizadorCierre);
      temporizadorCierre = null;
    }
    if (!cerrando) {
      ultimoFoco =
        document.activeElement && document.activeElement !== document.body
          ? document.activeElement
          : botonAbrir;
    }
    cerrando = false;
    panel.classList.remove("drawer--saliendo");
    fondo.classList.remove("drawer-fondo--saliendo");
    panel.hidden = false;
    fondo.hidden = false;
    botonAbrir.setAttribute("aria-expanded", "true");
    document.documentElement.classList.add("menu-abierto");
    document.body.classList.add("menu-abierto");
    const lista = enfocables();
    try {
      (lista[0] || panel).focus();
    } catch (error) {
      /* sin foco disponible */
    }
  }

  function cerrar(devolverFoco = true) {
    if (panel.hidden || cerrando) return;
    cerrando = false;
    if (temporizadorCierre) {
      window.clearTimeout(temporizadorCierre);
      temporizadorCierre = null;
    }
    panel.hidden = true;
    fondo.hidden = true;
    panel.classList.remove("drawer--saliendo");
    fondo.classList.remove("drawer-fondo--saliendo");
    botonAbrir.setAttribute("aria-expanded", "false");
    document.documentElement.classList.remove("menu-abierto");
    document.body.classList.remove("menu-abierto");
    if (devolverFoco && ultimoFoco && typeof ultimoFoco.focus === "function") {
      try {
        ultimoFoco.focus();
      } catch (error) {
        /* sin foco disponible */
      }
    }
    ultimoFoco = null;
  }

  botonAbrir.addEventListener("click", () => {
    if (panel.hidden || cerrando) abrir();
    else cerrar();
  });
  botonCerrar.addEventListener("click", () => cerrar());
  fondo.addEventListener("click", () => cerrar());

  panel.addEventListener("click", (evento) => {
    const enlace = evento.target && evento.target.closest ? evento.target.closest("a[href]") : null;
    if (enlace) cerrar(false);
  });

  document.addEventListener("keydown", (evento) => {
    if (panel.hidden) return;
    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrar();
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

  /* ===== Contacto y datos del negocio ===== */
  function configurarContacto(config) {
    if (!window.SitioConfig) return;
    const Sitio = window.SitioConfig;
    let visibles = 0;

    const llamada = document.getElementById("contacto-llamadas");
    if (llamada) {
      if (Sitio.esTelefono(config.telefono_llamadas)) {
        llamada.href = "tel:" + Sitio.telefonoEnlace(config.telefono_llamadas);
        llamada.closest("li").hidden = false;
        visibles++;
      } else {
        llamada.removeAttribute("href");
        llamada.closest("li").hidden = true;
      }
    }

    const sms = document.getElementById("contacto-sms");
    if (sms) {
      if (Sitio.esTelefono(config.telefono_sms)) {
        /* Mensaje libre del visitante: sin cuerpo prellenado. */
        sms.href = "sms:" + Sitio.telefonoEnlace(config.telefono_sms);
        sms.closest("li").hidden = false;
        visibles++;
      } else {
        sms.removeAttribute("href");
        sms.closest("li").hidden = true;
      }
    }

    const email = document.getElementById("contacto-email");
    if (email) {
      if (Sitio.esCorreo(config.correo_contacto)) {
        /* Mensaje libre: sin asunto ni cuerpo prellenados. */
        email.href = "mailto:" + config.correo_contacto;
        email.closest("li").hidden = false;
        visibles++;
      } else {
        email.removeAttribute("href");
        email.closest("li").hidden = true;
      }
    }

    const aviso = document.getElementById("menu-contacto-vacio");
    if (aviso) aviso.hidden = visibles > 0;

    const negocio = document.getElementById("menu-negocio");
    if (negocio) {
      if (config.nombre_negocio) {
        negocio.textContent = config.nombre_negocio;
        negocio.hidden = false;
      } else {
        negocio.textContent = "";
        negocio.hidden = true;
      }
    }
  }

  if (window.SitioConfig) {
    window.SitioConfig.cargar().then(configurarContacto);
  } else {
    const aviso = document.getElementById("menu-contacto-vacio");
    if (aviso) aviso.hidden = false;
  }
})();
