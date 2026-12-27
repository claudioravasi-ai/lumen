/* LUMEN · orden de histopatología (0.3.27, 25-12-2026).
   Una sola orden por estudio, armada con los frascos que la app ya numeró. No agrega datos: usa lo cargado en el informe.
   El número de frasco es SIEMPRE el del informe; los que son varios recipientes (Sydney) llevan letra: 1A, 1B… */
var LUMEN_ORDEN = (function () {
  'use strict';
  var L = LUMEN, CSS = ':root{--gris:#5c6b78}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;background:#d9e1e6;color:#0f2a3a;font:12px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}.hoja{width:210mm;height:296.8mm;margin:14px auto;background:#fff;box-shadow:0 8px 30px rgba(0,0,0,.15);display:flex;flex-direction:column;overflow:hidden}.cuerpo{flex:1;min-height:0}.bl{padding-bottom:7px}table{width:100%;border-collapse:collapse}td{padding:6px 10px;vertical-align:top;overflow-wrap:anywhere}.num{display:inline-block;min-width:26px;height:22px;padding:0 6px;border-radius:11px;color:#fff;font:800 12px/22px sans-serif;text-align:center}.k{display:block;color:#5c6b78;font-size:9.5px;text-transform:uppercase;letter-spacing:.5px}ul{margin:2px 0;padding-left:17px}li{margin:2px 0}.gr{margin:0 0 2px;font-weight:700}.sello-b{display:inline-block;margin-top:6px;border:1.5px solid #ffd9a8;border-radius:8px;padding:3px 9px;font-weight:700;font-size:11px;color:#fff}.fir{height:15mm;display:flex;align-items:flex-end}.fir img{max-height:15mm;max-width:58mm}#fuente{display:none}@page{size:A4;margin:0}@media screen and (max-width:820px){.hoja{zoom:.46}}@media print{body{background:#fff}.hoja{margin:0;box-shadow:none;break-after:page}.hoja:last-child{break-after:auto}}.ord.hoja{padding:0 0 6mm;color:#0f2a3a;font-size:12px}.ord .cuerpo{padding:12px 34px 0}.ord .nro{padding:5px 0 0;margin:0 34px;border-top:1px solid #d9e3e8;color:#6b8494;display:flex;justify-content:space-between}.otop{display:grid;grid-template-columns:1fr auto;gap:16px;padding:20px 34px 18px;background:linear-gradient(120deg,#0e7c66 0%,#0f2a3a 100%);color:#fff;position:relative}.otop:after{content:"";position:absolute;left:0;right:0;bottom:0;height:6px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.35) 0 18px,transparent 18px 26px)}.otop.chica{padding:12px 34px 14px}.oin{display:flex;gap:14px;align-items:center}.olog{width:52px;height:52px;border-radius:14px;background:rgba(255,255,255,.15);display:grid;place-items:center;font:800 18px Georgia,serif;border:1.5px solid rgba(255,255,255,.4)}.chica .olog{width:36px;height:36px;border-radius:10px;font-size:13px}.oin b{display:block;font:700 18px Georgia,serif}.oin small{opacity:.85;font-size:12px}.oti{text-align:right}.oti .t{font-weight:600;font-size:11px;letter-spacing:2px;text-transform:uppercase;opacity:.85}.oti .n{font:700 22px Georgia,serif;margin-top:2px}.chica .oti .n{font-size:16px}.oti .c{text-align:right;font-size:11px;opacity:.85;margin-top:4px}.osec{display:grid;grid-template-columns:34px minmax(0,1fr);gap:12px}.onum{width:30px;height:30px;border-radius:50%;background:#e3f4ef;color:#0e7c66;font-weight:700;font-size:13px;display:grid;place-items:center;margin-top:2px}.osec h3{margin:0 0 5px;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#0e7c66}.ocaja{border:1px solid #d9e3e8;border-radius:12px;padding:7px 14px;overflow-wrap:anywhere}.ogr{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 16px}.ogr small,.ofe small{display:block;color:#6b8494;font-size:10.5px;text-transform:uppercase;letter-spacing:.6px}.ogr b{font-weight:600;font-size:13px}.os2{grid-column:span 2}.odes{display:grid;grid-template-columns:1fr 1fr;gap:10px}.odes>div{border:1px solid #cfe5de;background:#f7faf9;border-radius:10px;padding:7px 12px}.odes b{display:block;font-size:13px}.odx{display:flex;gap:12px;align-items:center}.odx .cie{font-weight:700;background:#0f2a3a;color:#fff;border-radius:8px;padding:6px 10px;white-space:nowrap}.odx b{font-size:14px}.orp{display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center;background:linear-gradient(180deg,#fbfdfc,#f3f8f6);border:1.5px solid #0e7c66;border-radius:16px;padding:10px 18px}.ogli{font:700 46px/.9 Georgia,serif;color:#0e7c66;letter-spacing:-2px}.ogli small{display:block;font:600 10px sans-serif;letter-spacing:1.5px;color:#6b8494;margin-top:6px;text-align:center}.orp .p{font:700 17px Georgia,serif;display:block;margin:2px 0 6px}.oan{display:flex;flex-wrap:wrap;gap:5px}.oan span{border:1px solid #0e7c66;border-radius:999px;padding:3px 10px;font-size:11px;color:#0e7c66;background:#e3f4ef;font-weight:600}.ofe{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.ofe>div{border:1px solid #d9e3e8;border-radius:12px;padding:8px 12px}.ofe b{font:700 15px Georgia,serif}.ofe .prog{border-color:#0e7c66;background:#e3f4ef}.ofr{border:1px solid #d9e3e8;border-top:0}.ofr.pri{border-top:1px solid #d9e3e8;border-radius:12px 12px 0 0;overflow:hidden}.ofr.ult{border-radius:0 0 12px 12px}.ofr td{border:0}.ofr .num{background:#0e7c66}.ofi{display:grid;grid-template-columns:1fr 56mm;gap:18px;border:1px solid #d9e3e8;border-radius:16px;padding:12px 18px;margin-left:46px}.olin{border-top:1px solid #0f2a3a;padding-top:6px;margin-top:16mm;font-size:12.5px}.orec{border:1.5px dashed #9fb6c2;border-radius:12px;padding:8px 12px;font-size:10.5px;color:#3b5566}.orec b{display:block;color:#0e7c66;font-size:11px;margin-bottom:4px}.orec i{display:block;border-bottom:1px solid #b9c7cf;font-style:normal;padding-top:11px}.oav{margin-top:8px;font-size:10.5px;color:#3b5566;background:#f4f8fb;border-radius:8px;padding:7px 10px}';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fl(f) { if (!f) return ''; var p = String(f).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : f; }
  function coma(x) { return String(x).replace('.', ','); }
  function may(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  /* qué se pide informar, por grupo. Respaldo: Sydney + OLGA/OLGIM (MAPS III 2025), Marsh modificada (ESsCD 2025), colitis microscópica (UEG/EMCG 2021), Viena. */
  var P53 = 'Inmunomarcación p53, si lo considera útil.';
  var PEDIDO = {
    barrett: ['Esófago de Barrett', ['Metaplasia intestinal (células caliciformes): presencia o ausencia.', 'Displasia: negativo, indefinido, bajo o alto grado, y si la inflamación limita la lectura.', P53]],
    eoe: ['Esofagitis eosinofílica', ['Pico de eosinófilos por campo de gran aumento.', 'Hiperplasia de la capa basal, microabscesos y fibrosis de la lámina propia.', 'Descartar reflujo e infección (Candida, virus).']],
    viral: ['Esofagitis infecciosa', ['Inclusiones virales: herpes (borde de la úlcera) y citomegalovirus (fondo).', 'Inmunomarcación para herpes y CMV, si lo considera útil.', 'Hongos: PAS o plata metenamina.']],
    esofago: ['Esófago', ['Inflamación, displasia o neoplasia.', 'Eosinófilos por campo de gran aumento.']],
    parche: ['Parche gástrico', ['Tipo de mucosa gástrica (cuerpo, cardias o antro).', 'Metaplasia intestinal, displasia o neoplasia.', 'H. pylori.']],
    gastritis: ['Mucosa gástrica', ['Sistema de Sydney actualizado, por frasco: inflamación crónica, actividad, atrofia, metaplasia intestinal y H. pylori.', 'Metaplasia intestinal: completa o incompleta.', 'Displasia, si la hay, con su grado.']],
    olga: ['Mucosa gástrica · protocolo de Sydney', ['Sistema de Sydney actualizado, por frasco: inflamación crónica, actividad, atrofia, metaplasia intestinal y H. pylori.', 'Metaplasia intestinal: completa o incompleta.', 'Estadio OLGA y OLGIM.', 'Displasia, si la hay, con su grado.']],
    ulcera: ['Úlcera', ['Malignidad: carcinoma o linfoma.', 'Displasia y metaplasia intestinal en los bordes.', 'H. pylori.']],
    polipo_g: ['Pólipo gástrico', ['Tipo histológico.', 'Displasia y su grado.']],
    lesion: ['Lesión superficial', ['Neoplasia: clasificación de Viena.', 'Si hay carcinoma: tipo histológico y grado de diferenciación.', 'H. pylori y estado de la mucosa vecina, si es gástrica.']],
    celiaca: ['Duodeno', ['Clasificación de Marsh-Oberhuber.', 'Linfocitos intraepiteliales cada 100 enterocitos y relación vellosidad / cripta.', 'Otras causas de atrofia, si las hubiera.']],
    polipo: ['Pólipos y lesiones de colon', ['Tipo histológico: adenoma (tubular, tubulovelloso, velloso), lesión serrada u otro.', 'Displasia: bajo o alto grado; en las lesiones serradas, presencia o ausencia.']],
    pieza: ['Piezas de resección', ['Márgenes: profundo y laterales, si se pueden evaluar.', 'Si hay carcinoma: profundidad de invasión, grado de diferenciación, invasión linfovascular y brotes tumorales (budding).']],
    eii: ['Enfermedad inflamatoria intestinal', ['Cronicidad y actividad, por segmento.', 'Granulomas.', 'Displasia: negativo, indefinido, bajo o alto grado.', 'CMV, si la actividad es intensa.']],
    masa: ['Lesión tumoral', ['Tipo histológico y grado de diferenciación.', 'Si es adenocarcinoma: proteínas de reparación (MMR) o inestabilidad de microsatélites.']],
    micro: ['Colitis microscópica', ['Linfocitos intraepiteliales cada 100 células epiteliales.', 'Espesor de la banda de colágeno subepitelial.', 'Cambios crónicos que sugieran otra colitis.']],
    vascular: ['Lesión vascular', ['Ectasia capilar, trombos de fibrina e hiperplasia fibromuscular.', 'H. pylori y otras lesiones.']],
    subep: ['Lesión subepitelial', ['Si la muestra llega a la lesión: tipo celular.', 'Si es fusocelular: CD117, DOG1 e índice mitótico, si el material alcanza.']],
    colitis: ['Colitis', ['Patrón: infeccioso, isquémico, por medicamentos o crónico (enfermedad inflamatoria intestinal).', 'Displasia o neoplasia, si la hay.', 'CMV, si hay úlceras.']],
    cmv: ['Colitis ulcerada', ['Inclusiones virales e inmunomarcación para CMV.', 'Cronicidad y actividad.', 'Displasia o neoplasia, si la hay.']],
    granu: ['Región ileocecal', ['Granulomas: tamaño, confluencia y necrosis caseosa.', 'Ziehl-Neelsen; correlacionar con cultivo y PCR para micobacterias.', 'Cronicidad y actividad.']],
    ulcera_sol: ['Úlcera rectal', ['Hiperplasia fibromuscular de la lámina propia y otros signos de prolapso mucoso.', 'Displasia o neoplasia.']],
    anal: ['Canal anal', ['Cambios por HPV y lesión intraepitelial escamosa: bajo o alto grado.', 'p16, si lo considera útil.', 'Carcinoma, si lo hay: tipo y grado.']],
    neuro: ['Lesión neuroendocrina', ['Sinaptofisina y cromogranina.', 'Grado: Ki-67 e índice mitótico.', 'Márgenes e invasión linfovascular, si es una resección.']],
    general: ['Otras muestras', ['Diagnóstico histológico.', 'Inflamación, displasia o neoplasia.']]
  };
  var POR_TIPO = { barrett: 'barrett', eoe: 'eoe', herpes: 'viral', candida: 'viral', estenosis_e: 'esofago', schatzki: 'esofago', acalasia: 'esofago', cuerpo_ext: 'eoe', parche_g: 'parche', ulcera: 'ulcera', polipo_g: 'polipo_g', lesion_g: 'lesion', celiaca: 'celiaca', polipo: 'polipo', cu: 'eii', crohn: 'eii', masa: 'masa', gave: 'vascular', portal: 'vascular', subepitelial: 'subep', lipoma: 'subep', deformidad: 'ulcera', proctitis_rad: 'general', anastomosis: 'general', otro: 'general',
    pseudomemb: 'colitis', isquemica: 'colitis', colitis_inf: 'colitis', cmv: 'cmv', tbc: 'granu', scad: 'eii', derivacion: 'colitis', inespecifica: 'colitis', ileitis: 'eii', ulcera_c: 'colitis', ulcera_sol: 'ulcera_sol', condiloma: 'anal', lesion_anal: 'anal', neuroend: 'neuro' };
  var POR_MOTIVO = { micro: 'micro', celiaca: 'celiaca', eoe: 'eoe', hp: 'gastritis', eii: 'eii', displasia: 'general', otro: 'general' };
  var PIEZA = { pol: 1, emr: 1, esd: 1, fria: 1, caliente: 1, emrb: 1, emrf: 1 };
  /* CIE-10 (OMS): solo diagnósticos que el código nombra sin suponer el resultado */
  function cie(h) {
    var rec = h.seg === 'recto';
    return { barrett: 'K22.7', polipo_g: 'K31.7', polipo: rec ? 'K62.1' : 'K63.5', cu: 'K51.9', crohn: 'K50.9', gastropatia: 'K29.7', ulcera: L.ESTOMAGO.indexOf(h.seg) >= 0 ? 'K25' : h.seg === 'bulbo' || h.seg === 'd2' ? 'K26' : '' }[h.tipo] || '';
  }
  function opcion(tipo, k, v) { var c = L.TIPOS[tipo].campos.filter(function (x) { return x.k === k; })[0], o = c && c.ops && c.ops.filter(function (x) { return String(x[0]) === String(v); })[0]; return o ? o[1] : v; }

  /* lo que se vio en ese sitio, corto */
  function detalle(h, f) {
    var d = h.d || {}, t = h.tipo, o = [], p = function (x) { if (x) o.push(x); };
    var ya = String((f && f.txt) || '').toLowerCase();
    if (d.mm && ya.indexOf(coma(d.mm) + ' mm') < 0) p(coma(d.mm) + ' mm'); if ((t === 'polipo' || t === 'polipo_g') && L.num(d.n) > 1) p(d.n + ' lesiones iguales');
    if (d.dist) p('a ' + coma(d.dist) + ' cm del margen anal'); if (d.paris) p('París ' + d.paris); if (d.lst && d.lst !== 'no') p(opcion(t, 'lst', d.lst));
    if (d.nice) p('NICE ' + d.nice); if (d.jnet) p('JNET ' + d.jnet); if (d.kudo) p('Kudo ' + opcion(t, 'kudo', d.kudo));
    if (d.imp) p('impresión óptica: ' + String(opcion(t, 'imp', d.imp)).toLowerCase());
    if (t === 'polipo' || t === 'polipo_g') { p(d.res === 'bx' ? 'solo biopsia, sin resecar' : /asa |pinza|mucosectom|disecci|polipectom|emr|esd/.test(ya) ? '' : 'obtenida por ' + ({ fria: 'asa fría', caliente: 'asa caliente', pinza: 'pinza', emrb: 'mucosectomía en bloque', emrf: 'mucosectomía en fragmentos', esd: 'disección submucosa', emr: 'mucosectomía', pol: 'polipectomía' })[d.res]); if (L.enPieza(t, d) && ya.indexOf(L.enPieza(t, d)) < 0) p('resección ' + L.enPieza(t, d)); if (d.completa) p('resección ' + String(opcion(t, 'completa', d.completa)).toLowerCase()); }
    if (t === 'barrett') p('Praga C' + coma(d.C) + ' M' + coma(d.M)), p(d.visible === 'si' ? 'con lesión visible' : 'sin lesión visible'), p(d.disp && d.disp !== 'desc' ? 'histología previa: ' + ({ nd: 'sin displasia', ind: 'indefinida para displasia', dbg: 'displasia de bajo grado', dag: 'displasia de alto grado o cáncer' })[d.disp] : '');
    if (t === 'eoe') p('EREFS: edema ' + d.E + ', anillos ' + d.R + ', exudados ' + d.Ex + ', surcos ' + d.F + ', estenosis ' + d.S);
    if (t === 'ulcera') { if (d.forrest) p('Forrest ' + d.forrest); if (d.bordes) p('bordes ' + (d.bordes === 'irr' ? 'irregulares o sobreelevados' : 'regulares')); (d.sosp || []).forEach(function (x) { p(String(opcion(t, 'sosp', x)).toLowerCase()); }); }
    if (t === 'gastropatia') { if ((d.zona || []).length) p('se ve ' + d.zona.map(function (x) { return x === 'mi' ? 'metaplasia intestinal' : 'atrofia'; }).join(' y ')); if (d.kimura) p(d.kimura === '0' ? 'sin atrofia (Kimura)' : 'Kimura ' + d.kimura); (d.signos || []).forEach(function (x) { p(String(opcion(t, 'signos', x)).toLowerCase()); }); }
    if (t === 'lesion_g') { p(d.dl === 'si' ? 'con línea de demarcación' : ''); p(d.imv === 'si' ? 'vasos irregulares' : ''); p(d.ims === 'si' ? 'superficie irregular' : ''); p(d.ulc === 'si' ? 'ulcerada' : ''); }
    if (t === 'cu') { p('Mayo ' + d.mayo); p(d.anios ? d.anios + ' años de enfermedad' : ''); }
    if (t === 'crohn') { p(d.ulc === 'no' ? 'sin úlceras' : 'úlceras ' + String(opcion(t, 'ulc', d.ulc)).toLowerCase()); p(d.rut ? 'Rutgeerts ' + d.rut : ''); }
    if (t === 'masa') p('compromiso ' + opcion(t, 'circ', d.circ));
    if (t === 'celiaca') (d.signos || []).forEach(function (x) { p(String(opcion(t, 'signos', x)).toLowerCase()); });
    if (t === 'estenosis_e') p('aspecto ' + String(opcion(t, 'asp', d.asp)).toLowerCase());
    if (t === 'parche_g') p(d.irreg === 'si' ? 'zona irregular' : 'aspecto típico');
    if (t === 'gave') p('patrón ' + d.patron);
    if (t === 'anastomosis' && d.motivo) p('cirugía ' + (d.motivo === 'ca' ? 'por cáncer' : 'por otra causa'));
    if (t === 'isquemica' && d.grado) p(String(opcion(t, 'grado', d.grado)).toLowerCase()); if (t === 'ulcera_c' && d.causa) p('causa probable: ' + String(opcion(t, 'causa', d.causa)).toLowerCase()); if (t === 'estenosis_c') p('aspecto ' + String(opcion(t, 'asp', d.asp)).toLowerCase()); if (t === 'condiloma' && d.atip === 'si') p('con zonas atípicas');
    if (t === 'otro') p(d.txt);
    if (d.nota) p(d.nota);
    return o.join(' · ');
  }

  var SYDNEY = ['Antro, curvatura menor', 'Antro, curvatura mayor', 'Incisura angular', 'Cuerpo, curvatura menor', 'Cuerpo, curvatura mayor'];
  /* todo lo que lleva la orden, sin dibujarla: es lo que se prueba */
  function datos(e, ev) {
    var porId = {}, evId = {}, grupos = {}, orden = [], cods = [], dxs = [], filas = [];
    (e.hallazgos || []).forEach(function (h) { porId[h.id] = h; }); ev.hallazgos.forEach(function (h) { evId[h.id] = h; });
    var grupo = function (g) { if (!grupos[g]) { grupos[g] = 1; orden.push(g); } };
    ev.frascos.forEach(function (f) {
      var h = porId[f.hid], r = evId[f.hid] || {}, d = h.d || {}, g = POR_TIPO[h.tipo] || 'general', syd = h.tipo === 'gastropatia' && /^Biopsias Sydney/.test(f.auto || f.txt);
      if (h.tipo === 'gastropatia') g = syd ? 'olga' : 'gastritis';
      if (h.tipo === 'bx_normal') g = POR_MOTIVO[d.motivo] || 'general';
      grupo(g); if ((h.tipo === 'polipo' || h.tipo === 'polipo_g') && PIEZA[d.res]) grupo('pieza');
      var c = cie(h); if (c && cods.indexOf(c) < 0) cods.push(c);
      var dx = r.dx || r.titulo || L.TIPOS[h.tipo].n; if (dxs.indexOf(dx) < 0) dxs.push(dx);
      var det = detalle(h, f);
      if (syd) SYDNEY.forEach(function (s, i) { filas.push({ n: f.n + 'ABCDE'.charAt(i), f: f.n, t: 'Biopsia gástrica: ' + s.toLowerCase(), d: i ? '' : det }); });
      else filas.push({ n: String(f.n), f: f.n, t: f.txt, d: (f.txt.toLowerCase().indexOf(r.segNombre.toLowerCase()) < 0 ? r.segNombre + (det ? ' · ' : '') : '') + det, nota: h.tipo === 'barrett' ? (e.adjunto || e.eba ? 'El detalle por nivel va en la orden de E-BA.' : 'Un recipiente por nivel, rotulado con los cm desde los dientes: ........ · ........ · ........ · ........') : '' });
    });
    if (grupos.olga && grupos.gastritis) orden.splice(orden.indexOf('gastritis'), 1); /* el pedido de Sydney ya lo incluye */
    if (grupos.pieza) { orden.splice(orden.indexOf('pieza'), 1); orden.push('pieza'); }
    return { barrett: !!grupos.barrett, filas: filas, grupos: orden.map(function (g) { return PEDIDO[g]; }), claves: orden, cie: cods, dx: dxs, frascos: ev.frascos.length, incompletos: ev.hallazgos.filter(function (h) { return h.incompleto && !h.espera; }).length };
  }

  function documento(e, ev, cfg) {
    var p = e.paciente || {}, c = e.cierre || {}, O = datos(e, ev), N = 0, b = [], vcc = e.tipo === 'vcc', nf = O.filas.length, firm = !!(e.firmado);
    function v(x) { return '<b>' + esc(x || '—') + '</b>'; }
    function sec(t, h) { b.push('<div class="bl osec"><div class="onum">' + (++N) + '</div><div><h3>' + t + '</h3>' + h + '</div></div>'); }
    sec('Paciente', '<div class="ocaja ogr"><div class="os2"><small>Apellido y nombre</small>' + v(p.nombre) + '</div><div><small>DNI</small>' + v(p.dni) + '</div><div><small>Nacimiento</small>' + v(fl(p.nac)) + '</div><div><small>Edad</small>' + v(p.edad ? p.edad + ' años' : '') + '</div><div><small>Sexo</small>' + v({ F: 'Femenino', M: 'Masculino', X: 'Otro' }[p.sexo]) + '</div><div><small>Cobertura</small>' + v(p.cobertura) + '</div><div><small>N.º de afiliado</small>' + v(p.afiliado) + '</div></div>');
    sec('Destinatarios', '<div class="odes"><div><b>A: Servicio de Anatomía Patológica</b>Se solicita el estudio histopatológico de las muestras detalladas.</div><div><b>Resultado a: ' + esc(p.endoscopista || cfg.inst) + '</b>' + esc(cfg.inst) + (p.solicitante ? '. Copia: ' + esc(p.solicitante) : '') + '</div></div>');
    sec('Diagnóstico presuntivo', '<div class="ocaja"><div class="odx">' + (O.cie.length ? '<span class="cie">CIE-10 ' + O.cie.join(' · ') + '</span>' : '') + '<b>' + esc(O.dx.join('. ')) + '</b></div><div style="margin-top:5px"><b>Indicación:</b> ' + esc(p.indicacion || '—') + (p.antecedentes ? ' · <b>Antecedentes:</b> ' + esc(p.antecedentes) : '') + '</div></div>');
    sec('Prescripción', '<div class="orp"><div class="ogli">R/P<small>SOLICITO</small></div><div>Realizar:<span class="p">Estudio histopatológico de ' + nf + ' muestra' + (nf === 1 ? '' : 's') + '</span><div class="oan"><span>' + (vcc ? 'Videocolonoscopía' : 'Videoendoscopía digestiva alta') + '</span>' + O.grupos.map(function (g) { return '<span>' + g[0] + '</span>'; }).join('') + '</div></div></div>');
    sec('Fechas y fijación', '<div class="ofe"><div class="prog"><small>Toma de las muestras</small><b>' + fl(p.fecha) + '</b>' + (p.hFin ? ' ' + esc(p.hFin) + ' h' : '') + '</div><div><small>Fijador</small>☐ Formol al 10 %&nbsp; ☐ Otro: ..........</div><div><small>Frascos enviados</small><b>' + (O.barrett ? '........' : nf) + '</b>' + (O.barrett ? ' <span style="font-size:10px">contar los de Barrett por nivel</span>' : '') + '</div></div>');
    O.filas.forEach(function (x, i) {
      b.push('<div class="bl osec" data-fr="1" style="padding-bottom:' + (i === nf - 1 ? 7 : 0) + 'px"><div class="onum"' + (i ? ' style="visibility:hidden"' : '') + '>' + (i ? '' : ++N) + '</div><div>' + (i ? '' : '<h3>Frascos · el número es el del informe</h3>') + '<div class="ofr' + (i ? '' : ' pri') + (i === nf - 1 ? ' ult' : '') + '"><table><tr><td style="width:52px"><span class="num">' + esc(x.n) + '</span></td><td style="width:58%"><b>' + esc(x.t) + '</b>' + (x.d ? '<br>' + esc(x.d) : '') + (x.nota ? '<br>' + esc(x.nota) : '') + '</td><td style="border-left:1px solid #d9e3e8"><small class="k">Diagnóstico del patólogo</small></td></tr></table></div></div></div>');
    });
    /* de a dos por renglón: una orden de pocos frascos entra en una hoja */
    function caja(g) { return '<div class="ocaja"><p class="gr">' + g[0] + '</p><ul>' + g[1].map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>'; }
    for (var i = 0; i < O.grupos.length; i += 2) b.push('<div class="bl osec" style="padding-bottom:' + (i + 2 >= O.grupos.length ? 7 : 6) + 'px"><div class="onum"' + (i ? ' style="visibility:hidden"' : '') + '>' + (i ? '' : ++N) + '</div><div>' + (i ? '' : '<h3>Se solicita informar</h3>') + (O.grupos[i + 1] ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + caja(O.grupos[i]) + caja(O.grupos[i + 1]) + '</div>' : caja(O.grupos[i])) + '</div></div>');
    b.push('<div class="bl"><div class="ofi"><div><div class="fir">' + (firm && c.firma ? '<img src="' + c.firma + '" alt="Firma">' : '') + '</div><div class="olin" style="margin-top:0"><b>' + esc(p.endoscopista || '') + '</b>' + (c.matricula ? ' · M.P. ' + esc(c.matricula) : '') + '<br>Médico endoscopista · firma y sello</div><div class="oav"><b>Si hay cáncer o displasia de alto grado, por favor avisar al endoscopista.</b>' + (firm && e.firmado.codigo ? ' Informe ' + esc(e.firmado.codigo) + '.' : '') + '</div></div><div class="orec"><b>Recepción en Anatomía Patológica</b><i>Fecha y hora</i><i>N.º de protocolo</i><i>Frascos recibidos</i><i>Recibió</i></div></div></div>');
    var num = firm && e.firmado.codigo ? 'Informe ' + e.firmado.codigo : '', cab = function (ch) {
      return '<div class="otop' + (ch ? ' chica' : '') + '"><div class="oin"><div class="olog">HRU</div><div><b>Hospital Regional Ushuaia</b><small>' + (ch ? esc(p.nombre || '') + (p.dni ? ' · DNI ' + esc(p.dni) : '') : esc(String(cfg.inst).replace(/ · HRU$/, ''))) + '</small></div></div><div class="oti">' + (ch ? '' : '<div class="t">Orden médica</div>') + '<div class="n">Solicitud de histopatología</div><div class="c">' + (num ? esc(num) + ' · ' : '') + fl(p.fecha) + '</div>' + (firm ? '' : '<div class="sello-b">BORRADOR · informe sin firmar' + (O.incompletos ? ' · ' + O.incompletos + (O.incompletos > 1 ? ' hallazgos incompletos' : ' hallazgo incompleto') : '') + '</div>') + '</div></div>';
    };
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc('Orden histopatologia ' + (vcc ? 'VCC ' : 'VEDA ') + (p.nombre || '') + ' ' + fl(p.fecha)) + '</title><style>' + CSS + '</style></head><body><div id="fuente"><div id="cg">' + cab(false) + '</div><div id="cc">' + cab(true) + '</div><div id="bs">' + b.join('') + '</div></div><script>(' + repartir.toString() + ')();<\/script></body></html>';
  }
  /* reparte los bloques en hojas A4 midiendo de verdad; la firma nunca queda sola */
  function repartir() {
    var F = document.getElementById('fuente'), bs = Array.prototype.slice.call(document.getElementById('bs').children), hs = [], c = null;
    var estilo = document.createElement('style'); estilo.textContent = '@media screen{.hoja{zoom:1!important}}'; document.head.appendChild(estilo);
    function hoja() { var s = document.createElement('section'); s.className = 'hoja ord'; s.innerHTML = document.getElementById(hs.length ? 'cc' : 'cg').innerHTML + '<div class="cuerpo"></div><div class="nro"></div>'; document.body.appendChild(s); hs.push(s); c = s.querySelector('.cuerpo'); s.querySelector('.nro').innerHTML = '<span>Documento con datos de salud: solo para Anatomía Patológica y el equipo tratante.</span><span>Hoja 1 de 1</span>'; }
    function pasa(x) { return x.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom + .5; }
    hoja();
    bs.forEach(function (x, i) {
      c.appendChild(x); if (!pasa(x)) return;
      if (c.children.length > 1) { x.remove(); var lleva = i === bs.length - 1 && c.children.length > 1 ? c.lastElementChild : null; hoja(); if (lleva) c.appendChild(lleva); c.appendChild(x); }
      for (var z = .96; pasa(x) && z >= .5; z -= .04) x.style.zoom = z; /* un texto larguísimo se achica antes que cortarse */
    });
    hs.forEach(function (s, i) { s.querySelector('.nro').lastElementChild.textContent = 'Hoja ' + (i + 1) + ' de ' + hs.length; });
    F.remove(); estilo.remove();
  }
  return { datos: datos, documento: documento, PEDIDO: PEDIDO, POR_TIPO: POR_TIPO };
})();
