/**
 * ============================================================================
 *  EVALUACIONES EN LÍNEA — receptor de respuestas (Google Apps Script)
 * ============================================================================
 *
 *  Recibe lo que envía el formulario publicado en GitHub Pages y lo guarda en
 *  una hoja de cálculo de Google. Soporta varias evaluaciones, cada una con
 *  sus propias preguntas, su propia hoja y su propia clave.
 *
 *  CÓMO AGREGAR UNA EVALUACIÓN NUEVA:
 *    1. Agregue un bloque en EVALUACIONES (abajo) con sus preguntas y opciones.
 *    2. Cree la página del formulario en el repo (copie index.html y cambie
 *       las preguntas y el id en window.EVALUACION.evaluacion).
 *    3. Abra …/exec?setup=1&e=<id> para crear su hoja.
 *
 *  La hoja de cada evaluación tiene dos pestañas: "Respuestas" y "Clave".
 *
 *  Comprobaciones (abra la URL en el navegador):
 *    …/exec?diag=1&e=2   → estado de la evaluación 2
 *    …/exec?setup=1&e=2  → crea/repara la hoja de la evaluación 2
 * ============================================================================
 */

var CONFIG = {
  titulo: 'Evaluación de comprensión',
  hojaRespuestas: 'Respuestas',
  hojaClave: 'Clave',
  nombreMinimo: 5,
  patronDocumento: '^[0-9A-Za-z]{4,15}$',

  /* Si no hay hoja configurada, el script la crea en el primer envío. */
  autoCrear: true,

  /* Opcional: fije aquí el ID de la hoja de la evaluación 1 si prefiere no
     depender de las propiedades del script. Solo aplica a la evaluación 1. */
  hojaId: '',

  /* URL del panel de resultados publicado en GitHub Pages. */
  panelUrl: 'https://helseador.github.io/evaluacion-comprension/resultados.html',

  /* Página del formulario de cada evaluación (para los enlaces del setup). */
  formularioUrl: 'https://helseador.github.io/evaluacion-comprension/'
};

var EVAL_DEFECTO = '1';

/* ============================================================================
   DEFINICIÓN DE LAS EVALUACIONES
   Cada evaluación: nombre visible, preguntas y opciones.
   El id de cada pregunta debe coincidir con el name="pN" del formulario.
   ============================================================================ */
var EVALUACIONES = {

  '1': {
    nombre: 'Evaluación 1 — Comprensión',
    preguntas: [
      { id: 'p1', texto: 'Después de una comida rica en carbohidratos, ¿qué hormona predomina?',
        opciones: ['Glucagón', 'Insulina', 'Cortisol'] },
      { id: 'p2', texto: '¿Qué sucede cuando disminuye la insulina durante el ayuno?',
        opciones: ['Aumenta el almacenamiento de triglicéridos', 'Se favorece la movilización de reservas', 'Se detiene la gluconeogénesis'] },
      { id: 'p3', texto: '¿Qué órgano produce la mayor parte de los cuerpos cetónicos?',
        opciones: ['Cerebro', 'Músculo', 'Hígado'] },
      { id: 'p4', texto: '¿El cerebro deja de utilizar glucosa cuando aumenta la cetosis?',
        opciones: ['Sí, por completo', 'No, aumenta el uso de cetonas pero conserva necesidades de glucosa', 'Solo utiliza lactato'] },
      { id: 'p5', texto: '¿Qué diferencia hay entre beta-oxidación y cetogénesis?',
        opciones: ['Son el mismo proceso', 'La beta-oxidación genera acetil-CoA; la cetogénesis genera cuerpos cetónicos', 'La cetogénesis degrada glucógeno'] }
    ]
  },

  '2': {
    nombre: 'Evaluación 2 — Conocimientos KETOLance',
    preguntas: [
      { id: 'p1', texto: '¿Cuál es la relación cetogénica de KETOLance® y cómo se expresa?',
        opciones: [
          'A. 3:1, grasa frente a proteína.',
          'B. 4:1, grasa frente a carbohidratos disponibles más proteína.',
          'C. 2:1, grasa frente a carbohidratos totales.',
          'D. 1:1, grasa frente a proteína más carbohidratos.'
        ] },
      { id: 'p2', texto: '¿En cuáles de las siguientes condiciones está indicado KETOLance® según su ficha técnica?',
        opciones: [
          'A. Diabetes mellitus tipo 2 y obesidad infantil.',
          'B. Epilepsia refractaria, síndrome de West, síndrome de Lennox-Gastaut y deficiencia de GLUT-1.',
          'C. Enfermedad celíaca y alergia a la proteína de leche de vaca.',
          'D. Desnutrición aguda y enfermedad renal crónica.'
        ] },
      { id: 'p3', texto: '¿Cuál es el procedimiento de preparación indicado en la ficha técnica para obtener 100 ml de producto reconstituido?',
        opciones: [
          'A. Mezclar 15 g de producto con 85 ml de agua ligeramente tibia.',
          'B. Mezclar 20 g de producto con 100 ml de agua.',
          'C. Mezclar 10 g de producto con 90 ml de agua fría.',
          'D. Mezclar 30 g de producto con 70 ml de agua.'
        ] },
      { id: 'p4', texto: '¿Qué componentes de ácidos grasos poliinsaturados se destacan en la composición de KETOLance®?',
        opciones: [
          'A. EPA y ácido linoleico.',
          'B. DHA y ácido araquidónico (AA).',
          'C. Ácido oleico y ácido palmítico.',
          'D. Ácido esteárico y ácido láurico.'
        ] },
      { id: 'p5', texto: '¿Qué parámetros recomienda monitorizar la ficha técnica durante el tratamiento con KETOLance®?',
        opciones: [
          'A. Glucosa, lípidos plasmáticos, posible formación de cálculos renales y adecuado desarrollo infantil.',
          'B. Únicamente glucosa y hemoglobina glicosilada.',
          'C. Exclusivamente función hepática y hemograma.',
          'D. Únicamente peso corporal y perímetro cefálico.'
        ] }
    ]
  }
};

var PROPIEDAD_HOJA = 'HOJA_ID';                  // evaluación 1 (compatibilidad)
var PROPIEDAD_HOJAS = 'HOJAS_POR_EVALUACION';    // JSON {"1":"id","2":"id"}
var PROPIEDAD_TOKEN = 'TOKEN_PANEL';


/* ==========================================================================
   PUNTO DE ENTRADA — el formulario hace POST aquí
   ========================================================================== */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);

    var p = (e && e.parameter) || {};
    var evId = String(p.evaluacion || EVAL_DEFECTO);
    var ev = evaluacion_(evId);
    var preguntas = ev.preguntas;

    var nombre = String(p.nombre || '').replace(/\s+/g, ' ').trim();
    var documento = String(p.documento || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();

    if (nombre.length < CONFIG.nombreMinimo) {
      return respuesta_('Datos incompletos', 'Falta el nombre completo.', false);
    }
    if (!new RegExp(CONFIG.patronDocumento).test(documento)) {
      return respuesta_('Datos incompletos', 'El número de documento no es válido.', false);
    }

    var elegidas = [];
    for (var i = 0; i < preguntas.length; i++) {
      var q = preguntas[i];
      var valor = String(p[q.id] || '').trim();
      if (q.opciones.indexOf(valor) === -1) {
        return respuesta_('Datos incompletos',
          'La pregunta ' + (i + 1) + ' quedó sin responder o con un valor no válido.', false);
      }
      elegidas.push(valor);
    }

    var hoja = hojaRespuestas_(ev.id);
    var envios = contarEnvios_(hoja, documento) + 1;
    var aciertos = calcularAciertos_(elegidas, ev);

    hoja.appendRow([
      new Date(),
      nombre,
      documento
    ].concat(elegidas).concat([
      aciertos === null ? '' : aciertos,
      envios,
      String(p.origen || ''),
      String(p.fecha_cliente || '')
    ]));

    return respuesta_('¡Listo!', 'Sus respuestas quedaron registradas.', true);

  } catch (err) {
    console.error(err);
    var detalle = String((err && err.message) || err);
    return respuesta_('No se pudo registrar', 'No se pudo guardar. Detalle técnico: ' + detalle, false);
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}


function doGet(e) {
  var q = (e && e.parameter) || {};
  if (q.diag) return diagnostico_(q);
  if (q.setup) return setup_(q);
  if (q.datos) return datos_(q);
  if (q.limpiar) return limpiar_(q);

  var html =
    '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
    '<title>Receptor activo</title>' +
    '<style>body{font-family:system-ui,Segoe UI,sans-serif;background:#eef2f7;color:#13232f;' +
    'display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px}' +
    '.c{background:#fff;border:1px solid #dbe4ec;border-radius:14px;padding:36px 34px;max-width:520px;' +
    'box-shadow:0 10px 30px rgba(16,40,60,.08)}h1{margin:0 0 10px;font-size:20px;color:#0d7a6f}' +
    'p{margin:0 0 8px;color:#5f7485;font-size:14.5px;line-height:1.5}code{background:#eef2f7;' +
    'padding:2px 6px;border-radius:4px;font-size:13px}a{color:#0d7a6f}</style></head><body><div class="c">' +
    '<h1>✓ Receptor activo</h1>' +
    '<p>Este enlace está recibiendo las respuestas de la evaluación.</p>' +
    '<p><a href="?setup=1&e=' + EVAL_DEFECTO + '">Crear o reparar la hoja</a> · ' +
    '<a href="?diag=1&e=' + EVAL_DEFECTO + '">Ver estado</a></p>' +
    '</div></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('Receptor activo')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}


/* ==========================================================================
   INSTALACIÓN
   ========================================================================== */

/** Crea o repara las hojas de todas las evaluaciones definidas. */
function configurar() {
  var urls = [];
  for (var id in EVALUACIONES) {
    if (!Object.prototype.hasOwnProperty.call(EVALUACIONES, id)) continue;
    var ss = obtenerHoja_(id);
    urls.push(id + ': ' + ss.getUrl());
    console.log(EVALUACIONES[id].nombre + ' → ' + ss.getUrl());
  }
  return urls.join('\n');
}


/** Muestra la dirección del Web App ya desplegado. */
function desplegar() {
  var url = ScriptApp.getService().getUrl();
  console.log('URL para config.js: ' + url);
  return url;
}


/** Escribe una fila de prueba en la evaluación 1. */
function probar() {
  var ev = evaluacion_('1');
  var hoja = hojaRespuestas_(ev.id);
  hoja.appendRow([new Date(), 'PRUEBA (borrar)', '000000']
    .concat(ev.preguntas.map(function (q) { return q.opciones[0]; }))
    .concat(['', 1, 'prueba', new Date().toISOString()]));
  console.log('Fila de prueba agregada en ' + ev.nombre);
}


/* ==========================================================================
   EVALUACIONES / HOJAS
   ========================================================================== */

function evaluacion_(id) {
  var k = String(id || EVAL_DEFECTO);
  if (!EVALUACIONES[k]) k = EVAL_DEFECTO;
  return { id: k, nombre: EVALUACIONES[k].nombre, preguntas: EVALUACIONES[k].preguntas };
}

function leerMapa_() {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty(PROPIEDAD_HOJAS);
    return raw ? (JSON.parse(raw) || {}) : {};
  } catch (e) {
    return {};
  }
}

function guardarMapa_(mapa) {
  PropertiesService.getScriptProperties().setProperty(PROPIEDAD_HOJAS, JSON.stringify(mapa));
}

function idHoja_(evId) {
  var mapa = leerMapa_();
  if (mapa[evId]) return mapa[evId];

  // Migración: la hoja de la evaluación 1 podía estar en HOJA_ID
  if (String(evId) === '1') {
    var fijo = CONFIG.hojaId && String(CONFIG.hojaId).trim();
    var viejo = fijo || PropertiesService.getScriptProperties().getProperty(PROPIEDAD_HOJA);
    if (viejo) {
      mapa[evId] = viejo;
      guardarMapa_(mapa);
      return viejo;
    }
  }
  return '';
}

/** Abre la hoja de la evaluación o la crea si no existe. */
function obtenerHoja_(evId) {
  var ev = evaluacion_(evId);
  var id = idHoja_(ev.id);

  if (id) {
    try {
      var ss = SpreadsheetApp.openById(id);
      if (ss) return ss;
    } catch (e) {
      if (!CONFIG.autoCrear) throw new Error('No se pudo abrir la hoja de ' + ev.nombre + ': ' + e.message);
    }
  }

  if (!CONFIG.autoCrear) {
    throw new Error('Falta ejecutar configurar() una vez.');
  }

  var nueva = SpreadsheetApp.create('Respuestas — ' + ev.nombre);
  var mapa = leerMapa_();
  mapa[ev.id] = nueva.getId();
  guardarMapa_(mapa);
  inicializar_(nueva, ev);
  return nueva;
}

function hojaRespuestas_(evId) {
  var ev = evaluacion_(evId);
  var ss = obtenerHoja_(ev.id);
  var hoja = ss.getSheetByName(CONFIG.hojaRespuestas);
  if (!hoja) throw new Error('No existe la pestaña ' + CONFIG.hojaRespuestas);
  return hoja;
}

/** Deja la hoja con encabezados y la pestaña de clave. Idempotente. */
function inicializar_(ss, ev) {
  ev = ev || evaluacion_('1');
  var preguntas = ev.preguntas;

  var hoja = ss.getSheetByName(CONFIG.hojaRespuestas) || ss.insertSheet(CONFIG.hojaRespuestas, 0);
  var encabezados = ['Marca temporal', 'Nombre completo', 'Documento de identidad']
    .concat(preguntas.map(function (q, i) { return 'P' + (i + 1); }))
    .concat(['Aciertos', 'Envíos', 'Origen', 'Fecha del equipo']);

  if (hoja.getLastRow() === 0) {
    hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados]);
  }
  hoja.getRange(1, 1, 1, encabezados.length)
    .setFontWeight('bold')
    .setBackground('#0d7a6f')
    .setFontColor('#ffffff');
  hoja.setFrozenRows(1);
  hoja.setColumnWidth(1, 150);
  hoja.setColumnWidth(2, 220);
  hoja.setColumnWidth(3, 130);
  // El documento se guarda como texto: conserva ceros a la izquierda
  try { hoja.getRange('C2:C').setNumberFormat('@'); } catch (e) {}

  var clave = ss.getSheetByName(CONFIG.hojaClave);
  if (!clave) {
    clave = ss.insertSheet(CONFIG.hojaClave);
    clave.getRange(1, 1, 1, 2).setValues([['Pregunta', 'Opción correcta (llene la columna B)']]);
    clave.getRange(1, 1, 1, 2)
      .setFontWeight('bold')
      .setBackground('#e6f4f1')
      .setFontColor('#08564e');
    var filas = preguntas.map(function (q, i) { return ['P' + (i + 1) + '. ' + q.texto, '']; });
    clave.getRange(2, 1, filas.length, 2).setValues(filas);
    clave.setColumnWidth(1, 560);
    clave.setColumnWidth(2, 360);
    for (var i = 0; i < preguntas.length; i++) {
      var regla = SpreadsheetApp.newDataValidation()
        .requireValueInList(preguntas[i].opciones, true)
        .setAllowInvalid(false)
        .build();
      clave.getRange(i + 2, 2).setDataValidation(regla);
    }
    clave.setFrozenRows(1);
  }

  // Borra la pestaña vacía que Sheets crea por defecto
  var hojas = ss.getSheets();
  if (hojas.length > 2) {
    var primera = hojas[0];
    if (primera.getLastRow() === 0 &&
        primera.getName() !== CONFIG.hojaRespuestas &&
        primera.getName() !== CONFIG.hojaClave) {
      ss.deleteSheet(primera);
    }
  }
  return ss;
}

function contarEnvios_(hoja, documento) {
  var ultima = hoja.getLastRow();
  if (ultima < 2) return 0;
  var docs = hoja.getRange(2, 3, ultima - 1, 1).getValues();
  var n = 0;
  for (var i = 0; i < docs.length; i++) {
    if (String(docs[i][0]).trim() === documento) n++;
  }
  return n;
}

/** Devuelve el número de aciertos o null si esa evaluación no tiene clave. */
function calcularAciertos_(elegidas, ev) {
  ev = ev || evaluacion_('1');
  var ss, clave;
  try {
    ss = obtenerHoja_(ev.id);
    clave = ss.getSheetByName(CONFIG.hojaClave);
  } catch (e) {
    return null;
  }
  if (!clave) return null;

  var filas = Math.max(0, clave.getLastRow() - 1);
  if (filas < ev.preguntas.length) return null;

  var valores = clave.getRange(2, 2, ev.preguntas.length, 1).getValues();
  var hayClave = false;
  for (var i = 0; i < valores.length; i++) {
    if (String(valores[i][0]).trim() !== '') hayClave = true;
  }
  if (!hayClave) return null;

  var aciertos = 0;
  for (var j = 0; j < ev.preguntas.length; j++) {
    var correcta = String(valores[j][0] || '').trim();
    if (correcta && correcta === elegidas[j]) aciertos++;
  }
  return aciertos;
}


/* ==========================================================================
   PANEL DE RESULTADOS (JSONP)
   ========================================================================== */

function token_() {
  var props = PropertiesService.getScriptProperties();
  var t = props.getProperty(PROPIEDAD_TOKEN);
  if (!t) {
    t = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
    props.setProperty(PROPIEDAD_TOKEN, t);
  }
  return t;
}

function formatear_(v) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  }
  return String(v || '');
}

/** Devuelve la clave cargada (pregunta -> opción correcta). */
function leerClave_(ev) {
  var salida = {};
  try {
    var ss = obtenerHoja_(ev.id);
    var clave = ss.getSheetByName(CONFIG.hojaClave);
    if (!clave || clave.getLastRow() < 2) return salida;
    var filas = Math.min(ev.preguntas.length, clave.getLastRow() - 1);
    var v = clave.getRange(2, 2, filas, 1).getValues();
    for (var i = 0; i < filas; i++) {
      var txt = String(v[i][0]).trim();
      if (txt) salida[ev.preguntas[i].id] = txt;
    }
  } catch (e) {}
  return salida;
}

/**
 * …/exec?datos=1&t=TOKEN&callback=fn&e=2
 * JSONP para que el panel de GitHub Pages pueda leer las respuestas.
 */
function datos_(q) {
  var cb = String(q.callback || '').replace(/[^A-Za-z0-9_$.]/g, '');
  var salida;

  if (String(q.t || '') !== token_()) {
    salida = { ok: false, error: 'Token inválido' };
  } else {
    try {
      var ev = evaluacion_(q.e || EVAL_DEFECTO);
      var ss = obtenerHoja_(ev.id);
      var hoja = ss.getSheetByName(CONFIG.hojaRespuestas);
      var n = ev.preguntas.length;
      var ancho = 3 + n + 4;
      var filas = [];
      if (hoja && hoja.getLastRow() > 1) {
        filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, ancho).getValues();
      }

      var clave = leerClave_(ev);
      var respuestas = [];
      var conteo = {};

      for (var i = 0; i < filas.length; i++) {
        var f = filas[i];
        var doc = String(f[2]).trim();
        conteo[doc] = (conteo[doc] || 0) + 1;

        var resp = {};
        for (var j = 0; j < n; j++) {
          resp[ev.preguntas[j].id] = String(f[3 + j]);
        }

        respuestas.push({
          ts: formatear_(f[0]),
          nombre: String(f[1]),
          documento: doc,
          respuestas: resp,
          aciertos: String(f[3 + n]).trim() === '' ? null : Number(f[3 + n]),
          envios: 1
        });
      }
      for (var k = 0; k < respuestas.length; k++) {
        respuestas[k].envios = conteo[respuestas[k].documento] || 1;
      }
      respuestas.sort(function (a, b) {
        return String(b.ts).localeCompare(String(a.ts));
      });

      var preguntas = [];
      for (var x = 0; x < ev.preguntas.length; x++) {
        preguntas.push({
          id: ev.preguntas[x].id,
          texto: ev.preguntas[x].texto,
          opciones: ev.preguntas[x].opciones,
          correcta: clave[ev.preguntas[x].id] || ''
        });
      }

      var lista = [];
      for (var id in EVALUACIONES) {
        if (!Object.prototype.hasOwnProperty.call(EVALUACIONES, id)) continue;
        lista.push({ id: id, nombre: EVALUACIONES[id].nombre });
      }

      salida = {
        ok: true,
        evaluacion: { id: ev.id, nombre: ev.nombre },
        evaluaciones: lista,
        generado: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss'),
        hoja: ss.getUrl(),
        total: respuestas.length,
        preguntas: preguntas,
        respuestas: respuestas
      };
    } catch (err) {
      salida = { ok: false, error: String((err && err.message) || err) };
    }
  }

  var json = JSON.stringify(salida);
  if (cb) {
    return ContentService.createTextOutput(cb + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}


/* ==========================================================================
   LIMPIEZA DE FILAS DE PRUEBA
   ========================================================================== */

/**
 * …/exec?limpiar=1&t=TOKEN&e=2
 * Criterios (se pueden combinar):
 *   (sin parámetros)                  → nombre contiene "prueba"
 *   &docs=123,456                     → esos documentos
 *   &nombres=Ana|Luis                 → esos nombres exactos
 *   &dry=1                            → solo muestra qué borraría
 */
function limpiar_(q) {
  if (String(q.t || '') !== token_()) {
    return HtmlService.createHtmlOutput('<p>Falta el token: agregue &amp;t=TOKEN al enlace.</p>')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  var docs = String(q.docs || '').split(',').map(function (s) { return s.trim(); })
    .filter(function (s) { return s.length > 0; });
  var nombres = String(q.nombres || '').split('|').map(function (s) { return s.trim(); })
    .filter(function (s) { return s.length > 0; });
  var dry = String(q.dry || '') === '1';

  var ev = evaluacion_(q.e || EVAL_DEFECTO);
  var ss = obtenerHoja_(ev.id);
  var hoja = ss.getSheetByName(CONFIG.hojaRespuestas);
  var ultima = hoja.getLastRow();
  var borradas = [];
  var objetivos = [];

  if (ultima >= 2) {
    var datos = hoja.getRange(2, 1, ultima - 1, 3).getValues();  // A, B, C
    for (var i = 0; i < datos.length; i++) {
      var nombre = String(datos[i][1] || '').trim();
      var doc = String(datos[i][2] || '').trim().replace(/\.0$/, '');
      var coincide = /prueba/i.test(nombre) ||
        (docs.length > 0 && docs.indexOf(doc) !== -1) ||
        (nombres.length > 0 && nombres.some(function (n) {
          return n.toLowerCase() === nombre.toLowerCase();
        }));
      if (coincide) {
        objetivos.push(i + 2);
        borradas.push(nombre + ' — ' + doc);
      }
    }
    if (!dry) {
      for (var k = objetivos.length - 1; k >= 0; k--) {
        hoja.deleteRow(objetivos[k]);
      }
    }
  }

  var actuales = Math.max(0, hoja.getLastRow() - 1);
  var quedan = dry ? Math.max(0, actuales - borradas.length) : actuales;

  var lista = borradas.length
    ? '<ul>' + borradas.map(function (x) { return '<li>' + String(x).replace(/</g, '&lt;') + '</li>'; }).join('') + '</ul>'
    : '<p>No encontré filas que coincidan con el criterio.</p>';

  var html =
    '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Limpieza</title>' +
    '<style>body{font-family:system-ui,Segoe UI,sans-serif;background:#eef2f7;color:#13232f;' +
    'display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px}' +
    '.c{background:#fff;border:1px solid #dbe4ec;border-radius:14px;padding:32px 34px;max-width:580px;' +
    'box-shadow:0 10px 30px rgba(16,40,60,.08)}h1{margin:0 0 10px;font-size:19px;color:#0d7a6f}' +
    'p{color:#5f7485;font-size:14px;margin:0 0 10px}ul{color:#41586a;font-size:13.5px;' +
    'margin:8px 0;padding-left:20px}a{color:#0d7a6f}</style></head><body><div class="c">' +
    '<h1>' + (dry ? 'Vista previa (no se borró nada)' : '✓ Limpieza terminada') + '</h1>' +
    '<p>' + (dry ? 'Filas que se borrarían: ' : 'Filas eliminadas: ') +
    '<b>' + borradas.length + '</b> · ' + ev.nombre + '</p>' + lista +
    '<p>' + (dry ? 'Quedarían <b>' + quedan + '</b> respuestas.' :
      'Quedan <b>' + quedan + '</b> respuestas.') + '</p>' +
    '<p><a href="' + (CONFIG.panelUrl || '?setup=1') + '?t=' + token_() +
    '&e=' + ev.id + '">Ver el panel</a> · <a href="?diag=1&e=' + ev.id + '">?diag=1</a></p>' +
    '</div></body></html>';

  return HtmlService.createHtmlOutput(html)
    .setTitle('Limpieza')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}


/* ==========================================================================
   SETUP / DIAGNÓSTICO
   ========================================================================== */

/** …/exec?setup=1&e=2 — crea la hoja de esa evaluación y muestra el enlace. */
function setup_(q) {
  var ev = evaluacion_(q.e || EVAL_DEFECTO);
  var ss = obtenerHoja_(ev.id);
  inicializar_(ss, ev);
  try { ss.rename('Respuestas — ' + ev.nombre); } catch (e) {}

  var url = ss.getUrl();
  var panel = CONFIG.panelUrl ? (CONFIG.panelUrl + '?t=' + token_() + '&e=' + ev.id) : '';
  var formulario = CONFIG.formularioUrl || '';
  if (ev.id !== '1') formulario = formulario + 'evaluacion-' + ev.id + '.html';

  var html =
    '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Hoja lista</title>' +
    '<style>body{font-family:system-ui,Segoe UI,sans-serif;background:#eef2f7;color:#13232f;' +
    'display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px}' +
    '.c{background:#fff;border:1px solid #dbe4ec;border-radius:14px;padding:34px;max-width:620px;' +
    'box-shadow:0 10px 30px rgba(16,40,60,.08)}h1{margin:0 0 8px;font-size:20px;color:#0d7a6f}' +
    'p{color:#5f7485;font-size:14.5px;line-height:1.55;margin:0 0 10px}' +
    'a.btn{display:inline-block;background:#0d7a6f;color:#fff;text-decoration:none;' +
    'padding:11px 20px;border-radius:9px;font-weight:600;margin:6px 6px 0 0}' +
    'code{background:#eef2f7;padding:2px 6px;border-radius:4px;font-size:13px;word-break:break-all}' +
    '</style></head><body><div class="c">' +
    '<h1>✓ ' + ev.nombre + '</h1>' +
    '<p>La hoja de respuestas está lista. Ábrala y déjela en favoritos:</p>' +
    '<p><a class="btn" href="' + url + '" target="_blank">Abrir la hoja de respuestas</a></p>' +
    (panel ? '<p><a class="btn" href="' + panel + '">Abrir el panel de resultados</a></p>' : '') +
    (formulario ? '<p><a class="btn" href="' + formulario + '" target="_blank">Abrir el formulario</a></p>' : '') +
    '<p style="margin-top:18px">Token del panel:<br><code>' + token_() + '</code></p>' +
    '<p>Comprobación del receptor: <a href="?diag=1&e=' + ev.id + '">?diag=1</a></p>' +
    '</div></body></html>';

  return HtmlService.createHtmlOutput(html)
    .setTitle('Hoja lista')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** …/exec?diag=1&e=2 */
function diagnostico_(q) {
  var ev = evaluacion_((q && q.e) || EVAL_DEFECTO);
  var lineas = ['Receptor: OK', 'Evaluación: ' + ev.nombre];
  var id = idHoja_(ev.id);
  lineas.push('Hoja configurada: ' + (id ? 'SI' : 'NO — abra ?setup=1&e=' + ev.id));

  if (id) {
    try {
      var ss = SpreadsheetApp.openById(id);
      var hoja = ss.getSheetByName(CONFIG.hojaRespuestas);
      lineas.push('Pestaña ' + CONFIG.hojaRespuestas + ': ' +
        (hoja ? 'OK (' + Math.max(0, hoja.getLastRow() - 1) + ' respuestas)' : 'FALTA'));
      var clave = ss.getSheetByName(CONFIG.hojaClave);
      lineas.push('Pestaña ' + CONFIG.hojaClave + ': ' + (clave ? 'OK' : 'FALTA'));
      if (clave && clave.getLastRow() >= 2) {
        var filas = Math.min(ev.preguntas.length, clave.getLastRow() - 1);
        var v = clave.getRange(2, 2, filas, 1).getValues();
        var llenas = 0;
        for (var i = 0; i < v.length; i++) {
          if (String(v[i][0]).trim() !== '') llenas++;
        }
        lineas.push('Clave cargada: ' + llenas + ' de ' + ev.preguntas.length);
      }
    } catch (err) {
      lineas.push('Error abriendo la hoja: ' + ((err && err.message) || err));
    }
  }

  return ContentService.createTextOutput(lineas.join('\n'))
    .setMimeType(ContentService.MimeType.TEXT);
}

/**
 * Página que se carga dentro del iframe oculto del formulario.
 * Avisa al formulario (postMessage) si el registro quedó bien o no.
 */
function respuesta_(titulo, mensaje, ok) {
  var estado = ok ? 'ok' : 'error';
  // Apps Script muestra la página dentro de un iframe anidado: el aviso tiene
  // que ir a "top" (la página del formulario) y no a "parent" (el marco de Google).
  var html =
    '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">' +
    '<title>' + titulo + '</title></head><body>' +
    '<h1>' + titulo + '</h1><p>' + mensaje + '</p>' +
    '<script>' +
    '(function(){' +
    'var m={evaluacion:"' + estado + '",mensaje:' + JSON.stringify(mensaje) + '};' +
    'try{window.top.postMessage(m,"*");}catch(e){}' +
    'try{if(window.parent&&window.parent!==window.top){window.parent.postMessage(m,"*");}}catch(e){}' +
    '})();' +
    '</script>' +
    '</body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle(titulo)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
