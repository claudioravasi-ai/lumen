/* LUMEN · base en línea (Firebase: Authentication + Firestore, plan gratuito Spark).
   - Solo entran endoscopistas dados de alta en la colección «medicos» (lo controla la regla de seguridad).
   - Sube cuando alguien guarda, firma, entra o abre «Guardados». No hay nada rodando de fondo.
   - Los informes firmados, las fotos y la auditoría solo se crean: no se pueden cambiar ni borrar (reglas).
   - «verificaciones/{código}» guarda solo código, fecha, matrícula, tipo y huella corta: lo lee el QR sin datos del paciente. */
var LUMEN_NUBE = (function () {
  var SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
  var cfg = typeof LUMEN_NUBE_CONFIG !== 'undefined' ? LUMEN_NUBE_CONFIG : null;
  var fb = null, auth = null, fs = null, usuario = null, medico = null, listo = null, subiendo = null, avisos = [];
  function hayConfig() { return !!(cfg && cfg.apiKey && cfg.projectId); }
  function cargar(src) { return new Promise(function (ok, mal) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { mal(new Error('No se pudo cargar Firebase (¿sin internet?)')); }; document.head.appendChild(s); }); }
  function avisar() { avisos.forEach(function (f) { try { f(estado()); } catch (e) { } }); }
  function iniciar() {
    if (!hayConfig()) return Promise.resolve(false);
    if (listo) return listo;
    listo = (window.firebase && firebase.firestore ? Promise.resolve() : cargar(SDK + 'firebase-app-compat.js').then(function () { return Promise.all([cargar(SDK + 'firebase-auth-compat.js'), cargar(SDK + 'firebase-firestore-compat.js')]); }))
      .then(function () {
        fb = firebase.apps.length ? firebase.app() : firebase.initializeApp(cfg);
        auth = fb.auth(); fs = fb.firestore();
        return new Promise(function (ok) {
          var primera = true;
          auth.onAuthStateChanged(function (u) {
            usuario = u; medico = null;
            var p = u ? fs.collection('medicos').doc(u.uid).get().then(function (d) { medico = d.exists && d.data().activo === true ? d.data() : null; }, function () { medico = null; }) : Promise.resolve();
            p.then(function () { avisar(); if (primera) { primera = false; ok(true); } });
          });
        });
      })
      .catch(function (e) { listo = null; throw e; });
    return listo;
  }
  function estado() { return { config: hayConfig(), usuario: usuario ? usuario.email : '', uid: usuario ? usuario.uid : '', medico: medico, habilitado: !!(usuario && medico) }; }
  function entrar(email, clave) {
    return iniciar().then(function () { return auth.signInWithEmailAndPassword(email, clave); }).then(function () { return iniciar(); }).then(function () {
      return fs.collection('medicos').doc(auth.currentUser.uid).get();
    }).then(function (d) {
      medico = d.exists && d.data().activo === true ? d.data() : null; avisar();
      if (!medico) throw new Error('La cuenta existe pero no está habilitada como endoscopista de la Unidad. Pedile al administrador que la active.');
      return estado();
    });
  }
  function salir() { return iniciar().then(function () { return auth.signOut(); }); }
  function olvide(email) { return iniciar().then(function () { return auth.sendPasswordResetEmail(email); }); }
  function equipo() { var k = 'lumen.equipo', v = localStorage.getItem(k); if (!v) { v = Math.random().toString(36).slice(2, 10); localStorage.setItem(k, v); } return v; }

  /* sube lo pendiente de este equipo; devuelve { informes, auditoria, errores } */
  var otraVez = false;
  function sincronizar() {
    if (subiendo) { otraVez = true; return subiendo; }
    subiendo = iniciar().then(function (ok) {
      if (!ok || !usuario || !medico) return { informes: 0, auditoria: 0, errores: 0, sinSesion: true };
      var r = { informes: 0, auditoria: 0, errores: 0 };
      return LUMEN_DB.pendientes().then(function (l) {
        l.sort(function (a, b) { return (a.version || 1) - (b.version || 1); }); /* la versión anterior sube primero */
        return l.reduce(function (p, x) { return p.then(function () { return subirFila(x).then(function () { r.informes++; }, function (e) { r.errores++; r.ultimoError = e && e.message; }); }); }, Promise.resolve());
      }).then(function () { return LUMEN_DB.auditoriaPendientes(); }).then(function (l) {
        return l.reduce(function (p, e) { return p.then(function () { return subirAuditoria(e).then(function () { r.auditoria++; }, function () { r.errores++; }); }); }, Promise.resolve());
      }).then(function () { return r; });
    }).then(function (r) {
      subiendo = null;
      if (otraVez) { otraVez = false; return sincronizar().then(function (r2) { return { informes: r.informes + r2.informes, auditoria: r.auditoria + r2.auditoria, errores: r2.errores, sinSesion: r2.sinSesion }; }); }
      avisar(); return r;
    }, function (e) { subiendo = null; otraVez = false; throw e; });
    return subiendo;
  }
  function existe(ref) { return ref.get().then(function (d) { return d.exists ? d : null; }); }
  function subirFila(x) {
    var uid = usuario.uid, est = x.est, refI = fs.collection('informes').doc(x.clave), refC = fs.collection('cuerpos').doc(x.clave);
    return existe(refI).then(function (d) {
      if (d && d.data().firmado) return; /* ya está firmado en la nube: no se toca */
      /* 1) fotos que falten (una vez cada una) */
      var ks = LUMEN_FIRMA.imagenes(est).map(function (f) { return String(f).slice(5); });
      return ks.reduce(function (p, k) {
        return p.then(function () {
          var rf = fs.collection('fotos').doc(k);
          return existe(rf).then(function (ya) { if (ya) return; return LUMEN_DB.fotoDato(k).then(function (dato) { if (dato) return rf.set({ d: dato, uid: uid }); }); });
        });
      }, Promise.resolve()).then(function () {
        var liv = {}; ['clave', 'id', 'version', 'tipo', 'fecha', 'dni', 'apellido', 'nombre', 'nombreN', 'endoscopista', 'endoscopistaTxt', 'firmado', 'codigo', 'cuando', 'nivel', 'resumen', 'fotosN'].forEach(function (k) { liv[k] = x[k] === undefined ? null : x[k]; });
        liv.modificacion = x.modificacion || null; liv.uid = uid; liv.equipo = equipo(); liv.subido = firebase.firestore.FieldValue.serverTimestamp();
        var b = fs.batch();
        b.set(refC, { est: JSON.stringify(est), firmado: !!x.firmado, uid: uid });
        b.set(refI, liv);
        if (x.firmado && est.firmado && est.firmado.codigo) {
          b.set(fs.collection('verificaciones').doc(est.firmado.codigo), { codigo: est.firmado.codigo, uid: uid, h: est.firmado.huella.slice(0, 16), cuando: est.firmado.cuando, matricula: est.firmado.matricula || '', tipo: est.tipo, version: est.version || 1, reemplazadaPor: '', unidad: 'Unidad de Endoscopía Digestiva · HRU' });
        }
        return b.commit().then(function () {
          var m = est.modificacion;
          if (x.firmado && m && m.codigoAnterior && est.firmado && est.firmado.codigo) {
            var rv = fs.collection('verificaciones').doc(m.codigoAnterior);
            return existe(rv).then(function (v) { if (v && !v.data().reemplazadaPor) return rv.update({ reemplazadaPor: est.firmado.codigo + ' · v' + (est.version || 2) + ' · ' + m.motivo.slice(0, 140) }); });
          }
        });
      });
    }).then(function () { return LUMEN_DB.marcarSubido(x.clave, x.guardado); });
  }
  function subirAuditoria(e) {
    var ref = fs.collection('auditoria').doc(equipo() + '-' + e.n);
    return existe(ref).then(function (d) {
      if (d) return;
      return ref.set({ n: e.n, cuando: e.cuando, estudio: e.estudio, evento: e.evento, detalle: e.detalle, quien: e.quien, prev: e.prev, hash: e.hash, equipo: equipo(), uid: usuario.uid });
    }).then(function () { return LUMEN_DB.auditoriaMarcar(e.n); });
  }

  /* busca en la nube sin traer cuerpos ni fotos; un filtro va al servidor y el resto se aplica acá */
  function buscar(f) {
    return iniciar().then(function (ok) {
      if (!ok || !usuario || !medico) return [];
      f = f || {};
      var txt = LUMEN_DB.norm(f.texto), dig = String(f.texto || '').replace(/\D/g, ''), endo = LUMEN_DB.norm(f.endo), q = fs.collection('informes');
      if (dig.length >= 6) q = q.where('dni', '==', dig);
      else if (txt && !dig) { var ap = txt.split(/[ ,]/)[0]; q = q.orderBy('apellido').startAt(ap).endAt(ap + '\uf8ff'); }
      else if (f.desde || f.hasta) { if (f.desde) q = q.where('fecha', '>=', f.desde); if (f.hasta) q = q.where('fecha', '<=', f.hasta); q = q.orderBy('fecha', 'desc'); }
      else if (endo) q = q.where('endoscopista', '==', endo);
      else q = q.orderBy('cuando', 'desc');
      return q.limit(60).get().then(function (snap) {
        return snap.docs.map(function (d) { var x = d.data(); x.enNube = true; return x; }).filter(function (x) {
          if (txt && !(x.nombreN.indexOf(txt) >= 0 || x.apellido.indexOf(txt) === 0 || (dig.length >= 3 && x.dni.indexOf(dig) >= 0))) return false;
          if (f.desde && x.fecha < f.desde) return false;
          if (f.hasta && x.fecha > f.hasta) return false;
          if (endo && x.endoscopista.indexOf(endo) < 0) return false;
          if (f.soloFirmados && !x.firmado) return false;
          return true;
        });
      });
    });
  }
  /* solo el cuerpo de un informe (sin fotos): para mostrar las lesiones de un estudio anterior (20-12-2026) */
  function cuerpo(clave) {
    return iniciar().then(function (ok) {
      if (!ok || !usuario || !medico) return null;
      return fs.collection('cuerpos').doc(clave).get().then(function (d) { return d.exists ? JSON.parse(d.data().est) : null; });
    });
  }
  /* casos de E-BA (esófago de Barrett) de ese paciente: misma base y misma cuenta. Trae solo la ficha liviana, última versión de cada uno */
  function casosEba(dni) {
    return iniciar().then(function (ok) {
      if (!ok || !usuario || !medico) throw new Error('sin sesión');
      return fs.collection('eba_casos').where('dni', '==', String(dni)).get();
    }).then(function (s) {
      var u = {}; s.docs.map(function (d) { return d.data(); }).forEach(function (x) { if (!u[x.id] || x.version > u[x.id].version) u[x.id] = x; });
      return Object.keys(u).map(function (i) { return u[i]; }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    });
  }
  /* trae a este equipo un informe de la nube (con sus fotos) para abrirlo */
  function traer(clave) {
    return iniciar().then(function () {
      return Promise.all([fs.collection('informes').doc(clave).get(), fs.collection('cuerpos').doc(clave).get()]);
    }).then(function (r) {
      if (!r[0].exists || !r[1].exists) throw new Error('No está en la nube');
      var fila = r[0].data(), est = JSON.parse(r[1].data().est), ks = LUMEN_FIRMA.imagenes(est).map(function (f) { return String(f).slice(5); }), fotos = {};
      return ks.reduce(function (p, k) {
        return p.then(function () { return LUMEN_DB.tieneFoto(k).then(function (ya) { if (ya) return; return fs.collection('fotos').doc(k).get().then(function (d) { if (d.exists) fotos[k] = d.data().d; }); }); });
      }, Promise.resolve()).then(function () { return LUMEN_DB.guardarDesdeNube(fila, est, fotos); });
    });
  }
  function versiones(id) {
    return iniciar().then(function (ok) { if (!ok || !medico) return []; return fs.collection('informes').where('id', '==', id).get().then(function (s) { return s.docs.map(function (d) { return d.data(); }); }); });
  }
  /* firma del médico en su cuenta (firmas/{uid}): la ve solo él, en cualquier equipo */
  function leerFirma() { return iniciar().then(function (ok) { if (!ok || !usuario || !medico) return null; return fs.collection('firmas').doc(usuario.uid).get().then(function (d) { return d.exists ? d.data().d : null; }, function () { return null; }); }); }
  function guardarFirma(dato) { return iniciar().then(function (ok) { if (!ok || !usuario || !medico) return false; return fs.collection('firmas').doc(usuario.uid).set({ d: dato, uid: usuario.uid, cuando: Date.now() }).then(function () { return true; }, function () { return false; }); }); }
  /* borra un borrador SIN firmar de la nube; solo el médico que lo subió (las reglas lo exigen igual) */
  function borrarBorrador(clave) {
    return iniciar().then(function (ok) {
      if (!ok || !usuario || !medico) throw new Error('sin sesión');
      var refI = fs.collection('informes').doc(clave), refC = fs.collection('cuerpos').doc(clave);
      return refI.get().then(function (d) {
        if (!d.exists) return 'no-estaba';
        var x = d.data();
        if (x.firmado) throw new Error('firmado');
        if (x.uid !== usuario.uid) throw new Error('ajeno');
        return refC.get().then(function (c) { return c.exists ? refC.delete() : null; }).then(function () { return refI.delete(); }).then(function () { return 'borrado'; });
      });
    });
  }
  /* ---- entrega al paciente con QR (22-12): «accesos» lo leen solo los médicos; «entregas» guarda lo cifrado ---- */
  function conSesion() { return iniciar().then(function (ok) { if (!ok || !usuario || !medico) throw new Error('Ingresá con tu cuenta para entregar el informe.'); }); }
  function venceEn() { return new Date(Date.now() + LUMEN_ENTREGA.DIAS * 864e5); }
  function acceso(k) { return conSesion().then(function () { return fs.collection('accesos').doc(k).get(); }).then(function (d) { return d.exists && !d.data().anulado ? d.data() : null; }); }
  function crearAcceso(k, espera, soloNumeros) {
    return conSesion().then(function () {
      var a = { id: LUMEN_ENTREGA.azar(16), clave: LUMEN_ENTREGA.azar(32), espera: espera, hablado: [], anulado: false, uid: usuario.uid, creado: Date.now() }, b = fs.batch();
      b.set(fs.collection('accesos').doc(k), a);
      b.set(fs.collection('entregas').doc(a.id), { uid: usuario.uid, espera: espera, num: !!soloNumeros, est: {}, vence: venceEn() });
      return b.commit().then(function () { return a; });
    });
  }
  /* el mismo QR (misma dirección y misma llave) pasa a otro DNI o fecha; el cabezal no se toca acá: lo nuevo se vuelve a cifrar al entregar */
  function mudarAcceso(kv, k, a) {
    return conSesion().then(function () {
      var n = JSON.parse(JSON.stringify(a)), b = fs.batch(); n.uid = usuario.uid; n.anulado = false;
      b.set(fs.collection('accesos').doc(k), n); b.set(fs.collection('accesos').doc(kv), Object.assign({}, a, { anulado: true, uid: usuario.uid }));
      return b.commit().then(function () { return n; });
    });
  }
  /* DNI y fecha que tuvo este informe en sus versiones anteriores */
  function datosAnteriores(id, version) {
    var l = []; for (var i = 1; i < version; i++) l.push(fs.collection('informes').doc(id + '@v' + i).get().then(function (d) { return d.exists ? d.data() : null; }, function () { return null; }));
    return conSesion().then(function () { return Promise.all(l); }).then(function (r) { return r.filter(Boolean); });
  }
  function marcarHablado(k, a, id) { return conSesion().then(function () { var l = (a.hablado || []).concat(id); return fs.collection('accesos').doc(k).update({ hablado: l, uid: usuario.uid }).then(function () { a.hablado = l; return a; }); }); }
  function cabezal(id) { return fs.collection('entregas').doc(id).get().then(function (d) { return d.exists ? d.data() : null; }); }
  /* informes firmados de ese paciente ese día, solo la última versión de cada uno */
  function firmadosDelDia(dni, fecha) {
    return conSesion().then(function () { return fs.collection('informes').where('dni', '==', dni).get(); }).then(function (s) {
      var u = {}; s.docs.map(function (d) { return d.data(); }).filter(function (x) { return x.firmado && x.fecha === fecha; }).forEach(function (x) { if (!u[x.id] || x.version > u[x.id].version) u[x.id] = x; });
      return Object.keys(u).map(function (i) { return u[i]; });
    });
  }
  /* sube los trozos cifrados y recién al final los muestra en el cabezal: el paciente nunca ve algo a medias */
  function publicarEntrega(a, x, trozos, anterior) {
    var col = fs.collection('entregas'), lote = LUMEN_ENTREGA.azar(6), v = venceEn();
    return trozos.reduce(function (p, d, i) { return p.then(function () { return col.doc(a.id + '-' + lote + '-' + i).set({ uid: usuario.uid, d: d, vence: v }); }); }, Promise.resolve()).then(function () {
      var c = { uid: usuario.uid, vence: v }, y = { t: x.tipo, v: x.version, l: lote, n: trozos.length, c: Date.now() };
      /* m: meses hasta el próximo control (0 = ninguno) · b: hay muestras en estudio · r: tratamiento aconsejado, cifrado (se abre con QR + DNI) · u: el informe pide actuar pronto · f: día del estudio. Los lee METRIA al sumar el QR */
      if (x.ctl) { y.b = x.ctl.b; if (x.ctl.m != null) y.m = x.ctl.m; if (x.ctl.f) y.f = x.ctl.f; if (x.ctl.u) y.u = true; if (x.ctl.r) y.r = x.ctl.r; }
      c['est.' + x.id] = y;
      return col.doc(a.id).update(c);
    }).then(function () { return anterior && anterior.n ? borrarTrozos(a.id, anterior) : null; }).then(function () { return lote; });
  }
  /* una versión corregida que espera la charla con el paciente: la anterior deja de verse */
  function ocultarEntrega(a, x, e) { var c = { uid: usuario.uid, vence: venceEn() }; c['est.' + x.id] = { t: x.tipo, v: e.v, l: '', n: 0, c: Date.now() }; return fs.collection('entregas').doc(a.id).update(c).then(function () { return borrarTrozos(a.id, e); }); }
  function borrarTrozos(id, e) { var p = []; for (var i = 0; i < e.n; i++) p.push(fs.collection('entregas').doc(id + '-' + e.l + '-' + i).delete().catch(function () { })); return Promise.all(p); }
  /* qué abrió el paciente: { idEstudio: { abrio, simple, medico, pdf_simple, pdf_medico } } con la hora del servidor */
  function aperturas(a, l) {
    return conSesion().then(function () { return fs.collection('aperturas').where('q', '==', a.id).get(); }).then(function (s) {
      var r = {}; l.forEach(function (x) { if (x.st === 'listo') r[x.id] = {}; });
      s.docs.forEach(function (d) { var y = d.data(), x = l.filter(function (z) { return z.id === y.e && z.l === y.l; })[0]; if (x) r[y.e][y.que] = y.cuando && y.cuando.toMillis ? y.cuando.toMillis() : +new Date(y.cuando); });
      return r;
    });
  }
  function anularAcceso(k, a) {
    return conSesion().then(function () { return cabezal(a.id); }).then(function (c) {
      return fs.collection('entregas').doc(a.id).delete().then(function () { return Promise.all(Object.keys((c && c.est) || {}).map(function (i) { return borrarTrozos(a.id, c.est[i]); })); });
    }).then(function () { return fs.collection('accesos').doc(k).update({ anulado: true, uid: usuario.uid }); });
  }
  /* la sesión del médico, para el servidor que manda los recordatorios al paciente */
  function token() { return conSesion().then(function () { return usuario.getIdToken(); }); }
  function alCambiar(f) { avisos.push(f); }
  return { token: token, acceso: acceso, crearAcceso: crearAcceso, marcarHablado: marcarHablado, mudarAcceso: mudarAcceso, datosAnteriores: datosAnteriores, cabezal: cabezal, firmadosDelDia: firmadosDelDia, publicarEntrega: publicarEntrega, aperturas: aperturas, ocultarEntrega: ocultarEntrega, anularAcceso: anularAcceso, hayConfig: hayConfig, iniciar: iniciar, estado: estado, entrar: entrar, salir: salir, olvide: olvide, sincronizar: sincronizar, buscar: buscar, traer: traer, cuerpo: cuerpo, casosEba: casosEba, borrarBorrador: borrarBorrador, versiones: versiones, leerFirma: leerFirma, guardarFirma: guardarFirma, alCambiar: alCambiar };
})();
