/* LUMEN · pantalla. Todo queda en este equipo (localStorage). Nada se manda a internet salvo que el médico lo copie a mano. */
(function () {
  'use strict';
  /* con qué se preparó: las tres que indica METRIA. Las viejas solo aparecen en los informes que ya las tenían */
  var PREPS = [['fosfo', 'FOSFO-DOM (fosfato de sodio)'], ['pico', 'PICOPREP (picosulfato con magnesio)'], ['peg4', 'Polietilenglicol 4 litros']];
  var PREPS_VIEJAS = [['peg2', 'Polietilenglicol 2 litros con ascorbato'], ['otra', 'Otra']];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Math.random().toString(36).slice(2, 10); }
  function hoy() { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
  function fechaLarga(iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function sumarMeses(iso, m) { var d = new Date(iso + 'T12:00:00'); if (Number.isInteger(+m)) d.setMonth(d.getMonth() + m); else d.setDate(d.getDate() + Math.round(m * 365 / 12)); return d; }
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
  var MAX_FOTOS = 12; /* 20-12: los informes importados traen hasta 12 fotos */

  function nuevo(tipo, pac) {
    if (typeof S === 'object' && S) S.historico = false;
    var nv = nuevo0(tipo, pac); aplicarPerfil(nv); return nv;
  }
  function nuevo0(tipo, pac) {
    var id0 = uid(); setTimeout(function () { LUMEN_FIRMA.registrar(id0, 'Informe creado', tipo === 'vcc' ? 'Videocolonoscopía' : 'VEDA'); }, 0);
    return { id: id0, tipo: tipo, guia: AJ.guia, rastreoMeses: AJ.rastreoMeses, paciente: Object.assign({ fecha: hoy(), consentimiento: '', procesador: PROCESADOR }, pac || {}), calidad: { boston: {} }, vistos: {}, hallazgos: [], fotos: [], cierre: { firma: '' }, firmado: null, creado: Date.now() };
  }
  function leer(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('No hay más lugar en este equipo: borrá estudios viejos o fotos.'); return false; } }

  var S = { est: leer(CLAVE) || nuevo('eda'), seg: null, pes: 'paciente', vista: 'medico', ia: { estado: '', texto: '' }, ev: null };

  /* ---------- textos normales por estación ---------- */
  var NORMAL = L.NORMAL; /* en el motor, para poder editarlos */
  var COLORES = ['var(--n0)', 'var(--n1)', 'var(--n2)', 'var(--n3)'];

  /* ---------- guardar y evaluar ---------- */
  /* la opinión de la IA es un anexo orientativo: agregarla o quitarla no anula la firma */
  function guardarIA() { LUMEN_FIRMA.registrar(S.est.id, S.est.ia ? 'Opinión de IA agregada' : 'Opinión de IA quitada', S.est.ia ? S.est.ia.fuente : '', quienAud()); escribir(CLAVE, S.est); if (S.est.firmado) guardarEnLista(); refrescar(true); }
  /* quién, para lo impreso (sin correo) y para la auditoría (con la cuenta) */
  function quien() { var p = S.est.paciente || {}, c = S.est.cierre || {}; return [p.endoscopista, c.matricula ? 'M.P. ' + c.matricula : ''].filter(Boolean).join(' · '); }
  function quienAud() { var yo = perfil(); return [quien(), yo ? 'cuenta ' + yo.email : ''].filter(Boolean).join(' · '); }
  /* ---------- quién está en la app: perfil de la cuenta y su firma ---------- */
  function perfil() { if (typeof LUMEN_NUBE === 'undefined') return null; var st = LUMEN_NUBE.estado(); return st.habilitado ? { nombre: st.medico.nombre || '', matricula: st.medico.matricula || '', email: st.usuario, uid: st.uid } : null; }
  function claveFirma() { var yo = perfil(); return yo ? CLAVE_FIRMA + '.' + yo.uid : CLAVE_FIRMA; }
  function miFirma() { return leer(claveFirma()) || ''; }
  function recordarFirma(dato) { escribir(claveFirma(), dato); if (perfil()) LUMEN_NUBE.guardarFirma(dato).then(function (ok) { if (!ok) toast('La firma quedó en este equipo; no se pudo guardar en tu cuenta.'); }); }
  /* completa lo que falte con los datos de quien entró (nunca pisa lo escrito ni toca un informe firmado) */
  function aplicarPerfil(est) {
    var yo = perfil(); if (!est || est.firmado) return false;
    var p = est.paciente, c = est.cierre, cambio0 = false;
    if (yo && !p.endoscopista && yo.nombre) { p.endoscopista = yo.nombre; cambio0 = true; }
    if (yo && !c.matricula && yo.matricula) { c.matricula = yo.matricula; cambio0 = true; }
    if (!c.firma && miFirma()) { c.firma = miFirma(); cambio0 = true; }
    return cambio0;
  }
  function iniciales(n) { return String(n || '').replace(/^(dr|dra)\.?\s+/i, '').split(/[\s,.]+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0].toUpperCase(); }).join('') || '?'; }
  /* toma una foto o imagen de la firma: saca el fondo claro, recorta y achica */
  function procesarFirma(file) {
    return new Promise(function (ok, mal) {
      var rd = new FileReader();
      rd.onload = function () {
        var im = new Image();
        im.onload = function () {
          var k = Math.min(1, 1400 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k);
          var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
          var id = cx.getImageData(0, 0, w, h), d = id.data, x0 = w, y0 = h, x1 = -1, y1 = -1, suma = 0, n = 0, i;
          for (i = 0; i < d.length; i += 4) { suma += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; n++; }
          var fondo = suma / n, corte = Math.min(200, fondo - 45);
          for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
            i = (y * w + x) * 4; var lum = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
            if (d[i + 3] < 20 || lum > corte) { d[i + 3] = 0; continue; }
            var a = Math.min(255, Math.round((corte - lum) / corte * 255 * 1.6)); d[i] = 13; d[i + 1] = 27; d[i + 2] = 38; d[i + 3] = a;
            if (a > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          if (x1 < 0 || (x1 - x0) < 15) { mal(new Error('No se distingue una firma en la imagen. Probá con la firma en tinta oscura sobre papel blanco.')); return; }
          cx.putImageData(id, 0, 0);
          var m = 8; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
          var cw = x1 - x0 + 1, ch = y1 - y0 + 1, e = Math.min(1, 140 / ch, 600 / cw), out = document.createElement('canvas');
          out.width = Math.round(cw * e); out.height = Math.round(ch * e); out.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, out.width, out.height);
          ok(out.toDataURL('image/png'));
        };
        im.onerror = function () { mal(new Error('No se pudo leer la imagen.')); };
        im.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }
  function indicadoresCalidad() { return (S.ev.calidad.ok.length ? '<p>' + S.ev.calidad.ok.map(function (t) { return '<span class="sello ok">' + esc(t) + '</span>'; }).join(' ') + '</p>' : '') + S.ev.calidad.alertas.map(alertaHTML).join(''); }
  function cambio(sinEditor) {
    if (sinCuenta()) { var prev0 = leer(CLAVE); if (prev0) S.est = prev0; refrescar(); irMovil('colEditor'); toast('Ingresá con tu cuenta para escribir un informe.'); return; }
    if (S.est.firmado) { var prev = leer(CLAVE); if (prev && prev.id === S.est.id) S.est = prev; refrescar(); toast('El informe está firmado y bloqueado. Para cambiarlo tocá «Modificar informe» y escribí el motivo.'); return; }
    escribir(CLAVE, S.est);
    refrescar(sinEditor);
  }
  function refrescar(sinEditor) {
    S.ev = L.evaluar(S.est);
    if (clavePrev() !== PREV.clave) prevProgramar();
    pintarTipo(); pintarLinea(); pintarAnillo(); pintarInforme();
    if (!sinEditor) pintarEditor(); else { var ic = $('#indCalidad'); if (ic) ic.innerHTML = indicadoresCalidad(); }
  }

  /* ---------- barra ---------- */
  function pintarTipo() { $$('#tipo button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === S.est.tipo); }); }
  function pintarAnillo() {
    var c = S.ev.completitud, r = 21, per = 2 * Math.PI * r, col = c === 100 ? '#18b6a8' : '#f4705a';
    $('#anillo').innerHTML = '<svg width="50" height="50"><circle cx="25" cy="25" r="' + r + '" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="4"/><circle cx="25" cy="25" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + per + '" stroke-dashoffset="' + (per * (1 - c / 100)) + '"/></svg><b>' + c + '%</b>';
    var txt;
    if (S.est.firmado) txt = 'Firmado ' + new Date(S.est.firmado.cuando).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
    else if (c < 100) { var nf = (S.ev.faltan || []).length; txt = nf ? 'Faltan ' + nf + ' dato' + (nf > 1 ? 's' : '') + ' para firmar · tocá «Firmar» para verlos' : 'Falta completar para poder firmar'; }
    else txt = S.ev.errores ? S.ev.errores + ' advertencia(s) por revisar' : 'Completo y coherente';
    $('#anilloTxt').textContent = txt;
    var pr = S.est.paciente || {}, ya = [];
    if (pr.fecha) ya.push('la fecha de hoy'); if (pr.endoscopista) ya.push('el endoscopista (' + pr.endoscopista + ')');
    var expl = c + ' % de los datos necesarios para firmar.' + (ya.length && !S.est.firmado && c < 100 ? ' Ya vienen cargados ' + ya.join(' y ') + '; por eso no arranca en 0 %.' : '');
    $('#anillo').title = expl; $('#anilloTxt').title = expl; $('#anillo').setAttribute('aria-label', expl);
    var b = $('#bFirmar'), incompleto = !S.est.firmado && c < 100; b.disabled = false; b.classList.toggle('apagado', incompleto); b.setAttribute('aria-disabled', incompleto ? 'true' : 'false'); b.title = incompleto ? 'Todavía falta completar: tocá para ver qué' : ''; b.innerHTML = S.est.firmado ? (S.historico ? 'Versión anterior' : 'Modificar<i class="lg"> informe</i>') : (S.est.modificacion ? 'Firmar<i class="lg"> versión</i> <i class="ct">v</i>' + (S.est.version || 2) : 'Firmar<i class="lg"> informe</i>'); b.classList.toggle('modif', !!S.est.firmado); if (S.historico) { b.classList.add('apagado'); b.title = 'Versión anterior: no se firma'; }
    var p = $('#pillAlertas'), n = S.ev.alertas.filter(function (a) { return a.tipo !== 'info'; }).length;
    p.textContent = n; p.classList.toggle('oculto', !n);
    var nErr = S.ev.alertas.filter(function (a) { return a.tipo === 'err'; }).length, txt = n ? n + ' aviso' + (n > 1 ? 's' : '') + ' para revisar: ' + nErr + ' importante' + (nErr === 1 ? '' : 's') + ' y ' + (n - nErr) + ' a revisar. Tocá «2.ª mirada por IA» para ver el detalle.' : '';
    p.title = txt; p.setAttribute('aria-label', txt); var tb = p.closest('button'); if (tb) tb.title = txt || 'Segunda mirada por IA: sin avisos';
  }

  /* ---------- la línea ---------- */
  function estadoSeg(id) {
    var hs = S.ev.hallazgos.filter(function (h) { return h.seg === id; });
    if (hs.length) { var n = Math.max.apply(null, hs.map(function (h) { return h.nivel || 0; })); return { cls: 'hall', n: n, cant: hs.length, sub: hs.map(function (h) { return h.titulo; }).join(' · ') }; }
    if (S.est.vistos[id]) return { cls: 'normal', n: 0, sub: 'Normal' };
    if (id === 'ileon' && S.ev.ileonNoCanulado) return { cls: 'nocan', n: -1, sub: 'No canulado' };
    return { cls: '', n: -1, sub: 'Sin evaluar' };
  }
  function pintarLinea() {
    var segs = L.SEG[S.est.tipo], h = '', grupo = '';
    segs.forEach(function (s, i) {
      if (s.g !== grupo) { grupo = s.g; h += '<div class="grupo">' + esc(grupo) + '</div>'; }
      var e = estadoSeg(s.id), c = e.n >= 0 ? COLORES[e.n] : 'var(--sin)';
      var rail = e.cls ? (e.cls === 'normal' ? 'var(--n0)' : c) : 'var(--linea)';
      h += '<button class="est ' + e.cls + (e.cls === 'hall' && (e.n === 1 || e.n === 2) ? ' claro' : '') + (S.seg === s.id ? ' sel' : '') + (i === segs.length - 1 ? ' ultima' : '') + '" data-seg="' + s.id + '" style="--c:' + c + ';--rail:' + rail + '"><span class="punto">' + (e.cls === 'hall' ? e.cant : '') + '</span><span><span class="nom">' + esc(s.c) + '</span>' + prevTag(s.id) + '<br><span class="sub">' + esc(e.sub.length > 60 ? e.sub.slice(0, 58) + '…' : e.sub) + '</span></span></button>';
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

  /* los antecedentes o la indicación nombran Lynch o poliposis y todavía no se marcó: se avisa mientras se escribe */
  function faltaHered() { return !!L.pistaHereditaria(S.est) && !S.est.paciente.hered; }
  function edadDe(nac, fecha) { if (!nac) return ''; var a = new Date(nac + 'T12:00:00'), b = new Date((fecha || hoy()) + 'T12:00:00'); var e = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) e--; return e >= 0 && e < 130 ? e : ''; }

  function htmlAT() {
    var a = L.antitromboticos(S.est); if (!a) return '';
    var li = function (x) { return '<ul style="margin:2px 0 8px;padding-left:18px">' + x.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; };
    if (!a.elegido) return '<p class="meta"><b>Marcá qué toma:</b> la conducta para biopsias y resecciones cambia según el medicamento.</p>';
    return '<div class="caja-at">' + (a.urgente ? '<p><b>Estudio urgente:</b> no demorar la endoscopía para corregir la coagulación; definir el manejo con cardiología o hematología. Lo de abajo vale para estudios programados.</p>' : '') +
      (a.rin > 5 ? '<p><b>RIN mayor de 5:</b> la guía aconseja postergar el estudio programado.</p>' : '') +
      '<b>Para tomar biopsias</b>' + li(a.bx) + '<b>Para sacar pólipos, EMR, ESD, dilatar o ligar</b>' + li(a.alto) +
      (S.est.tipo === 'vcc' ? '<p>En una colonoscopía es frecuente encontrar pólipos: conviene prepararla como si se fuera a resecar.</p>' : '') +
      '<p>Si se suspende algo, reiniciarlo dentro de los 2 a 3 días según el riesgo.</p>' +
      '<details><summary>¿Cuándo el riesgo de trombosis es alto?</summary><p>Stent coronario con droga de menos de 12 meses o metálico de menos de 1 mes; válvula mecánica; válvula con fibrilación auricular; fibrilación auricular con estenosis mitral, con ACV o AIT de menos de 3 meses, o con ACV o AIT previo y 3 o más de: insuficiencia cardíaca, hipertensión, más de 75 años, diabetes; trombosis venosa o embolia de menos de 3 meses.</p></details>' +
      '<p class="meta">BSG/ESGE 2021 y ACG/CAG 2022. Orientativo: suspender o seguir se decide con quien indicó la medicación.</p></div>';
  }
  function mailOk(m) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(m || '').trim()); }
  function pistaMail(m) { return m && String(m).trim() && !mailOk(m) ? '<b>Revisalo:</b> así no parece un correo.' : 'Opcional, con su permiso. Si se toman muestras, le recuerda a los 25 días que retire el resultado y lo traiga.'; }
  function edPaciente() {
    var p = S.est.paciente, vcc = S.est.tipo === 'vcc', f = function (k) { return !p[k]; };
    var h = '<div class="sec">Paciente</div><div class="grilla">' +
      campo('Apellido y nombre', inp('paciente.nombre', p.nombre, 'text', ' autocomplete="off"'), { req: 1, falta: f('nombre'), ancho: 1 }) +
      campo('DNI', inp('paciente.dni', p.dni, 'text', ' inputmode="numeric"')) +
      campo('Fecha de nacimiento', inp('paciente.nac', p.nac, 'date')) +
      campo('Edad', inp('paciente.edad', p.edad, 'text', ' inputmode="numeric" autocomplete="off"'), { req: 1, falta: f('edad') }) +
      campo('Sexo', sel('paciente.sexo', p.sexo, [['F', 'Femenino'], ['M', 'Masculino'], ['X', 'Otro']])) +
      campo('Cobertura', inp('paciente.cobertura', p.cobertura)) +
      campo('N.º de afiliado', inp('paciente.afiliado', p.afiliado)) +
      campo('Correo del paciente', inp('paciente.email', p.email, 'email', ' autocomplete="off" autocapitalize="none" inputmode="email"') + '<small class="meta" id="pistaMail">' + pistaMail(p.email) + '</small>', { ancho: 1 }) +
      '<div class="ancho prev-wrap" id="prevCaja" style="grid-column:1/-1">' + htmlPrevPaciente() + '</div>' +
      campo('Antecedentes relevantes', '<textarea data-k="paciente.antecedentes">' + esc(p.antecedentes || '') + '</textarea>', { ancho: 1 }) +
      campo('Anticoagulantes / antiagregantes', chipsK('paciente.antiag', p.antiag, [['no', 'No'], ['si', 'Sí']])) +
      (p.antiag === 'si' ? campo('¿Qué toma?', '<div class="chips">' + L.ANTIT.map(function (o) { return '<button type="button" class="chip multi' + ((p.antit || []).indexOf(o[0]) >= 0 ? ' on' : '') + '" data-mk="paciente.antit" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>', { ancho: 1 }) +
        campo('¿Lo suspendió para el estudio?', chipsK('paciente.antitSusp', p.antitSusp, [['no', 'Sigue tomándolo'], ['si', 'Lo suspendió']])) +
        campo('Riesgo de trombosis', chipsK('paciente.antitRiesgo', p.antitRiesgo, [['no', 'Bajo'], ['si', 'Alto']])) +
        ((p.antit || []).indexOf('avk') >= 0 ? campo('RIN más reciente', inp('paciente.rin', p.rin, 'text', ' inputmode="decimal" autocomplete="off"')) : '') +
        '<div class="ancho" style="grid-column:1/-1" id="cajaAT">' + htmlAT() + '</div>' : '') +
      (vcc ? campo('Familiar 1.er grado con cáncer colorrectal', chipsK('paciente.famCCR', p.famCCR, [['no', 'No'], ['si', 'Sí']])) +
        campo('Síndrome hereditario de colon', chipsK('paciente.hered', p.hered, [['no', 'No'], ['lynch', 'Lynch'], ['polip', 'Poliposis (familiar o MUTYH)']]) + '<p class="meta" id="pistaHered" style="margin:6px 0 0;font-size:13px"' + (faltaHered() ? '' : ' hidden') + '><b>Falta marcar:</b> los antecedentes o la indicación nombran un síndrome hereditario. Marcá cuál es, o «No»: cambia la fecha del control.</p>', { ancho: 1 }) : '') +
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
      (vcc ? campo('Preparación usada', sel('paciente.prep', p.prep, PREPS.concat(PREPS_VIEJAS.filter(function (x) { return x[0] === p.prep; })))) + campo('Tolerancia a la preparación', chipsK('paciente.tolera', p.tolera, [['buena', 'Buena'], ['regular', 'Regular'], ['mala', 'Mala']])) : '') +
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
        campo('Íleon terminal canulado', chipsK('calidad.ileon', q.ileon, [['si', 'Sí'], ['no', 'No canulado']])) +
        campo('Retrovisión rectal', chipsK('calidad.retro', q.retro, [['si', 'Sí'], ['no', 'No']])) +
        (q.ciego === 'si' ? campo('Retroflexión en el ciego', chipsK('calidad.retroC', q.retroC, [['si', 'Sí'], ['no', 'No']])) : '') +
        campo('Tiempo de retirada (min)', inp('calidad.retirada', q.retirada, 'text', ' inputmode="decimal" autocomplete="off" placeholder="ej.: 8"')) +
        (q.ciego === 'no' ? campo('Motivo de estudio incompleto', inp('calidad.motivo', q.motivo), { ancho: 1 }) : '') +
        '</div>';
    } else {
      h += '<div class="sec">Calidad de la endoscopía alta</div><div class="grilla">' +
        campo('Visualización', chipsK('calidad.visual', q.visual, [['buena', 'Buena'], ['regular', 'Regular'], ['mala', 'Mala']]), { req: 1, falta: !q.visual }) +
        campo('Retrovisión (cardias/fondo)', chipsK('calidad.retro', q.retro, [['si', 'Sí'], ['no', 'No']])) +
        campo('Duración (min)', inp('calidad.tiempo', q.tiempo, 'text', ' inputmode="decimal" autocomplete="off"')) +
        campo('Fotos documentadas', inp('calidad.fotos', q.fotos, 'text', ' inputmode="numeric" autocomplete="off"')) +
        '</div>';
    }
    h += '<div class="sec">Indicadores</div><div id="indCalidad">' + indicadoresCalidad() + '</div>' +
      '<p style="margin-top:14px"><button class="btn prim" data-ir="segmento">Seguir: recorrido y hallazgos →</button></p>';
    return h;
  }

  /* dibujito de cada forma de París (perfil de la mucosa) */
  var PARIS_SVG = (function () {
    var L = '#8796a3', C = '#e07a5f', base = '<path d="M1 14H35" stroke="' + L + '" stroke-width="1.6" fill="none"/>';
    function s(x) { return '<svg class="paris-ic" viewBox="0 0 36 20" width="36" height="20" aria-hidden="true">' + x + '</svg>'; }
    return {
      '0-Ip': s(base + '<rect x="16.8" y="8" width="2.4" height="6" fill="' + C + '"/><circle cx="18" cy="6.2" r="4.6" fill="' + C + '"/>'),
      '0-Isp': s(base + '<path d="M12 14Q13.5 11.5 13.5 9Q13.5 3 18 3Q22.5 3 22.5 9Q22.5 11.5 24 14Z" fill="' + C + '"/>'),
      '0-Is': s(base + '<path d="M9 14Q9 4 18 4Q27 4 27 14Z" fill="' + C + '"/>'),
      '0-IIa': s(base + '<path d="M7 14L9.5 10.5H26.5L29 14Z" fill="' + C + '"/>'),
      '0-IIb': s(base + '<rect x="8" y="12.6" width="20" height="2.8" rx="1" fill="' + C + '"/>'),
      '0-IIc': s('<path d="M1 14H9L11 17H25L27 14H35" stroke="' + L + '" stroke-width="1.6" fill="none"/><path d="M11 17H25" stroke="' + C + '" stroke-width="2.6"/>'),
      '0-III': s('<path d="M1 14H11L13 18.4Q18 20 23 18.4L25 14H35" stroke="' + L + '" stroke-width="1.6" fill="none"/><path d="M13.4 18.2Q18 19.6 22.6 18.2" stroke="' + C + '" stroke-width="2.6" fill="none"/>')
    };
  })();
  /* qué significa cada sigla (para el clínico que no es endoscopista) */
  var AYUDA = {
    ulcera_bx: 'Úlcera gástrica: la BSG 2026 pide biopsiar el borde y el fondo. Sin biopsias, repetir la endoscopía dentro de las 2 semanas.',
    ulcera_bxn: 'BSG 2026: al menos 6 biopsias dirigidas del borde y el fondo; 8 si hay signos de sospecha, apuntando a las zonas nodulares o irregulares.',
    ulcera_sosp: 'Signos de úlcera posiblemente maligna (BSG 2026): fondo de color irregular o con necrosis, bordes elevados o irregulares (se marcan en «Bordes»), pliegues interrumpidos y bordes que sangran al roce. Con alguno, 8 biopsias.',
    paris: 'Forma de la lesión: 0-Ip con pie, 0-Is sésil, 0-IIa / IIb / IIc levemente elevada, plana o deprimida, 0-III excavada.',
    lst: 'Lesión de extensión lateral: de 10 mm o más y que crece a lo ancho. Granular (G) o no granular (NG); la NG pseudodeprimida tiene más riesgo de invasión.',
    nice: 'Clasificación con luz BLI / NBI sin aumento: 1 = hiperplásico o serrado · 2 = adenoma · 3 = cáncer con invasión profunda.',
    jnet: 'Clasificación japonesa con aumento: 1 = hiperplásico o serrado · 2A = adenoma de bajo grado · 2B = alto grado o invasión superficial · 3 = invasión profunda.',
    kudo: 'Patrón de las criptas (pit pattern): I-II no neoplásico · III-IV adenoma · V-I irregular (posible cáncer) · V-N sin estructura (invasión profunda).',
    wasp: 'Criterios con luz BLI / NBI para reconocer la lesión serrada sésil. Con 2 o más de los 4 signos, lo más probable es una lesión serrada.',
    moco: 'Capa de moco amarillenta pegada a la lesión: típica de la lesión serrada sésil.',
    forrest: 'Riesgo de que la úlcera vuelva a sangrar: Ia / Ib sangrado activo · IIa vaso visible · IIb coágulo · IIc mancha plana · III base limpia.',
    la: 'Clasificación de Los Ángeles de la esofagitis por reflujo: A erosiones de hasta 5 mm · B alguna de más de 5 mm · C continuas entre pliegues, menos del 75 % · D 75 % o más de la circunferencia.',
    C: 'Barrett (Praga): C = largo de la parte que rodea todo el esófago, en cm.',
    M: 'Barrett (Praga): M = largo máximo, contando las lengüetas, en cm.',
    hill: 'Válvula de Hill, vista en retrovisión: I = pliegue firme que abraza el endoscopio · II = pliegue menos marcado, se abre a veces con la respiración · III = pliegue casi ausente, hiato algo abierto (suele acompañar a una hernia) · IV = sin pliegue y hiato abierto, se ve el esófago desde abajo (siempre hay hernia).',
    cameron: 'Erosiones o úlceras alargadas sobre los pliegues gástricos, a la altura del pinzamiento diafragmático, en hernias hiatales grandes. Pueden explicar una anemia ferropénica crónica.',
    rz: 'Línea Z (unión escamocolumnar): donde la mucosa blanca nacarada del esófago cambia a la rosada-asalmonada de tipo columnar. Es un límite de la MUCOSA (histológico). Distancia desde la arcada dentaria, en cm.',
    ruge: 'Unión gastroesofágica (UGE): límite ANATÓMICO entre esófago y estómago. Se toma en el extremo superior de los pliegues gástricos, con poca insuflación (criterio occidental; el japonés usa el final de los vasos en empalizada). Distancia desde la arcada dentaria, en cm.',
    rhiato: 'Pinzamiento diafragmático: la impresión del hiato del DIAFRAGMA sobre la luz; se ve mejor pidiéndole al paciente que inspire. Está por fuera del tubo digestivo. Si queda 2 cm o más por debajo de la UGE, hay hernia hiatal por deslizamiento.',
    /* colon (21-12): explicaciones propias de cada hallazgo (tipo_dato) */
    polipo_mm: 'Tamaño mayor de la lesión, en milímetros, estimado contra la pinza o el asa abiertas. Cambia el riesgo y el control: menos de 10 mm, de 10 a 19 mm y 20 mm o más.',
    polipo_n: 'Cuántas lesiones iguales (mismo tamaño, tipo y conducta) hay en este segmento: se cargan juntas en una sola tarjeta. El total de adenomas cambia el control (5 o más = alto riesgo, ESGE 2020).',
    polipo_imp: 'Lo que sugiere el aspecto antes de la anatomía patológica (NICE, JNET, WASP): hiperplásico, serrada sésil, adenoma o sospecha de cáncer. Orienta si resecar y cómo.',
    polipo_res: 'Cómo se sacó: asa fría (lo habitual hasta 9 mm), asa caliente, pinza, mucosectomía (EMR) en bloque o fragmentada, disección submucosa (ESD), solo biopsia o no resecado.',
    polipo_pieza: 'Si la lesión se sacó entera (en bloque) o en partes (en fragmentos, piecemeal). Desde 20 mm hay que marcarlo: en fragmentos se controla la cicatriz a los 3-6 meses (ESGE).',
    polipo_g_pieza: 'Si la lesión se sacó entera (en bloque) o en partes (en fragmentos, piecemeal). En fragmentos la patología no puede asegurar los márgenes.',
    polipo_completa: 'Si quedó todo resecado. Lo fragmentado de 20 mm o más se controla en la cicatriz a los 3-6 meses (ESGE).',
    polipo_recup: 'Si la pieza se recuperó para anatomía patológica. Sin pieza no hay histología y el control se calcula con la impresión óptica.',
    polipo_histo: 'Resultado de anatomía patológica, para cargar cuando llegue. No forma parte de este informe: hoy se informa la impresión óptica.',
    diverticulos_grado: 'Cuántos divertículos hay en este segmento: aislados, moderados o múltiples. Es descriptivo: no cambia los controles.',
    diverticulos_compl: 'Si hay inflamación (diverticulitis), sangrado o estenosis en este segmento.',
    cu_mayo: 'Subpuntaje endoscópico de Mayo de este segmento: 0 inactiva, 1 leve (eritema, menos trama vascular), 2 moderada (friabilidad, erosiones), 3 grave (sangrado espontáneo, úlceras). El Mayo global es el del segmento más afectado.',
    cu_ext: 'Extensión de Montreal: E1 solo recto, E2 hasta el ángulo esplénico, E3 más allá. Describe todo el cuadro: se carga una sola vez.',
    cu_anios: 'Años desde el comienzo de los síntomas. Con 8 años o más y colitis más allá del recto empieza la vigilancia de displasia (ECCO). Se carga una sola vez.',
    cu_bx: 'Biopsias de este segmento (actividad o displasia). Van en un frasco por segmento, numerado por la app.',
    anastomosis_motivo: 'Si la cirugía fue por cáncer, el próximo control se cuenta desde la cirugía: al año, a los 4 y a los 9 años; después cada 5 (USMSTF 2016, ESGE/ESDO 2019).',
    crohn_post: 'Si tiene resección ileocecal previa (anastomosis ileocólica). En ese caso se usa el puntaje de Rutgeerts en el íleon neoterminal. Se carga una sola vez.',
    crohn_rut: 'Rutgeerts: recurrencia en el íleon neoterminal tras la cirugía. i0 sin lesiones, i1 hasta 5 aftas, i2a lesiones en la anastomosis, i2b más de 5 aftas, i3 ileítis difusa, i4 úlceras grandes, nódulos o estenosis. Desde i2b se considera recurrencia.',
    crohn_ulc: 'Úlceras en este segmento: aftoides (chicas, superficiales) o grandes / profundas.',
    crohn_est: 'Estenosis en este segmento y si el equipo pasa (franqueable) o no.',
    masa_circ: 'Qué parte de la circunferencia de la luz ocupa la lesión. Orienta sobre obstrucción y estadificación.',
    masa_franq: 'Si el endoscopio pasa más allá de la lesión. Si no pasa, el colon de arriba queda sin ver y hay que completarlo (colonografía por TC o colonoscopía después de la cirugía).',
    masa_bx: 'Biopsias de la lesión, varias y de distintos sectores, para confirmar el diagnóstico.',
    angio_n: 'Cuántas angiodisplasias se ven: lesiones vasculares planas, rojas, de pocos milímetros.',
    angio_sangrado: 'Si sangran o tienen signos de sangrado reciente.',
    angio_apc: 'Si se trataron con argón plasma. Se tratan las que sangran o explican una anemia.',
    otro_nivel: 'Qué tan importante es: para conocer y tener en cuenta, leve, requiere control o urgente / sospechoso. Define el color y el lugar en la conclusión.',
    seg_ciego: 'Fondo del colon. Se reconoce por la válvula ileocecal y el orificio apendicular: documentarlos (mejor con foto) prueba que la colonoscopía llegó completa.',
    seg_ileon: 'Último tramo del intestino delgado, entrando por la válvula ileocecal. Se canula sobre todo si hay diarrea crónica o sospecha de Crohn.',
    seg_recto: 'Incluye la retrovisión, que muestra la parte más baja del recto y las hemorroides internas.',
    seg_uge: 'Zona donde el esófago se une al estómago. Acá se miden tres reparos desde la arcada dentaria: la línea Z (límite de la mucosa), la unión gastroesofágica (límite anatómico) y el pinzamiento diafragmático (el hiato). Normalmente coinciden o quedan a menos de 2 cm. Con las tres, la app calcula sola la hernia y avisa si la línea Z queda por encima de la UGE (sospecha de Barrett).',
    seg_cardias: 'Primera porción del ESTÓMAGO, justo por debajo de la UGE (más o menos 1 a 3 cm). No es el hiato: el hiato es del diafragma. Se evalúa en retrovisión: la válvula de Hill (cómo cierra alrededor del endoscopio), si el hiato está abierto y las erosiones de Cameron.',
    kimura: 'Hasta dónde llega la atrofia del estómago: C-1 a C-3 (antro y cuerpo bajo) y O-1 a O-3 (sube por el cuerpo); cuanto más extensa, más riesgo de cáncer.',
    eggim: 'Puntaje de metaplasia intestinal vista con luz BLI / NBI en 5 zonas del estómago (0 a 10); 5 o más = riesgo alto de cáncer gástrico.',
    zona: 'Atrofia o metaplasia intestinal que ves en ESTA región. Se marca en cada región donde aparezca; si no marcás nada, el informe dice solo «Gastritis».',
    bxg: 'Marcá «Sí» si tomaste muestra: la app numera el frasco y lo suma a la orden de histopatología.',
    parche_g_bxg: 'Al parche típico no se le toma biopsia de rutina (BSG/AUGIS 2017). Marcá «Sí» solo si la tomaste, por ejemplo de una zona irregular.',
    parche_g_irreg: 'El parche típico es rosado salmón, plano y de bordes netos, justo debajo del esfínter esofágico superior. Un nódulo, una úlcera, una depresión o un patrón irregular se biopsian.',
    bx_normal_motivo: 'La pregunta que le hacés a la patóloga. En la diarrea crónica conviene tomar del colon derecho y del izquierdo, en frascos distintos: cargá este hallazgo en cada región.',
    bxr: 'Biopsias tomadas en esta región fuera del protocolo de Sydney: de la mucosa (histología) y/o para H. pylori (Giemsa o test de ureasa). Cada región con biopsias va en su propio frasco.',
    sydney: 'Protocolo de biopsias gástricas (antro, incisura y cuerpo, en frascos aparte) para estadificar la gastritis (OLGA / OLGIM).',
    seattle: 'Biopsias de Barrett en los 4 cuadrantes cada 2 cm, para buscar displasia.',
    sarin: 'Tipo de várices gástricas: GOV1 y GOV2 siguen a las esofágicas; IGV1 e IGV2 son aisladas.',
    rojos: 'Marcas rojas sobre las várices (manchas, rayas): más riesgo de sangrado.',
    gol: 'Grado de las hemorroides: I no salen · II salen y vuelven solas · III hay que reducirlas con la mano · IV no se reducen.',
    mayo: 'Actividad de la colitis ulcerosa: 0 inactiva · 1 leve (enrojecimiento) · 2 moderada (erosiones) · 3 grave (úlceras, sangrado espontáneo).',
    ext: 'Extensión de la colitis (Montreal): E1 solo recto · E2 hasta el ángulo esplénico · E3 más allá.',
    rut: 'Recurrencia del Crohn en el íleon después de la cirugía: i0 (nada) a i4 (lesiones difusas o estenosis); desde i2 se considera recurrencia.',
    dl: 'Criterios de cáncer gástrico temprano con aumento (MESDA-G / VS): una línea de demarcación con patrón irregular sugiere cáncer.',
    ims: 'Parte del sistema VS (superficie): un patrón irregular sugiere cáncer.',
    imv: 'Parte del sistema VS (vasos): un patrón irregular sugiere cáncer.',
    paquet: 'Grado de las várices esofágicas según cuánto protruyen y cuántos cuadrantes ocupan: I mínimas · II moderadas · III tortuosas hasta la mitad de la luz · IV más de la mitad. Para la conducta (Baveno VII), I-II se toman como pequeñas y III-IV como grandes.',
    patron: 'Aspecto del GAVE: estriado = bandas rojas que van hacia el píloro («estómago en sandía»); difuso = manchas rojas en panal; nodular = pequeños nódulos rojos.',
    dist: 'Medida con el endoscopio desde el margen anal (MA), en cm: ubica la lesión para el cirujano o el próximo control.',
    tatuaje: 'Marca con tinta china (carbón) inyectada junto a la lesión, para encontrarla en la cirugía o en el control.',
    E: 'Escala EREFS de esofagitis eosinofílica: Edema, anillos (Rings), Exudados, surcos (Furrows) y estenosis (Stricture).'
  };
  /* un solo renglón con los datos que se cargaron en otra región del mismo cuadro */
  var NOMBRE_CORTO = { kimura: 'Kimura-Takemoto', eggim: 'EGGIM', hp: 'H. pylori', sydney: 'Sydney', factores: 'factores de riesgo', bx: 'biopsias' };
  function notaUnaVez(h) {
    var t = L.TIPOS[h.tipo], por = {}, orden = [];
    t.campos.forEach(function (c) {
      if (!L.esUnaVez(h.tipo, c.k)) return;
      var due = L.duenoCampo(S.est, c.k, h.tipo); if (!due || due === h.id) return;
      var hd = S.est.hallazgos.filter(function (y) { return y.id === due; })[0], vs = hd.d[c.k], txt = '';
      if (c.t === 'chips') { var op = c.ops.filter(function (o) { return String(o[0]) === String(vs); })[0]; txt = op ? op[1] : ''; }
      else if (c.t === 'multi') txt = (vs || []).map(function (x) { var o = c.ops.filter(function (y) { return y[0] === x; })[0]; return o ? o[1] : x; }).join(', ');
      else txt = vs == null || vs === '' ? '' : String(vs) + (c.u ? ' ' + c.u : '');
      if (!por[hd.seg]) { por[hd.seg] = []; orden.push(hd.seg); }
      por[hd.seg].push({ n: NOMBRE_CORTO[c.k] || c.l, v: txt });
    });
    return orden.map(function (sg) {
      var l = por[sg], con = l.filter(function (x) { return x.v; }), sin = l.filter(function (x) { return !x.v; });
      return '<div class="una-vez"><b>Se marca una sola vez, en ' + esc(L.segNombre(sg).toLowerCase()) + ':</b> ' + (con.length ? con.map(function (x) { return esc(x.n) + ' <i>' + esc(x.v) + '</i>'; }).join(' · ') : esc(sin.map(function (x) { return x.n; }).join(', ')) + ' (todavía sin marcar)') + '</div>';
    }).join('');
  }
  /* «?» con su explicación: se abre al pasar el mouse (computadora) o al tocarlo (celular) */
  function coma(x) { return String(x).replace('.', ','); }
  function qAyuda(k, nombre) { var ab = S.ayudaVer && S.ayudaVer[k]; return ' <button type="button" tabindex="-1" class="q-ayuda' + (ab ? ' on' : '') + '" data-ayuda="' + k + '" aria-expanded="' + (ab ? 'true' : 'false') + '" title="Qué significa" aria-label="Qué significa ' + esc(nombre) + '">?</button>'; }
  function txtAyuda(k) { return '<small class="ayuda' + (S.ayudaVer && S.ayudaVer[k] ? ' ver' : '') + '">' + esc(AYUDA[k]) + '</small>'; }
  /* Unión GE: tres reparos desde la arcada dentaria (pedido de Claudio, 21-12) */
  function bloqueReparos() {
    var u = S.est.uge || {}, rp = S.ev.reparos || {};
    var num1 = function (k, l, ak) { return campo(esc(l) + ' (cm)' + qAyuda(ak, l), txtAyuda(ak) + '<input type="text" inputmode="decimal" autocomplete="off" data-k="uge.' + k + '" value="' + esc(u[k] == null ? '' : u[k]) + '" placeholder="cm">'); };
    var res = '';
    if (rp.hernia !== null && rp.hernia !== undefined) res += '<div class="rep-res' + (rp.hernia >= 2 ? ' si' : '') + '">' + (rp.hernia >= 2 ? '→ Hernia hiatal por deslizamiento de <b>' + coma(rp.hernia) + ' cm</b>' + (S.est.hallazgos.some(function (x) { return x.tipo === 'hernia'; }) ? ' (cargada abajo)' : '<br><button type="button" class="btn" data-add="hernia">Agregar Hernia hiatal</button>') : '→ Sin hernia hiatal (' + coma(rp.hernia) + ' cm entre la UGE y el pinzamiento)') + '</div>';
    if (rp.barrett !== null && rp.barrett !== undefined) res += '<div class="rep-res si">→ Línea Z <b>' + coma(rp.barrett) + ' cm</b> por encima de la UGE: sospecha de esófago de Barrett' + (S.est.hallazgos.some(function (x) { return x.tipo === 'barrett'; }) ? ' (cargado abajo)' : '<br><button type="button" class="btn" data-add="barrett">Agregar Esófago de Barrett</button>') + '</div>';
    else if (rp.z !== null && rp.uge !== null && rp.z !== undefined && !(rp.alertas || []).length) res += '<div class="rep-res">→ Línea Z coincidente con la UGE</div>';
    (rp.alertas || []).forEach(function (a) { if (!/Cargá «Esófago de Barrett»/.test(a.txt)) res += alertaHTML(a); });
    return '<div class="reparos"><div class="sec sec-sub">Distancias desde la arcada dentaria</div><div class="rep-grid">' + num1('z', 'Línea Z', 'rz') + num1('uge', 'Unión gastroesofágica', 'ruge') + num1('hiato', 'Pinzamiento diafragmático', 'rhiato') + '</div>' + res + '</div>';
  }
  /* la válvula de Hill se puede marcar en el Cardias o en la misma tarjeta de la hernia: es un solo dato (26-12: la tarjeta la pedía y no la ofrecía) */
  function hillActual() { var t = S.est.retro || {}, v = (S.est.hallazgos.filter(function (x) { return x.tipo === 'hernia' && x.d.hill; })[0] || { d: {} }).d; return t.hill || v.hill || ''; }
  function campoHill(req) {
    var v = hillActual();
    return campo('Válvula de Hill (en retrovisión)' + qAyuda('hill', 'Válvula de Hill'), txtAyuda('hill') + '<div class="chips">' + [['I', 'I'], ['II', 'II'], ['III', 'III'], ['IV', 'IV'], ['ne', 'No se pudo evaluar']].map(function (o) { return '<button type="button" class="chip' + (v === o[0] ? ' on' : '') + '" data-ck="retro.hill" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>', { req: req, falta: req && !v });
  }
  /* datos del Barrett medidos en E-BA */
  function cajaEba() {
    var b = S.est.eba;
    return '<div class="rep-res">' + (b ? 'Datos traídos de <b>E-BA</b> · N.º ' + esc(b.num) + (b.codigo ? ' · firmado' : ' · sin firmar') : '¿Lo cargaste en <b>E-BA</b>? Traé las medidas y no las escribas de nuevo.') + (S.est.firmado ? '' : '<br><button type="button" class="btn" data-eba="1">' + (b ? 'Volver a traer de E-BA' : 'Traer de E-BA') + '</button>') + '</div>';
  }
  var buscandoEba = false;
  function traerEba() {
    var e = S.est, dni = soloNum(e.paciente.dni); if (e.firmado || buscandoEba) return;
    if (!perfil()) { toast('Ingresá con tu cuenta para traer datos de E-BA.'); verNube(); return; }
    if (!dni) { toast('Completá primero el DNI en «1 · Paciente».'); return; }
    buscandoEba = true;
    LUMEN_NUBE.casosEba(dni).then(function (l) {
      if (S.est.id !== e.id) return;
      if (!l.length) { toast('No hay casos de E-BA guardados con ese DNI. En E-BA tocá «Guardar» y probá de nuevo.'); return; }
      dialogo('<h3>Casos de E-BA de este paciente</h3><p class="meta">Se trae el del mismo día que este informe (' + fechaLarga(e.paciente.fecha) + ').</p><div class="faltan-lista">' + l.map(function (x, i) { var hoy = x.fecha === e.paciente.fecha && x.lumen; return '<button type="button" class="btn falta-ir" data-ebai="' + i + '"' + (hoy ? '' : ' disabled') + '>' + fechaLarga(x.fecha) + ' · ' + esc(x.resumen) + (x.firmado ? ' · firmado' : ' · borrador') + (hoy ? ' →' : ' · es de otro día') + '</button>'; }).join('') + '</div><div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>', function (v) {
        v.addEventListener('click', function (ev) {
          var b = ev.target.closest('[data-ebai]'); if (!b) return; var x = l[+b.dataset.ebai], m = x.lumen, h = S.est.hallazgos.filter(function (y) { return y.tipo === 'barrett'; })[0]; v.remove(); if (!h) return;
          var dueno = function (k) { var id = L.duenoCampo(S.est, k, 'barrett'); return S.est.hallazgos.filter(function (y) { return y.id === id; })[0] || h; };
          ['C', 'M', 'disp', 'visible', 'seattle'].forEach(function (k) { if (m[k] !== '' && m[k] != null) dueno(k).d[k] = String(m[k]); });
          S.est.uge = S.est.uge || {}; ['z', 'uge', 'hiato'].forEach(function (k) { if (m[k] !== '' && m[k] != null) S.est.uge[k] = String(m[k]); });
          S.est.eba = { num: x.num || '', codigo: x.codigo || '', clave: x.clave, fecha: x.fecha };
          sincronizarReparos(); cambio(); LUMEN_FIRMA.registrar(S.est.id, 'Datos traídos de E-BA', x.clave, quienAud()); toast('Medidas del Barrett traídas de E-BA. Revisalas.');
        });
      });
    }, function () { toast('No se pudo leer E-BA. Revisá internet y probá de nuevo.'); }).then(function () { buscandoEba = false; });
  }
  document.addEventListener('click', function (x) { if (x.target.closest('[data-eba]')) traerEba(); });
  /* Cardias: lo que se mira en retrovisión */
  function bloqueRetro() {
    var t = S.est.retro || {}, vieja = (S.est.hallazgos.filter(function (x) { return x.tipo === 'hernia' && x.d.hill; })[0] || { d: {} }).d;
    var cam = t.cameron || vieja.cameron || '';
    var chips = function (k, val, ops) { return '<div class="chips">' + ops.map(function (o) { return '<button type="button" class="chip' + (val === o[0] ? ' on' : '') + '" data-ck="retro.' + k + '" data-v="' + o[0] + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>'; };
    var hayH = S.est.hallazgos.some(function (x) { return x.tipo === 'hernia'; });
    return '<div class="reparos"><div class="sec sec-sub">En retrovisión</div>' +
      campoHill(hayH) +
      campo('Erosiones de Cameron' + qAyuda('cameron', 'Erosiones de Cameron'), txtAyuda('cameron') + chips('cameron', cam, [['no', 'No'], ['si', 'Sí']])) + '</div>';
  }

  function campoHallazgo(h, c) {
    if (h.tipo === 'hernia' && c.k === 'cm' && S.ev.reparos && S.ev.reparos.hernia !== null && S.ev.reparos.hernia !== undefined) return campo('Longitud axial', '<div class="rep-res">' + coma(S.ev.reparos.hernia) + ' cm · calculada de las distancias de la Unión GE (UGE a ' + coma(S.ev.reparos.uge) + ' cm, pinzamiento a ' + coma(S.ev.reparos.hiato) + ' cm)</div>');
    if (L.esUnaVez(h.tipo, c.k) && L.duenoCampo(S.est, c.k, h.tipo) !== h.id) return ''; /* va en el renglón «se marcan una sola vez» */
    if (h.tipo === 'ulcera' && (c.k === 'bxn' || c.k === 'sosp') && L.ESTOMAGO.indexOf(h.seg) < 0) return ''; /* la BSG 2026 habla de la úlcera gástrica */
    if (h.tipo === 'ulcera' && c.k === 'bxn' && h.d.bx !== 'si') return '';
    if (!L.campoCorresponde(h, c.k)) return '';
    var v = h.d[c.k], vacio = v === undefined || v === '' || (Array.isArray(v) && !v.length), rq = L.esReq(h, c, S.est), fa = rq && vacio;
    var inner;
    if (c.t === 'chips') inner = '<div class="chips">' + c.ops.map(function (o) { return '<button type="button" class="chip' + (String(v) === String(o[0]) ? ' on' : '') + (c.k === 'paris' && PARIS_SVG[o[0]] ? ' chip-paris' : '') + '" data-h="' + h.id + '" data-c="' + c.k + '" data-v="' + esc(o[0]) + '">' + (c.k === 'paris' && PARIS_SVG[o[0]] ? PARIS_SVG[o[0]] : '') + esc(o[1]) + '</button>'; }).join('') + '</div>';
    else if (c.t === 'multi') inner = '<div class="chips">' + c.ops.map(function (o) { var on = (v || []).indexOf(o[0]) >= 0; return '<button type="button" class="chip multi' + (on ? ' on' : '') + '" data-h="' + h.id + '" data-c="' + c.k + '" data-m="1" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>'; }).join('') + '</div>';
    else if (c.t === 'num') inner = '<input type="text" inputmode="decimal" autocomplete="off" data-num="1" data-h="' + h.id + '" data-c="' + c.k + '" value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(c.u || '') + '">';
    else inner = '<textarea data-h="' + h.id + '" data-c="' + c.k + '">' + esc(v || '') + '</textarea>';
    var et = esc(c.l) + (c.u && c.t === 'num' ? ' (' + esc(c.u) + ')' : '');
    var ak = AYUDA[h.tipo + '_' + c.k] ? h.tipo + '_' + c.k : c.k;
    if (AYUDA[ak]) { et += qAyuda(ak, c.l); inner = txtAyuda(ak) + inner; }
    var bloque = campo(et, inner, { req: rq, falta: fa });
    if (c.k === 'histo') bloque = '<div class="futuro"><div class="futuro-t">Para completar más adelante · no forma parte de este informe</div><p>Se carga cuando llega la biopsia. Hoy se informa la impresión óptica.' + (S.est.firmado ? '' : ' Si el informe ya está firmado, se carga con «Modificar informe».') + '</p>' + bloque + '</div>';
    return (c.sec ? '<div class="sec sec-sub">' + esc(c.sec) + '</div>' : '') + bloque;
  }

  /* con las distancias la app calcula sola: si hay hernia (≥ 2 cm) la agrega en la Unión GE; si la agregó ella y ya no hay, la saca.
     Si ya hay Barrett cargado sin Praga M, le pone la distancia entre la UGE y la línea Z. */
  /* vuelve a pintar después de que el cursor pasó a la casilla siguiente (Tab) y lo deja ahí */
  function repintarConFoco() { setTimeout(function () { var ae = document.activeElement, sel = ae && ae.dataset ? (ae.dataset.k ? '[data-k="' + ae.dataset.k + '"]' : ae.dataset.h && ae.dataset.c ? '[data-h="' + ae.dataset.h + '"][data-c="' + ae.dataset.c + '"]' : '') : '', pos = sel ? ae.selectionStart : null; cambio(); if (sel) { var nx = document.querySelector(sel); if (nx) { nx.focus(); try { nx.setSelectionRange(pos, pos); } catch (er) { } } } }, 0); }
  function sincronizarReparos() {
    var rp = L.reparos(S.est), hs = S.est.hallazgos;
    var her = hs.filter(function (x) { return x.tipo === 'hernia'; });
    if (rp.hernia !== null && rp.hernia >= 2 && !her.length) { hs.push({ id: uid(), tipo: 'hernia', seg: 'uge', d: {}, auto: 1 }); delete S.est.vistos.uge; toast('Se agregó «Hernia hiatal» de ' + coma(rp.hernia) + ' cm, calculada de las distancias.'); }
    else if ((rp.hernia === null || rp.hernia < 2) && her.length === 1 && her[0].auto && !Object.keys(her[0].d).some(function (k) { return her[0].d[k] !== '' && her[0].d[k] != null; })) { S.est.hallazgos = hs.filter(function (x) { return x !== her[0]; }); toast('Se quitó la hernia: con estas distancias no hay (menos de 2 cm).'); }
    if (rp.barrett !== null) hs.filter(function (x) { return x.tipo === 'barrett' && (x.d.M === undefined || x.d.M === ''); }).forEach(function (x) { x.d.M = String(rp.barrett); });
    /* con las distancias cargadas, la Unión GE ya está evaluada */
    if ((rp.z !== null || rp.uge !== null || rp.hiato !== null) && !S.est.hallazgos.some(function (x) { return x.seg === 'uge'; })) S.est.vistos.uge = 1;
  }

  function edSegmento() {
    var segs = L.SEG[S.est.tipo];
    if (!S.seg || !segs.some(function (s) { return s.id === S.seg; })) { var pend = S.ev.sinVer[0]; S.seg = pend ? pend.id : segs[0].id; }
    var s = segs.filter(function (x) { return x.id === S.seg; })[0], idx = segs.indexOf(s);
    var hs = S.est.hallazgos.filter(function (h) { return h.seg === s.id; });
    var normal = !!S.est.vistos[s.id] && !hs.length;
    var h = '<div class="segcab"><div><div class="sub" style="font-size:12px;color:var(--gris)">' + esc(s.g) + ' · estación ' + (idx + 1) + ' de ' + segs.length + '</div><h3>' + esc(s.n) + (AYUDA['seg_' + s.id] ? qAyuda('seg_' + s.id, s.n) : '') + '</h3>' + (AYUDA['seg_' + s.id] ? txtAyuda('seg_' + s.id) : '') + '</div><span class="esp"></span>' +
      '<div class="interr"><button data-normal="1" class="' + (normal ? 'on' : '') + '">Normal</button>' + (s.id === 'ileon' ? '<button data-nocan="1" class="' + (S.ev.ileonNoCanulado ? 'on' : '') + '" title="El íleon no se canuló: la estación queda fuera del recorrido y no se pide para firmar">No canulado</button>' : '') + '</div></div>';
    if (S.est.tipo === 'eda' && s.id === 'uge') h += bloqueReparos();
    if (S.est.tipo === 'eda' && s.id === 'cardias') h += bloqueRetro();
    if (normal) h += '<p class="meta" style="color:var(--tinta2)">Se informará: «' + esc((S.ev.textoNormal || {})[s.id] || NORMAL[s.id]) + '»</p>';
    if (s.id === 'ileon' && S.ev.ileonNoCanulado) h += '<p class="meta" style="color:var(--tinta2)">Se informará: «Íleon terminal no canulado». La estación no cuenta para el 100 %: podés firmar igual.</p>';
    h += '<div id="prevSeg">' + htmlPrevSeg(s.id) + '</div>';
    hs.forEach(function (x) {
      var r = S.ev.hallazgos.filter(function (y) { return y.id === x.id; })[0] || {}, t = L.TIPOS[x.tipo];
      h += '<div class="tarjeta n' + (r.incompleto ? '' : r.nivel) + '" data-hid="' + x.id + '"><header><b>' + esc(t.n) + '</b>' + (r.espera ? '<span class="sello">Se completa allá</span>' : r.incompleto ? '<span class="sello">Faltan ' + r.incompleto.length + '</span>' : '<span class="sello ok">' + esc(L.nivelP(S.est)[Math.max(r.nivel, r.grupo || 0)][0]) + '</span>') + '<button class="btn chico peligro" data-borrar="' + x.id + '">Quitar</button></header>' +
        (x.imp && !S.est.firmado ? '<div class="imp-frase"><span>Importado</span>«' + esc(x.frase || '') + '»</div>' : '') +
        (r.continua ? '<p class="meta" style="margin:4px 0 2px">Es el mismo cuadro que ya cargaste en <b>' + esc(L.segNombre((S.est.hallazgos.filter(function (y) { return y.id === r.continua; })[0] || {}).seg).toLowerCase()) + '</b>: esta región queda marcada como parte de él y los datos se completan allá.</p>' : (x.tipo === 'barrett' ? cajaEba() : '') + notaUnaVez(x) + t.campos.map(function (c) { return campoHallazgo(x, c); }).join('') + (x.tipo === 'hernia' && s.id !== 'cardias' ? campoHill(true) : '')) +
        (!r.incompleto && r.titulo ? '<div class="meta" style="font-size:13px;color:var(--tinta2);border-top:1px solid var(--linea);padding-top:8px">→ ' + esc(r.dx || r.titulo) + (r.seguimiento ? '<br>→ ' + esc(r.seguimiento) : '') + '</div>' : '') +
        (!r.incompleto ? (r.alertas || []).map(alertaHTML).join('') : '');
      h += '</div>';
    });
    var tipos = L.tiposPara(S.est.tipo, s.id);
    h += '<div class="sec">' + (hs.length ? 'Agregar otro hallazgo' : 'Agregar hallazgo') + '</div><button type="button" class="bq-abrir" data-buscar="1"><span aria-hidden="true">⌕</span> Buscar hallazgo o estación <kbd>' + TECLA_K + '</kbd></button><div class="catalogo">' + tipos.map(function (k) { var t = L.TIPOS[k]; return '<button data-add="' + k + '">' + esc(t.n) + (t.simple && !t.campos.some(function (c) { return c.req; }) ? '<small>Un toque</small>' : '') + '</button>'; }).join('') + '</div>';
    var sig = segs[idx + 1];
    h += '<p style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' + (idx > 0 ? '<button class="btn" data-irseg="' + segs[idx - 1].id + '">← ' + esc(segs[idx - 1].c) + '</button>' : '') + (sig ? '<button class="btn prim" data-irseg="' + sig.id + '" data-marcar="' + (hs.length ? '' : s.id) + '">' + (hs.length || normal ? 'Seguir: ' : 'Normal y seguir: ') + esc(sig.c) + ' →</button>' : '<button class="btn prim" data-ir="cierre" data-marcar="' + (hs.length ? '' : s.id) + '">Terminar recorrido →</button>') + '</p>' +
      '<p class="atajos-pista">Con el teclado: <kbd>N</kbd> ' + (hs.length || normal ? 'seguir' : 'normal y seguir') + ' · <kbd>←</kbd> <kbd>→</kbd> estaciones' + (S.est.tipo === 'eda' && s.id === 'cardias' ? ' · <kbd>1</kbd>–<kbd>4</kbd> Hill' : '') + ' · <kbd>' + TECLA_K + '</kbd> buscar <button type="button" class="btn chico" data-atajos="1">Ver atajos</button></p>';
    return h;
  }

  function edCierre() {
    var c = S.est.cierre, h = '';
    if (S.est.tipo === 'vcc') {
      h += '<div class="sec">Cómo calcular la próxima colonoscopía</div>' +
        '<div class="ajuste"><b>1. Tabla que se usa después de sacar pólipos</b><p>Define en cuánto tiempo repetir la colonoscopía según cuántos pólipos, de qué tamaño y de qué tipo. <b>Al elegir la guía, los intervalos se calculan solos.</b></p>' + chipsK('guia', S.est.guia, [['esge', 'Europea · ESGE 2020'], ['us', 'Norteamericana · USMSTF 2020']]) +
        '<small>' + (S.est.guia === 'us' ? 'Escalonada: 1-2 adenomas chicos → 7-10 años; 3-4 → 3-5 años; serrados chicos → 5-10 años.' : 'Simple: alto riesgo → 3 años; bajo riesgo → vuelve al rastreo común.') + '</small></div>' +
        '<div class="ajuste"><b>2. Cuándo repetir si salió normal o de bajo riesgo</b><p>Es opcional y no depende de la guía: las dos dicen 10 años para la colonoscopía normal. Solo cambia la normal y la de bajo riesgo (con USMSTF, solo la normal o con hiperplásicos chicos); los de alto riesgo (3 años, 1 año, 6 meses) no se tocan.</p>' + chipsK('rastreoMeses', S.est.rastreoMeses, [[120, 'A los 10 años (lo que dice la guía)'], [60, 'A los 5 años (criterio de la unidad)']]) + '</div>';
    }
    h += '<div class="grilla" style="margin-top:12px">' + campo('Institución / servicio (encabezado)', inp('cierre.institucion', c.institucion != null ? c.institucion : AJ.institucion), { ancho: 1 }) + '</div>' +
      (S.est.firmado ? '' : filaTextos()) + '<div class="sec">Agregados del endoscopista</div><div class="grilla">' +
      campo('Conclusión adicional (opcional)', '<textarea data-k="cierre.conclusion">' + esc(c.conclusion || '') + '</textarea>', { ancho: 1 }) +
      campo('Indicaciones adicionales (opcional)', '<textarea data-k="cierre.indicaciones">' + esc(c.indicaciones || '') + '</textarea>', { ancho: 1 }) +
      campo('Desarrollo del informe · descripción del endoscopista (opcional, sale en el PDF del médico)', '<textarea data-k="cierre.desarrollo" rows="6">' + esc(c.desarrollo || '') + '</textarea>' + (S.est.importado && S.est.importado.ia ? '<small class="meta">Corregido por la ' + esc(S.est.importado.ia) + '. Podés editarlo.</small>' : ''), { ancho: 1 }) +
      campo('Complicaciones', chipsK('cierre.compl', c.compl, [['no', 'Ninguna'], ['sang', 'Sangrado'], ['perf', 'Perforación'], ['sed', 'Relacionada con sedación'], ['otra', 'Otra']])) +
      (c.compl && c.compl !== 'no' ? campo('Detalle de la complicación', inp('cierre.complTxt', c.complTxt), { ancho: 1 }) : '') +
      '</div>' + bloqueControl() + (S.est.firmado ? '<div class="suelto">' + cajaAP() + '</div>' : cajaAP()) + '<div class="sec">Imágenes (' + (S.est.fotos || []).length + '/' + MAX_FOTOS + ')</div>' +
      '<div class="fotos">' + (S.est.fotos || []).map(function (f, i) { var m = (S.est.marcas || [])[i], n = m && m.f ? m.f.length : 0; return '<div style="position:relative">' + LUMEN_PDF.fotoConMarcas(f, m, 'slice', 'Imagen ' + (i + 1)) + (S.est.firmado ? '' : '<button class="btn chico peligro" style="position:absolute;top:4px;right:4px" data-foto="' + i + '" aria-label="Quitar la imagen ' + (i + 1) + '">✕</button><button type="button" class="btn chico foto-marcar" data-fmarcar="' + i + '" aria-label="Marcar sobre la imagen ' + (i + 1) + '">✎ ' + (n ? 'Marcas (' + n + ')' : 'Marcar') + '</button>') + '</div>'; }).join('') + '</div>' +
      ((S.est.fotos || []).length && S.est.firmado ? '<p class="meta" style="margin:6px 0 0">El informe está firmado: para marcar las fotos tocá «Modificar» (arriba), escribí el motivo y aparece «✎ Marcar» en cada foto.</p>' : '') +
      ((S.est.fotos || []).length && !S.est.firmado ? '<p class="meta" style="margin:6px 0 0">Con «✎ Marcar» señalás la lesión con una flecha o un círculo, o la medís con una regla; las marcas salen en el PDF y la foto original no se toca.</p>' : '') +
      '<p><label class="btn">Agregar imágenes<input type="file" accept="image/*" multiple id="fFotos" style="display:none"></label></p>' +
      cajaOrden() + cajaAdjunto() + '<div class="sec">Firma</div><div class="grilla">' + campo('Matrícula', inp('cierre.matricula', c.matricula)) + campo('Especialidad', inp('cierre.especialidad', c.especialidad || 'Gastroenterología / Endoscopía digestiva')) + '</div>' +
      (c.firma ? '<p><img src="' + c.firma + '" style="height:70px;border:1px solid var(--linea);border-radius:8px;background:#fff"> <button class="btn chico" data-firma="borrar">Cambiar firma</button></p><p class="pie-firma"><b>' + esc(firmante(S.est) || 'Falta el nombre del endoscopista') + '</b>' + (function () { var m = (!S.est.firmado && perfil() && perfil().matricula) || c.matricula; return m ? ' · M.P. ' + esc(m) : ''; })() + '</p>' + (S.est.firmado ? '' : '<p class="meta">La imagen es solo el dibujo de tu firma. El <b>código y el QR de autenticidad</b> se generan cuando tocás <b>«Firmar informe»</b> (arriba a la derecha).</p>') :
        '<canvas class="lienzo" id="lienzo"></canvas><p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn chico" data-firma="limpiar">Limpiar</button><button class="btn chico prim" data-firma="usar">Usar esta firma</button><button class="btn chico" data-firma="guardar">Usar y recordar como mi firma</button><label class="btn chico">Subir imagen de mi firma<input type="file" accept="image/*" id="fFirma" style="display:none"></label>' + (miFirma() ? '<button class="btn chico" data-firma="mia">Usar mi firma guardada</button>' : '') + '</p>') +
      '<div class="aviso-ia">' + (perfil() ? 'Firmás como <b>' + esc(perfil().nombre || perfil().email) + '</b> (' + esc(perfil().email) + '). Lo firmado se guarda en este equipo y en la base de la Unidad.' : 'Sin cuenta: los datos quedan solo en este equipo. Entrá con «☁ Ingresar» para guardarlos en la base de la Unidad.') + '</div>';
    return h;
  }

  /* con base de la Unidad: sin cuenta no se escribe (salvo los ejemplos) */
  var nubeLista = false;
  function sinCuenta() { return typeof LUMEN_NUBE !== 'undefined' && LUMEN_NUBE.hayConfig() && !perfil() && !esEjemplo(S.est) && !S.est.firmado; }
  function pantallaIngreso() {
    return nubeLista ? '<div class="ingreso-req"><div class="ir-led"></div><h3>Ingresá para escribir un informe</h3><p>Los informes de la Unidad se escriben con la cuenta de cada endoscopista: así quedan firmados a su nombre y guardados en la base.</p><p><button class="btn prim" data-ingreso="entrar">Ingresar</button> <button class="btn" data-ingreso="ejemplos">Ver ejemplos para practicar</button></p><p class="meta">Los ejemplos se pueden usar sin cuenta: no se guardan ni se suben.</p></div>'
      : '<div class="ingreso-req"><p class="meta">Comprobando tu cuenta…</p></div>';
  }
  function pintarEditor() {
    if (sinCuenta()) { $$('#pesEditor button').forEach(function (b) { b.classList.toggle('on', false); }); $('#editor').innerHTML = pantallaIngreso(); return; }
    $$('#pesEditor button').forEach(function (b) { b.classList.toggle('on', b.dataset.p === S.pes); });
    var f = { paciente: edPaciente, calidad: edCalidad, segmento: edSegmento, cierre: edCierre }[S.pes];
    $('#editor').innerHTML = (S.est.firmado ? '<div class="candado"><span>🔒</span><div><b>' + (S.historico ? 'Versión anterior (reemplazada)' : 'Informe firmado y bloqueado') + '</b><small>' + (S.historico ? 'Se conserva tal como se firmó.' : 'Para cambiar algo tocá «Modificar informe» y escribí el motivo.') + '</small></div>' + (S.historico ? '' : '<button class="btn chico" data-modif="1">Modificar</button>') + '</div>' : '') + (S.est.importado && !S.est.firmado ? tarjetaImportado() : '') + '<div class="' + (S.est.firmado ? 'bloq' : '') + '">' + f() + '</div>';
    if (S.pes === 'cierre') prepararLienzo();
    animarEditor();
  }
  /* animaciones cortas (idea de auto-animate): la tarjeta nueva entra, la quitada se va y el cambio de estación se nota */
  var ANIM = { clave: null, ids: null };
  function sinMovimiento() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function animarEditor() {
    var ed = $('#editor'), cards = $$('#editor .tarjeta[data-hid]'), ids = cards.map(function (c) { return c.dataset.hid; });
    var clave = S.est.id + '|' + S.pes + '|' + (S.pes === 'segmento' ? S.seg : '');
    if (!sinMovimiento() && ANIM.ids) {
      if (ANIM.clave === clave || ANIM.nuevo) cards.forEach(function (c) { if (ANIM.ids.indexOf(c.dataset.hid) < 0 || c.dataset.hid === ANIM.nuevo) c.classList.add('entra'); });
      else if (ANIM.clave && ANIM.clave.split('|')[0] === S.est.id) { ed.classList.remove('cambia'); void ed.offsetWidth; ed.classList.add('cambia'); }
    }
    ANIM.clave = clave; ANIM.ids = ids; ANIM.nuevo = null;
  }
  function agregarHallazgo(k, seg) {
    var id = uid();
    S.seg = seg; S.pes = 'segmento';
    ANIM.nuevo = id; S.est.hallazgos.push({ id: id, tipo: k, seg: seg, d: {} }); if (k === 'barrett' || k === 'hernia') sincronizarReparos(); delete S.est.vistos[seg]; if (seg === 'ileon') S.est.calidad.ileon = 'si';
    cambio(); return id;
  }

  /* ---------- atajos de teclado y buscador rápido (ideas de hotkeys-js y cmdk) ---------- */
  var ES_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
  var TECLA_K = ES_MAC ? '⌘K' : 'Ctrl+K';
  function sinTilde(x) { return String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function verAtajos() {
    if (document.querySelector('.velo.rapido')) return;
    var f = function (k, t) { return '<tr><td>' + k + '</td><td>' + t + '</td></tr>'; };
    var v = dialogo('<h3>Atajos de teclado</h3><table class="atajos-tabla">' +
      f('<kbd>N</kbd>', 'Normal y seguir a la próxima estación (si ya tiene hallazgos, solo sigue)') +
      f('<kbd>→</kbd> <kbd>←</kbd>', 'Estación siguiente o anterior, sin marcar nada') +
      f('<kbd>1</kbd> a <kbd>4</kbd>', 'Válvula de Hill I a IV (en Cardias, VEDA)') +
      f('<kbd>' + TECLA_K + '</kbd> o <kbd>/</kbd>', 'Buscar un hallazgo o una estación y agregarlo') +
      f('<kbd>?</kbd>', 'Esta ayuda') + f('<kbd>Esc</kbd>', 'Cerrar el buscador o esta ayuda') +
      '</table><p class="meta">Mientras escribís en una casilla, las letras van a la casilla: los atajos no actúan (salvo ' + TECLA_K + ').</p><p style="text-align:right"><button class="btn" data-cerrar="1">Cerrar</button></p>');
    v.classList.add('rapido');
  }
  function opcionesBuscador() {
    var segs = L.SEG[S.est.tipo], cur = S.pes === 'segmento' ? S.seg : null, ops = [];
    var orden = segs.filter(function (x) { return x.id === cur; }).concat(segs.filter(function (x) { return x.id !== cur; }));
    orden.forEach(function (sg) { L.tiposPara(S.est.tipo, sg.id).forEach(function (k) { var t = L.TIPOS[k]; ops.push({ a: 'add', k: k, seg: sg.id, n: t.n, sub: (sg.id === cur ? 'Agregar acá · ' : 'Agregar en ') + sg.n, aqui: sg.id === cur, txt: sinTilde(t.n + ' ' + sg.n + ' ' + sg.c) }); }); });
    segs.forEach(function (sg) { ops.push({ a: 'ir', seg: sg.id, n: sg.n, sub: 'Ir a la estación', txt: sinTilde(sg.n + ' ' + sg.c + ' ' + sg.g + ' estacion') }); });
    [['paciente', '1 · Paciente'], ['calidad', '2 · Calidad'], ['cierre', '4 · Cierre y firma']].forEach(function (p) { ops.push({ a: 'pes', pes: p[0], n: p[1], sub: 'Ir a la solapa', txt: sinTilde(p[1] + ' solapa firma') }); });
    return ops;
  }
  function buscarOps(q) {
    var ops = opcionesBuscador(), pal = sinTilde(q).split(/\s+/).filter(Boolean);
    if (!pal.length) return ops.filter(function (o) { return o.aqui; }).concat(ops.filter(function (o) { return o.a === 'ir'; })).slice(0, 8);
    var r = ops.filter(function (o) { return pal.every(function (w) { return o.txt.indexOf(w) >= 0; }); });
    r.forEach(function (o, i) { var nom = sinTilde(o.n); o.p = (nom.indexOf(pal[0]) === 0 || nom.indexOf(' ' + pal[0]) >= 0 ? 0 : 2) + (o.aqui ? 0 : 1) + (o.a === 'add' ? 0 : (nom.indexOf(pal[0]) >= 0 ? 0 : 3)) + i / 1000; });
    return r.sort(function (a, b) { return a.p - b.p; }).slice(0, 8);
  }
  function abrirBuscador() {
    if (document.querySelector('.velo.rapido')) return;
    var v = dialogo('<div class="bq"><input id="bqTxt" type="search" autocomplete="off" spellcheck="false" placeholder="Buscar hallazgo o estación (ej.: barrett, antro pólipo)" aria-label="Buscar hallazgo o estación"><div class="bq-lista" id="bqLista" role="listbox"></div><p class="meta bq-pie">↑ ↓ elegir · Enter agregar o ir · Esc cerrar</p></div>');
    v.classList.add('rapido');
    var inp = v.querySelector('#bqTxt'), lista = v.querySelector('#bqLista'), res = [], sel = 0;
    function pintar() {
      res = buscarOps(inp.value); if (sel >= res.length) sel = 0;
      lista.innerHTML = res.length ? res.map(function (o, i) { return '<button type="button" class="bq-op' + (i === sel ? ' sel' : '') + '" role="option" aria-selected="' + (i === sel) + '" data-bq="' + i + '"><span class="bq-ic">' + (o.a === 'add' ? '+' : '→') + '</span><span><b>' + esc(o.n) + '</b><small>' + esc(o.sub) + '</small></span></button>'; }).join('')
        : '<p class="meta" style="padding:8px">No hay nada con «' + esc(inp.value) + '». Probá con otra palabra (por ejemplo: úlcera, pólipo, hernia).</p>';
    }
    function elegir(i) {
      var o = res[i]; if (!o) return; v.remove();
      if (o.a === 'add') { var id = agregarHallazgo(o.k, o.seg); irMovil('colEditor'); var c = document.querySelector('#editor .tarjeta[data-hid="' + id + '"]'); if (c) { var bar = $('.barra'), arriba = bar && getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0; window.scrollTo({ top: Math.max(0, c.getBoundingClientRect().top + window.scrollY - arriba - 12), behavior: sinMovimiento() ? 'auto' : 'smooth' }); toast(L.TIPOS[o.k].n + ' agregado en ' + L.segNombre(o.seg) + '.'); } }
      else if (o.a === 'ir') { S.seg = o.seg; S.pes = 'segmento'; pintarLinea(); pintarEditor(); irMovil('colEditor'); window.scrollTo({ top: 0 }); }
      else { S.pes = o.pes; pintarEditor(); irMovil('colEditor'); window.scrollTo({ top: 0 }); }
    }
    inp.addEventListener('input', function () { sel = 0; pintar(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, res.length - 1); pintar(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); pintar(); }
      else if (e.key === 'Enter') { e.preventDefault(); elegir(sel); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); v.remove(); }
    });
    v.addEventListener('click', function (e) { var b = e.target.closest('[data-bq]'); if (b) { e.stopPropagation(); elegir(+b.dataset.bq); } });
    pintar(); inp.focus();
  }
  function escribiendo(el) { return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable); }
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); abrirBuscador(); return; }
    if (e.key === 'Escape') { var vr = document.querySelector('.velo.rapido'); if (vr) { vr.remove(); e.preventDefault(); } return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || e.repeat) return;
    if (escribiendo(document.activeElement) || document.querySelector('.velo') || !$('#editor')) return;
    var k = e.key;
    if (k === '/') { e.preventDefault(); abrirBuscador(); return; }
    if (k === '?') { e.preventDefault(); verAtajos(); return; }
    if (S.pes !== 'segmento' || sinCuenta()) return;
    var segs = L.SEG[S.est.tipo], i = segs.map(function (x) { return x.id; }).indexOf(S.seg);
    if (k === 'n' || k === 'N') { var b = $('#editor .btn.prim[data-marcar]'); if (b) { e.preventDefault(); b.click(); } return; }
    if ((k === 'ArrowRight' || k === 'ArrowLeft') && i >= 0) { var j = i + (k === 'ArrowRight' ? 1 : -1); if (segs[j]) { e.preventDefault(); S.seg = segs[j].id; pintarLinea(); pintarEditor(); window.scrollTo({ top: 0 }); } return; }
    if (/^[1-4]$/.test(k) && S.est.tipo === 'eda' && S.seg === 'cardias') { var ch = $$('#editor [data-ck="retro.hill"]').filter(function (x) { return x.textContent.trim() === ['I', 'II', 'III', 'IV'][+k - 1]; })[0]; if (ch) { e.preventDefault(); ch.click(); } }
  });

  /* ---------- informe médico ---------- */
  function alertaHTML(a) { var ic = { err: '!', warn: '!', info: 'i' }[a.tipo]; return '<div class="alert ' + a.tipo + '"><span class="ic">' + ic + '</span><div>' + esc(a.txt) + (a.donde ? '<small>' + esc(a.donde) + (a.n > 1 ? ' · en ' + a.n + ' hallazgos' : '') + '</small>' : '') + '</div></div>'; }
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

  /* un solo lugar para cambiar todo lo que la app escribió sola */
  function filaTextos() {
    if (S.historico) return '';
    var n = S.ev.editables.filter(function (x) { return x.cambio; }).length;
    return '<div class="tx-fila no-imp"><button type="button" class="btn" data-textos="1">✎ Editar los textos</button><span class="meta">' + (n ? (n > 1 ? n + ' textos cambiados por vos.' : '1 texto cambiado por vos.') : 'Todo lo que escribió la app se puede cambiar.') + '</span></div>';
  }
  function editarTextos() {
    if (sinCuenta()) { cambio(); return; }
    if (S.est.firmado) { toast('El informe está firmado. Tocá «Modificar», escribí el motivo y después cambiá los textos.'); return; }
    var fs = S.ev.editables, gs = []; fs.forEach(function (x) { if (gs.indexOf(x.g) < 0) gs.push(x.g); });
    var ab = Math.max(0, gs.indexOf((fs.filter(function (x) { return x.viejo; })[0] || {}).g));
    var v = dialogo('<h3>Editar los textos</h3><p class="meta">Lo que cambies sale en el informe, en la hoja del paciente y en METRIA. Los tamaños, clasificaciones y fechas se cambian en su lugar de siempre.</p>' + gs.map(function (g, i) {
      var l = fs.filter(function (x) { return x.g === g; }), c = l.filter(function (x) { return x.cambio; }).length;
      return '<details class="tx-g"' + (i === ab ? ' open' : '') + '><summary><b>' + esc(g) + '</b><small>' + (c ? c + (c > 1 ? ' cambiados' : ' cambiado') : '') + '</small></summary>' + l.map(function (x) { var k = fs.indexOf(x);
        return '<div class="tx-c" data-tx="' + k + '"><div class="tx-cab"><label for="tx' + k + '">' + esc(x.l) + (x.lista ? ' <i>(un renglón por punto)</i>' : '') + '</label><button type="button" class="btn chico" data-txauto="' + k + '">Volver al de la app</button></div>' + (x.viejo ? '<p class="tx-viejo">Cambiaron los datos. Ahora la app diría: «' + esc(x.auto.replace(/\n/g, ' · ') || 'nada') + '»</p>' : '') + '<textarea id="tx' + k + '">' + esc(x.valor) + '</textarea></div>'; }).join('') + '</details>';
    }).join('') + '<div class="pie tx-pie"><span class="meta" aria-live="polite"></span><button type="button" class="btn" data-txno="1">Cancelar</button><button type="button" class="btn prim" data-txsi="1">Guardar los cambios</button></div>');
    v.querySelector('.dialogo').classList.add('tx');
    var si = v.querySelector('[data-txsi]'), dice = v.querySelector('.tx-pie .meta');
    function limpio(x, t) { return x.lista ? t.split('\n').map(function (r) { return r.trim(); }).filter(Boolean).join('\n') : t.trim(); }
    function valor(k) { return limpio(fs[k], v.querySelector('#tx' + k).value); }
    function alto(t) { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = Math.min(320, t.scrollHeight + 2) + 'px'; }
    function hay() { return fs.some(function (x, k) { return valor(k) !== limpio(x, x.valor); }); }
    function ver() {
      var vacio = null, viejo = fs.some(function (x) { return x.viejo; });
      fs.forEach(function (x, k) { var t = valor(k); if (!t && x.auto && !x.vacio && !vacio) vacio = x; v.querySelector('[data-txauto="' + k + '"]').hidden = t === limpio(x, x.auto); });
      si.disabled = !!vacio || !(hay() || viejo); si.textContent = viejo && !hay() ? 'Están bien así' : 'Guardar los cambios';
      dice.textContent = vacio ? '«' + vacio.l + '» no puede quedar vacío.' : si.disabled ? 'Todavía no cambiaste nada.' : '';
    }
    function cerrar() { if (!hay() || confirm('¿Salir sin guardar lo que cambiaste?')) v.remove(); }
    v.addEventListener('input', function (e) { if (e.target.id) alto(e.target); ver(); });
    v.querySelectorAll('details').forEach(function (d) { d.addEventListener('toggle', function () { d.querySelectorAll('textarea').forEach(alto); }); });
    v.addEventListener('click', function (e) {
      if (e.target === v) { e.stopPropagation(); cerrar(); return; }
      var b = e.target.closest('button'); if (!b) return; e.stopPropagation();
      if (b.dataset.txno) return cerrar();
      if (b.dataset.txauto) { var t = v.querySelector('#tx' + b.dataset.txauto); t.value = fs[+b.dataset.txauto].auto; alto(t); ver(); t.focus(); return; }
      if (b.dataset.txsi && !b.disabled) {
        b.disabled = true;
        var tx = {}, n = 0;
        fs.forEach(function (x, k) { var t = valor(k), igual = t === limpio(x, x.valor); if (igual) t = x.valor; if (t === limpio(x, x.auto) || t === x.auto) return; n++; x.k.forEach(function (c) { tx[c] = { t: t, b: x.auto, c: igual && x.cuando ? x.cuando : Date.now() }; }); });
        if (n) S.est.textos = tx; else delete S.est.textos;
        LUMEN_FIRMA.registrar(S.est.id, 'Textos del informe editados', n + ' texto(s) distinto(s) de los de la app', quienAud());
        v.remove(); cambio(); toast(n ? 'Guardado: así salen en el informe.' : 'Quedaron los textos de la app.');
      }
    }, true);
    v.querySelectorAll('textarea').forEach(alto); ver();
  }
  function infMedico() {
    var e = S.est, p = e.paciente, ev = S.ev, vcc = e.tipo === 'vcc', q = e.calidad;
    var h = filaTextos() + '<div class="hoja"><div class="meta">' + esc(e.cierre.institucion != null ? e.cierre.institucion : AJ.institucion) + '</div>' +
      '<h1>' + (vcc ? 'Informe de videocolonoscopía' : 'Informe de videoendoscopía digestiva alta') + '</h1>' +
      (e.firmado ? '<span class="sello ok">Firmado' + (e.version > 1 ? ' · v' + e.version : '') + '</span> ' : '<span class="sello">Borrador' + (e.version > 1 ? ' · v' + e.version : '') + '</span> ') + (e.modificacion ? '<div class="modif-app"><b>Modificado</b> por ' + esc(String(e.modificacion.por || '—').replace(/ · cuenta \S+/, '')) + ' el ' + horaCorta(e.modificacion.cuando) + ' · <b>Motivo:</b> ' + esc(e.modificacion.motivo) + (e.modificacion.codigoAnterior ? ' · reemplaza la versión ' + e.modificacion.versionAnterior + ' (' + esc(e.modificacion.codigoAnterior) + ')' : '') + '</div>' : '') + (p.urgente === 'si' ? '<span class="sello">Urgente</span>' : '') +
      '<h4>Paciente</h4><table><tr><td><b>' + esc(p.nombre || '—') + '</b>' + (p.dni ? ' · DNI ' + esc(p.dni) : '') + '</td><td>' + (p.edad ? esc(p.edad) + ' años' : '') + (p.sexo ? ' · ' + ({ F: 'femenino', M: 'masculino', X: 'otro' })[p.sexo] : '') + '</td></tr>' +
      '<tr><td>Fecha: ' + fechaLarga(p.fecha) + (p.hIni ? ' · ' + esc(p.hIni) + (p.hFin ? '-' + esc(p.hFin) : '') : '') + '</td><td>' + (p.cobertura ? esc(p.cobertura) + (p.afiliado ? ' · ' + esc(p.afiliado) : '') : '') + '</td></tr></table>' +
      '<h4>Indicación</h4><p>' + esc(p.indicacion || '—') + (p.antecedentes ? '<br><span class="meta">Antecedentes: ' + esc(p.antecedentes) + '</span>' : '') + '</p>' +
      '<h4>Técnica y calidad</h4><p>' + (p.sedacion ? 'Bajo ' + SEDA[p.sedacion] + ((p.drogas || []).length ? ' con ' + p.drogas.map(function (k) { return DROGAS.filter(function (o) { return o[0] === k; })[0][1].toLowerCase(); }).join(', ') : p.sedacion === 'propofol' ? ' con propofol' : '') + (p.asa ? ', ASA ' + p.asa : '') + (p.sedaPor === 'anest' ? ', a cargo de anestesiología' + (p.anestesia ? ' (' + esc(p.anestesia) + ')' : '') : p.sedaPor === 'endo' ? ', a cargo del endoscopista' : '') + '. ' + (p.toleraProc ? 'Tolerancia ' + p.toleraProc + '. ' : '') + ((p.eventos || []).filter(function (k) { return k !== 'ninguno'; }).length ? 'Eventos: ' + p.eventos.filter(function (k) { return k !== 'ninguno'; }).map(function (k) { return EVENTOS.filter(function (o) { return o[0] === k; })[0][1].toLowerCase(); }).join(', ') + '. ' : (p.eventos || []).indexOf('ninguno') >= 0 ? 'Sin eventos durante la sedación. ' : '') : '') + (p.procesador ? 'Procesador ' + esc(p.procesador) + (p.equipo ? ' con ' + EQUIPO[p.equipo] : '') + '. ' : p.equipo ? 'Endoscopio: ' + EQUIPO[p.equipo] + '. ' : '') + ((p.tec || []).length ? 'Tecnología: ' + p.tec.map(function (t) { return TEC[t]; }).join(', ') + '. ' : '') + 'Consentimiento informado: ' + (p.consentimiento === 'si' ? 'firmado' : p.consentimiento === 'no' ? 'no firmado' : '—') + '.</p>';
    if (vcc) {
      var b = q.boston || {};
      h += '<p>Preparación: ' + (ev.calidad.boston != null ? 'Boston ' + ev.calidad.boston + '/9 (' + b.d + '-' + b.t + '-' + b.i + '), ' + (ev.calidad.adecuada ? 'adecuada' : 'inadecuada') : '—') + '. ' + (q.ciego === 'si' ? 'Se alcanza el ciego' + (q.ileon === 'si' ? ' y se explora el íleon terminal' : '') + '.' : q.ciego === 'no' ? 'No se alcanza el ciego' + (q.motivo ? ' (' + esc(q.motivo) + ')' : '') + '.' : '') + (q.retirada ? ' Tiempo de retirada: ' + esc(q.retirada) + ' min.' : '') + (q.retro === 'si' ? ' Retrovisión rectal realizada.' : '') + (q.ciego === 'si' && q.retroC === 'si' ? ' Retroflexión en el ciego realizada.' : '') + '</p>';
    } else h += '<p>Visualización ' + (q.visual || '—') + '.' + (q.tiempo ? ' Duración: ' + esc(q.tiempo) + ' min.' : '') + (q.retro === 'si' ? ' Retrovisión realizada.' : '') + '</p>';

    h += '<h4>Descripción</h4><table>';
    L.SEG[e.tipo].forEach(function (s) {
      var hs = ev.hallazgos.filter(function (x) { return x.seg === s.id && !x.incompleto; });
      var txt = hs.length ? hs.map(function (x) { return '<span class="nivel n' + x.nivel + '"></span>' + esc(x.tecnico); }).join('<br>') : (e.vistos[s.id] ? esc((ev.textoNormal || {})[s.id] || NORMAL[s.id]) : s.id === 'ileon' && ev.ileonNoCanulado ? 'No canulado.' : '<span style="color:var(--n3)">No evaluado</span>');
      /* las distancias y la retrovisión se ven siempre, aunque el hallazgo de esa estación todavía esté incompleto */
      var yaNormal = !hs.length && e.vistos[s.id];
      if (!yaNormal && s.id === 'uge' && ev.reparos && ev.reparos.txt) txt = esc(ev.reparos.txt) + '<br>' + (hs.length || !e.hallazgos.some(function (y) { return y.seg === s.id; }) ? txt : '<span style="color:var(--n3)">Hallazgo sin completar</span>');
      if (!yaNormal && s.id === 'cardias' && ev.retroTxt) txt = esc(ev.retroTxt) + '<br>' + (hs.length || !e.hallazgos.some(function (y) { return y.seg === s.id; }) ? txt : '<span style="color:var(--n3)">Hallazgo sin completar</span>');
      h += '<tr><th style="width:32%">' + esc(s.n) + '</th><td>' + txt + '</td></tr>';
    });
    h += '</table>';
    var pvx = previasTexto(e);
    if (pvx.length) h += '<h4>Control de lesiones de estudios anteriores</h4><ul>' + pvx.map(function (x) { return '<li><b>' + esc(x.segNombre) + ':</b> ' + esc(x.txt) + '</li>'; }).join('') + '</ul>';
    if (ev.frascos.length) h += '<h4>Muestras para anatomía patológica</h4><ul>' + ev.frascos.map(function (f) { return '<li>Frasco ' + f.n + ': ' + esc(f.txt) + '</li>'; }).join('') + '</ul>' + (ev.ap ? '<p><b>Resultado' + (ev.ap.nro ? ' · protocolo ' + esc(ev.ap.nro) : '') + ':</b> <span style="white-space:pre-line">' + esc(ev.ap.txt) + '</span></p>' + (ev.revAP && ev.revAP.txt ? '<p><b>' + esc(ev.revAP.txt) + '</b></p>' : '') : '');
    var dxs = L.ordenRecorrido(ev.hallazgos.filter(function (x) { return !x.incompleto && x.dx; }), e.tipo);
    var dxU = [], vistoDx = {};
    dxs.forEach(function (x) { var k = x.dx.toLowerCase(); if (vistoDx[k]) { vistoDx[k].nivel = Math.max(vistoDx[k].nivel, x.nivel); return; } vistoDx[k] = { dx: x.dx, nivel: x.nivel }; dxU.push(vistoDx[k]); }); /* la misma frase en varias regiones va una sola vez */
    h += '<h4>Diagnóstico endoscópico</h4>' + (dxU.length ? '<ol>' + dxU.map(function (x) { return '<li><span class="nivel n' + x.nivel + '"></span>' + esc(x.dx) + '</li>'; }).join('') + '</ol>' : '<p>' + (vcc ? 'Videocolonoscopía' : 'Videoendoscopía alta') + ' sin hallazgos patológicos.</p>') + (e.cierre.conclusion ? '<p>' + esc(e.cierre.conclusion) + '</p>' : '');
    var pron = [], vistoP = {};
    dxs.forEach(function (x) { if (!x.pronostico) return; var k = x.pronostico + '|' + x.titulo; if (vistoP[k]) return; vistoP[k] = 1; pron.push(x); });
    if (pron.length) h += '<h4>Pronóstico</h4><ul>' + pron.map(function (x) { return '<li>' + esc(x.pronostico) + ' <span class="meta">(' + esc(x.titulo) + ')</span></li>'; }).join('') + '</ul>';
    var tto = []; dxs.forEach(function (x) { (x.tratamiento || []).forEach(function (t) { if (tto.indexOf(t) < 0) tto.push(t); }); });
    h += '<h4>Tratamiento aconsejado</h4>' + (tto.length ? '<ul>' + tto.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<p>No requiere tratamiento por los hallazgos endoscópicos.</p>') + (e.cierre.indicaciones ? '<p>' + esc(e.cierre.indicaciones) + '</p>' : '');
    h += '<h4>Seguimiento</h4><ul>';
    var vistoS = {}; dxs.forEach(function (x) { if (x.seguimiento && x.tipo !== 'polipo' && !vistoS[x.seguimiento]) { vistoS[x.seguimiento] = 1; h += '<li>' + esc(x.seguimiento) + '</li>'; } });
    if (ev.criterio) h += '<li><b>Criterio del endoscopista: control ' + esc(L.enLetras(ev.criterio.meses)) + '.</b>' + (ev.criterio.texto ? ' «' + esc(ev.criterio.texto) + '»' : '') + (ev.sugeridoApp && ev.sugeridoApp.m !== ev.criterio.meses ? '<br><span class="meta">La guía sugería ' + esc(L.enLetras(ev.sugeridoApp.m)) + '.</span>' : '') + '</li>';
    if (ev.vigilancia && !ev.criterio) h += '<li><b>' + esc(ev.vigilancia.texto) + '</b> <span class="meta">' + esc(ev.vigilancia.motivo) + '</span>' + (ev.vigilancia.provisorio ? '<br><span class="sello">Provisorio hasta la anatomía patológica</span>' : '') + '</li>';
    if (ev.controlMedico) h += '<li>Próximo control: <b>' + esc(ev.controlMedico.medico.charAt(0).toLowerCase() + ev.controlMedico.medico.slice(1)) + '.</b>' + (ev.controlMedico.medicoIni ? ' ' + esc(ev.controlMedico.medicoIni) : '') + '</li>';
    if (ev.proximo) h += '<li>Próximo control sugerido: <b>' + MESES[sumarMeses(p.fecha || hoy(), ev.proximo.m).getMonth()] + ' de ' + sumarMeses(p.fecha || hoy(), ev.proximo.m).getFullYear() + '</b></li>';
    h += '</ul>';
    if (e.cierre.compl && e.cierre.compl !== 'no') h += '<h4>Complicaciones</h4><p>' + esc({ sang: 'Sangrado', perf: 'Perforación', sed: 'Relacionada con sedación', otra: 'Otra' }[e.cierre.compl]) + (e.cierre.complTxt ? ': ' + esc(e.cierre.complTxt) : '') + '.</p>';
    else if (e.cierre.compl === 'no') h += '<p class="meta">Sin complicaciones inmediatas.</p>';
    if ((e.fotos || []).length) h += '<h4>Imágenes</h4>' + (e === S.est && !e.firmado && !S.historico ? '<p class="meta" style="margin:0 0 6px">Para señalar la lesión con flecha, círculo o regla: <button type="button" class="btn chico" data-irmarcar="1">✎ Marcar las fotos</button></p>' : '') + '<div class="fotos">' + e.fotos.map(function (f, i) { return LUMEN_PDF.fotoConMarcas(f, (e.marcas || [])[i], 'slice', 'Imagen ' + (i + 1)); }).join('') + '</div>';
    var alSM = ev.hoja.revision ? ev.hoja.revision.map(function (t) { return { txt: t }; }) : ev.alertas.filter(function (a) { return a.tipo !== 'info' && !a.editar; });
    h += '<h4>Segunda mirada por IA</h4><div class="sm-caja"><div><b>Revisión automática</b>' + (alSM.length ? '<ul>' + alSM.slice(0, 5).map(function (a) { return '<li>' + esc(a.txt) + '</li>'; }).join('') + '</ul>' + (alSM.length > 5 ? '<small>+ ' + (alSM.length - 5) + ' más en la app</small>' : '') : '<p>' + (ev.hoja.revision ? 'Observaciones automáticas revisadas por el médico.' : 'Sin incoherencias: clasificaciones, conducta e intervalo según guías.') + '</p>') + '</div>' +
      (ev.ap && ev.revAP && !ev.iaVigente ? '<div class="sm-ia"><b>Opinión de la IA</b><p>Todavía no se pidió con el resultado de la biopsia.</p></div>' : ev.iaVigente ? '<div class="sm-ia"><b>Opinión de la IA (orientativa)</b><p style="white-space:pre-line">' + esc(limpiarIA(ev.hoja.ia)) + '</p><small>' + esc(e.ia.fuente) + ' · resumen sin datos personales · no reemplaza el criterio médico</small></div>' : '') + '</div>';
    var refs = []; dxs.forEach(function (x) { (x.refs || []).forEach(function (r) { if (refs.indexOf(r) < 0) refs.push(r); }); });
    h += '<div class="aviso-optico">Los diagnósticos ópticos realizados con el endoscopio y la cromoendoscopía digital (BLI, LCI, FICE) son orientativos y no definitivos: deben ser corroborados o rectificados por histopatología o por el estudio que el médico tratante considere conveniente.</div>';
    h += '<p class="meta" style="font-size:12px">Informe médico hospitalario emitido en el marco de la Ley 17.132 (ejercicio de la medicina), la Ley 26.529 y su modificatoria 26.742 (derechos del paciente, historia clínica y consentimiento informado) y la Ley 25.326 (protección de datos personales; los datos de salud son datos sensibles). Documento confidencial que integra la historia clínica.</p>';
    if (refs.length) h += '<p class="meta" style="margin-top:12px;font-size:12px">Clasificaciones y guías: ' + esc(refs.join(' · ')) + '.</p>';
    h += '<div class="firma"><div>' + (e.cierre.firma ? '<img src="' + e.cierre.firma + '">' : '<div style="height:50px"></div>') + '<div style="border-top:1px solid var(--tinta);padding-top:4px;min-width:220px">' + (firmante(e) ? '<b>' + esc(firmante(e)) + '</b><br>' : '') + esc(e.cierre.especialidad || '') + (e.cierre.matricula ? ' · M.P. ' + esc(e.cierre.matricula) : '') + '</div></div></div>';
    h += '<div id="selloApp"></div>';
    h += '<p class="no-imp" style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn prim" data-imp="ambas">PDF completo (médico + paciente)</button><button class="btn" data-imp="medico">Solo hoja del médico</button>' + botonOrden() + '</p></div>';
    return h;
  }

  /* ---------- versión paciente ---------- */
  function infPaciente() {
    var e = S.est, ev = S.ev, vcc = e.tipo === 'vcc', n = ev.nivelMax;
    var nombre = (e.paciente.nombre || '').split(/[ ,]+/).filter(Boolean);
    var h = filaTextos() + '<div class="hoja"><div class="pac-hero"><div style="font-size:12px;opacity:.75;letter-spacing:.08em;text-transform:uppercase">' + (vcc ? 'Tu colonoscopía' : 'Tu endoscopía alta') + ' · ' + fechaLarga(e.paciente.fecha) + '</div>' +
      '<div class="grande">' + esc(ev.hoja.frase) + '</div><div style="opacity:.85;font-size:14px">' + (nombre.length ? esc(e.paciente.nombre) + ', a' : 'A') + 'cá te explicamos qué vimos, qué significa y qué sigue.</div>' +
      '<div class="semaforo">' + [0, 1, 2, 3].map(function (i) { return '<span class="' + (i <= n ? 'on' : '') + '" style="--c:' + COLORES[n] + '"></span>'; }).join('') + '</div></div>';
    h += '<div class="sec">El recorrido</div><div class="minilinea">' + L.SEG[e.tipo].map(function (s) { var st = estadoSeg(s.id); return '<div class="m" style="--c:' + (st.n >= 0 ? COLORES[st.n] : 'var(--sin)') + '"><i></i>' + esc(s.c) + '</div>'; }).join('') + '</div>';
    var hs = ev.hallazgos.filter(function (x) { return !x.incompleto; });
    if (!hs.length) h += '<div class="pac-card" style="--c:var(--n0)"><h3>Todo lo que se revisó está normal</h3><p>No encontramos lesiones.</p></div>';
    var rgP = L.renglonP(e, ev); if (rgP && rgP.length) h += '<p class="sem-uno">' + rgP.map(esc).join(' ') + '</p>';
    var grA = L.agruparIguales(L.ordenRecorrido(hs, e.tipo)), nvAnt = -1;
    grA.sort(function (a, b) { return a.nivel - b.nivel; }).forEach(function (g) {
      /* mismo semáforo y mismas palabras que la hoja del paciente (21-12) */
      if (g.nivel !== nvAnt) { nvAnt = g.nivel; h += '<div class="sem-tit" style="--c:' + COLORES[g.nivel] + '"><b>' + L.nivelP(e)[g.nivel][0] + '</b><span>' + L.nivelP(e)[g.nivel][1] + '</span></div>'; }
      var x = g.h;
      /* un punto por hallazgo, cada uno con su propio color (como en el dibujo y en el PDF) */
      h += '<div class="pac-card" style="--c:' + COLORES[g.nivel] + '"><h3' + (g.items.length > 1 ? ' class="varios"' : '') + '>' + g.items.map(function (y) { return '<span class="nivel n' + y.nivel + '" title="' + esc(y.segNombre) + '"></span>'; }).join('') + esc(g.segs) + '</h3>' +
        '<div class="q">Qué vimos</div><p>' + esc(x.paciente) + '</p>' +
        '<div class="q">Qué significa</div><p>' + esc(x.significa) + '</p>' +
        (x.seguimiento ? '<div class="q">Qué sigue</div><p>' + esc(x.seguimiento) + '</p>' : '') + '</div>';
    });
    if (ev.ap) h += '<div class="pac-card" style="--c:#3a87c8"><h3>Muestras</h3><p>Tu médico ya vio el resultado de tus muestras.' + (L.pacienteAP(ev) ? ' ' + esc(L.pacienteAP(ev)) : '') + '</p>' + (ev.ap.msg ? '<p style="white-space:pre-line">' + esc(ev.ap.msg) + '</p>' : '') + '</div>';
    else if (ev.frascos.length) h += '<div class="pac-card" style="--c:#3a87c8"><h3>Muestras</h3><p>Se ' + (ev.frascos.length === 1 ? 'envió 1 frasco' : 'enviaron ' + ev.frascos.length + ' frascos') + ' a anatomía patológica. Traé el resultado a la consulta: puede cambiar o confirmar lo que dice este resumen.</p></div>';
    if (ev.proximo) {
      var d = sumarMeses(e.paciente.fecha || hoy(), ev.proximo.m);
      h += '<div class="proximo"><div class="cal"><b>' + MESES[d.getMonth()].slice(0, 3) + '</b><span>' + d.getFullYear() + '</span></div><div><b>Tu próximo control</b><br>' + esc(ev.proximo.txt) + (ev.vigilancia && ev.vigilancia.provisorio ? '<br><small>Puede cambiar cuando llegue el resultado de las muestras.</small>' : '') + '</div></div>';
    }
    if (ev.controlMedico) h += '<div class="pac-card" style="--c:' + COLORES[2] + '"><h3>Tu próximo control</h3><p>' + esc(ev.controlMedico.txt) + '</p>' + (ev.controlMedico.ini ? '<p>' + esc(ev.controlMedico.ini) + '</p>' : '') + '</div>';
    if (ev.hoja.glosario.length) h += '<div class="pac-card" style="--c:#3a87c8"><h3>Palabras que aparecen en tu informe</h3>' + ev.hoja.glosario.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div>';
    h += '<div class="alarma"><h3>Consultá a la guardia si tenés</h3><ul>' + ev.hoja.guardia.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul><p style="margin:6px 0 0"><b>' + (ev.ap ? 'El día del estudio:' : 'Hoy:') + '</b> ' + esc(ev.hoja.hoy) + '</p></div>';
    h += '<div class="aviso-optico">Lo que vimos con la cámara y la luz especial es una orientación, no un diagnóstico definitivo: lo confirma o lo corrige el análisis de las muestras (biopsia) u otro estudio que indique tu médico.</div><p class="meta" style="font-size:12px">Este informe forma parte de tu historia clínica: es confidencial y está protegido por la Ley 26.529 de Derechos del Paciente y la Ley 25.326 de Protección de Datos Personales. Tenés derecho a pedir una copia.</p><div class="aviso-ia">Este resumen explica tu informe en palabras simples. No reemplaza la consulta con tu médico, que conoce toda tu historia.</div>';
    h += '<p class="no-imp" style="margin-top:14px"><button class="btn prim" data-imp="paciente">PDF para el paciente</button></p></div>';
    return h;
  }

  /* ---------- segunda mirada ---------- */
  function infSegunda() {
    var ev = S.ev, orden = { err: 0, warn: 1, info: 2 };
    var al = ev.alertas.slice().sort(function (a, b) { return orden[a.tipo] - orden[b.tipo]; });
    var cuenta = { err: 0, warn: 0, info: 0 }; al.forEach(function (a) { cuenta[a.tipo]++; });
    var h = '<div class="hoja"><h1>Segunda mirada por IA</h1><p class="meta">Revisión automática de coherencia, clasificaciones, calidad y guías, más la opinión opcional de una IA. Ayuda a precisar; la decisión es del médico.</p><div class="deslinde"><b>Deslinde de responsabilidad.</b> La segunda mirada por IA es una herramienta de <b>apoyo</b> a la decisión clínica: combina una revisión automática según guías y clasificaciones y, si se la pide, la opinión de una IA generativa sobre un resumen <u>sin datos personales</u>. No es un dispositivo médico certificado, no ve las imágenes y puede omitir o sugerir de más. <b>No reemplaza el criterio, el diagnóstico ni la responsabilidad del médico</b>, que revisa cada sugerencia y decide; el diagnóstico definitivo lo dan la anatomía patológica u otros estudios que indique el médico tratante. Sirve solo para precisar hallazgos, diferenciales o datos que puedan aportar al estudio actual.</div>' +
      '<p><span class="sello" style="background:#fff1f3;color:#9f1239">' + cuenta.err + ' importantes</span> <span class="sello">' + cuenta.warn + ' a revisar</span> <span class="sello" style="background:#eef6fb;color:#1d5d8f">' + cuenta.info + ' sugerencias</span></p>';
    if (ev.revAP) h += '<h4>Con la anatomía patológica</h4>' + (ev.revAP.txt ? '<p><b>' + esc(ev.revAP.txt) + '</b></p>' : '<p>Falta marcar en «4 · Cierre» si ratifica o rectifica lo observado. <button type="button" class="btn chico" data-irap="1">Ir a marcarlo</button></p>') + (ev.revAP.filas.length ? '<ul>' + ev.revAP.filas.map(function (f) { return '<li><b>' + esc(f.seg) + ':</b> ' + esc(f.antes) + ' → ' + esc(f.ahora) + '</li>'; }).join('') + '</ul>' : '');
    h += al.length ? al.map(alertaHTML).join('') : '<div class="alert info"><span class="ic">✓</span><div>Sin incoherencias detectadas.</div></div>';
    var vistoDif = {}, dif = ev.hallazgos.filter(function (x) { if (!(x.diferencial || []).length) return false; var k = x.titulo + '|' + x.diferencial.join('|'); if (vistoDif[k]) return false; vistoDif[k] = 1; return true; });
    if (dif.length) h += '<h4>Diagnósticos diferenciales a considerar</h4><ul>' + dif.map(function (x) { return '<li><b>' + esc(x.titulo) + ':</b> ' + esc(x.diferencial.map(function (t) { return L.difPartes(t).n; }).join(', ')) + '</li>'; }).join('') + '</ul>';
    var resumen = L.resumenAnonimo(S.est, ev);
    var hayLocal = !!(window.LanguageModel || (window.ai && window.ai.languageModel));
    h += '<div class="ia-caja"><b>Segunda opinión con IA</b><div style="font-size:13px;opacity:.85;margin-top:4px">Como en Google: la pregunta ya está escrita con el caso <u>sin nombre, DNI ni fechas</u>. Podés cambiarla y tocar <b>Preguntar</b>.' + (ev.revAP ? ' El texto del laboratorio no se copia solo, porque puede traer el nombre: si hace falta, agregalo vos sin datos personales.' : '') + '</div>' +
      '<div class="ia-busca"><textarea id="iaPreg" rows="4" aria-label="Pregunta para la IA">' + esc(S.ia.preg || preguntaIA()) + '</textarea><button class="btn prim ia-ir" data-ia="google">✦ Preguntar</button></div>' +
      '<div class="ia-otros">Se abre la IA de Google en otra pestaña con la respuesta. También: <button class="lnk" data-ia="chatgpt">ChatGPT</button> · <button class="lnk" data-ia="copiar">Gemini (copia y abre)</button>' + (hayLocal ? ' · <button class="lnk" data-ia="local"' + (S.ia.estado === 'pensando' ? ' disabled' : '') + '>' + (S.ia.estado === 'pensando' ? 'pensando…' : 'IA de este Chrome') + '</button>' : '') + ' · <button class="lnk" data-ia="reset">volver a la pregunta original</button></div>' +
      (S.ia.texto ? '<div class="res">' + esc(S.ia.texto) + '</div>' : '') +
      (S.est.ia && !ev.iaVigente ? '<div class="res">La opinión guardada antes se basó en otros datos. No sale en esta versión: queda en la versión firmada anterior.</div>' : '') +
      (ev.iaVigente ? '<div class="res"><b>Opinión guardada en el informe</b> · ' + esc(S.est.ia.fuente) + '\n\n' + esc(S.est.ia.texto) + '</div><button class="btn osc chico" data-ia="quitar">Quitar del informe</button>' : '') +
      '<details style="margin-top:10px"' + (ev.iaVigente ? '' : ' open') + '><summary style="cursor:pointer;font-size:13px"><b>Para que quede en el informe:</b> copiá la respuesta de la IA y pegala acá</summary><textarea id="iaPegar" style="width:100%;min-height:120px;margin-top:8px;border-radius:10px;border:0;padding:10px;font-size:16px;color:#0d1b26;background:#fff" placeholder="Pegar la respuesta de la IA"></textarea><button class="btn prim chico" data-ia="pegar">Guardar en el informe</button></details>' +
      '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:13px">Ver el resumen anónimo que se usa</summary><div class="res">' + esc(resumen) + '</div></details></div>' +
      '<div class="aviso-ia">La IA no reemplaza al médico: puede equivocarse y no ve las imágenes. Usala como una segunda lectura para pensar diferenciales, no como diagnóstico. Lo que pegues queda en el informe como «orientativo», bajo tu responsabilidad.</div></div>';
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
    var ix = 0; $$('#pesInforme button').forEach(function (b, i) { var on = b.dataset.vista === S.vista; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) ix = i; });
    var luz = $('#pesInforme .seg-luz'); if (luz) luz.style.transform = 'translateX(' + (ix * 100) + '%)';
    $('#informe').innerHTML = (S.vista === 'medico' || S.vista === 'paciente' ? cajaEntrega() : '') + { medico: infMedico, paciente: infPaciente, segunda: infSegunda, tablas: infTablas }[S.vista]();
    if (S.vista === 'medico') pintarSello();
  }

  /* ---------- IA ---------- */
  var INSTR = 'Sos un gastroenterólogo endoscopista experto que hace una segunda lectura de un informe endoscópico. Respondé en castellano rioplatense, breve y en viñetas: 1) coherencia entre hallazgos, clasificaciones y conclusiones; 2) diagnósticos diferenciales que faltan; 3) si la conducta y el seguimiento siguen las guías (ESGE, ACG, MAPS III, Baveno VII); 4) qué datos faltarían. No inventes datos. Aclarás al final que no reemplazás el juicio del médico.';
  /* lo que se pega de Google/ChatGPT/Gemini viene con marcas (**negrita**, # títulos, * viñetas): se dejan en texto limpio */
  function limpiarIA(t) {
    return String(t || '').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/^\s{0,3}#{1,6}\s*/gm, '').replace(/^\s*[-*+]\s+/gm, '• ').replace(/\n{3,}/g, '\n\n').trim();
  }
  function preguntaIA() {
    var r = L.resumenAnonimo(S.est, S.ev).replace(/\n+/g, ' ');
    var q = (S.ev.revAP ? 'Segunda lectura de endoscopista experto sobre este caso anónimo, ahora con la anatomía patológica. Respondé breve y en castellano: 1) ¿la anatomía patológica RATIFICA o RECTIFICA lo observado ópticamente? 2) ¿el protocolo de seguimiento se mantiene o cambia, según ESGE/ACG/MAPS III? 3) ¿hay discordancia que obligue a revisar los preparados o repetir biopsias? 4) qué dato falta. Caso: ' : 'Segunda opinión de endoscopista experto sobre este caso anónimo. Respondé breve y en castellano: 1) ¿los hallazgos, clasificaciones y conclusiones son coherentes? 2) diagnósticos diferenciales; 3) ¿conducta y seguimiento según guías ESGE/ACG? 4) qué dato falta. Caso: ') + r;
    return q.length > 1800 ? q.slice(0, 1797) + '…' : q;
  }
  async function iaLocal() {
    var api = window.LanguageModel || (window.ai && window.ai.languageModel);
    if (!api) { S.ia.texto = 'Este navegador no tiene IA incorporada. Funciona en Google Chrome de computadora (versión reciente) con la IA integrada activada. Mientras tanto podés usar «Copiar para Gemini».'; pintarInforme(); return; }
    S.ia = { estado: 'pensando', texto: '' }; pintarInforme();
    try {
      if (api.availability) { var disp = await api.availability(); if (disp === 'unavailable') throw new Error('La IA del navegador no está disponible en este equipo.'); }
      var ses = await api.create({ initialPrompts: [{ role: 'system', content: INSTR }], expectedInputs: [{ type: 'text', languages: ['es'] }], expectedOutputs: [{ type: 'text', languages: ['es'] }] });
      var base = L.baseAP(S.est), resp = await ses.prompt(S.ev.revAP ? preguntaIA() : L.resumenAnonimo(S.est, S.ev));
      S.est.ia = { texto: resp, fuente: 'IA del navegador', cuando: Date.now(), base: base };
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

  /* ---------- seguir una lesión de un estudio al siguiente (pedido de Claudio, 20-12-2026) ----------
     Con el DNI (o, sin DNI, apellido y nombre + fecha de nacimiento, que el médico confirma) se buscan los informes
     FIRMADOS anteriores del mismo tipo, en este equipo y en la base de la Unidad. Sus lesiones aparecen en la misma
     estación del recorrido (↺) para anotar cómo están hoy; lo anotado queda en est.previas y sale en el informe. */
  var PREV = { clave: '', estado: '', estudios: [], porNombre: false }, prevReloj = null;
  var PREV_OPS = { res: [['sana', 'Cicatriz sana'], ['residual', 'Lesión residual o recidiva'], ['nose', 'No se encontró el sitio']], otra: [['igual', 'Sin cambios'], ['mejor', 'Mejoró'], ['peor', 'Empeoró o creció'], ['nose', 'No se vio']] };
  var PREV_TXT = { sana: 'cicatriz sana, sin lesión residual', residual: 'lesión residual o recidiva', nose: 'no se identificó el sitio', igual: 'sin cambios', mejor: 'mejoró', peor: 'empeoró o creció' };
  function fCorta(iso) { return String(iso || '').split('-').reverse().join('/'); }
  function dniDe(p) { return String((p || {}).dni || '').replace(/\D/g, ''); }
  function clavePrev() {
    var p = S.est.paciente || {}, dni = dniDe(p), n = LUMEN_DB.norm(p.nombre || '');
    if (S.est.firmado || esEjemplo(S.est)) return '';
    if (dni.length >= 6) return S.est.tipo + '|dni|' + dni + '|' + S.est.id + '|' + (p.fecha || '');
    if (n && p.nac) return S.est.tipo + '|nom|' + n + '|' + p.nac + '|' + S.est.id + '|' + (p.fecha || '');
    return '';
  }
  function prevNube() { return typeof LUMEN_NUBE !== 'undefined' && LUMEN_NUBE.hayConfig() && !!perfil(); }
  function prevProgramar() { clearTimeout(prevReloj); prevReloj = setTimeout(buscarPrevios, 500); }
  function buscarPrevios() {
    var k = clavePrev(); if (k === PREV.clave) return;
    PREV = { clave: k, estado: k ? 'buscando' : '', estudios: [], porNombre: k.indexOf('|nom|') > 0 };
    pintarPrevios(); if (!k) return;
    var p = S.est.paciente, dni = dniDe(p), n = LUMEN_DB.norm(p.nombre || ''), yo = PREV, texto = yo.porNombre ? p.nombre : dni;
    Promise.all([
      LUMEN_DB.buscar({ texto: texto, soloFirmados: true }).catch(function () { return []; }),
      prevNube() ? LUMEN_NUBE.buscar({ texto: texto, soloFirmados: true }).catch(function () { return []; }) : Promise.resolve([])
    ]).then(function (r) {
      var porClave = {}, ult = {};
      r[0].concat(r[1]).forEach(function (x) {
        if (porClave[x.clave]) return;
        porClave[x.clave] = x; if (!ult[x.id] || x.version > ult[x.id]) ult[x.id] = x.version;
      });
      var filas = Object.keys(porClave).map(function (c) { return porClave[c]; }).filter(function (x) {
        return x.firmado && x.version === ult[x.id] && x.id !== S.est.id && x.tipo === S.est.tipo && (!p.fecha || !x.fecha || x.fecha <= p.fecha) &&
          (yo.porNombre ? x.nombreN === n : x.dni === dni);
      }).sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || ''); }).slice(0, 3);
      return Promise.all(filas.map(function (x) {
        var local = r[0].some(function (y) { return y.clave === x.clave; });
        return (local ? LUMEN_DB.fila(x.clave).then(function (f) { return f && f.est; }) : LUMEN_NUBE.cuerpo(x.clave)).catch(function () { return null; }).then(function (est) {
          if (!est || (yo.porNombre && (est.paciente || {}).nac !== p.nac)) return null;
          var ev = L.evaluar(est);
          var les = ev.hallazgos.filter(function (h) { return !h.incompleto && h.nivel >= 1; }).map(function (h) {
            var o = (est.hallazgos || []).filter(function (y) { return y.id === h.id; })[0] || { d: {} }, res = o.d && o.d.res;
            return { hid: h.id, seg: h.seg, segNombre: h.segNombre, titulo: h.titulo, dx: h.dx || '', nivel: h.nivel, resecado: !!res && res !== 'no' && res !== 'bx' };
          });
          return { clave: x.clave, fecha: x.fecha, tipo: x.tipo, endo: x.endoscopistaTxt || '', fotosN: x.fotosN || 0, local: local, lesiones: les };
        });
      }));
    }).then(function (l) {
      if (PREV !== yo) return;
      yo.estudios = l.filter(Boolean); yo.estado = 'listo'; pintarPrevios();
    }).catch(function () { if (PREV === yo) { yo.estado = 'error'; pintarPrevios(); } });
  }
  /* por nombre (sin DNI) hace falta que el médico confirme que es el mismo paciente */
  function prevVisibles() { if (PREV.estado !== 'listo') return []; if (PREV.porNombre && S.est.previosNombre !== 'si') return []; return PREV.estudios; }
  function prevEstado(clave, hid) { var a = (S.est.previas || []).filter(function (x) { return x.clave === clave && x.hid === hid; })[0]; return a ? a.estado : ''; }
  function prevEnSeg(seg) { var out = []; prevVisibles().forEach(function (e) { e.lesiones.forEach(function (l) { if (l.seg === seg) out.push({ e: e, l: l }); }); }); return out; }
  function prevTag(seg) {
    var pl = prevEnSeg(seg); if (!pl.length) return '';
    var ok = pl.every(function (x) { return prevEstado(x.e.clave, x.l.hid); });
    return ' <span class="prev-tag' + (ok ? ' ok' : '') + '" title="' + (ok ? 'Lesión de un estudio anterior: ya anotaste cómo está' : 'Lesión de un estudio anterior para controlar') + '">↺</span>';
  }
  function htmlPrevPaciente() {
    if (S.est.firmado || esEjemplo(S.est)) return '';
    if (!PREV.clave) return '<p class="meta prev-nada">Con el DNI, la app busca los estudios anteriores firmados de este paciente para controlar sus lesiones.</p>';
    if (PREV.estado === 'buscando') return '<p class="meta prev-nada">Buscando estudios anteriores de este paciente…</p>';
    if (PREV.estado === 'error') return '<p class="meta prev-nada">No se pudieron buscar los estudios anteriores. Probá de nuevo más tarde.</p>';
    var l = PREV.estudios, p = S.est.paciente;
    if (!l.length) return '<p class="meta prev-nada">No hay estudios anteriores firmados de este paciente' + (PREV.porNombre ? ' con ese nombre y fecha de nacimiento' : ' con este DNI') + (prevNube() ? '' : ' en este equipo') + '.</p>';
    if (PREV.porNombre && S.est.previosNombre === 'no') return '<p class="meta prev-nada">Indicaste que los estudios con el mismo nombre no son de este paciente. <button type="button" class="btn chico" data-prevok="">Volver a preguntar</button></p>';
    if (PREV.porNombre && S.est.previosNombre !== 'si') return '<div class="prev-card"><div class="prev-t">↺ ¿Es el mismo paciente?</div><p>Hay ' + l.length + ' estudio' + (l.length > 1 ? 's' : '') + ' firmado' + (l.length > 1 ? 's' : '') + ' de <b>' + esc(p.nombre) + '</b>, nacido/a el ' + fCorta(p.nac) + ', pero sin DNI para comprobarlo. Sus lesiones se muestran solo si confirmás que es la misma persona.</p><p class="prev-bot"><button type="button" class="btn prim chico" data-prevok="si">Sí, es el mismo paciente</button><button type="button" class="btn chico" data-prevok="no">No es</button></p></div>';
    var nl = 0; l.forEach(function (e) { nl += e.lesiones.length; });
    return '<div class="prev-card"><div class="prev-t">↺ Estudios anteriores de este paciente</div>' + l.map(function (e) {
      var hechas = e.lesiones.filter(function (x) { return prevEstado(e.clave, x.hid); }).length;
      return '<div class="prev-est"><div><b>' + (e.tipo === 'vcc' ? 'VCC' : 'VEDA') + ' del ' + fCorta(e.fecha) + '</b><small>' + (e.endo ? esc(e.endo) + ' · ' : '') + (e.lesiones.length ? e.lesiones.length + ' lesi' + (e.lesiones.length > 1 ? 'ones' : 'ón') + ' para controlar' + (hechas ? ' · ' + hechas + ' anotada' + (hechas > 1 ? 's' : '') : '') : 'sin lesiones para controlar') + '</small></div>' + (e.fotosN ? '<button type="button" class="btn chico" data-prevfotos="' + esc(e.clave) + '">Ver fotos (' + e.fotosN + ')</button>' : '') + '</div>';
    }).join('') + (nl ? '<p class="meta" style="margin:8px 0 0">Cada lesión aparece en su estación del recorrido con ↺: al llegar ahí anotás cómo la encontraste hoy.</p>' : '') + '</div>';
  }
  function htmlPrevSeg(seg) {
    var l = prevEnSeg(seg); if (!l.length) return '';
    return '<div class="prev-seg"><div class="prev-t">↺ Para controlar: de estudios anteriores</div>' + l.map(function (x) {
      var est = prevEstado(x.e.clave, x.l.hid), ops = x.l.resecado ? PREV_OPS.res : PREV_OPS.otra;
      return '<div class="prev-l"><b>' + esc(x.l.titulo) + '</b><small>' + (x.e.tipo === 'vcc' ? 'VCC' : 'VEDA') + ' del ' + fCorta(x.e.fecha) + (x.l.dx ? ' · ' + esc(x.l.dx) : '') + (x.l.resecado ? ' · resecada' : '') + '</small>' +
        '<div class="chips" role="radiogroup" aria-label="Cómo está hoy">' + ops.map(function (o) { return '<button type="button" role="radio" aria-checked="' + (est === o[0]) + '" class="chip' + (est === o[0] ? ' on' : '') + '" data-prev="' + esc(x.e.clave + '|' + x.l.hid) + '" data-pv="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        (est === 'residual' || est === 'peor' ? '<p class="meta prev-aviso">Cargala también abajo como hallazgo: así entra en la descripción, el tratamiento y el cálculo del próximo control.</p>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function pintarPrevios() {
    var c = $('#prevCaja'); if (c) c.innerHTML = htmlPrevPaciente();
    var g = $('#prevSeg'); if (g) g.innerHTML = htmlPrevSeg(S.seg);
    pintarLinea();
  }
  function marcarPrevio(cl, pv) {
    var i = cl.lastIndexOf('|'), clave = cl.slice(0, i), hid = cl.slice(i + 1), e = PREV.estudios.filter(function (x) { return x.clave === clave; })[0], les = e && e.lesiones.filter(function (x) { return x.hid === hid; })[0];
    if (!les) return;
    var l = (S.est.previas || []).filter(function (x) { return !(x.clave === clave && x.hid === hid); });
    if (prevEstado(clave, hid) !== pv) l.push({ clave: clave, fecha: e.fecha, tipo: e.tipo, hid: hid, seg: les.seg, segNombre: les.segNombre, titulo: les.titulo, resecado: les.resecado, estado: pv });
    S.est.previas = l; cambio();
  }
  function verFotosPrevias(clave) {
    var e = PREV.estudios.filter(function (x) { return x.clave === clave; })[0]; if (!e) return;
    var v = dialogo('<h3>Fotos de la ' + (e.tipo === 'vcc' ? 'VCC' : 'VEDA') + ' del ' + fCorta(e.fecha) + '</h3><p class="meta prev-cargando">Trayendo las fotos…</p><div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>');
    (e.local ? Promise.resolve() : LUMEN_NUBE.traer(clave)).then(function () { return LUMEN_DB.abrir(clave); }).then(function (est) {
      var f = est.fotos || [], m = v.querySelector('.prev-cargando'); if (!m) return;
      m.outerHTML = f.length ? '<div class="fotos prev-fotos">' + f.map(function (x, i) { return LUMEN_PDF.fotoConMarcas(x, (est.marcas || [])[i], 'slice', 'Imagen ' + (i + 1)); }).join('') + '</div>' : '<p class="meta">Ese estudio no tiene fotos.</p>';
    }).catch(function () { var m = v.querySelector('.prev-cargando'); if (m) m.textContent = 'No se pudieron traer las fotos de ese estudio.'; });
  }
  /* para el informe: lo anotado sobre lesiones de estudios anteriores */
  function previasTexto(e) { return (e.previas || []).map(function (x) { return { seg: x.seg, segNombre: x.segNombre, txt: x.titulo + ' (' + (x.tipo === 'vcc' ? 'VCC' : 'VEDA') + ' del ' + fCorta(x.fecha) + (x.resecado ? ', resecada' : '') + '): ' + (PREV_TXT[x.estado] || x.estado) + '.' }; }); }

  /* ---------- fotos ---------- */
  /* marcar sobre la foto (pedido de Claudio, 20-12-2026): flecha, círculo y regla en mm.
     Las marcas se guardan aparte de la foto (est.marcas[i]) y se dibujan encima en la pantalla y en el PDF. */
  var HERR = [['flecha', '➚ Flecha'], ['circulo', '◯ Círculo'], ['regla', '⟷ Regla']];
  function editarMarcas(i) {
    var src = (S.est.fotos || [])[i]; if (!src) return;
    if (S.est.firmado) { toast('El informe está firmado y bloqueado: para marcar las fotos usá «Modificar informe».'); return; }
    var im = new Image();
    im.onload = function () {
      var w = im.naturalWidth, h = im.naturalHeight, previo = (S.est.marcas || [])[i];
      var formas = previo && previo.f ? JSON.parse(JSON.stringify(previo.f)) : [], herr = 'flecha', trazo = null;
      var v = dialogo('<h3>Marcar la imagen ' + (i + 1) + '</h3>' +
        '<div class="mk-herr" role="radiogroup" aria-label="Qué dibujar">' + HERR.map(function (o) { return '<button type="button" role="radio" class="chip" data-mt="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '<span class="mk-sep"></span><button type="button" class="btn chico" data-mk="deshacer">Deshacer</button><button type="button" class="btn chico" data-mk="todo">Borrar todas</button></div>' +
        '<p class="meta mk-ayuda"></p>' +
        '<div class="mk-mm" hidden><label>Cuánto mide la regla <input type="text" inputmode="decimal" autocomplete="off" placeholder="mm"> mm</label></div>' +
        '<div class="mk-lienzo"><img src="' + src + '" alt="Imagen ' + (i + 1) + '" draggable="false"><div class="mk-capa"></div></div>' +
        '<div class="pie mk-pie"><button type="button" class="btn" data-cerrar="1">Cancelar</button><button type="button" class="btn prim" data-mk="guardar">Guardar marcas</button></div>');
      v.querySelector('.dialogo').classList.add('mk');
      var capa = v.querySelector('.mk-capa'), lienzo = v.querySelector('.mk-lienzo'), cajaMm = v.querySelector('.mk-mm'), campoMm = cajaMm.querySelector('input'), ayuda = v.querySelector('.mk-ayuda');
      var AYUDA = { flecha: 'Arrastrá desde donde nace la flecha hasta la lesión.', circulo: 'Arrastrá de una esquina a la otra para rodear la lesión.', regla: 'Arrastrá de punta a punta y escribí cuántos mm estimás: la foto sola no da la medida (comparala con la pinza o el asa abiertas).' };
      function ultimaRegla() { for (var k = formas.length - 1; k >= 0; k--) if (formas[k].t === 'regla') return formas[k]; return null; }
      function pintar() {
        capa.innerHTML = LUMEN_PDF.marcasSVG({ w: w, h: h, f: trazo ? formas.concat(trazo) : formas }, 'meet');
        v.querySelectorAll('[data-mt]').forEach(function (b) { var on = b.dataset.mt === herr; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
        ayuda.textContent = AYUDA[herr];
        var rg = ultimaRegla(); cajaMm.hidden = !rg;
        if (rg && document.activeElement !== campoMm) campoMm.value = rg.mm || '';
        v.querySelector('[data-mk="deshacer"]').disabled = !formas.length; v.querySelector('[data-mk="todo"]').disabled = !formas.length;
      }
      function punto(ev) { var r = lienzo.getBoundingClientRect(); return { x: Math.max(0, Math.min(w, (ev.clientX - r.left) / r.width * w)), y: Math.max(0, Math.min(h, (ev.clientY - r.top) / r.height * h)) }; }
      lienzo.addEventListener('pointerdown', function (ev) { ev.preventDefault(); var p = punto(ev); trazo = { t: herr, x1: p.x, y1: p.y, x2: p.x, y2: p.y }; try { lienzo.setPointerCapture(ev.pointerId); } catch (e) {} pintar(); });
      lienzo.addEventListener('pointermove', function (ev) { if (!trazo) return; var p = punto(ev); trazo.x2 = p.x; trazo.y2 = p.y; pintar(); });
      function soltar() {
        if (!trazo) return; var t = trazo; trazo = null;
        var lg = Math.sqrt(Math.pow(t.x2 - t.x1, 2) + Math.pow(t.y2 - t.y1, 2));
        if (lg < Math.max(w, h) / 40) { pintar(); toast('Arrastrá un poco más para dibujar.'); return; }
        ['x1', 'y1', 'x2', 'y2'].forEach(function (k) { t[k] = Math.round(t[k]); });
        if (t.t === 'regla') t.mm = '';
        formas.push(t); pintar();
        if (t.t === 'regla') { campoMm.value = ''; campoMm.focus(); }
      }
      lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', function () { trazo = null; pintar(); });
      campoMm.addEventListener('input', function () { var rg = ultimaRegla(); if (!rg) return; rg.mm = campoMm.value.replace(/[^\d.,]/g, '').replace('.', ',').slice(0, 5); pintar(); });
      v.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-mt],[data-mk]'); if (!b) return; ev.stopPropagation();
        if (b.dataset.mt) { herr = b.dataset.mt; pintar(); return; }
        var a = b.dataset.mk;
        if (a === 'deshacer') { formas.pop(); pintar(); return; }
        if (a === 'todo') { if (confirm('¿Borrar todas las marcas de esta imagen?')) { formas = []; pintar(); } return; }
        if (a === 'guardar') {
          var sin = formas.filter(function (x) { return x.t === 'regla' && !String(x.mm || '').replace(/[,0.]/g, ''); });
          if (sin.length) { toast('Escribí cuántos mm mide la regla, o deshacela.'); campoMm.focus(); return; }
          var mk = (S.est.marcas || []).slice(); while (mk.length < S.est.fotos.length) mk.push(null); mk.length = S.est.fotos.length;
          mk[i] = formas.length ? { w: w, h: h, f: formas } : null;
          S.est.marcas = mk; v.remove(); cambio();
          toast(formas.length ? 'Marcas guardadas: salen en el PDF.' : 'La imagen quedó sin marcas.');
        }
      }, true);
      pintar();
    };
    im.src = src;
  }
  /* ---------- importar un informe ya hecho (20-12-2026) ---------- */
  function bloqueControl() {
    var ev = S.ev, c = S.est.cierre.control || {}, usarApp = !+c.meses || c.usar === 'app';
    var g = ev.criterio ? ev.sugeridoApp : ev.proximo;
    var appTxt = g ? L.enLetras(g.m) : ev.sinPlazoEii ? 'lo definís vos' : 'sin control', appPor = g ? String(g.por || '') : ev.sinPlazoEii ? 'según la colitis o el Crohn' : 'por estos hallazgos';
    var OPS = [3, 6, 12, 24, 36, 60, 120].map(function (m) { return [String(m), L.enLetras(m).replace(/^en /, '')]; });
    var h = '<div class="sec">Próxima endoscopía</div><div class="ctrl" role="radiogroup" aria-label="Qué intervalo usar">' +
      '<button type="button" role="radio" aria-checked="' + usarApp + '" class="ctrl-op' + (usarApp ? ' on' : '') + '" data-ctrl="app"><small>Lo que sugiere la app</small><b>' + esc(appTxt) + '</b><em>' + esc(appPor) + '</em></button>' +
      '<button type="button" role="radio" aria-checked="' + !usarApp + '" class="ctrl-op' + (!usarApp ? ' on' : '') + '" data-ctrl="medico"><small>' + (c.origen === 'informe' ? 'Lo que dice tu informe' : 'Mi criterio') + '</small><b>' + (+c.meses ? esc(L.enLetras(c.meses)) : 'Elegir') + '</b><em>' + (c.origen === 'informe' ? 'del informe importado' : 'lo decidís vos') + '</em></button></div>';
    if (!usarApp) h += '<div class="grilla">' + campo('Intervalo', sel('cierre.control.meses', c.meses, OPS)) + campo('Motivo (sale en el PDF)', '<textarea data-k="cierre.control.texto" rows="2">' + esc(c.texto || '') + '</textarea>', { ancho: 1 }) + '</div>';
    return h;
  }
  var IC_IMP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M12.5 17v-6M10 13.5l2.5-2.5 2.5 2.5"/></svg>';
  /* desde una duda de la tarjeta: ir al lugar exacto, por debajo de la tarjeta y de la barra fija */
  function irAlDato(dd) {
    var ed = $('#editor') || document;
    var obj = ed.querySelector('.campo.falta') || ed.querySelector('.segcab') || ed.querySelector('.imp-card + div');
    if (!obj) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    var barra = $('.barra'), fija = barra && getComputedStyle(barra).position === 'sticky' ? barra.getBoundingClientRect().height : 0;
    window.scrollTo({ top: Math.max(0, obj.getBoundingClientRect().top + window.scrollY - fija - 10), behavior: 'smooth' });
    obj.classList.add('imp-destello'); setTimeout(function () { obj.classList.remove('imp-destello'); }, 1600);
  }
  function tarjetaImportado() {
    var im = S.est.importado, ev = S.ev;
    /* completa solo en «1 · Paciente»; en las otras pestañas, un renglón para no tapar lo que se está cargando */
    if (im.cerrado || S.pes !== 'paciente') return '<button type="button" class="imp-mini" data-importar="ver"><span>' + IC_IMP + '</span>' + (im.cerrado ? 'Importado de «' + esc(im.archivo) + '» · ver la revisión' : 'Revisión del informe importado · ver') + '</button>';
    var c = S.est.cierre.control || {}, difs = [];
    if (+c.meses && c.origen === 'informe') {
      var g = ev.criterio ? ev.sugeridoApp : ev.proximo, dist = !g || +g.m !== +c.meses;
      var incomp = ev.hallazgos.filter(function (x) { return x.incompleto && !x.espera; }).length;
      if (incomp) difs.push('<div class="imp-dif warn"><b>Próxima endoscopía</b><p>Tu informe: <b>' + esc(L.enLetras(c.meses)) + '</b>. La app la va a calcular cuando completes ' + (incomp > 1 ? 'los datos que faltan de ' + incomp + ' hallazgos' : 'los datos que faltan de un hallazgo') + ' (abajo, en «Para firmar falta»); ahí te muestra si coincide con tu informe.</p></div>');
      else       if (dist) difs.push('<div class="imp-dif"><b>Próxima endoscopía</b><p>Tu informe: <b>' + esc(L.enLetras(c.meses)) + '</b>. La app sugiere <b>' + (g ? esc(L.enLetras(g.m)) + '</b> (' + esc(String(g.por || '').toLowerCase()) + ')' : ev.sinPlazoEii ? 'que lo definas vos</b>, según la colitis o el Crohn' : 'no programar control</b> por estos hallazgos') + '.' + (incomp ? ' <i class="imp-prov">Provisoria: falta' + (incomp > 1 ? 'n datos de ' + incomp + ' hallazgos' : 'n datos de un hallazgo') + ' y puede cambiar.</i>' : '') + '</p><div class="ctrl mini"><button type="button" class="ctrl-op' + (c.usar !== 'app' ? ' on' : '') + '" data-ctrl="medico"><b>Usar la de mi informe</b></button><button type="button" class="ctrl-op' + (c.usar === 'app' ? ' on' : '') + '" data-ctrl="app"><b>Usar la de la app</b></button></div><small>Podés poner otro intervalo en «4 · Cierre».</small></div>');
    }
    ev.alertas.filter(function (a) { return (a.tipo === 'err' || a.tipo === 'warn') && a.donde !== 'Recorrido'; }).slice(0, 6).forEach(function (a) {
      difs.push('<div class="imp-dif ' + a.tipo + '"><b>La app advierte' + (a.donde ? ' · ' + esc(a.donde) : '') + '</b><p>' + esc(a.txt) + '</p></div>');
    });
    var sup = (im.dudas || []).filter(function (x) { return /se marc|se ubic|se puso|no dice si fue|sin decir/.test(x.txt); }).concat(im.notas || []);
    var faltan = ev.faltan || [];
    var vistas = im.vistas || {};
    function item(x) { var ok = !!vistas[x.txt]; return '<li><button type="button" class="' + (ok ? 'hecho' : '') + '" data-irimp="' + esc(JSON.stringify({ seg: x.seg || null, pes: x.pes || '', txt: x.txt })) + '">' + (ok ? '<b class="imp-ok-ic" aria-label="revisado">✓</b>' : '') + esc(x.txt) + '<span aria-hidden="true">›</span></button></li>'; }
    return '<section class="imp-card" aria-label="Revisión del informe importado"><header><span class="imp-ic" aria-hidden="true">' + IC_IMP + '</span><div><b>Informe importado</b><small>«' + esc(im.archivo) + '» · ' + (im.fotos ? im.fotos + ' foto' + (im.fotos > 1 ? 's' : '') + ' · ' : '') + (im.ocr ? 'texto leído de la imagen' : 'texto del PDF') + (im.ia ? ' · desarrollo corregido por la ' + esc(im.ia) : '') + '</small></div><button type="button" class="btn chico" data-importar="cerrar">Ya revisé</button></header>' +
      (difs.length ? '<h4>Diferencias con lo que sugiere la app · decidís vos</h4>' + difs.join('') : '<p class="imp-ok">✓ Lo que dice tu informe coincide con lo que sugiere la app.</p>') +
      (sup.length ? '<h4>Lo que la app completó por su cuenta · confirmalo</h4><ul class="imp-lista">' + sup.map(item).join('') + '</ul>' : '') +
      (faltan.length ? '<h4>Para firmar falta · ' + faltan.length + '</h4><ul class="imp-lista falta">' + faltan.slice(0, 8).map(item).join('') + (faltan.length > 8 ? '<li class="meta">…y ' + (faltan.length - 8) + ' más (tocá «Firmar» para ver la lista completa)</li>' : '') + '</ul>' : '<p class="imp-ok">✓ Está todo lo necesario para firmar.</p>') +
      ((im.noLeido || []).length ? '<h4>Frases que la app no supo ubicar</h4><ul class="imp-lista nada">' + im.noLeido.map(function (f) { return '<li>«' + esc(f) + '»</li>'; }).join('') + '</ul><small class="meta">Quedan en el desarrollo del informe; si alguna es un hallazgo, cargalo en su estación.</small>' : '') +
      '<details class="imp-texto"><summary>Ver el texto leído del archivo</summary><pre>' + esc(im.texto || '') + '</pre></details>' +
      '<p class="imp-pie">El desarrollo del informe está en «4 · Cierre» para editarlo. ' + (im.ia ? '' : '<button type="button" class="btn chico" data-importar="ia">Corregir el desarrollo con la IA de Chrome</button>') + '</p></section>';
  }
  function pulirDesarrollo(btn) {
    var txt = S.est.cierre.desarrollo || ''; if (!txt) { toast('No hay desarrollo para corregir.'); return; }
    btn.disabled = true; btn.textContent = 'Corrigiendo…';
    LUMEN_IMPORTAR.pulirConIA(txt).then(function (r) {
      if (!r) { btn.disabled = false; btn.textContent = 'Corregir el desarrollo con la IA de Chrome'; toast('La IA de Chrome no está en este equipo (viene en Chrome de computadora reciente). El texto queda como se leyó: podés editarlo en «4 · Cierre».'); return; }
      S.est.importado.original = txt; S.est.cierre.desarrollo = r; S.est.importado.ia = 'IA de Chrome (en este equipo)'; cambio(); toast('Desarrollo corregido. Revisalo en «4 · Cierre».');
    });
  }
  var importando = false;
  function importarArchivo(file) {
    if (!file || importando) return;
    var esPdf = /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
    if (!esPdf && !/^image\//.test(file.type)) { toast('Adjuntá el informe en PDF o una foto del informe en papel.'); return; }
    var v = dialogo('<div class="imp-prog"><div class="imp-anim" aria-hidden="true"><span></span></div><h3>Importando el informe</h3><p class="imp-arch">' + esc(file.name) + '</p><p id="impPaso" role="status" aria-live="polite">Abriendo el archivo…</p><p class="meta">Se lee en este equipo: el informe no se manda a ningún servidor.</p></div>');
    var dlg = v.querySelector('.dialogo'); dlg.classList.add('imp-dlg');
    function paso(t) { var e = v.querySelector('#impPaso'); if (e) e.textContent = t; }
    var e; importando = true;
    LUMEN_IMPORTAR.leerArchivo(file, paso).then(function (lect) {
      paso('Ordenando paciente, calidad y hallazgos…');
      var r = LUMEN_IMPORTAR.interpretar(lect, S.est.tipo);
      if (!r.hallazgos.length && !r.paciente.nombre && String(r.cierre.desarrollo || '').length < 40) throw new Error('No encontré el texto de un informe endoscópico en «' + file.name + '».');
      if (S.est.paciente.nombre && !esEjemplo(S.est) && !S.est.firmado) guardarEnLista();
      e = nuevo(r.tipo, r.paciente);
      Object.keys(r.calidad).forEach(function (k) { e.calidad[k] = r.calidad[k]; });
      e.vistos = r.vistos; e.hallazgos = r.hallazgos; if (r.uge) e.uge = r.uge; if (r.retro) e.retro = r.retro;
      Object.keys(r.cierre).forEach(function (k) { e.cierre[k] = r.cierre[k]; });
      if (e.cierre.control) e.cierre.control.usar = 'medico';
      e.fotos = (lect.fotos || []).slice(0, MAX_FOTOS); e.marcas = [];
      e.importado = { archivo: file.name, cuando: Date.now(), ocr: !!lect.ocr, hojas: lect.hojas || 1, fotos: e.fotos.length, dudas: r.dudas, notas: r.notas, noLeido: r.noLeido, texto: String(lect.texto || '').slice(0, 20000), ia: '' };
      if (lect.esFoto) e.importado.notas.push({ txt: 'Importaste una foto del informe: las imágenes del endoscopio no se pueden separar de la hoja. Agregalas en «4 · Cierre» → Imágenes.', pes: 'cierre' });
      if ((lect.fotos || []).length > MAX_FOTOS) e.importado.notas.push({ txt: 'El archivo trae ' + lect.fotos.length + ' fotos: se copiaron las primeras ' + MAX_FOTOS + '. Podés cambiarlas en «4 · Cierre».', pes: 'cierre' });
      LUMEN_FIRMA.registrar(e.id, 'Informe importado', file.name + ' · ' + (lect.ocr ? 'texto leído de la imagen' : 'texto del PDF') + ' · ' + e.hallazgos.length + ' hallazgo(s) · ' + e.fotos.length + ' foto(s)', quienAud());
      paso('Pasando el desarrollo por la IA de Chrome…');
      return LUMEN_IMPORTAR.pulirConIA(e.cierre.desarrollo || '').then(function (txt) { if (txt) { e.importado.original = e.cierre.desarrollo; e.cierre.desarrollo = txt; e.importado.ia = 'IA de Chrome (en este equipo)'; } });
    }).then(function () {
      importando = false; v.remove(); S.est = e; if (e.tipo === 'eda') sincronizarReparos(); S.seg = null; S.pes = 'paciente'; S.ia = { estado: '', texto: '' }; S.historico = false;
      cambio(); irMovil('colEditor'); window.scrollTo({ top: 0, behavior: 'smooth' });
      toast('Informe importado: revisá la tarjeta de arriba antes de firmar.');
    }, function (err) {
      importando = false;
      var msj = err && err.message ? String(err.message) : String(err || '');
      /* los mensajes de las librerías vienen en inglés: se traducen a algo que se entienda */
      if (/password/i.test(msj)) msj = 'El PDF tiene contraseña. Abrilo, guardalo sin contraseña y volvé a importarlo.';
      else if (/invalid|corrupt|missing|unexpected|structure|xref|format/i.test(msj) || !/[áéíóúñ]|No |no /.test(msj)) msj = 'El archivo «' + file.name + '» no se pudo abrir: puede estar dañado o no ser un PDF de verdad.';
      dlg.innerHTML = '<div class="imp-prog"><h3>No se pudo importar</h3><p>' + esc(msj) + '</p><p class="meta">Probá con el PDF original del equipo (no una foto de la pantalla). Si el informe está en papel, sacale una foto derecha y con buena luz.</p><p><button class="btn prim" data-cerrar="1">Cerrar</button></p></div>';
    });
  }
  /* las columnas quedan fijas justo debajo de la barra, mida lo que mida (uno, dos o tres renglones) */
  function altoBarra() { var b = $('.barra'); if (b) document.documentElement.style.setProperty('--barra', b.offsetHeight + 'px'); }
  altoBarra(); window.addEventListener('resize', altoBarra); if (window.ResizeObserver && $('.barra')) new ResizeObserver(altoBarra).observe($('.barra'));
  /* ---------- PDF de E-BA adjunto (25-12-2026) ----------
     est.adjunto = { nombre, dni, hojas: [imágenes] }. Entra en la huella de la firma y se guarda como las fotos: cada hoja una sola vez. */
  function soloNum(d) { return String(d || '').replace(/\D/g, ''); }
  function adjuntoAjeno() { var a = S.est.adjunto; return !!a && a.dni !== soloNum(S.est.paciente.dni); }
  /* orden de histopatología: una por estudio, con los frascos ya numerados */
  function botonOrden() {
    var n = S.ev.frascos.length;
    return '<button type="button" class="btn" data-orden="1"' + (n ? '' : ' disabled') + '>Orden de histopatología' + (n ? ' · ' + n + (n > 1 ? ' muestras' : ' muestra') : '') + '</button>';
  }
  function cajaOrden() {
    var n = S.ev.frascos.length, f = S.ev.hallazgos.filter(function (h) { return h.incompleto && !h.espera; }).length;
    return '<div class="sec">Orden de histopatología</div><p>' + botonOrden() + '</p><p class="meta">' + (n ? 'Se arma sola con las muestras que marcaste. Revisala e imprimila.' + (f ? ' Falta' + (f > 1 ? 'n' : '') + ' completar ' + f + ' hallazgo' + (f > 1 ? 's' : '') + ': sus muestras todavía no figuran.' : '') : 'Se prende cuando marcás una biopsia o una resección en algún hallazgo.') + '</p>';
  }
  function verOrden() {
    var e = S.est, ev = L.evaluar(e); if (!ev.frascos.length || document.querySelector('.vista-pdf')) return;
    LUMEN_FIRMA.registrar(e.id, 'Orden de histopatología abierta', ev.frascos.length + ' muestras', quienAud());
    mostrarDoc(LUMEN_ORDEN.documento(e, ev, cfgPDF(e)), 'Orden de histopatología', 'orden de histopatología');
  }
  function cajaAdjunto() {
    var a = S.est.adjunto, h = '<div class="sec">Protocolo de Barrett (E-BA)</div>';
    if (!a) return h + (S.est.firmado ? '<p class="meta">Este informe no tiene un PDF adjunto.</p>' : '<p><label class="btn">Adjuntar PDF de E-BA<input type="file" accept="application/pdf,.pdf" id="fAdj" style="display:none"></label></p><p class="meta">Sus hojas se suman al final del informe, tal como salieron de E-BA, y quedan protegidas por tu firma.</p>');
    return h + '<div class="adj' + (adjuntoAjeno() ? ' mal' : '') + '"><img src="' + a.hojas[0] + '" alt="Primera hoja del PDF adjunto"><div><b>' + esc(a.nombre) + '</b><p class="meta">' + (adjuntoAjeno() ? 'El DNI de este PDF ya no coincide con el del informe. Revisá el DNI o quitá el adjunto.' : a.hojas.length + ' hoja' + (a.hojas.length > 1 ? 's' : '') + ' · va al final del informe · el DNI coincide') + '</p>' + (S.est.firmado ? '' : '<button type="button" class="btn chico peligro" data-adj="quitar">Quitar</button>') + '</div></div>';
  }
  var leyendoAdj = false;
  function adjuntar(f) {
    var e = S.est, d = soloNum(e.paciente.dni);
    if (!f || e.firmado || leyendoAdj) return;
    if (!d) { toast('Completá primero el DNI en «1 · Paciente»: la app lo compara con el del PDF.'); return; }
    leyendoAdj = true; toast('Leyendo el PDF…');
    LUMEN_IMPORTAR.hojasPdf(f).then(function (r) {
      if (S.est.id !== e.id || S.est.firmado) return;
      var t = r.texto.replace(/[.\s]/g, '');
      if (!/E-BA/.test(t) || !/Protocolodeesófago/i.test(t.normalize('NFC'))) { toast('Ese PDF no es un informe médico de E-BA.'); return; }
      if (!new RegExp('(^|\\D)' + d + '(\\D|$)').test(t) || soloNum(S.est.paciente.dni) !== d) { toast('No se adjuntó: el DNI del PDF no coincide con el de este informe.'); return; }
      S.est.adjunto = { nombre: f.name, dni: d, hojas: r.hojas, v: S.est.version || 1 }; cambio();
      if (!S.est.adjunto) return;
      LUMEN_FIRMA.registrar(e.id, 'PDF de E-BA adjuntado', r.hojas.length + ' hoja(s)', quienAud());
      toast('PDF adjuntado: ' + r.hojas.length + ' hoja' + (r.hojas.length > 1 ? 's' : '') + '.');
    }).catch(function (x) { toast(x && x.message === 'largo' ? 'Ese PDF tiene más de 8 hojas: no es un informe de E-BA.' : x && x.message === 'pesado' ? 'Ese PDF pesa demasiado para adjuntarlo.' : 'No se pudo leer ese PDF. Revisá internet y probá de nuevo.'); }).then(function () { leyendoAdj = false; });
  }
  document.addEventListener('change', function (x) { if (x.target.id === 'fAdj') { adjuntar(x.target.files[0]); x.target.value = ''; } });
  document.addEventListener('click', function (x) { if (!x.target.closest('[data-adj]') || S.est.firmado) return; delete S.est.adjunto; cambio(); LUMEN_FIRMA.registrar(S.est.id, 'PDF de E-BA quitado', '', quienAud()); });
  function cargarFotos(files) {
    var lista = Array.prototype.slice.call(files).slice(0, MAX_FOTOS - (S.est.fotos || []).length);
    var pend = lista.length; if (!pend) { toast('Máximo ' + MAX_FOTOS + ' imágenes.'); return; }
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
  /* ---------- firma electrónica: sello con QR, integridad y auditoría ---------- */
  function urlVerif(e) {
    var f = e.firmado, base = location.href.split('#')[0].split('?')[0];
    base = base.replace(/[^\/]*$/, '');
    return base + 'verificar.html#c=' + f.codigo + '&f=' + f.cuando + '&h=' + f.huella.slice(0, 16) + '&t=' + e.tipo + (f.matricula ? '&m=' + encodeURIComponent(f.matricula) : '');
  }
  function selloDatos(e) {
    var aud = LUMEN_FIRMA.delEstudio(e.id);
    return Promise.all([e.firmado && e.firmado.huella ? LUMEN_FIRMA.huella(e) : Promise.resolve(null), LUMEN_FIRMA.verificarCadena()]).then(function (r) {
      var f = e.firmado && e.firmado.codigo ? e.firmado : null;
      return { firmado: f, integro: f ? r[0] === f.huella : null, qr: f ? LUMEN_QR.svg(urlVerif(e)) : '', url: f ? urlVerif(e) : '', auditoria: aud, cadena: r[1] };
    });
  }
  function horaCorta(ms) { return new Date(ms).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }); }
  function pintarSello() {
    var caja = $('#selloApp'); if (!caja) return;
    var e = S.est;
    selloDatos(e).then(function (sd) {
      var est = !sd.firmado && e.firmado ? ['ok', '✓', 'Firmado (sin código)', 'Firmado con una versión anterior de LUMEN, antes de la firma con QR. Para tener código y QR: «Modificar informe» y volver a firmar.'] : sd.firmado ? (sd.integro ? ['ok', '✓', 'Firmado e íntegro', 'El contenido coincide con la huella del momento de la firma.'] : ['mal', '!', 'Alterado después de firmar', 'El contenido no coincide con la huella de la firma.']) : ['sin', '○', 'Sin firmar', 'Cuando firmes, se genera el código, la huella y el QR.'];
      var h = '<div class="sello-app ' + est[0] + '"><div class="sa-cab"><span class="sa-est">' + est[1] + '</span><div><b>' + est[2] + '</b><small>' + est[3] + '</small></div></div>';
      if (sd.firmado) h += '<div class="sa-cuerpo"><div class="sa-qr">' + sd.qr + '</div><div class="sa-datos"><span class="sa-k">Firma electrónica · Ley 25.506</span><code>' + esc(sd.firmado.codigo) + '</code><span>' + horaCorta(sd.firmado.cuando) + (sd.firmado.matricula ? ' · M.P. ' + esc(sd.firmado.matricula) : '') + '</span>' + (sd.firmado.usuario ? '<span>Firmó con la cuenta <b>' + esc(sd.firmado.usuario) + '</b></span>' : '') + '<span class="sa-k">Huella SHA-256</span><code class="sa-h">' + esc(sd.firmado.huella.slice(0, 32)) + '…</code><a href="' + esc(sd.url) + '" target="_blank" rel="noopener">Abrir la verificación</a></div></div>';
      h += '<div class="sa-k" style="margin-top:12px">Auditoría de este informe</div><ol class="sa-linea">' + (sd.auditoria.length ? sd.auditoria.slice().reverse().map(function (a, i) { var lis = '<li class="' + (i >= 6 ? 'mas ' : '') + (/anulada|eliminado|Modificación/.test(a.evento) ? 'mal' : /[Ff]irmad/.test(a.evento) ? 'ok' : '') + '"><b>' + esc(a.evento) + '</b><span>' + horaCorta(a.cuando) + (a.detalle ? ' · ' + esc(a.detalle) : '') + (a.quien ? ' · ' + esc(a.quien) : '') + '</span></li>'; return lis; }).join('') + (sd.auditoria.length > 6 ? '<li class="ver-mas"><button class="lnk2" data-aud="todo">Ver los ' + sd.auditoria.length + ' registros</button></li>' : '') : '<li><span>Todavía no hay registros de este informe.</span></li>') + '</ol>';
      h += '<div class="sa-cadena ' + (sd.cadena.ok ? 'ok' : 'mal') + '">' + (sd.cadena.ok ? '🔒 Registro de auditoría íntegro · ' + sd.cadena.total + ' entradas encadenadas, ninguna borrada ni cambiada' : (sd.cadena.faltan ? '⚠ Faltan ' + sd.cadena.faltan + ' entrada(s) del registro de auditoría: alguien lo borró' : '⚠ El registro de auditoría fue alterado en la entrada ' + sd.cadena.rota)) + ' <button class="lnk2" data-aud="bajar">Descargar auditoría</button></div></div>';
      caja.innerHTML = h;
    });
  }
  function verPDF(modo) {
    var e = S.est;
    LUMEN_FIRMA.registrar(e.id, 'PDF abierto', modo === 'paciente' ? 'versión paciente' : modo === 'medico' ? 'hoja del médico' : 'completo', quienAud());
    selloDatos(e).then(function (sd) { verPDF2(modo, sd); });
  }
  function verPDF2(modo, sd) {
    var e = S.est, ev = L.evaluar(e), cfg = cfgPDF(e); cfg.sello = sd; if (e.firmado && !e.firmado.codigo) cfg.firmadoViejo = e.firmado.cuando;
    mostrarDoc(LUMEN_PDF.documento(e, ev, modo, cfg), modo === 'paciente' ? 'PDF para el paciente' : modo === 'medico' ? 'Hoja del médico' : 'PDF completo', modo);
  }
  function mostrarDoc(html, titulo, modo) {
    var e = S.est, cap = document.createElement('div'); cap.className = 'vista-pdf';
    cap.innerHTML = '<div class="vp-barra"><b>' + titulo + '</b>' + (e.firmado ? '' : '<span class="sello">Borrador: falta tocar «Firmar informe» (o se cambió algo después de firmar)</span>') + '<span style="flex:1"></span><button class="btn prim" data-vp="imp">Imprimir / Guardar PDF</button><button class="btn" data-vp="cerrar">Cerrar</button></div><iframe title="Vista previa del PDF"></iframe>';
    document.body.appendChild(cap);
    var fr = cap.querySelector('iframe'); fr.srcdoc = html;
    cap.addEventListener('click', function (x) {
      var b = x.target.closest('[data-vp]'); if (!b) return;
      if (b.dataset.vp === 'cerrar') { cap.remove(); return; }
      LUMEN_FIRMA.registrar(e.id, 'PDF impreso o guardado', modo, quienAud());
      try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (err) { var w = window.open('', '_blank'); if (w) { w.document.write(html); w.document.close(); w.focus(); w.print(); } }
    });
  }
  /* ---------- entrega al paciente con un QR (22-12-2026) ----------
     Un QR por paciente y día (VEDA y/o VCC). Lo firmado se publica cifrado; lo rojo espera a que el médico hable con el paciente. */
  var TRAZO = {
    qr: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4M8 8h3v3H8zM13 13h3v3h-3zM14 8h2M8 14v2"/>',
    eda: '<path d="M10 3v5c0 2.5-5 3.500-5 8a5 5 0 0 0 9 3c1.500-2 6-2.500 6-8a4 4 0 0 0-6-3.500"/>',
    vcc: '<path d="M5 20V8a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v7a3 3 0 0 1-3 3h-3v3M9 20V9a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v5"/>',
    imp: '<path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-2M7 14h10v6H7z"/>',
    ojo: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
    no: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>',
    act: '<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L20 9.400M20 4.500v5h-5"/>'
  };
  function ICO(n) { return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + TRAZO[n] + '</svg>'; }
  function cajaEntrega() {
    if (!LUMEN_NUBE.hayConfig()) return '';
    return '<div class="entrega no-imp"><span class="en-ic">' + ICO('qr') + '</span><div><b>Entrega al paciente</b><small>Un solo QR para la VEDA y la VCC del día</small></div><button class="btn prim" data-qrpac="1">Abrir QR</button></div>';
  }
  function claveDia(p) { return LUMEN_ENTREGA.num(p.dni) + '_' + p.fecha; }
  /* El QR del paciente para este informe. Si el DNI o la fecha se corrigieron después de imprimirlo, el MISMO papel pasa a abrir con el número nuevo.
     Si el número viejo era el de otra persona que también se atendió ese día, su QR no se toca: solo se le saca este informe. */
  function buscarAcceso(e) {
    var p = e.paciente, k = claveDia(p), viejas = [LUMEN_ENTREGA.doc(p.dni) + '_' + p.fecha], quienEs = LUMEN_DB.norm(p.nombre);
    return Promise.all([LUMEN_NUBE.acceso(k), LUMEN_NUBE.datosAnteriores(e.id, e.version || 1)]).then(function (r) {
      var a = r[0];
      r[1].forEach(function (x) { if (x.dni) viejas.push(LUMEN_ENTREGA.num(x.dni) + '_' + x.fecha, x.dni + '_' + x.fecha); });
      viejas = viejas.filter(function (x, i) { return x !== k && viejas.indexOf(x) === i; });
      return viejas.reduce(function (pr, kv) {
        return pr.then(function () { return LUMEN_NUBE.acceso(kv); }).then(function (v) {
          if (!v) return;
          var c = kv.lastIndexOf('_');
          return LUMEN_NUBE.firmadosDelDia(kv.slice(0, c).replace(/\D/g, ''), kv.slice(c + 1)).then(function (l) {
            if (l.some(function (x) { return x.id !== e.id && x.nombreN !== quienEs; })) return LUMEN_NUBE.cabezal(v.id).then(function (cab) { var ya = cab && (cab.est || {})[e.id]; return ya && ya.n ? LUMEN_NUBE.ocultarEntrega(v, { id: e.id, tipo: e.tipo }, ya) : null; });
            if (a) return LUMEN_NUBE.anularAcceso(kv, v);
            return LUMEN_NUBE.mudarAcceso(kv, k, v).then(function (n) { a = n; LUMEN_FIRMA.registrar(e.id, 'QR del paciente actualizado', 'el DNI o la fecha se corrigieron: el mismo papel abre con los datos nuevos', quienAud()); });
          });
        });
      }, Promise.resolve()).then(function () { return a; });
    });
  }
  /* se lee lo publicado igual que lo lee el teléfono del paciente, con el DNI del informe: { idEstudio: motivo } de lo que no abre */
  function comprobar(a, p, l) {
    var ids = l.filter(function (s) { return s.st === 'listo'; }).map(function (s) { return s.id; });
    if (!ids.length) return Promise.resolve(null);
    return LUMEN_ENTREGA.pedir(a.id).then(function (cab) { if (!cab) throw new Error('red'); return LUMEN_ENTREGA.abrirTodo(a.id, a.clave, p.dni, cab, ids.filter(function (i) { return cab.est[i] && cab.est[i].n; })); }).then(function (o) { return o.fallas; });
  }
  /* entrega y comprueba; lo que no abre se vuelve a mandar una vez */
  function entregarSeguro(k, a, p) {
    return entregarDia(k, a, p).then(function (l) {
      return comprobar(a, p, l).then(function (f) {
        var mal = f ? Object.keys(f).filter(function (i) { return f[i] !== 'red'; }) : [];
        if (!mal.length) return f;
        return entregarDia(k, a, p, mal).then(function (l2) { l = l2; return comprobar(a, p, l); });
      }).then(function (f) { l.prueba = !f ? '' : Object.keys(f).length ? 'mal' : 'ok'; return l; }, function () { l.prueba = 'red'; return l; });
    });
  }
  var EST_N = { eda: 'VEDA', vcc: 'VCC' }, EST_L = { eda: 'Endoscopía alta', vcc: 'Colonoscopía' };
  /* noticias que se dan en persona: lo rojo y todo lo que afirme o deje en duda cáncer o lesión sospechosa (lo decide el motor, leyendo la frase) */
  function delicado(e, ev) { return L.delicados(e, ev).length > 0; }
  /* publica lo firmado que falte; devuelve el estado de cada estudio del día */
  function entregarDia(k, a, p, deNuevo) {
    var salida = [];
    return Promise.all([LUMEN_NUBE.cabezal(a.id), LUMEN_NUBE.firmadosDelDia(String(p.dni).replace(/\D/g, ''), p.fecha)]).then(function (r) {
      var cab = r[0] || { est: {} }, llave = null;
      return r[1].reduce(function (pr, x) {
        return pr.then(function () {
          var ya = (cab.est || {})[x.id];
          if (ya && ya.n && ya.v >= x.version && (deNuevo || []).indexOf(x.id) < 0) { salida.push({ id: x.id, t: x.tipo, st: 'listo', l: ya.l }); return; }
          return LUMEN_NUBE.traer(x.clave).then(function () { return LUMEN_DB.abrir(x.clave); }).then(function (e) {
            var ev = L.evaluar(e);
            var por = L.delicados(e, ev);
            if (e.adjunto) por.push({ donde: 'PDF adjunto', palabra: '', frase: 'Protocolo de Barrett (E-BA), con términos médicos: revisalo antes de que lo vea', firme: false });
            if (por.length && (a.hablado || []).indexOf(x.clave) < 0) { salida.push({ id: x.id, clave: x.clave, t: x.tipo, st: 'hablar', por: por }); return ya && ya.n ? LUMEN_NUBE.ocultarEntrega(a, x, ya).then(function () { return null; }) : null; }
            return selloDatos(e).then(function (sd) {
              x.ctl = { b: ev.esperaAP, f: e.paciente.fecha }; /* para METRIA: solo el plazo del próximo control, nunca el hallazgo */
              if (ev.proximo) x.ctl.m = Math.min(240, Math.max(1, Math.round(ev.proximo.m))); else if (ev.nivelMax < 2) x.ctl.m = 0;
              if (ev.nivelMax >= 3 || (!ev.proximo && delicado(e, ev))) x.ctl.u = true; /* «Actuar pronto»: METRIA lo pone en Urgente, sin decir qué es */
              /* algo importante sin plazo cargado: no se dice «sin control» */
              x.tto = L.tratamientoMedico(e, ev); /* para «Tratamiento sugerido» de METRIA: sale cifrado con la misma llave que el informe (QR + DNI) */
              var cfg = cfgPDF(e); cfg.sello = sd; /* el paciente recibe el mismo documento que imprime y guarda LUMEN, sin quitarle nada */
              return { tipo: e.tipo, fecha: e.paciente.fecha, nombre: e.paciente.nombre, version: e.version || 1, dibujo: typeof LUMEN_DIBUJO === 'undefined' ? null : LUMEN_DIBUJO.armar(e, ev) /* para «Ver mi estudio en dibujos»: cifrado con el informe */, simple: LUMEN_PDF.documento(e, ev, 'paciente', cfg), medico: LUMEN_PDF.documento(e, ev, 'medico', cfg) };
            });
          }).then(function (carga) {
            if (!carga) return;
            return (llave || (llave = LUMEN_ENTREGA.llave(a.id, a.clave, p.dni))).then(function (ll) { return LUMEN_ENTREGA.cifrar(ll, a.id + '|' + x.id, LUMEN_ENTREGA.juntarFotos(carga)).then(function (tr) { return LUMEN_ENTREGA.cifrar(ll, a.id + '|' + x.id + '|tto', x.tto).then(function (c) { x.ctl.r = c.join(''); return tr; }); }); }).then(function (tr) { return LUMEN_NUBE.publicarEntrega(a, x, tr, ya); }).then(function (lote) {
              salida.push({ id: x.id, t: x.tipo, st: 'listo', l: lote });
              LUMEN_FIRMA.registrar(x.id, 'Entregado al paciente por QR', EST_N[x.tipo] + ' · versión ' + x.version, quienAud()).then(function () { nubeSync(); });
            });
          });
        });
      }, Promise.resolve());
    }).then(function () {
      (a.espera || []).forEach(function (t) { if (!salida.some(function (s) { return s.t === t; })) salida.push({ t: t, st: 'firma' }); });
      return salida;
    });
  }
  function entregarSiHayQR(e) {
    var p = e.paciente; if (esEjemplo(e) || !perfil() || !LUMEN_ENTREGA.doc(p.dni)) return;
    var k = claveDia(p);
    return buscarAcceso(e).then(function (a) {
      if (!a) return;
      return entregarSeguro(k, a, p).then(function (l) {
        var m = l.filter(function (s) { return s.id === e.id; })[0];
        toast(m && m.st === 'listo' && l.prueba !== 'mal' ? 'El paciente ya puede ver este informe con su QR.' : m && m.st === 'hablar' ? 'El paciente todavía NO ve este informe: abrí «QR para el paciente» y mirá por qué.' : 'El informe todavía no llegó al paciente. Abrí «QR para el paciente» para reintentar.');
      });
    }).catch(function () { toast('El informe quedó firmado, pero todavía no llegó al paciente. Abrí «QR para el paciente» para reintentar.'); });
  }
  /* recorrido del paciente con cada informe: firmado, entró, leyó, guardó (la primera vez de cada cosa) */
  function recorridoPac(s) {
    var u = s.uso || {}, primero = function (a, b) { var l = [a, b].filter(Boolean); return l.length ? Math.min.apply(null, l) : 0; };
    var pasos = [['Firmado', s.st !== 'firma'], ['Entró', u.abrio], ['Leyó', primero(u.simple, u.medico)], ['Guardó', primero(u.pdf_simple, u.pdf_medico)]];
    var h = '<ol class="tq-rec">' + pasos.map(function (x) {
      var d = x[1] && x[1] !== true ? new Date(x[1]) : null;
      return '<li class="' + (x[1] ? 'ok' : '') + '"><i>' + (x[1] ? '✓' : '') + '</i><b>' + x[0] + '</b><small>' + (d ? d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) + '<br>' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) : x[1] ? '' : '<span class="solo-voz">todavía no</span>') + '</small></li>';
    }).join('') + '</ol>';
    if (s.st !== 'listo') return h;
    if (!s.uso) return h + '<p class="tq-nota">No se pudo consultar si el paciente entró.</p>';
    var ley = [u.simple && 'la explicación simple', u.medico && 'el informe médico'].filter(Boolean);
    return h + '<p class="tq-nota">' + (!u.abrio ? 'Ya lo puede ver. Todavía no entró.' : ley.length ? 'Leyó ' + ley.join(' y ') + '.' : 'Entró, pero todavía no abrió este informe.') + '</p>';
  }
  /* por qué un informe espera: el hallazgo o la frase exacta, para que el médico decida sin adivinar */
  function porQue(s) {
    var firme = s.por.some(function (x) { return x.firme; }), vistas = {};
    var li = s.por.filter(function (x) { return !vistas[x.frase] && (vistas[x.frase] = 1); }).slice(0, 3).map(function (x) {
      var f = x.frase, i = x.palabra ? f.indexOf(x.palabra) : -1, d = Math.max(0, i - 50), h = Math.min(f.length, (i < 0 ? 0 : i + x.palabra.length) + 50);
      return '<li><small>' + esc(x.donde) + '</small>' + (i < 0 ? esc(f) : '«' + (d ? '…' : '') + esc(f.slice(d, i)) + '<mark>' + esc(x.palabra) + '</mark>' + esc(f.slice(i + x.palabra.length, h)) + (h < f.length ? '…' : '') + '»') + '</li>';
    }).join('');
    return '<p class="tq-nota"><b>El paciente todavía no lo ve.</b> ' + (firme ? 'Hay un hallazgo para conversar en persona:' : 'No hay un hallazgo grave cargado, pero el texto que va a leer dice:') + '</p><ul class="tq-porque">' + li + '</ul><button class="btn tq-hablar' + (firme ? '' : ' suave') + '" data-hablado="' + esc(s.clave) + '" data-firme="' + (firme ? 1 : '') + '">' + (firme ? 'Ya hablé con el paciente' : 'Lo revisé: puede verlo') + '</button>';
  }
  /* sin internet la nube espera sin avisar: a los 25 segundos se ofrece reintentar */
  function conLimite(pr) { return Promise.race([pr, new Promise(function (ok, mal) { setTimeout(function () { mal(new Error('La base no responde. Revisá internet y reintentá.')); }, 25000); })]); }
  function verEntrega() {
    var e = S.est, p = e.paciente, falta = esEjemplo(e) ? 'Los ejemplos no se entregan: probalo con un informe propio.' : !p.nombre || !LUMEN_ENTREGA.doc(p.dni) || !p.fecha ? 'Completá primero nombre, DNI y fecha en «1 · Paciente». El DNI es la segunda llave: sin él, el QR no abre.' : S.historico ? 'Estás viendo una versión anterior. Abrí la vigente desde «Guardados».' : '';
    if (falta) { dialogo('<h3>QR para el paciente</h3><p>' + falta + '</p><div class="pie"><button class="btn" data-cerrar="1">Entendido</button></div>'); return; }
    if (!perfil()) { toast('Ingresá con tu cuenta para entregar el informe.'); verNube(); return; }
    var k = claveDia(p), acc = null;
    dialogo('<header class="tq-cab"><div><span>Entrega al paciente</span><h3>' + esc(p.nombre) + '</h3><p>DNI ' + esc(p.dni) + ' · ' + fechaLarga(p.fecha) + '</p></div><button type="button" class="tq-x" data-cerrar="1">Cerrar ✕</button></header><div id="enC"><p class="meta">Un momento…</p></div>', function (v) {
      v.querySelector('.dialogo').classList.add('tq');
      var c = v.querySelector('#enC');
      function mal(er) { c.innerHTML = '<p><b>No se pudo completar.</b> ' + esc(/permission/i.test((er && (er.code || er.message)) || '') ? 'La base no lo permitió: falta publicar las reglas nuevas.' : (er && er.message) || 'Revisá la conexión.') + '</p><p><button class="btn prim" data-en="reint">Reintentar</button></p>'; }
      function crear() {
        var sel = [e.tipo];
        c.innerHTML = '<div class="tq-crear"><h4>¿Qué estudios se hace hoy?</h4><div class="tq-est">' + ['eda', 'vcc'].map(function (t) { return '<button type="button" class="' + (t === e.tipo ? 'on' : '') + '" aria-pressed="' + (t === e.tipo) + '" data-ent="' + t + '">' + ICO(t) + '<span><b>' + EST_N[t] + '</b><small>' + EST_L[t] + '</small></span><i></i></button>'; }).join('') + '</div><p class="tq-nota">Podés marcar los dos aunque falte escribir uno: se suma solo a este QR cuando lo firmás.</p><p class="tq-dni"><strong>' + esc(LUMEN_ENTREGA.puntos(p.dni)) + '</strong><span>Con este DNI lo va a abrir. Si está mal, cerrá y corregilo en «1 · Paciente».</span></p><label class="en-ok"><input type="checkbox" id="enOk"><span>El paciente aceptó recibir sus informes por este QR</span></label><button class="btn prim tq-pri" data-en="crear" disabled>' + ICO('qr') + '<span>Crear QR</span></button></div>';
        var b = c.querySelector('[data-en=crear]'), ok = c.querySelector('#enOk');
        function ver() { b.disabled = !ok.checked || !sel.length; }
        ok.onchange = ver;
        c.querySelectorAll('[data-ent]').forEach(function (x) { x.onclick = function () { var i = sel.indexOf(x.dataset.ent); if (i >= 0) sel.splice(i, 1); else sel.push(x.dataset.ent); x.classList.toggle('on', i < 0); x.setAttribute('aria-pressed', i < 0); ver(); }; });
        b.onclick = function () { b.disabled = true; b.lastChild.textContent = 'Creando…'; LUMEN_NUBE.crearAcceso(k, ['eda', 'vcc'].filter(function (t) { return sel.indexOf(t) >= 0; }), /^\d+$/.test(LUMEN_ENTREGA.num(p.dni))).then(function (a) { acc = a; LUMEN_FIRMA.registrar(e.id, 'QR para el paciente creado', 'aceptado por el paciente', quienAud()); return mostrar(); }).catch(mal); };
      }
      function mostrar() {
        var url = esc(LUMEN_ENTREGA.url(acc));
        c.innerHTML = '<div class="tq-cuerpo"><section class="tq-qr"><div class="tq-marco">' + LUMEN_QR.svg(LUMEN_ENTREGA.url(acc)) + '</div><p><b>Se escanea con la cámara</b>y se abre con este DNI:</p><p class="tq-dni" id="enD"><strong>' + esc(LUMEN_ENTREGA.puntos(p.dni)) + '</strong><span>Comprobando…</span></p></section><section class="tq-inf"><div class="tq-tit"><h4>Recorrido del paciente</h4><button type="button" class="tq-act" data-en="reint">' + ICO('act') + '<span>Actualizar</span></button></div><div id="enE" aria-live="polite"><p class="meta">Revisando los informes…</p></div></section></div>' +
          '<footer class="tq-pie"><button class="btn prim tq-pri" data-en="imp">' + ICO('imp') + '<span>Imprimir para el paciente</span></button><a class="btn" href="' + url + '&m=1" target="_blank" rel="noopener">' + ICO('ojo') + '<span>Ver como paciente</span></a><button class="btn tq-anular" data-en="anular">' + ICO('no') + '<span>Anular QR</span></button></footer>';
        return conLimite(nubeSync().then(function () { return entregarSeguro(k, acc, p); })).then(function (l) {
          return LUMEN_NUBE.aperturas(acc, l).then(function (us) { l.forEach(function (s) { s.uso = us[s.id]; }); return l; }, function () { return l; });
        }).then(function (l) {
          c.querySelector('#enD').className = 'tq-dni ' + l.prueba;
          c.querySelector('#enD span').textContent = { ok: '✓ Comprobado: abre', mal: 'No abre: tocá «Actualizar»', red: 'No se pudo comprobar ahora' }[l.prueba] || 'Se comprueba solo cuando el informe se entrega';
          var T = { listo: 'Disponible', firma: 'Falta firmar', hablar: 'En espera' };
          c.querySelector('#enE').innerHTML = l.sort(function (a, b) { return a.t < b.t ? -1 : 1; }).map(function (s) {
            return '<article class="tq-inf-e ' + s.st + '"><div class="tq-e-cab">' + ICO(s.t) + '<div><b>' + EST_N[s.t] + '</b><small>' + EST_L[s.t] + '</small></div><em>' + T[s.st] + '</em></div>' +
              (s.st === 'firma' ? '<p class="tq-nota">' + (s.t === e.tipo && !e.firmado ? 'Cuando firmes este informe, se suma solo a este QR.' : 'Cuando lo escribas y lo firmes, se suma solo a este QR.' + (s.t !== e.tipo ? ' Para empezarlo, tocá «' + (s.t === 'vcc' ? 'VCC · colon' : 'VEDA · alta') + '» arriba de todo.' : '')) + '</p>' :
                s.st === 'hablar' ? porQue(s) : recorridoPac(s)) + '</article>';
          }).join('');
        }).catch(function () { c.querySelector('#enE').innerHTML = '<p>El QR sirve, pero no se pudo revisar si los informes ya llegaron. <button class="btn chico" data-en="reint">Reintentar</button></p>'; });
      }
      function arrancar() { return conLimite(nubeSync().then(function () { return buscarAcceso(e); })).then(function (a) { acc = a; return a ? mostrar() : crear(); }).catch(mal); }
      v.addEventListener('click', function (x) {
        var b = x.target.closest('[data-en],[data-hablado]'); if (!b) return;
        if (b.dataset.hablado) { b.disabled = true; LUMEN_NUBE.marcarHablado(k, acc, b.dataset.hablado).then(function () { LUMEN_FIRMA.registrar(b.dataset.hablado.split('@')[0], b.dataset.firme ? 'Hallazgo conversado con el paciente' : 'Texto revisado por el médico', 'se habilita la entrega por QR', quienAud()); return mostrar(); }).then(function () { colaAP(b.dataset.hablado); }).catch(mal); return; }
        if (b.dataset.en === 'reint') { arrancar(); return; }
        if (b.dataset.en === 'imp') { imprimirQR(acc, p); return; }
        if (b.dataset.en === 'anular') { if (!confirm('¿Anular este QR? El papel que tiene el paciente deja de funcionar. Los informes firmados no se tocan y podés crear otro QR.')) return; b.disabled = true; LUMEN_NUBE.anularAcceso(k, acc).then(function () { LUMEN_FIRMA.registrar(e.id, 'QR para el paciente anulado', '', quienAud()); acc = null; crear(); toast('QR anulado.'); }).catch(mal); }
      });
      arrancar();
    });
  }
  /* papel para el paciente: iniciales y fecha, sin nombre completo, DNI ni diagnóstico */
  function imprimirQR(a, p) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
    f.onload = function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { f.remove(); }, 60000); };
    f.srcdoc = '<!DOCTYPE html><html lang="es"><meta charset="utf-8"><title>QR para el paciente</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:15px/1.45 -apple-system,Segoe UI,Arial,sans-serif;color:#0d1b26;margin:0}.p{border:1px solid #b9c9d2;border-radius:6mm;overflow:hidden}.c{display:flex;align-items:center;gap:4mm;padding:5mm 7mm;background:#0b1f2a;color:#fff}.c svg{width:11mm;height:11mm;flex:none}.c b{display:block;font-size:21px;line-height:1.2}.c span{font-size:13px;color:#cfe3e6}.m{display:flex;gap:9mm;align-items:center;padding:8mm 7mm}.q{position:relative;padding:4mm;flex:none}.q svg{display:block;width:56mm;height:56mm}.q:before,.q:after{content:"";position:absolute;width:11mm;height:11mm;border:1mm solid #0e8f84}.q:before{left:0;top:0;border-right:0;border-bottom:0;border-radius:3mm 0 0}.q:after{right:0;bottom:0;border-left:0;border-top:0;border-radius:0 0 3mm}ol{list-style:none;margin:0;padding:0;position:relative}li{display:flex;gap:4mm;align-items:center;padding:2.5mm 0;font-size:17px}li i{width:9mm;height:9mm;border-radius:50%;background:#e2f4f1;color:#0b6f66;font-style:normal;font-weight:800;display:grid;place-items:center;flex:none}.n{margin:4mm 0 0;font-size:14px;color:#3b4b59}.f{padding:4mm 7mm;background:#f1f6f7;font-size:12.5px;color:#3b4b59}</style><div class="p"><div class="c"><svg viewBox="0 0 48 48" fill="none" stroke="#18b6a8" stroke-width="2.4"><circle cx="24" cy="24" r="20" opacity=".45"/><circle cx="24" cy="24" r="13" opacity=".75"/><circle cx="24" cy="24" r="5" fill="#fff" stroke="none"/><circle cx="35" cy="10" r="3.500" fill="#f4705a" stroke="none"/></svg><div><b>Tus informes de endoscopía</b><span>' + esc(AJ.institucion) + '</span></div></div><div class="m"><div class="q">' + LUMEN_QR.svg(LUMEN_ENTREGA.url(a)) + '</div><div><ol><li><i>1</i><span>Escaneá el código con la cámara del celular</span></li><li><i>2</i><span>Escribí tu número de DNI</span></li><li><i>3</i><span>Leé y guardá tus informes</span></li></ol><p class="n"><b>¿Todavía no están listos?</b> Volvé a escanear este mismo código más tarde.</p><p class="n">Son <b>los mismos informes</b> que firmó y guardó tu médico: uno explicado para vos y otro para llevarle a tu médico de cabecera.</p></div></div><div class="f">Es personal: guardá este papel y no lo compartas. Vence a los ' + LUMEN_ENTREGA.DIAS + ' días de recibir el informe. · ' + esc(iniciales(p.nombre)) + ' · ' + fechaLarga(p.fecha) + '</div></div></html>';
  }
  function dialogo(html, alAbrir) {
    var v = document.createElement('div'); v.className = 'velo'; v.innerHTML = '<div class="dialogo">' + html + '</div>';
    v.addEventListener('click', function (e) { if (e.target === v || e.target.dataset.cerrar) v.remove(); });
    document.body.appendChild(v); if (alAbrir) alAbrir(v); return v;
  }
  function firmante(e) { return (e.firmado && e.firmado.nombre) || (e.firmado ? (e.paciente || {}).endoscopista : ((perfil() && perfil().nombre) || (e.paciente || {}).endoscopista)) || ''; }
  function esEjemplo(x) { return !!x && (x.ejemplo || /^paciente de ejemplo/i.test((x.paciente ? x.paciente.nombre : x.nombre) || '')); }
  /* estudio recién abierto donde todavía no se escribió nada: no se guarda ni se sube */
  function esVacio(x) {
    if (!x || x.firmado) return false;
    var p = x.paciente || {};
    return !String(p.nombre || '').trim() && !String(p.dni || '').trim() && !String(p.indicacion || '').trim() && !(x.hallazgos || []).length && !(x.fotos || []).length && !Object.keys(x.vistos || {}).length;
  }
  function guardarEnLista(est) {
    est = est || S.est; if (esEjemplo(est) || esVacio(est)) return Promise.resolve(); var ev = L.evaluar(est);
    return LUMEN_DB.guardar(est, { nivel: ev.nivelMax, resumen: (ev.conclusion || []).slice(0, 2).join(' · ') }).then(function () { nubeSync(); }, function () { toast('No se pudo guardar en la base de este equipo.'); });
  }
  /* ---------- resultado de la biopsia (27-12-2026) ----------
     est.cierre.ap = { llego, nro, txt, msg } · est.adjuntoAP = { hojas, cuando, de, k }. Al firmar se avisa al servidor, que manda los correos. */
  function cajaAP() {
    var a = S.est.cierre.ap || {}, adj = S.est.adjuntoAP, n = S.ev.frascos.length, f = !!S.est.firmado;
    if (!n && !adj && a.llego !== 'si') return '';
    var h = '<div class="sec" id="cajaAP">Resultado de anatomía patológica</div>';
    var hojas = !adj ? '' : '<div class="fotos fotos-ap">' + adj.hojas.map(function (x, i) { return '<div style="position:relative"><a href="#" data-aphoja="' + i + '"><img src="' + x + '" alt="Anatomía patológica, hoja ' + (i + 1) + '" style="width:100%;height:100%;object-fit:cover;object-position:top;background:#fff"></a>' + (f ? '' : '<button type="button" class="btn chico peligro" style="position:absolute;top:4px;right:4px" data-apquitar="' + i + '" aria-label="Quitar la hoja ' + (i + 1) + '">✕</button>') + '</div>'; }).join('') + '</div><p class="meta">' + adj.hojas.length + ' hoja' + (adj.hojas.length > 1 ? 's' : '') + (adj.de === 'paciente' ? ' que mandó el paciente' : '') + ' · van al final del informe médico.</p>';
    if (f && a.llego !== 'si') h += '<p>' + (S.historico ? 'Todavía no estaba cargado en esta versión.' : 'Falta el resultado. Cuando llegue, cargalo acá: se arma una versión nueva del informe y se le avisa al paciente.') + '</p>' + (S.historico ? '' : '<p><button type="button" class="btn prim" data-apcargar="1">Cargar el resultado</button></p>');
    else {
      if (!f) h += '<div class="grilla">' + campo('¿Ya llegó?', chipsK('cierre.ap.llego', a.llego, [['no', 'Todavía no'], ['si', 'Ya llegó']])) + '</div>' + hojas;
      if (a.llego === 'si') {
        h += '<div class="' + (f ? 'bloq' : '') + '"><div class="grilla" style="margin-top:12px">' + campo('N.º de protocolo del laboratorio', inp('cierre.ap.nro', a.nro)) +
          campo('Qué dice el informe', '<textarea data-k="cierre.ap.txt" rows="3">' + esc(a.txt || '') + '</textarea>', { ancho: 1, req: 1, falta: !String(a.txt || '').trim() }) +
          campo('Mensaje para el paciente (opcional)', '<textarea data-k="cierre.ap.msg" rows="3" placeholder="Ej.: el resultado salió bien. Seguí con el tratamiento y hacete el control en la fecha indicada.">' + esc(a.msg || '') + '</textarea><small class="meta">Lo lee en la hoja «explicada» de su informe. El correo solo le avisa que tiene una indicación nueva.</small>', { ancho: 1 }) + '</div></div>';
        if (S.ev.sinTipoAP.length && !f) h += '<div class="caja-at"><p><b>El próximo control se calcula con el tipo de cada pólipo.</b> Falta cargarlo en:</p><p>' + S.ev.sinTipoAP.map(function (x) { return '<button type="button" class="btn chico" data-seg="' + x.seg + '">' + esc(L.segNombre(x.seg)) + ' →</button>'; }).join(' ') + '</p></div>';
        if (!f || a.veredicto) h += '<div class="grilla">' + campo('¿Qué hace con lo que viste?', f ? '<b>' + esc(S.ev.revAP ? S.ev.revAP.txt : '') + '</b>' : chipsK('cierre.ap.veredicto', a.veredicto, [['ratifica', 'Ratifica'], ['rectifica', 'Rectifica'], ['noconc', 'No alcanza para definir']]) + (S.ev.revAP ? (S.ev.revAP.motivos.length ? '<small class="meta">' + S.ev.revAP.motivos.map(esc).join('<br>') + '</small>' : '') + '<small class="meta">' + (a.veredicto ? esc(S.ev.revAP.txt) : S.ev.revAP.sugerido ? 'La app sugiere: <b>' + (S.ev.revAP.sugerido === 'ratifica' ? 'ratifica' : 'rectifica') + '</b>. Lo decidís vos.' : 'Marcalo según lo que dice el informe.') + '</small>' : ''), { ancho: 1, req: 1, falta: !a.veredicto }) + '</div>';
        if (!f && S.ev.revAP) h += '<p>' + (S.ev.iaVigente ? '✓ Ya está la opinión de la IA con este resultado.' : '<button type="button" class="btn prim" data-segundaap="1">✦ Pedir la segunda lectura</button>') + '</p>';
        if (!f && !S.ev.sinTipoAP.length) h += '<p class="meta">Revisá arriba «Próxima endoscopía»: si el resultado cambia el control, cambialo ahí.</p>';
      }
    }
    if (f) h += hojas;
    if (!f && a.llego === 'si') h += '<p><label class="btn">' + (adj ? 'Agregar otra hoja' : 'Adjuntar PDF o foto') + '<input type="file" accept="application/pdf,image/*" multiple id="fAP" style="display:none"></label></p>';
    if (f && !S.historico && !esEjemplo(S.est)) { h += '<p class="meta" id="apEstado">Consultando los avisos al paciente…</p>'; setTimeout(estadoAP, 0); }
    return h;
  }
  function pedirSegunda() { S.vista = 'segunda'; S.ia = { estado: '', texto: '' }; pintarInforme(); irMovil('colInforme'); setTimeout(function () { var c = $('.ia-caja'); if (c) c.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); }, 60); }
  function irAP() { S.pes = 'cierre'; refrescar(); irMovil('colEditor'); setTimeout(function () { var c = $('#cajaAP'); if (c) c.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); }, 60); }
  function verHojaAP(i) { dialogo('<h3>Anatomía patológica · hoja ' + (i + 1) + '</h3><img src="' + S.est.adjuntoAP.hojas[i] + '" alt="Hoja ' + (i + 1) + '" style="width:100%;height:auto;background:#fff;border-radius:8px"><div class="pie"><button class="btn prim" data-cerrar="1">Cerrar</button></div>'); }
  document.addEventListener('click', function (x) { var a = x.target.closest('[data-aphoja]'); if (a) { x.preventDefault(); verHojaAP(+a.dataset.aphoja); } });
  function sumarHojasAP(nuevas, de, k) {
    var e = S.est, ya = e.adjuntoAP ? e.adjuntoAP.hojas : [];
    if (ya.length + nuevas.length > LUMEN_AP.MAX) { toast('Entran hasta ' + LUMEN_AP.MAX + ' hojas.'); return Promise.resolve(false); }
    return LUMEN_AP.achicar(ya.concat(nuevas)).then(function (h) {
      if (S.est.id !== e.id || S.est.firmado) return false;
      S.est.adjuntoAP = { hojas: h, cuando: Date.now(), de: de }; if (k || (e.adjuntoAP || {}).k) S.est.adjuntoAP.k = k || e.adjuntoAP.k;
      S.est.cierre.ap = Object.assign({}, S.est.cierre.ap, { llego: 'si' });
      LUMEN_FIRMA.registrar(e.id, 'Anatomía patológica adjuntada', nuevas.length + ' hoja(s)' + (de === 'paciente' ? ' que mandó el paciente' : ''), quienAud());
      cambio(); return true;
    });
  }
  document.addEventListener('change', function (x) {
    if (x.target.id !== 'fAP') return; var fs = Array.prototype.slice.call(x.target.files); x.target.value = ''; if (!fs.length) return;
    toast('Preparando las hojas…');
    LUMEN_AP.leer(fs).then(function (l) { return sumarHojasAP(l, 'medico'); }).then(function (ok) { if (ok) toast('Hojas adjuntadas.'); }).catch(function (er) { toast(er && er.message === 'pesado' ? 'Pesan demasiado: probá con menos hojas.' : er && er.message === 'largo' ? 'Ese PDF tiene más de 8 hojas.' : 'No se pudo leer ese archivo. Probá con un PDF o una foto en JPG.'); });
  });
  /* datos que viajan al servidor: sin hallazgos ni resultado, solo si espera o ya está, y el plazo */
  function datosAP(e, ev, a) {
    var p = e.paciente, por = L.delicados(e, ev).length > 0, clave = e.id + '@v' + (e.version || 1), d = { id: e.id, version: e.version || 1, tipo: e.tipo === 'vcc' ? 'vcc' : 'veda', dni: p.dni, nombre: p.nombre, fecha: p.fecha, email: mailOk(p.email) ? p.email.trim() : '', muestras: ev.frascos.length || (ev.ap ? 1 : 0), listo: !!ev.ap, mensaje: !!(ev.ap && ev.ap.msg), hablar: por && !(a && (a.hablado || []).indexOf(clave) >= 0), qr: a ? a.id : '' };
    if (ev.proximo) d.m = Math.min(240, Math.max(1, Math.round(ev.proximo.m))); else if (ev.nivelMax < 2) d.m = 0;
    if (e.adjuntoAP && e.adjuntoAP.k) d.ap = e.adjuntoAP.k;
    return d;
  }
  function claveInf(e) { return e.id + '@v' + (e.version || 1); }
  function avisarAP(e) {
    var ev = L.evaluar(e); if (esEjemplo(e) || !perfil() || !LUMEN_ENTREGA.doc(e.paciente.dni) || (!ev.frascos.length && !ev.ap && (e.version || 1) < 2)) return;
    LUMEN_AP.encolar(claveInf(e)); return colaAP(claveInf(e), true);
  }
  /* manda lo anotado; lo que no sale queda para la próxima. `una`: además esta clave (el médico tocó «Ya hablé») */
  var enCola = null;
  function colaAP(una, avisar) {
    if (una) LUMEN_AP.encolar(una);
    if (!LUMEN_NUBE.hayConfig() || !perfil()) return Promise.resolve();
    return enCola = (enCola || Promise.resolve()).then(function () {
      return LUMEN_AP.cola().reduce(function (pr, clave) {
        return pr.then(function () { return LUMEN_DB.abrir(clave); }).then(function (e) {
          if (!e.firmado || (e.firmado.uid && e.firmado.uid !== perfil().uid)) { LUMEN_AP.quitar(clave); return; }
          return LUMEN_NUBE.acceso(claveDia(e.paciente)).then(function (a) { return LUMEN_AP.pedir('apInforme', datosAP(e, L.evaluar(e), a)); }).then(function (r) {
            LUMEN_AP.quitar(clave);
            if (clave === una && avisar && r.estado !== 'nada') setTimeout(function () { toast(textoAP(r).replace(/<[^>]+>/g, '')); }, 2700);
            if (S.est.id === e.id) estadoAP(r);
          });
        }).catch(function (er) { if (er && (er.code === 'datos' || /No está en la base/.test(er.message))) LUMEN_AP.quitar(clave); else if (clave === una && avisar) setTimeout(function () { toast('El aviso al paciente todavía no salió: se reintenta solo cuando haya conexión.'); }, 2700); });
      }, Promise.resolve());
    });
  }
  function textoAP(r) {
    var d = r.recordatorio && r.recordatorio.split('-').reverse().join('/');
    if (r.estado === 'nada') return 'Todavía sin aviso programado para el paciente.';
    if (r.estado === 'listo') return r.hablar ? 'Hay algo para conversar en persona: al paciente no se le mandó el correo. Cuando toques «Ya hablé con el paciente» en su QR, sale solo.' : r.avisado ? 'Se le avisó al paciente por correo que su informe está actualizado' + (r.correo ? ' (' + esc(r.correo) + ')' : '') + '.' : r.pendiente ? 'El correo al paciente sale dentro de la próxima hora.' : 'El paciente no tiene correo cargado: avisale vos que su informe está actualizado.';
    if (r.estado === 'subido') return '<b>El paciente ya mandó el resultado.</b> Abrilo desde METRIA, con el botón «VER».';
    if (r.avisado25 || r.avisado30) return 'Ya se le recordó al paciente que retire el resultado' + (r.correo ? ' (' + esc(r.correo) + ')' : '') + '.';
    return d ? 'Recordatorio al paciente: ' + d + ', por correo a ' + esc(r.correo) + '.' : r.correo ? 'Ya pasó el plazo del recordatorio por correo.' : 'Sin correo del paciente: no le va a llegar el recordatorio. Decile que traiga el resultado.';
  }
  function estadoAP(r) {
    var c = $('#apEstado'); if (!c) return; if (r && r.ok) { c.innerHTML = textoAP(r); return; }
    var e = S.est, id = e.id; if (!perfil()) { c.textContent = ''; return; }
    if (LUMEN_AP.cola().indexOf(claveInf(e)) >= 0) { c.textContent = 'Falta mandar el aviso: se reintenta solo cuando haya conexión.'; return; }
    LUMEN_AP.pedir('apInforme', { ver: 1, id: id, dni: e.paciente.dni, fecha: e.paciente.fecha, tipo: e.tipo }).then(function (x) { if (S.est.id === id && $('#apEstado')) $('#apEstado').innerHTML = textoAP(x); }, function () { if ($('#apEstado')) $('#apEstado').textContent = 'No se pudo consultar el estado de los avisos.'; });
  }
  /* viene de METRIA («VER» → Adjuntar a su informe): …/#ap=<registro> */
  function leerAP() { var m = /^#ap=([0-9a-f]{40})$/.exec(location.hash); if (!m) return; S.apPend = m[1]; history.replaceState(null, '', location.pathname + location.search); if (nubeLista) traerAP(); }
  function traerAP() {
    var k = S.apPend; if (!k || S.apAbierto) return;
    if (!perfil()) { if (!document.querySelector('.velo')) { toast('Ingresá con tu cuenta para adjuntar el resultado.'); verNube(); } return; }
    S.apPend = null; S.apAbierto = true; document.querySelectorAll('.velo').forEach(function (x) { x.remove(); });
    var v = dialogo('<h3>Resultado de la biopsia</h3><div id="apC"><p class="meta">Trayendo las hojas que mandó el paciente…</p></div>'), c = v.querySelector('#apC'), datos = null;
    var cerrar = '<div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>';
    S.apAbierto = false;
    LUMEN_AP.pedir('apTraer', { k: k }).then(function (r) {
      datos = r; var dni = soloNum(r.dni);
      return LUMEN_NUBE.firmadosDelDia(dni, r.fecha);
    }).then(function (l) {
      var ids = datos.informes.map(function (x) { return x.id; }), mios = ids.length ? l.filter(function (x) { return ids.indexOf(x.id) >= 0; }) : l; if (!mios.length) mios = l;
      return Promise.all(mios.map(function (x) { return LUMEN_NUBE.versiones(x.id).then(function (vs) { var u = vs.sort(function (a, b) { return b.version - a.version; })[0]; return u && !u.firmado ? Object.assign(u, { sinFirmar: true }) : x; }); }));
    }).then(function (l) {
      if (!datos.hojas.length) { c.innerHTML = '<p>Las hojas ya no están guardadas.</p>' + cerrar; return; }
      if (!l.length) { c.innerHTML = '<p>No hay un informe firmado en LUMEN para <b>' + esc(datos.nombre) + '</b> del ' + fCorta(datos.fecha) + '.</p><p class="meta">Si el DNI o la fecha estaban mal escritos en el informe, corregilos primero desde «Guardados».</p>' + cerrar; return; }
      c.innerHTML = '<p><b>' + esc(datos.nombre) + '</b> · ' + fCorta(datos.fecha) + ' · ' + datos.hojas.length + ' hoja' + (datos.hojas.length > 1 ? 's' : '') + '</p><p class="meta">' + (l.length > 1 ? 'Ese día tiene más de un informe. Elegí a cuál corresponde; después podés repetirlo con el otro.' : 'Se abre una versión nueva con las hojas adjuntas. La versión firmada queda guardada tal cual.') + '</p>' +
        l.map(function (x, i) { var yo = x.uid === perfil().uid, ya = datos.informes.some(function (y) { return y.id === x.id && y.listo; }); return yo ? '<p><button class="btn' + (ya ? '' : ' prim') + '" data-apa="' + i + '">Adjuntar a la ' + EST_N[x.tipo] + (ya ? ' (ya tiene resultado)' : '') + '</button></p>' : '<p><b>' + EST_N[x.tipo] + ':</b> la firmó ' + esc(x.endoscopistaTxt || 'otro médico') + '. Solo esa cuenta puede modificarla.</p>'; }).join('') + cerrar;
      c.querySelectorAll('[data-apa]').forEach(function (b) { b.onclick = function () { b.disabled = true; b.textContent = 'Abriendo…'; adjuntarAP(l[+b.dataset.apa], datos, k).then(function () { v.remove(); irAP(); toast('Versión ' + S.est.version + ' abierta. Cargá qué dice, revisá el control y firmá.'); }, function (er) { b.disabled = false; b.textContent = 'Reintentar'; toast(er && er.message === 'pesado' ? 'Las hojas pesan demasiado.' : 'No se pudo abrir el informe. Revisá la conexión.'); }); }; });
    }).catch(function (er) { c.innerHTML = '<p>' + (er && er.code === 'ap-enlace' ? 'Ese resultado ya no está pendiente.' : er && er.code === 'no-autorizado' ? 'Tu cuenta de LUMEN no está habilitada para verlo.' : 'No se pudo traer. Revisá la conexión y volvé a tocar «VER» en METRIA.') + '</p>' + cerrar; });
  }
  function adjuntarAP(x, datos, k) {
    return guardarEnLista().then(function () { return LUMEN_NUBE.traer(x.clave); }).then(function () { return LUMEN_DB.abrir(x.clave); }).then(function (e) {
      S.est = e; S.historico = false; S.seg = null; S.vista = 'medico'; S.ia = { estado: '', texto: '' }; escribir(CLAVE, S.est);
      return e.firmado ? abrirVersion('Llegó la anatomía patológica') : null;
    }).then(function () { S.ev = L.evaluar(S.est); return S.est.adjuntoAP && S.est.adjuntoAP.k === k && S.est.adjuntoAP.hojas.length >= datos.hojas.length ? true : sumarHojasAP(datos.hojas, 'paciente', k); }).then(function (ok) { if (!ok) throw new Error('no'); });
  }
  leerAP(); window.addEventListener('hashchange', leerAP);
  /* pasa la lista vieja (localStorage) a la base, una sola vez */
  function migrarLista() {
    var l = leer(CLAVE_LISTA); if (!l || !l.length) return;
    Promise.all(l.map(function (x) { return guardarEnLista(x); })).then(function () { localStorage.removeItem(CLAVE_LISTA); });
  }
  /* ---------- modificar un informe firmado: motivo obligatorio, la versión firmada queda guardada ---------- */
  function modificar(prev) {
    if (S.historico) { toast('Esta es una versión anterior: se modifica la vigente.'); return; }
    var f = S.est.firmado;
    var hayBase = typeof LUMEN_NUBE !== 'undefined' && LUMEN_NUBE.hayConfig(), yo = perfil();
    if (hayBase) {
      var quienFirmo = f.nombre || (S.est.paciente || {}).endoscopista || 'el médico que lo firmó';
      if (!yo) { dialogo('<h3>Ingresá para modificar</h3><p>Un informe firmado solo lo puede modificar <b>' + esc(quienFirmo) + '</b>' + (f.usuario ? ' (' + esc(f.usuario) + ')' : '') + ', con su cuenta.</p><p class="meta">Tocá «Ingresar» arriba y entrá con esa cuenta.</p><div class="pie"><button class="btn" data-cerrar="1">Cerrar</button><button class="btn prim" id="mIngresar">Ingresar</button></div>', function (v) { v.querySelector('#mIngresar').onclick = function () { v.remove(); verNube(); }; }); LUMEN_FIRMA.registrar(S.est.id, 'Intento de modificación sin cuenta', 'bloqueado', ''); return; }
      var mismo = f.uid ? f.uid === yo.uid : LUMEN_DB.norm(quienFirmo) === LUMEN_DB.norm(yo.nombre || '');
      if (!mismo) { dialogo('<h3>No podés modificar este informe</h3><p>Lo firmó <b>' + esc(quienFirmo) + '</b>' + (f.usuario ? ' (' + esc(f.usuario) + ')' : '') + '. Solo esa cuenta puede modificarlo.</p><p class="meta">Estás como ' + esc(yo.nombre || yo.email) + '. Si hace falta corregirlo, pedíselo a quien lo firmó.</p><div class="pie"><button class="btn prim" data-cerrar="1">Entendido</button></div>'); LUMEN_FIRMA.registrar(S.est.id, 'Intento de modificación de otra cuenta', 'bloqueado', yo.email); return; }
    }
    dialogo('<h3>Modificar informe firmado</h3><p class="meta">La versión firmada (' + esc(f.codigo || '') + ') queda guardada tal cual. Se crea la versión ' + ((S.est.version || 1) + 1) + ' y el informe va a decir quién lo modificó, cuándo y por qué.</p>' +
      '<label class="campo"><span>Motivo de la modificación (obligatorio)</span><textarea id="mMotivo" rows="3" placeholder="Ej.: se corrigió el tamaño del pólipo del sigma; llegó la histología"></textarea></label>' +
      '<p class="meta">Modifica: <b>' + esc(quien() || 'el endoscopista firmante') + '</b></p><div class="pie"><button class="btn" data-cerrar="1">Cancelar</button><button class="btn prim" id="mOk">Modificar</button></div>', function (v) {
        var motivo = v.querySelector('#mMotivo'), bOk = v.querySelector('#mOk'), ver = function () { var no = motivo.value.trim().length < 8; bOk.classList.toggle('apagado', no); bOk.setAttribute('aria-disabled', no ? 'true' : 'false'); };
        if (prev && prev.motivo) motivo.value = prev.motivo;
        motivo.oninput = ver; ver(); motivo.focus();
        v.querySelector('#mOk').onclick = function () {
          var mot = v.querySelector('#mMotivo').value.trim();
          if (mot.length < 8) { toast('Escribí el motivo (al menos unas palabras).'); return; }
          v.querySelector('#mOk').disabled = true;
          abrirVersion(mot).then(function () { v.remove(); if (prev && prev.despues) prev.despues(); refrescar(); toast('Versión ' + S.est.version + ' abierta. Al terminar, volvé a firmar.'); });
        };
      });
  }
  /* versión nueva de lo firmado: la anterior queda guardada tal cual */
  function abrirVersion(mot) {
    var f = S.est.firmado;
          var firmadoGuardado = leer(CLAVE); if (firmadoGuardado && firmadoGuardado.id === S.est.id && firmadoGuardado.firmado) S.est = firmadoGuardado;
          return guardarEnLista().then(function () {
            var vAnt = S.est.version || 1;
            S.est.modificacion = { motivo: mot, por: quien(), cuando: Date.now(), versionAnterior: vAnt, codigoAnterior: f.codigo || '', historial: (S.est.modificacion && S.est.modificacion.historial || []).concat(S.est.modificacion ? [{ v: vAnt, motivo: S.est.modificacion.motivo, por: S.est.modificacion.por, cuando: S.est.modificacion.cuando }] : []) };
            var evA = L.evaluar(S.est); if (!evA.ap && evA.frascos.length) S.est.antesAP = L.fotoAP(S.est, evA); /* con esto se compara el resultado de la biopsia */
            if (evA.ap && S.est.ia && S.est.ia.base == null) S.est.ia.base = L.baseAP(S.est);
            if (S.est.adjunto && !S.est.adjunto.v) S.est.adjunto.v = vAnt;
            S.ia = { estado: '', texto: '' };
            S.est.version = vAnt + 1; S.est.firmado = null; if (S.est.importado) S.est.importado.cerrado = true; /* ya se revisó al firmar: la tarjeta queda plegada */
            LUMEN_FIRMA.registrar(S.est.id, 'Modificación iniciada (versión ' + S.est.version + ')', 'Motivo: ' + mot + ' · reemplaza ' + (f.codigo || ''), quienAud());
            escribir(CLAVE, S.est);
          });
  }
  /* ---------- base en línea ---------- */
  var nubeFalla = false;
  function nubeSync(avisar) {
    if (!LUMEN_NUBE.hayConfig()) return Promise.resolve(null);
    return LUMEN_NUBE.sincronizar().then(function (r) {
      nubeFalla = !!(r && r.errores && !r.informes && !r.auditoria); pintarNube();
      if (r && r.errores) toast('No se pudo subir todo a la nube (' + r.errores + '). Queda pendiente y se reintenta en la próxima acción.');
      else if (avisar && r && !r.sinSesion) toast('Nube al día: ' + r.informes + ' informe(s) y ' + r.auditoria + ' registro(s) subidos.');
      return r;
    }, function (e) { nubeFalla = true; pintarNube(); if (avisar) toast(e.message || 'Sin conexión con la nube.'); return null; });
  }
  function alEntrar() {
    LUMEN_NUBE.leerFirma().then(function (f) {
      if (f) escribir(claveFirma(), f); else if (!miFirma() && leer(CLAVE_FIRMA)) recordarFirma(leer(CLAVE_FIRMA));
      if (aplicarPerfil(S.est)) { escribir(CLAVE, S.est); }
      refrescar(); pintarNube();
    });
  }
  function pintarNube() {
    var b = $('#bNube'); if (!LUMEN_NUBE.hayConfig()) { b.classList.add('oculto'); return; }
    b.classList.remove('oculto');
    var st = LUMEN_NUBE.estado();
    LUMEN_DB.pendientes().then(function (l) {
      var red = navigator.onLine !== false && !nubeFalla, led = st.habilitado && red ? (l.length ? 'naranja' : 'verde') : 'rojo';
      b.dataset.led = led; b.setAttribute('aria-label', led === 'verde' ? 'Conectado a la base' : led === 'naranja' ? 'Conectado, con informes sin subir' : 'Sin conexión a la base');
      if (st.habilitado) { var nom = st.medico.nombre || st.usuario; b.innerHTML = '<i class="led"></i><span class="yo">' + esc(iniciales(nom)) + '</span><span class="yo-n">' + esc(nom.replace(/^(Dr|Dra)\.?\s+/i, '')) + '</span>' + (l.length ? '<span class="yo-p">' + l.length + ' sin subir</span>' : ''); b.title = (red ? 'Conectado a la base como ' : 'Sin internet. Cuenta: ') + nom + ' (' + st.usuario + ')'; } else { b.innerHTML = '<i class="led"></i>Ingresar'; b.title = 'Sin conexión a la base: tocá para entrar'; }
      b.classList.toggle('nube-on', st.habilitado && !l.length); b.classList.toggle('nube-pend', !!(st.habilitado && l.length));
    });
  }
  function verNube() {
    var st = LUMEN_NUBE.estado();
    if (!st.habilitado) {
      dialogo('<h3>Entrar a la base de la Unidad</h3><p class="meta">Con tu cuenta, los informes, las fotos y la auditoría se guardan también en la base en línea de la Unidad de Endoscopía Digestiva · HRU, y se pueden buscar desde la computadora y los celulares habilitados.</p>' +
        '<label class="campo"><span>Correo</span><input id="nMail" type="email" autocomplete="username" value="' + esc(st.usuario || '') + '"></label><label class="campo"><span>Contraseña</span><input id="nClave" type="password" autocomplete="current-password"></label>' +
        '<p class="meta" id="nMsg"></p><div class="pie"><button class="btn" id="nOlvide">Olvidé la contraseña</button><button class="btn" data-cerrar="1">Cancelar</button><button class="btn prim" id="nEntrar">Entrar</button></div>', function (v) {
          var msg = v.querySelector('#nMsg');
          v.querySelector('#nEntrar').onclick = function () {
            msg.textContent = 'Entrando…';
            LUMEN_NUBE.entrar(v.querySelector('#nMail').value.trim(), v.querySelector('#nClave').value).then(function (e) {
              v.remove(); toast('Listo: entraste como ' + (e.medico.nombre || e.usuario) + '.'); alEntrar(); LUMEN_FIRMA.registrar('', 'Ingreso a la base en línea', e.usuario, quienAud()).then(function () { nubeSync(true); });
            }, function (e) { msg.textContent = /password|credential|user-not-found|invalid/i.test(e.code || e.message) ? 'Correo o contraseña incorrectos.' : (e.message || 'No se pudo entrar.'); });
          };
          v.querySelector('#nOlvide').onclick = function () { var m = v.querySelector('#nMail').value.trim(); if (!m) { msg.textContent = 'Escribí tu correo primero.'; return; } LUMEN_NUBE.olvide(m).then(function () { msg.textContent = 'Te mandamos un correo para crear una contraseña nueva.'; }, function () { msg.textContent = 'No se pudo mandar el correo.'; }); };
        });
      return;
    }
    LUMEN_DB.pendientes().then(function (l) {
      dialogo('<h3>Estás en LUMEN como</h3><div class="yo-tarjeta"><span class="yo grande">' + esc(iniciales(st.medico.nombre || st.usuario)) + '</span><div><b>' + esc(st.medico.nombre || st.usuario) + '</b>' + (st.medico.matricula ? '<br>M.P. ' + esc(st.medico.matricula) : '') + '<br><small class="meta">' + esc(st.usuario) + '</small></div></div><div class="sec">Mi firma</div>' + (miFirma() ? '<p><img src="' + miFirma() + '" style="height:60px;background:#fff;border:1px solid var(--linea);border-radius:8px;padding:4px"></p>' : '<p class="meta">Todavía no guardaste tu firma.</p>') + '<p><label class="btn chico">Subir imagen de mi firma<input type="file" accept="image/*" id="fFirma" style="display:none"></label></p><p class="meta">' + (l.length ? l.length + ' informe(s) de este equipo esperan subir.' : 'Todo lo de este equipo está en la nube.') + ' Se sube solo cuando guardás, firmás o abrís «Guardados».</p><div class="pie"><button class="btn" id="nSalir">Salir</button><button class="btn prim" id="nSubir">Subir ahora</button></div>', function (v) {
        v.querySelector('#nSubir').onclick = function () { v.remove(); nubeSync(true); };
        v.querySelector('#nSalir').onclick = function () { LUMEN_FIRMA.registrar('', 'Salida de la base en línea', st.usuario, quienAud()); LUMEN_NUBE.salir().then(function () { v.remove(); var actual = S.est; (esEjemplo(actual) ? Promise.resolve() : guardarEnLista(actual)).then(function () { S.est = nuevo(actual.tipo); S.ia = { estado: '', texto: '' }; escribir(CLAVE, S.est); refrescar(); pintarNube(); }); toast('Saliste. El informe en curso quedó guardado y la pantalla se limpió.'); }); };
      });
    });
  }
  /* «Ramírez, Silvia» → «ramirez»; sin coma se toma la primera palabra; sin nombre va al final */
  function apellidoClave(n) { n = String(n || '').trim(); if (!n) return '\uffff'; return (n.indexOf(',') >= 0 ? n.split(',')[0] : n.split(/\s+/)[0]).trim(); }
  function verGuardados() {
    if (LUMEN_NUBE.hayConfig() && !perfil()) { toast('Ingresá con tu cuenta para ver los informes guardados.'); verNube(); return; }
    dialogo('<h3>Base de informes de este equipo</h3><div class="busca-base"><input id="gTxt" type="search" placeholder="Apellido, nombre o DNI" autocomplete="off"><div class="bb-fila"><label>Desde<input id="gDesde" type="date"></label><label>Hasta<input id="gHasta" type="date"></label></div><div class="bb-fila"><input id="gEndo" list="gEndos" placeholder="Endoscopista firmante"><datalist id="gEndos"></datalist><label class="bb-chk"><input id="gFirm" type="checkbox"> Solo firmados</label></div></div><div id="gRes" class="lista-guardados"></div><p class="meta" id="gEsp"></p><div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>', function (v) {
      var t, nBusq = 0;
      function nivelTxt(x) { return '<span class="nivel n' + (x.nivel || 0) + '"></span>'; }
      function fila(x) {
        return '<div class="gb' + (x.vigente ? '' : ' viejo') + '"><div class="gb-d">' + nivelTxt(x) + '<div><b>' + esc(x.nombre || 'Sin nombre') + '</b>' + (x.dni ? ' · DNI ' + esc(x.dni) : '') + '<br><small>' + fechaLarga(x.fecha) + ' · ' + (x.tipo === 'vcc' ? 'VCC' : 'VEDA') + (x.endoscopistaTxt ? ' · ' + esc(x.endoscopistaTxt) : '') + '</small><br><small class="gb-tags">' + (x.firmado ? '<i class="ok">Firmado ' + esc(x.codigo) + '</i>' : '<i>Borrador</i>') + (x.version > 1 || !x.vigente ? '<i>v' + x.version + (x.vigente ? ' vigente' : ' anterior') + '</i>' : '') + (x.modificacion ? '<i class="av">Modificado</i>' : '') + (x.fotosN ? '<i>📷 ' + x.fotosN + '</i>' : '') + (x.enNube ? '<i class="nb">☁ en la nube</i>' : '') + (x.local ? '' : '<i>no está en este equipo</i>') + '</small></div></div><div class="gb-b"><button class="btn chico prim" data-gabrir="' + esc(x.clave) + '" data-vig="' + (x.vigente ? 1 : 0) + '" data-local="' + (x.local ? 1 : 0) + '">Ver estudio</button>' + (x.firmado || !(x.local || (x.uid && perfil() && x.uid === perfil().uid)) ? '' : '<button class="btn chico peligro" data-gquitar="' + esc(x.clave) + '" data-gnube="' + (x.enNube ? 1 : 0) + '">Borrar</button>') + '</div></div>';
      }
      function buscar() {
        var filtro = { texto: v.querySelector('#gTxt').value, desde: v.querySelector('#gDesde').value, hasta: v.querySelector('#gHasta').value, endo: v.querySelector('#gEndo').value, soloFirmados: v.querySelector('#gFirm').checked }, turno = ++nBusq;
        Promise.all([LUMEN_DB.buscar(filtro), LUMEN_NUBE.hayConfig() ? LUMEN_NUBE.buscar(filtro).catch(function () { return []; }) : []]).then(function (r) {
          if (turno !== nBusq) return;
          var porClave = {}; r[0].forEach(function (x) { x.local = true; porClave[x.clave] = x; });
          r[1].forEach(function (x) { if (porClave[x.clave]) porClave[x.clave].enNube = true; else porClave[x.clave] = x; });
          var l = Object.keys(porClave).map(function (k) { return porClave[k]; }).filter(function (x) { return !esEjemplo(x); }), ult = {};
          l.forEach(function (x) { if (!ult[x.id] || x.version > ult[x.id]) ult[x.id] = x.version; });
          l.forEach(function (x) { x.vigente = x.version === ult[x.id]; });
          /* por apellido (A-Z, sin importar tildes ni mayúsculas); el mismo paciente, del estudio más nuevo al más viejo (pedido de Claudio, 20-12) */
          l.sort(function (a, b) { return apellidoClave(a.nombre).localeCompare(apellidoClave(b.nombre), 'es', { sensitivity: 'base' }) || (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }) || (b.fecha || '').localeCompare(a.fecha || '') || b.cuando - a.cuando; });
          v.querySelector('#gRes').innerHTML = l.length ? '<p class="meta">' + l.length + ' resultado' + (l.length > 1 ? 's' : '') + ', por apellido de la A a la Z. Las fotos se traen solo al tocar «Ver estudio».</p>' + l.slice(0, 80).map(fila).join('') : '<p class="meta">No hay informes que coincidan.</p>';
        });
      }
      LUMEN_DB.buscar({}).then(function (l) { var e = {}; l.forEach(function (x) { if (x.endoscopistaTxt) e[x.endoscopistaTxt] = 1; }); v.querySelector('#gEndos').innerHTML = Object.keys(e).map(function (n) { return '<option value="' + esc(n) + '">'; }).join(''); });
      LUMEN_DB.borrarEjemplos().then(function (n) { if (n) buscar(); });
      LUMEN_DB.espacio().then(function (q) { if (q) v.querySelector('#gEsp').textContent = 'Espacio usado por LUMEN en este equipo: ' + (q.usage / 1048576).toFixed(1) + ' MB.'; });
      v.addEventListener('input', function () { clearTimeout(t); t = setTimeout(buscar, 200); });
      v.addEventListener('change', buscar);
      v.addEventListener('click', function (e) {
        var a = e.target.closest('[data-gabrir]'), q = e.target.closest('[data-gquitar]');
        if (a) { a.textContent = a.dataset.local === '1' ? 'Abriendo…' : 'Trayendo…'; (a.dataset.local === '1' ? Promise.resolve() : LUMEN_NUBE.traer(a.dataset.gabrir)).then(function () { return LUMEN_DB.abrir(a.dataset.gabrir); }).then(function (x) { S.est = x; S.historico = a.dataset.vig !== '1'; S.seg = null; S.pes = 'segmento'; S.vista = 'medico'; escribir(CLAVE, S.est); LUMEN_FIRMA.registrar(x.id, a.dataset.local === '1' ? 'Estudio abierto desde la base' : 'Estudio traído de la nube y abierto', 'versión ' + (x.version || 1), quienAud()); v.remove(); refrescar(); }, function (err) { a.textContent = 'Ver estudio'; toast(err.message || 'No se pudo abrir.'); }); }
        if (q) {
          if (!confirm('¿Borrar este borrador sin firmar?' + (q.dataset.gnube === '1' ? ' Se borra de este equipo y de la nube.' : '') + ' No se puede deshacer. Los informes firmados no se pueden borrar. Queda constancia en la auditoría.')) return;
          var clave = q.dataset.gquitar, id = clave.split('@')[0];
          q.disabled = true; q.textContent = 'Borrando…';
          var enNube = LUMEN_NUBE.hayConfig() && perfil();
          LUMEN_DB.borrarBorrador(clave).then(function () { return enNube ? LUMEN_NUBE.borrarBorrador(clave) : 'local'; }).then(function () {
            LUMEN_FIRMA.registrar(id, 'Borrador eliminado', enNube ? 'de este equipo y de la nube' : 'de este equipo', quienAud());
            if (S.est && !S.est.firmado && (S.est.id + '@v' + (S.est.version || 1)) === clave) { S.est = nuevo(S.est.tipo); escribir(CLAVE, S.est); refrescar(); }
            toast('Borrador borrado.'); buscar();
          }, function (er) {
            var m = er && er.message;
            toast(m === 'ajeno' ? 'Ese borrador es de otro médico: solo lo puede borrar quien lo empezó.' : m === 'firmado' ? 'Ese informe ya está firmado: no se puede borrar.' : 'Se borró de este equipo, pero no de la nube (¿sin conexión?). Probá de nuevo con internet.');
            buscar();
          });
        }
      });
      nubeSync(); buscar(); setTimeout(function () { v.querySelector('#gTxt').focus(); }, 50);
    });
  }

  function firmar() {
    if (sinCuenta()) { toast('Ingresá con tu cuenta para firmar.'); verNube(); return; }
    var errs = S.ev.alertas.filter(function (a) { return a.tipo === 'err'; });
    function hacer() {
      if (S.firmando || S.est.firmado) return; S.firmando = true;
      var sinIA = !!S.ev.revAP && !S.ev.iaVigente; if (S.est.ia && !S.ev.iaVigente) delete S.est.ia; /* la opinión vieja queda en la versión anterior */
      var yo0 = perfil(); if (yo0) { if (yo0.nombre) S.est.paciente.endoscopista = yo0.nombre; if (yo0.matricula) S.est.cierre.matricula = yo0.matricula; }
      if (S.est.modificacion) { S.est.modificacion.cuando = Date.now(); S.est.modificacion.por = quien(); }
      LUMEN_FIRMA.huella(S.est).then(function (h) {
        var c = S.est.cierre, cod = LUMEN_FIRMA.codigo(h), firmado0 = S.est;
        S.est.firmado = { cuando: Date.now(), motor: L.VERSION, advertencias: errs.length, codigo: cod, huella: h, matricula: c.matricula || '', especialidad: c.especialidad || '', nombre: S.est.paciente.endoscopista || '' }; var yo = perfil(); if (yo) { S.est.firmado.usuario = yo.email; S.est.firmado.uid = yo.uid; }
        escribir(CLAVE, S.est); guardarEnLista(); refrescar();
        LUMEN_FIRMA.registrar(S.est.id, S.est.modificacion ? 'Versión ' + S.est.version + ' firmada electrónicamente' : 'Firmado electrónicamente', cod + (S.est.modificacion ? ' · motivo: ' + S.est.modificacion.motivo : '') + (errs.length ? ' · con ' + errs.length + ' advertencia(s)' : '') + (sinIA ? ' · sin opinión de la IA sobre la biopsia' : ''), quienAud()).then(function () { return nubeSync(); }).then(function () { return entregarSiHayQR(firmado0); }).then(function () { avisarAP(firmado0); });
        S.firmando = false;
        toast(esEjemplo(S.est) ? 'Ejemplo firmado (código ' + cod + '): sirve para practicar; no se guarda ni se registra en la base.' : 'Informe firmado: código ' + cod + '. Queda en el registro de auditoría.');
      }, function () { S.firmando = false; toast('No se pudo firmar. Probá de nuevo.'); });
    }
    if (!S.est.cierre.firma || !S.est.paciente.endoscopista) { S.pes = 'cierre'; pintarEditor(); irMovil('colEditor'); toast('Falta la firma del endoscopista.'); return; }
    if (adjuntoAjeno()) { S.pes = 'cierre'; pintarEditor(); irMovil('colEditor'); var ad = $('.adj'); if (ad) ad.scrollIntoView({ block: 'center' }); toast('El PDF adjunto es de otro DNI: revisalo antes de firmar.'); return; }
    if (S.ev.revAP && !S.ev.iaVigente) { dialogo('<h3>Falta la segunda lectura con la biopsia</h3><p>' + esc(S.ev.revAP.txt) + '</p><p class="meta">Todavía no le pediste opinión a la IA con el resultado. Podés firmar igual: el informe lo dice.</p><div class="pie"><button class="btn" id="dSinIA">Firmar sin la IA</button><button class="btn prim" id="dPedir">Pedirla ahora</button></div>', function (v) { $('#dPedir', v).onclick = function () { v.remove(); pedirSegunda(); }; $('#dSinIA', v).onclick = function () { v.remove(); seguir(); }; }); return; }
    seguir();
    function seguir() {
    if (!errs.length) return hacer();
    dialogo('<h3>Hay ' + errs.length + ' advertencia(s) importante(s)</h3>' + errs.map(alertaHTML).join('') + '<p class="meta">Podés corregirlas o firmar igual: queda constancia de que se firmó con advertencias.</p><div class="pie"><button class="btn" data-cerrar="1">Volver a revisar</button><button class="btn prim" id="dFirmar">Firmar igual</button></div>', function (v) { $('#dFirmar', v).onclick = function () { v.remove(); hacer(); }; });
    }
  }

  /* ---------- ejemplos (pacientes ficticios) ---------- */
  function todosVistos(t) { var v = {}; L.SEG[t].forEach(function (s) { v[s.id] = 1; }); return v; }
  var EJEMPLOS = [
    { t: 'VEDA · úlcera con vaso visible y H. pylori', f: function () { var e = nuevo('eda', { nombre: 'Paciente de ejemplo A', edad: 58, sexo: 'M', indicacion: 'Melena y anemia aguda (Hb 8,9 g/dl). Consumo de AINE.', endoscopista: 'Endoscopista de ejemplo', consentimiento: 'si', sedacion: 'propofol', equipo: 'g700', urgente: 'si', antiag: 'no' }); e.uge = { z: '37', uge: '37', hiato: '40' }; e.retro = { hill: 'III', cameron: 'no' }; e.calidad = { visual: 'buena', retro: 'si', tiempo: 14 }; e.vistos = todosVistos('eda'); e.hallazgos = [{ id: uid(), tipo: 'ulcera', seg: 'bulbo', d: { mm: 14, forrest: 'IIa', bordes: 'reg', hemo: 'dual' } }, { id: uid(), tipo: 'gastropatia', seg: 'antro', d: { kimura: 'C2', hp: 'pos', sydney: 'si', zona: ['atrofia'], signos: ['nodular'] } }, { id: uid(), tipo: 'gastropatia', seg: 'cuerpo', d: { zona: ['mi'], bxr: ['histo'] } }, { id: uid(), tipo: 'hernia', seg: 'uge', d: {} }]; return e; } },
    { t: 'VCC · lesión serrada y adenoma de 12 mm', f: function () { var e = nuevo('vcc', { nombre: 'Paciente de ejemplo B', edad: 62, sexo: 'F', indicacion: 'Rastreo de cáncer colorrectal, riesgo promedio.', endoscopista: 'Endoscopista de ejemplo', consentimiento: 'si', sedacion: 'propofol', equipo: 'c700', tec: ['bli'], prep: 'fosfo', tolera: 'buena', famCCR: 'no' }); e.calidad = { boston: { d: 2, t: 3, i: 3 }, ciego: 'si', ileon: 'si', retro: 'si', retirada: 9 }; e.vistos = todosVistos('vcc'); e.hallazgos = [{ id: uid(), tipo: 'polipo', seg: 'asc', d: { mm: 8, n: 1, paris: '0-IIa', nice: '1', wasp: ['nube', 'borde'], moco: 'si', imp: 'ssl', res: 'fria', completa: 'si', recup: 'si' } }, { id: uid(), tipo: 'polipo', seg: 'sigma', d: { mm: 12, n: 1, paris: '0-Isp', nice: '2', jnet: '2A', imp: 'adenoma', res: 'caliente', completa: 'si', recup: 'si' } }, { id: uid(), tipo: 'diverticulos', seg: 'sigma', d: { grado: 'mod', compl: 'no' } }, { id: uid(), tipo: 'hemorroides', seg: 'anal', d: { gol: 'II' } }]; return e; } },
    { t: 'VCC · LST-NG pseudodeprimida (para ver la segunda mirada)', f: function () { var e = nuevo('vcc', { nombre: 'Paciente de ejemplo C', edad: 71, sexo: 'M', indicacion: 'Test de sangre oculta positivo.', endoscopista: 'Endoscopista de ejemplo', consentimiento: 'si', sedacion: 'propofol', equipo: 'c700z', tec: ['bli', 'zoom'] }); e.calidad = { boston: { d: 2, t: 2, i: 3 }, ciego: 'si', retro: 'si', retirada: 5 }; e.vistos = todosVistos('vcc'); e.hallazgos = [{ id: uid(), tipo: 'polipo', seg: 'transv', d: { mm: 28, n: 1, paris: '0-IIc', lst: 'NGPD', nice: '2', jnet: '2B', imp: 'adenoma', res: 'emrf', completa: 'dudosa', recup: 'si', tatuaje: 'no' } }, { id: uid(), tipo: 'polipo', seg: 'asc', d: { mm: 11, n: 1, paris: '0-IIa', nice: '1', imp: 'hp', res: 'fria', recup: 'si' } }]; return e; } },
    { t: 'VCC · colitis ulcerosa en vigilancia (Mayo por segmento)', f: function () { var e = nuevo('vcc', { nombre: 'Paciente de ejemplo D', edad: 46, sexo: 'F', indicacion: 'Colitis ulcerosa extensa de 10 años: vigilancia de displasia y control de actividad.', endoscopista: 'Endoscopista de ejemplo', consentimiento: 'si', sedacion: 'propofol', equipo: 'c700', tec: ['bli'], prep: 'peg4', tolera: 'buena', famCCR: 'no' }); e.calidad = { boston: { d: 3, t: 3, i: 3 }, ciego: 'si', ileon: 'si', retro: 'si', retirada: 14 }; e.vistos = todosVistos('vcc'); e.hallazgos = [{ id: uid(), tipo: 'cu', seg: 'recto', d: { mayo: '2', ext: 'E3', anios: 10, bx: 'si' } }, { id: uid(), tipo: 'cu', seg: 'sigma', d: { mayo: '1', bx: 'si' } }, { id: uid(), tipo: 'cu', seg: 'transv', d: { mayo: '1', bx: 'si' } }, { id: uid(), tipo: 'cu', seg: 'asc', d: { mayo: '0', bx: 'si' } }]; ['recto', 'sigma', 'transv', 'asc'].forEach(function (k) { delete e.vistos[k]; }); return e; } }
  ];
  function verEjemplos() {
    dialogo('<h3>Casos de ejemplo</h3><p class="meta">Pacientes ficticios para ver cómo trabaja la app. Reemplazan el estudio en pantalla. <b>No se guardan en «Guardados» ni se suben a la base</b>, aunque los firmes.</p><div class="lista-guardados">' + EJEMPLOS.map(function (x, i) { return '<button data-ej="' + i + '">' + esc(x.t) + '</button>'; }).join('') + '</div><div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>', function (v) {
      v.addEventListener('click', function (e) { var b = e.target.closest('[data-ej]'); if (!b) return; S.est = EJEMPLOS[+b.dataset.ej].f(); S.est.ejemplo = true; S.seg = null; S.pes = 'segmento'; S.vista = 'medico'; S.ia = { estado: '', texto: '' }; escribir(CLAVE, S.est); v.remove(); refrescar(); });
    });
  }

  /* ---------- móvil ---------- */
  function irMovil(id) { $$('.app > section').forEach(function (s) { s.classList.toggle('ver', s.id === id); }); $$('.navmov button').forEach(function (b) { b.classList.toggle('on', b.dataset.mov === id); }); if (window.innerWidth < 700) window.scrollTo(0, 0); }

  /* ---------- eventos ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, [data-ir]'); if (!t) return;
    var d = t.dataset;
    if (d.ayuda) {
      e.preventDefault();
      S.ayudaVer = S.ayudaVer || {};
      var ab = !S.ayudaVer[d.ayuda]; S.ayudaVer[d.ayuda] = ab;
      t.classList.toggle('on', ab); t.setAttribute('aria-expanded', ab ? 'true' : 'false');
      var sm = ayudaDe(t); if (sm) { sm.classList.remove('flota'); sm.style.width = sm.style.left = sm.style.top = ''; sm.classList.toggle('ver', ab); }
      return;
    }
    if (d.t && t.parentNode.id === 'tipo') {
      if (d.t === S.est.tipo) return;
      if (S.est.hallazgos.length || S.est.firmado) { if (!confirm('¿Empezar un estudio ' + (d.t === 'vcc' ? 'de colon' : 'alto') + ' para el mismo paciente? El actual queda en «Guardados».')) return; guardarEnLista(); var p = S.est.paciente; S.est = nuevo(d.t, { nombre: p.nombre, dni: p.dni, nac: p.nac, edad: p.edad, sexo: p.sexo, cobertura: p.cobertura, afiliado: p.afiliado, email: p.email, antecedentes: p.antecedentes, antiag: p.antiag, antit: (p.antit || []).slice(), antitRiesgo: p.antitRiesgo, antitSusp: p.antitSusp, rin: p.rin, fecha: p.fecha, endoscopista: p.endoscopista, sedacion: p.sedacion, anestesia: p.anestesia, consentimiento: '' }); }
      else { S.est.tipo = d.t; S.est.vistos = {}; }
      S.seg = null; cambio(); return;
    }
    if (d.mov) { irMovil(d.mov); return; }
    if (d.buscar) { abrirBuscador(); return; }
    if (d.atajos) { verAtajos(); return; }
    if (d.ctrl && !S.est.firmado) {
      var ct = S.est.cierre.control || {};
      if (d.ctrl === 'app') ct.usar = 'app';
      else { if (!+ct.meses) { var gg = S.ev.sugeridoApp || S.ev.proximo; ct.meses = String(gg ? Math.max(1, Math.round(gg.m)) : 12); ct.origen = ct.origen || 'endoscopista'; } ct.usar = 'medico'; }
      S.est.cierre.control = ct; cambio(); return;
    }
    if (d.importar === 'cerrar') { S.est.importado.cerrado = true; cambio(); return; }
    if (d.importar === 'ver') { S.est.importado.cerrado = false; S.pes = 'paciente'; cambio(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.importar === 'ia') { pulirDesarrollo(t); return; }
    if (d.irimp) { var dd = JSON.parse(d.irimp); if (dd.txt && S.est.importado) { S.est.importado.vistas = S.est.importado.vistas || {}; S.est.importado.vistas[dd.txt] = 1; escribir(CLAVE, S.est); } if (dd.seg) { S.seg = dd.seg; S.pes = 'segmento'; } else S.pes = dd.pes || 'paciente'; pintarLinea(); pintarEditor(); irMovil('colEditor'); irAlDato(dd); return; }
    if (d.p) { S.pes = d.p; pintarEditor(); return; }
    if (d.vista) { S.vista = d.vista; pintarInforme(); return; }
    if (d.seg) { S.seg = d.seg; S.pes = 'segmento'; pintarLinea(); pintarEditor(); irMovil('colEditor'); return; }
    /* moverse entre estaciones o solapas NO es modificar el informe: solo cuenta si de verdad se marcó algo nuevo */
    var marco = false;
    if (d.marcar && !S.est.firmado && !(d.marcar === 'ileon' && S.ev.ileonNoCanulado) && !S.est.vistos[d.marcar] && !S.est.hallazgos.some(function (h) { return h.seg === d.marcar; })) { S.est.vistos[d.marcar] = 1; marco = true; }
    if (d.irseg) { S.seg = d.irseg; S.pes = 'segmento'; if (marco) cambio(); else { escribir(CLAVE, S.est); refrescar(); } window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.ir) { S.pes = d.ir; if (marco) cambio(); else pintarEditor(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (d.normal) { if (S.est.hallazgos.some(function (h) { return h.seg === S.seg; })) { toast('Quitá los hallazgos para marcarla normal.'); return; } S.est.vistos[S.seg] = S.est.vistos[S.seg] ? 0 : 1; if (S.seg === 'ileon' && S.est.vistos.ileon) S.est.calidad.ileon = 'si'; cambio(); return; }
    if (d.nocan) { if (S.est.hallazgos.some(function (h) { return h.seg === 'ileon'; })) { toast('Quitá los hallazgos del íleon para marcarlo no canulado.'); return; } if (S.est.calidad.ileon === 'no') S.est.calidad.ileon = ''; else { S.est.calidad.ileon = 'no'; delete S.est.vistos.ileon; } cambio(); return; }
    if (d.add) { agregarHallazgo(d.add, S.seg); return; }
    if (d.borrar) {
      var quitar = function () { S.est.hallazgos = S.est.hallazgos.filter(function (h) { return h.id !== d.borrar; }); cambio(); };
      var tj = t.closest('.tarjeta');
      if (tj && !S.est.firmado && !sinCuenta() && !sinMovimiento()) { tj.style.height = tj.offsetHeight + 'px'; void tj.offsetHeight; tj.classList.add('sale'); setTimeout(quitar, 200); } else quitar();
      return;
    }
    if (d.h && d.c) {
      var h = S.est.hallazgos.filter(function (x) { return x.id === d.h; })[0];
      if (d.m) { var a = (h.d[d.c] || []).slice(), i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); h.d[d.c] = a; }
      else h.d[d.c] = h.d[d.c] === d.v ? '' : d.v;
      cambio(); return;
    }
    if (d.ck && /^retro\./.test(d.ck) && !(d.ck === 'retro.hill' && d.v === 'ne') && !S.est.hallazgos.some(function (x) { return x.seg === 'cardias'; })) S.est.vistos.cardias = 1;
    if (d.ck) { var val = getP(d.ck), nv = (String(val) === d.v) ? '' : (d.ck === 'rastreoMeses' ? +d.v : d.v); setP(d.ck, nv); if (d.ck === 'guia') AJ.guia = nv || 'esge'; if (d.ck === 'rastreoMeses') AJ.rastreoMeses = nv || 120; escribir(CLAVE_AJ, AJ); cambio(); return; }
    if (d.mk) { var arr = (getP(d.mk) || []).slice(), j = arr.indexOf(d.v); if (j >= 0) arr.splice(j, 1); else arr.push(d.v); setP(d.mk, arr); cambio(); return; }
    if (d.foto !== undefined) { S.est.fotos.splice(+d.foto, 1); if (S.est.marcas) S.est.marcas.splice(+d.foto, 1); cambio(); return; }
    if (d.textos) { editarTextos(); return; }
    if (d.irmarcar) { S.pes = 'cierre'; pintarLinea(); pintarEditor(); irMovil('colEditor'); var fz = $('#editor .fotos'); if (fz) fz.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (d.fmarcar !== undefined) { editarMarcas(+d.fmarcar); return; }
    if (d.prev) { marcarPrevio(d.prev, d.pv); return; }
    if (d.prevfotos) { verFotosPrevias(d.prevfotos); return; }
    if (d.prevok !== undefined) { S.est.previosNombre = d.prevok; cambio(); return; }
    if (d.firma) {
      var cv = $('#lienzo');
      if (d.firma === 'borrar') { S.est.cierre.firma = ''; cambio(); return; }
      if (d.firma === 'mia') { S.est.cierre.firma = miFirma(); cambio(); return; }
      if (d.firma === 'limpiar') { cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); cv.dataset.usado = ''; return; }
      if (!cv.dataset.usado) { toast('Firmá en el recuadro primero.'); return; }
      S.est.cierre.firma = cv.toDataURL('image/png'); if (d.firma === 'guardar') { recordarFirma(S.est.cierre.firma); toast('Firma guardada' + (perfil() ? ' en tu cuenta.' : ' en este equipo.')); } cambio(); return;
    }
    if (d.ingreso) { if (d.ingreso === 'entrar') verNube(); else verEjemplos(); return; }
    if (d.modif) { modificar(); return; }
    if (d.apcargar) { modificar({ motivo: 'Llegó la anatomía patológica', despues: function () { S.est.cierre.ap = Object.assign({}, S.est.cierre.ap, { llego: 'si' }); escribir(CLAVE, S.est); irAP(); } }); return; }
    if (d.apquitar !== undefined && !S.est.firmado) { S.est.adjuntoAP.hojas.splice(+d.apquitar, 1); if (!S.est.adjuntoAP.hojas.length) delete S.est.adjuntoAP; cambio(); return; }
    if (d.qrpac) { verEntrega(); return; }
    if (d.imp) { verPDF(d.imp); return; }
    if (d.orden) { verOrden(); return; }
    if (d.aud === 'todo') { $$('.sa-linea li.mas').forEach(function (li) { li.classList.remove('mas'); }); t.closest('li').remove(); return; }
    if (d.aud === 'bajar') { var bl = new Blob([LUMEN_FIRMA.exportar()], { type: 'application/json' }), ae = document.createElement('a'); ae.href = URL.createObjectURL(bl); ae.download = 'lumen-auditoria-' + hoy() + '.json'; ae.click(); setTimeout(function () { URL.revokeObjectURL(ae.href); }, 2000); return; }
    if (d.segundaap) { pedirSegunda(); return; }
    if (d.irap) { irAP(); return; }
    if (d.ia === 'local') { iaLocal(); return; }
    if (d.ia === 'copiar') { S.ia.preg = ($('#iaPreg') || {}).value; S.ia.fuente = 'Gemini'; iaCopiar(); return; }
    if (d.ia === 'google' || d.ia === 'chatgpt') {
      var q = (($('#iaPreg') || {}).value || preguntaIA()).trim(); S.ia.preg = q; S.ia.fuente = d.ia === 'google' ? 'IA de Google' : 'ChatGPT';
      if (q.length > 1800) q = q.slice(0, 1800);
      window.open(d.ia === 'google' ? 'https://www.google.com/search?udm=50&hl=es-419&q=' + encodeURIComponent(q) : 'https://chatgpt.com/?q=' + encodeURIComponent(q), '_blank', 'noopener');
      toast('Se abrió la IA en otra pestaña. Si querés que quede en el informe, copiá la respuesta y pegala abajo.'); var det = $('#iaPegar'); if (det) det.closest('details').open = true; return;
    }
    if (d.ia === 'reset') { S.ia.preg = ''; pintarInforme(); return; }
    if (d.ia === 'pegar') { var tx = ($('#iaPegar') || {}).value || ''; if (tx.trim().length < 10) { toast('Pegá primero la respuesta.'); return; } S.est.ia = { texto: limpiarIA(tx), fuente: S.ia.fuente || 'IA de Google', cuando: Date.now(), base: L.baseAP(S.est) }; guardarIA(); toast('Opinión de IA guardada: sale en el informe y en el PDF.'); return; }
    if (d.ia === 'quitar') { delete S.est.ia; guardarIA(); return; }
  });
  /* el «?» se abre al pasar el mouse por encima (en la computadora) y se cierra al salir, salvo que lo hayas dejado abierto con un clic */
  function ayudaDe(q) { var cp = q.closest('.campo, .segcab'); return cp && cp.querySelector('.ayuda'); }
  var conMouse = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  /* al pasar el mouse sale un globito flotante al lado del «?» (no corre nada de lugar); con un clic queda abierto dentro de la tarjeta */
  document.addEventListener('mouseover', function (e) {
    var q = e.target.closest && e.target.closest('.q-ayuda'); if (!q || !conMouse.matches) return;
    var sm = ayudaDe(q); if (!sm || sm.classList.contains('ver')) return;
    var r = q.getBoundingClientRect(), an = Math.min(360, window.innerWidth - 20);
    sm.classList.add('flota'); sm.style.width = an + 'px'; sm.style.left = Math.max(10, Math.min(r.left - 12, window.innerWidth - an - 10)) + 'px';
    var alto = sm.getBoundingClientRect().height, H = window.innerHeight, top = r.bottom + 8;
    if (top + alto > H - 10) top = r.top - 8 - alto; /* no entra abajo: va arriba del «?» */
    top = Math.max(10, Math.min(top, H - 10 - alto)); /* y siempre dentro de la pantalla */
    sm.style.top = top + 'px';
  });
  document.addEventListener('mouseout', function (e) {
    var q = e.target.closest && e.target.closest('.q-ayuda'); if (!q || (e.relatedTarget && q.contains(e.relatedTarget))) return;
    var sm = ayudaDe(q); if (sm && sm.classList.contains('flota')) { sm.classList.remove('flota'); sm.style.width = sm.style.left = sm.style.top = ''; }
  });
  document.addEventListener('input', function (e) {
    var t = e.target, d = t.dataset;
    if (d.k) {
      setP(d.k, t.value);
      if ($('#pistaHered')) $('#pistaHered').hidden = !faltaHered();
      if (d.k === 'paciente.email' && $('#pistaMail')) $('#pistaMail').innerHTML = pistaMail(t.value);
      if (d.k === 'paciente.rin' && $('#cajaAT')) $('#cajaAT').innerHTML = htmlAT();
      if (d.k === 'paciente.nac' || (d.k === 'paciente.fecha' && S.est.paciente.nac)) { var ed = edadDe(S.est.paciente.nac, S.est.paciente.fecha); if (ed !== '') { S.est.paciente.edad = ed; var ei = $('[data-k="paciente.edad"]'); if (ei) ei.value = ed; } }
      if ((d.k === 'paciente.hIni' || d.k === 'paciente.hFin') && S.est.paciente.hIni && S.est.paciente.hFin && S.est.tipo === 'eda') { var a = S.est.paciente.hIni.split(':'), b = S.est.paciente.hFin.split(':'), m = (+b[0] * 60 + +b[1]) - (+a[0] * 60 + +a[1]); if (m > 0) S.est.calidad.tiempo = m; }
      if (d.k === 'cierre.institucion') { AJ.institucion = t.value; escribir(CLAVE_AJ, AJ); }
      /* si el médico cambia el intervalo o el motivo, ya no es «lo que decía el informe»: es su criterio */
      if (/^cierre\.control\.(meses|texto)$/.test(d.k) && S.est.cierre.control) S.est.cierre.control.origen = 'endoscopista';
      t.closest('.campo') && t.closest('.campo').classList.toggle('falta', !t.value && !!t.closest('.campo').querySelector('i'));
      cambio(true);
    } else if (d.h && d.c) {
      var h = S.est.hallazgos.filter(function (x) { return x.id === d.h; })[0]; h.d[d.c] = t.value; cambio(true);
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.dataset && e.target.dataset.num && e.target.dataset.h) {
      var mh = String(e.target.value).replace(',', '.').match(/\d+(\.\d+)?/), lh = mh ? mh[0] : '';
      var hh = S.est.hallazgos.filter(function (x) { return x.id === e.target.dataset.h; })[0];
      if (lh !== e.target.value) { e.target.value = lh; if (!lh) toast('Escribí solo el número (por ejemplo 8).'); }
      /* al terminar de escribir se actualizan la tarjeta («Faltan…») y el renglón en rojo, sin perder el Tab */
      if (hh) { hh.d[e.target.dataset.c] = lh; repintarConFoco(); }
      return;
    }
    if (e.target.dataset && e.target.dataset.h && e.target.dataset.c && e.target.tagName === 'TEXTAREA') { repintarConFoco(); return; }
    if (e.target.dataset && e.target.dataset.k === 'paciente.dni') { /* solo el número: sin «DNI», puntos ni espacios. Un pasaporte queda como está */
      var dn = e.target.value.replace(/^\s*d\.?\s*n\.?\s*i\.?[\s:.nº°]*/i, '').replace(/[.\s-]/g, '');
      if (/^\d+$/.test(dn) && dn !== e.target.value) { e.target.value = dn; setP('paciente.dni', dn); cambio(); }
      if (/^\d+$/.test(dn) && (dn.length < 7 || dn.length > 8)) toast('Revisá el DNI: tiene ' + dn.length + ' números (lo habitual son 7 u 8).');
    }
    if (e.target.dataset && /^uge\.(z|uge|hiato)$/.test(e.target.dataset.k || '')) {
      var mu = String(e.target.value).replace(',', '.').match(/\d+(\.\d+)?/), lu = mu ? mu[0] : '';
      if (lu !== e.target.value) { var habia = String(e.target.value).trim(); e.target.value = lu; setP(e.target.dataset.k, lu); if (!lu && habia) toast('Escribí solo el número, en cm (por ejemplo 38).'); }
      /* se vuelve a pintar después de que el cursor pasó a la casilla siguiente (Tab), y se lo deja ahí */
      sincronizarReparos(); repintarConFoco(); return;
    }
    if (e.target.dataset && /^(calidad\.(retirada|tiempo|fotos)|paciente\.edad)$/.test(e.target.dataset.k || '')) {
      var m = String(e.target.value).replace(',', '.').match(/\d+(\.\d+)?/), lim = e.target.value;
      lim = m ? m[0] : ''; if (lim !== e.target.value) { e.target.value = lim; setP(e.target.dataset.k, lim); cambio(); if (!lim) toast('Escribí solo el número (por ejemplo 8).'); }
      return;
    }
    if (e.target.id === 'fFotos') { cargarFotos(e.target.files); return; }
    if (e.target.id === 'fImportar') { importarArchivo(e.target.files[0]); return; }
    if (e.target.id === 'fFirma' && e.target.files[0]) {
      procesarFirma(e.target.files[0]).then(function (dato) {
        dialogo('<h3>Así queda tu firma</h3><p style="text-align:center"><img src="' + dato + '" style="max-width:100%;height:90px;background:#fff;border:1px solid var(--linea);border-radius:10px;padding:6px"></p><p class="meta">Se sacó el fondo y se recortó. Si no se ve bien, probá con otra foto: tinta oscura, papel blanco y buena luz.</p><div class="pie"><button class="btn" data-cerrar="1">Cancelar</button>' + (S.est.firmado ? '' : '<button class="btn" id="fiSolo">Usar solo en este informe</button>') + '<button class="btn prim" id="fiMia">Guardar como mi firma</button></div>', function (v) {
          var solo = v.querySelector('#fiSolo');
          if (solo) solo.onclick = function () { S.est.cierre.firma = dato; v.remove(); cambio(); };
          v.querySelector('#fiMia').onclick = function () { recordarFirma(dato); if (!S.est.firmado) S.est.cierre.firma = dato; $$('.velo').forEach(function (x) { x.remove(); }); toast('Firma guardada' + (perfil() ? ' en tu cuenta: se usa sola en tus informes nuevos.' : ' en este equipo.') + (S.est.firmado ? '' : ' El QR aparece al tocar «Firmar informe».')); if (!S.est.firmado) cambio(); else refrescar(); };
        });
      }, function (err) { toast(err.message); });
      e.target.value = ''; return;
    }
    if (e.target.dataset.h || e.target.tagName === 'SELECT') pintarEditor();
  });
  $('#bNuevo').onclick = function () { if (LUMEN_NUBE.hayConfig() && !perfil()) { irMovil('colEditor'); toast('Ingresá con tu cuenta para empezar un informe nuevo.'); verNube(); return; } if (S.est.hallazgos.length && !S.est.firmado && !esEjemplo(S.est) && !confirm('¿Empezar un estudio nuevo? El borrador actual se guarda en «Guardados».')) return; if (S.est.paciente.nombre) guardarEnLista(); S.est = nuevo(S.est.tipo); S.seg = null; S.pes = 'paciente'; S.ia = { estado: '', texto: '' }; cambio(); irMovil('colEditor'); };
  $('#bEjemplos').onclick = verEjemplos;
  $('#bImportar').onclick = function () {
    if (LUMEN_NUBE.hayConfig() && !perfil()) { irMovil('colEditor'); toast('Ingresá con tu cuenta para importar un informe.'); verNube(); return; }
    if (S.est.hallazgos.length && !S.est.firmado && !esEjemplo(S.est) && !confirm('¿Importar un informe? El borrador actual se guarda en «Guardados».')) return;
    var fi = $('#fImportar'); fi.value = ''; fi.click();
  };
  /* en la computadora: soltar el PDF encima de la app también lo importa */
  var arrastre = 0;
  function conArchivo(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
  document.addEventListener('dragenter', function (e) { if (!conArchivo(e)) return; arrastre++; document.body.classList.add('soltar'); });
  document.addEventListener('dragleave', function (e) { if (!conArchivo(e)) return; if (--arrastre <= 0) { arrastre = 0; document.body.classList.remove('soltar'); } });
  document.addEventListener('dragover', function (e) { if (conArchivo(e)) e.preventDefault(); });
  document.addEventListener('drop', function (e) {
    if (!conArchivo(e)) return; e.preventDefault(); arrastre = 0; document.body.classList.remove('soltar');
    if (e.target.closest && e.target.closest('label, input[type=file]')) return;
    var f = e.dataTransfer.files[0]; if (!f) return;
    /* fotos soltadas sobre un estudio que se está cargando: van a sus imágenes, como «Agregar imágenes» (no se toman como un informe) */
    var todas = Array.prototype.slice.call(e.dataTransfer.files), soloFotos = todas.every(function (x) { return /^image\//.test(x.type); });
    var enCurso = S.est.paciente.nombre || S.est.hallazgos.length || (S.est.fotos || []).length;
    if (soloFotos && (enCurso || todas.length > 1)) {
      if (S.est.firmado) { toast('El informe está firmado: tocá «Modificar informe» para sumar imágenes.'); return; }
      cargarFotos(todas); toast(todas.length > 1 ? 'Se suman ' + todas.length + ' imágenes al estudio (en «4 · Cierre»).' : 'Se suma la imagen al estudio (en «4 · Cierre»).'); return;
    }
    if (LUMEN_NUBE.hayConfig() && !perfil()) { toast('Ingresá con tu cuenta para importar un informe.'); verNube(); return; }
    if (S.est.hallazgos.length && !S.est.firmado && !esEjemplo(S.est) && !confirm('¿Importar «' + f.name + '»? El borrador actual se guarda en «Guardados».')) return;
    importarArchivo(f);
  });
  $('#bGuardados').onclick = verGuardados;
  /* celular: los botones que se usan menos quedan detrás de «Más» para que el encabezado no tape la pantalla (27-12-2026) */
  function masBotones(on) { var b = $('#bMas'); $('.barra').classList.toggle('con-mas', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); b.textContent = on ? 'Menos' : 'Más'; }
  $('#bMas').onclick = function () { masBotones(this.getAttribute('aria-expanded') !== 'true'); };
  ['#bEjemplos', '#bGuardados', '#bNoche'].forEach(function (s) { $(s).addEventListener('click', function () { masBotones(false); }); });
  function ponerNoche(on) {
    document.body.classList.toggle('noche', on);
    var b = $('#bNoche'); if (b) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.innerHTML = on ? '☀︎ Día' : '☾ Sala'; b.title = on ? 'Volver a la pantalla clara' : 'Modo noche para la sala a oscuras'; }
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = on ? '#05090c' : '#0b1f2a';
  }
  try { ponerNoche(localStorage.getItem('lumen.noche') === '1'); } catch (x) {}
  if ($('#bNoche')) $('#bNoche').onclick = function () { var on = !document.body.classList.contains('noche'); ponerNoche(on); try { localStorage.setItem('lumen.noche', on ? '1' : ''); } catch (x) {} toast(on ? 'Modo noche: pantalla oscura para la sala. El PDF sale igual que siempre.' : 'Pantalla clara.'); };
  migrarLista();
  $('#bNube').onclick = verNube;
  window.addEventListener('online', function () { pintarNube(); nubeSync().then(function () { colaAP(); }); });
  window.addEventListener('offline', pintarNube);
  function alCambiarCuenta() { nubeLista = true; pintarNube(); if (perfil() && aplicarPerfil(S.est)) escribir(CLAVE, S.est); refrescar(); if (sinCuenta()) irMovil('colEditor'); if (perfil()) { traerAP(); colaAP(); } else if (S.apPend) traerAP(); }
  if (LUMEN_NUBE.hayConfig()) { LUMEN_NUBE.alCambiar(alCambiarCuenta); LUMEN_NUBE.iniciar().then(alCambiarCuenta, alCambiarCuenta); }
  $('#bIA').onclick = function () { S.vista = 'segunda'; pintarInforme(); irMovil('colInforme'); var c = $('#colInforme'); if (c && window.innerWidth >= 700) c.scrollIntoView({ behavior: 'smooth' }); };
  function verFaltan() {
    if (document.querySelector('.velo .faltan-lista')) return; /* doble toque: una sola ventana */
    var f = S.ev.faltan || [];
    dialogo('<h3>Para firmar falta completar</h3><p class="meta">El informe está al ' + S.ev.completitud + ' %. Tocá cada renglón para ir a completarlo.</p><div class="faltan-lista">' + f.slice(0, 40).map(function (x, i) { return '<button class="btn falta-ir" data-fi="' + i + '">' + esc(x.txt) + ' →</button>'; }).join('') + '</div>' + (f.length > 40 ? '<p class="meta">… y ' + (f.length - 40) + ' más.</p>' : '') + '<div class="pie"><button class="btn" data-cerrar="1">Cerrar</button></div>', function (v) {
      v.addEventListener('click', function (e) {
        var bt = e.target.closest('[data-fi]'); if (!bt) return; var x = f[+bt.dataset.fi]; v.remove();
        S.pes = x.pes; if (x.seg) S.seg = x.seg; escribir(CLAVE, S.est); refrescar(); irMovil('colEditor'); window.scrollTo({ top: 0 });
        var tj = x.hid && document.querySelector('#editor [data-hid="' + x.hid + '"]'); if (tj) (tj.querySelector('.campo.falta, .falta') || tj).scrollIntoView({ block: 'center' }); /* derecho a lo que falta */
      });
    });
  }
  $('#bFirmar').onclick = function () { if (S.historico) { toast('Estás viendo una versión anterior: no se firma. Abrí la versión vigente desde «Guardados».'); return; } if (S.est.firmado) modificar(); else if (S.ev.completitud < 100) verFaltan(); else firmar(); };
  $('#bNormales').onclick = function () { var n = 0; L.SEG[S.est.tipo].forEach(function (s) { if (!S.est.vistos[s.id] && !(s.id === 'ileon' && S.ev.ileonNoCanulado) && !S.est.hallazgos.some(function (h) { return h.seg === s.id; })) { S.est.vistos[s.id] = 1; n++; } }); cambio(); toast(n ? n + ' estaciones marcadas como normales.' : 'No quedaban estaciones sin evaluar.'); };
  window.addEventListener('afterprint', function () { delete document.body.dataset.imp; });

  refrescar();
  window.__LUMEN = S;
})();
