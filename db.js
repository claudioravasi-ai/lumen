/* LUMEN · base de informes en el equipo (IndexedDB).
   - 'informes': una fila por versión (id@vN), sin fotos; índices por fecha, DNI, apellido y endoscopista.
   - 'fotos': cada foto una sola vez (clave = su huella), en binario JPEG: ocupa ~25 % menos que el texto base64
     y no se duplica entre versiones. Solo se leen cuando el médico abre el estudio. */
var LUMEN_DB = (function () {
  var NOMBRE = 'lumen', VER = 2, db = null;
  function abrirDB() {
    if (db) return Promise.resolve(db);
    return new Promise(function (ok, mal) {
      var r = indexedDB.open(NOMBRE, VER);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains('informes')) {
          var inf = d.createObjectStore('informes', { keyPath: 'clave' });
          ['id', 'fecha', 'dni', 'apellido', 'endoscopista'].forEach(function (k) { inf.createIndex(k, k); });
        }
        if (!d.objectStoreNames.contains('fotos')) d.createObjectStore('fotos', { keyPath: 'k' });
        if (!d.objectStoreNames.contains('auditoria')) d.createObjectStore('auditoria', { keyPath: 'n' });
      };
      r.onsuccess = function () { db = r.result; ok(db); };
      r.onerror = function () { mal(r.error); };
    });
  }
  function tx(stores, modo, fn) {
    return abrirDB().then(function (d) {
      return new Promise(function (ok, mal) {
        var t = d.transaction(stores, modo), res; res = fn(t);
        t.oncomplete = function () { ok(res && res.result !== undefined ? res.result : res); };
        t.onerror = function () { mal(t.error); }; t.onabort = function () { mal(t.error); };
      });
    });
  }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function apellido(nombre) { var n = norm(nombre); return n.indexOf(',') >= 0 ? n.split(',')[0].trim() : n.split(' ')[0]; }
  function sha(txt) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
  function aBlob(dataURL) { var p = dataURL.split(','), bin = atob(p[1]), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: (p[0].match(/:(.*?);/) || [])[1] || 'image/jpeg' }); }
  function aDataURL(blob) { return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.readAsDataURL(blob); }); }

  /* guarda el estudio como su versión (id@vN); las fotos aparte y sin repetir */
  function guardar(est, extra) {
    var nf = (est.fotos || []).length, fotos = (est.fotos || []).concat(est.adjunto && est.adjunto.hojas || []); /* las hojas del PDF adjunto se guardan igual que las fotos */
    return Promise.all(fotos.map(function (f) { return String(f).indexOf('foto:') === 0 ? Promise.resolve(f.slice(5)) : sha(f); })).then(function (claves) {
      var copia = JSON.parse(JSON.stringify(est)); copia.fotos = claves.slice(0, nf).map(function (k) { return 'foto:' + k; });
      if (copia.adjunto) copia.adjunto.hojas = claves.slice(nf).map(function (k) { return 'foto:' + k; });
      var p = est.paciente || {}, v = est.version || 1;
      var fila = { clave: est.id + '@v' + v, id: est.id, version: v, tipo: est.tipo, fecha: p.fecha || '', dni: String(p.dni || '').replace(/\D/g, ''), apellido: apellido(p.nombre), nombre: p.nombre || '', nombreN: norm(p.nombre), endoscopista: norm(p.endoscopista), endoscopistaTxt: p.endoscopista || '', firmado: !!est.firmado, codigo: est.firmado ? est.firmado.codigo || '' : '', cuando: est.firmado ? est.firmado.cuando : Date.now(), modificacion: est.modificacion || null, nube: 0, guardado: Date.now(), nivel: extra && extra.nivel || 0, resumen: extra && extra.resumen || '', fotosN: nf, est: copia };
      return tx(['informes', 'fotos'], 'readwrite', function (t) {
        var fs = t.objectStore('fotos');
        fotos.forEach(function (f, i) {
          if (String(f).indexOf('foto:') === 0) return;
          var k = claves[i], g = fs.get(k);
          g.onsuccess = function () { if (!g.result) fs.put({ k: k, blob: aBlob(f) }); };
        });
        var inf = t.objectStore('informes'), prev = inf.get(fila.clave);
        prev.onsuccess = function () {
          if (prev.result && prev.result.firmado && !fila.firmado) return; /* una versión firmada nunca se pisa con un borrador */
          if (prev.result && prev.result.firmado && fila.firmado && prev.result.codigo && prev.result.codigo !== fila.codigo) return;
          inf.put(fila);
        };
      });
    });
  }
  function todas() { return tx(['informes'], 'readonly', function (t) { return t.objectStore('informes').getAll(); }); }
  /* busca sin traer fotos: texto = apellido, nombre o DNI; desde/hasta = AAAA-MM-DD; endo = endoscopista */
  function buscar(f) {
    f = f || {};
    var txt = norm(f.texto), dig = String(f.texto || '').replace(/\D/g, ''), endo = norm(f.endo);
    return todas().then(function (l) {
      var ult = {}; l.forEach(function (x) { if (!ult[x.id] || x.version > ult[x.id]) ult[x.id] = x.version; });
      return l.filter(function (x) {
        if (txt && !(x.nombreN.indexOf(txt) >= 0 || x.apellido.indexOf(txt) === 0 || (dig.length >= 3 && x.dni.indexOf(dig) >= 0))) return false;
        if (f.desde && x.fecha < f.desde) return false;
        if (f.hasta && x.fecha > f.hasta) return false;
        if (endo && x.endoscopista.indexOf(endo) < 0) return false;
        if (f.soloFirmados && !x.firmado) return false;
        return true;
      }).map(function (x) { x.vigente = x.version === ult[x.id]; delete x.est; return x; })
        .sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || '') || b.cuando - a.cuando; });
    });
  }
  function versiones(id) { return tx(['informes'], 'readonly', function (t) { return t.objectStore('informes').index('id').getAll(id); }).then(function (l) { return l.sort(function (a, b) { return a.version - b.version; }); }); }
  /* abre una versión y recién ahí trae sus fotos */
  function abrir(clave) {
    return tx(['informes'], 'readonly', function (t) { return t.objectStore('informes').get(clave); }).then(function (fila) {
      if (!fila) throw new Error('No está en la base');
      var est = fila.est, nf = (est.fotos || []).length, ks = (est.fotos || []).concat(est.adjunto && est.adjunto.hojas || []).map(function (f) { return String(f).slice(5); });
      return tx(['fotos'], 'readonly', function (t) { var s = t.objectStore('fotos'), out = []; ks.forEach(function (k, i) { var g = s.get(k); g.onsuccess = function () { out[i] = g.result; }; }); return out; })
        .then(function (regs) { return Promise.all(regs.map(function (r) { return r ? aDataURL(r.blob) : null; })); })
        .then(function (urls) { est.fotos = urls.slice(0, nf).filter(Boolean); if (est.adjunto) est.adjunto.hojas = est.adjunto.hojas.map(function (h, i) { return urls[nf + i] || h; }); return est; });
    });
  }
  function porCodigo(codigo) { return todas().then(function (l) { return l.filter(function (x) { return x.codigo === codigo; })[0] || null; }); }
  function borrarBorrador(clave) {
    return tx(['informes'], 'readwrite', function (t) { var s = t.objectStore('informes'), g = s.get(clave); g.onsuccess = function () { if (g.result && !g.result.firmado) s.delete(clave); }; });
  }
  /* ---- apoyo para la nube ---- */
  function pendientes() { return todas().then(function (l) { return l.filter(function (x) { return x.nube !== 1 && !/^paciente de ejemplo/i.test(x.nombre || ''); }); }); }
  function fila(clave) { return tx(['informes'], 'readonly', function (t) { return t.objectStore('informes').get(clave); }); }
  function marcarSubido(clave, cuandoGuardado) {
    return tx(['informes'], 'readwrite', function (t) { var s = t.objectStore('informes'), g = s.get(clave); g.onsuccess = function () { var x = g.result; if (x && x.guardado === cuandoGuardado) { x.nube = 1; s.put(x); } }; });
  }
  function fotoDato(k) { return tx(['fotos'], 'readonly', function (t) { return t.objectStore('fotos').get(k); }).then(function (r) { return r ? aDataURL(r.blob) : null; }); }
  function tieneFoto(k) { return tx(['fotos'], 'readonly', function (t) { return t.objectStore('fotos').count(k); }).then(function (n) { return n > 0; }); }
  function guardarDesdeNube(f, est, fotos) {
    return tx(['informes', 'fotos'], 'readwrite', function (t) {
      var fs = t.objectStore('fotos'); Object.keys(fotos || {}).forEach(function (k) { fs.put({ k: k, blob: aBlob(fotos[k]) }); });
      var x = JSON.parse(JSON.stringify(f)); x.est = est; x.nube = 1; delete x.uid; delete x.subido; delete x.vigente; delete x.enNube;
      var inf = t.objectStore('informes'), g = inf.get(x.clave);
      g.onsuccess = function () { if (!g.result || !g.result.firmado) inf.put(x); };
    });
  }
  function auditoriaPendientes() { return auditoriaTodo().then(function (l) { return l.filter(function (e) { return !e.nube; }); }); }
  function auditoriaMarcar(n) { return tx(['auditoria'], 'readwrite', function (t) { var s = t.objectStore('auditoria'), g = s.get(n); g.onsuccess = function () { if (g.result) { g.result.nube = 1; s.put(g.result); } }; }); }
  /* los casos de ejemplo son ficticios: no ocupan lugar en la base de este equipo */
  function borrarEjemplos() {
    return tx(['informes'], 'readwrite', function (t) {
      var o = { result: 0 }, c = t.objectStore('informes').openCursor();
      c.onsuccess = function () { var cur = c.result; if (!cur) return; if (/^paciente de ejemplo/i.test(cur.value.nombre || '')) { cur.delete(); o.result++; } cur.continue(); };
      return o;
    }).catch(function () { return 0; });
  }
  function espacio() { return navigator.storage && navigator.storage.estimate ? navigator.storage.estimate() : Promise.resolve(null); }
  /* copia espejo de la auditoría: solo agrega, nunca borra */
  function auditoriaPut(e) { return tx(['auditoria'], 'readwrite', function (t) { var s = t.objectStore('auditoria'), g = s.get(e.n); g.onsuccess = function () { if (!g.result) s.put(e); }; }); }
  function auditoriaTodo() { return tx(['auditoria'], 'readonly', function (t) { return t.objectStore('auditoria').getAll(); }); }
  return { pendientes: pendientes, fila: fila, marcarSubido: marcarSubido, fotoDato: fotoDato, tieneFoto: tieneFoto, guardarDesdeNube: guardarDesdeNube, auditoriaPendientes: auditoriaPendientes, auditoriaMarcar: auditoriaMarcar, auditoriaPut: auditoriaPut, auditoriaTodo: auditoriaTodo, guardar: guardar, buscar: buscar, versiones: versiones, abrir: abrir, porCodigo: porCodigo, borrarBorrador: borrarBorrador, borrarEjemplos: borrarEjemplos, espacio: espacio, norm: norm };
})();
