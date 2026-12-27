/* LUMEN · «Ver mi estudio en dibujos» (26-12-2026, aprobado por Claudio y el servicio).
   Traduce lo que el médico firmó a los dibujos de MY-ED, en VEDA y en VCC. Viaja cifrado junto con el informe.
   Solo dibuja lo que tiene un dibujo que corresponde de verdad: lo demás va escrito, nunca con un dibujo parecido.
   Lo sospechoso de cáncer va siempre escrito. A MY-ED no le llega el nombre, ni el DNI, ni la fecha. */
var LUMEN_DIBUJO = (function () {
  var FORREST = ['Ia', 'Ib', 'IIa', 'IIb', 'IIc', 'III'], HILL = ['I', 'II', 'III', 'IV'], LA = ['A', 'B', 'C', 'D'], ROM = ['I', 'II', 'III', 'IV'];
  var PARIS = ['0-Ip', '0-Isp', '0-Is', '0-IIa', '0-IIb', '0-IIc', '0-III'], LST = ['GH', 'GNM', 'NGFE', 'NGPD'];
  var LUGAR = { esof_sup: 'la parte alta del esófago', esof_med: 'la parte media del esófago', esof_inf: 'el final del esófago', uge: 'la unión del esófago con el estómago', cardias: 'la entrada del estómago', fundus: 'la parte alta del estómago', cuerpo: 'el cuerpo del estómago', incisura: 'la parte media del estómago', antro: 'la parte final del estómago', piloro: 'la salida del estómago', bulbo: 'el comienzo del duodeno', d2: 'la segunda parte del duodeno',
    anal: 'el canal anal', recto: 'el recto', sigma: 'el colon sigmoides', desc: 'el colon descendente (lado izquierdo)', esplen: 'la curva izquierda del colon', transv: 'el colon transverso (el que cruza la panza)', hepat: 'la curva derecha del colon', asc: 'el colon ascendente (lado derecho)', ciego: 'el ciego (el comienzo del colon)', ileon: 'el final del intestino delgado' };
  /* tramo de MY-ED de cada estación. En VCC, el 2 es la retroflexión en el recto y el 10, la del ciego */
  var EDA = { esof_sup: 1, esof_med: 2, esof_inf: 3, uge: 4, fundus: 5, cuerpo: 5, incisura: 6, antro: 7, piloro: 10, bulbo: 11, d2: 12 };
  var VCC = { recto: 1, sigma: 3, desc: 4, esplen: 5, transv: 6, hepat: 7, asc: 8, ciego: 9, ileon: 11 };
  function num(x) { var n = parseFloat(String(x === undefined || x === null ? '' : x).replace(',', '.')); return isNaN(n) ? null : n; }
  function en(st, l) { return l.indexOf(st) >= 0; }
  function uno(k, st, g, o) { var x = { k: k, st: st }; if (g !== undefined && g !== null) x.g = g; if (o) x.o = o; return x; }
  /* cuántas y de qué tamaño: el dibujo muestra hasta 10 */
  function medida(d) { var o = { n: Math.max(1, Math.min(10, Math.round(num(d.n) || 1))) }, mm = num(d.mm); if (mm > 0) o.z = mm <= 5 ? .55 : mm < 10 ? .75 : mm < 20 ? 1 : 1.25; return o; }
  /* devuelve { k: dibujo, st: tramo de MY-ED, g: grado, o: detalle } o { st, ds: [varios dibujos] }, o null si no hay uno que corresponda */
  var A = {
    esofagitis: function (d) { var g = LA.indexOf(d.la); return g < 0 ? null : uno('esf', 4, g); },
    barrett: function (d) { var c = num(d.C), m = num(d.M); return !(c >= 0) || !(m > 0) || d.visible === 'si' ? null : uno('bar', 4, [c, m]); },
    hernia: function (d, seg, e) { var g = HILL.indexOf((e.retro || {}).hill || d.hill); return g < 2 ? null /* Hill I y II se ven casi normales: dibujarlos como hernia confundiría */ : uno('hil', 9, g); },
    ulcera: function (d, seg) {
      var g = FORREST.indexOf(d.forrest), st = { fundus: 5, cuerpo: 5, incisura: 6, antro: 7, piloro: 10, bulbo: 11 }[seg];
      return g < 0 || st == null || d.bordes === 'irr' || (d.sosp || []).length ? null : uno(seg === 'bulbo' ? 'uld' : 'ulg', st, g);
    },
    varices_e: function (d, seg) { var g = ROM.indexOf(d.paquet), st = EDA[seg]; return g < 0 || !en(st, [2, 3, 4]) ? null : uno('var', st, g, { r: d.rojos === 'si' || d.sangrado === 'reciente' ? 1 : 0, s: d.sangrado === 'activo' ? 1 : 0 }); },
    varices_g: function (d) { var g = ['GOV1', 'GOV2', 'IGV1'].indexOf(d.sarin); return g < 0 || d.sangrado !== 'no' ? null : uno('vga', 9, g); },
    eoe: function (d, seg) { var st = EDA[seg], o = { e: +d.E || 0, r: Math.min(3, +d.R || 0), x: +d.Ex ? 1 : 0, f: +d.F || 0, s: +d.S || 0 }; return !en(st, [1, 2, 3]) || !(o.e || o.r || o.x || o.f || o.s) ? null : uno('eoe', st, 0, o); },
    /* en cada región se dibuja lo que se marcó ahí; la atrofia, donde llega según Kimura-Takemoto */
    gastropatia: function (d, seg) {
      var st = EDA[seg], s = d.signos || [], z = d.zona || [], ds = [], g = ['C1', 'C2', 'C3', 'O1', 'O2', 'O3'].indexOf(d.kimura);
      if (!en(st, [5, 6, 7]) || s.indexOf('pliegues') >= 0) return null;
      var tiene = function (l, k) { return l.indexOf(k) >= 0; };
      if (g >= 0 && (tiene(z, 'atrofia') || !z.length) && (st === 7 || g > 0)) ds.push({ k: 'atr', g: g });
      if (tiene(s, 'nodular')) ds.push({ k: 'hpy', g: 0 }); else if (tiene(s, 'eritema')) ds.push({ k: 'gcr', g: 0 });
      if (tiene(s, 'mosaico') && st < 7) ds.push({ k: 'gph', g: 0 });
      if (tiene(z, 'mi')) ds.push({ k: 'met', g: 0 });
      if (tiene(s, 'erosiones')) ds.push({ k: 'ger', g: 0 });
      return ds.length ? { st: st, ds: ds } : null;
    },
    polipo_g: function (d, seg) { var g = PARIS.indexOf(d.paris), st = EDA[seg]; return g < 0 || !en(st, [5, 6, 7]) ? null : uno('les', st, g, medida(d)); },
    celiaca: function (d, seg) {
      var st = EDA[seg], s = d.signos || [], ds = [];
      if (st === 12 && s.indexOf('plieg') >= 0) ds.push({ k: 'cel', g: 2 }); else if (st === 12 && s.indexOf('fest') >= 0) ds.push({ k: 'cel', g: 0 });
      if (s.indexOf('mosaico') >= 0) ds.push({ k: 'cel', g: 1 });
      return ds.length ? { st: st, ds: ds } : null;
    },
    mallory: function (d, seg) { return seg !== 'uge' ? null : uno('mal', 4, d.sangrado === 'activo' ? 1 : 0); },
    estenosis_e: function (d, seg) { return d.asp !== 'benigno' || !EDA[seg] ? null : uno('ese', EDA[seg], d.franq === 'si' ? 0 : 1); },
    gave: function (d) { var g = ['estriado', 'difuso', 'nodular'].indexOf(d.patron); return g < 0 ? null : uno('gav', 7, g, { s: d.sangrado === 'activo' ? 1 : 0 }); },
    angio: function (d, seg, e) { var st = (e.tipo === 'vcc' ? VCC : EDA)[seg]; return !st || (e.tipo !== 'vcc' && !en(st, [2, 3, 5, 6, 7, 10, 11, 12])) ? null : uno('ang', st, null, { n: medida(d).n, s: d.sangrado === 'si' ? 1 : 0 }); },
    candida: function (d, seg) { return uno('can', EDA[seg], 1); },
    herpes: function (d, seg) { return uno('her', EDA[seg]); },
    schatzki: function () { return uno('sch', 4); },
    zenker: function () { return uno('zen', 1); },
    acalasia: function (d, seg) { return uno('aca', EDA[seg]); },
    subepitelial: function (d, seg, e) { if (e.tipo === 'vcc') return VCC[seg] ? uno('sub', VCC[seg]) : null; return en(EDA[seg], [1, 2, 3, 5, 6, 7, 11]) ? uno('gis', EDA[seg], 0) : null; },
    portal: function (d, seg) { return uno('gph', 5, 0); },
    diverticulo_d: function () { return uno('div', 12); },
    deformidad: function (d, seg) { return seg === 'bulbo' ? uno('def', 11) : null; },
    parche_g: function (d) { return d.irreg === 'no' ? uno('par', 1) : null; },
    /* ===== VCC ===== */
    polipo: function (d, seg) {
      var st = VCC[seg], g = PARIS.indexOf(d.paris), l = LST.indexOf(d.lst), o = medida(d);
      if (!st || d.imp === 'ca' || d.nice === '3' || d.jnet === '2B' || d.jnet === '3' || d.kudo === 'VI' || d.kudo === 'VN' || d.histo === 'ca' || d.histo === 'dag') return null;
      if (l >= 0) return uno('lst', st, l, { n: o.n });
      if (g < 0) return null;
      return d.imp === 'ssl' && g > 1 && g < 5 ? uno('ssl', st, null, o) : uno('les', st, g, o);
    },
    diverticulos: function (d, seg) { var g = ['aisl', 'mod', 'mult'].indexOf(d.grado); return g < 0 || d.compl === 'est' || !(VCC[seg] > 2) ? null : uno('div', VCC[seg], g, { i: d.compl === 'infl' ? 1 : 0, s: d.compl === 'sang' ? 1 : 0 }); },
    cu: function (d, seg) { var m = num(d.mayo); return !(m >= 1) || !VCC[seg] ? null /* Mayo 0 se ve normal */ : uno('cu', VCC[seg], m - 1); },
    crohn: function (d, seg) {
      var st = VCC[seg], es = d.est === 'franq' || d.est === 'nofranq'; if (!st) return null;
      if (d.ulc === 'aft' || d.ulc === 'gr') return uno('cro', st, d.ulc === 'aft' ? 0 : 1, { e: es ? 1 : 0 });
      return null;
    },
    /* desde adentro solo si se hizo la retroflexión; si no, en el canal anal */
    hemorroides: function (d, seg, e) { var g = ROM.indexOf(d.gol); return g < 0 ? null : uno('hem', (e.calidad || {}).retro === 'si' ? 2 : 0, g); },
    /* 0.3.31: del ano al íleon. Quedan escritos: lesión sospechosa del ano, tumor neuroendocrino, estenosis sospechosa, cuerpo extraño y parásito sin definir */
    fisura: function (d, seg) { var g = ['post', 'ant', 'lat'].indexOf(d.ubic); return g < 0 ? null : uno('fis', 0, d.cron === 'cr' && g < 2 ? g + 3 : g); },
    fistula: function (d, seg) { return seg === 'anal' ? uno('fst', 0) : null; },
    condiloma: function (d, seg) { return d.atip === 'no' ? uno('cnd', 0) : null; },
    papila_h: function (d, seg) { return uno('pap', 0); },
    pseudoprol: function (d, seg) { return d.gol ? uno('psh', 0, null, { s: d.tromb === 'si' ? 1 : 0 }) : null; },
    prolapso: function (d, seg) { return uno('pro', 0); },
    ulcera_sol: function (d, seg) { return uno('usr', 1); },
    ulcera_c: function (d, seg) { return uno('ulc', VCC[seg], null, { s: d.sangrado === 'si' ? 1 : 0 }); },
    varices_r: function (d, seg) { return uno('vrr', 1, null, { r: d.sangrado === 'reciente' ? 1 : 0, s: d.sangrado === 'activo' ? 1 : 0 }); },
    pseudomemb: function (d, seg) { return uno('pse', VCC[seg]); },
    isquemica: function (d, seg) { var g = ['leve', 'mod', 'gang'].indexOf(d.grado); return g < 0 ? null : uno('isq', VCC[seg], g); },
    colitis_inf: function (d, seg) { return uno('inf', VCC[seg]); },
    cmv: function (d, seg) { return uno('cmv', VCC[seg]); },
    tbc: function (d, seg) { return uno('tbc', VCC[seg]); },
    scad: function (d, seg) { return uno('sca', VCC[seg]); },
    derivacion: function (d, seg) { return uno('drv', VCC[seg]); },
    inespecifica: function (d, seg) { return uno('ine', VCC[seg], d.eros === 'si' ? 1 : 0); },
    estenosis_c: function (d, seg) { return d.asp !== 'benigno' ? null : uno('est', seg === 'anal' ? 0 : VCC[seg], d.franq === 'si' ? 0 : 1); },
    pseudopolipos: function (d, seg) { return uno('psp', VCC[seg]); },
    hnl: function (d, seg) { return uno('hnl', VCC[seg]); },
    ileitis: function (d, seg) { return uno('ile', 11); },
    lipo_valv: function (d, seg) { return uno('vli', 9); },
    mucocele: function (d, seg) { return uno('muc', 9); },
    parasitos: function (d, seg) { var g = ['oxi', 'tri'].indexOf(d.cual); return g < 0 ? null : uno('par', VCC[seg], g); },
    impactacion: function (d, seg) { return uno('imp', VCC[seg]); },
    compresion: function (d, seg) { return uno('cmp', VCC[seg]); },
    sangre: function (d, seg) { var g = ['roja', 'coag', 'mel'].indexOf(d.tipo); return g < 0 ? null : uno('sng', VCC[seg], g); },
    neumatosis: function (d, seg) { return uno('neu', VCC[seg]); },
    cicatriz: function (d, seg) { return uno('cic', VCC[seg], d.recid === 'si' ? 1 : 0); },
    tatuaje: function (d, seg) { return uno('tat', VCC[seg]); },
    melanosis: function (d, seg) { return uno('mel', VCC[seg]); },
    lipoma: function (d, seg) { return uno('lip', VCC[seg]); },
    proctitis_rad: function (d, seg) { return uno('rad', VCC[seg]); },
    anastomosis: function (d, seg) { return uno('ana', VCC[seg]); }
  };
  /* nombre simple. Sin nombre: va solo la explicación del informe */
  var N = { esofagitis: 'Esofagitis', barrett: 'Esófago de Barrett', hernia: 'Hernia de hiato', ulcera: 'Úlcera', varices_e: 'Várices en el esófago', varices_g: 'Várices en el estómago', eoe: 'Signos de esofagitis eosinofílica', gastropatia: 'Gastritis', polipo_g: 'Pólipo', celiaca: 'Signos de enfermedad celíaca', mallory: 'Desgarro de Mallory-Weiss', estenosis_e: 'Estrechez del esófago', gave: 'Vasos dilatados del antro (GAVE)', angio: 'Angiodisplasia', candida: 'Hongos en el esófago (candidiasis)', herpes: 'Úlceras superficiales', schatzki: 'Anillo de Schatzki', zenker: 'Divertículo de Zenker', acalasia: 'Sospecha de acalasia', subepitelial: 'Lesión debajo de la mucosa', portal: 'Gastropatía por hipertensión portal', diverticulo_d: 'Divertículo del duodeno', deformidad: 'Cicatriz de una úlcera', parche_g: 'Parche gástrico',
    polipo: 'Pólipo', diverticulos: 'Divertículos', cu: 'Colitis ulcerosa', crohn: 'Enfermedad de Crohn', hemorroides: 'Hemorroides internas', lipoma: 'Lipoma', proctitis_rad: 'Cambios por radioterapia', anastomosis: 'Unión de una cirugía previa',
    fisura: 'Fisura anal', fistula: 'Fístula cerca del ano', condiloma: 'Verrugas en el ano', papila_h: 'Papila anal agrandada', prolapso: 'Prolapso del recto', pseudoprol: 'Hemorroides grandes que salen por el ano', ulcera_sol: 'Llaga en el recto', ulcera_c: 'Llaga en el intestino', varices_r: 'Várices en el recto', pseudomemb: 'Colitis por antibióticos', isquemica: 'Colitis por falta de sangre', colitis_inf: 'Colitis', cmv: 'Colitis con llagas', tbc: 'Llagas en el intestino', scad: 'Inflamación junto a los divertículos', derivacion: 'Colitis por desuso', inespecifica: 'Irritación leve', estenosis_c: 'Zona angosta', pseudopolipos: 'Relieves de una inflamación anterior', hnl: 'Granitos de tejido de defensa', ileitis: 'Ileítis', lipo_valv: 'Válvula con más grasa', mucocele: 'Bulto en la zona del apéndice', parasitos: 'Parásitos', cuerpo_ext_c: 'Objeto en el intestino', impactacion: 'Materia fecal acumulada', compresion: 'Pared empujada desde afuera', sangre: 'Sangre en el intestino', neumatosis: 'Burbujitas de aire en la pared', cicatriz: 'Cicatriz de un pólipo que se sacó', tatuaje: 'Marca de tinta', melanosis: 'Color oscuro del colon' };
  /* los datos que se cargan una sola vez por estudio (Kimura, Paquet, GAVE…) se completan con los de la región que los tiene */
  function datos(h, e) {
    var d = {}, k; for (k in h.d || {}) d[k] = h.d[k];
    ((LUMEN.UNA_VEZ || {})[h.tipo] || []).forEach(function (c) { var id = LUMEN.duenoCampo(e, c, h.tipo); if (!id || id === h.id) return; e.hallazgos.forEach(function (x) { if (x.id === id && x.d) d[c] = x.d[c]; }); });
    return d;
  }
  /* si algo falla, el informe se entrega igual, sin dibujos */
  function armar(e, ev) { try { return arma(e, ev); } catch (x) { return null; } }
  function arma(e, ev) {
    if (e.tipo !== 'eda' && e.tipo !== 'vcc') return null;
    var vcc = e.tipo === 'vcc', q0 = e.calidad || {}, o = { v: 2, h: [], t: [] };
    /* primero los hallazgos con su texto; después, las otras zonas del mismo cuadro */
    ev.hallazgos.filter(function (r) { return !r.continua; }).concat(ev.hallazgos.filter(function (r) { return r.continua; })).forEach(function (r) {
      var h = e.hallazgos.filter(function (x) { return x.id === r.id; })[0];
      if (!r.continua && (r.incompleto || !r.paciente)) { o.m = 1; return; }
      var q = h && Object.prototype.hasOwnProperty.call(A, h.tipo) ? A[h.tipo](datos(h, e), h.seg, e) : null;
      if (q && q.st == null) q = null;
      /* el mismo cuadro en otra zona: se dibuja también ahí, si es otro tramo */
      if (r.continua) { if (q && !o.h.some(function (x) { return x.st === q.st && x.tp === h.tipo; }) && o.h.some(function (x) { return x.tp === h.tipo; })) o.h.push(pone({ n: N[h.tipo] || '', l: LUGAR[h.seg] || '', p: 'Es lo mismo que en la otra zona: también se vio acá.', s: '', tp: h.tipo }, q)); return; }
      var x = { n: N[r.tipo] || '', l: h.tipo === 'hernia' || h.tipo === 'schatzki' ? LUGAR.uge : LUGAR[r.seg] || '', p: r.paciente, s: r.significa || '' };
      /* lo importante no se suaviza: lo que LUMEN marca «Actuar pronto» lo dice también acá */
      if (r.nivel >= 3) x.s = (q ? x.s + ' ' : '') + 'Es importante: consultá a tu médico en los próximos días.';
      if (q) { x.tp = h.tipo; o.h.push(pone(x, q)); } else { if (h.tipo === 'polipo') x.n = ''; /* sospechoso: solo la explicación del informe */ o.t.push(x); }
    });
    o.h.forEach(function (x) { delete x.tp; });
    if (vcc) {
      o.e = 'vcc'; o.r = q0.retro === 'si' ? 1 : 0; o.rc = q0.ciego === 'si' && q0.retroC === 'si' ? 1 : 0;
      /* el recorrido termina donde llegó el estudio: no se muestra el ciego ni el íleon si no se alcanzaron */
      var max = q0.ciego === 'si' ? (q0.ileon === 'si' ? 11 : q0.retroC === 'si' ? 10 : 9) : 1;
      if (q0.ciego !== 'si') { o.i = 1; Object.keys(e.vistos || {}).forEach(function (s) { if (e.vistos[s] && VCC[s] < 9) max = Math.max(max, VCC[s]); }); }
      e.hallazgos.forEach(function (h) { if (VCC[h.seg]) max = Math.max(max, VCC[h.seg]); if (h.tipo === 'anastomosis') o.c = 1; });
      o.f = max;
    }
    return o;
  }
  function pone(x, q) { x.st = q.st; if (q.ds) x.ds = q.ds; else { x.k = q.k; if (q.g !== undefined) x.g = q.g; if (q.o) x.o = q.o; } return x; }
  /* lo único que sale hacia MY-ED: sin datos de la persona. Lo entregado antes de la 0.3.31 no trae «e» y es VEDA */
  function para(o) { var m = { tipo: 'myed-dibujo', v: o.v || 1, h: o.h, t: o.t, m: o.m ? 1 : 0 }; if (o.e === 'vcc') { m.e = 'vcc'; m.f = o.f; m.r = o.r ? 1 : 0; m.rc = o.rc ? 1 : 0; m.i = o.i ? 1 : 0; m.c = o.c ? 1 : 0; } return m; }
  return { armar: armar, para: para, URL: '../my-ed/mi-estudio.html?v=2', A: A };
})();
