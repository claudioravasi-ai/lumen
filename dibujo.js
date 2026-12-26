/* LUMEN · «Ver mi estudio en dibujos» (26-12-2026, aprobado por Claudio y el servicio).
   Traduce lo que el médico firmó a los dibujos de MY-ED. Viaja cifrado junto con el informe.
   Solo dibuja lo que tiene un dibujo que corresponde de verdad: lo demás va escrito, nunca con un dibujo parecido.
   A MY-ED no le llega el nombre, ni el DNI, ni la fecha. */
var LUMEN_DIBUJO = (function () {
  var FORREST = ['Ia', 'Ib', 'IIa', 'IIb', 'IIc', 'III'], HILL = ['I', 'II', 'III', 'IV'], LA = ['A', 'B', 'C', 'D'];
  var LUGAR = { esof_sup: 'la parte alta del esófago', esof_med: 'la parte media del esófago', esof_inf: 'el final del esófago', uge: 'la unión del esófago con el estómago', cardias: 'la entrada del estómago', fundus: 'la parte alta del estómago', cuerpo: 'el cuerpo del estómago', incisura: 'la parte media del estómago', antro: 'la parte final del estómago', piloro: 'la salida del estómago', bulbo: 'el comienzo del duodeno', d2: 'la segunda parte del duodeno' };
  /* devuelve { k: dibujo, st: tramo de MY-ED, g: grado } o null si no hay un dibujo que corresponda */
  var A = {
    esofagitis: function (d) { var g = LA.indexOf(d.la); return g < 0 ? null : { k: 'esf', st: 4, g: g }; },
    barrett: function (d) { var c = parseFloat(String(d.C).replace(',', '.')), m = parseFloat(String(d.M).replace(',', '.')); return !(c >= 0) || !(m > 0) || d.visible === 'si' ? null : { k: 'bar', st: 4, g: [c, m] }; },
    hernia: function (d, seg, e) { var g = HILL.indexOf((e.retro || {}).hill || d.hill); return g < 2 ? null /* Hill I y II se ven casi normales: dibujarlos como hernia confundiría */ : { k: 'hil', st: 9, g: g }; },
    ulcera: function (d, seg) {
      var g = FORREST.indexOf(d.forrest), st = { fundus: 5, cuerpo: 5, incisura: 6, antro: 7, bulbo: 11 }[seg];
      return g < 0 || st == null || d.bordes === 'irr' || (d.sosp || []).length ? null : { k: seg === 'bulbo' ? 'uld' : 'ulg', st: st, g: g };
    }
  };
  var N = { esofagitis: 'Esofagitis', barrett: 'Esófago de Barrett', hernia: 'Hernia de hiato', ulcera: 'Úlcera' };
  /* si algo falla, el informe se entrega igual, sin dibujos */
  function armar(e, ev) { try { return arma(e, ev); } catch (x) { return null; } }
  function arma(e, ev) {
    if (e.tipo !== 'eda') return null;
    var o = { v: 1, h: [], t: [] };
    ev.hallazgos.forEach(function (r) {
      if (r.continua) return; if (r.incompleto || !r.paciente) { o.m = 1; return; }
      var h = e.hallazgos.filter(function (x) { return x.id === r.id; })[0], q = h && A[h.tipo] ? A[h.tipo](h.d, h.seg, e) : null;
      var x = { n: N[r.tipo] || '', l: h.tipo === 'hernia' ? 'la unión del esófago con el estómago' : LUGAR[r.seg] || '', p: r.paciente, s: r.significa || '' };
      /* lo importante no se suaviza: lo que LUMEN marca «Actuar pronto» lo dice también acá */
      if (r.nivel >= 3) x.s = (q ? x.s + ' ' : '') + 'Es importante: consultá a tu médico en los próximos días.';
      if (q) { x.k = q.k; x.st = q.st; x.g = q.g; o.h.push(x); } else o.t.push(x);
    });
    return o;
  }
  /* lo único que sale hacia MY-ED: sin datos de la persona */
  function para(o) { return { tipo: 'myed-dibujo', v: 1, h: o.h, t: o.t, m: o.m ? 1 : 0 }; }
  return { armar: armar, para: para, URL: '../my-ed/mi-estudio.html' };
})();
