/* LUMEN · importar un informe ya hecho (PDF o imagen).
   Pedido de Claudio, 20-12-2026: adjuntar una VEDA o VCC ya descripta y que la app complete sola
   paciente, calidad, hallazgos, tratamiento, fotos y el desarrollo, para revisarlo y editarlo antes de firmar.
   Todo se lee EN ESTE EQUIPO: pdf.js (Mozilla, Apache 2.0) abre el PDF y saca las fotos; si el texto viene
   como imagen, Tesseract.js (Apache 2.0) lo lee. Las librerías se bajan solo la primera vez que se importa.
   El texto no se manda a ningún servidor. La IA gratuita de Chrome (si el equipo la tiene) corre local. */
(function () {
  'use strict';
  /* en bloque o en fragmentos, sobre el texto ya sin tildes y en minúscula */
  function piezaDe(s) { return /fragmentad|en (\w+ )?fragmentos|piecemeal|en (\w+ )?(partes|piezas)\b/.test(s) ? 'frag' : /\ben bloque/.test(s) ? 'bloque' : ''; }
  var PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  var TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
  var TESS_CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1';
  var TESS_LANG = 'https://tessdata.projectnaptha.com/4.0.0';

  function script(url) {
    return new Promise(function (ok, mal) {
      if (document.querySelector('script[data-imp="' + url + '"]')) { ok(); return; }
      var s = document.createElement('script'); s.src = url; s.async = true; s.dataset.imp = url;
      s.onload = function () { ok(); }; s.onerror = function () { s.remove(); mal(new Error('No se pudo bajar el lector de PDF. Revisá la conexión a internet (se necesita solo la primera vez).')); };
      document.head.appendChild(s);
    });
  }
  function pdfjs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return script(PDFJS + 'pdf.min.js').then(function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; return window.pdfjsLib; });
  }
  function tesseract() { return window.Tesseract ? Promise.resolve(window.Tesseract) : script(TESS + 'tesseract.min.js').then(function () { return window.Tesseract; }); }

  /* ---------- 1. leer el archivo ---------- */
  function mul(m1, m2) { return [m1[0] * m2[0] + m1[2] * m2[1], m1[1] * m2[0] + m1[3] * m2[1], m1[0] * m2[2] + m1[2] * m2[3], m1[1] * m2[2] + m1[3] * m2[3], m1[0] * m2[4] + m1[2] * m2[5] + m1[4], m1[1] * m2[4] + m1[3] * m2[5] + m1[5]]; }
  function rectDe(m) { var xs = [m[4], m[0] + m[4], m[2] + m[4], m[0] + m[2] + m[4]], ys = [m[5], m[1] + m[5], m[3] + m[5], m[1] + m[3] + m[5]]; return { x0: Math.min.apply(0, xs), y0: Math.min.apply(0, ys), x1: Math.max.apply(0, xs), y1: Math.max.apply(0, ys) }; }
  function objeto(page, nombre) {
    return new Promise(function (ok) {
      var listo = false, t = setTimeout(function () { if (!listo) ok(null); }, 4000);
      try { (nombre.indexOf('g_') === 0 ? page.commonObjs : page.objs).get(nombre, function (o) { listo = true; clearTimeout(t); ok(o); }); } catch (e) { clearTimeout(t); ok(null); }
    });
  }
  function aCanvas(img) {
    if (!img) return null;
    var w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h; var cx = c.getContext('2d');
    if (img.bitmap) { cx.drawImage(img.bitmap, 0, 0); return c; }
    if (!img.data) return null;
    var id = cx.createImageData(w, h), d = id.data, s = img.data, n = w * h, i;
    if (s.length >= n * 4) d.set(s.subarray ? s.subarray(0, n * 4) : s.slice(0, n * 4));
    else if (s.length >= n * 3) { for (i = 0; i < n; i++) { d[i * 4] = s[i * 3]; d[i * 4 + 1] = s[i * 3 + 1]; d[i * 4 + 2] = s[i * 3 + 2]; d[i * 4 + 3] = 255; } }
    else return null;
    cx.putImageData(id, 0, 0); return c;
  }
  /* fotos del estudio: imágenes grandes con aspecto de foto (la firma escaneada y los logos quedan afuera) */
  function esFoto(w, h, r) { var a = w / h, ancho = r.x1 - r.x0, alto = r.y1 - r.y0; return w >= 240 && h >= 180 && a > 0.9 && a < 2.1 && ancho > 90 && alto > 60; }
  /* una foto del endoscopio siempre tiene color; la firma, el sello, un logo o texto escaneado no:
     son casi todo blanco, negro o transparente con trazos (pedido de Claudio, 20-12: su firma se copiaba como foto) */
  function pareceEndoscopia(c) {
    var w = 60, h = Math.max(1, Math.round(60 * c.height / c.width)), m = document.createElement('canvas'); m.width = w; m.height = h;
    var x = m.getContext('2d'); x.drawImage(c, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, n = d.length / 4, transp = 0, color = 0;
    for (var k = 0; k < d.length; k += 4) {
      if (d[k + 3] < 128) { transp++; continue; }
      var mx = Math.max(d[k], d[k + 1], d[k + 2]), mn = Math.min(d[k], d[k + 1], d[k + 2]);
      if (mx - mn > 40) color++;
    }
    return transp / n < 0.25 && color / n > 0.08;
  }
  function achicar(c, max) { var k = Math.min(1, max / Math.max(c.width, c.height)); if (k === 1) return c; var o = document.createElement('canvas'); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k); o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); return o; }

  function leerPDF(buf, avance) {
    return pdfjs().then(function (lib) {
      return lib.getDocument({ data: buf }).promise.then(function (doc) {
        var paginas = [], fotos = [], n = doc.numPages, cadena = Promise.resolve();
        for (var i = 1; i <= n; i++) (function (i) {
          cadena = cadena.then(function () {
            avance('Abriendo la hoja ' + i + ' de ' + n + '…');
            return doc.getPage(i).then(function (page) {
              return Promise.all([page.getTextContent(), page.getOperatorList()]).then(function (r) {
                var tc = r[0], ol = r[1], O = lib.OPS, pila = [], m = [1, 0, 0, 1, 0, 0], imgs = [];
                /* texto por renglones (agrupa por altura) */
                var lineas = {}, ys = [];
                tc.items.forEach(function (it) { if (!it.str || !it.str.trim()) return; var y = Math.round(it.transform[5] / 3) * 3; if (!lineas[y]) { lineas[y] = []; ys.push(y); } lineas[y].push({ x: it.transform[4], s: it.str }); });
                ys.sort(function (a, b) { return b - a; });
                var texto = ys.map(function (y) { return lineas[y].sort(function (a, b) { return a.x - b.x; }).map(function (q) { return q.s; }).join('  '); }).join('\n');
                /* imágenes con su lugar en la hoja */
                for (var k = 0; k < ol.fnArray.length; k++) {
                  var f = ol.fnArray[k], a = ol.argsArray[k];
                  if (f === O.save) pila.push(m.slice());
                  else if (f === O.restore) { if (pila.length) m = pila.pop(); }
                  else if (f === O.transform) m = mul(m, a);
                  else if (f === O.paintFormXObjectBegin) { pila.push(m.slice()); if (a && a[0]) m = mul(m, a[0]); }
                  else if (f === O.paintFormXObjectEnd) { if (pila.length) m = pila.pop(); }
                  else if (f === O.paintImageXObject || f === O.paintJpegXObject || f === O.paintImageXObjectRepeat) imgs.push({ nombre: a[0], w: a[1], h: a[2], r: rectDe(m) });
                  else if (f === O.paintInlineImageXObject && a && a[0]) imgs.push({ obj: a[0], w: a[0].width, h: a[0].height, r: rectDe(m) });
                }
                var vp = page.getViewport({ scale: 1 });
                return Promise.all(imgs.map(function (im) { return im.obj ? Promise.resolve(im.obj) : objeto(page, im.nombre); })).then(function (objs) {
                  var tapar = [];
                  objs.forEach(function (o, j) {
                    var im = imgs[j], w = (o && o.width) || im.w, h = (o && o.height) || im.h;
                    /* se tapan solo las fotos: el texto del informe a veces viene como imagen y hay que leerlo */
                    if (!o || !esFoto(w, h, im.r)) return;
                    tapar.push(im.r);
                    var c = aCanvas(o); if (!c || !pareceEndoscopia(c)) return;
                    fotos.push({ hoja: i, y: vp.height - im.r.y1, x: im.r.x0, url: achicar(c, 900).toDataURL('image/jpeg', 0.8) });
                  });
                  paginas.push({ n: i, texto: texto, page: page, vp: vp, tapar: tapar });
                });
              });
            });
          });
        })(i);
        return cadena.then(function () {
          fotos.sort(function (a, b) { return a.hoja - b.hoja || a.y - b.y || a.x - b.x; });
          /* la misma foto repetida (p. ej. un logo grande) se toma una vez */
          var vistas = {}; fotos = fotos.filter(function (f) { var k = f.url.length + ':' + f.url.slice(-80); if (vistas[k]) return false; vistas[k] = 1; return true; });
          return { paginas: paginas, fotos: fotos.map(function (f) { return f.url; }), doc: doc };
        });
      });
    });
  }

  /* ¿el texto del PDF ya trae la descripción del estudio, o viene como imagen? */
  var PALABRAS = /mucosa|se progresa|p[oó]lipo|ciego|est[oó]mago|duoden|es[oó]fago|antro|recto|sigm|colon|hallazgo|sin lesiones/i;
  function cuerpoVacio(txt) { var sinCab = txt.replace(/^.*(apellido|nombre|d\.?\s*n\.?\s*i|obra\s*soc|afiliado|derivado|diagn[oó]stico\s*pres|estudio\s*solicitado|p[aá]gina\s*\d|firma y sello|informe:|tel\.).*$/gim, ''); return !PALABRAS.test(sinCab) || sinCab.replace(/\s+/g, ' ').trim().length < 120; }

  function ocrPaginas(paginas, avance) {
    return tesseract().then(function (T) {
      avance('Preparando el lector de letras (la primera vez baja unos 12 MB)…');
      return T.createWorker('spa', 1, { workerPath: TESS + 'worker.min.js', corePath: TESS_CORE, langPath: TESS_LANG, logger: function (m) { if (m.status === 'recognizing text') avance('Leyendo el texto de la hoja… ' + Math.round(m.progress * 100) + ' %'); } }).then(function (w) {
        var out = [], cadena = Promise.resolve();
        paginas.forEach(function (pg, i) {
          cadena = cadena.then(function () {
            avance('Leyendo el texto de la hoja ' + (i + 1) + ' de ' + paginas.length + '…');
            var esc = 2.2, vp = pg.page.getViewport({ scale: esc }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
            var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
            return pg.page.render({ canvasContext: cx, viewport: vp }).promise.then(function () {
              /* se tapan las fotos y la firma: así el lector no inventa letras con ellas */
              cx.fillStyle = '#fff';
              pg.tapar.forEach(function (r) { var p0 = vp.convertToViewportPoint(r.x0, r.y0), p1 = vp.convertToViewportPoint(r.x1, r.y1); cx.fillRect(Math.min(p0[0], p1[0]) - 2, Math.min(p0[1], p1[1]) - 2, Math.abs(p1[0] - p0[0]) + 4, Math.abs(p1[1] - p0[1]) + 4); });
              return w.recognize(c).then(function (r) { out.push(r.data.text || ''); });
            });
          });
        });
        return cadena.then(function () { return w.terminate().then(function () { return out; }, function () { return out; }); });
      });
    });
  }

  function leerImagen(file, avance) {
    return new Promise(function (ok, mal) {
      var rd = new FileReader();
      rd.onload = function () {
        var im = new Image();
        im.onload = function () {
          var c = document.createElement('canvas'), k = Math.min(1, 2400 / Math.max(im.width, im.height)); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          tesseract().then(function (T) {
            avance('Preparando el lector de letras…');
            return T.createWorker('spa', 1, { workerPath: TESS + 'worker.min.js', corePath: TESS_CORE, langPath: TESS_LANG, logger: function (m) { if (m.status === 'recognizing text') avance('Leyendo el texto… ' + Math.round(m.progress * 100) + ' %'); } }).then(function (w) {
              return w.recognize(c).then(function (r) { w.terminate(); ok({ texto: r.data.text || '', fotos: [], ocr: true, hojas: 1, esFoto: true }); });
            });
          }).catch(mal);
        };
        im.onerror = function () { mal(new Error('No se pudo abrir la imagen.')); };
        im.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }

  /* lee un PDF (o una foto de un informe en papel): devuelve el texto completo y las fotos del estudio */
  function leerArchivo(file, avance) {
    avance = avance || function () {};
    if (/^image\//.test(file.type)) return leerImagen(file, avance);
    return file.arrayBuffer().then(function (buf) {
      return leerPDF(new Uint8Array(buf), avance).then(function (r) {
        var texto = r.paginas.map(function (p) { return p.texto; }).join('\n');
        if (!cuerpoVacio(texto)) return { texto: texto, cabecera: texto, fotos: r.fotos, ocr: false, hojas: r.paginas.length };
        return ocrPaginas(r.paginas, avance).then(function (txts) {
          return { texto: txts.join('\n'), cabecera: texto, fotos: r.fotos, ocr: true, hojas: r.paginas.length };
        });
      });
    });
  }

  /* ---------- 2. interpretar el texto ---------- */
  function sinTilde(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function titulo(s) { return String(s || '').toLowerCase().replace(/(^|[\s,'-])([a-záéíóúñü])/g, function (m, a, b) { return a + b.toUpperCase(); }).trim(); }
  var NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, dieciocho: 18 };
  function numero(s) { s = String(s || '').toLowerCase(); return NUM[s] != null ? NUM[s] : parseFloat(s.replace(',', '.')); }
  function romano(s) { s = String(s || '').toUpperCase().replace(/L/g, 'I').replace(/1/g, 'I'); return { I: 1, II: 2, III: 3, IV: 4 }[s] || +s || null; }

  /* errores típicos del lector de letras */
  function corregirOCR(t) {
    var I = '[lI|1!]', F = '(?![A-Za-z0-9])';
    function R(x) { return new RegExp(x, 'g'); }
    return String(t || '')
      .replace(R('\\b[0Oo]\\s*-\\s*' + I + '\\s*[sS]\\s*[pP]' + F), '0-Isp').replace(R('\\b[0Oo]\\s*-\\s*' + I + '\\s*[pP]' + F), '0-Ip').replace(R('\\b[0Oo]\\s*-\\s*' + I + '\\s*[sS]' + F), '0-Is')
      .replace(R('\\b[0Oo]\\s*-\\s*' + I + I + I + F), '0-III').replace(R('\\b[0Oo]\\s*-\\s*' + I + I + '\\s*([abcABC])' + F), function (m, x) { return '0-II' + x.toLowerCase(); })
      .replace(R('\\bNICE\\s*' + I + I + I + F), 'NICE 3').replace(R('\\bNICE\\s*' + I + I + F), 'NICE 2').replace(R('\\bNICE\\s*' + I + F), 'NICE 1')
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  }

  var EST_VCC = [
    [/[ií]leon/, 'ileon'], [/ciego|v[aá]lvula ileocecal|orificio apendicular/, 'ciego'], [/colon ascendente|\bascendente/, 'asc'],
    [/[aá]ngulo hep[aá]tico|flexura hep[aá]tica/, 'hepat'], [/transverso/, 'transv'], [/[aá]ngulo espl[eé]nico|flexura espl[eé]nica/, 'esplen'],
    [/descendente/, 'desc'], [/recto\s*-?\s*sigm|rectosigm|sigm|sigma/, 'sigma'], [/\brecto\b|ampolla rectal/, 'recto'], [/canal anal|\bano\b|anal/, 'anal']];
  var EST_EDA = [
    [/es[oó]fago (proximal|superior|cervical)|tercio superior/, 'esof_sup'], [/es[oó]fago medio|tercio medio/, 'esof_med'], [/es[oó]fago (distal|inferior)|tercio inferior/, 'esof_inf'],
    [/uni[oó]n (gastroesof[aá]gica|escamocolumnar)|\bUGE\b|\bUEC\b|hiato|z line|l[ií]nea z/, 'uge'], [/cardias/, 'cardias'], [/fondo|fundus/, 'fundus'],
    [/incisura|[aá]ngulo g[aá]strico/, 'incisura'], [/antro/, 'antro'], [/p[ií]loro/, 'piloro'], [/cuerpo/, 'cuerpo'], [/bulbo/, 'bulbo'], [/segunda porci[oó]n|\bD2\b|duodeno/, 'd2']];
  function estacion(s, tipo) { var L = tipo === 'vcc' ? EST_VCC : EST_EDA, x = sinTilde(s).toLowerCase(); for (var i = 0; i < L.length; i++) if (L[i][0].test(x)) return L[i][1]; return null; }
  function estacionPorCm(cm) { if (cm == null || isNaN(cm)) return null; if (cm <= 4) return 'anal'; if (cm <= 15) return 'recto'; if (cm <= 40) return 'sigma'; return null; }

  function frases(t) {
    var x = String(t || '').replace(/-\n(?=[a-záéíóúñ])/g, '').replace(/([^.:;\n])[ \t]*\n(?=[ \t]*\S)/g, '$1 ').replace(/[ \t]+/g, ' ');
    x = x.replace(/\b(Proc|Dr|Dra|aprox|Sr|Sra|Nro|N[º°]|Obs|Hosp|Htal)\./gi, function (m) { return m.slice(0, -1) + '§'; });
    return x.replace(/([.;])\s+(?=[A-ZÁÉÍÓÚÑ¿0-9])/g, '$1\n').split(/\n+/).map(function (s) { return s.replace(/§/g, '.').trim(); }).filter(function (s) { return s.length > 2; });
  }

  /* la parte de arriba del informe (datos del paciente) */
  function cabecera(t) {
    var p = {}, m, T = String(t || '');
    function dato(re) { var r = T.match(re); if (!r) return ''; var v = r[1].replace(/\s{2,}.*$/, '').trim(); return /:\s*$/.test(v) || /^(d\.?\s*n\.?\s*i|obra|nro|derivado|diagn|estudio|edad|sexo)/i.test(v) ? '' : v; }
    var nom = dato(/(?:apellido\s*y\s*nombres?|paciente|nombre)[ \t]*:[ \t]*([^\n]+)/i);
    /* en una foto, el DNI, la edad o la fecha pueden quedar en el mismo renglón: se corta ahí */
    if (nom) nom = nom.split(/\s+(?:d\.?\s*n\.?\s*[il1]\.?|dni|documento|edad|fecha|h\.?\s*c\.?|obra\s*soc)\b|\s+\d{6,}/i)[0].replace(/[\s,;:.-]+$/, '');
    if (nom) p.nombre = titulo(nom);
    m = T.match(/d\.?\s*n\.?\s*i\.?\s*:?\s*\n?\s*([\d.]{7,11})/i); if (m) p.dni = m[1].replace(/\D/g, '');
    var os = dato(/obra\s*soc(?:ial)?\.?[ \t]*:?[ \t]*([^\n]+)/i); if (os && !/afiliado/i.test(os)) p.cobertura = os;
    var af = dato(/(?:nro\.?|n[º°]\.?|n[uú]mero\s*de)\s*(?:de\s*)?afiliado[ \t]*:?[ \t]*([^\n]+)/i); if (af) p.afiliado = af;
    var de = dato(/derivado\s*por[ \t]*:?[ \t]*([^\n]+)/i); if (de) p.solicitante = de;
    var dx = dato(/(?:diagn[oó]stico\s*pres(?:untivo)?\.?|motivo|indicaci[oó]n)[ \t]*:[ \t]*([^\n]+)/i); if (dx) p.indicacion = dx;
    m = T.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/); if (m) p.fecha = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    m = T.match(/edad\s*:?\s*(\d{1,3})/i) || T.match(/\b(\d{1,3})\s*a[ñn]os\b/i); if (m && +m[1] < 120) p.edad = m[1];
    m = T.match(/sexo\s*:?\s*(femenino|masculino|f|m)\b/i); if (m) p.sexo = /^f/i.test(m[1]) ? 'F' : 'M';
    var tipo = null, et = sinTilde(dato(/estudio\s*solicitado[ \t]*:?[ \t]*([^\n]+)/i) + ' ' + T.slice(0, 600)).toLowerCase();
    if (/\bvcc\b|colonoscop|videocolono/.test(et)) tipo = 'vcc'; else if (/\bveda\b|\beda\b|endoscopia (digestiva )?alta|gastroscop|esofagogastro/.test(et)) tipo = 'eda';
    return { p: p, tipo: tipo };
  }
  /* las frases de la cabecera que se repiten en cada hoja no son el desarrollo */
  var CAB = /^(htal|hospital|servicio de|tel\.|apellido|derivado|diagn[oó]stico pres|estudio solicitado|d\.n\.i|obra soc|nro\.? afiliado|informe:|p[aá]gina \d|firma y sello|m\.?\s*n\.?\s*\d|m\.?p\.?\s*\d|dr\.?\s|in \d)/i;
  function desarrolloDe(texto, pac) {
    var nom = sinTilde(pac.nombre || '').toUpperCase().split(',')[0];
    return String(texto || '').split('\n').map(function (l) { return l.trim(); }).filter(function (l) {
      if (!l) return false; if (CAB.test(l)) return false; if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(l)) return false; if (/^[\d\s.]{6,}$/.test(l)) return false;
      if (nom && sinTilde(l).toUpperCase().indexOf(nom) >= 0 && l.length < 60) return false; if (/^(plan|osde|pami|iosfa|swiss|galeno|medif|ospe|obra)/i.test(l) && l.length < 30) return false;
      return /[a-záéíóúñ]{3}/i.test(l);
    }).join('\n').replace(/-\n/g, '').replace(/([^.:;\n])\n(?=\S)/g, '$1 ').trim();
  }

  function interpretar(lectura, tipoElegido) {
    var cab = cabecera((lectura.cabecera || '') + '\n' + (lectura.texto || ''));
    var tipo = cab.tipo || tipoElegido || 'vcc';
    var texto = corregirOCR(lectura.texto);
    var desarrollo = desarrolloDe(texto, cab.p);
    var est = { paciente: cab.p, calidad: { boston: {} }, vistos: {}, hallazgos: [], cierre: {}, notas: [], dudas: [], noLeido: [], usadas: {} };
    var fr = frases(desarrollo), x = sinTilde(desarrollo).toLowerCase();
    var p = est.paciente, q = est.calidad, m;

    /* procedimiento y calidad */
    if (/sedacion anestesic|propofol|anestesiolog|sedacion profunda|bajo anestesia/.test(x)) { p.sedacion = 'propofol'; if (/propofol/.test(x)) p.drogas = ['propofol']; }
    else if (/midazolam|sedacion consciente/.test(x)) p.sedacion = 'consciente';
    else if (/sin sedacion|anestesia topica|xilocaina/.test(x)) p.sedacion = 'topica';
    if (/\bbli\b/.test(x)) (p.tec = p.tec || []).push('bli'); if (/\blci\b/.test(x)) (p.tec = p.tec || []).push('lci'); if (/\bfice\b/.test(x)) (p.tec = p.tec || []).push('fice');
    if (/cromoendoscopia digital/.test(x) && !(p.tec || []).length) { (p.tec = p.tec || []).push('bli'); est.dudas.push({ txt: 'Dice «cromoendoscopía digital» sin decir cuál: se marcó BLI. Corregilo en «1 · Paciente» si fue LCI o FICE.', pes: 'paciente' }); }
    if (/bien tolerad|sin complicaciones|sin intercurrencias/.test(x)) est.cierre.compl = 'no';
    if (tipo === 'vcc') {
      if (/(progresa|llega|avanza|intuba)[^.]{0,40}(hasta|al|a) (el )?(ciego|fondo cecal)|hasta ciego|intubacion cecal|se alcanza (el )?ciego/.test(x)) q.ciego = 'si';
      if (/(progresa|llega|canula|intuba)[^.]{0,40}ileon|ileon terminal[^.]{0,40}(normal|sin lesiones|conservad)/.test(x)) { q.ciego = 'si'; q.ileon = 'si'; }
      if (/no se (logra|pudo|puede) (progresar|avanzar|llegar)|estudio incompleto/.test(x)) q.ciego = 'no';
      m = desarrollo.match(/boston\s*:?\s*(\d)\s*\(\s*(?:CD|D|derecho)\s*:?\s*(\d)\s*[,;\-/ ]+\s*(?:CT|T|transverso)\s*:?\s*(\d)\s*[,;\-/ ]+\s*(?:CI|I|izquierdo)\s*:?\s*(\d)/i);
      if (m) { q.boston = { d: m[2], t: m[3], i: m[4] }; if (+m[2] + +m[3] + +m[4] !== +m[1]) est.dudas.push({ txt: 'El Boston total (' + m[1] + ') no coincide con la suma de los tramos (' + m[2] + '-' + m[3] + '-' + m[4] + '): revisalo.', pes: 'calidad' }); }
      else if ((m = x.match(/boston\s*:?\s*(\d)\b/)) && +m[1] === 9) q.boston = { d: '3', t: '3', i: '3' };
      else if (m) est.dudas.push({ txt: 'Boston ' + m[1] + ' sin el detalle por tramo: completá derecho, transverso e izquierdo.', pes: 'calidad' });
      var rtC = /(retrovision|retroflexion|retrovisualizacion)[^.;]{0,25}(ciego|cecal|colon derecho|ascendente)/;
      if (rtC.test(x) && !/(sin|no se realiza) retro[^.;]{0,30}(ciego|cecal|colon derecho|ascendente)/.test(x)) q.retroC = 'si';
      var xr = x.replace(new RegExp(rtC.source, 'g'), ' '); if (/retrovision|retroflexion/.test(xr)) q.retro = /sin retro|no se realiza retro/.test(xr) ? 'no' : 'si';
      if ((m = x.match(/(?:tiempo de )?retirada[^0-9]{0,15}(\d+(?:[.,]\d)?)\s*min/))) q.retirada = m[1].replace(',', '.');
    } else {
      if (/buena (visualizacion|vision)|sin restos/.test(x)) q.visual = 'buena'; else if (/restos (alimentarios|hematicos)|visualizacion (regular|parcial)/.test(x)) q.visual = 'regular';
      if (/retrovision|retroflexion/.test(x)) q.retro = 'si';
    }

    /* hallazgos, frase por frase */
    var ultimo = null;
    fr.forEach(function (f, i) {
      var s = sinTilde(f).toLowerCase(), usada = false;
      var cm = (m = s.match(/(?:a\s*(?:los\s*)?)?(\d+(?:[.,]\d+)?)\s*cm\s*(?:del?\s*)?(?:ma|margen anal|ano|arcada)/)) ? +m[1].replace(',', '.') : null;
      var mm = (m = s.match(/(\d+(?:[.,]\d+)?)\s*mm/)) ? +m[1].replace(',', '.') : null;
      var seg = estacion(s.replace(/hasta (el )?ciego|hasta (el )?ileon|se progresa[^,.]*/g, ''), tipo) || (tipo === 'vcc' ? estacionPorCm(cm) : null);
      function nuevo(tp, d, segDef) {
        var sg = seg || segDef || null; var h = { id: Math.random().toString(36).slice(2, 10), tipo: tp, seg: sg, d: d, imp: true, frase: f };
        if (!seg && segDef) est.dudas.push({ txt: LUMEN.TIPOS[tp].n + ': el informe no dice en qué parte; se puso en ' + LUMEN.segNombre(segDef).toLowerCase() + '. Corregilo si hace falta.', seg: sg });
        if (tipo === 'vcc' && cm != null && !estacion(s, tipo)) est.dudas.push({ txt: LUMEN.TIPOS[tp].n + ' a ' + cm + ' cm del margen anal: se ubicó en ' + LUMEN.segNombre(sg).toLowerCase() + ' por la distancia. Confirmalo.', seg: sg });
        est.hallazgos.push(h); usada = true; ultimo = h; return h;
      }
      if (tipo === 'vcc') {
        if (/polipo|lesion (plana|elevada|serrada|sesil)|\blst\b|\blss\b|\bssl\b|adenoma|lesion de \d/.test(s) && !/sin polipos|no se observan polipos/.test(s)) {
          var d = { n: '1' };
          if (mm != null) d.mm = String(mm); if (cm != null) d.dist = String(cm);
          if ((m = f.match(/\b0\s*-\s*(Ip|Isp|Is|IIa|IIb|IIc|III)\b/))) d.paris = '0-' + m[1]; else if (/subpediculad/.test(s)) d.paris = '0-Isp'; else if (/pediculad/.test(s)) d.paris = '0-Ip';
          if ((m = s.match(/(\d+|dos|tres|cuatro|cinco)\s+polipos/))) d.n = String(numero(m[1]));
          if ((m = f.match(/NICE\s*(\d)/i))) d.nice = m[1];
          if ((m = f.match(/JNET\s*(2A|2B|1|3)/i))) d.jnet = m[1].toUpperCase();
          if ((m = f.match(/Kudo\s*(I{1,3}[SL]?|IV|V[IN]|II-O)/i))) d.kudo = m[1].toUpperCase().replace('III-', 'III');
          if (/pseudodeprimid/.test(s)) d.lst = 'NGPD'; else if (/lst-?\s*g\b|granular/.test(s) && /nodular|mixt/.test(s)) d.lst = 'GNM'; else if (/lst-?\s*g\b|granular homog/.test(s)) d.lst = 'GH'; else if (/lst-?\s*ng|no granular/.test(s)) d.lst = 'NGFE';
          var w = []; if (/nubos/.test(s)) w.push('nube'); if (/bordes? indistint|bordes? poco definid/.test(s)) w.push('borde'); if (/forma irregular/.test(s)) w.push('forma'); if (/puntos oscuros/.test(s)) w.push('puntos'); if (w.length) d.wasp = w;
          if (/moco|mucus cap/.test(s)) d.moco = 'si';
          if (/cancer|carcinoma|invasi|neoplasia avanzada|maligno/.test(s)) d.imp = 'ca';
          else if (/serrado tradicional|\btsa\b/.test(s)) d.imp = 'tsa';
          else if (/\blss\b|\bssl\b|\bssa\b|serrad[oa] sesil|sesil serrad|polipo serrado|lesion serrada/.test(s)) d.imp = 'ssl';
          else if (/hiperplasic/.test(s)) d.imp = 'hp';
          else if (/adenoma|adenomatos/.test(s)) d.imp = 'adenoma';
          if (/asa fria|polipectomia fria/.test(s)) d.res = 'fria';
          else if (/asa caliente|asa de diatermia|polipectomia (con asa )?(caliente|con diatermia)/.test(s)) d.res = 'caliente';
          else if (/\besd\b|diseccion submucosa/.test(s)) d.res = 'esd';
          else if (/\brme\b|\bemr\b|mucosectomia|reseccion mucosa endoscopica/.test(s)) { if (/fragment|piecemeal|en partes|en piezas/.test(s)) d.res = 'emrf'; else if (/en bloque/.test(s)) d.res = 'emrb'; else est.dudas.push({ txt: 'Mucosectomía de la lesión de ' + (mm || '?') + ' mm: el informe no dice si fue en bloque o fragmentada. Elegilo en el hallazgo.', seg: seg || estacionPorCm(cm) }); }
          else if (/piecemeal|reseccion fragmentada/.test(s)) est.dudas.push({ txt: 'Pólipo de ' + (mm || '?') + ' mm resecado en fragmentos: el informe no dice con qué. Elegilo en el hallazgo.', seg: seg || estacionPorCm(cm) });
          else if (/pinza/.test(s)) d.res = 'pinza';
          else if (/biopsi/.test(s)) d.res = 'bx';
          else if (/no se rese|no resec|se deja/.test(s)) d.res = 'no';
          var pzI = piezaDe(s); if (pzI && /^(fria|caliente|esd)$/.test(d.res || '')) d.pieza = pzI;
          if (/reseccion completa|completamente resec|bordes libres/.test(s)) d.completa = 'si'; else if (/incomplet/.test(s)) d.completa = 'no';
          if (/recupera/.test(s)) d.recup = 'si';
          if (/tinta china|tatuaje|tatu/.test(s)) d.tatuaje = 'si';
          if (d.res && d.res !== 'no') d.histo = 'pend';
          var h = nuevo('polipo', d, 'sigma');
          if (!d.paris) est.dudas.push({ txt: 'Pólipo de ' + (mm || '?') + ' mm: el informe no trae la clasificación de París.', seg: h.seg });
        } else if (/diverticul/.test(s)) {
          var dv = { grado: /multiples|numeros|abundant/.test(s) ? 'mult' : /aislad|escas|algun|unico|ocasional/.test(s) ? 'aisl' : 'mod', compl: /sangr/.test(s) ? 'sang' : /inflam|diverticulitis/.test(s) ? 'infl' : /estenos/.test(s) ? 'est' : 'no' };
          nuevo('diverticulos', dv, 'sigma');
        } else if (/pseudo ?-?prolapso/.test(s)) {
          var pp = {}; if ((m = f.match(/grado\s*(IV|III|[34])\b/i))) pp.gol = ['', 'I', 'II', 'III', 'IV'][romano(m[1])] || '';
          nuevo('pseudoprol', pp, 'anal'); est.dudas.push({ txt: 'Pseudoprolapso hemorroidal: completá el grado y si hay trombosis.', seg: 'anal' });
        } else if (/hemorroid/.test(s)) {
          var hd = {}; if ((m = f.match(/grado\s*(IV|III|II|I|[1-4])\b/i))) hd.gol = ['', 'I', 'II', 'III', 'IV'][romano(m[1])] || '';
          nuevo('hemorroides', hd, 'anal'); if (!hd.gol) est.dudas.push({ txt: 'Hemorroides sin grado de Goligher: completalo.', seg: 'anal' });
        } else if (/tumor|masa|neoformacion|vegetante|lesion estenosante|lesion ulcerada/.test(s)) {
          var md = { bx: /biopsi/.test(s) ? 'si' : '', franq: /no franqueable|infranqueable/.test(s) ? 'no' : /franqueable/.test(s) ? 'si' : '', tatuaje: /tinta china|tatu/.test(s) ? 'si' : '' };
          if (cm != null) md.dist = String(cm);
          if ((m = s.match(/(\d{2,3})\s*%/))) md.circ = +m[1] < 50 ? '<50' : +m[1] <= 75 ? '50-75' : '>75'; else if (/circunferencial|anular/.test(s)) md.circ = '>75';
          nuevo('masa', md, 'sigma');
        } else if (/angiodisplasia|ectasia vascular/.test(s)) nuevo('angio', { n: '1', sangrado: /sangr/.test(s) ? 'si' : 'no', apc: /argon|\bapc\b/.test(s) ? 'si' : '' }, 'ciego');
        else if (/colitis ulcerosa/.test(s)) { var cu = { bx: /biopsi/.test(s) ? 'si' : '' }; if ((m = s.match(/mayo\s*(\d)/))) cu.mayo = m[1]; nuevo('cu', cu, 'recto'); }
        else if (/lipoma/.test(s)) nuevo('lipoma', { nota: '' }, 'asc');
      } else {
        if (/esofagitis/.test(s) && !/eosinof/.test(s)) { var la = (m = f.match(/(?:Los\s*[AÁ]ngeles|\bLA)\s*:?\s*([A-D])\b/i)) ? m[1].toUpperCase() : (m = f.match(/grado\s*([A-D])\b/)) ? m[1] : ''; nuevo('esofagitis', { la: la }, 'esof_inf'); if (!la) est.dudas.push({ txt: 'Esofagitis sin grado de Los Ángeles: completalo.', seg: 'esof_inf' }); }
        else if (/parche gastrico|mucosa gastrica (ectopica|heterotopica)|inlet patch|heterotopia gastrica/.test(s)) nuevo('parche_g', { mm: mm != null ? String(mm) : '', irreg: /irregular|nodul|ulcer|deprimid/.test(s) && !/sin (zonas? |areas? )?(irregular|nodul|ulcer)/.test(s) ? 'si' : '' }, 'esof_sup');
        else if (/barrett/.test(s)) { var bd = {}; if ((m = f.match(/C\s*(\d+)\s*M\s*(\d+)/i))) { bd.C = m[1]; bd.M = m[2]; } nuevo('barrett', bd, 'uge'); }
        else if (/hernia hiatal|hernia de hiato/.test(s)) { var hh = {}; if ((m = s.match(/(\d+(?:[.,]\d)?)\s*cm/))) hh.cm = m[1].replace(',', '.'); if ((m = f.match(/Hill\s*(IV|III|II|I|[1-4])\b/i))) hh.hill = ['', 'I', 'II', 'III', 'IV'][romano(m[1])]; nuevo('hernia', hh, 'uge'); }
        else if (/varices/.test(s) && !/gastric|fund/.test(s)) { var vd = { rojos: /signos rojos|red wale|puntos rojos/.test(s) && !/sin signos rojos/.test(s) ? 'si' : /sin signos rojos/.test(s) ? 'no' : '', sangrado: /sangrado activo/.test(s) ? 'activo' : 'no', lig: /ligad/.test(s) ? 'si' : '' }; if ((m = f.match(/(?:grado|Paquet)\s*(IV|III|II|I)\b/i))) vd.paquet = m[1].toUpperCase(); nuevo('varices_e', vd, 'esof_inf'); }
        else if (/ulcera/.test(s)) { var ud = {}; if (mm != null) ud.mm = String(mm); if ((m = f.match(/Forrest\s*(I{1,3}[abc]?|Ia|Ib|IIa|IIb|IIc|III)/i))) ud.forrest = m[1].replace(/^i/i, 'I').replace(/([IV]+)([ABC])$/, function (a, b, c) { return b + c.toLowerCase(); }); if (/adrenalina|clip|termic|hemostasi/.test(s)) ud.hemo = /adrenalina/.test(s) && /clip|termic|argon/.test(s) ? 'dual' : /clip/.test(s) ? 'clip' : 'term'; nuevo('ulcera', ud, 'bulbo'); }
        else if (/gastritis|gastropatia|atrofia|metaplasia/.test(s) && !/hipertension portal|portal/.test(s)) { var gd = {}; if ((m = f.match(/\b([CO][123])\b/))) gd.kimura = m[1]; if (/(h\.?\s*pylori|\bhp\b)[^.]{0,20}(positiv|\+)/.test(s) || /ureasa positiv/.test(s)) gd.hp = 'pos'; else if (/(h\.?\s*pylori|\bhp\b)[^.]{0,20}negativ/.test(s)) gd.hp = 'neg'; if (/sydney/.test(s)) gd.sydney = 'si'; var zn = []; if (/atrofi/.test(s)) zn.push('atrofia'); if (/metaplasia/.test(s)) zn.push('mi'); if (zn.length) gd.zona = zn; var bxr = []; if (!gd.sydney && /biopsia|muestra/.test(s)) bxr.push('histo'); if (/ureasa|test rapido|giemsa|para (h\.?\s*pylori|hp)\b/.test(s)) bxr.push('hp'); if (bxr.length) gd.bxr = bxr; nuevo('gastropatia', gd, /fondo|techo|fundus/.test(s) ? 'fundus' : /cuerpo/.test(s) && !/antro/.test(s) ? 'cuerpo' : 'antro'); }
        else if (/polipo/.test(s)) { var pg = { n: '1' }; if (mm != null) pg.mm = String(mm); if ((m = f.match(/\b0\s*-\s*(Ip|Isp|Is|IIa|IIb|IIc|III)\b/))) pg.paris = '0-' + m[1]; if (/fundic/.test(s)) pg.imp = 'fundico'; else if (/hiperplasic/.test(s)) pg.imp = 'hiper'; else if (/adenoma/.test(s)) pg.imp = 'adenoma'; if (/\besd\b|diseccion submucosa/.test(s)) pg.res = 'esd'; else if (/\brme\b|\bemr\b|mucosectomia/.test(s)) pg.res = 'emr'; else if (/polipectom|\basa\b/.test(s)) pg.res = 'pol'; else if (/biopsi/.test(s)) pg.res = 'bx'; if (piezaDe(s) && /^(pol|emr|esd)$/.test(pg.res || '')) pg.pieza = piezaDe(s); nuevo('polipo_g', pg, 'cuerpo'); }
        else if (/hipertension portal|mosaico/.test(s)) nuevo('portal', { nota: '' }, 'cuerpo');
        else if (/candid|muguet/.test(s)) nuevo('candida', { nota: '' }, 'esof_med');
        else if (/mallory/.test(s)) nuevo('mallory', { sangrado: /activo/.test(s) ? 'activo' : 'no' }, 'uge');
      }
      /* frases de normalidad, recomendación y tolerancia */
      if (/sin (otras )?(lesiones|cambios|particularidades|alteraciones)|de aspecto normal|normal(es)?\b|conservad/.test(s)) usada = true;
      if (/valorar|control|repetir|se sugiere|se indica|aconseja|recomienda|seguimiento|nueva (vcc|veda|colonoscopia|endoscopia)/.test(s)) usada = true;
      if (/tolerad|sedacion|se progresa|preparacion|boston|decubito/.test(s)) usada = true;
      if (!usada) est.noLeido.push(f);
    });

    /* estaciones normales: si el informe dice que el resto está sin cambios */
    var segs = tipo === 'vcc' ? ['anal', 'recto', 'sigma', 'desc', 'esplen', 'transv', 'hepat', 'asc', 'ciego'] : ['esof_sup', 'esof_med', 'esof_inf', 'uge', 'cardias', 'fundus', 'cuerpo', 'incisura', 'antro', 'piloro', 'bulbo', 'd2'];
    var global = tipo === 'vcc' ? /mucosa colonica (sin cambios|sin lesiones|normal|de aspecto normal|conservada)|resto (del colon )?sin (lesiones|cambios)|colon sin (lesiones|alteraciones)|sin otros hallazgos/.test(x)
      : /sin (otras )?lesiones|resto (del estudio )?sin|de aspecto normal/.test(x);
    if (global) {
      var con = {}; est.hallazgos.forEach(function (h) { con[h.seg] = 1; });
      var marcadas = segs.filter(function (sg) { return !con[sg]; });
      marcadas.forEach(function (sg) { est.vistos[sg] = true; });
      if (tipo === 'vcc' && q.ileon === 'si' && !con.ileon) est.vistos.ileon = true;
      if (marcadas.length) est.notas.push({ txt: 'El informe dice que el resto ' + (tipo === 'vcc' ? 'del colon' : '') + ' está sin cambios: se marcaron Normal ' + marcadas.length + ' estaciones. Revisalas en el recorrido.', pes: 'segmento' });
    }
    if (tipo === 'vcc' && !q.ileon) est.dudas.push({ txt: 'El informe no dice si se canuló el íleon terminal: marcá «Normal» o «No canulado».', seg: 'ileon' });

    /* próxima endoscopía indicada en el informe */
    var ctrl = null;
    fr.forEach(function (f) {
      var s = sinTilde(f).toLowerCase(), mm2 = s.match(/(?:nueva|nuevo|control|repetir|valorar|realizar)[^.]{0,60}?\ben\s+(un|una|dos|tres|cuatro|cinco|seis|diez|doce|\d+)\s*(anos?|mes(?:es)?)/);
      if (mm2 && !ctrl) { var nn = numero(mm2[1]); ctrl = { meses: /mes/.test(mm2[2]) ? nn : nn * 12, texto: f, origen: 'informe' }; }
    });
    if (ctrl) est.cierre.control = ctrl;
    /* la frase del control ya sale en «Próxima endoscopía»: no se repite en las indicaciones */
    var ind = fr.filter(function (f) { return (!ctrl || f !== ctrl.texto) && /valorar|se sugiere|se indica|aconseja|recomienda|control con|consultar|traer|iniciar|suspender|continuar/i.test(sinTilde(f)); });
    if (ind.length) est.cierre.indicaciones = ind.join(' ');
    est.cierre.desarrollo = desarrollo;
    est.tipo = tipo;
    /* Unión GE: distancias desde la arcada dentaria y retrovisión (0.3.14) */
    if (tipo === 'eda') {
      var dist = function (re) { var mm = x.match(re); if (!mm) return ''; var v = parseFloat(mm[mm.length - 1].replace(',', '.')); return v >= 15 && v <= 60 ? String(v) : ''; };
      var ug = { z: dist(/linea z[^.;]{0,25}?(\d+(?:[.,]\d)?)\s*cm/), uge: dist(/(?:union (?:esofago ?gastrica|gastroesofagica|eg|ge)|\bueg\b|\buge\b)[^.;]{0,25}?(\d+(?:[.,]\d)?)\s*cm/), hiato: dist(/(?:pinzamiento|impronta diafragmatica|hiato diafragmatico)[^.;]{0,25}?(\d+(?:[.,]\d)?)\s*cm/) };
      if (ug.z || ug.uge || ug.hiato) { est.uge = {}; ['z', 'uge', 'hiato'].forEach(function (k) { if (ug[k]) est.uge[k] = ug[k]; }); }
      var hh0 = est.hallazgos.filter(function (h) { return h.tipo === 'hernia'; })[0];
      if (hh0 && (hh0.d.hill || hh0.d.cameron)) { est.retro = {}; if (hh0.d.hill) est.retro.hill = hh0.d.hill; delete hh0.d.hill; }
      var mh = x.match(/\bhill\s*(?:grado\s*)?(iv|iii|ii|i|[1-4])\b/);
      if (mh && !(est.retro || {}).hill) { est.retro = est.retro || {}; est.retro.hill = ['', 'I', 'II', 'III', 'IV'][/\d/.test(mh[1]) ? +mh[1] : { i: 1, ii: 2, iii: 3, iv: 4 }[mh[1]]]; }
      if (/cameron/.test(x) && !/sin (erosiones de )?cameron/.test(x)) { est.retro = est.retro || {}; est.retro.cameron = 'si'; }
      if (hh0 && est.uge && est.uge.uge && est.uge.hiato) delete hh0.d.cm;
    }
    if (!p.indicacion) est.dudas.push({ txt: 'El informe no trae la indicación del estudio.', pes: 'paciente' });
    if (!p.edad) est.dudas.push({ txt: 'Falta la edad' + (p.sexo ? '' : ' y el sexo') + ' del paciente.', pes: 'paciente' });
    return est;
  }

  /* ---------- 3. IA gratuita de Chrome (corre en el equipo; si no está, se sigue sin ella) ---------- */
  function iaLocalDisponible() {
    var LM = window.LanguageModel || (window.ai && window.ai.languageModel);
    if (!LM || !LM.availability && !LM.capabilities) return Promise.resolve(false);
    try { return (LM.availability ? LM.availability() : LM.capabilities().then(function (c) { return c.available; })).then(function (a) { return a === 'available' || a === 'readily' || a === 'downloadable' || a === 'after-download'; }, function () { return false; }); } catch (e) { return Promise.resolve(false); }
  }
  /* los números (medidas, cm, Boston, NICE) tienen que quedar idénticos: si la IA cambia uno, se descarta su versión */
  function mismosNumeros(a, b) { function n(t) { return (String(t).match(/\d+/g) || []).sort().join(','); } return n(a) === n(b); }
  function conTope(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(null); }, ms); })]); }
  function pulirConIA(texto) {
    var LM = window.LanguageModel || (window.ai && window.ai.languageModel);
    if (!texto) return Promise.resolve(null);
    return conTope(iaLocalDisponible().then(function (si) {
      if (!si) return null;
      return LM.create({ expectedInputs: [{ type: 'text', languages: ['es'] }], expectedOutputs: [{ type: 'text', languages: ['es'] }] }).then(function (s) {
        var pr = 'Sos un endoscopista. Corregí la ortografía, los acentos y los errores de lectura de este informe endoscópico escrito en castellano rioplatense. ' +
          'No agregues ni quites datos, no cambies medidas, números, clasificaciones ni conductas, no inventes nada. Respondé solo con el texto corregido.\n\n' + texto;
        return s.prompt(pr).then(function (r) { try { s.destroy(); } catch (e) {} r = String(r || '').trim(); return r.length > texto.length * 0.6 && r.length < texto.length * 1.6 && mismosNumeros(texto, r) ? r : null; });
      });
    }), 45000).catch(function () { return null; });
  }

  /* PDF de E-BA para adjuntar: cada hoja como imagen A4. Entre todas pesan poco más de 1 MB como mucho, porque el borrador
     se guarda en el navegador (lugar limitado) y en la nube cada hoja ocupa el lugar de una foto (menos de 1 MB). */
  var ADJ_HOJAS = 8, ADJ_TOTAL = 1200000, ADJ_UNA = 900000;
  function hojasPdf(file) {
    return Promise.all([file.arrayBuffer(), pdfjs()]).then(function (r) { return r[1].getDocument({ data: r[0] }).promise; }).then(function (d) {
      if (d.numPages > ADJ_HOJAS) { d.destroy(); throw new Error('largo'); }
      var telas = [], texto = '', i = 0;
      function sig() {
        if (++i > d.numPages) return null;
        return d.getPage(i).then(function (p) {
          var v = p.getViewport({ scale: 1240 / p.getViewport({ scale: 1 }).width }), c = document.createElement('canvas'), g = c.getContext('2d');
          c.width = Math.round(v.width); c.height = Math.round(v.height); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); telas.push(c);
          return p.render({ canvasContext: g, viewport: v }).promise.then(function () { return p.getTextContent(); }).then(function (t) { texto += ' ' + t.items.map(function (x) { return x.str; }).join(' '); return sig(); });
        });
      }
      return Promise.resolve(sig()).then(function () {
        d.destroy();
        for (var q = [.82, .7, .58, .45], k = 0; k < q.length; k++) {
          var h = telas.map(function (c) { return c.toDataURL('image/jpeg', q[k]); });
          if (h.every(function (x) { return x.length < ADJ_UNA; }) && h.reduce(function (n, x) { return n + x.length; }, 0) < ADJ_TOTAL) return { hojas: h, texto: texto };
        }
        throw new Error('pesado');
      });
    });
  }
  window.LUMEN_IMPORTAR = { hojasPdf: hojasPdf, leerArchivo: leerArchivo, interpretar: interpretar, corregirOCR: corregirOCR, iaLocalDisponible: iaLocalDisponible, pulirConIA: pulirConIA, _cabecera: cabecera, _frases: frases };
})();
