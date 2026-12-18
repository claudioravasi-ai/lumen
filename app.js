/* LUMEN · pantalla. Todo queda en este equipo (localStorage). Nada se manda a internet salvo que el médico lo copie a mano. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function hoy() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function fechaLarga(iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function sumarMeses(iso, m) { var d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + m); return d; }
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function toast(t) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 2600); }

  var SEDA_OPS = [['topica', 'Sin sedación', 'Anestesia tópica en la garganta'], ['consciente', 'Consciente', 'Midazolam; responde a la voz'], ['moderada', 'Moderada', 'Responde al estímulo'], ['propofol', 'Profunda', 'Propofol; respira solo'], ['general', 'Anestesia general', 'Con intubación']];
  var DROGAS = [['propofol', 'Propofol'], ['midazolam', 'Midazolam'], ['fentanilo', 'Fentanilo'], ['ketamina', 'Ketamina'], ['remifentanilo', 'Remifentanilo'], ['lidocaina', 'Lidocaína tópica']];
  var EVENTOS = [['ninguno', 'Ninguno'], ['desat', 'Desaturación'], ['hipot', 'Hipotensión'], ['bradi', 'Bradicardia'], ['apnea', 'Apnea / maniobra de vía aérea'], ['tos', 'Tos o arcadas']];
  var TEC_OPS = [['bli', 'BLI'], ['blib', 'BLI brillante'], ['lci', 'LCI'], ['fice', 'FICE'], ['zoom', 'Zoom / magnificación'], ['cromo', 'Cromoendoscopía con colorante'], ['cap', 'Capuchón'], ['co2', 'CO₂'], ['water', 'Bomba de agua'], ['endocuff', 'Endocuff']];
  var EQ_VCC = [['c700', 'Colonoscopio Fujifilm serie 700/800 (BLI · LCI)'], ['c700z', 'Colonoscopio Fujifilm serie 700 con zoom'], ['c600w', 'Colonoscopio Fujifilm EC-600WL (BLI · LCI)'], ['c600', 'Colonoscopio Fujifilm otra serie 600/500 (solo FICE)'], ['gped', 'Gastroscopio (estenosis / pediátrico)']];
  var EQ_EDA = [['g700', 'Gastroscopio Fujifilm serie 700/800 (BLI · LCI)'], ['g700z', 'Gastroscopio Fujifilm serie 700 con zoom'], ['g600w', 'Gastroscopio Fujifilm EG-600WR (BLI · LCI)'], ['g600', 'Gastroscopio Fujifilm otra serie 600/500 (solo FICE)'], ['ped', 'Gastroscopio pediátrico / ultrafino']];
  var L = LUMEN, CLAVE = 'lumen.actual', CLAVE_LISTA = 'lumen.estudios', CLAVE_FIRMA = 'lumen.firma', CLAVE_AJ = 'lumen.ajustes';
  var AJ = leer(CLAVE_AJ) || { rastreoMeses: 120, guia: 'esge', institucion: 'Unidad de Endoscopía Digestiva · HRU' };
  if (!AJ.institucion || AJ.institucion === 'Servicio de Endoscopía Digestiva') AJ.institucion = 'Unidad de Endoscopía Digestiva · HRU';
  var PROCESADOR = 'Fujifilm ELUXEO Lite EP-6000';

  function nuevo(tipo, pac) {
    return { id: uid(), tipo: tipo, guia: AJ.guia, rastreoMeses: AJ.rastreoMeses, paciente: Object.assign({ fecha: hoy(), consentimiento: '', procesador: PROCESADOR }, pac || {}), calidad: { boston: {} }, vistos: {}, hallazgos: [], fotos: [], cierre: { firma: leer(CLAVE_FIRMA) || '' }, firmado: null, creado: Date.now() };
  }
  function leer(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('No hay más lugar en este equipo: borrá estudios viejos o fotos.'); return false; } }

  var S = { est: leer(CLAVE) || nuevo('eda'), seg: null, pes: 'paciente', vista: 'medico', ia: { estado: '', texto: '' }, ev: null };

  /* ---------- textos normales por estación ---------- */
  var NORMAL = {
    esof_sup: 'Mucosa de aspecto normal, patrón vascular conservado.', esof_med: 'Mucosa de aspecto normal, patrón vascular conservado.', esof_inf: 'Mucosa de aspecto normal, sin erosiones.',
    uge: 'Unión escamocolumnar regular, coincidente con el pinzamiento diafragmático.', cardias: 'En retrovisión, cardias continente sin lesiones.', fundus: 'Mucosa y pliegues de aspecto normal.',
    cuerpo: 'Pliegues y patrón vascular conservados.', incisura: 'Sin lesiones.', antro: 'Mucosa sin lesiones.', piloro: 'Permeable, de aspecto normal.', bulbo: 'Sin lesiones.', d2: 'Patrón velloso conservado; papila de aspecto normal.',
    anal: 'Sin lesiones.', recto: 'Mucosa con patrón vascular conservado, sin lesiones. Retrovisión sin hallazgos.', sigma: 'Sin lesiones.', desc: 'Sin lesiones.', esplen: 'Sin lesiones.', transv: 'Sin lesiones.', hepat: 'Sin lesiones.', asc: 'Sin lesiones.',
    ciego: 'Válvula ileocecal y orificio apendicular identificados, sin lesiones.', ileon: 'Mucosa ileal de aspecto normal.'
  };
  var COLORES = ['var(--n0)', 'var(--n1)', 'var(--n2)', 'var(--n3)'];
  var NIVEL_TXT = ['Sin importancia', 'Leve', 'Requiere tratamiento o control', 'Importante: actuar pronto'];

  /* ---------- guardar y evaluar ---------- */
  /* la opinión de la IA es un anexo orientativo: agregarla o quitarla no anula la firma */
  function guardarIA() { escribir(CLAVE, S.est); if (S.est.firmado) guardarEnLista(); refrescar(true); }
  function cambio(sinEditor) {
    if (S.est.firmado) { S.est.firmado = null; toast('Se modificó un informe firmado: hay que volver a firmarlo.'); }
    escribir(CLAVE, S.est);
    refrescar(sinEditor);
  }
  function refrescar(sinEditor) {
    S.ev = L.evaluar(S.est);
    pintarTipo(); pintarLinea(); pintarAnillo(); pintarInforme();
    if (!sinEditor) pintarEditor();
  }

  /* ---------- barra ---------- */
  function pintarTipo() { $$('#tipo button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === S.est.tipo); }); }
  function pintarAnillo() {
    var c = S.ev.completitud, r = 21, per = 2 * Math.PI * r, col = c === 100 ? '#18b6a8' : '#f4705a';
    $('#anillo').innerHTML = '<svg width="50" height="50"><circle cx="25" cy="25" r="' + r + '" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="4"/><circle cx="25" cy="25" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + per + '" stroke-dashoffset="' + (per * (1 - c / 100)) + '"/></svg><b>' + c + '%</b>';
    var txt;
    if (S.est.firmado) txt = 'Firmado ' + new Date(S.est.firmado.cuando).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
    else if (c < 100) txt = 'Falta completar para poder firmar';
    else txt = S.ev.errores ? S.ev.errores + ' advertencia(s) por revisar' : 'Completo y coherente';
    $('#anilloTxt').textContent = txt;
    var b = $('#bFirmar'); b.disabled = c < 100 || !!S.est.firmado; b.textContent = S.est.firmado ? 'Firmado ✓' : 'Firmar informe';
    var p = $('#pillAlertas'), n = S.ev.alertas.filter(function (a) { return a.tipo !== 'info'; }).length;
    p.textContent = n; p.classList.toggle('oculto', !n);
  }

  /* ---------- la línea ---------- */
  function estadoSeg(id) {
    var hs = S.ev.hallazgos.filter(function (h) { return h.seg === id; });
    if (hs.length) { var n = Math.max.apply(null, hs.map(function (h) { return h.nivel || 0; })); return { cls: 'hall', n: n, cant: hs.length, sub: hs.map(function (h) { return h.titulo; }).join(' · ') }; }
    if (S.est.vistos[id]) return { cls: 'normal', n: 0, sub: 'Normal' };
    return { cls: '', n: -1, sub: 'Sin evaluar' };
  }
  function pintarLinea() {
    var segs = L.SEG[S.est.tipo], h = '', grupo = '';
    segs.forEach(function (s, i) {
      if (s.g !== grupo) { grupo = s.g; h += '<div class="grupo">' + esc(grupo) + '</div>'; }
      var e = estadoSeg(s.id), c = e.n >= 0 ? COLORES[e.n] : 'var(--sin)';
      var rail = e.cls ? (e.cls === 'normal' ? 'var(--n0)' : c) : 'var(--linea)';
      h += '<button class="est ' + e.cls + (S.seg === s.id ? ' sel' : '') + (i === segs.length - 1 ? ' ultima' : '') + '" data-seg="' + s.id + '" style="--c:' + c + ';--rail:' + rail + '"><span class="punto">' + (e.cls === 'hall' ? e.cant : '') + '</span><span><span class="nom">' + esc(s.c) + '</span><br><span class="sub">' + esc(e.sub.length > 60 ? e.sub.slice(0, 58) + '…' : e.sub) + '</span></span></button>';
    });
    $('#linea').innerHTML = h;
  }

  /* ---------- editor ---------- */
  function campo(label, inner, opts) { opts = opts || {}; return '<label class="campo' + (opts.ancho ? ' ancho' : '') + (opts.falta ? ' falta' : '') + '"><span>' + label + (opts.req ? ' <i>*</i>' : '') + '</span>' + inner + '</label>'; }
  function inp(path, val, type, extra) { return '<input data-k="' + path + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '"' + (extra || '') + '>'; }
  function sel(path, val, ops) { return '<select data-k="' + path + '"><option value="">—</option>' + ops.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'; }
  function chipsK(path, val, ops) { return '<div class="chips">' + ops.map(function (o) { return '<button type="button" class="chip' + (String(val) === String(o[0]) ? ' on' : '') + '" data-ck="' + path + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>'; }
  function getP(path) { return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, S.est); }
  function setP(path, v) { var ks = path.split('.'), o = S.est; for (var i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; } o[ks[ks.length - 1]] = v; }

  function edadDe(nac, fecha) { if (!nac) return ''; var a = new Date(nac + 'T12:00:00'), b = new Date((fecha || hoy()) + 'T12:00:00'); var e = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) e--; return e >= 0 && e < 130 ? e : ''; }

  function edPaciente() {
    var p = S.est.paciente, vcc = S.est.tipo === 'vcc', f = function (k) { return !p[k]; };
    var h = '<div class="sec">Paciente</div><div class="grilla">' +
      campo('Apellido y nombre', inp('paciente.nombre', p.nombre, 'text', ' autocomplete="off"'), { req: 1, falta: f('nombre'), ancho: 1 }) +
      campo('DNI', inp('paciente.dni', p.dni, 'text', ' inputmode="numeric"')) +
      campo('Fecha de nacimiento', inp('paciente.nac', p.nac, 'date')) +
      campo('Edad', inp('paciente.edad', p.edad, 'number', ' min="0" max="120"'), { req: 1, falta: f('edad') }) +
      campo('Sexo', sel('paciente.sexo', p.sexo, [['F', 'Femenino'], ['M', 'Masculino'], ['X', 'Otro']])) +
      campo('Cobertura', inp('paciente.cobertura', p.cobertura)) +
      campo('N.º de afiliado', inp('paciente.afiliado', p.afiliado)) +
      campo('Antecedentes relevantes', '<textarea data-k="paciente.antecedentes">' + esc(p.antecedentes || '') + '</textarea>', { ancho: 1 }) +
      campo('Anticoagulantes / antiagregantes', chipsK('paciente.antiag', p.antiag, [['no', 'No'], ['si', 'Sí']])) +
      (vcc ? campo('Familiar 1.er grado con cáncer colorrectal', chipsK('paciente.famCCR', p.famCCR, [['no', 'No'], ['si', 'Sí']])) : '') +
      '</div><div class="sec">Procedimiento</div><div class="grilla">' +
      campo('Fecha', inp('paciente.fecha', p.fecha, 'date'), { req: 1, falta: f('fecha') }) +
      campo('Hora de inicio', inp('paciente.hIni', p.hIni, 'time')) +
      campo('Hora de fin', inp('paciente.hFin', p.hFin, 'time')) +
      campo('Carácter', chipsK('paciente.urgente', p.urgente, [['no', 'Programado'], ['si', 'Urgente']])) +
      campo('Indicación', '<textarea data-k="paciente.indicacion">' + esc(p.indicacion || '') + '</textarea>', { req: 1, falta: f('indicacion'), ancho: 1 }) +
      campo('Médico solicitante', inp('paciente.solicitante', p.solicitante)) +
      campo('Endoscopista', inp('paciente.endoscopista', p.endoscopista, 'text', ' list="lEndo"'), { req: 1, falta: f('endoscopista') }) +
      campo('Procesador', inp('paciente.procesador', p.procesador != null ? p.procesador : PROCESADOR)) +
      campo('Endoscopio', sel('paciente.equipo', p.equipo, vcc ? EQ_VCC : EQ_EDA)) +
      campo('Tecnología usada', '<div class="chips">' + TEC_OPS.map(function (o) { var on = (p.tec || []).indexOf(o[0]) >= 0; return '<button type="button" class="chip multi' + (on ? ' on' : '') + '" data-mk="paciente.tec" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>', { ancho: 1 }) +
      (vcc ? campo('Preparación usada', sel('paciente.prep', p.prep, [['peg4', 'PEG 4 L en dosis dividida'], ['peg2', 'PEG 2 L + ascorbato en dosis dividida'], ['pico', 'Picosulfato + citrato de magnesio'], ['otra', 'Otra']])) + campo('Tolerancia a la preparación', chipsK('paciente.tolera', p.tolera, [['buena', 'Buena'], ['regular', 'Regular'], ['mala', 'Mala']])) : '') +
      '</div>' + bloqueSedacion(p) + '<div class="grilla" style="margin-top:12px">' +
      campo('Consentimiento informado firmado', chipsK('paciente.consentimiento', p.consentimiento, [['si', 'Sí'], ['no', 'No']]), { req: 1, falta: f('consentimiento') }) +
      '</div><datalist id="lEndo"><option value="Dr. Cristian Eiriz"></datalist>' +
      '<p style="margin-top:14px"><button class="btn prim" data-ir="calidad">Seguir: calidad del estudio →</button></p>';
    return h;
  }

  function edCalidad() {
    var q = S.est.calidad, h = '';
    if (S.est.tipo === 'vcc') {
      var b = q.boston || {}, tot = (+b.d || 0) + (+b.t || 0) + (+b.i || 0), comp = b.d != null && b.d !== '' && b.t != null && b.t !== '' && b.i != null && b.i !== '';
      var bo = [['0', '0'], ['1', '1'], ['2', '2'], ['3', '3']];
      h += '<div class="sec">Preparación · escala de Boston</div><div class="boston">' +
        campo('Colon derecho', chipsK('calidad.boston.d', b.d, bo), { req: 1 }) + campo('Transverso', chipsK('calidad.boston.t', b.t, bo), { req: 1 }) + campo('Colon izquierdo', chipsK('calidad.boston.i', b.i, bo), { req: 1 }) +
        '</div><p><span class="total">' + (comp ? tot : '–') + '/9</span> ' + (comp ? (S.ev.calidad.adecuada ? '<span class="sello ok">Adecuada</span>' : '<span class="sello">Inadecuada: repetir dentro del año</span>') : '') + '</p>' +
        '<div class="sec">Extensión</div><div class="grilla">' +
        campo('Ciego alcanzado', chipsK('calidad.ciego', q.ciego, [['si', 'Sí'], ['no', 'No']]), { req: 1, falta: !q.ciego }) +
        campo('Íleon explorado', chipsK('calidad.ileon', q.ileon, [['si', 'Sí'], ['no', 'No']])) +
        campo('Retrovisión rectal', chipsK('calidad.retro', q.retro, [['si', 'Sí'], ['no', 'No']])) +
        campo('Tiempo de retirada (min)', inp('calidad.retirada', q.retirada, 'number', ' min="0" step="0.5"')) +
        (q.ciego === 'no' ? campo('Motivo de estudio incompleto', inp('calidad.motivo', q.motivo), { ancho: 1 }) : '') +
        '</div>';
    } else {
      h += '<div class="sec">Calidad de la endoscopía alta</div><div class="grilla">' +
        campo('Visualización', chipsK('calidad.visual', q.visual, [['buena', 'Buena'], ['regular', 'Regular'], ['mala', 'Mala']]), { req: 1, falta: !q.visual }) +
        campo('Retrovisión (cardias/fondo)', chipsK('calidad.retro', q.retro, [['si', 'Sí'], ['no', 'No']])) +
        campo('Duración (min)', inp('calidad.tiempo', q.tiempo, 'number', ' min="0"')) +
        campo('Fotos documentadas', inp('calidad.fotos', q.fotos, 'number', ' min="0"')) +
        '</div>';
    }
    h += '<div class="sec">Indicadores</div>' + (S.ev.calidad.ok.length ? '<p>' + S.ev.calidad.ok.map(function (t) { return '<span class="sello ok">' + esc(t) + '</span>'; }).join(' ') + '</p>' : '') +
      S.ev.calidad.alertas.map(alertaHTML).join('') +
      '<p style="margin-top:14px"><button class="btn prim" data-ir="segmento">Seguir: recorrido y hallazgos →</button></p>';
    return h;
  }

  function campoHallazgo(h, c) {
    var v = h.d[c.k], vacio = v === undefined || v === '' || (Array.isArray(v) && !v.length), fa = c.req && vacio;
    var inner;
    if (c.t === 'chips') inner = '<div class="chips">' + c.ops.map(function (o) { return '<button type="button" class="chip' + (String(v) === String(o[0]) ? ' on' : '') + '" data-h="' + h.id + '" data-c="' + c.k + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
    else if (c.t === 'multi') inner = '<div class="chips">' + c.ops.map(function (o) { var on = (v || []).indexOf(o[0]) >= 0; return '<button type="button" class="chip multi' + (on ? ' on' : '') + '" data-h="' + h.id + '" data-c="' + c.k + '" data-m="1" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
    else if (c.t === 'num') inner = '<input type="number" inputmode="decimal" step="any" data-h="' + h.id + '" data-c="' + c.k + '" value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(c.u || '') + '">';
    else inner = '<textarea data-h="' + h.id + '" data-c="' + c.k + '">' + esc(v || '') + '</textarea>';
    return campo(esc(c.l) + (c.u && c.t === 'num' ? ' (' + esc(c.u) + ')' : ''), inner, { req: c.req, falta: fa });
  }

  function edSegmento() {
    var segs = L.SEG[S.est.tipo];
    if (!S.seg || !segs.some(function (s) { return s.id === S.seg; })) { var pend = S.ev.sinVer[0]; S.seg = pend ? pend.id : segs[0].id; }
    var s = segs.filter(function (x) { return x.id === S.seg; })[0], idx = segs.indexOf(s);
    var hs = S.est.hallazgos.filter(function (h) { return h.seg === s.id; });
    var normal = !!S.est.vistos[s.id] && !hs.length;
    var h = '<div class="segcab"><div><div class="sub" style="font-size:12px;color:var(--gris)">' + esc(s.g) + ' · estación ' + (idx + 1) + ' de ' + segs.length + '</div><h3>' + esc(s.n) + '</h3></div><span class="esp"></span>' +
      '<div class="interr"><button data-normal="1" class="' + (normal ? 'on' : '') + '">Normal</button></div></div>';
    if (normal) h += '<p class="meta" style="color:var(--tinta2)">Se informará: «' + esc(NORMAL[s.id]) + '»</p>';
    hs.forEach(function (x) {
      var r = S.ev.hallazgos.filter(function (y) { return y.id === x.id; })[0] || {}, t = L.TIPOS[x.tipo];
      h += '<div class="tarjeta n' + (r.incompleto ? '' : r.nivel) + '"><header><b>' + esc(t.n) + '</b>' + (r.incompleto ? '<span class="sello">Faltan ' + r.incompleto.length + '</span>' : '<span class="sello ok">' + esc(NIVEL_TXT[r.nivel]) + '</span>') + '<button class="btn chico peligro" data-borrar="' + x.id + '">Quitar</button></header>' +
        t.campos.map(function (c) { return campoHallazgo(x, c); }).join('') +
        (!r.incompleto && r.titulo ? '<div class="meta" style="font-size:13px;color:var(--tinta2);border-top:1px solid var(--linea);padding-top:8px">→ ' + esc(r.dx || r.titulo) + (r.seguimiento ? '<br>→ ' + esc(r.seguimiento) : '') + '</div>' : '') +
        (!r.incompleto ? (r.alertas || []).map(alertaHTML).join('') : '');
      h += '</div>';
    });
    var tipos = L.tiposPara(S.est.tipo, s.id);
    h += '<div class="sec">' + (hs.length ? 'Agregar otro hallazgo' : 'Agregar hallazgo') + '</div><div class="catalogo">' + tipos.map(function (k) { var t = L.TIPOS[k]; return '<button data-add="' + k + '">' + esc(t.n) + (t.simple ? '<small>Un toque</small>' : '') + '</button>'; }).join('') + '</div>';
    var sig = segs[idx + 1];
    h += '<p style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' + (idx > 0 ? '<button class="btn" data-irseg="' + segs[idx - 1].id + '">← ' + esc(segs[idx - 1].c) + '</button>' : '') + (sig ? '<button class="btn prim" data-irseg="' + sig.id + '" data-marcar="' + (hs.length ? '' : s.id) + '">' + (hs.length || normal ? 'Seguir: ' : 'Normal y seguir: ') + esc(sig.c) + ' →</button>' : '<button class="btn prim" data-ir="cierre" data-marcar="' + (hs.length ? '' : s.id) + '">Terminar recorrido →</button>') + '</p>';
    return h;
  }

  function edCierre() {
    var c = S.est.cierre, h = '';
    if (S.est.tipo === 'vcc') {
      h += '<div class="sec">Cómo calcular la próxima colonoscopía</div>' +
        '<div class="ajuste"><b>1. Tabla que se usa después de sacar pólipos</b><p>Define en cuánto tiempo repetir la colonoscopía según cuántos pólipos, de qué tamaño y de qué tipo.</p>' + chipsK('guia', S.est.guia, [['esge', 'Europea · ESGE 2020'], ['us', 'Norteamericana · USMSTF 2020']]) +
        '<small>' + (S.est.guia === 'us' ? 'Escalonada: 1-2 adenomas chicos → 7-10 años; 3-4 → 3-5 años; serrados chicos → 5-10 años.' : 'Simple: alto riesgo → 3 años; bajo riesgo → vuelve al rastreo común.') + '</small></div>' +
        '<div class="ajuste"><b>2. Cuándo repetir si salió normal o de bajo riesgo</b><p>Solo cambia estos casos; los de alto riesgo (3 años, 1 año, 6 meses) no se tocan.</p>' + chipsK('rastreoMeses', S.est.rastreoMeses, [[120, 'A los 10 años (lo que dice la guía)'], [60, 'A los 5 años (criterio de la unidad)']]) + '</div>';
    }
    h += '<div class="grilla" style="margin-top:12px">' + campo('Institución / servicio (encabezado)', inp('cierre.institucion', c.institucion != null ? c.institucion : AJ.institucion), { ancho: 1 }) + '</div>' +
      '<div class="sec">Agregados del endoscopista</div><div class="grilla">' +
      campo('Conclusión adicional (opcional)', '<textarea data-k="cierre.conclusion">' + esc(c.conclusion || '') + '</textarea>', { ancho: 1 }) +
      campo('Indicaciones adicionales (opcional)', '<textarea data-k="cierre.indicaciones">' + esc(c.indicaciones || '') + '</textarea>', { ancho: 1 }) +
      campo('Complicaciones', chipsK('cierre.compl', c.compl, [['no', 'Ninguna'], ['sang', 'Sangrado'], ['perf', 'Perforación'], ['sed', 'Relacionada con sedación'], ['otra', 'Otra']])) +
      (c.compl && c.compl !== 'no' ? campo('Detalle de la complicación', inp('cierre.complTxt', c.complTxt), { ancho: 1 }) : '') +
      '</div><div class="sec">Imágenes (' + (S.est.fotos || []).length + '/8)</div>' +
      '<div class="fotos">' + (S.est.fotos || []).map(function (f, i) { return '<div style="position:relative"><img src="' + f + '" alt="Imagen ' + (i + 1) + '"><button class="btn chico peligro" style="position:absolute;top:4px;right:4px" data-foto="' + i + '">✕</button></div>'; }).join('') + '</div>' +
      '<p><label class="btn">Agregar imágenes<input type="file" accept="image/*" multiple id="fFotos" style="display:none"></label></p>' +
      '<div class="sec">Firma</div><div class="grilla">' + campo('Matrícula', inp('cierre.matricula', c.matricula)) + campo('Especialidad', inp('cierre.especialidad', c.especialidad || 'Gastroenterología / Endoscopía digestiva')) + '</div>' +
      (c.firma ? '<p><img src="' + c.firma + '" style="height:70px;border:1px solid var(--linea);border-radius:8px;background:#fff"> <button class="btn chico" data-firma="borrar">Cambiar firma</button></p>' :
        '<canvas class="lienzo" id="lienzo"></canvas><p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn chico" data-firma="limpiar">Limpiar</button><button class="btn chico prim" data-firma="usar">Usar esta firma</button><button class="btn chico" data-firma="guardar">Usar y recordar en este equipo</button></p>') +
      '<div class="aviso-ia">Los datos quedan solo en este equipo. Para la versión del paciente usá «Para el paciente» → Imprimir / PDF.</div>';
    return h;
  }

  function pintarEditor() {
    $$('#pesEditor button').forEach(function (b) { b.classList.toggle('on', b.dataset.p === S.pes); });
    var f = { paciente: edPaciente, calidad: edCalidad, segmento: edSegmento, cierre: edCierre }[S.pes];
    $('#editor').innerHTML = f();
    if (S.pes === 'cierre') prepararLienzo();
  }

  /* ---------- informe médico ---------- */
  function alertaHTML(a) { var ic = { err: '!', warn: '!', info: 'i' }[a.tipo]; return '<div class="alert ' + a.tipo + '"><span class="ic">' + ic + '</span><div>' + esc(a.txt) + (a.donde ? '<small>' + esc(a.donde) + '</small>' : '') + '</div></div>'; }
  function bloqueSedacion(p) {
    var niv = p.sedacion, conDrogas = niv && niv !== 'topica';
    var h = '<div class="sec">Sedación y anestesia</div><div class="seda"><div class="seda-niv">' + SEDA_OPS.map(function (o) {
      return '<button type="button" class="seda-op' + (niv === o[0] ? ' on' : '') + '" data-ck="paciente.sedacion" data-v="' + o[0] + '"><b>' + o[1] + '</b><small>' + o[2] + '</small></button>'; }).join('') + '</div>';
    if (niv) {
      h += '<div class="grilla seda-det">';
      if (conDrogas) h += campo('Drogas', '<div class="chips">' + DROGAS.map(function (o) { var on = (p.drogas || []).indexOf(o[0]) >= 0; return '<button type="button" class="chip multi' + (on ? ' on' : '') + '" data-mk="paciente.drogas" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>', { ancho: 1 }) +
        campo('Riesgo anestésico (ASA)', chipsK('paciente.asa', p.asa, [['I', 'I'], ['II', 'II'], ['III', 'III'], ['IV', 'IV']])) +
        campo('A cargo de', chipsK('paciente.sedaPor', p.sedaPor, [['anest', 'Anestesiólogo/a'], ['endo', 'Endoscopista']])) +
        (p.sedaPor === 'anest' ? campo('Nombre del anestesiólogo/a', inp('paciente.anestesia', p.anestesia)) : '');
      h += campo('Tolerancia al procedimiento', chipsK('paciente.toleraProc', p.toleraProc, [['buena', 'Buena'], ['regular', 'Regular'], ['mala', 'Mala']])) +
        (conDrogas ? campo('Eventos durante la sedación', '<div class="chips">' + EVENTOS.map(function (o) { var on = (p.eventos || []).indexOf(o[0]) >= 0; return '<button type="button" class="chip multi' + (on ? ' on' : '') + '" data-mk="paciente.eventos" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>', { ancho: 1 }) : '') + '</div>';
    }
    return h + '</div>';
  }
  var SEDA = { topica: 'sin sedación / anestesia tópica', consciente: 'sedación consciente', moderada: 'sedación moderada', propofol: 'sedación profunda', general: 'anestesia general' };
  var EQUIPO = {}; EQ_VCC.concat(EQ_EDA).forEach(function (o) { EQUIPO[o[0]] = o[1].charAt(0).toLowerCase() + o[1].slice(1); });
  var TEC = {}; TEC_OPS.forEach(function (o) { TEC[o[0]] = o[1]; });

  function infMedico() {
    var e = S.est, p = e.paciente, ev = S.ev, vcc = e.tipo === 'vcc', q = e.calidad;
    var h = '<div class="hoja"><div class="meta">' + esc(e.cierre.institucion != null ? e.cierre.institucion : AJ.institucion) + '</div>' +
      '<h1>' + (vcc ? 'Informe de videocolonoscopía' : 'Informe de videoendoscopía digestiva alta') + '</h1>' +
      (e.firmado ? '<span class="sello ok">Firmado</span> ' : '<span class="sello">Borrador</span> ') + (p.urgente === 'si' ? '<span class="sello">Urgente</span>' : '') +
      '<h4>Paciente</h4><table><tr><td><b>' + esc(p.nombre || '—') + '</b>' + (p.dni ? ' · DNI ' + esc(p.dni) : '') + '</td><td>' + (p.edad ? esc(p.edad) + ' años' : '') + (p.sexo ? ' · ' + ({ F: 'femenino', M: 'masculino', X: 'otro' })[p.sexo] : '') + '</td></tr>' +
      '<tr><td>Fecha: ' + fechaLarga(p.fecha) + (p.hIni ? ' · ' + esc(p.hIni) + (p.hFin ? '-' + esc(p.hFin) : '') : '') + '</td><td>' + (p.cobertura ? esc(p.cobertura) + (p.afiliado ? ' · ' + esc(p.afiliado) : '') : '') + '</td></tr></table>' +
      '<h4>Indicación</h4><p>' + esc(p.indicacion || '—') + (p.antecedentes ? '<br><span class="meta">Antecedentes: ' + esc(p.antecedentes) + '</span>' : '') + '</p>' +
      '<h4>Técnica y calidad</h4><p>' + (p.sedacion ? 'Bajo ' + SEDA[p.sedacion] + ((p.drogas || []).length ? ' con ' + p.drogas.map(function (k) { return DROGAS.filter(function (o) { return o[0] === k; })[0][1].toLowerCase(); }).join(', ') : p.sedacion === 'propofol' ? ' con propofol' : '') + (p.asa ? ', ASA ' + p.asa : '') + (p.sedaPor === 'anest' ? ', a cargo de anestesiología' + (p.anestesia ? ' (' + esc(p.anestesia) + ')' : '') : p.sedaPor === 'endo' ? ', a cargo del endoscopista' : '') + '. ' + (p.toleraProc ? 'Tolerancia ' + p.toleraProc + '. ' : '') + ((p.eventos || []).filter(function (k) { return k !== 'ninguno'; }).length ? 'Eventos: ' + p.eventos.filter(function (k) { return k !== 'ninguno'; }).map(function (k) { return EVENTOS.filter(function (o) { return o[0] === k; })[0][1].toLowerCase(); }).join(', ') + '. ' : (p.eventos || []).indexOf('ninguno') >= 0 ? 'Sin eventos durante la sedación. ' : '') : '') + (p.procesador ? 'Procesador ' + esc(p.procesador) + (p.equipo ? ' con ' + EQUIPO[p.equipo] : '') + '. ' : p.equipo ? 'Endoscopio: ' + EQUIPO[p.equipo] + '. ' : '') + ((p.tec || []).length ? 'Tecnología: ' + p.tec.map(function (t) { return TEC[t]; }).join(', ') + '. ' : '') + 'Consentimiento informado: ' + (p.consentimiento === 'si' ? 'firmado' : p.consentimiento === 'no' ? 'no firmado' : '—') + '.</p>';
    if (vcc) {
      var b = q.boston || {};
      h += '<p>Preparación: ' + (ev.calidad.boston != null ? 'Boston ' + ev.calidad.boston + '/9 (' + b.d + '-' + b.t + '-' + b.i + '), ' + (ev.calidad.adecuada ? 'adecuada' : 'inadecuada') : '—') + '. ' + (q.ciego === 'si' ? 'Se alcanza el ciego' + (q.ileon === 'si' ? ' y se explora el íleon terminal' : '') + '.' : q.ciego === 'no' ? 'No se alcanza el ciego' + (q.motivo ? ' (' + esc(q.motivo) + ')' : '') + '.' : '') + (q.retirada ? ' Tiempo de retirada: ' + esc(q.retirada) + ' min.' : '') + (q.retro === 'si' ? ' Retrovisión rectal realizada.' : '') + '</p>';
    } else h += '<p>Visualización ' + (q.visual || '—') + '.' + (q.tiempo ? ' Duración: ' + esc(q.tiempo) + ' min.' : '') + (q.retro === 'si' ? ' Retrovisión realizada.' : '') + '</p>';

    h += '<h4>Descripción</h4><table>';
    L.SEG[e.tipo].forEach(function (s) {
      var hs = ev.hallazgos.filter(function (x) { return x.seg === s.id && !x.incompleto; });
      var txt = hs.length ? hs.map(function (x) { return '<span class="nivel n' + x.nivel + '"></span>' + esc(x.tecnico); }).join('<br>') : (e.vistos[s.id] ? esc(NORMAL[s.id]) : '<span style="color:var(--n3)">No evaluado</span>');
      h += '<tr><th style="width:32%">' + esc(s.n) + '</th><td>' + txt + '</td></tr>';
    });
    h += '</table>';
    if (ev.frascos.length) h += '<h4>Muestras para anatomía patológica</h4><ul>' + ev.frascos.map(function (f) { return '<li>Frasco ' + f.n + ': ' + esc(f.txt) + '</li>'; }).join('') + '</ul>';
    var dxs = ev.hallazgos.filter(function (x) { return !x.incompleto && x.dx; });
    h += '<h4>Diagnóstico endoscópico</h4>' + (dxs.length ? '<ol>' + dxs.map(function (x) { return '<li><span class="nivel n' + x.nivel + '"></span>' + esc(x.dx) + '</li>'; }).join('') + '</ol>' : '<p>' + (vcc ? 'Videocolonoscopía' : 'Videoendoscopía alta') + ' sin hallazgos patológicos.</p>') + (e.cierre.conclusion ? '<p>' + esc(e.cierre.conclusion) + '</p>' : '');
    var pron = dxs.filter(function (x) { return x.pronostico; });
    if (pron.length) h += '<h4>Pronóstico</h4><ul>' + pron.map(function (x) { return '<li>' + esc(x.pronostico) + ' <span class="meta">(' + esc(x.titulo) + ')</span></li>'; }).join('') + '</ul>';
    var tto = []; dxs.forEach(function (x) { (x.tratamiento || []).forEach(function (t) { if (tto.indexOf(t) < 0) tto.push(t); }); });
    h += '<h4>Tratamiento aconsejado</h4>' + (tto.length ? '<ul>' + tto.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<p>No requiere tratamiento por los hallazgos endoscópicos.</p>') + (e.cierre.indicaciones ? '<p>' + esc(e.cierre.indicaciones) + '</p>' : '');
    h += '<h4>Seguimiento</h4><ul>';
    dxs.forEach(function (x) { if (x.seguimiento && x.tipo !== 'polipo') h += '<li>' + esc(x.seguimiento) + '</li>'; });
    if (ev.vigilancia) h += '<li><b>' + esc(ev.vigilancia.texto) + '</b> <span class="meta">' + esc(ev.vigilancia.motivo) + '</span>' + (ev.vigilancia.provisorio ? '<br><span class="sello">Provisorio hasta la anatomía patológica</span>' : '') + '</li>';
    if (ev.proximo) h += '<li>Próximo control sugerido: <b>' + MESES[sumarMeses(p.fecha || hoy(), ev.proximo.m).getMonth()] + ' de ' + sumarMeses(p.fecha || hoy(), ev.proximo.m).getFullYear() + '</b></li>';
    h += '</ul>';
    if (e.cierre.compl && e.cierre.compl !== 'no') h += '<h4>Complicaciones</h4><p>' + esc({ sang: 'Sangrado', perf: 'Perforación', sed: 'Relacionada con sedación', otra: 'Otra' }[e.cierre.compl]) + (e.cierre.complTxt ? ': ' + esc(e.cierre.complTxt) : '') + '.</p>';
    else if (e.cierre.compl === 'no') h += '<p class="meta">Sin complicaciones inmediatas.</p>';
    if ((e.fotos || []).length) h += '<h4>Imágenes</h4><div class="fotos">' + e.fotos.map(function (f) { return '<img src="' + f + '">'; }).join('') + '</div>';
    var alSM = ev.alertas.filter(function (a) { return a.tipo !== 'info'; });
    h += '<h4>Segunda mirada</h4><div class="sm-caja"><div><b>Revisión automática</b>' + (alSM.length ? '<ul>' + alSM.slice(0, 5).map(function (a) { return '<li>' + esc(a.txt) + '</li>'; }).join('') + '</ul>' + (alSM.length > 5 ? '<small>+ ' + (alSM.length - 5) + ' más en la app</small>' : '') : '<p>Sin incoherencias: clasificaciones, conducta e intervalo según guías.</p>') + '</div>' +
      (e.ia ? '<div class="sm-ia"><b>Opinión de la IA (orientativa)</b><p>' + esc(e.ia.texto) + '</p><small>' + esc(e.ia.fuente) + ' · resumen sin datos personales · no reemplaza el criterio médico</small></div>' : '') + '</div>';
    var refs = []; dxs.forEach(function (x) { (x.refs || []).forEach(function (r) { if (refs.indexOf(r) < 0) refs.push(r); }); });
    h += '<div class="aviso-optico">Los diagnósticos ópticos realizados con el endoscopio y la cromoendoscopía digital (BLI, LCI, FICE) son orientativos y no definitivos: deben ser corroborados o rectificados por histopatología o por el estudio que el médico tratante considere conveniente.</div>';
    if (refs.length) h += '<p class="meta" style="margin-top:12px;font-size:11.5px">Clasificaciones y guías: ' + esc(refs.join(' · ')) + '.</p>';
    h += '<div class="firma"><div>' + (e.cierre.firma ? '<img src="' + e.cierre.firma + '">' : '<div style="height:50px"></div>') + '<div style="border-top:1px solid var(--tinta);padding-top:4px;min-width:220px">' + esc(e.cierre.especialidad || '') + (e.cierre.matricula ? ' · M.P. ' + esc(e.cierre.matricula) : '') + '</div></div></div>';
    h += '<p class="no-imp" style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn prim" data-imp="ambas">PDF completo (médico + paciente)</button><button class="btn" data-imp="medico">Solo hoja del médico</button></p></div>';
    return h;
  }

  /* ---------- versión paciente ---------- */
  var TITULOS = ['Tu estudio salió bien.', 'Encontramos cambios leves, fáciles de tratar.', 'Encontramos algo que necesita tratamiento o control.', 'Encontramos algo importante que hay que estudiar pronto.'];
  function infPaciente() {
    var e = S.est, ev = S.ev, vcc = e.tipo === 'vcc', n = ev.nivelMax;
    var nombre = (e.paciente.nombre || '').split(/[ ,]+/).filter(Boolean);
    var h = '<div class="hoja"><div class="pac-hero"><div style="font-size:12px;opacity:.75;letter-spacing:.08em;text-transform:uppercase">' + (vcc ? 'Tu colonoscopía' : 'Tu endoscopía alta') + ' · ' + fechaLarga(e.paciente.fecha) + '</div>' +
      '<div class="grande">' + TITULOS[n] + '</div><div style="opacity:.85;font-size:14px">' + (nombre.length ? esc(e.paciente.nombre) + ', a' : 'A') + 'cá te explicamos qué vimos, qué significa y qué sigue.</div>' +
      '<div class="semaforo">' + [0, 1, 2, 3].map(function (i) { return '<span class="' + (i <= n ? 'on' : '') + '" style="--c:' + COLORES[n] + '"></span>'; }).join('') + '</div></div>';
    h += '<div class="sec">El recorrido</div><div class="minilinea">' + L.SEG[e.tipo].map(function (s) { var st = estadoSeg(s.id); return '<div class="m" style="--c:' + (st.n >= 0 ? COLORES[st.n] : 'var(--sin)') + '"><i></i>' + esc(s.c) + '</div>'; }).join('') + '</div>';
    var hs = ev.hallazgos.filter(function (x) { return !x.incompleto; });
    if (!hs.length) h += '<div class="pac-card" style="--c:var(--n0)"><h3>Todo lo que se revisó está normal</h3><p>No encontramos lesiones.</p></div>';
    hs.sort(function (a, b) { return b.nivel - a.nivel; }).forEach(function (x) {
      h += '<div class="pac-card" style="--c:' + COLORES[x.nivel] + '"><h3><span class="nivel n' + x.nivel + '"></span>' + esc(x.segNombre) + '</h3>' +
        '<div class="q">Qué vimos</div><p>' + esc(x.paciente) + '</p>' +
        '<div class="q">Qué significa</div><p>' + esc(x.significa) + '</p>' +
        (x.seguimiento ? '<div class="q">Qué sigue</div><p>' + esc(x.seguimiento) + '</p>' : '') + '</div>';
    });
    if (ev.frascos.length) h += '<div class="pac-card" style="--c:#3a87c8"><h3>Muestras</h3><p>Se ' + (ev.frascos.length === 1 ? 'envió 1 frasco' : 'enviaron ' + ev.frascos.length + ' frascos') + ' a anatomía patológica. Traé el resultado a la consulta: puede cambiar o confirmar lo que dice este resumen.</p></div>';
    if (ev.proximo) {
      var d = sumarMeses(e.paciente.fecha || hoy(), ev.proximo.m);
      h += '<div class="proximo"><div class="cal"><b>' + MESES[d.getMonth()].slice(0, 3) + '</b><span>' + d.getFullYear() + '</span></div><div><b>Tu próximo control</b><br>' + esc(ev.proximo.txt) + (ev.vigilancia && ev.vigilancia.provisorio ? '<br><small>Puede cambiar cuando llegue el resultado de las muestras.</small>' : '') + '</div></div>';
    }
    h += '<div class="alarma"><h3>Consultá a la guardia si tenés</h3><ul><li>Dolor de panza fuerte o que aumenta</li><li>Fiebre</li><li>' + (vcc ? 'Sangrado por el ano en cantidad (puede pasar hasta 2 semanas después de sacar pólipos)' : 'Vómitos con sangre o materia fecal negra') + '</li><li>Vómitos que no paran o panza muy hinchada</li><li>Dificultad para respirar o dolor de pecho</li></ul>' +
      (e.paciente.sedacion && e.paciente.sedacion !== 'topica' ? '<p style="margin:6px 0 0">Recibiste sedación: hoy no manejes ni firmes papeles importantes.</p>' : '') + '</div>';
    h += '<div class="aviso-optico">Lo que vimos con la cámara y la luz especial es una orientación, no un diagnóstico definitivo: lo confirma o lo corrige el análisis de las muestras (biopsia) u otro estudio que indique tu médico.</div><div class="aviso-ia">Este resumen explica tu informe en palabras simples. No reemplaza la consulta con tu médico, que conoce toda tu historia.</div>';
    h += '<p class="no-imp" style="margin-top:14px"><button class="btn prim" data-imp="paciente">PDF para el paciente</button></p></div>';
    return h;
  }

  /* ---------- segunda mirada ---------- */
  function infSegunda() {
    var ev = S.ev, orden = { err: 0, warn: 1, info: 2 };
    var al = ev.alertas.slice().sort(function (a, b) { return orden[a.tipo] - orden[b.tipo]; });
    var cuenta = { err: 0, warn: 0, info: 0 }; al.forEach(function (a) { cuenta[a.tipo]++; });
    var h = '<div class="hoja"><h1>Segunda mirada</h1><p class="meta">Revisión automática de coherencia, clasificaciones, calidad y guías. Ayuda a precisar; la decisión es del médico.</p>' +
      '<p><span class="sello" style="background:#fff1f3;color:#9f1239">' + cuenta.err + ' importantes</span> <span class="sello">' + cuenta.warn + ' a revisar</span> <span class="sello" style="background:#eef6fb;color:#1d5d8f">' + cuenta.info + ' sugerencias</span></p>';
    h += al.length ? al.map(alertaHTML).join('') : '<div class="alert info"><span class="ic">✓</span><div>Sin incoherencias detectadas.</div></div>';
    var dif = ev.hallazgos.filter(function (x) { return (x.diferencial || []).length; });
    if (dif.length) h += '<h4>Diagnósticos diferenciales a considerar</h4><ul>' + dif.map(function (x) { return '<li><b>' + esc(x.titulo) + ':</b> ' + esc(x.diferencial.join(', ')) + '</li>'; }).join('') + '</ul>';
    var resumen = L.resumenAnonimo(S.est, ev);
    var hayLocal = !!(window.LanguageModel || (window.ai && window.ai.languageModel));
    h += '<div class="ia-caja"><b>Segunda opinión con IA</b><div style="font-size:13px;opacity:.85;margin-top:4px">Como en Google: la pregunta ya está escrita con el caso <u>sin nombre, DNI ni fechas</u>. Podés cambiarla y tocar <b>Preguntar</b>.</div>' +
      '<div class="ia-busca"><textarea id="iaPreg" rows="4" aria-label="Pregunta para la IA">' + esc(S.ia.preg || preguntaIA()) + '</textarea><button class="btn prim ia-ir" data-ia="google">✦ Preguntar</button></div>' +
      '<div class="ia-otros">Se abre la IA de Google en otra pestaña con la respuesta. También: <button class="lnk" data-ia="chatgpt">ChatGPT</button> · <button class="lnk" data-ia="copiar">Gemini (copia y abre)</button>' + (hayLocal ? ' · <button class="lnk" data-ia="local"' + (S.ia.estado === 'pensando' ? ' disabled' : '') + '>' + (S.ia.estado === 'pensando' ? 'pensando…' : 'IA de este Chrome') + '</button>' : '') + ' · <button class="lnk" data-ia="reset">volver a la pregunta original</button></div>' +
      (S.ia.texto ? '<div class="res">' + esc(S.ia.texto) + '</div>' : '') +
      (S.est.ia ? '<div class="res"><b>Opinión guardada en el informe</b> · ' + esc(S.est.ia.fuente) + '\n\n' + esc(S.est.ia.texto) + '</div><button class="btn osc chico" data-ia="quitar">Quitar del informe</button>' : '') +
      '<details style="margin-top:10px"' + (S.est.ia ? '' : ' open') + '><summary style="cursor:pointer;font-size:13px"><b>Para que quede en el informe:</b> copiá la respuesta de la IA y pegala acá</summary><textarea id="iaPegar" style="width:100%;min-height:90px;margin-top:8px;border-radius:10px;border:0;padding:10px;font-size:16px" placeholder="Pegar la respuesta de la IA"></textarea><button class="btn prim chico" data-ia="pegar">Guardar en el informe</button></details>' +
      '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:13px">Ver el resumen anónimo que se usa</summary><div class="res">' + esc(resumen) + '</div></details></div>' +
      '<div class="aviso-ia">La IA no reemplaza al médico: puede equivocarse y no ve las imágenes. Usala como una segunda lectura para pensar diferenciales, no como diagnóstico.</div></div>';
    return h;
  }

  function infTablas() {
    var h = '<div class="hoja"><h1>Clasificaciones</h1><p class="meta">Las mismas tablas que aplica el motor.</p>';
    TABLAS.filter(function (t) { return t.e === 'ambos' || t.e === S.est.tipo; }).forEach(function (t) {
      h += '<details class="tabla"><summary>' + esc(t.t) + '</summary><table><tr>' + t.c.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr>' + t.f.map(function (f) { return '<tr>' + f.map(function (x) { return '<td>' + esc(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>' + (t.n ? '<p class="meta" style="font-size:12px">' + esc(t.n) + '</p>' : '') + '</details>';
    });
    return h + '</div>';
  }

  function pintarInforme() {
    $$('#pesInforme button').forEach(function (b) { b.classList.toggle('on', b.dataset.vista === S.vista); });
    $('#informe').innerHTML = { medico: infMedico, paciente: infPaciente, segunda: infSegunda, tablas: infTablas }[S.vista]();
  }

  /* ---------- IA ---------- */
  var INSTR = 'Sos un gastroenterólogo endoscopista experto que hace una segunda lectura de un informe endoscópico. Respondé en castellano rioplatense, breve y en viñetas: 1) coherencia entre hallazgos, clasificaciones y conclusiones; 2) diagnósticos diferenciales que faltan; 3) si la conducta y el seguimiento siguen las guías (ESGE, ACG, MAPS III, Baveno VII); 4) qué datos faltarían. No inventes datos. Aclarás al final que no reemplazás el juicio del médico.';
  function preguntaIA() {
    var r = L.resumenAnonimo(S.est, S.ev).replace(/\n+/g, ' ');
    var q = 'Segunda opinión de endoscopista experto sobre este caso anónimo. Respondé breve y en castellano: 1) ¿los hallazgos, clasificaciones y conclusiones son coherentes? 2) diagnósticos diferenciales; 3) ¿conducta y seguimiento según guías ESGE/ACG? 4) qué dato falta. Caso: ' + r;
    return q.length > 1800 ? q.slice(0, 1797) + '…' : q;
  }
  async function iaLocal() {
    var api = window.LanguageModel || (window.ai && window.ai.languageModel);
    if (!api) { S.ia.texto = 'Este navegador no tiene IA incorporada. Funciona en Google Chrome de computadora (versión reciente) con la IA integrada activada. Mientras tanto podés usar «Copiar para Gemini».'; pintarInforme(); return; }
    S.ia = { estado: 'pensando', texto: '' }; pintarInforme();
    try {
      if (api.availability) { var disp = await api.availability(); if (disp === 'unavailable') throw new Error('La IA del navegador no está disponible en este equipo.'); }
      var ses = await api.create({ initialPrompts: [{ role: 'system', content: INSTR }], expectedInputs: [{ type: 'text', languages: ['es'] }], expectedOutputs: [{ type: 'text', languages: ['es'] }] });
      var resp = await ses.prompt(L.resumenAnonimo(S.est, S.ev));
      S.est.ia = { texto: resp, fuente: 'IA del navegador', cuando: Date.now() };
      ses.destroy && ses.destroy();
    } catch (err) { S.ia.texto = 'No se pudo usar la IA del navegador: ' + (err && err.message ? err.message : err) + '. Probá «Copiar para Gemini».'; }
    S.ia.estado = ''; if (S.est.ia && S.est.ia.cuando > Date.now() - 5000) guardarIA(); else pintarInforme();
  }
  function iaCopiar() {
    var t = (S.ia.preg || preguntaIA());
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Copiado sin datos personales. Pegalo en Gemini.'); window.open('https://gemini.google.com/app', '_blank', 'noopener'); }, function () { toast('No se pudo copiar automáticamente.'); });
  }

  /* ---------- firma ---------- */
  function prepararLienzo() {
    var cv = $('#lienzo'); if (!cv) return;
    var r = cv.getBoundingClientRect(), k = window.devicePixelRatio || 1;
    cv.width = r.width * k; cv.height = r.height * k;
    var cx = cv.getContext('2d'); cx.scale(k, k); cx.lineWidth = 2.2; cx.lineCap = 'round'; cx.strokeStyle = '#0d1b26';
    var dib = false;
    function pos(ev) { var b = cv.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; }
    cv.addEventListener('pointerdown', function (ev) { dib = true; cv.setPointerCapture(ev.pointerId); var p = pos(ev); cx.beginPath(); cx.moveTo(p[0], p[1]); });
    cv.addEventListener('pointermove', function (ev) { if (!dib) return; var p = pos(ev); cx.lineTo(p[0], p[1]); cx.stroke(); cv.dataset.usado = '1'; });
    cv.addEventListener('pointerup', function () { dib = false; });
  }

  /* ---------- fotos ---------- */
  function cargarFotos(files) {
    var lista = Array.prototype.slice.call(files).slice(0, 8 - (S.est.fotos || []).length);
    var pend = lista.length; if (!pend) { toast('Máximo 8 imágenes.'); return; }
    lista.forEach(function (f) {
      var rd = new FileReader();
      rd.onload = function () {
        var im = new Image();
        im.onload = function () {
          var k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          S.est.fotos = (S.est.fotos || []).concat(c.toDataURL('image/jpeg', 0.72));
          if (--pend === 0) cambio();
        };
        im.src = rd.result;
      };
      rd.readAsDataURL(f);
    });
  }

  /* ---------- diálogos ---------- */
  /* ---------- PDF con el diseño nuevo (pdf.js), en vista previa ---------- */
  function cfgPDF(e) {
    var p = e.paciente, tec = (p.tec || []).filter(function (k) { return !(k === 'zoom' && /z$/.test(p.equipo || '')); }).map(function (k) { return TEC[k]; }).filter(Boolean);
    var eq = [p.procesador, p.equipo ? EQUIPO[p.equipo].replace(/ \(.*\)$/, '').replace('Fujifilm ', '') : ''].filter(Boolean).join(' · ') + (tec.length ? ' (' + tec.join(', ') + ')' : '');
    var seda = '';
    if (p.sedacion) {
      seda = SEDA[p.sedacion].charAt(0).toUpperCase() + SEDA[p.sedacion].slice(1);
      var dr = (p.drogas || []).map(function (k) { var o = DROGAS.filter(function (x) { return x[0] === k; })[0]; return o ? o[1].toLowerCase() : ''; }).filter(Boolean);
      if (dr.length) seda += ' con ' + dr.join(', '); else if (p.sedacion === 'propofol') seda += ' con propofol';
      if (p.asa) seda += ' · ASA ' + p.asa;
      if (p.sedaPor === 'anest') seda += ' · anestesiología';
    }
    var evs = (p.eventos || []).filter(function (k) { return k !== 'ninguno'; });
    if (evs.length) seda += ' · eventos: ' + evs.map(function (k) { var o = EVENTOS.filter(function (x) { return x[0] === k; })[0]; return o ? o[1].toLowerCase() : k; }).join(', ');
    return { inst: e.cierre.institucion || AJ.institucion, equipo: eq, seda: seda, sedaEvento: evs.length > 0 };
  }
  function verPDF(modo) {
    var e = S.est, ev = L.evaluar(e);
    var html = LUMEN_PDF.documento(e, ev, modo, cfgPDF(e));
    var cap = document.createElement('div'); cap.className = 'vista-pdf';
    cap.innerHTML = '<div class="vp-barra"><b>' + (modo === 'paciente' ? 'PDF para el paciente' : modo === 'medico' ? 'Hoja del médico' : 'PDF completo') + '</b>' + (e.firmado ? '' : '<span class="sello">Borrador: falta tocar «Firmar informe» (o se cambió algo después de firmar)</span>') + '<span style="flex:1"></span><button class="btn prim" data-vp="imp">Imprimir / Guardar PDF</button><button class="btn" data-vp="cerrar">Cerrar</button></div><iframe title="Vista previa del PDF"></iframe>';
    document.body.appendChild(cap);
    var fr = cap.querySelector('iframe'); fr.srcdoc = html;
    cap.addEventListener('click', function (x) {
      var b = x.target.closest('[data-vp]'); if (!b) return;
      if (b.dataset.vp === 'cerrar') { cap.remove(); return; }
      try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (err) { var w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); w.focus(); w.print(); } }
    });
  }
  function dialogo(html, alAbrir) {
    var v = document.createElement('div'); v.className = 'velo'; v.innerHTML = '<div class="dialogo">' + html + '</div>';
    v.addEventListener('click', function (e) { if (e.target === v || e.target.dataset.cerrar) v.remove(); });
    document.body.appendChild(v); if (alAbrir) alAbrir(v); return v;
  }
  function guardarEnLista() {
    var l = leer(CLAVE_LISTA) || [], i = l.findIndex(function (x) { return x.id === S.est.id; });
    if (i >= 0) l[i] = S.est; else l.unshift(S.est);
    return escribir(CLAVE_LISTA, l);
  }
  function verGuardados() {
    var l = leer(CLAVE_LISTA) || [];
    dialogo('<h3>Estudios guardados en este equipo</h3>' + (l.length ? '<div class="lista-guardados">' + l.map(function (x) { var ev = L.evaluar(x); return '<div style="display:flex;gap:6px;align-items:center"><button data-abrir="' + x.id + '"><span class="nivel n' + ev.nivelMax + '"></span><b>' + esc(x.paciente.nombre || 'Sin nombre') + '</b> · ' + (x.tipo === 'vcc' ? 'VCC' : 'VEDA') + '<br><small>' + fechaLarga(x.paciente.fecha) + (x.firmado ? ' · firmado' : ' · borrador') + '</small></button><button class="btn chico peligro" data-quitar="' + x.id + '">Borrar</button></div>'; }).join('') + '</div>' : '<p class="vacio">Todavía no hay estudios guardados. Se guardan al firmar.</p>') + '<div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>', function (v) {
      v.addEventListener('click', function (e) {
        var a = e.target.closest('[data-abrir]'), q = e.target.closest('[data-quitar]');
        if (a) { var x = l.filter(function (y) { return y.id === a.dataset.abrir; })[0]; S.est = JSON.parse(JSON.stringify(x)); S.seg = null; S.pes = 'segmento'; escribir(CLAVE, S.est); v.remove(); refrescar(); }
        if (q) { if (!confirm('¿Borrar este estudio de este equipo? No se puede deshacer.')) return; l = l.filter(function (y) { return y.id !== q.dataset.quitar; }); escribir(CLAVE_LISTA, l); v.remove(); verGuardados(); }
      });
    });
  }
  function firmar() {
    var errs = S.ev.alertas.filter(function (a) { return a.tipo === 'err'; });
    function hacer() { S.est.firmado = { cuando: Date.now(), advertencias: errs.length }; escribir(CLAVE, S.est); guardarEnLista(); refrescar(); toast('Informe firmado y guardado en este equipo.'); }
    if (!S.est.cierre.firma || !S.est.paciente.endoscopista) { S.pes = 'cierre'; pintarEditor(); irMovil('colEditor'); toast('Falta la firma del endoscopista.'); return; }
    if (!errs.length) return hacer();
    dialogo('<h3>Hay ' + errs.length + ' advertencia(s) importante(s)</h3>' + errs.map(alertaHTML).join('') + '<p class="meta">Podés corregirlas o firmar igual: queda constancia de que se firmó con advertencias.</p><div class="pie"><button class="btn" data-cerrar="1">Volver a revisar</button><button class="btn prim" id="dFirmar">Firmar igual</button></div>', function (v) { $('#dFirmar', v).onclick = function () { v.remove(); hacer(); }; });
  }

  /* ---------- ejemplos (pacientes ficticios) ---------- */
  function todosVistos(t) { var v = {}; L.SEG[t].forEach(function (s) { v[s.id] = 1; }); return v; }
  var EJEMPLOS = [
    { t: 'VEDA · úlcera con vaso visible y H. pylori', f: function () { var e = nuevo('eda', { nombre: 'Paciente de ejemplo A', edad: 58, sexo: 'M', indicacion: 'Melena y anemia aguda (Hb 8,9 g/dl). Consumo de AINE.', endoscopista: 'Endoscopista de ejemplo', consentimiento: 'si', sedacion: 'propofol', equipo: 'g700', urgente: 'si', antiag: 'no' }); e.calidad = { visual: 'buena', retro: 'si', tiempo: 14 }; e.vistos = todosVistos('eda'); e.hallazgos = [{ id: uid(), tipo: 'ulcera', seg: 'bulbo', d: { mm: 14, forrest: 'IIa', bordes: 'reg', hemo: 'dual' } }, { id: uid(), tipo: 'gastropatia', seg: 'antro', d: { kimura: 'C2', hp: 'pos', sydney: 'si', signos: ['nodular'] } }, { id: uid(), tipo: 'hernia', seg: 'uge', d: { cm: 3, hill: 'III' } }]; return e; } },
    { t: 'VCC · lesión serrada y adenoma de 12 mm', f: function () { var e = nuevo('vcc', { nombre: 'Paciente de ejemplo B', edad: 62, sexo: 'F', indicacion: 'Rastreo de cáncer colorrectal, riesgo promedio.', endoscopista: 'Endoscopista de ejemplo', consentimiento: 'si', sedacion: 'propofol', equipo: 'c700', tec: ['bli'], prep: 'peg2', tolera: 'buena', famCCR: 'no' }); e.calidad = { boston: { d: 2, t: 3, i: 3 }, ciego: 'si', ileon: 'si', retro: 'si', retirada: 9 }; e.vistos = todosVistos('vcc'); e.hallazgos = [{ id: uid(), tipo: 'polipo', seg: 'asc', d: { mm: 8, n: 1, paris: '0-IIa', nice: '1', wasp: ['nube', 'borde'], moco: 'si', imp: 'ssl', res: 'fria', completa: 'si', recup: 'si' } }, { id: uid(), tipo: 'polipo', seg: 'sigma', d: { mm: 12, n: 1, paris: '0-Isp', nice: '2', jnet: '2A', imp: 'adenoma', res: 'caliente', completa: 'si', recup: 'si' } }, { id: uid(), tipo: 'diverticulos', seg: 'sigma', d: { grado: 'mod', compl: 'no' } }, { id: uid(), tipo: 'hemorroides', seg: 'anal', d: { gol: 'II' } }]; return e; } },
    { t: 'VCC · LST-NG pseudodeprimida (para ver la segunda mirada)', f: function () { var e = nuevo('vcc', { nombre: 'Paciente de ejemplo C', edad: 71, sexo: 'M', indicacion: 'Test de sangre oculta positivo.', endoscopista: 'Endoscopista de ejemplo', consentimiento: 'si', sedacion: 'propofol', equipo: 'c700z', tec: ['bli', 'zoom'] }); e.calidad = { boston: { d: 2, t: 2, i: 3 }, ciego: 'si', retro: 'si', retirada: 5 }; e.vistos = todosVistos('vcc'); e.hallazgos = [{ id: uid(), tipo: 'polipo', seg: 'transv', d: { mm: 28, n: 1, paris: '0-IIc', lst: 'NGPD', nice: '2', jnet: '2B', imp: 'adenoma', res: 'emrf', completa: 'dudosa', recup: 'si', tatuaje: 'no' } }, { id: uid(), tipo: 'polipo', seg: 'asc', d: { mm: 11, n: 1, paris: '0-IIa', nice: '1', imp: 'hp', res: 'fria', recup: 'si' } }]; return e; } }
  ];
  function verEjemplos() {
    dialogo('<h3>Casos de ejemplo</h3><p class="meta">Pacientes ficticios para ver cómo trabaja la app. Reemplazan el estudio en pantalla.</p><div class="lista-guardados">' + EJEMPLOS.map(function (x, i) { return '<button data-ej="' + i + '">' + esc(x.t) + '</button>'; }).join('') + '</div><div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>', function (v) {
      v.addEventListener('click', function (e) { var b = e.target.closest('[data-ej]'); if (!b) return; S.est = EJEMPLOS[+b.dataset.ej].f(); S.seg = null; S.pes = 'segmento'; S.vista = 'medico'; S.ia = { estado: '', texto: '' }; escribir(CLAVE, S.est); v.remove(); refrescar(); });
    });
  }

  /* ---------- móvil ---------- */
  function irMovil(id) { $$('.app > section').forEach(function (s) { s.classList.toggle('ver', s.id === id); }); $$('.navmov button').forEach(function (b) { b.classList.toggle('on', b.dataset.mov === id); }); if (window.innerWidth <= 760) window.scrollTo(0, 0); }

  /* ---------- eventos ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, [data-ir]'); if (!t) return;
    var d = t.dataset;
    if (d.t && t.parentNode.id === 'tipo') {
      if (d.t === S.est.tipo) return;
      if (S.est.hallazgos.length || S.est.firmado) { if (!confirm('¿Empezar un estudio ' + (d.t === 'vcc' ? 'de colon' : 'alto') + ' para el mismo paciente? El actual queda en «Guardados».')) return; guardarEnLista(); var p = S.est.paciente; S.est = nuevo(d.t, { nombre: p.nombre, dni: p.dni, nac: p.nac, edad: p.edad, sexo: p.sexo, cobertura: p.cobertura, afiliado: p.afiliado, antecedentes: p.antecedentes, antiag: p.antiag, fecha: p.fecha, endoscopista: p.endoscopista, sedacion: p.sedacion, anestesia: p.anestesia, consentimiento: '' }); }
      else { S.est.tipo = d.t; S.est.vistos = {}; }
      S.seg = null; cambio(); return;
    }
    if (d.mov) { irMovil(d.mov); return; }
    if (d.p) { S.pes = d.p; pintarEditor(); return; }
    if (d.vista) { S.vista = d.vista; pintarInforme(); return; }
    if (d.seg) { S.seg = d.seg; S.pes = 'segmento'; pintarLinea(); pintarEditor(); irMovil('colEditor'); return; }
    /* moverse entre estaciones o solapas NO es modificar el informe: solo cuenta si de verdad se marcó algo nuevo */
    var marco = false;
    if (d.marcar && !S.est.vistos[d.marcar] && !S.est.hallazgos.some(function (h) { return h.seg === d.marcar; })) { S.est.vistos[d.marcar] = 1; marco = true; }
    if (d.irseg) { S.seg = d.irseg; S.pes = 'segmento'; if (marco) cambio(); else { escribir(CLAVE, S.est); refrescar(); } window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.ir) { S.pes = d.ir; if (marco) cambio(); else pintarEditor(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.normal) { if (S.est.hallazgos.some(function (h) { return h.seg === S.seg; })) { toast('Quitá los hallazgos para marcarla normal.'); return; } S.est.vistos[S.seg] = S.est.vistos[S.seg] ? 0 : 1; cambio(); return; }
    if (d.add) { S.est.hallazgos.push({ id: uid(), tipo: d.add, seg: S.seg, d: {} }); delete S.est.vistos[S.seg]; cambio(); return; }
    if (d.borrar) { S.est.hallazgos = S.est.hallazgos.filter(function (h) { return h.id !== d.borrar; }); cambio(); return; }
    if (d.h && d.c) {
      var h = S.est.hallazgos.filter(function (x) { return x.id === d.h; })[0];
      if (d.m) { var a = (h.d[d.c] || []).slice(), i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); h.d[d.c] = a; }
      else h.d[d.c] = h.d[d.c] === d.v ? '' : d.v;
      cambio(); return;
    }
    if (d.ck) { var val = getP(d.ck), nv = (String(val) === d.v) ? '' : (d.ck === 'rastreoMeses' ? +d.v : d.v); setP(d.ck, nv); if (d.ck === 'guia') AJ.guia = nv || 'esge'; if (d.ck === 'rastreoMeses') AJ.rastreoMeses = nv || 120; escribir(CLAVE_AJ, AJ); cambio(); return; }
    if (d.mk) { var arr = (getP(d.mk) || []).slice(), j = arr.indexOf(d.v); if (j >= 0) arr.splice(j, 1); else arr.push(d.v); setP(d.mk, arr); cambio(); return; }
    if (d.foto !== undefined) { S.est.fotos.splice(+d.foto, 1); cambio(); return; }
    if (d.firma) {
      var cv = $('#lienzo');
      if (d.firma === 'borrar') { S.est.cierre.firma = ''; cambio(); return; }
      if (d.firma === 'limpiar') { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cv.dataset.usado = ''; return; }
      if (!cv.dataset.usado) { toast('Firmá en el recuadro primero.'); return; }
      S.est.cierre.firma = cv.toDataURL('image/png'); if (d.firma === 'guardar') escribir(CLAVE_FIRMA, S.est.cierre.firma); cambio(); return;
    }
    if (d.imp) { verPDF(d.imp); return; }
    if (d.ia === 'local') { iaLocal(); return; }
    if (d.ia === 'copiar') { S.ia.preg = ($('#iaPreg') || {}).value; S.ia.fuente = 'Gemini'; iaCopiar(); return; }
    if (d.ia === 'google' || d.ia === 'chatgpt') {
      var q = (($('#iaPreg') || {}).value || preguntaIA()).trim(); S.ia.preg = q; S.ia.fuente = d.ia === 'google' ? 'IA de Google' : 'ChatGPT';
      if (q.length > 1800) q = q.slice(0, 1800);
      window.open(d.ia === 'google' ? 'https://www.google.com/search?udm=50&hl=es-419&q=' + encodeURIComponent(q) : 'https://chatgpt.com/?q=' + encodeURIComponent(q), '_blank', 'noopener');
      toast('Se abrió la IA en otra pestaña. Si querés que quede en el informe, copiá la respuesta y pegala abajo.'); var det = $('#iaPegar'); if (det) det.closest('details').open = true; return;
    }
    if (d.ia === 'reset') { S.ia.preg = ''; pintarInforme(); return; }
    if (d.ia === 'pegar') { var tx = ($('#iaPegar') || {}).value || ''; if (tx.trim().length < 10) { toast('Pegá primero la respuesta.'); return; } S.est.ia = { texto: tx.trim(), fuente: S.ia.fuente || 'IA de Google', cuando: Date.now() }; guardarIA(); toast('Opinión de IA guardada: sale en el informe y en el PDF.'); return; }
    if (d.ia === 'quitar') { delete S.est.ia; guardarIA(); return; }
  });
  document.addEventListener('input', function (e) {
    var t = e.target, d = t.dataset;
    if (d.k) {
      setP(d.k, t.value);
      if (d.k === 'paciente.nac' || (d.k === 'paciente.fecha' && S.est.paciente.nac)) { var ed = edadDe(S.est.paciente.nac, S.est.paciente.fecha); if (ed !== '') { S.est.paciente.edad = ed; var ei = $('[data-k="paciente.edad"]'); if (ei) ei.value = ed; } }
      if ((d.k === 'paciente.hIni' || d.k === 'paciente.hFin') && S.est.paciente.hIni && S.est.paciente.hFin && S.est.tipo === 'eda') { var a = S.est.paciente.hIni.split(':'), b = S.est.paciente.hFin.split(':'), m = (+b[0] * 60 + +b[1]) - (+a[0] * 60 + +a[1]); if (m > 0) S.est.calidad.tiempo = m; }
      if (d.k === 'cierre.institucion') { AJ.institucion = t.value; escribir(CLAVE_AJ, AJ); }
      t.closest('.campo') && t.closest('.campo').classList.toggle('falta', !t.value && !!t.closest('.campo').querySelector('i'));
      cambio(true);
    } else if (d.h && d.c) {
      var h = S.est.hallazgos.filter(function (x) { return x.id === d.h; })[0]; h.d[d.c] = t.value; cambio(true);
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'fFotos') { cargarFotos(e.target.files); return; }
    if (e.target.dataset.h || e.target.tagName === 'SELECT') pintarEditor();
  });
  $('#bNuevo').onclick = function () { if (S.est.hallazgos.length && !S.est.firmado && !confirm('¿Empezar un estudio nuevo? El borrador actual se guarda en «Guardados».')) return; if (S.est.paciente.nombre) guardarEnLista(); S.est = nuevo(S.est.tipo); S.seg = null; S.pes = 'paciente'; S.ia = { estado: '', texto: '' }; cambio(); irMovil('colEditor'); };
  $('#bEjemplos').onclick = verEjemplos;
  $('#bGuardados').onclick = verGuardados;
  $('#bIA').onclick = function () { S.vista = 'segunda'; pintarInforme(); irMovil('colInforme'); var c = $('#colInforme'); if (c && window.innerWidth > 760) c.scrollIntoView({ behavior: 'smooth' }); };
  $('#bFirmar').onclick = firmar;
  $('#bNormales').onclick = function () { var n = 0; L.SEG[S.est.tipo].forEach(function (s) { if (!S.est.vistos[s.id] && !S.est.hallazgos.some(function (h) { return h.seg === s.id; })) { S.est.vistos[s.id] = 1; n++; } }); cambio(); toast(n ? n + ' estaciones marcadas como normales.' : 'No quedaban estaciones sin evaluar.'); };
  window.addEventListener('afterprint', function () { delete document.body.dataset.imp; });

  refrescar();
  window.__LUMEN = S;
})();
