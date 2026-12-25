/* LUMEN · firma electrónica (Ley 25.506) con código, huella SHA-256 y registro de auditoría encadenado.
   El registro se guarda aparte ('lumen.auditoria'), la app nunca lo borra y cada entrada lleva la huella de la anterior:
   si alguien quita o cambia una entrada, la cadena se rompe y la app lo muestra. */
var LUMEN_FIRMA = (function () {
  var CLAVE = 'lumen.auditoria';
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function sha(txt) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)).then(hex); }
  /* contenido que se firma: todo el informe menos la firma, la opinión de IA (anexo) y la auditoría */
  function contenido(est) {
    var c = JSON.parse(JSON.stringify(est)); delete c.firmado; delete c.ia; delete c.auditoria;
    return JSON.stringify(c);
  }
  function huella(est) {
    var fotos = est.fotos || [];
    var adj = est.adjunto && est.adjunto.hojas || []; /* el PDF de E-BA adjunto también queda firmado */
    return Promise.all(fotos.concat(adj).map(function (f) { return String(f).indexOf('foto:') === 0 ? Promise.resolve(String(f).slice(5)) : sha(f); })).then(function (ks) {
      var c = JSON.parse(contenido(est)); c.fotos = ks.slice(0, fotos.length).map(function (k) { return 'foto:' + k; });
      if (c.adjunto) c.adjunto.hojas = ks.slice(fotos.length).map(function (k) { return 'foto:' + k; });
      return sha(JSON.stringify(c));
    });
  }
  function codigo(h) { return 'LUM-' + h.slice(0, 4).toUpperCase() + '-' + h.slice(4, 8).toUpperCase() + '-' + h.slice(8, 12).toUpperCase(); }
  function leer() { try { return JSON.parse(localStorage.getItem(CLAVE)) || []; } catch (e) { return []; } }
  var cola = Promise.resolve();
  /* agrega una entrada al final; nunca reescribe ni borra las anteriores */
  function registrar(estudio, evento, detalle, quien) {
    cola = cola.then(function () {
      var l = leer(), prev = l.length ? l[l.length - 1].hash : 'inicio';
      var e = { n: l.length + 1, cuando: Date.now(), estudio: estudio || '', evento: evento, detalle: detalle || '', quien: quien || '', prev: prev };
      return sha(prev + '|' + e.n + '|' + e.cuando + '|' + e.estudio + '|' + e.evento + '|' + e.detalle + '|' + e.quien).then(function (h) {
        e.hash = h; l.push(e);
        try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch (x) { }
        if (typeof LUMEN_DB !== 'undefined') return LUMEN_DB.auditoriaPut(e).then(function () { return e; }, function () { return e; });
        return e;
      });
    });
    return cola;
  }
  function delEstudio(id) { return leer().filter(function (e) { return e.estudio === id; }); }
  /* revisa la cadena completa: devuelve { ok, total, rota (n.º de entrada) } */
  function verificarCadena() {
    return cola.then(function () { return verificarCadena2(); }).then(function (r) {
      if (!r.ok || typeof LUMEN_DB === 'undefined') return r;
      return LUMEN_DB.auditoriaTodo().then(function (esp) {
        var l = leer();
        if (esp.length > l.length) return { ok: false, total: l.length, rota: l.length + 1, faltan: esp.length - l.length };
        for (var k = 0; k < esp.length; k++) { var e = esp[k], o = l[e.n - 1]; if (!o || o.hash !== e.hash) return { ok: false, total: l.length, rota: e.n }; }
        return r;
      }, function () { return r; });
    });
  }
  function verificarCadena2() {
    var l = leer(), i = 0, prev = 'inicio';
    function paso() {
      if (i >= l.length) return Promise.resolve({ ok: true, total: l.length });
      var e = l[i];
      if (e.prev !== prev || e.n !== i + 1) return Promise.resolve({ ok: false, total: l.length, rota: i + 1 });
      return sha(e.prev + '|' + e.n + '|' + e.cuando + '|' + e.estudio + '|' + e.evento + '|' + e.detalle + '|' + e.quien).then(function (h) {
        if (h !== e.hash) return { ok: false, total: l.length, rota: i + 1 };
        prev = e.hash; i++; return paso();
      });
    }
    return paso();
  }
  function exportar() { return JSON.stringify({ app: 'LUMEN', exportado: new Date().toISOString(), auditoria: leer() }, null, 1); }
  return { huella: huella, codigo: codigo, registrar: registrar, leer: leer, delEstudio: delEstudio, verificarCadena: verificarCadena, exportar: exportar, CLAVE: CLAVE };
})();
