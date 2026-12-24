/* LUMEN · entrega de informes al paciente con un QR (prueba, 22-12-2026).
   - Un solo QR por paciente y por día: sirve para la VEDA y la VCC.
   - El informe se cifra en el equipo del médico (AES-256) y a la nube sube solo el texto cifrado.
   - La llave viaja en el QR, después del «#»: el navegador no la manda nunca al servidor. Para abrir hace falta QR + DNI.
   - Lo usan la app (crear y publicar) y paciente.html (abrir). */
var LUMEN_ENTREGA = (function () {
  var DIAS = 30, TROZO = 900000, VUELTAS = 210000;
  function b64u(u) { return btoa(String.fromCharCode.apply(null, u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function azar(n) { return b64u(crypto.getRandomValues(new Uint8Array(n))); }
  function aB64(buf) { var u = new Uint8Array(buf), s = ''; for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  function deB64(t) { var b = atob(t), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function doc(d) { return String(d || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /* el número del documento, igual para quien lo carga y para quien lo tipea: sin puntos, sin «DNI» ni letras sueltas,
     y con la O, la I o la L que se colaron en lugar del 0 y el 1 (en el PDF no se notan) */
  function num(d) {
    var t = doc(d), n = t.replace(/^[A-Z]+/, '').replace(/[OQ]/g, '0').replace(/[IL]/g, '1').replace(/[A-Z]+$/, '');
    return /^\d{6,}$/.test(n) ? n.replace(/^0+/, '') : t;
  }
  function puntos(d) { var n = num(d); return /^\d+$/.test(n) ? n.replace(/\B(?=(\d{3})+$)/g, '.') : n; }
  function llave(id, clave, dni) {
    var t = new TextEncoder();
    return crypto.subtle.importKey('raw', t.encode(clave + '|' + num(dni)), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: t.encode('LUMEN|' + id), iterations: VUELTAS }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  /* «sello» ata el contenido a su lugar: un informe no se puede cambiar por otro en la nube */
  function cifrar(k, sello, obj) {
    var iv = crypto.getRandomValues(new Uint8Array(12)), t = new TextEncoder();
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: t.encode(sello) }, k, t.encode(JSON.stringify(obj))).then(function (c) {
      var todo = b64std(iv) + '.' + aB64(c), out = []; for (var i = 0; i < todo.length; i += TROZO) out.push(todo.slice(i, i + TROZO)); return out;
    });
  }
  function b64std(u) { return btoa(String.fromCharCode.apply(null, u)); }
  function descifrar(k, sello, trozos) {
    var p = trozos.join('').split('.'), t = new TextEncoder();
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(p[0]), additionalData: t.encode(sello) }, k, deB64(p[1])).then(function (b) { return JSON.parse(new TextDecoder().decode(b)); });
  }
  /* cada foto viaja una sola vez aunque aparezca en varias vistas del informe */
  function juntarFotos(c) {
    var f = [], o = {}; Object.keys(c).forEach(function (k) { o[k] = typeof c[k] !== 'string' ? c[k] : c[k].replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+\/=]+/g, function (d) { var i = f.indexOf(d); if (i < 0) i = f.push(d) - 1; return 'lumen-foto:' + i + ';'; }); });
    o.fotos = f; return o;
  }
  function ponerFotos(t, f) { return t.replace(/lumen-foto:(\d+);/g, function (x, i) { return f[+i]; }); }
  /* arma un PDF de verdad con las hojas A4 ya dibujadas (documento del marco oculto), sin programas de afuera */
  function pdf(d) {
    var css = d.querySelector('style').textContent.replace(/@media screen[^{]*\{[^{}]*\{[^{}]*\}\s*\}/g, ''), K = 2;
    var hojas = Array.prototype.slice.call(d.querySelectorAll('.hoja'));
    return hojas.reduce(function (p, h) {
      return p.then(function (l) {
        var W = Math.round(h.offsetWidth), H = Math.ceil(h.offsetHeight), caja = document.implementation.createHTMLDocument('').createElement('div'), st = document.createElement('style');
        st.textContent = css + ' .hoja{margin:0!important;box-shadow:none!important}'; caja.style.cssText = getCuerpo(d) + ';width:' + W + 'px;height:' + H + 'px;background:#fff;margin:0;zoom:' + K /* agrandar con zoom: Safari ignora el viewBox y corre las fotos */; caja.appendChild(st); caja.appendChild(caja.ownerDocument.importNode(h, true));
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W * K + '" height="' + H * K + '"><foreignObject width="' + W * K + '" height="' + H * K + '">' + new XMLSerializer().serializeToString(caja) + '</foreignObject></svg>';
        var im = new Image(), c = document.createElement('canvas'); c.width = W * K; c.height = H * K;
        im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        return im.decode().then(function () {
          var x = c.getContext('2d'), n = h.querySelector('img') ? 3 : 1; /* Safari dibuja las fotos recién en la segunda pasada */
          function pasar(i) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return i > 1 ? new Promise(function (ok) { setTimeout(ok, 250); }).then(function () { return pasar(i - 1); }) : null; }
          return pasar(n);
        }).then(function () { l.push({ w: W, h: H, pw: c.width, ph: c.height, j: atob(c.toDataURL('image/jpeg', .88).split(',')[1]) }); c.width = c.height = 0; return l; });
      });
    }, Promise.resolve([])).then(escribirPDF);
  }
  function getCuerpo(d) { var s = d.defaultView.getComputedStyle(d.body); return 'font-family:' + s.fontFamily.replace(/"/g, "'") + ';font-size:' + s.fontSize + ';line-height:' + s.lineHeight + ';color:' + s.color; }
  function escribirPDF(l) {
    if (!l.length) throw new Error('sin hojas');
    var o = [], t = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', pos = [], P = 0.75;
    o.push('<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Count ' + l.length + '/Kids[' + l.map(function (x, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + ']>>');
    l.forEach(function (x, i) {
      var n = 3 + i * 3, w = (x.w * P).toFixed(2), h = (x.h * P).toFixed(2), s = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /F Do Q';
      o.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + w + ' ' + h + ']/Resources<</XObject<</F ' + (n + 2) + ' 0 R>>>>/Contents ' + (n + 1) + ' 0 R>>', '<</Length ' + s.length + '>>stream\n' + s + '\nendstream',
        '<</Type/XObject/Subtype/Image/Width ' + x.pw + '/Height ' + x.ph + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + x.j.length + '>>stream\n' + x.j + '\nendstream');
    });
    o.forEach(function (x, i) { pos.push(t.length); t += (i + 1) + ' 0 obj\n' + x + '\nendobj\n'; });
    var xr = t.length; t += 'xref\n0 ' + (o.length + 1) + '\n0000000000 65535 f \n' + pos.map(function (p) { return ('000000000' + p).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + (o.length + 1) + '/Root 1 0 R>>\nstartxref\n' + xr + '\n%%EOF';
    var u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i) & 255;
    return new Blob([u], { type: 'application/pdf' });
  }
  /* ---- lectura pública, la misma para el paciente y para la comprobación de LUMEN ---- */
  function valor(x) { if (!x) return null; if (x.mapValue) { var o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = valor(f[k]); }); return o; } if (x.arrayValue) return (x.arrayValue.values || []).map(valor); if (x.integerValue != null) return +x.integerValue; if (x.booleanValue != null) return x.booleanValue; return x.stringValue != null ? x.stringValue : x.doubleValue != null ? x.doubleValue : x.timestampValue; }
  function pedir(id) {
    var C = LUMEN_NUBE_CONFIG;
    return fetch('https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(C.projectId) + '/databases/(default)/documents/entregas/' + encodeURIComponent(id) + '?key=' + encodeURIComponent(C.apiKey), { cache: 'no-store', referrerPolicy: 'no-referrer' }).then(function (s) {
      if (s.status === 404 || s.status === 403) return null; if (!s.ok) throw new Error('red'); return s.json().then(function (j) { return valor({ mapValue: { fields: j.fields } }); });
    });
  }
  function falla(t) { return function () { throw new Error(t); }; }
  /* abre los informes de un QR: { abiertos, fallas: { id: motivo } }.
     Motivos: 'dni' (ese informe no se guardó con este número), 'red' (faltó bajar algo), 'roto' (el número es bueno pero el contenido llegó mal) */
  function abrirTodo(id, clave, dni, cab, ids) {
    var out = { abiertos: [], fallas: {} };
    return llave(id, clave, dni).then(function (k) {
      return ids.reduce(function (p, e) {
        return p.then(function () {
          var x = cab.est[e];
          return (x.r ? descifrar(k, id + '|' + e + '|tto', [x.r]).catch(falla('dni')) : Promise.resolve()).then(function () {
            var ps = []; for (var i = 0; i < x.n; i++) ps.push(pedir(id + '-' + x.l + '-' + i).catch(falla('red'))); return Promise.all(ps);
          }).then(function (t) {
            if (t.some(function (y) { return !y; })) throw new Error('red');
            return descifrar(k, id + '|' + e, t.map(function (y) { return y.d; })).catch(falla(x.r ? 'roto' : 'dni'));
          }).then(function (o) { o.id = e; o.lote = x.l; out.abiertos.push(o); }, function (er) { out.fallas[e] = er.message; });
        });
      }, Promise.resolve());
    }).then(function () { return out; });
  }
  /* para el paciente: con que abra uno, entra. Si no abre ninguno, dice el motivo de verdad */
  function abrir(id, clave, dni, cab, ids) {
    return abrirTodo(id, clave, dni, cab, ids).then(function (o) {
      if (o.abiertos.length) return o.abiertos;
      var m = Object.keys(o.fallas).map(function (k) { return o.fallas[k]; });
      throw new Error(m.indexOf('red') >= 0 ? 'red' : m.indexOf('roto') >= 0 ? 'roto' : 'dni');
    });
  }
  function url(a) { return location.href.split('#')[0].split('?')[0].replace(/[^\/]*$/, '') + 'paciente.html#i=' + a.id + '&k=' + a.clave; }
  return { DIAS: DIAS, azar: azar, doc: doc, num: num, puntos: puntos, pedir: pedir, abrir: abrir, abrirTodo: abrirTodo, llave: llave, cifrar: cifrar, descifrar: descifrar, juntarFotos: juntarFotos, ponerFotos: ponerFotos, pdf: pdf, url: url };
})();
