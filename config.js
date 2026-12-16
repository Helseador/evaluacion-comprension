/* ==========================================================================
   CONFIGURACIÓN — esto es lo único que hay que editar para publicar
   ========================================================================== */

window.EVALUACION = {

  /* 1) Dirección del Web App de Google Apps Script.
        Se obtiene al desplegar apps-script/Codigo.gs
        (Implementar → Nueva implementación → Aplicación web).
        Debe terminar en /exec

        Ejemplo:
        webhookUrl: "https://script.google.com/macros/s/AKfycb.../exec"
  */
  webhookUrl: "https://script.google.com/macros/s/AKfycbxNadzmRwg_rPGfajgolc0jTAPULEXwgrxNSxm31-KTwDYd9iL4sGVVF7ob65B2p-Tm/exec",

  /* 2) Evaluación por defecto (la que usa index.html).
        Las páginas evaluacion-2.html, evaluacion-3.html… lo sobrescriben. */
  evaluacion: "1",

  /* 3) Título opcional. Si lo deja vacío, cada página usa el suyo. */
  titulo: "",

  /* 4) Mensaje corto bajo el título (opcional) */
  subtitulo: ""
};
