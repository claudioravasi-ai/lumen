/* LUMEN · resultado de la biopsia (27-12-2026).
   Habla con el servidor de METRIA (Apps Script): avisa cada informe firmado con muestras (para el recordatorio de los 25 días),
   trae las hojas que mandó el paciente y avisa cuando el informe quedó actualizado. La llave del QR nunca se manda.
   El servidor comprueba la sesión del médico contra la base de LUMEN antes de contestar. */
var LUMEN_AP = (function () {
  var URL_AP = 'https://script.google.com/macros/s/AKfycbxHs7I9GhqKwTYY2_IEPrrfgnr3rkE2-BOi7lW42k8nJtIjho7kHq3o_Vc1Xbi3T6U6zA/exec';
  var MAX = 16, TOTAL = 1200000, UNA = 540000, COLA = 'lumen.ap.cola';
  function pedir(accion, datos) {
    return LUMEN_NUBE.token().then(function (t) {
      return fetch(URL_AP, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ accion: accion, idToken: t }, datos)) });
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.ok) { var e = new Error(j.error || 'error'); e.code = j.error; throw e; } return j; });
  }
  function imagen(u) { return new Promise(function (ok, mal) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { mal(new Error('imagen')); }; i.src = u; }); }
  /* todas las hojas juntas pesan poco más de 1 MB como mucho: el borrador vive en el navegador */
  function achicar(urls) {
    return Promise.all(urls.map(imagen)).then(function (ims) {
      for (var l = 1500; l >= 700; l -= 200) for (var q = .8; q > .4; q -= .15) {
        var h = ims.map(function (i) { var k = Math.min(1, l / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); });
        if (h.every(function (x) { return x.length < UNA; }) && h.reduce(function (n, x) { return n + x.length; }, 0) < TOTAL) return h;
      }
      throw new Error('pesado');
    });
  }
  /* PDF o fotos elegidas a mano (el paciente trajo el papel) */
  function leer(files) {
    return Array.prototype.slice.call(files).reduce(function (p, f) {
      return p.then(function (l) {
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) return LUMEN_IMPORTAR.hojasPdf(f).then(function (r) { return l.concat(r.hojas); });
        return new Promise(function (ok, mal) { var r = new FileReader(); r.onload = function () { imagen(r.result).then(function () { ok(l.concat(r.result)); }, mal); }; r.onerror = mal; r.readAsDataURL(f); });
      });
    }, Promise.resolve([]));
  }
  /* avisos que no salieron (sin internet): quedan anotados por clave de informe, sin datos del paciente */
  function cola() { try { return JSON.parse(localStorage.getItem(COLA)) || []; } catch (e) { return []; } }
  function poner(l) { try { localStorage.setItem(COLA, JSON.stringify(l.slice(-60))); } catch (e) { } }
  function encolar(clave) { var l = cola().filter(function (x) { return x !== clave; }); l.push(clave); poner(l); }
  function quitar(clave) { poner(cola().filter(function (x) { return x !== clave; })); }
  return { pedir: pedir, achicar: achicar, leer: leer, cola: cola, encolar: encolar, quitar: quitar, MAX: MAX };
})();
