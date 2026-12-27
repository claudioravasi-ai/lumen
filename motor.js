/* LUMEN · motor clínico de informes endoscópicos
   Reglas deterministas (sin internet, sin IA paga). Cada salida dice de qué guía sale.
   No reemplaza el juicio del médico: ordena, calcula y avisa incoherencias. */
var LUMEN = (function () {
  'use strict';

  var VERSION = '0.3.36';

  /* ---------- Recorrido (estaciones de la línea) ---------- */
  var SEG = {
    eda: [
      { id: 'esof_sup', n: 'Esófago superior', c: 'Esóf. sup.', g: 'Esófago' },
      { id: 'esof_med', n: 'Esófago medio', c: 'Esóf. medio', g: 'Esófago' },
      { id: 'esof_inf', n: 'Esófago inferior', c: 'Esóf. inf.', g: 'Esófago' },
      { id: 'uge', n: 'Unión gastroesofágica', c: 'Unión GE', g: 'Esófago' },
      { id: 'cardias', n: 'Cardias (retrovisión)', c: 'Cardias', g: 'Estómago' },
      { id: 'fundus', n: 'Fondo gástrico', c: 'Fondo', g: 'Estómago' },
      { id: 'cuerpo', n: 'Cuerpo gástrico', c: 'Cuerpo', g: 'Estómago' },
      { id: 'incisura', n: 'Incisura angular', c: 'Incisura', g: 'Estómago' },
      { id: 'antro', n: 'Antro', c: 'Antro', g: 'Estómago' },
      { id: 'piloro', n: 'Píloro', c: 'Píloro', g: 'Estómago' },
      { id: 'bulbo', n: 'Bulbo duodenal', c: 'Bulbo', g: 'Duodeno' },
      { id: 'd2', n: 'Segunda porción duodenal y papila', c: '2.ª porción', g: 'Duodeno' }
    ],
    vcc: [
      { id: 'anal', n: 'Canal anal', c: 'Canal anal', g: 'Recto y ano' },
      { id: 'recto', n: 'Recto', c: 'Recto', g: 'Recto y ano' },
      { id: 'sigma', n: 'Colon sigmoides', c: 'Sigmoides', g: 'Colon izquierdo' },
      { id: 'desc', n: 'Colon descendente', c: 'Descendente', g: 'Colon izquierdo' },
      { id: 'esplen', n: 'Ángulo esplénico', c: 'Áng. esplénico', g: 'Colon transverso' },
      { id: 'transv', n: 'Colon transverso', c: 'Transverso', g: 'Colon transverso' },
      { id: 'hepat', n: 'Ángulo hepático', c: 'Áng. hepático', g: 'Colon transverso' },
      { id: 'asc', n: 'Colon ascendente', c: 'Ascendente', g: 'Colon derecho' },
      { id: 'ciego', n: 'Ciego (válvula y orificio apendicular)', c: 'Ciego', g: 'Colon derecho' },
      { id: 'ileon', n: 'Íleon terminal', c: 'Íleon', g: 'Colon derecho' }
    ]
  };
  var PROXIMAL = { ciego: 1, asc: 1, hepat: 1, transv: 1 };
  var RECTOSIGMA = { recto: 1, sigma: 1 };
  var ESTOMAGO = ['cardias', 'fundus', 'cuerpo', 'incisura', 'antro', 'piloro'];
  var ESOFAGO = ['esof_sup', 'esof_med', 'esof_inf', 'uge'];
  var COLON = ['recto', 'sigma', 'desc', 'esplen', 'transv', 'hepat', 'asc', 'ciego'];

  function enLetras(m) { m = +m; if (!Number.isInteger(m) && m < 3) { var sem = Math.round(m * 52 / 12); return 'en ' + sem + ' semana' + (sem > 1 ? 's' : ''); } if (m < 12) return 'en ' + m + ' mes' + (m > 1 ? 'es' : ''); var a = m / 12; return 'en ' + (a === 1 ? '1 año' : (Number.isInteger(a) ? a : a.toFixed(1).replace('.', ',')) + ' años'); }
  function segNombre(id) {
    var t = SEG.eda.concat(SEG.vcc);
    for (var i = 0; i < t.length; i++) if (t[i].id === id) return t[i].n;
    return id;
  }

  /* ---------- Catálogo de hallazgos y sus campos ---------- */
  var SN = [['no', 'No'], ['si', 'Sí']];
  var PARIS = [['0-Ip', '0-Ip pediculada'], ['0-Isp', '0-Isp subpediculada'], ['0-Is', '0-Is sésil'], ['0-IIa', '0-IIa levemente elevada'], ['0-IIb', '0-IIb plana'], ['0-IIc', '0-IIc deprimida'], ['0-III', '0-III excavada']];

  var TIPOS = {
    /* ===== ALTA ===== */
    esofagitis: { e: 'eda', n: 'Esofagitis por reflujo (Los Ángeles)', ic: '◐', segs: ['esof_inf', 'uge', 'esof_med'],
      campos: [{ k: 'la', l: 'Clasificación de Los Ángeles', t: 'chips', req: 1, ops: [['A', 'A · erosiones ≤5 mm que no pasan de un pliegue a otro'], ['B', 'B · al menos una >5 mm, sin pasar de un pliegue a otro'], ['C', 'C · continuas entre 2 o más pliegues, <75 % de la circunferencia'], ['D', 'D · ≥75 % de la circunferencia']] }] },
    barrett: { e: 'eda', n: 'Esófago de Barrett', ic: '▤', segs: ['uge', 'esof_inf'],
      campos: [
        { k: 'C', l: 'Praga C (circunferencial)', t: 'num', u: 'cm', req: 1 },
        { k: 'M', l: 'Praga M (máxima)', t: 'num', u: 'cm', req: 1 },
        { k: 'disp', l: 'Displasia conocida', t: 'chips', req: 1, ops: [['nd', 'Sin displasia'], ['desc', 'Sin histología previa'], ['ind', 'Indefinida'], ['dbg', 'Bajo grado'], ['dag', 'Alto grado / cáncer']] },
        { k: 'visible', l: 'Lesión visible', t: 'chips', req: 1, ops: SN },
        { k: 'seattle', l: 'Biopsias Seattle (4 cuadrantes c/2 cm)', t: 'chips', req: 1, ops: SN }] },
    hernia: { e: 'eda', n: 'Hernia hiatal / válvula', ic: '⌓', segs: ['uge', 'cardias'],
      campos: [
        { k: 'cm', l: 'Longitud axial', t: 'num', u: 'cm', req: 1 }] },
    varices_e: { e: 'eda', n: 'Várices esofágicas', ic: '≋', segs: ['esof_inf', 'esof_med', 'uge'],
      campos: [
        { k: 'paquet', l: 'Clasificación de Paquet', t: 'chips', req: 1, ops: [['I', 'I · mínima protrusión, rectas, 1 cuadrante o telangiectasias'], ['II', 'II · moderada protrusión, 2 cuadrantes, rectas o en rosario'], ['III', 'III · 3 cuadrantes, tortuosas, hasta la mitad de la luz'], ['IV', 'IV · 4 cuadrantes, gruesas, más de la mitad de la luz']] },
        { k: 'rojos', l: 'Signos rojos', t: 'chips', req: 1, ops: SN },
        { k: 'sangrado', l: 'Sangrado', t: 'chips', req: 1, ops: [['no', 'No'], ['reciente', 'Estigma reciente'], ['activo', 'Activo']] },
        { k: 'lig', l: 'Ligadura realizada', t: 'chips', ops: SN }] },
    varices_g: { e: 'eda', n: 'Várices gástricas', ic: '≋', segs: ['cardias', 'fundus'],
      campos: [
        { k: 'sarin', l: 'Sarin', t: 'chips', req: 1, ops: [['GOV1', 'GOV1 · curvatura menor'], ['GOV2', 'GOV2 · hacia fondo'], ['IGV1', 'IGV1 · fondo aisladas'], ['IGV2', 'IGV2 · ectópicas']] },
        { k: 'sangrado', l: 'Sangrado', t: 'chips', req: 1, ops: [['no', 'No'], ['reciente', 'Estigma reciente'], ['activo', 'Activo']] }] },
    eoe: { e: 'eda', n: 'Signos de esofagitis eosinofílica', ic: '◎', segs: ['esof_sup', 'esof_med', 'esof_inf'],
      campos: [
        { k: 'E', l: 'Edema (pérdida del patrón vascular)', t: 'chips', req: 1, ops: [['0', 'No'], ['1', 'Sí']] },
        { k: 'R', l: 'Anillos', t: 'chips', req: 1, ops: [['0', '0'], ['1', 'Leves'], ['2', 'Moderados'], ['3', 'Graves']] },
        { k: 'Ex', l: 'Exudados', t: 'chips', req: 1, ops: [['0', 'No'], ['1', '≤10 %'], ['2', '>10 %']] },
        { k: 'F', l: 'Surcos', t: 'chips', req: 1, ops: [['0', 'No'], ['1', 'Sí']] },
        { k: 'S', l: 'Estenosis', t: 'chips', req: 1, ops: [['0', 'No'], ['1', 'Sí']] },
        { k: 'bx', l: 'Biopsias tomadas', t: 'num', u: 'muestras', req: 1 }] },
    ulcera: { e: 'eda', n: 'Úlcera péptica', ic: '●', segs: ['esof_inf', 'cardias', 'fundus', 'cuerpo', 'incisura', 'antro', 'piloro', 'bulbo', 'd2'],
      campos: [
        { k: 'mm', l: 'Tamaño', t: 'num', u: 'mm', req: 1 },
        { k: 'forrest', l: 'Forrest', t: 'chips', req: 1, ops: [['Ia', 'Ia · en chorro'], ['Ib', 'Ib · en napa'], ['IIa', 'IIa · vaso visible'], ['IIb', 'IIb · coágulo adherido'], ['IIc', 'IIc · mancha plana'], ['III', 'III · base limpia']] },
        { k: 'bordes', l: 'Bordes', t: 'chips', req: 1, ops: [['reg', 'Regulares'], ['irr', 'Irregulares / sobreelevados']] },
        { k: 'hemo', l: 'Hemostasia', t: 'chips', ops: [['no', 'No'], ['dual', 'Adrenalina + térmica/clips'], ['clip', 'Clips'], ['term', 'Térmica'], ['polvo', 'Polvo hemostático']] },
        { k: 'bx', l: 'Biopsias de borde y fondo', t: 'chips', ops: SN },
        { k: 'bxn', l: 'Biopsias tomadas', t: 'num', u: 'cantidad' },
        { k: 'sosp', l: 'Otros signos de sospecha (BSG 2026)', t: 'multi', ops: [['fondo', 'Fondo de color irregular o con necrosis'], ['pliegues', 'Pliegues interrumpidos'], ['contacto', 'Bordes que sangran al roce']] }] },
    gastropatia: { e: 'eda', n: 'Gastritis · atrofia · metaplasia', ic: '░', segs: ESTOMAGO,
      campos: [
        { k: 'kimura', l: 'Kimura-Takemoto', t: 'chips', req: 1, ops: [['0', 'Sin atrofia'], ['C1', 'C1'], ['C2', 'C2'], ['C3', 'C3'], ['O1', 'O1'], ['O2', 'O2'], ['O3', 'O3']] },
        { k: 'eggim', l: 'EGGIM (0-10, opcional)', t: 'num', u: 'puntos' },
        { k: 'hp', l: 'Helicobacter pylori', t: 'chips', req: 1, ops: [['pend', 'Test pendiente'], ['pos', 'Positivo'], ['neg', 'Negativo'], ['ne', 'No evaluado']] },
        { k: 'sydney', l: 'Biopsias Sydney (5 frascos)', t: 'chips', req: 1, ops: SN },
        { k: 'zona', l: 'En esta región se ve', t: 'multi', ops: [['atrofia', 'Atrofia'], ['mi', 'Metaplasia intestinal']] },
        { k: 'bxr', l: 'Biopsias de esta región', t: 'multi', ops: [['histo', 'Mucosa (histología)'], ['hp', 'Para H. pylori']] },
        { k: 'factores', l: 'Factores de riesgo gástrico', t: 'multi', ops: [['fam', 'Familiar 1.er grado con cáncer gástrico'], ['mii', 'Metaplasia incompleta'], ['hpp', 'H. pylori persistente']] },
        { k: 'signos', l: 'Signos', t: 'multi', ops: [['eritema', 'Eritema'], ['nodular', 'Nodularidad'], ['erosiones', 'Erosiones'], ['ram', 'RAC ausente'], ['pliegues', 'Pliegues engrosados'], ['mosaico', 'Mosaico (gastropatía portal)']] }] },
    polipo_g: { e: 'eda', n: 'Pólipo gástrico', ic: '◉', segs: ESTOMAGO,
      campos: [
        { k: 'mm', l: 'Tamaño mayor', t: 'num', u: 'mm', req: 1 },
        { k: 'n', l: 'Cantidad', t: 'num', u: 'pólipos', req: 1 },
        { k: 'paris', l: 'París', t: 'chips', req: 1, ops: PARIS },
        { k: 'imp', l: 'Impresión óptica', t: 'chips', req: 1, ops: [['fundico', 'Glándulas fúndicas'], ['hiper', 'Hiperplásico'], ['adenoma', 'Adenoma'], ['otro', 'Otro / dudoso']] },
        { k: 'res', l: 'Conducta', t: 'chips', req: 1, ops: [['bx', 'Biopsia'], ['pol', 'Polipectomía'], ['emr', 'EMR'], ['esd', 'ESD'], ['nada', 'Sin resección']] },
        { k: 'pieza', l: '¿Cómo salió?', t: 'chips', ops: [['bloque', 'En bloque'], ['frag', 'En fragmentos (piecemeal)']] }] },
    lesion_g: { e: 'eda', n: 'Lesión superficial sospechosa (MESDA-G / VS)', ic: '◆', segs: ESOFAGO.concat(ESTOMAGO),
      campos: [
        { k: 'mm', l: 'Tamaño', t: 'num', u: 'mm', req: 1 },
        { k: 'paris', l: 'París', t: 'chips', req: 1, ops: PARIS },
        { k: 'dl', l: 'Línea de demarcación', t: 'chips', req: 1, ops: SN },
        { k: 'imv', l: 'Patrón microvascular irregular', t: 'chips', req: 1, ops: SN },
        { k: 'ims', l: 'Patrón microsuperficial irregular', t: 'chips', req: 1, ops: SN },
        { k: 'ulc', l: 'Ulceración', t: 'chips', req: 1, ops: SN },
        { k: 'bx', l: 'Biopsias dirigidas', t: 'chips', req: 1, ops: SN }] },
    celiaca: { e: 'eda', n: 'Signos de enfermedad celíaca', ic: '⋯', segs: ['bulbo', 'd2'],
      campos: [
        { k: 'signos', l: 'Signos', t: 'multi', req: 1, ops: [['fest', 'Festoneado'], ['plieg', 'Pliegues disminuidos'], ['mosaico', 'Patrón en mosaico'], ['nod', 'Nodularidad']] },
        { k: 'bx', l: 'Biopsias (4 de 2.ª porción + 1-2 de bulbo)', t: 'chips', req: 1, ops: SN }] },
    mallory: { e: 'eda', n: 'Desgarro de Mallory-Weiss', ic: '╱', segs: ['uge', 'cardias'],
      campos: [{ k: 'sangrado', l: 'Sangrado', t: 'chips', req: 1, ops: [['no', 'No'], ['activo', 'Activo']] }] },
    estenosis_e: { e: 'eda', n: 'Estenosis esofágica', ic: '⧖', segs: ['esof_sup', 'esof_med', 'esof_inf', 'uge'],
      campos: [
        { k: 'asp', l: 'Aspecto', t: 'chips', req: 1, ops: [['benigno', 'Regular, benigno'], ['maligno', 'Irregular, sospechoso']] },
        { k: 'franq', l: 'Franqueable con el equipo', t: 'chips', req: 1, ops: SN },
        { k: 'dil', l: 'Dilatación realizada', t: 'chips', ops: SN }] },

    /* ===== COLON ===== */
    polipo: { e: 'vcc', n: 'Pólipo / lesión colorrectal', ic: '◉', segs: COLON,
      campos: [
        { k: 'mm', l: 'Tamaño', t: 'num', u: 'mm', req: 1 },
        { k: 'n', l: 'Lesiones iguales en este segmento', t: 'num', u: 'lesiones', req: 1 },
        { k: 'dist', l: 'Distancia al margen anal (MA)', t: 'num', u: 'cm' },
        { k: 'paris', l: 'París', t: 'chips', req: 1, ops: PARIS },
        { k: 'lst', l: 'LST (si ≥10 mm y plana)', t: 'chips', ops: [['no', 'No corresponde'], ['GH', 'LST-G homogénea'], ['GNM', 'LST-G nodular mixta'], ['NGFE', 'LST-NG elevada plana'], ['NGPD', 'LST-NG pseudodeprimida']] },
        { k: 'nice', l: 'NICE (BLI, sin magnificación)', sec: 'Descripción óptica · cromoendoscopia digital (BLI / LCI)', t: 'chips', ops: [['1', '1'], ['2', '2'], ['3', '3']] },
        { k: 'jnet', l: 'JNET (BLI con magnificación)', t: 'chips', ops: [['1', '1'], ['2A', '2A'], ['2B', '2B'], ['3', '3']] },
        { k: 'kudo', l: 'Kudo (criptas)', t: 'chips', ops: [['I', 'I'], ['II', 'II'], ['II-O', 'II-O'], ['IIIS', 'III-S'], ['IIIL', 'III-L'], ['IV', 'IV'], ['VI', 'V-I'], ['VN', 'V-N']] },
        { k: 'wasp', l: 'Signos WASP (cuantos más, más probable lesión serrada sésil)', sec: 'Descripción óptica de lesión serrada', t: 'multi', ops: [['nube', 'Superficie nubosa'], ['borde', 'Bordes indistintos'], ['forma', 'Forma irregular'], ['puntos', 'Puntos oscuros en criptas']] },
        { k: 'moco', l: 'Capa de moco (mucus cap)', t: 'chips', ops: SN },
        { k: 'imp', l: 'Impresión óptica', sec: 'Impresión y conducta', t: 'chips', req: 1, ops: [['hp', 'Hiperplásico'], ['ssl', 'Lesión serrada sésil'], ['adenoma', 'Adenoma'], ['tsa', 'Adenoma serrado tradicional'], ['ca', 'Sospecha de cáncer']] },
        { k: 'res', l: 'Resección', t: 'chips', req: 1, ops: [['fria', 'Asa fría'], ['caliente', 'Asa caliente'], ['pinza', 'Pinza'], ['emrb', 'EMR en bloque'], ['emrf', 'EMR fragmentada'], ['esd', 'ESD'], ['bx', 'Solo biopsia'], ['no', 'No resecado']] },
        { k: 'pieza', l: '¿Cómo salió?', t: 'chips', ops: [['bloque', 'En bloque'], ['frag', 'En fragmentos (piecemeal)']] },
        { k: 'completa', l: '¿Salió completa?', t: 'chips', ops: [['si', 'Completa'], ['dudosa', 'Dudosa'], ['no', 'Incompleta']] },
        { k: 'recup', l: 'Pieza recuperada', t: 'chips', ops: SN },
        { k: 'tatuaje', l: 'Marcación con tinta china (tatuaje)', t: 'chips', ops: SN },
        { k: 'histo', l: 'Anatomía patológica (cuando llegue)', t: 'chips', ops: [['pend', 'Pendiente'], ['hp', 'Hiperplásico'], ['ssl', 'SSL sin displasia'], ['ssld', 'SSL con displasia'], ['tsa', 'Serrado tradicional'], ['at', 'Adenoma tubular BG'], ['atv', 'Tubulovelloso / velloso'], ['dag', 'Displasia de alto grado'], ['ca', 'Carcinoma']] }] },
    diverticulos: { e: 'vcc', n: 'Diverticulosis', ic: '∘', segs: COLON,
      campos: [{ k: 'grado', l: 'Cantidad', t: 'chips', req: 1, ops: [['aisl', 'Aislados'], ['mod', 'Moderados'], ['mult', 'Múltiples']] },
        { k: 'compl', l: 'Complicación', t: 'chips', req: 1, ops: [['no', 'No'], ['infl', 'Inflamación'], ['sang', 'Sangrado'], ['est', 'Estenosis']] }] },
    cu: { e: 'vcc', n: 'Colitis ulcerosa (actividad)', ic: '▦', segs: COLON,
      campos: [
        { k: 'mayo', l: 'Mayo endoscópico', t: 'chips', req: 1, ops: [['0', '0 · inactiva'], ['1', '1 · leve'], ['2', '2 · moderada'], ['3', '3 · grave']] },
        { k: 'ext', l: 'Extensión (Montreal)', t: 'chips', req: 1, ops: [['E1', 'E1 · proctitis'], ['E2', 'E2 · izquierda'], ['E3', 'E3 · extensa']] },
        { k: 'anios', l: 'Años de enfermedad', t: 'num', u: 'años' },
        { k: 'bx', l: 'Biopsias', t: 'chips', req: 1, ops: SN }] },
    crohn: { e: 'vcc', n: 'Enfermedad de Crohn', ic: '▧', segs: ['ileon', 'ciego', 'asc', 'transv', 'desc', 'sigma', 'recto', 'anal'],
      campos: [
        { k: 'post', l: 'Contexto', t: 'chips', req: 1, ops: [['nat', 'Sin cirugía previa'], ['postop', 'Posquirúrgico (anastomosis ileocólica)']] },
        { k: 'rut', l: 'Rutgeerts (si posquirúrgico)', t: 'chips', ops: [['i0', 'i0'], ['i1', 'i1'], ['i2a', 'i2a'], ['i2b', 'i2b'], ['i3', 'i3'], ['i4', 'i4']] },
        { k: 'ulc', l: 'Úlceras', t: 'chips', req: 1, ops: [['no', 'No'], ['aft', 'Aftoides'], ['gr', 'Grandes / profundas']] },
        { k: 'est', l: 'Estenosis', t: 'chips', req: 1, ops: [['no', 'No'], ['franq', 'Franqueable'], ['nofranq', 'No franqueable']] }] },
    hemorroides: { e: 'vcc', n: 'Hemorroides internas', ic: '⁘', segs: ['anal', 'recto'],
      campos: [{ k: 'gol', l: 'Goligher', t: 'chips', req: 1, ops: [['I', 'I'], ['II', 'II'], ['III', 'III'], ['IV', 'IV']] }] },
    masa: { e: 'vcc', n: 'Lesión tumoral / masa', ic: '◆', segs: COLON,
      campos: [
        { k: 'circ', l: 'Compromiso circunferencial', t: 'chips', req: 1, ops: [['<50', '<50 %'], ['50-75', '50-75 %'], ['>75', '>75 %']] },
        { k: 'franq', l: 'Franqueable', t: 'chips', req: 1, ops: SN },
        { k: 'dist', l: 'Distancia al margen anal', t: 'num', u: 'cm' },
        { k: 'bx', l: 'Biopsias', t: 'chips', req: 1, ops: SN },
        { k: 'tatuaje', l: 'Marcación con tinta china (tatuaje)', t: 'chips', req: 1, ops: SN }] },

    /* ===== AMBOS ===== */
    gave: { e: 'eda', n: 'Ectasia vascular antral (GAVE)', ic: '⁂', segs: ['antro', 'piloro'],
      campos: [
        { k: 'patron', l: 'Patrón', t: 'chips', req: 1, ops: [['estriado', 'Estriado («estómago en sandía»)'], ['difuso', 'Difuso (en panal)'], ['nodular', 'Nodular']] },
        { k: 'sangrado', l: 'Sangrado', t: 'chips', req: 1, ops: [['no', 'No'], ['anemia', 'Anemia o sangrado lento'], ['activo', 'Sangrado activo']] },
        { k: 'contexto', l: 'Contexto clínico', t: 'chips', ops: [['cirrosis', 'Cirrosis'], ['esclero', 'Esclerosis sistémica'], ['erc', 'Insuficiencia renal crónica'], ['ninguno', 'Ninguno conocido']] },
        { k: 'trat', l: 'Tratamiento endoscópico', t: 'chips', req: 1, ops: [['no', 'No'], ['apc', 'Argón plasma (APC)'], ['lig', 'Ligadura con bandas'], ['rfa', 'Radiofrecuencia']] },
        { k: 'bx', l: 'Biopsias', t: 'chips', ops: SN }] },
    angio: { e: 'ambos', n: 'Angiodisplasia', ic: '✶', segs: null,
      campos: [{ k: 'n', l: 'Cantidad', t: 'num', u: 'lesiones', req: 1 },
        { k: 'sangrado', l: 'Sangrado', t: 'chips', req: 1, ops: SN },
        { k: 'apc', l: 'Argón plasma', t: 'chips', ops: SN }] },
    otro: { e: 'ambos', n: 'Otro hallazgo (texto libre)', ic: '✎', segs: null,
      campos: [{ k: 'txt', l: 'Descripción', t: 'texto', req: 1 },
        { k: 'nivel', l: 'Importancia', t: 'chips', req: 1, ops: [['0', 'Para conocer y tener en cuenta'], ['1', 'Leve'], ['2', 'Requiere tratamiento o control'], ['3', 'Importante: actuar pronto']] }] }
  };


  /* ---------- Hallazgos frecuentes de un toque (del formulario HRU) ---------- */
  var SIMPLES = {
    candida: { e: 'eda', n: 'Candidiasis esofágica', segs: ['esof_sup', 'esof_med', 'esof_inf'], nivel: 1, dx: 'Esofagitis por Candida', tec: 'Placas blanquecinas adheridas en la mucosa esofágica, compatibles con candidiasis.', pac: 'Hay una infección por hongos en el esófago.', sig: 'Se trata con antifúngicos y suele mejorar en días.', tto: ['Fluconazol oral 200-400 mg/día por 14-21 días: siempre tratamiento sistémico (IDSA 2016)', 'Buscar causa (corticoides inhalados, inmunosupresión, diabetes)'], refs: ['IDSA 2016 candidiasis'] },
    herpes: { e: 'eda', n: 'Úlceras superficiales (sospecha herpes)', segs: ['esof_sup', 'esof_med', 'esof_inf'], nivel: 2, dx: 'Esofagitis viral probable (herpes)', tec: 'Múltiples úlceras pequeñas superficiales de bordes sobreelevados.', pac: 'Hay pequeñas llagas en el esófago, probablemente por un virus.', sig: 'Se confirma con biopsia y tiene tratamiento antiviral.', tto: ['Biopsias de bordes (herpes) y del fondo (CMV)', 'Aciclovir si se confirma'], alerta: 'Tomar biopsias de bordes y fondo para diferenciar herpes de CMV.' },
    schatzki: { e: 'eda', n: 'Anillo de Schatzki', segs: ['esof_inf', 'uge'], nivel: 1, dx: 'Anillo de Schatzki', tec: 'Anillo mucoso fino en la unión escamocolumnar.', pac: 'Hay un anillo fino al final del esófago.', sig: 'Puede trabar la comida; se trata con una dilatación si da síntomas.', tto: ['Dilatación si hay disfagia', 'IBP'] },
    zenker: { e: 'eda', n: 'Divertículo de Zenker', segs: ['esof_sup'], nivel: 2, dx: 'Divertículo faringoesofágico (Zenker)', tec: 'Divertículo en la región faringoesofágica posterior.', pac: 'Hay un pequeño bolsillo en la entrada del esófago.', sig: 'Puede causar atoramientos y regurgitación; tiene tratamiento endoscópico o quirúrgico.', tto: ['Esofagograma con videofluoroscopía (ESGE)', 'Si da síntomas: tratamiento endoscópico flexible como primera opción, de cualquier tamaño (ESGE)', 'Z-POEM y tunelización: solo en protocolos de investigación (ESGE)'], refs: ['ESGE 2020 motilidad (Zenker)'] },
    acalasia: { e: 'eda', n: 'Sospecha de acalasia', segs: ['esof_med', 'esof_inf', 'uge'], nivel: 2, dx: 'Sospecha de acalasia', tec: 'Esófago dilatado con restos, unión gastroesofágica que ofrece resistencia al paso del equipo.', pac: 'El esófago está ensanchado y su salida no se abre bien.', sig: 'Se confirma con manometría; tiene tratamiento efectivo.', tto: ['Manometría de alta resolución: confirma el diagnóstico (ACG 2020)', 'Esofagograma baritado cronometrado si la manometría no es concluyente', 'Descartar pseudoacalasia (lesión de la unión) con retrovisión cuidadosa'], refs: ['ACG 2020 acalasia'] },
    cuerpo_ext: { e: 'eda', n: 'Cuerpo extraño / impacto alimentario', segs: ['esof_sup', 'esof_med', 'esof_inf', 'uge', 'fundus', 'cuerpo', 'antro'], nivel: 2, dx: 'Cuerpo extraño / impacto alimentario', tec: 'Cuerpo extraño / bolo alimentario impactado; se extrae o se progresa.', pac: 'Había un objeto o comida atascada que se retiró.', sig: 'Conviene buscar la causa del atascamiento.', tto: ['Si hubo impacto de comida: biopsias para buscar la causa, sobre todo esofagitis eosinofílica (ESGE 2016)'], alerta: 'Impacto alimentario: la ESGE 2016 recomienda estudiar la causa con biopsias en la misma endoscopía.', refs: ['ESGE 2016 cuerpos extraños'], seg: 'Alta si la extracción fue sin complicaciones (ESGE 2016); consulta con el resultado de las biopsias.' },
    subepitelial: { e: 'ambos', n: 'Lesión subepitelial', segs: null, nivel: 2, dx: 'Lesión subepitelial (GIST, leiomioma, lipoma, páncreas ectópico)', tec: 'Lesión subepitelial cubierta por mucosa normal.', pac: 'Hay un bulto debajo del revestimiento normal.', sig: 'La mayoría son benignos; se estudian con ecoendoscopía.', tto: ['Ecoendoscopía (capa de origen, tamaño, punción si corresponde)'], alerta: 'Lesión subepitelial: registrar tamaño, capa de origen y signo de la almohadilla. ESGE 2022: diagnóstico histológico si sugiere GIST y mide más de 20 mm o tiene signos de riesgo; sin vigilancia si es claramente benigna (lipoma, leiomioma, páncreas ectópico) y no da síntomas.', refs: ['ESGE 2022 lesiones subepiteliales'] },
    portal: { e: 'eda', n: 'Gastropatía por hipertensión portal', segs: ['fundus', 'cuerpo'], nivel: 1, dx: 'Gastropatía hipertensiva portal', tec: 'Patrón en mosaico de la mucosa fúndica y corporal.', pac: 'El estómago muestra cambios por presión alta en la circulación del hígado.', sig: 'Puede causar sangrado lento y anemia.', tto: ['Betabloqueante no selectivo si hay sangrado', 'Hierro si hay anemia'], refs: ['Baveno VII'] },
    diverticulo_d: { e: 'eda', n: 'Divertículo duodenal', segs: ['d2'], nivel: 0, dx: 'Divertículo duodenal (yuxtapapilar si corresponde)', tec: 'Divertículo en la segunda porción duodenal.', pac: 'Hay un pequeño bolsillo en el duodeno.', sig: 'Es frecuente y casi nunca da problemas.', tto: [] },
    deformidad: { e: 'eda', n: 'Deformidad bulbar cicatricial', segs: ['bulbo', 'piloro'], nivel: 0, dx: 'Secuela de enfermedad ulcerosa', tec: 'Deformidad cicatricial del bulbo duodenal.', pac: 'El duodeno tiene una cicatriz de una úlcera vieja.', sig: 'No requiere tratamiento si no da síntomas.', tto: ['Buscar H. pylori y erradicarlo si es positivo (antecedente de úlcera)'], refs: ['Maastricht VI'] },
    lipoma: { e: 'vcc', n: 'Lipoma submucoso', segs: ['asc', 'ciego', 'transv', 'hepat', 'desc', 'sigma'], nivel: 0, dx: 'Lipoma colónico', tec: 'Lesión subepitelial amarillenta, blanda (signo de la almohadilla positivo), compatible con lipoma.', pac: 'Hay un bultito de grasa en la pared del colon.', sig: 'Por su aspecto sería benigno y, en general, no requiere tratamiento.', tto: [], refs: ['ESGE 2022 lesiones subepiteliales'], seg: 'Sin vigilancia si el diagnóstico es claro y no da síntomas (ESGE 2022).' },
    proctitis_rad: { e: 'vcc', n: 'Proctitis actínica', segs: ['recto', 'sigma'], nivel: 1, dx: 'Proctopatía actínica', tec: 'Telangiectasias y friabilidad rectal compatibles con proctopatía actínica.', pac: 'El recto tiene cambios por una radioterapia previa.', sig: 'Puede sangrar; se trata con argón si es necesario.', tto: ['Si sangra: argón plasma (seguro y eficaz) o formalina tópica (ASCRS 2018)', 'Enemas de sucralfato: eficacia moderada para el sangrado', 'Oxígeno hiperbárico si no responde'], refs: ['ASCRS 2018 proctitis actínica'] },
    anastomosis: { e: 'vcc', n: 'Anastomosis quirúrgica', segs: COLON.concat(['ileon']), nivel: 0, dx: 'Anastomosis permeable', tec: 'Anastomosis quirúrgica permeable, sin signos de recidiva.', pac: 'Se vio la unión de la cirugía previa y se ve bien.', sig: 'Es un buen hallazgo.', tto: [], alerta: 'Si la cirugía fue por cáncer colorrectal: colonoscopía al año de la cirugía, luego a los 3 años y después a los 5 (ESGE/ESDO 2019; USMSTF 2016). La ESGE sugiere terminar a los 80 años o antes según las otras enfermedades.', refs: ['ESGE/ESDO 2019 seguimiento tras cáncer colorrectal', 'USMSTF 2016'] }
  };

  /* ---------- 0.3.31 · del ano al íleon terminal (pedido de Claudio, 26-12-2026) ----------
     c: preguntas propias; f: lo que cambia según la respuesta. Lo que no se pudo confirmar en una guía va sin cita y sin dosis. */
  var TODO = ['recto', 'sigma', 'desc', 'esplen', 'transv', 'hepat', 'asc', 'ciego'];
  var opsC = function (k, l, ops, req) { return { k: k, l: l, t: 'chips', req: req === 0 ? 0 : 1, ops: ops }; };
  var NUEVOS = {
    fisura: { n: 'Fisura anal', segs: ['anal'], nivel: 1, dx: 'Fisura anal', tec: 'Solución de continuidad lineal en el canal anal.', pac: 'Hay una pequeña herida en el borde del ano.', sig: 'Es frecuente, puede doler o sangrar un poco y casi siempre mejora con tratamiento.',
      c: [opsC('ubic', 'Ubicación', [['post', 'Posterior'], ['ant', 'Anterior'], ['lat', 'Lateral o múltiple']]), opsC('cron', 'Tiempo', [['ag', 'Aguda'], ['cr', 'Crónica (bordes duros, fibras a la vista)']])],
      tto: ['Baños de asiento con agua tibia y fibra (psyllium), con buena hidratación (ASCRS 2023)'], refs: ['ASCRS 2023 fisura anal'], seg: 'Control clínico; coloproctología si no cicatriza.',
      f: function (r, d) {
        r.tecnico = 'Fisura anal ' + ({ post: 'posterior', ant: 'anterior', lat: 'lateral o múltiple' })[d.ubic] + ', de aspecto ' + (d.cron === 'cr' ? 'crónico' : 'agudo') + '.'; r.dx = 'Fisura anal ' + (d.cron === 'cr' ? 'crónica' : 'aguda');
        if (d.cron === 'cr') {
          r.nivel = 2; r.paciente = 'Hay una herida en el borde del ano que lleva tiempo y no terminó de cerrar.'; r.significa = 'Conviene que la vea un coloproctólogo: cuando no cierra con las cremas, se puede resolver con una cirugía.'; r.seguimiento = 'Turno con coloproctología.';
          /* la lateral o múltiple no va a cirugía sin descartar antes otra causa */
          if (d.ubic === 'lat') r.tratamiento.unshift('Consulta con coloproctología'); else r.tratamiento.unshift('Consulta con coloproctología para valorar cirugía: esfinterotomía lateral interna, de elección en pacientes seleccionados sin incontinencia previa (ASCRS 2023)');
        }
        if (d.cron === 'cr') r.tratamiento.push('Fisura crónica: bloqueante cálcico tópico; la nitroglicerina tópica es similar, con más dolor de cabeza (ASCRS 2023)');
        if (d.ubic === 'lat') { r.nivel = 2; alerta(r, 'warn', 'Fisura lateral o múltiple: es atípica. Pensar en Crohn, VIH, sífilis, tuberculosis o enfermedad hematológica (ASCRS 2023).'); }
      } },
    fistula: { n: 'Fístula perianal', segs: ['anal', 'recto'], nivel: 2, dx: 'Fístula perianal', tec: 'Orificio fistuloso.', pac: 'Hay un pequeño conducto anormal cerca del ano.', sig: 'No suele cerrarse solo: conviene que lo vea un coloproctólogo.',
      c: [opsC('secre', 'Secreción', [['no', 'No'], ['pus', 'Purulenta'], ['abs', 'Bulto doloroso (sospecha de absceso)']])],
      tto: ['Consulta con coloproctología', 'RM de pelvis para definir el trayecto, si es compleja o se sospecha Crohn'], seg: 'Según coloproctología.',
      f: function (r, d) { r.tecnico = 'Orificio fistuloso' + (d.secre === 'pus' ? ' con secreción purulenta.' : d.secre === 'abs' ? ' con tumefacción dolorosa vecina.' : ', sin secreción al momento del estudio.'); alerta(r, 'info', 'Fístula perianal: buscar signos de enfermedad de Crohn en el colon y el íleon.'); if (d.secre === 'abs') { r.nivel = 3; r.dx = 'Fístula perianal con posible absceso'; alerta(r, 'err', 'Posible absceso perianal: valoración quirúrgica sin demora.'); } } },
    condiloma: { n: 'Condilomas anales', segs: ['anal'], nivel: 2, dx: 'Lesiones verrugosas del canal anal, compatibles con condilomas', tec: 'Lesiones verrugosas, en coliflor, en el canal anal.', pac: 'Hay unas verruguitas en el ano, que parecen causadas por un virus común.', sig: 'Tienen tratamiento. Conviene un control con el especialista.',
      c: [opsC('atip', '¿Tienen algo atípico?', [['no', 'No'], ['si', 'Sí: duras, pigmentadas, ulceradas o sangrantes']])],
      tto: ['Tratamiento por el especialista: crioterapia, ácido tricloroacético o resección (CDC 2021)', 'Ofrecer estudio de otras infecciones de transmisión sexual (CDC 2021)'], refs: ['CDC 2021 infecciones de transmisión sexual'], seg: 'Control con coloproctología.',
      f: function (r, d) { if (d.atip === 'si') { r.tecnico += ' Con zonas atípicas (duras, pigmentadas, ulceradas o sangrantes).'; if (d.bxg !== 'si') alerta(r, 'warn', 'Condilomas con aspecto atípico: tomar biopsia (CDC 2021).'); } } },
    papila_h: { n: 'Papila anal hipertrófica', segs: ['anal'], nivel: 0, dx: 'Papila anal hipertrófica', tec: 'Formación polipoide pálida, lisa, en la línea dentada, compatible con papila anal hipertrófica.', pac: 'Hay un pequeño relieve de la piel dentro del ano.', sig: 'Por su aspecto sería benigno y en general no necesita tratamiento.', tto: [] },
    prolapso: { n: 'Prolapso mucoso rectal', segs: ['anal', 'recto'], nivel: 1, dx: 'Prolapso mucoso rectal', tec: 'Mucosa rectal redundante y congestiva que protruye hacia el canal anal.', pac: 'El revestimiento del recto está flojo y tiende a salirse hacia el ano.', sig: 'Suele mejorar evitando el esfuerzo al ir al baño. Si molesta, lo ve el coloproctólogo.', tto: ['Fibra, hidratación y evitar el esfuerzo al evacuar', 'Consulta con coloproctología si da síntomas'] },
    pseudoprol: { n: 'Pseudoprolapso por hemorroides internas grandes', segs: ['anal'], nivel: 2, dx: 'Pseudoprolapso rectal por hemorroides internas voluminosas', tec: 'Hemorroides internas voluminosas que protruyen por el ano.', pac: 'Hay hemorroides internas grandes que salen por el ano. No es el recto el que se sale.', sig: 'Suelen necesitar tratamiento con el coloproctólogo, muchas veces con cirugía.',
      c: [opsC('gol', 'Goligher', [['III', 'III: se reducen con la mano'], ['IV', 'IV: no se reducen']]), opsC('tromb', '¿Trombosis o estrangulación?', SN)],
      tto: ['Consulta con coloproctología para cirugía', 'Fibra, hidratación y evitar el esfuerzo al evacuar'], refs: ['Goligher'], seg: 'Turno con coloproctología.',
      f: function (r, d) {
        r.tecnico = 'Hemorroides internas voluminosas, grado ' + d.gol + ' de Goligher, que protruyen por el ano con pliegues radiados (pseudoprolapso)' + (d.tromb === 'si' ? ', con signos de trombosis o estrangulación.' : ', sin trombosis.');
        alerta(r, 'info', 'Diferenciar del prolapso rectal completo, que tiene pliegues circulares y un surco entre el recto y el ano.');
        if (d.tromb === 'si') { r.nivel = 3; r.significa = 'Están inflamadas y con un coágulo: tiene que verlo un cirujano sin demora.'; r.seguimiento = 'Valoración quirúrgica sin demora.'; alerta(r, 'err', 'Hemorroides prolapsadas con trombosis o estrangulación: valoración quirúrgica sin demora.'); }
      } },
    lesion_anal: { n: 'Lesión sospechosa del canal anal', segs: ['anal'], nivel: 3, dx: 'Lesión sospechosa de neoplasia del canal anal (confirmar por histología)', tec: 'Lesión indurada o ulcerada en el canal anal.', pac: 'En el canal anal hay una lesión que hay que estudiar con biopsia.', sig: 'Es importante completar los estudios rápido para saber exactamente qué es.', tto: ['Biopsia y tacto rectal; palpar las ingles', 'Consulta preferencial con coloproctología'], alerta: 'Tomar biopsias de la lesión del canal anal.', seg: 'Turno preferencial con coloproctología.' },
    ulcera_sol: { n: 'Úlcera rectal solitaria', segs: ['recto'], nivel: 2, dx: 'Compatible con síndrome de úlcera rectal solitaria (confirmar por histología)', tec: 'Úlcera superficial de bordes eritematosos en el recto, de aspecto compatible con úlcera rectal solitaria.', pac: 'Hay una llaga en el recto, que parece relacionada con el esfuerzo al ir al baño.', sig: 'La biopsia ayuda a confirmarlo. Suele mejorar corrigiendo el esfuerzo.', tto: ['Fibra, hidratación y evitar el esfuerzo al evacuar', 'Rehabilitación del piso pelviano si hay trastorno evacuatorio'], alerta: 'Tomar biopsias: la úlcera rectal solitaria puede confundirse con una lesión neoplásica.', seg: 'Según la biopsia y la evolución.' },
    ulcera_c: { n: 'Úlcera aislada', segs: TODO.concat(['ileon']), nivel: 2, dx: 'Úlcera aislada, a definir por histología', tec: 'Úlcera aislada.', pac: 'Hay una llaga en la pared del intestino.', sig: 'Las causas más comunes son algunos medicamentos o la materia fecal muy dura. La biopsia ayuda a aclararlo.',
      c: [opsC('causa', 'Causa probable', [['aine', 'Antiinflamatorios (AINE)'], ['ester', 'Materia fecal impactada (estercorácea)'], ['nd', 'No definida']]), opsC('sangrado', 'Sangrado activo', SN)], tto: [], alerta: 'Tomar biopsias del borde y del fondo de la úlcera.', seg: 'Según la biopsia y la evolución.',
      f: function (r, d) {
        r.tecnico = 'Úlcera aislada' + (d.sangrado === 'si' ? ', con sangrado activo.' : ', sin sangrado activo.');
        if (d.causa === 'aine') { r.dx = 'Úlcera aislada, probablemente por AINE'; r.tratamiento.push('Suspender los antiinflamatorios (AINE), si es posible'); }
        if (d.causa === 'ester') { r.dx = 'Úlcera probablemente estercorácea'; r.tratamiento.push('Tratar la constipación y evitar que la materia fecal se impacte'); }
        if (d.sangrado === 'si') { r.nivel = 3; r.tratamiento.push('Hemostasia endoscópica'); }
      } },
    varices_r: { n: 'Várices rectales', segs: ['recto'], nivel: 2, dx: 'Várices rectales', tec: 'Cordones venosos dilatados, azulados, en el recto.', pac: 'Hay venas dilatadas en el recto.', sig: 'Suelen aparecer cuando la presión en la circulación del hígado está alta. Conviene un control con el hepatólogo.',
      c: [opsC('sangrado', 'Sangrado', [['no', 'No'], ['reciente', 'Signos de sangrado reciente'], ['activo', 'Activo']])], tto: ['Evaluar hipertensión portal y función del hígado'], alerta: 'Várices rectales: no confundir con hemorroides y no tomar biopsias.', seg: 'Control con hepatología.',
      f: function (r, d) { r.tecnico += ({ no: ' Sin sangrado.', reciente: ' Con signos de sangrado reciente.', activo: ' Con sangrado activo.' })[d.sangrado]; if (d.sangrado !== 'no') { r.nivel = 3; r.tratamiento.push('Hemostasia endoscópica: cianoacrilato, ligadura con bandas o esclerosis, según experiencia (no hay una guía con evidencia firme)', 'Considerar TIPS si vuelve a sangrar o no se controla'); } } },
    neuroend: { n: 'Lesión compatible con tumor neuroendocrino', segs: ['recto'], nivel: 2, dx: 'Lesión subepitelial compatible con tumor neuroendocrino (confirmar por histología)', tec: 'Lesión subepitelial amarillenta, firme, de superficie lisa.', pac: 'En el recto hay un pequeño bulto que hay que estudiar.', sig: 'Conviene sacarlo o estudiarlo con una técnica especial para saber exactamente qué es.',
      c: [{ k: 'mm', l: 'Tamaño mayor', t: 'num', u: 'mm', req: 1 }], tto: ['Ecoendoscopía rectal antes de resecar'], refs: ['ENETS 2023 colon y recto'], alerta: 'Evitar la polipectomía con asa común: el margen profundo suele quedar comprometido.', seg: 'Según histología, tamaño y márgenes.',
      f: function (r, d) {
        var mm = num(d.mm); r.tecnico = 'Lesión subepitelial amarillenta, firme, de superficie lisa, de ' + String(d.mm).replace('.', ',') + ' mm.';
        if (mm <= 10) r.tratamiento.push('Resección endoscópica avanzada: mucosectomía modificada, disección submucosa o resección de pared completa (ENETS 2023)');
        else { r.nivel = 3; r.tratamiento.push('Estadificación y decisión en ateneo multidisciplinario'); }
        if (mm > 20) r.tratamiento.push('Resección oncológica si mide más de 20 mm (ENETS 2023)');
      } },
    pseudomemb: { n: 'Colitis pseudomembranosa', segs: TODO, nivel: 2, dx: 'Colitis pseudomembranosa, probable infección por Clostridioides difficile', tec: 'Placas blanco-amarillentas, elevadas y adheridas, sobre mucosa eritematosa.', pac: 'El colon está inflamado, probablemente por una bacteria que aparece después de tomar antibióticos.', sig: 'Se confirma con un análisis de materia fecal y tiene tratamiento.',
      c: [opsC('grav', 'Estado general', [['no', 'Estable'], ['si', 'Grave: fiebre, distensión, hipotensión']])], tto: ['Pedir toxina y GDH o PCR para C. difficile en materia fecal', 'Suspender el antibiótico que la causó, si es posible', 'Si se confirma: fidaxomicina 200 mg cada 12 horas o vancomicina oral 125 mg cada 6 horas, 10 días (IDSA/SHEA 2021)'], refs: ['IDSA/SHEA 2021 C. difficile', 'ESCMID 2021 C. difficile'], alerta: 'Posible C. difficile: aislamiento de contacto y lavado de manos con agua y jabón (el alcohol no elimina las esporas).', seg: 'Control clínico; no hace falta repetir el análisis si se cura.',
      f: function (r, d) { if (d.grav === 'si') { r.nivel = 3; alerta(r, 'err', 'Colitis grave: internación y valoración quirúrgica. No completar la colonoscopía si hay riesgo de perforación.'); } } },
    isquemica: { n: 'Colitis isquémica', segs: TODO, nivel: 2, dx: 'Colitis isquémica probable', tec: 'Mucosa edematosa y eritematosa, segmentaria.', pac: 'Una parte del colon está inflamada porque le llegó menos sangre.', sig: 'La mayoría mejora en días con hidratación y reposo del intestino, con control médico.',
      c: [opsC('grado', 'Aspecto', [['leve', 'Edema y eritema segmentario'], ['mod', 'Úlceras o mucosa violácea'], ['gang', 'Mucosa negra o gris (gangrena)']])], tto: ['Hidratación, reposo intestinal y corregir la causa', 'Revisar medicación que baja el flujo de sangre o constipa'], refs: ['ACG 2015 isquemia de colon'], seg: 'Control clínico según gravedad.',
      f: function (r, d, seg) {
        r.tecnico = ({ leve: 'Edema y eritema segmentario, con transición neta a mucosa sana.', mod: 'Mucosa violácea con úlceras longitudinales, segmentaria, con transición neta a mucosa sana.', gang: 'Mucosa negra o grisácea, sin sangrado al contacto, compatible con gangrena.' })[d.grado];
        if (d.grado !== 'leve') r.tratamiento.push('Considerar antibióticos en la forma moderada o grave (ACG 2015)');
        if (d.grado === 'gang') { r.nivel = 3; r.dx = 'Colitis isquémica grave con signos de gangrena'; r.paciente = 'Una parte del colon está muy dañada porque no le llega sangre.'; r.significa = 'Necesita atención en el hospital sin demora.'; r.tratamiento.push('Valoración quirúrgica urgente');
          alerta(r, 'err', 'Gangrena: suspender el estudio en ese punto, no tomar biopsias y pedir valoración quirúrgica urgente (ACG 2015).'); r.seguimiento = 'Internación y cirugía.'; }
        else if (d.bxg !== 'si') alerta(r, 'info', 'Isquemia de colon: tomar biopsias, con insuflación mínima; si es grave, no pasar del extremo distal de la lesión (ACG 2015).');
        if (['asc', 'ciego', 'hepat'].indexOf(seg) >= 0) { r.nivel = 3; alerta(r, 'warn', 'Isquemia del colon derecho: angiotomografía multifásica, por el riesgo de isquemia mesentérica (ACG 2015).'); }
      } },
    colitis_inf: { n: 'Colitis de aspecto infeccioso', segs: TODO.concat(['ileon']), nivel: 2, dx: 'Colitis aguda de aspecto infeccioso', tec: 'Mucosa eritematosa, edematosa y friable, con exudado y erosiones irregulares.', pac: 'El intestino está inflamado, probablemente por una infección.', sig: 'Muchas veces se cura sola. Los análisis dicen qué germen es y si necesita antibiótico.', tto: ['Coprocultivo o panel molecular, y toxina de C. difficile', 'Hidratación; antibiótico solo según el germen y el estado general'], alerta: 'Colitis aguda: las biopsias ayudan a distinguir una infección de una enfermedad inflamatoria intestinal.', seg: 'Control clínico; repetir la colonoscopía si los síntomas siguen.' },
    cmv: { n: 'Úlceras en sacabocado (sospecha de CMV)', segs: TODO.concat(['ileon']), nivel: 2, dx: 'Colitis ulcerada, sospecha de citomegalovirus', tec: 'Úlceras bien delimitadas, en sacabocado, con mucosa intermedia conservada o eritematosa.', pac: 'Hay varias llagas en el colon, que podrían deberse a un virus.', sig: 'Se confirma con la biopsia y tiene tratamiento.', tto: ['Biopsias del fondo y del borde de las úlceras, con inmunomarcación para CMV', 'Buscar inmunosupresión', 'Antiviral si se confirma, según infectología'], alerta: 'Tomar biopsias del fondo de las úlceras y pedir inmunomarcación para CMV.', seg: 'Según la biopsia.' },
    tbc: { n: 'Úlceras transversales (sospecha de tuberculosis)', segs: ['asc', 'ciego', 'ileon'], nivel: 2, dx: 'Compromiso ileocecal ulcerado: tuberculosis intestinal o enfermedad de Crohn, a definir', tec: 'Úlceras transversales con mucosa inflamada en la región ileocecal.', pac: 'Hay llagas en la zona donde se une el intestino delgado con el colon.', sig: 'Pueden tener distintas causas. Las biopsias y los análisis dicen cuál es.', tto: ['Biopsias múltiples: histología, cultivo y PCR para micobacterias', 'Radiografía o tomografía de tórax'], alerta: 'Tomar biopsias múltiples y mandar muestra para cultivo de micobacterias. Descartar tuberculosis antes de indicar corticoides o biológicos.', seg: 'Según biopsias y cultivos.' },
    scad: { n: 'Colitis asociada a divertículos', segs: ['sigma', 'desc'], nivel: 1, dx: 'Colitis segmentaria asociada a divertículos', tec: 'Eritema, edema y friabilidad de la mucosa entre los divertículos, con recto conservado.', pac: 'La zona del colon donde hay divertículos está inflamada.', sig: 'Suele tratarse con medicación y mejorar.', tto: ['Tratamiento según síntomas, con criterio médico'], alerta: 'Tomar biopsias del segmento inflamado y del recto (tiene que estar sano) para distinguirla de una enfermedad inflamatoria intestinal.', seg: 'Control clínico.' },
    derivacion: { n: 'Colitis por derivación', segs: TODO, nivel: 1, dx: 'Colitis por derivación', tec: 'Eritema, friabilidad y nodularidad en el segmento de colon excluido del tránsito.', pac: 'La parte del intestino que quedó fuera de uso por la cirugía está un poco inflamada.', sig: 'Es esperable y suele mejorar cuando se reconecta el intestino.', tto: ['Si da síntomas: evaluar enemas y, si es posible, la reconstrucción del tránsito'], seg: 'Control con cirugía.' },
    inespecifica: { n: 'Eritema o erosiones inespecíficas', segs: TODO, nivel: 1, dx: 'Colitis o proctitis inespecífica', tec: 'Eritema.', pac: 'Una zona del intestino está un poco irritada.', sig: 'Puede deberse a la preparación, a medicamentos o a una inflamación leve.',
      c: [opsC('eros', 'Erosiones', SN)], tto: ['Revisar uso de antiinflamatorios (AINE)'], seg: 'Según síntomas y biopsia, si se tomó.', f: function (r, d) { r.tecnico = d.eros === 'si' ? 'Eritema y erosiones superficiales, sin úlceras.' : 'Eritema en parches, sin erosiones ni úlceras.'; if (d.bxg !== 'si') alerta(r, 'info', 'Si hay diarrea o sangrado, tomar biopsias.'); } },
    estenosis_c: { n: 'Estenosis del colon o del ano', segs: ['anal'].concat(TODO, ['ileon']), nivel: 2, dx: 'Estenosis de aspecto benigno', tec: 'Estenosis.', pac: 'Hay una zona más angosta en el intestino.', sig: 'Hay que saber por qué se produjo. Si da síntomas, puede ensancharse.',
      c: [opsC('asp', 'Aspecto', [['benigno', 'Benigno: liso y regular'], ['maligno', 'Sospechoso: irregular, ulcerado o rígido']]), opsC('franq', 'Franqueable', SN)], tto: [], seg: 'Según biopsia y síntomas.',
      f: function (r, d) {
        var no = d.franq === 'no'; r.tecnico = 'Estenosis de aspecto ' + (d.asp === 'maligno' ? 'irregular, sospechoso' : 'regular, benigno') + ', ' + (no ? 'no franqueable' : 'franqueable') + ' con el colonoscopio.';
        if (d.asp === 'maligno') { r.nivel = 3; r.dx = 'Estenosis sospechosa de neoplasia (confirmar por histología)'; r.significa = 'Es importante completar los estudios rápido para saber la causa.'; r.tratamiento.push('Biopsias múltiples y tomografía con contraste');
          r.seguimiento = 'Turno preferencial con cirugía.'; if (d.bxg !== 'si') alerta(r, 'err', 'Estenosis sospechosa sin biopsias.'); }
        else r.tratamiento.push('Dilatación endoscópica con balón si da síntomas y se descartó malignidad');
        if (no) alerta(r, 'warn', 'Estenosis no franqueable: el colon proximal quedó sin ver. Completar con colonografía por TC.');
      } },
    pseudopolipos: { n: 'Pseudopólipos inflamatorios', segs: TODO, nivel: 1, dx: 'Pseudopólipos inflamatorios', tec: 'Múltiples formaciones polipoides alargadas, lisas, compatibles con pseudopólipos inflamatorios.', pac: 'Hay relieves que quedaron como cicatriz de una inflamación anterior.', sig: 'Por su aspecto serían benignos. No hace falta sacarlos a todos.', tto: ['Biopsia o resección solo de los que se ven distintos al resto'], alerta: 'Pseudopólipos: si son muchos, pueden esconder una lesión. Revisar con cuidado y biopsiar los de aspecto distinto.', seg: 'Según la enfermedad de base.' },
    hnl: { n: 'Hiperplasia nodular linfoide', segs: TODO.concat(['ileon']), nivel: 0, dx: 'Hiperplasia nodular linfoide', tec: 'Múltiples nódulos pequeños, lisos y uniformes, con mucosa intermedia normal.', pac: 'Hay muchos granitos de tejido de defensa en el intestino.', sig: 'Es frecuente, sobre todo en gente joven, y en general no necesita tratamiento.', tto: [] },
    ileitis: { n: 'Ileítis inespecífica', segs: ['ileon'], nivel: 1, dx: 'Ileítis terminal inespecífica', tec: 'Eritema y erosiones aftoides aisladas en el íleon terminal.', pac: 'El final del intestino delgado está un poco inflamado.', sig: 'Puede deberse a antiinflamatorios, a una infección o a otras causas. La biopsia y los síntomas ayudan a saberlo.', tto: ['Suspender los antiinflamatorios (AINE), si es posible', 'Calprotectina en materia fecal si hay síntomas'], alerta: 'Ileítis: preguntar por AINE e infección reciente y tomar biopsias. No alcanza sola para diagnosticar Crohn.', seg: 'Según síntomas y biopsia.' },
    lipo_valv: { n: 'Lipomatosis de la válvula ileocecal', segs: ['ciego'], nivel: 0, dx: 'Lipomatosis de la válvula ileocecal', tec: 'Válvula ileocecal prominente, amarillenta y blanda, de superficie lisa.', pac: 'La válvula entre el intestino delgado y el colon tiene un poco más de grasa.', sig: 'Por su aspecto sería benigno y no requiere tratamiento.', tto: [] },
    mucocele: { n: 'Orificio apendicular abultado (sospecha de mucocele)', segs: ['ciego'], nivel: 2, dx: 'Abultamiento del orificio apendicular, a descartar mucocele', tec: 'Abultamiento liso, submucoso, centrado en el orificio apendicular.', pac: 'La zona donde nace el apéndice está abultada.', sig: 'Hay que estudiarla con una tomografía para saber por qué.', tto: ['TC de abdomen y pelvis con contraste', 'Consulta con cirugía'], alerta: 'Sospecha de mucocele: no puncionar ni tomar biopsias profundas.', seg: 'Consulta con cirugía con la tomografía.' },
    parasitos: { n: 'Parásitos', segs: TODO.concat(['ileon']), nivel: 1, dx: 'Parasitosis intestinal', tec: 'Se observan parásitos en la luz.', pac: 'Se vieron parásitos en el intestino.', sig: 'Se cura con medicación por boca.',
      c: [opsC('cual', '¿Cuál parece?', [['oxi', 'Oxiuros (finos, blancos)'], ['tri', 'Tricocéfalo (extremo fino clavado en la mucosa)'], ['otro', 'Otro o no definido']])], tto: ['Antiparasitario según el parásito identificado', 'Medidas de higiene; valorar tratar a los convivientes'], alerta: 'Guardar el parásito para identificarlo en el laboratorio.', seg: 'Control clínico.',
      f: function (r, d) { r.tecnico = 'Se observan parásitos en la luz' + ({ oxi: ', compatibles con oxiuros.', tri: ', compatibles con tricocéfalos.', otro: ', a identificar.' })[d.cual]; } },
    cuerpo_ext_c: { n: 'Cuerpo extraño en colon o recto', segs: ['anal'].concat(TODO), nivel: 1, dx: 'Cuerpo extraño', tec: 'Cuerpo extraño en la luz.', pac: 'Había un objeto en el intestino.', sig: 'Tu médico te va a explicar cómo sigue.',
      c: [opsC('ret', '¿Se retiró?', SN)], tto: [], seg: 'Control clínico.', f: function (r, d) { r.tecnico = 'Cuerpo extraño en la luz, ' + (d.ret === 'si' ? 'que se retira. Se revisa la mucosa después de la extracción.' : 'que no se retira.'); if (d.ret === 'si') r.paciente = 'Había un objeto en el intestino y se retiró.'; else { r.nivel = 2; r.tratamiento.push('Imágenes y valoración quirúrgica'); } } },
    impactacion: { n: 'Impactación fecal', segs: ['recto', 'sigma'], nivel: 1, dx: 'Impactación fecal', tec: 'Materia fecal sólida que ocupa la luz e impide ver la mucosa.', pac: 'Había materia fecal dura acumulada.', sig: 'Conviene tratar la constipación y repetir el estudio con mejor preparación.', tto: ['Desimpactación y laxantes; después, tratamiento de la constipación'], alerta: 'La mucosa cubierta por materia fecal no se pudo evaluar: repetir el estudio con preparación reforzada.', seg: 'Repetir la colonoscopía con preparación reforzada.' },
    compresion: { n: 'Compresión extrínseca', segs: TODO, nivel: 2, dx: 'Compresión extrínseca, a estudiar', tec: 'Abombamiento de la pared con mucosa conservada, compatible con compresión extrínseca.', pac: 'Algo de afuera del intestino empuja la pared.', sig: 'Puede ser un órgano vecino. Se aclara con una imagen.',
      c: [opsC('endo', '¿Se sospecha endometriosis?', SN, 0)], tto: ['TC o RM para definir qué comprime'], seg: 'Con el resultado de las imágenes.', f: function (r, d) { if (d.endo === 'si') { r.dx = 'Compresión extrínseca, posible endometriosis intestinal'; r.tratamiento.push('RM de pelvis y consulta con ginecología'); } } },
    sangre: { n: 'Sangre en la luz, sin origen identificado', segs: TODO.concat(['ileon']), nivel: 2, dx: 'Hemorragia digestiva sin origen identificado en este estudio', tec: 'Sangre en la luz.', pac: 'Se vio sangre en el intestino, pero no el lugar de donde sale.', sig: 'Hay que seguir estudiando para encontrarlo.',
      c: [opsC('tipo', 'Aspecto', [['roja', 'Sangre roja'], ['coag', 'Coágulos'], ['mel', 'Restos oscuros (melena)']])], tto: ['Lavar y volver a mirar; si sigue sangrando, angiotomografía'], seg: 'Según la evolución y la hemoglobina.',
      f: function (r, d, seg) { r.tecnico = ({ roja: 'Sangre roja en la luz', coag: 'Coágulos en la luz', mel: 'Restos hemáticos oscuros en la luz' })[d.tipo] + ', sin identificar el origen después del lavado.'; if (d.tipo === 'roja') r.nivel = 3; if (d.tipo === 'mel' || seg === 'ileon') alerta(r, 'warn', 'Descartar un origen más arriba: endoscopía alta y, si es normal, estudio del intestino delgado.'); } },
    neumatosis: { n: 'Neumatosis quística', segs: TODO, nivel: 1, dx: 'Neumatosis quística del colon', tec: 'Múltiples elevaciones submucosas lisas, blandas, compatibles con quistes de aire.', pac: 'Hay burbujitas de aire dentro de la pared del colon.', sig: 'Muchas veces no da síntomas y no requiere tratamiento.', tto: ['Sin tratamiento si no hay síntomas'], alerta: 'Neumatosis: si hay dolor intenso, fiebre o hipotensión, descartar isquemia con una tomografía.', seg: 'Control clínico.' },
    cicatriz: { n: 'Cicatriz de resección previa', segs: TODO, nivel: 0, dx: 'Cicatriz de resección endoscópica previa', tec: 'Cicatriz de resección previa.', pac: 'Se vio la cicatriz del lugar donde se sacó un pólipo.', sig: 'Se ve bien, sin restos a la vista.',
      c: [opsC('recid', '¿Hay tejido residual o recidiva?', SN)], tto: [], seg: 'Según el plan de control de la lesión resecada.', f: function (r, d) { if (d.recid === 'si') { r.nivel = 2; r.tecnico = 'Cicatriz de resección previa, con tejido residual o recidiva.'; r.dx = 'Recidiva o resto sobre cicatriz de resección previa'; r.significa = 'Quedó o volvió a crecer un poco de tejido: conviene tratarlo.'; r.tratamiento.push('Resección o ablación endoscópica del tejido residual'); } else r.tecnico = 'Cicatriz de resección previa, sin tejido residual visible.'; } },
    tatuaje: { n: 'Tatuaje previo', segs: TODO, nivel: 0, dx: 'Tatuaje endoscópico previo', tec: 'Marca azulada de tinta en la mucosa, de un tatuaje previo.', pac: 'Se vio la marca de tinta que se había dejado en un estudio anterior.', sig: 'Es una señal para ubicar esa zona. No hace nada.', tto: [] },
    melanosis: { n: 'Melanosis coli', segs: TODO, nivel: 0, dx: 'Melanosis coli', tec: 'Pigmentación parduzca difusa de la mucosa, en piel de leopardo.', pac: 'El colon tiene un color más oscuro.', sig: 'Se asocia al uso prolongado de algunos laxantes, sería benigno y puede irse al dejarlos.', tto: ['Reemplazar los laxantes irritantes (sen, cáscara sagrada) por otros'] }
  };
  Object.keys(NUEVOS).forEach(function (k) { SIMPLES[k] = NUEVOS[k]; SIMPLES[k].e = 'vcc'; });
  Object.keys(SIMPLES).forEach(function (k) {
    var x = SIMPLES[k];
    TIPOS[k] = { e: x.e, n: x.n, ic: '•', segs: x.segs, simple: true, campos: (x.c || []).concat([{ k: 'nota', l: 'Detalle (opcional)', t: 'texto' }]) };
  });

  /* 0.3.25: la anastomosis pregunta por qué se operó; si fue por cáncer, de ahí sale la fecha del control */
  TIPOS.anastomosis.campos = [
    { k: 'motivo', l: '¿Por qué se operó?', t: 'chips', req: 1, ops: [['ca', 'Cáncer de colon o recto'], ['otro', 'Otra causa']] },
    { k: 'ctrl', l: '¿Qué control de la cirugía es este?', t: 'chips', req: 1, ops: [['0', 'Todavía no cumplió el año'], ['1', 'El del año'], ['4', 'El de los 4 años'], ['9', 'El de los 9 años o posterior']] },
    { k: 'mesesq', l: 'Tiempo desde la cirugía', t: 'num', u: 'meses', req: 1 }].concat(TIPOS.anastomosis.campos);

  /* 0.3.27 · parche gástrico: benigno, sin biopsia ni vigilancia de rutina (BSG/AUGIS 2017, ESGE 2020). La biopsia se pide solo si hay algo irregular. */
  TIPOS.parche_g = { e: 'eda', n: 'Parche gástrico (mucosa gástrica ectópica)', ic: '•', segs: ['esof_sup'],
    campos: [
      { k: 'mm', l: 'Tamaño mayor', t: 'num', u: 'mm' },
      { k: 'irreg', l: '¿Hay algo irregular en el parche?', t: 'chips', req: 1, ops: [['no', 'No, es típico'], ['si', 'Sí: nódulo, úlcera, depresión o patrón irregular']] }] };
  /* biopsias de una zona que se ve normal: con qué pregunta se mandan */
  TIPOS.bx_normal = { e: 'ambos', n: 'Biopsias de mucosa de aspecto normal', ic: '•', segs: null,
    campos: [
      { k: 'motivo', l: '¿Qué se busca?', t: 'chips', req: 1, ops: [['micro', 'Diarrea crónica: colitis microscópica'], ['celiaca', 'Enfermedad celíaca'], ['eoe', 'Esofagitis eosinofílica'], ['hp', 'H. pylori / gastritis'], ['eii', 'Enfermedad inflamatoria intestinal'], ['displasia', 'Displasia'], ['otro', 'Otro motivo']] },
      { k: 'motivoTxt', l: 'Motivo', t: 'texto', req: 1 },
      { k: 'bxgn', l: 'Fragmentos tomados', t: 'num', u: 'cantidad' }] };
  /* hallazgos que no tenían dónde anotar la muestra: «Biopsia tomada» optativa */
  var BXG = ['parche_g', 'candida', 'herpes', 'schatzki', 'acalasia', 'cuerpo_ext', 'subepitelial', 'portal', 'deformidad', 'lipoma', 'proctitis_rad', 'anastomosis', 'estenosis_e', 'crohn', 'otro'].concat(Object.keys(NUEVOS).filter(function (k) { return ['varices_r', 'mucocele', 'impactacion', 'sangre', 'tatuaje', 'cuerpo_ext_c'].indexOf(k) < 0; }));
  BXG.forEach(function (k) { TIPOS[k].campos = TIPOS[k].campos.concat([{ k: 'bxg', l: 'Biopsia tomada', t: 'chips', ops: SN }, { k: 'bxgn', l: 'Fragmentos tomados', t: 'num', u: 'cantidad' }]); });
  /* ---------- pacientes anticoagulados o antiagregados (pedido de Claudio, 25-12-2026) ----------
     Fuente: BSG/ESGE 2021 (Gut 2021;70:1611, doi 10.1136/gutjnl-2021-325184), texto completo leído. Donde difiere, ACG/CAG 2022 (doi 10.14309/ajg.0000000000001627).
     Biopsia = riesgo bajo. Polipectomía, EMR, ESD, dilatación y ligadura = riesgo alto. La app orienta: suspender o seguir lo decide el médico con quien lo indicó. */
  var ANTIT = [['asp', 'Aspirina'], ['p2y', 'Clopidogrel, prasugrel o ticagrelor'], ['avk', 'Acenocumarol o warfarina'], ['doac', 'Apixabán, rivaroxabán o edoxabán'], ['dabi', 'Dabigatrán'], ['otro', 'Heparina u otro']];
  var GUIA_AT = 'BSG/ESGE 2021';
  function toma(p, k) { return (p.antit || []).indexOf(k) >= 0; }
  function pautaAT(p, alto) {
    var o = [], tr = p.antitRiesgo === 'si', no = p.antitRiesgo === 'no';
    if (toma(p, 'asp')) o.push('Aspirina: seguir, no suspender.');
    if (toma(p, 'p2y')) o.push(!alto ? 'Clopidogrel, prasugrel o ticagrelor: seguir, solos o con aspirina.'
      : tr ? 'Clopidogrel, prasugrel o ticagrelor: riesgo alto de trombosis, no suspender sin hablar con cardiología.'
      : 'Clopidogrel, prasugrel o ticagrelor: última toma 7 días antes' + (no ? '' : ' si el riesgo de trombosis es bajo; si es alto, hablar antes con cardiología') + '. Si toma también aspirina, la aspirina sigue. Con clopidogrel solo y pólipo menor de 10 mm, se puede considerar asa fría sin suspender.');
    if (toma(p, 'avk')) o.push(!alto ? 'Acenocumarol o warfarina: seguir, con RIN dentro del rango buscado en la semana previa. Si el RIN pasa de 5, postergar.'
      : 'Acenocumarol o warfarina: suspender antes (warfarina, 5 días) y confirmar RIN menor de 1,5.' + (no ? '' : ' Con riesgo alto de trombosis, puente con heparina según BSG/ESGE; ACG/CAG 2022 lo reserva para válvula mecánica: definir con cardiología.'));
    if (toma(p, 'doac')) o.push('Apixabán, rivaroxabán o edoxabán: ' + (alto ? 'última toma 3 días antes.' : 'no tomar la dosis de la mañana del estudio.'));
    if (toma(p, 'dabi')) o.push('Dabigatrán: ' + (alto ? 'última toma 3 días antes; 5 días si el clearance de creatinina es de 30 a 50 ml/min.' : 'no tomar la dosis de la mañana del estudio.'));
    if (toma(p, 'otro')) o.push('Heparina u otro: definir con quien lo indicó.');
    return o;
  }
  /* para el casillero del paciente: qué hacer antes de empezar */
  function antitromboticos(est) {
    var p = (est && est.paciente) || {}; if (p.antiag !== 'si') return null;
    return { elegido: !!(p.antit || []).length, bx: pautaAT(p, false), alto: pautaAT(p, true), urgente: p.urgente === 'si', rin: toma(p, 'avk') ? num(p.rin) : null };
  }
  /* qué se hizo en este hallazgo: 'alto', 'bx' o nada */
  function sangradoDe(h, r) {
    var d = h.d || {}, t = h.tipo;
    if (t === 'polipo' && d.res && d.res !== 'no' && d.res !== 'bx') return 'alto';
    if ((t === 'polipo_g') && ['pol', 'emr', 'esd'].indexOf(d.res) >= 0) return 'alto';
    if ((t === 'estenosis_e' && d.dil === 'si') || (t === 'varices_e' && d.lig === 'si')) return 'alto';
    return r.muestra ? 'bx' : '';
  }
  function avisarAntitromboticos(r, h, est) {
    var p = est.paciente || {}; if (p.antiag !== 'si' || !reglas27(est)) return;
    var k = sangradoDe(h, r); if (!k) return;
    var alto = k === 'alto', que = alto ? 'Procedimiento de riesgo alto de sangrado' : 'Biopsia', rin = toma(p, 'avk') ? num(p.rin) : null;
    if (!(p.antit || []).length) { alerta(r, 'warn', que + ' en paciente anticoagulado o antiagregado: marcá en «Paciente» qué toma, porque la conducta cambia según el medicamento.'); return; }
    if (p.urgente === 'si') alerta(r, 'warn', que + ' en paciente anticoagulado o antiagregado, estudio urgente: no demorar la endoscopía para corregir la coagulación. Manejo y reinicio con cardiología o hematología (' + GUIA_AT + ').');
    else {
      var solaAsp = p.antit.length === 1 && toma(p, 'asp');
      alerta(r, solaAsp ? 'info' : 'warn', que + ' en paciente anticoagulado o antiagregado (' + GUIA_AT + '). ' + pautaAT(p, alto).join(' '));
      if (alto && p.antitSusp === 'no' && !solaAsp) alerta(r, 'warn', 'Figura que sigue tomando la medicación y se hizo un procedimiento de riesgo alto de sangrado: extremar la hemostasia y el control posterior.');
      var sobraba = !alto && p.antitSusp === 'si' && !toma(p, 'doac') && !toma(p, 'dabi') && !toma(p, 'otro');
      if (sobraba) alerta(r, 'info', 'Para una biopsia no hace falta suspender esta medicación (' + GUIA_AT + '): reiniciarla cuanto antes, si no hubo sangrado, y dejarlo escrito en «Indicaciones adicionales».');
      if (rin !== null && (rin > 5 || (alto && rin >= 1.5))) alerta(r, 'warn', 'RIN ' + String(rin).replace('.', ',') + ': ' + (rin > 5 ? 'mayor de 5, la guía aconseja postergar el estudio programado.' : 'para un procedimiento de riesgo alto se busca menor de 1,5.'));
    }
    if (p.antitSusp === 'si' && p.urgente !== 'si' && !sobraba) alerta(r, 'info', 'Medicación suspendida: reiniciarla dentro de los 2 a 3 días, según el riesgo de sangrado y de trombosis. Dejalo escrito en «Indicaciones adicionales», con día y dosis.');
    if (alto) alerta(r, 'info', 'Avisar al paciente que puede sangrar días después (hasta 1 a 2 semanas) y cuándo consultar.');
  }
  function sumarBiopsia(r, h) {
    var d = h.d || {}; if (BXG.indexOf(h.tipo) < 0 || d.bxg !== 'si') return;
    var n = num(d.bxgn), sg = segNombre(h.seg).toLowerCase(), que = h.tipo === 'otro' ? 'hallazgo' : TIPOS[h.tipo].n.replace(/ \(.*\)$/, '');
    r.muestra = 'Biopsias de ' + (h.tipo === 'otro' ? sg : que.charAt(0).toLowerCase() + que.slice(1) + ', ' + sg).replace(/^enfermedad de crohn/, 'enfermedad de Crohn').replace(/anillo de schatzki/, 'anillo de Schatzki') + (n ? ' (' + n + ')' : '');
    r.tecnico += ' Se toman biopsias' + (n ? ' (' + n + ')' : '') + '.';
    r.alertas = r.alertas.filter(function (a) { return !/^(Tomar biopsias|Impacto alimentario|Estenosis de aspecto maligno)/.test(a.txt); }); /* el aviso ya se cumplió */
  }

  /* Un informe firmado antes de la 0.3.25 conserva los plazos y textos con los que se firmó (al firmar se guarda la versión del motor). */
  function reglas27(est) { var f = est && est.firmado; if (!f) return true; var v = String(f.motor || '0.0.0').split('.'); return +v[1] > 3 || (+v[1] === 3 && +v[2] >= 27); }
  function reglas25(est) { var f = est && est.firmado; return !f || !!f.motor; }

  /* Campos que dependen de otro: si no corresponden, no se muestran ni se piden */
  /* 0.3.32 · en bloque o en fragmentos (pedido de Claudio, 27-12-2026). En colon la EMR ya lo dice en su propia opción.
     Desde 20 mm es obligatorio: de eso depende el control del sitio. Lo firmado antes no cambia. */
  function reglas33(est) { var f = est && est.firmado; if (!f) return true; var v = String(f.motor || '0.0.0').split('.'); return +v[0] > 0 || +v[1] > 3 || (+v[1] === 3 && +v[2] >= 33); }
  function reglas35(est) { var f = est && est.firmado; if (!f) return true; var v = String(f.motor || '0.0.0').split('.'); return +v[0] > 0 || +v[1] > 3 || (+v[1] === 3 && +v[2] >= 35); }
  function reglas36(est) { var f = est && est.firmado; if (!f) return true; var v = String(f.motor || '0.0.0').split('.'); return +v[0] > 0 || +v[1] > 3 || (+v[1] === 3 && +v[2] >= 36); }
  function reglas32(est) { var f = est && est.firmado; if (!f) return true; var v = String(f.motor || '0.0.0').split('.'); return +v[0] > 0 || +v[1] > 3 || (+v[1] === 3 && +v[2] >= 32); }
  function pideP(tipo, d) { return (tipo === 'polipo' ? ['fria', 'caliente', 'esd'] : tipo === 'polipo_g' ? ['pol', 'emr', 'esd'] : []).indexOf((d || {}).res) >= 0; }
  function enPieza(tipo, d) { return !pideP(tipo, d) ? '' : d.pieza === 'frag' ? 'en fragmentos' : d.pieza === 'bloque' ? 'en bloque' : ''; }
  function fragmentada(tipo, d) { return (tipo === 'polipo' && d.res === 'emrf') || enPieza(tipo, d) === 'en fragmentos'; }
  function esReq(h, c, est) { return c.k === 'pieza' ? num((h.d || {}).mm) >= 20 && reglas32(est) : !!c.req; }
  function campoCorresponde(h, k) {
    var d = h.d || {};
    if (k === 'pieza') return pideP(h.tipo, d);
    if (k === 'bxgn') return h.tipo === 'bx_normal' || d.bxg === 'si';
    if (k === 'motivoTxt') return d.motivo === 'otro';
    if (h.tipo !== 'anastomosis') return true;
    return k === 'ctrl' ? d.motivo === 'ca' : k === 'mesesq' ? d.motivo === 'ca' && d.ctrl === '0' : true;
  }

  function tiposPara(estudio, seg) {
    var out = [];
    for (var k in TIPOS) {
      var t = TIPOS[k];
      if (t.e !== estudio && t.e !== 'ambos') continue;
      if (t.segs && t.segs.indexOf(seg) < 0) continue;
      out.push(k);
    }
    return out;
  }

  /* Datos que describen al paciente o a todo el cuadro, no a cada región: se preguntan en UN solo hallazgo de ese tipo
     (el «dueño»). Las demás regiones muestran «se marca una vez, en…» y usan el mismo valor. Si un estudio viejo tiene el dato
     en varias regiones, manda el más importante (Sí, Positivo, el grado o el número más alto). */
  var UNA_VEZ = {
    gastropatia: ['kimura', 'eggim', 'hp', 'sydney', 'factores'],
    esofagitis: ['la'],
    barrett: ['C', 'M', 'disp', 'visible', 'seattle'],
    hernia: ['cm'],
    varices_e: ['paquet', 'rojos', 'sangrado', 'lig'],
    eoe: ['E', 'R', 'Ex', 'F', 'S', 'bx'],
    celiaca: ['bx'],
    gave: ['patron', 'sangrado', 'contexto', 'trat', 'bx'],
    /* colon (21-12): lo que describe el cuadro entero se pide una vez; Mayo, úlceras y estenosis siguen por segmento */
    cu: ['ext', 'anios'],
    crohn: ['post', 'rut']
  };
  var ORDEN_HP = ['ne', 'pend', 'neg', 'pos'];
  /* cuadros difusos del colon: se cargan una vez y siguen en las otras zonas (las biopsias van por zona) */
  ['pseudomemb', 'isquemica', 'colitis_inf', 'cmv', 'tbc', 'scad', 'derivacion', 'inespecifica', 'pseudopolipos', 'hnl', 'melanosis', 'neumatosis', 'parasitos'].forEach(function (k) { UNA_VEZ[k] = TIPOS[k].campos.map(function (c) { return c.k; }).filter(function (c) { return !/^bxgn?$/.test(c); }); });
  function esUnaVez(tipo, k) { return !!(UNA_VEZ[tipo] && UNA_VEZ[tipo].indexOf(k) >= 0); }
  function todoUnaVez(tipo) { var t = TIPOS[tipo]; return !!(t && UNA_VEZ[tipo] && t.campos.every(function (c) { return /^bxgn?$/.test(c.k) || UNA_VEZ[tipo].indexOf(c.k) >= 0; })); }
  function vacio(v) { return v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length); }
  function peso(tipo, k, v) {
    if (vacio(v)) return -1;
    var c = TIPOS[tipo].campos.filter(function (x) { return x.k === k; })[0];
    if (k === 'hp') return ORDEN_HP.indexOf(v);
    if (c.t === 'num') return num(v) === null ? 0 : num(v);
    if (c.t === 'multi') return v.length;
    if (c.t === 'chips') return c.ops.map(function (o) { return String(o[0]); }).indexOf(String(v));
    return 0;
  }
  function duenoCampo(est, k, tipo) {
    tipo = tipo || 'gastropatia';
    var gs = ((est && est.hallazgos) || []).filter(function (h) { return h.tipo === tipo; });
    if (!gs.length) return null;
    var mejor = gs[0], pm = peso(tipo, k, (gs[0].d || {})[k]);
    gs.forEach(function (h) { var p = peso(tipo, k, (h.d || {})[k]); if (p > pm) { pm = p; mejor = h; } });
    return mejor.id;
  }
  function sydneyDueno(est) { return duenoCampo(est, 'sydney', 'gastropatia'); }
  /* datos del hallazgo con los valores «de una vez» tomados de su dueño */
  function datosUnidos(h, est) {
    var d = Object.assign({}, h.d || {});
    (UNA_VEZ[h.tipo] || []).forEach(function (k) { var id = duenoCampo(est, k, h.tipo); if (!id || id === h.id) return; var o = est.hallazgos.filter(function (x) { return x.id === id; })[0]; if (o && o.d) d[k] = o.d[k]; else delete d[k]; });
    return d;
  }
  /* Reparos de la unión (pedido de Claudio, 21-12): distancias desde la arcada dentaria.
     Línea Z = límite de la mucosa (histológico) · UGE = límite anatómico (extremo superior de los pliegues gástricos) ·
     pinzamiento = hiato del diafragma. Hernia = pinzamiento − UGE (≥ 2 cm). Barrett sospechado = UGE − línea Z (≥ 1 cm, Praga). */
  function reparos(est) {
    var u = est.uge || {}, z = num(u.z), g = num(u.uge), hi = num(u.hiato), ok = function (x) { return x !== null && x >= 15 && x <= 60; };
    var r = { z: ok(z) ? z : null, uge: ok(g) ? g : null, hiato: ok(hi) ? hi : null, hernia: null, barrett: null, txt: '', alertas: [] };
    [['z', z, 'línea Z'], ['uge', g, 'unión gastroesofágica'], ['hiato', hi, 'pinzamiento diafragmático']].forEach(function (x) { if (x[1] !== null && !ok(x[1])) r.alertas.push({ tipo: 'warn', txt: 'Distancia de la ' + x[2] + ' (' + x[1] + ' cm) fuera de lo esperable: se mide desde la arcada dentaria (suele estar entre 30 y 45 cm).' }); });
    var red = function (x) { return Math.round(x * 10) / 10; }, cmT = function (x) { return String(x).replace('.', ','); };
    if (r.uge !== null && r.hiato !== null) {
      if (r.hiato < r.uge) r.alertas.push({ tipo: 'warn', txt: 'El pinzamiento diafragmático (' + r.hiato + ' cm) quedó por encima de la UGE (' + r.uge + ' cm): revisá las distancias.' });
      else r.hernia = red(r.hiato - r.uge);
    }
    if (r.z !== null && r.uge !== null) {
      if (r.z > r.uge + 0.5) r.alertas.push({ tipo: 'warn', txt: 'La línea Z (' + r.z + ' cm) quedó por debajo de la UGE (' + r.uge + ' cm): no es posible, revisá las distancias.' });
      else if (r.uge - r.z >= 1) r.barrett = red(r.uge - r.z);
    }
    var p = [];
    if (r.z !== null) p.push('línea Z a ' + cmT(r.z) + ' cm'); if (r.uge !== null) p.push('unión gastroesofágica a ' + cmT(r.uge) + ' cm'); if (r.hiato !== null) p.push('pinzamiento diafragmático a ' + cmT(r.hiato) + ' cm');
    var conHernia = (est.hallazgos || []).some(function (h) { return h.tipo === 'hernia'; });
    if (p.length) {
      r.txt = 'Desde la arcada dentaria: ' + p.join(', ') + '.';
      /* si la hernia está cargada como hallazgo, su renglón ya la dice: acá no se repite */
      if (r.hernia !== null && !conHernia) r.txt += r.hernia >= 2 ? ' Hernia hiatal por deslizamiento de ' + cmT(r.hernia) + ' cm.' : ' Sin hernia hiatal (' + cmT(r.hernia) + ' cm entre la UGE y el pinzamiento).';
      var conBarrett = (est.hallazgos || []).some(function (h) { return h.tipo === 'barrett'; });
      if (r.barrett !== null) r.txt += ' Línea Z ' + cmT(r.barrett) + ' cm por encima de la UGE' + (conBarrett ? '.' : ': segmento de mucosa columnar (sospecha de esófago de Barrett).');
      else if (r.z !== null && r.uge !== null && r.alertas.length === 0) r.txt += ' Línea Z coincidente con la UGE.';
    }
    if (r.barrett !== null && !(est.hallazgos || []).some(function (h) { return h.tipo === 'barrett'; })) r.alertas.push({ tipo: 'warn', txt: 'Línea Z ' + cmT(r.barrett) + ' cm por encima de la UGE: sospecha de esófago de Barrett. Cargá «Esófago de Barrett» (Praga C y M) y tomá biopsias Seattle.' });
    return r;
  }
  function retroTxt(est) {
    var t = est.retro || {}, hill = t.hill || ((est.hallazgos || []).filter(function (h) { return h.tipo === 'hernia' && h.d.hill; })[0] || { d: {} }).d.hill, cam = t.cameron || ((est.hallazgos || []).filter(function (h) { return h.tipo === 'hernia' && h.d.cameron; })[0] || { d: {} }).d.cameron;
    if (!hill && !cam) return '';
    return 'En retrovisión: ' + (hill === 'ne' ? 'válvula de Hill no evaluada' : hill ? 'válvula de Hill grado ' + hill : '') + (hill && cam ? ', ' : '') + (cam === 'si' ? 'con erosiones de Cameron' : cam === 'no' ? 'sin erosiones de Cameron' : '') + '.';
  }

  function faltantes(h, est) {
    var t = TIPOS[h.tipo], f = [];
    if (!t) return f;
    /* la válvula de Hill se mira en retrovisión: se marca en el Cardias (informes viejos la traen dentro de la hernia) */
    if (h.tipo === 'hernia' && (!est || duenoCampo(est, 'cm', 'hernia') === h.id) && !h.d.hill && !((est || {}).retro || {}).hill && !(est && (est.hallazgos || []).some(function (x) { return x.tipo === 'hernia' && x.d.hill; }))) f.push('Válvula de Hill');
    t.campos.forEach(function (c) {
      if (!esReq(h, c, est) || !campoCorresponde(h, c.k)) return;
      if (h.tipo === 'anastomosis' && !reglas25(est)) return; /* informe firmado antes de que se preguntara */
      if (est && esUnaVez(h.tipo, c.k) && duenoCampo(est, c.k, h.tipo) !== h.id) return; /* ya se pregunta en otra región */
      if (c.k === 'paquet' && h.d.tam) return; /* informe viejo con tamaño en mm */
      if (h.tipo === 'hernia' && c.k === 'cm' && est && reparos(est).hernia !== null) return; /* sale de las distancias de la Unión GE */
      var v = h.d[c.k];
      if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) f.push(c.l);
    });
    return f;
  }

  function num(v) { if (v == null) return null; var m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null; }
  function R(base) {
    return Object.assign({ nivel: 0, titulo: '', tecnico: '', paciente: '', significa: '', dx: '', pronostico: '', tratamiento: [], seguimiento: '', meses: null, alertas: [], diferencial: [], refs: [], muestra: null }, base);
  }
  function alerta(r, tipo, txt) { r.alertas.push({ tipo: tipo, txt: txt }); }

  var NORMAL = {
    esof_sup: 'Mucosa de aspecto normal, patrón vascular conservado.', esof_med: 'Mucosa de aspecto normal, patrón vascular conservado.', esof_inf: 'Mucosa de aspecto normal, sin erosiones.',
    uge: 'Unión escamocolumnar regular, coincidente con el pinzamiento diafragmático.', cardias: 'En retrovisión, cardias continente sin lesiones.', fundus: 'Mucosa y pliegues de aspecto normal.',
    cuerpo: 'Pliegues y patrón vascular conservados.', incisura: 'Sin lesiones.', antro: 'Mucosa sin lesiones.', piloro: 'Permeable, de aspecto normal.', bulbo: 'Sin lesiones.', d2: 'Patrón velloso conservado; papila de aspecto normal.',
    anal: 'Sin lesiones.', recto: 'Mucosa con patrón vascular conservado, sin lesiones. Retrovisión sin hallazgos.', sigma: 'Sin lesiones.', desc: 'Sin lesiones.', esplen: 'Sin lesiones.', transv: 'Sin lesiones.', hepat: 'Sin lesiones.', asc: 'Sin lesiones.',
    ciego: 'Válvula ileocecal y orificio apendicular identificados, sin lesiones.', ileon: 'Mucosa ileal de aspecto normal.'
  };
  /* palabras del glosario del paciente: solo las de lo que de verdad aparece en su informe (21-12) */
  var GLOSA_T = {
    polipo: ['Pólipo', 'pequeña elevación de la pared; se saca para estudiarla y para que no crezca'], polipo_g: ['Pólipo', 'pequeña elevación de la pared; se saca o se biopsia para estudiarla'],
    diverticulos: ['Divertículo', 'bolsillo en la pared del colon'], hemorroides: ['Hemorroides', 'venas dilatadas en la salida del recto'],
    cu: ['Colitis ulcerosa', 'inflamación crónica del colon que va y viene; se controla con medicación'], crohn: ['Enfermedad de Crohn', 'inflamación crónica que puede tomar distintas partes del intestino'],
    masa: ['Lesión tumoral', 'zona de la pared que creció de forma anormal; la biopsia dice qué es'], angio: ['Angiodisplasia', 'pequeños vasos dilatados de la pared que pueden sangrar'],
    lipoma: ['Lipoma', 'bultito de grasa debajo de la mucosa, benigno'], subepitelial: ['Lesión subepitelial', 'bulto cubierto por mucosa normal que nace en capas más profundas de la pared'],
    ulcera: ['Úlcera', 'llaga en la pared del estómago o duodeno'], hernia: ['Hernia de hiato', 'parte del estómago sube sobre el diafragma'],
    esofagitis: ['Esofagitis', 'inflamación del esófago, casi siempre por el reflujo'], barrett: ['Esófago de Barrett', 'cambio de la mucosa del final del esófago por el reflujo; se controla con endoscopías'],
    gastropatia: ['Gastritis', 'inflamación de la mucosa del estómago'], varices_e: ['Várices', 'venas dilatadas que aparecen cuando la presión del hígado está alta'], varices_g: ['Várices', 'venas dilatadas que aparecen cuando la presión del hígado está alta'],
    eoe: ['Esofagitis eosinofílica', 'inflamación del esófago de tipo alérgico'], celiaca: ['Celiaquía', 'el gluten daña la mucosa del duodeno'], mallory: ['Desgarro de Mallory-Weiss', 'pequeño desgarro por los vómitos que suele curar solo'],
    fisura: ['Fisura anal', 'pequeña herida en el borde del ano'], pseudoprol: ['Pseudoprolapso', 'hemorroides grandes que salen por el ano, sin que se salga el recto'], fistula: ['Fístula', 'conducto anormal entre el interior del ano y la piel'], condiloma: ['Condiloma', 'verruga causada por un virus, que tiene tratamiento'], varices_r: ['Várices', 'venas dilatadas que aparecen cuando la presión del hígado está alta'],
    pseudomemb: ['Colitis', 'inflamación del colon'], isquemica: ['Colitis isquémica', 'inflamación del colon porque le llegó menos sangre'], colitis_inf: ['Colitis', 'inflamación del colon'], cmv: ['Colitis', 'inflamación del colon'], scad: ['Divertículo', 'bolsillo en la pared del colon'], estenosis_c: ['Estenosis', 'zona más angosta del intestino'], ileitis: ['Ileítis', 'inflamación del final del intestino delgado'], melanosis: ['Melanosis', 'cambio de color de la mucosa del colon'],
    estenosis_e: ['Estenosis', 'estrechez del esófago'], gave: ['Ectasia vascular antral', 'vasos dilatados en el estómago que pueden sangrar'], parche_g: ['Parche gástrico', 'zona del esófago con mucosa como la del estómago, en general de nacimiento']
  };
  function glosario(est, frascos, hs) {
    var out = [], visto = {};
    var poner = function (g) { if (g && !visto[g[0]]) { visto[g[0]] = 1; out.push(g[0] + ': ' + g[1]); } };
    hs.forEach(function (h) { poner(GLOSA_T[h.tipo]); });
    if ((est.hallazgos || []).some(function (h) { return h.tipo === 'gastropatia' && h.d && h.d.hp === 'pos'; })) poner(['H. pylori', 'bacteria que irrita el estómago; se cura con antibióticos']);
    if (frascos.length) poner(['Biopsia', 'muestra mínima que se analiza en el laboratorio']);
    return out.slice(0, 6);
  }

  /* ---------- textos que el médico puede cambiar (pedido de Claudio, 24-12-2026) ----------
     est.textos[clave] = { t: lo que escribió, b: lo que decía la app en ese momento, c: cuándo }.
     Manda lo del médico. Si después cambian los datos y la app diría otra cosa, avisa para que lo revise: nunca lo pisa ni lo calla. */
  var CAMPOS_H = [['nombre', 'Lesión hallada'], ['titulo', 'Título del hallazgo'], ['tecnico', 'Descripción'], ['dx', 'Diagnóstico'], ['tratamiento', 'Tratamiento aconsejado', 1], ['seguimiento', 'Seguimiento · qué sigue'],
    ['pronostico', 'Pronóstico'], ['diferencial', 'Diagnósticos diferenciales', 1], ['paciente', 'Para el paciente · qué vimos'], ['significa', 'Para el paciente · qué significa']];
  var SIEMPRE = { tratamiento: 1, seguimiento: 1 }, PUEDE_VACIO = { tratamiento: 1, seguimiento: 1, pronostico: 1, diferencial: 1 };
  function lineas(t) { return String(t || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  function editor(est) {
    var l = [], tx = est.textos || {};
    /* devuelve el texto que vale; auto y resultado son lista si «lista» */
    function texto(k, grupo, rotulo, auto, lista, vacio) {
      var b = lista ? auto.join('\n') : String(auto || ''), x = tx[k], cambio = !!x && x.t !== b, v = cambio ? x.t : b;
      l.push({ k: [k], g: grupo, l: rotulo, lista: !!lista, vacio: !!vacio, auto: b, valor: v, cambio: cambio, viejo: cambio && x.b !== b, cuando: cambio ? x.c : null });
      return cambio ? (lista ? lineas(v) : v) : auto;
    }
    /* el mismo texto del mismo cuadro en varias regiones es un solo renglón para editar */
    function juntos() {
      var out = [], por = {};
      l.forEach(function (x) { var q = x.tipo ? x.tipo + '|' + x.l + '|' + x.auto : null; if (q && x.auto && por[q] && por[q].valor === x.valor) { por[q].k = por[q].k.concat(x.k); por[q].viejo = por[q].viejo || x.viejo; return; } if (q) por[q] = x; out.push(x); });
      return out;
    }
    return { texto: texto, lista: l, juntos: juntos, hay: function (k) { return !!tx[k]; } };
  }
  function editarHallazgo(ed, r, grupo) {
    r.orig = { dx: r.dx, titulo: r.titulo, tecnico: r.tecnico, diferencial: r.diferencial, tratamiento: r.tratamiento };
    CAMPOS_H.forEach(function (c) {
      var auto = r[c[0]] || (c[2] ? [] : '');
      if (c[0] === 'diferencial') auto = auto.map(function (n) { var i = infoDiferencial(n); return i ? n + ': ' + i.explica : n; });
      if (!auto.length && !SIEMPRE[c[0]] && !(ed.hay(r.id + '|' + c[0]))) return;
      var v = ed.texto(r.id + '|' + c[0], grupo, c[1], auto, c[2], PUEDE_VACIO[c[0]]);
      ed.lista[ed.lista.length - 1].tipo = r.tipo;
      if (ed.lista[ed.lista.length - 1].cambio) r[c[0]] = v;
    });
  }
  /* «Nombre: explicación» → partes; la cita va solo si la explicación es la de la app */
  function difPartes(t) {
    var i = t.indexOf(': '), n = i > 0 ? t.slice(0, i) : t, inf = infoDiferencial(n), e = i > 0 ? t.slice(i + 2) : (inf ? inf.explica : '');
    return { n: n, explica: e, cita: inf && inf.explica === e ? inf.cita : '', url: inf && inf.explica === e ? inf.url : '' };
  }

  /* ---------- Evaluación de cada hallazgo ---------- */
  var EV = {};

  EV.esofagitis = function (d, ctx) {
    var la = d.la, r = R({ titulo: 'Esofagitis erosiva Los Ángeles ' + la, refs: ['Los Ángeles', 'Lyon 2.0'] });
    r.nivel = (la === 'C' || la === 'D') ? 2 : 1;
    r.tecnico = 'Esofagitis erosiva grado ' + la + ' de Los Ángeles.';
    r.dx = 'Enfermedad por reflujo gastroesofágico erosiva' + (la === 'A' ? ' (LA A: evidencia no concluyente sola, Lyon 2.0)' : ' (evidencia concluyente de reflujo, Lyon 2.0)');
    r.paciente = 'El final del esófago está irritado por el ácido que sube del estómago (reflujo).';
    r.significa = la === 'A' || la === 'B' ? 'Es una inflamación leve a moderada que suele curarse bien con medicación.' : 'Es una inflamación extensa. En general mejora con medicación, pero hay que controlarla.';
    r.tratamiento = ['Inhibidor de la bomba de protones (IBP) 8 semanas' + (la === 'C' || la === 'D' ? ' a dosis plena' : ''), 'Medidas: bajar de peso si corresponde, cenar 3 h antes de acostarse, elevar la cabecera'];
    if (reglas36(ctx.est)) {
      if (la === 'C' || la === 'D') r.tratamiento.push('Alternativa al IBP en grado C o D: vonoprazan 20 mg una vez al día, hasta 8 semanas; mantenimiento, 10 mg una vez al día (AGA 2024)');
      else r.tratamiento.push('Si el IBP bien tomado no alcanza: vonoprazan 20 mg una vez al día, de 4 a 8 semanas (AGA 2024)');
      if (!ctx.tipos.ulcera) r.tratamiento.push('Sucralfato, solo como agregado o en el embarazo: 1 g cuatro veces al día, una hora antes de las comidas y al acostarse (el ACG 2022 no lo aconseja de rutina en el reflujo)');
      r.tratamiento.push('Proquinético, solo si hay vaciamiento lento del estómago comprobado (ACG 2022), antes de las comidas: domperidona 10 mg tres veces al día, hasta 7 días; o itoprida 50 mg, mosaprida 5 mg o cinitaprida 1 mg, tres veces al día');
      r.refs.push('AGA 2024 vonoprazan', 'ACG 2022 reflujo');
    }
    if (la === 'C' || la === 'D') {
      r.seguimiento = 'Nueva endoscopía tras 8-12 semanas de IBP, para confirmar curación y descartar Barrett por debajo de la inflamación (ACG 2022).';
      r.meses = 3;
      r.pronostico = 'Buena respuesta al IBP en la mayoría; riesgo de estenosis y de Barrett si no se trata.';
    } else {
      r.seguimiento = 'Sin endoscopía de control si los síntomas responden.';
      r.pronostico = 'Excelente con tratamiento.';
    }
    if ((ctx.tipos.barrett) && (la === 'C' || la === 'D')) alerta(r, 'warn', 'Barrett informado junto a esofagitis LA ' + la + ': la inflamación puede imitar o tapar la metaplasia y la displasia. Lo correcto es tratar y biopsiar en la endoscopía de control.');
    return r;
  };

  EV.barrett = function (d, ctx) {
    var C = num(d.C), M = num(d.M), r = R({ refs: ['Praga C-M', 'ESGE 2023 Barrett'] });
    r.titulo = 'Esófago de Barrett C' + (C === null ? '?' : C) + 'M' + (M === null ? '?' : M);
    r.tecnico = 'Mucosa de tipo columnar por encima de la unión gastroesofágica, Praga C' + C + ' M' + M + '.' + (ctx.eba && ctx.eba.num ? ' Protocolo E-BA N.º ' + ctx.eba.num + (ctx.eba.codigo ? ', firma ' + ctx.eba.codigo : '') + '.' : '');
    r.paciente = 'Una parte del final del esófago cambió su revestimiento por uno parecido al del estómago, como defensa contra el reflujo.';
    r.significa = 'Se llama esófago de Barrett. Según lo que se sabe hoy, en la gran mayoría de los casos no llegaría a transformarse en algo grave, pero conviene vigilarlo.';
    r.tratamiento = ['IBP de mantenimiento para controlar el reflujo'];
    r.nivel = 1;
    if (C !== null && M !== null && C > M) alerta(r, 'err', 'Praga C (' + C + ') no puede ser mayor que M (' + M + '). Revisar las medidas.');
    if (d.disp === 'dag' || d.visible === 'si') {
      r.nivel = 3;
      r.dx = 'Barrett con ' + (d.disp === 'dag' ? 'displasia de alto grado / cáncer' : 'lesión visible');
      r.tratamiento.push('Resección endoscópica de la lesión visible (EMR/ESD) en centro con experiencia', 'Luego, ablación del Barrett restante');
      r.seguimiento = 'Derivar a centro experto en Barrett. No esperar el próximo control.';
      r.pronostico = 'Con resección endoscópica a tiempo, la curación es la regla.';
      return r;
    }
    if (d.disp === 'dbg') {
      r.nivel = 2; r.dx = 'Barrett con displasia de bajo grado';
      r.tratamiento.push('Confirmar con un segundo patólogo experto', 'Si se confirma: terapia endoscópica de erradicación (ablación)');
      r.seguimiento = 'Si no se hace ablación: endoscopía a los 6 meses; si no hay displasia, a los 12 meses; con dos controles seguidos sin displasia, vuelve a la vigilancia del Barrett sin displasia (ESGE 2023).'; r.meses = 6;
      r.pronostico = 'Riesgo de progresión aumentado; la ablación lo reduce de forma marcada.';
      return r;
    }
    if (d.disp === 'ind') {
      r.dx = 'Barrett indefinido para displasia';
      r.tratamiento.push('Optimizar IBP (dosis doble)');
      r.seguimiento = 'Repetir endoscopía con biopsias a los 6 meses.'; r.meses = 6;
      r.pronostico = 'Frecuentemente es inflamación; se aclara al repetir.';
      return r;
    }
    r.dx = 'Barrett sin displasia' + (d.disp === 'desc' ? ' (a confirmar por histología)' : '');
    if (M !== null && M < 1) {
      r.dx = 'Línea Z irregular (<1 cm): no corresponde diagnóstico de Barrett';
      r.seguimiento = 'No requiere vigilancia ni biopsias de rutina (ESGE).'; r.nivel = 0;
    } else if (M !== null && M < 3) { r.seguimiento = 'Endoscopía de vigilancia cada 5 años (ESGE 2023, segmento 1-3 cm sin displasia).'; r.meses = 60; }
    else if (M !== null && M < 10) { r.seguimiento = 'Endoscopía de vigilancia cada 3 años (ESGE 2023, segmento 3-10 cm sin displasia).'; r.meses = 36; }
    else if (M !== null) { r.seguimiento = 'Segmento ≥10 cm: vigilancia en centro experto en Barrett (ESGE 2023).'; r.meses = 36; r.nivel = 2; }
    r.pronostico = 'Riesgo de cáncer muy bajo sin displasia (del orden de pocos casos cada 1000 pacientes por año).';
    if (d.disp === 'desc') r.pronostico = 'Se define con la histología. ' + r.pronostico;
    if (ctx.edad >= 75 && r.meses) alerta(r, 'info', 'Paciente de ' + ctx.edad + ' años sin displasia: ESGE sugiere no continuar la vigilancia más allá de los 75 años; decidir con el paciente según salud general.');
    if (d.seattle !== 'si' && M >= 1) alerta(r, 'warn', 'No figuran biopsias Seattle (4 cuadrantes cada 2 cm + dirigidas). Sin ellas no se puede descartar displasia.');
    if (d.seattle === 'si') r.muestra = 'Biopsias de Barrett, protocolo Seattle, por nivel';
    return r;
  };

  function hay0(d) { var c = num(d.cm); return c !== null && c >= 2; }
  EV.hernia = function (d, ctx) {
    var rp = (ctx && ctx.rep) || {}, rt = (ctx && ctx.retro) || {};
    d = { cm: rp.hernia !== null && rp.hernia !== undefined ? rp.hernia : d.cm, hill: rt.hill || d.hill, cameron: rt.cameron || d.cameron };
    var hNe = d.hill === 'ne'; if (hNe) d.hill = ''; /* no se pudo mirar en retrovisión */
    var cm = num(d.cm), r = R({ refs: hay0(d) ? ['Hill', 'SAGES 2024 hernia hiatal'] : ['Hill'] });
    var hay = cm !== null && cm >= 2;
    var cmc = cm === null ? '?' : String(cm).replace('.', ',');
    r.titulo = hay ? 'Hernia hiatal por deslizamiento de ' + cmc + ' cm' : hNe ? 'Unión gastroesofágica sin hernia significativa' : 'Válvula gastroesofágica Hill ' + d.hill;
    r.tecnico = (hay ? 'Hernia hiatal por deslizamiento de ' + cmc + ' cm' + (rp.hernia !== null && rp.hernia !== undefined ? ', medida entre la UGE y el pinzamiento diafragmático' : '') + '.' : 'Sin hernia hiatal significativa (' + cmc + ' cm).');
    /* la válvula de Hill y Cameron se informan en el Cardias (retrovisión), no se repiten acá */
    r.nivel = hay || d.hill === 'III' || d.hill === 'IV' ? 1 : 0;
    r.dx = hay ? 'Hernia hiatal' : (d.hill === 'III' || d.hill === 'IV' ? 'Válvula antirreflujo incompetente' : hNe ? 'Sin hernia hiatal significativa' : 'Unión gastroesofágica competente');
    r.paciente = hay ? 'Una pequeña parte del estómago sube por encima del diafragma (hernia de hiato).' : hNe ? 'No se vio una hernia de hiato de importancia.' : 'La válvula entre el esófago y el estómago ' + (d.hill === 'III' || d.hill === 'IV' ? 'cierra menos de lo ideal.' : 'cierra bien.');
    r.significa = hay ? 'Es muy frecuente y favorece el reflujo. Se opera solo en casos seleccionados, sobre todo si da síntomas que no ceden con el tratamiento (SAGES 2024).' : 'Ayuda a entender si hay reflujo.';
    if (d.cameron === 'si') { r.nivel = 2; alerta(r, 'info', 'Erosiones de Cameron: pueden explicar anemia ferropénica. Pedir hemograma y ferritina.'); r.tratamiento.push('IBP y hierro si hay anemia'); }
    var tp = (ctx && ctx.tipos) || {};
    if (hay && d.cameron !== 'si' && !tp.esofagitis && !tp.barrett && conTextos2412(ctx || {})) {
      if (!otroIBP(ctx || {})) r.tratamiento.push('Hernia hiatal sin síntomas: no requiere tratamiento', 'Hernia hiatal con acidez o reflujo: IBP una vez al día, antes de comer, durante 8 semanas; si mejora, intentar suspenderlo o usar la dosis más baja que alcance');
      r.tratamiento.push('Si hay reflujo: bajar de peso si hay sobrepeso, no comer 2 a 3 horas antes de acostarse, evitar el tabaco y elevar la cabecera si molesta de noche');
      r.refs.push('ACG 2022 ERGE');
    }
    if (hay && cm >= 5) r.tratamiento.push('Evaluar consulta quirúrgica si hay síntomas refractarios o volvulación');
    if (hay) r.seguimiento = 'Ninguna guía indica control endoscópico por la hernia sola: se sigue según los síntomas.';
    return r;
  };

  EV.varices_e = function (d) {
    var r = R({ refs: ['Paquet', 'Baveno VII'] });
    /* Paquet III-IV se toman como «grandes» para la conducta de Baveno VII; los datos viejos traen tamaño en mm */
    var pq = d.paquet || '', gra = pq ? (pq === 'III' || pq === 'IV') : d.tam === 'gra';
    var desc = pq ? 'grado ' + pq + ' de Paquet' : (gra ? 'grandes (≥5 mm)' : 'pequeñas (<5 mm)');
    r.titulo = 'Várices esofágicas ' + (pq ? 'Paquet ' + pq : (gra ? 'grandes' : 'pequeñas')) + (d.rojos === 'si' ? ' con signos rojos' : '');
    r.tecnico = 'Várices esofágicas ' + desc + (pq ? ' (' + ({ I: 'mínima protrusión, rectas, en un cuadrante', II: 'moderada protrusión, en dos cuadrantes', III: 'tortuosas, en tres cuadrantes, hasta la mitad de la luz', IV: 'gruesas, en cuatro cuadrantes, más de la mitad de la luz' })[pq] + ')' : '') + ', signos rojos: ' + d.rojos + ', sangrado: ' + d.sangrado + (d.lig === 'si' ? '. Se realiza ligadura con bandas.' : '.');
    r.dx = 'Hipertensión portal con várices esofágicas';
    r.paciente = 'Hay venas dilatadas en el esófago, por aumento de la presión en la circulación del hígado.';
    r.significa = 'Pueden sangrar. Hay tratamientos que bajan mucho ese riesgo.';
    if (d.sangrado === 'activo' || d.sangrado === 'reciente') {
      r.nivel = 3;
      r.tratamiento = ['Ligadura con bandas', 'Vasoactivo (terlipresina u octreotide) 2-5 días', 'Profilaxis antibiótica (ceftriaxona)', 'Considerar TIPS precoz si Child C <14 o B >7 con sangrado activo'];
      r.seguimiento = 'Ligaduras cada 1-4 semanas hasta erradicar, luego control a los 3-6 meses, más betabloqueante no selectivo.'; r.meses = 1;
      r.pronostico = 'El sangrado variceal es grave: requiere internación y control estricto.';
      if (d.lig !== 'si') alerta(r, 'err', 'Sangrado variceal sin ligadura registrada: si no se pudo, dejarlo explicado (taponamiento, stent, TIPS).');
    } else if (gra || d.rojos === 'si') {
      r.nivel = 2;
      r.tratamiento = ['Profilaxis primaria: betabloqueante no selectivo (carvedilol de preferencia) o ligadura con bandas'];
      r.seguimiento = 'Si se elige ligadura: sesiones cada 2-4 semanas hasta erradicar. Con carvedilol: no hace falta endoscopía de control de rutina.';
      r.pronostico = 'La profilaxis reduce de forma importante el riesgo del primer sangrado.';
    } else {
      r.nivel = 1;
      r.tratamiento = ['Betabloqueante no selectivo si hay hipertensión portal clínicamente significativa (Baveno VII)'];
      r.seguimiento = 'Si no recibe betabloqueante: endoscopía en 1-2 años (1 año si la causa del daño hepático sigue activa).'; r.meses = 12;
      r.pronostico = 'Riesgo de sangrado bajo en várices pequeñas sin signos rojos.';
    }
    return r;
  };

  EV.varices_g = function (d) {
    var r = R({ refs: ['Sarin', 'Baveno VII'] });
    r.titulo = 'Várices gástricas ' + d.sarin;
    r.tecnico = 'Várices gástricas tipo ' + d.sarin + ' de Sarin; sangrado: ' + d.sangrado + '.';
    r.dx = 'Hipertensión portal con várices gástricas';
    r.paciente = 'Hay venas dilatadas en la parte alta del estómago, por presión alta en la circulación del hígado.';
    r.significa = 'Pueden sangrar; su tratamiento depende del tipo.';
    r.nivel = d.sangrado === 'no' ? 2 : 3;
    r.tratamiento = d.sarin === 'GOV1' ? ['Se manejan como las esofágicas: ligadura o betabloqueante'] : ['Cianoacrilato endoscópico, o BRTO / TIPS según centro', 'Si IGV1: descartar trombosis de la vena esplénica'];
    if (d.sangrado !== 'no') r.tratamiento.push('Vasoactivo y profilaxis antibiótica');
    r.seguimiento = 'Control hepatológico; plan definido por el equipo de hepatología.';
    return r;
  };

  EV.eoe = function (d) {
    var s = (+d.E || 0) + (+d.R || 0) + (+d.Ex || 0) + (+d.F || 0) + (+d.S || 0), bx = num(d.bx);
    var r = R({ refs: ['EREFS', 'EUREOS / UEG 2022'] });
    r.titulo = 'Signos de esofagitis eosinofílica · EREFS ' + s;
    r.tecnico = 'EREFS: edema ' + d.E + ', anillos ' + d.R + ', exudados ' + d.Ex + ', surcos ' + d.F + ', estenosis ' + d.S + ' (total ' + s + '). Biopsias: ' + (bx === null ? '?' : bx) + '.';
    r.nivel = d.S === '1' ? 2 : 1;
    r.dx = 'Sospecha de esofagitis eosinofílica (se confirma con ≥15 eosinófilos por campo de gran aumento)';
    r.paciente = 'El esófago muestra signos de una inflamación de tipo alérgico.';
    r.significa = 'Explica la dificultad para tragar o los atascamientos de comida. Se confirma con las biopsias.';
    r.tratamiento = ['Según histología: IBP dosis doble, budesonida orodispersable o dieta de eliminación'];
    if (d.S === '1') r.tratamiento.push('Dilatación endoscópica si hay disfagia por estenosis');
    r.seguimiento = 'Endoscopía con biopsias a las 8-12 semanas de iniciado el tratamiento para evaluar respuesta.'; r.meses = 3;
    if (bx === null || bx < 6) alerta(r, 'warn', 'Se recomiendan al menos 6 biopsias de distintos niveles del esófago; figuran ' + (bx === null ? 'ninguna' : bx) + '.');
    if (bx) r.muestra = 'Biopsias esofágicas escalonadas (eosinófilos)';
    return r;
  };

  var FORREST_RIESGO = { Ia: '55 %', Ib: '55 %', IIa: '43 %', IIb: '22 %', IIc: '10 %', III: '5 %' };
  EV.ulcera = function (d, ctx, seg) {
    var f = d.forrest, mm = num(d.mm), gastrica = ESTOMAGO.indexOf(seg) >= 0;
    var r = R({ refs: ['Forrest', 'ESGE 2021 HDA no variceal', 'Laine & Peterson 1994'] });
    r.titulo = 'Úlcera ' + (gastrica ? 'gástrica' : seg === 'bulbo' || seg === 'd2' ? 'duodenal' : 'esofágica') + ' de ' + mm + ' mm, Forrest ' + f;
    r.tecnico = 'Úlcera de ' + mm + ' mm en ' + segNombre(seg).toLowerCase() + ', bordes ' + (d.bordes === 'irr' ? 'irregulares/sobreelevados' : 'regulares') + ', Forrest ' + f + '. Riesgo de resangrado sin tratamiento endoscópico: ~' + FORREST_RIESGO[f] + '.' + (d.hemo && d.hemo !== 'no' ? ' Hemostasia: ' + d.hemo + '.' : '');
    r.dx = 'Úlcera péptica' + (f === 'III' || f === 'IIc' ? ' sin estigmas de alto riesgo' : ' con estigmas de alto riesgo de sangrado');
    r.paciente = 'Hay una llaga (úlcera) en ' + (gastrica ? 'el estómago' : (seg === 'bulbo' || seg === 'd2') ? 'el duodeno' : 'el esófago') + '.';
    r.significa = (f === 'III' || f === 'IIc') ? 'No está sangrando y, por su aspecto, tendría bajo riesgo de hacerlo. En general se cura con medicación.' : 'Tiene signos de haber sangrado o de poder sangrar; por eso se trató durante el estudio.';
    var alto = ['Ia', 'Ib', 'IIa'].indexOf(f) >= 0;
    r.nivel = alto ? 3 : 2; /* toda úlcera requiere tratamiento (IBP ± erradicación) y la gástrica, control endoscópico (BSG 2026) */
    r.tratamiento = [];
    if (alto) {
      r.tratamiento.push('Tratamiento endoscópico combinado (adrenalina + método térmico o clips)', 'IBP en bolo y luego dosis alta 72 h, después dos veces al día por 14 días');
      if (!d.hemo || d.hemo === 'no') alerta(r, 'err', 'Forrest ' + f + ' sin hemostasia registrada: el estándar es el tratamiento endoscópico.');
      if (d.hemo === 'adrenalina') alerta(r, 'warn', 'La adrenalina sola no alcanza: combinar con otro método.');
    } else if (f === 'IIb') {
      r.tratamiento.push('Considerar remover el coágulo y tratar el vaso subyacente', 'IBP a dosis alta');
    } else {
      r.tratamiento.push('IBP por 4-8 semanas (8 si es gástrica)');
      if (reglas36(ctx.est) && (gastrica || seg === 'bulbo' || seg === 'd2')) {
        if (!ctx.tipos.esofagitis) r.tratamiento.push(gastrica ? 'Si el IBP no alcanza o no se puede usar: vonoprazan 20 mg una vez al día, hasta 8 semanas' : 'Si el IBP no alcanza o no se puede usar: vonoprazan 20 mg una vez al día, hasta 6 semanas');
        r.tratamiento.push('Sucralfato, como alternativa o agregado: 1 g cuatro veces al día, una hora antes de las comidas y al acostarse, de 4 a 8 semanas');
        r.refs.push('AGA 2024 vonoprazan');
      }
    }
    r.tratamiento.push('Buscar y erradicar Helicobacter pylori', 'Suspender antiinflamatorios (AINE) si es posible');
    if (gastrica) {
      /* BSG 2026 (Mohamed et al., Frontline Gastroenterology, «Gastric ulcer assessment and follow-up»):
         ≥6 biopsias dirigidas de borde y fondo, 8 si hay signos de sospecha; sin biopsias, repetir dentro de 2 semanas;
         con biopsias, control dentro de las 12 semanas para ver la cicatrización y considerar nuevas biopsias según edad y comorbilidad. */
      var SOSP = { fondo: 'fondo de color irregular o con necrosis', pliegues: 'pliegues interrumpidos', contacto: 'bordes que sangran al roce' };
      var signos = (d.bordes === 'irr' ? ['bordes irregulares o sobreelevados'] : []).concat((d.sosp || []).map(function (x) { return SOSP[x]; }).filter(Boolean));
      var nBx = signos.length ? 8 : 6, bxn = num(d.bxn);
      r.refs.push('BSG 2026 úlcera gástrica');
      r.tratamiento = r.tratamiento.filter(function (t) { return t !== 'Buscar y erradicar Helicobacter pylori'; });
      r.tratamiento.push('Biopsias: al menos ' + nBx + ' dirigidas del borde y el fondo' + (signos.length ? ', apuntando a las zonas nodulares o irregulares (hay signos de sospecha)' : ' (8 si hubiera signos de sospecha)'),
        'H. pylori: test de ureasa y biopsias, y erradicar si es positivo; si dan negativo con IBP o antibióticos en el último mes, antígeno en materia fecal tras 2 semanas sin IBP');
      if (d.bx !== 'si') {
        r.seguimiento = 'Úlcera gástrica sin biopsias: repetir la endoscopía dentro de las 2 semanas para biopsiarla (BSG 2026).'; r.meses = 6 / 13; /* 2 semanas */
        alerta(r, 'warn', 'Úlcera gástrica sin biopsias: el aspecto benigno no descarta cáncer. La BSG 2026 indica repetir la endoscopía dentro de las 2 semanas.');
      } else {
        r.seguimiento = 'Úlcera gástrica: endoscopía de control dentro de las 12 semanas del diagnóstico para evaluar la cicatrización y considerar nuevas biopsias según la edad y las otras enfermedades del paciente (BSG 2026).'; r.meses = 36 / 13; /* 12 semanas */
        if (bxn === null) alerta(r, 'info', 'Anotá la cantidad de biopsias: la BSG 2026 pide al menos ' + nBx + '.');
        else if (bxn < nBx) alerta(r, 'warn', 'Se tomaron ' + bxn + ' biopsias: la BSG 2026 recomienda al menos ' + nBx + ' del borde y el fondo' + (signos.length ? ' cuando hay signos de sospecha' : '') + '.');
      }
      /* con signos de sospecha no se le dice al paciente que «en general se cura»: contradecía el «actuar pronto» de la misma hoja. Lo firmado antes conserva su texto */
      if (signos.length && (f === 'III' || f === 'IIc') && conTextos2612(ctx)) r.significa = 'No está sangrando. Por su aspecto hay que estudiarla bien: ' + (d.bx === 'si' ? 'el resultado de las biopsias va a decir qué es.' : 'hace falta tomarle biopsias para saber qué es.') + ' No dejes pasar la consulta con tu médico.';
      if (signos.length) { r.nivel = 3; r.diferencial.push('Úlcera neoplásica (' + signos.join(', ') + ')', 'Linfoma gástrico'); }
      if (['antro', 'piloro'].indexOf(seg) < 0 || (mm !== null && mm >= 12.5) || (ctx.edad >= 68)) alerta(r, 'info', 'La BSG 2026 cita un puntaje de riesgo de cáncer en la úlcera gástrica (tamaño, ubicación fuera del antro y edad: más puntos, más riesgo). Esta úlcera suma por: ' + [['antro', 'piloro'].indexOf(seg) < 0 ? 'estar fuera del antro' : '', mm !== null && mm >= 30 ? 'medir más de 3 cm' : mm !== null && mm >= 12.5 ? 'medir 1,25 cm o más' : '', ctx.edad > 80 ? 'edad mayor de 80' : ctx.edad >= 68 ? 'edad de 68 a 79' : ''].filter(Boolean).join(', ') + '.');
    } else r.seguimiento = 'Úlcera duodenal sin complicaciones: no requiere endoscopía de control si hay erradicación y buena evolución.';
    r.pronostico = alto ? 'Con tratamiento endoscópico adecuado el resangrado baja de forma marcada.' : 'Cicatriza en semanas con IBP y erradicando H. pylori.';
    /* la sospecha va primero y el sangrado aparte: «sin estigmas de alto riesgo» habla solo de sangrado y se podía leer como benigna */
    if (signos && signos.length && firmadoDesde(ctx, '0.3.30')) r.dx = 'Úlcera gástrica con signos de sospecha, a definir por histología. Sangrado: ' + (f === 'III' || f === 'IIc' ? 'sin' : 'con') + ' estigmas de alto riesgo (Forrest ' + f + ')';
    if (signos && signos.length && conTextos2612(ctx)) r.pronostico = (alto ? r.pronostico + ' ' : '') + 'Depende de la histología: hay signos de sospecha y no se puede dar por benigna hasta tener el resultado de las biopsias y confirmar la cicatrización en el control.';
    if (d.bx === 'si') r.muestra = 'Biopsias de borde y fondo de úlcera' + (gastrica && num(d.bxn) ? ' (' + num(d.bxn) + ')' : '');
    if (gastrica) r.tecnico += (d.bx === 'si' ? ' Biopsias de borde y fondo' + (num(d.bxn) ? ': ' + num(d.bxn) : '') + '.' : ' Sin biopsias.') + ((d.sosp || []).length ? ' Signos de sospecha: ' + d.sosp.map(function (x) { return ({ fondo: 'fondo de color irregular o con necrosis', pliegues: 'pliegues interrumpidos', contacto: 'bordes que sangran al roce' })[x]; }).join(', ') + '.' : '');
    if (ctx.antiag === 'si') alerta(r, 'info', 'Paciente con anticoagulantes/antiagregantes: definir con cardiología cuándo reiniciarlos.');
    return r;
  };

  /* gastritis con H. pylori negativo y hernia sin Cameron (textos aprobados por Claudio el 24-12-2026).
     Un informe firmado antes conserva lo que decía: el tratamiento nuevo no se le agrega. */
  var DESDE_24_12 = Date.UTC(2026, 11, 24, 3);
  /* textos nuevos según la versión con la que se firmó: lo firmado con una anterior conserva lo que decía */
  function firmadoDesde(ctx, v) { var f = ctx.est && ctx.est.firmado; if (!f) return true; var p = String(f.motor || '').split('.'), q = v.split('.'); for (var i = 0; i < 3; i++) if ((+p[i] || 0) !== +q[i]) return (+p[i] || 0) > +q[i]; return true; }
  function conTextos2612(ctx) { return firmadoDesde(ctx, '0.3.29'); }
  function conTextos2412(ctx) { var f = ctx.est && ctx.est.firmado; return !f || new Date(f.cuando).getTime() >= DESDE_24_12; }
  /* otro hallazgo del mismo estudio ya indica IBP: no se repite ni se contradice */
  function otroIBP(ctx) { return ['ulcera', 'esofagitis', 'barrett', 'mallory', 'eoe', 'estenosis_e', 'schatzki'].some(function (t) { return (ctx.tipos || {})[t]; }); }

  EV.gastropatia = function (d, ctx, seg) {
    var hpDueno = ctx.dueno('hp'), duenoSyd = ctx.dueno('sydney'), kDueno = ctx.dueno('kimura');
    var g = ctx.gastro || { mi: [], at: [], bxHp: false, zonas: false };
    var r = R({ refs: ['Kimura-Takemoto', 'MAPS III 2025', 'Maastricht VI'] });
    var fact = (d.factores || []).length > 0;
    var k = d.kimura, abierta = k && k.charAt(0) === 'O', eggim = num(d.eggim), r25 = reglas25(ctx.est);
    /* MAPS III 2025: cambios extensos = Kimura C3 o más, o EGGIM 5 o más */
    var kExt = abierta || (r25 && k === 'C3'), famG = r25 && (d.factores || []).indexOf('fam') >= 0;
    var zona = d.zona || [], at = zona.indexOf('atrofia') >= 0, mi = zona.indexOf('mi') >= 0, bxr = d.bxr || [];
    /* metaplasia en el estudio: limitada (antro o cuerpo) o extensa (antro/incisura y cuerpo/fondo) — MAPS III 2025 */
    var ANTRAL = ['antro', 'incisura', 'piloro'], CORPORAL = ['cuerpo', 'fundus', 'cardias'];
    var hayMi = g.mi.length > 0, miExt = g.mi.some(function (x) { return ANTRAL.indexOf(x) >= 0; }) && g.mi.some(function (x) { return CORPORAL.indexOf(x) >= 0; });
    /* nombre para el informe: lo que se marcó en ESTA región; «Gastritis» sola si no hay atrofia ni metaplasia */
    r.nombre = at && mi ? 'Gastritis con atrofia y metaplasia intestinal' : at ? 'Gastritis con atrofia' : mi ? 'Gastritis con metaplasia intestinal' : (kDueno && k !== '0' && !g.zonas ? 'Gastritis atrófica' : 'Gastritis');
    r.titulo = k === '0' ? (hayMi ? 'Gastritis con metaplasia intestinal' : 'Gastritis') : 'Atrofia gástrica Kimura-Takemoto ' + k + (hayMi ? ' y metaplasia intestinal' : '');
    var regTxt = at && mi ? 'Atrofia y metaplasia intestinal en esta región.' : at ? 'Atrofia en esta región.' : mi ? 'Metaplasia intestinal en esta región.' : '';
    var global = kDueno ? (k === '0' ? 'Sin atrofia endoscópica.' : 'Atrofia tipo ' + k + ' de Kimura-Takemoto (' + (abierta ? 'abierta, extensa' : kExt ? 'cerrada, extensa según MAPS III' : 'cerrada') + ').') + (eggim !== null ? ' EGGIM ' + eggim + '/10.' : '') : '';
    var bxTxt = bxr.length ? ' Biopsias de esta región: ' + bxr.map(function (x) { return x === 'hp' ? 'para H. pylori' : 'mucosa'; }).join(' y ') + '.' : '';
    r.tecnico = ((global + (regTxt ? ' ' + regTxt : '')).trim() || 'Gastritis.') + (hpDueno ? ' H. pylori: ' + ({ pos: 'positivo', neg: 'negativo', pend: 'test pendiente', ne: 'no evaluado' })[d.hp] + '.' : '') + (d.signos && d.signos.length ? ' Signos: ' + d.signos.join(', ') + '.' : '') + bxTxt;
    r.dx = (k === '0' ? (hayMi ? 'Gastritis con metaplasia intestinal' : 'Gastritis (a definir por histología)') : 'Gastritis crónica atrófica' + (kExt ? ' extensa' : '') + (hayMi ? ' con metaplasia intestinal' : '')) + (hayMi && miExt ? ' (antro y cuerpo)' : '');
    r.paciente = mi ? 'En esta zona el revestimiento del estómago cambió a uno parecido al del intestino (metaplasia), casi siempre por la bacteria Helicobacter pylori.'
      : at ? 'En esta zona el revestimiento del estómago está más fino de lo normal (atrofia), casi siempre por la bacteria Helicobacter pylori.'
      : k === '0' || g.zonas ? 'El estómago muestra irritación (gastritis).' : 'El revestimiento del estómago está más fino de lo normal (atrofia), casi siempre por la bacteria Helicobacter pylori.';
    var extenso = kExt || (eggim !== null && eggim >= 5) || miExt;
    r.significa = extenso ? 'Es un terreno en el que conviene hacer controles periódicos para detectar cambios a tiempo.' : 'No parecería grave; se trata la causa si la hay.';
    r.nivel = extenso ? 2 : (k === '0' && !hayMi) ? 0 : 1;
    if (d.hp === 'pos' && hpDueno) r.tratamiento.push('Erradicar H. pylori (esquema cuádruple 14 días)', 'Confirmar curación con test de aire o antígeno en materia fecal, ≥4 semanas tras el tratamiento y 2 semanas sin IBP');
    if (d.hp === 'pos' && hpDueno && reglas36(ctx.est)) { r.tratamiento.push('En la erradicación, vonoprazan 20 mg dos veces al día puede reemplazar al IBP (AGA 2024). Otra opción, si no hay alergia a la penicilina: vonoprazan 20 mg dos veces al día y amoxicilina 1 g tres veces al día, 14 días (ACG 2024)');
      r.refs.push('AGA 2024 vonoprazan', 'ACG 2024 H. pylori'); }
    if (d.hp === 'pos') r.nivel = Math.max(r.nivel, 1);
    if (d.hp === 'neg' && hpDueno && !(ctx.tipos || {}).ulcera && conTextos2412(ctx)) {
      if (!otroIBP(ctx)) {
        r.tratamiento.push('Gastritis sin síntomas: no requiere medicación por este hallazgo', 'Gastritis con dolor o ardor de estómago: IBP una vez al día, antes de comer, hasta 8 semanas; después, suspender o seguir con la dosis más baja que controle los síntomas');
        if (reglas36(ctx.est)) r.tratamiento.push('Gastritis con síntomas, si el IBP no alcanza o no se puede usar: sucralfato 1 g cuatro veces al día, una hora antes de las comidas y al acostarse, hasta 8 semanas');
        r.refs.push('BSG 2022 dispepsia funcional', 'ACG/CAG 2017 dispepsia');
      }
      r.tratamiento.push('Evitar antiinflamatorios (AINE) si es posible, el alcohol y el tabaco');
    }
    if (d.hp === 'pend' && hpDueno) r.tratamiento.push('Esperar resultado de H. pylori y erradicar si es positivo');
    var conAtrofia = k !== '0' || hayMi;
    if (extenso && famG) {
      r.seguimiento = 'Atrofia/metaplasia extensa y familiar de 1.er grado con cáncer gástrico: endoscopía de alta calidad cada 1 a 2 años (MAPS III 2025).'; r.meses = 24;
    } else if (extenso) {
      r.seguimiento = 'Atrofia/metaplasia extensa: endoscopía de alta calidad cada 3 años (MAPS III 2025).'; r.meses = 36;
    } else if (conAtrofia && fact) {
      r.seguimiento = (k !== '0' ? 'Atrofia' : 'Metaplasia intestinal') + ' limitada con factores de riesgo (familiar de 1.er grado con cáncer gástrico, metaplasia incompleta o H. pylori persistente): considerar control a los 3 años (MAPS III 2025).'; r.meses = 36; r.nivel = Math.max(r.nivel, 2);
    } else r.seguimiento = !conAtrofia ? 'Sin vigilancia endoscópica por este hallazgo.' : (k !== '0' ? 'Atrofia' : 'Metaplasia intestinal') + ' limitada sin otros factores de riesgo: no requiere vigilancia endoscópica (MAPS III 2025).';
    if (ctx.edad >= 80 && r.meses && kDueno) alerta(r, 'info', 'Con 80 años o más y sin síntomas, MAPS III sugiere no iniciar o suspender la vigilancia gástrica.');
    var syd = d.sydney, muestras = [];
    if (syd !== 'si' && conAtrofia && duenoSyd) alerta(r, 'warn', (k !== '0' ? 'Atrofia' : 'Metaplasia intestinal') + ' sin biopsias Sydney: sin ellas no se puede estadificar OLGA/OLGIM, que define la vigilancia.');
    if (syd === 'si' && duenoSyd) muestras.push('Biopsias Sydney (antro, incisura, cuerpo) para OLGA/OLGIM y H. pylori');
    if (bxr.length) muestras.push('Biopsias de mucosa gástrica, ' + segNombre(seg).toLowerCase() + ' (' + bxr.map(function (x) { return x === 'hp' ? 'H. pylori' : 'histología'; }).join(' y ') + ')');
    if (muestras.length) r.muestra = muestras.length > 1 ? muestras : muestras[0];
    if (d.hp === 'ne' && hpDueno && !g.bxHp) alerta(r, 'warn', 'H. pylori no evaluado en un paciente con gastritis: es la causa principal y se puede tratar.');
    if (d.hp === 'ne' && hpDueno && g.bxHp) alerta(r, 'warn', 'Tomaste biopsia para H. pylori pero figura «No evaluado»: marcá «Test pendiente».');
    if (at && k === '0') alerta(r, 'warn', 'Marcaste atrofia en ' + segNombre(seg).toLowerCase() + ', pero Kimura-Takemoto dice «Sin atrofia»: revisá la clasificación.');
    if ((d.signos || []).indexOf('nodular') >= 0) r.diferencial = ['Linfoma MALT gástrico'];
    r.pronostico = kExt || miExt ? 'Riesgo de cáncer gástrico aumentado respecto de la población; la erradicación y la vigilancia lo reducen.' : 'Bueno.';
    return r;
  };

  EV.polipo_g = function (d, ctx) {
    var mm = num(d.mm), pz = enPieza('polipo_g', d), r = R({ refs: ['París', 'ESGE / BSG pólipos gástricos'] });
    var tipos = { fundico: 'de glándulas fúndicas', hiper: 'hiperplásico', adenoma: 'adenomatoso', otro: 'a filiar' };
    r.titulo = (num(d.n) > 1 ? d.n + ' pólipos gástricos' : 'Pólipo gástrico') + ' ' + tipos[d.imp] + ', ' + mm + ' mm';
    r.tecnico = r.titulo + ', París ' + d.paris + '. Conducta: ' + (reglas32(ctx && ctx.est) ? ({ bx: 'biopsia', pol: 'polipectomía', emr: 'mucosectomía (EMR)', esd: 'disección submucosa (ESD)', nada: 'sin resección' })[d.res] + (pz ? ', ' + pz : '') : d.res) + '.';
    r.paciente = 'Hay ' + (num(d.n) > 1 ? 'pequeñas elevaciones' : 'una pequeña elevación') + ' (pólipo) en el estómago.';
    r.nivel = d.imp === 'adenoma' ? 2 : d.imp === 'fundico' ? 0 : 1;
    if (d.imp === 'fundico') {
      r.dx = 'Pólipos de glándulas fúndicas'; r.significa = 'Son muy frecuentes y, según lo que se sabe hoy, casi siempre benignos; a veces se relacionan con el uso prolongado de protectores gástricos.';
      r.seguimiento = 'Sin vigilancia si son esporádicos y <10 mm.';
      if (mm >= 10) alerta(r, 'warn', 'Pólipo fúndico ≥10 mm: resecar para descartar displasia.');
      if (num(d.n) >= 20) alerta(r, 'info', 'Múltiples pólipos fúndicos (≥20): considerar poliposis adenomatosa familiar si es joven; pedir colonoscopía.');
    } else if (d.imp === 'hiper') {
      r.dx = 'Pólipo hiperplásico gástrico'; r.significa = mm >= 10 ? 'Suele estar ligado a inflamación del estómago. Los de 10 mm o más pueden tener células alteradas (displasia); por eso conviene sacarlos.' : 'Suele estar ligado a inflamación del estómago; los menores de 10 mm muy rara vez tienen células alteradas.';
      r.tratamiento.push('Buscar y erradicar H. pylori (puede hacerlos desaparecer)');
      if (mm >= 10 && d.res === 'nada') alerta(r, 'warn', 'Hiperplásico ≥10 mm sin resección: los grandes pueden tener displasia, conviene resecarlos.');
      if (!reglas35(ctx && ctx.est)) r.seguimiento = 'Control según la histología y la gastritis de fondo.';
      else {
        /* plazos cotejados el 27-12-2026 (AGA 2026, BSG 2019 y BSG 2010), iguales a METRIA: un solo control, y solo en los grandes o varios */
        var cuantos = (ctx && ctx.est && ctx.est.hallazgos || []).reduce(function (n, h) { return n + (h.tipo === 'polipo_g' && h.d && h.d.imp === 'hiper' ? num(h.d.n) || 1 : 0); }, 0) || num(d.n) || 1;
        r.refs = ['París', 'AGA 2026', 'BSG 2019'];
        if (mm >= 10 && (d.res === 'nada' || d.res === 'bx')) { r.meses = 6; r.seguimiento = 'Si hay Helicobacter pylori, tratarlo primero y repetir la endoscopía a los 3 a 6 meses: si el pólipo sigue, se saca.'; }
        else if (mm >= 10 || cuantos > 1) { r.meses = 12; r.seguimiento = 'Un solo control por endoscopía al año, para ver que no haya vuelto a crecer.'; }
        else r.seguimiento = 'Por este pólipo no hace falta repetir la endoscopía, salvo que la biopsia muestre células alteradas (displasia).';
        if (d.res !== 'nada') alerta(r, 'info', 'Pólipo hiperplásico: si la biopsia informa displasia, control al año si es de bajo grado y a los 6 meses si es de alto grado (AGA 2026). Con atrofia o metaplasia, manda ese plazo.');
      }
    } else if (d.imp === 'adenoma') {
      r.dx = 'Adenoma gástrico'; r.significa = 'Es una lesión que podría transformarse con los años; por eso se busca sacarla completa.';
      r.tratamiento.push('Resección completa (EMR/ESD según tamaño)', 'Biopsias de mucosa de fondo y H. pylori');
      r.seguimiento = 'Control endoscópico al año de la resección y luego según hallazgos (ESGE).'; r.meses = 12;
      if (pz === 'en fragmentos') alerta(r, 'warn', 'Adenoma gástrico resecado en fragmentos: la patología no puede asegurar los márgenes. Revisar bien la cicatriz en el control.');
      if (d.res === 'bx' || d.res === 'nada') alerta(r, 'warn', 'Adenoma gástrico no resecado: planificar resección completa.');
    } else { r.dx = 'Pólipo gástrico a filiar'; r.significa = 'Se define con la biopsia.'; r.seguimiento = 'Según histología.'; }
    if (d.res && d.res !== 'nada') r.muestra = 'Pólipo gástrico (' + (reglas27(ctx && ctx.est) ? { bx: 'biopsia', pol: 'polipectomía', emr: 'mucosectomía (EMR)', esd: 'disección submucosa (ESD)' }[d.res] : d.res) + (pz ? ', ' + pz : '') + ')';
    return r;
  };

  EV.lesion_g = function (d, ctx, seg) {
    var r = R({ refs: ['MESDA-G', 'VS (Yao)', 'París'] });
    var sosp = d.dl === 'si' && (d.imv === 'si' || d.ims === 'si');
    r.titulo = 'Lesión superficial ' + d.paris + ' de ' + d.mm + ' mm' + (sosp ? ' sospechosa de neoplasia' : '');
    r.tecnico = 'Lesión ' + d.paris + ' de ' + d.mm + ' mm en ' + segNombre(seg).toLowerCase() + '. Línea de demarcación: ' + d.dl + '; patrón microvascular irregular: ' + d.imv + '; microsuperficial irregular: ' + d.ims + '. ' + (sosp ? 'Cumple criterios MESDA-G de cáncer temprano.' : 'No cumple criterios MESDA-G de cáncer.');
    r.nivel = sosp ? 3 : 2;
    r.dx = sosp ? 'Sospecha de neoplasia superficial (cáncer temprano / displasia de alto grado)' : 'Lesión superficial de bajo riesgo óptico';
    r.paciente = 'Se vio una zona pequeña con un aspecto distinto al resto.';
    r.significa = sosp ? 'Tiene características que hay que estudiar ya. Si se confirma, en estadio temprano suele poder sacarse por endoscopía, sin cirugía.' : 'Probablemente no sea grave, pero se confirma con biopsia.';
    r.tratamiento = sosp ? ['Biopsia dirigida (1-2 muestras, sin destruir la lesión)', 'Si se confirma: ESD en centro con experiencia (criterios de resección curativa)', 'Estadificación según histología'] : ['Biopsia dirigida'];
    r.seguimiento = sosp ? 'Presentar en ateneo; turno preferencial para tratamiento.' : 'Según biopsia.';
    if (sosp) r.meses = 1;
    if (d.ulc === 'si' && sosp) alerta(r, 'warn', 'Lesión con ulceración: reduce los criterios de resección endoscópica curativa; evaluar ecoendoscopía.');
    if (d.bx !== 'si') alerta(r, 'err', 'Lesión sospechosa sin biopsias: sin histología no hay diagnóstico.');
    else r.muestra = 'Biopsia dirigida de lesión superficial';
    r.diferencial = sosp ? ['Adenocarcinoma temprano', 'Displasia de alto grado', 'Linfoma MALT'] : ['Gastritis focal', 'Metaplasia intestinal', 'Xantoma'];
    return r;
  };

  EV.celiaca = function (d) {
    var r = R({ refs: ['ESGE/ESsCD 2019 celiaquía'] });
    r.titulo = 'Signos endoscópicos de enfermedad celíaca';
    r.tecnico = 'Duodeno con ' + (d.signos || []).join(', ') + '.';
    r.nivel = 1;
    r.dx = 'Sospecha de enfermedad celíaca (se confirma con histología y serología)';
    r.paciente = 'El duodeno muestra cambios que pueden deberse a intolerancia al gluten (celiaquía).';
    r.significa = 'Se confirma con las biopsias y un análisis de sangre. Si se confirma, se trata con dieta sin gluten.';
    r.tratamiento = ['No iniciar dieta sin gluten hasta tener la histología', 'Serología: anti-transglutaminasa IgA + IgA total'];
    r.seguimiento = 'Consulta con el resultado de las biopsias.';
    if (d.bx !== 'si') alerta(r, 'err', 'Signos de celiaquía sin biopsias: tomar al menos 4 de segunda porción y 1-2 de bulbo.');
    else r.muestra = 'Biopsias duodenales (4 de 2.ª porción + 1-2 de bulbo), Marsh';
    return r;
  };

  EV.mallory = function (d) {
    var r = R({ refs: ['ESGE 2021 HDA no variceal'] });
    r.titulo = 'Desgarro de Mallory-Weiss'; r.tecnico = 'Desgarro mucoso longitudinal en la unión gastroesofágica, sangrado: ' + d.sangrado + '.';
    r.dx = 'Síndrome de Mallory-Weiss'; r.nivel = d.sangrado === 'activo' ? 3 : 1;
    r.paciente = 'Hay un pequeño desgarro donde se une el esófago con el estómago, habitualmente por vómitos.';
    r.significa = d.sangrado === 'activo' ? 'Estaba sangrando y se trató.' : 'Suele cerrar solo en pocos días.';
    r.tratamiento = d.sangrado === 'activo' ? ['Hemostasia endoscópica (clips / ligadura)', 'IBP'] : ['IBP', 'Antieméticos si persisten los vómitos'];
    r.seguimiento = 'Sin control endoscópico si evoluciona bien.';
    return r;
  };

  EV.estenosis_e = function (d) {
    var r = R({ refs: ['BSG 2018 dilatación esofágica'] });
    var mal = d.asp === 'maligno';
    r.titulo = 'Estenosis esofágica ' + (mal ? 'de aspecto sospechoso' : 'de aspecto benigno');
    r.tecnico = r.titulo + ', ' + (d.franq === 'si' ? 'franqueable' : 'no franqueable') + ' con el equipo.' + (d.dil === 'si' ? ' Se realiza dilatación.' : '');
    r.nivel = mal ? 3 : 2; r.dx = mal ? 'Estenosis esofágica sospechosa de neoplasia' : 'Estenosis esofágica benigna (péptica, anillo, cáustica)';
    r.paciente = 'El esófago está más angosto en una zona.'; r.significa = mal ? 'Hay que estudiarla ya: biopsias y estudios por imágenes.' : 'Podría explicar la dificultad para tragar; suele tratarse con dilataciones.';
    r.tratamiento = mal ? ['Biopsias múltiples', 'TC de tórax y abdomen', 'Ateneo oncológico'] : ['Biopsias para descartar malignidad y esofagitis eosinofílica (BSG 2018)', 'Dilatación endoscópica progresiva', 'IBP si es péptica'];
    if (mal) alerta(r, 'warn', 'Estenosis de aspecto maligno: tomar biopsias para el diagnóstico (BSG 2018).');
    r.seguimiento = mal ? 'Turno preferencial con resultados.' : 'Nueva dilatación según síntomas.';
    return r;
  };

  /* --- Colon --- */
  var IMP_TXT = { hp: 'hiperplásico', ssl: 'lesión serrada sésil', adenoma: 'adenoma', tsa: 'adenoma serrado tradicional', ca: 'sospecha de cáncer' };
  var LST_RIESGO = { GH: 0.5, GNM: 10.5, NGFE: 4.9, NGPD: 31.6 };
  var LST_TXT = { GH: 'LST-G homogénea', GNM: 'LST-G nodular mixta', NGFE: 'LST-NG elevada plana', NGPD: 'LST-NG pseudodeprimida' };
  var RES_TXT = { fria: 'asa fría', caliente: 'asa caliente', pinza: 'pinza', emrb: 'mucosectomía (EMR) en bloque', emrf: 'mucosectomía (EMR) fragmentada', esd: 'disección submucosa (ESD)', bx: 'solo biopsia', no: 'no resecado' };
  var HISTO_TXT = { pend: 'pendiente', hp: 'pólipo hiperplásico', ssl: 'lesión serrada sésil sin displasia', ssld: 'lesión serrada sésil con displasia', tsa: 'adenoma serrado tradicional', at: 'adenoma tubular con displasia de bajo grado', atv: 'adenoma tubulovelloso/velloso', dag: 'adenoma con displasia de alto grado', ca: 'carcinoma' };

  function invasionProfunda(d) {
    return d.nice === '3' || d.jnet === '3' || d.kudo === 'VN' || d.imp === 'ca';
  }

  EV.polipo = function (d, ctx, seg) {
    var mm = num(d.mm), n = num(d.n) || 1, r = R({ refs: ['París', 'NICE', 'ESGE 2017/2024 polipectomía'] });
    var wasp = (d.wasp || []).length;
    r.titulo = (n > 1 ? n + ' lesiones' : 'Lesión') + ' ' + d.paris + ' de ' + mm + ' mm en ' + segNombre(seg).toLowerCase() + (num(d.dist) ? ' a ' + num(d.dist) + ' cm del margen anal' : '');
    var opt = [];
    if (d.lst && d.lst !== 'no') { opt.push(LST_TXT[d.lst]); r.refs.push('LST (Kudo)'); }
    var NICE_S = { '1': 'hiperplásico o serrado', '2': 'adenoma', '3': 'invasión profunda' };
    var JNET_S = { '1': 'hiperplásico o serrado', '2A': 'adenoma de bajo grado', '2B': 'alto grado o invasión superficial', '3': 'invasión profunda' };
    var KUDO_S = function (k) { return /^(I|II|II-O)$/.test(k) ? 'no neoplásico' : /^(IIIS|IIIL|IV)$/.test(k) ? 'adenoma' : k === 'VI' ? 'posible cáncer' : 'invasión profunda'; };
    if (d.nice) opt.push('NICE ' + d.nice + ' (' + NICE_S[d.nice] + ')');
    if (d.jnet) { opt.push('JNET ' + d.jnet + ' (' + JNET_S[d.jnet] + ')'); r.refs.push('JNET'); }
    if (d.kudo) { opt.push('Kudo ' + d.kudo.replace('IIIS', 'III-S').replace('IIIL', 'III-L').replace('VI', 'V-I').replace('VN', 'V-N') + ' (' + KUDO_S(d.kudo) + ')'); r.refs.push('Kudo'); }
    if (wasp) { opt.push('WASP ' + wasp + '/4' + (wasp >= 2 ? ' (sugiere lesión serrada)' : '')); r.refs.push('WASP'); }
    r.tecnico = r.titulo + '. ' + (opt.length ? 'Caracterización óptica: ' + opt.join(', ') + '. ' : '') + 'Impresión: ' + IMP_TXT[d.imp] + '. ' + 'Tratamiento: ' + RES_TXT[d.res] + (enPieza('polipo', d) ? ', ' + enPieza('polipo', d) : '') + (d.completa ? ' (' + ({ si: 'completa', dudosa: 'completitud dudosa', no: 'incompleta' })[d.completa] + ')' : '') + (d.recup === 'si' ? ', pieza recuperada' : d.recup === 'no' ? ', pieza no recuperada' : '') + (d.tatuaje === 'si' ? ', marcada con tinta china' : '') + '.' + (d.histo && d.histo !== 'pend' ? ' Histología: ' + HISTO_TXT[d.histo] + '.' : '');
    var h = d.histo && d.histo !== 'pend' ? d.histo : null;
    r.dx = h ? HISTO_TXT[h].charAt(0).toUpperCase() + HISTO_TXT[h].slice(1) : 'Impresión óptica: ' + IMP_TXT[d.imp] + ' (histología pendiente)';
    r.paciente = n > 1 ? 'Encontramos ' + n + ' pólipos de hasta ' + mm + ' mm.' : 'Encontramos un pólipo de ' + mm + ' mm (' + (mm < 10 ? 'pequeño' : mm < 20 ? 'mediano' : 'grande') + ').';
    var benigno = h ? (h === 'hp') : d.imp === 'hp';
    var cancer = h === 'ca' || (!h && invasionProfunda(d));
    if (cancer) {
      r.nivel = 3;
      r.significa = 'Tiene características que hacen sospechar un tumor. Hay que completar estudios y definir el tratamiento con el equipo.';
      r.tratamiento = ['Biopsias y tatuaje (3-5 cm distal, en 2-3 puntos)', 'No intentar resección fragmentada', 'TC de tórax, abdomen y pelvis; CEA; RM de pelvis si es rectal', 'Ateneo multidisciplinario'];
      if (h === 'ca') r.tratamiento = ['Revisar criterios histológicos de riesgo (invasión >1000 µm, grado, invasión linfovascular, budding, margen)', 'Ateneo: vigilancia vs cirugía oncológica'];
      r.seguimiento = 'Turno preferencial con el equipo tratante.'; r.meses = 1;
      r.pronostico = 'Depende del estadio: los tumores tempranos tienen muy alta tasa de curación.';
      r.diferencial = ['Adenocarcinoma con invasión submucosa profunda', 'Adenoma con displasia de alto grado'];
      if (fragmentada('polipo', d)) alerta(r, 'err', 'Sospecha de invasión profunda con ' + (d.res === 'emrf' ? 'EMR' : 'resección') + ' fragmentada: la pieza en fragmentos impide evaluar márgenes y profundidad. Tatuar y llevar a ateneo quirúrgico.');
      if (d.tatuaje !== 'si' && d.res !== 'fria') alerta(r, 'warn', 'Lesión sospechosa sin tatuaje: dificulta ubicarla en cirugía o en el control.');
    } else if (benigno) {
      r.nivel = 0;
      r.significa = h ? 'El análisis lo informa como un pólipo benigno que, según lo que se sabe hoy, no tendería a transformarse en cáncer.' : 'Por su aspecto parece un pólipo benigno que, según lo que se sabe hoy, no tendería a transformarse en cáncer.' + ((d.res === 'no' || d.recup === 'no') ? '' : ' Lo confirma el análisis de la muestra.');
      r.pronostico = 'Excelente.';
    } else {
      r.nivel = (mm >= 20 || h === 'dag' || h === 'atv' || h === 'ssld') ? 2 : 1;
      r.significa = (d.res === 'no' || d.res === 'bx') ? 'Parece ser el tipo de pólipo que, con los años, podría transformarse. Por eso conviene sacarlo; tu médico te va a indicar cómo.' : 'Parece ser el tipo de pólipo que, con los años, podría transformarse. Según lo que se sabe hoy, sacarlo completo reduciría mucho ese riesgo.';
      if (h && ctx && ctx.est && ((ctx.est.cierre || {}).ap || {}).llego === 'si') r.significa = r.significa.replace('Parece ser el tipo', 'El análisis mostró que es el tipo'); /* ya con el resultado cargado (27-12) */
      r.pronostico = d.completa === 'no' || d.completa === 'dudosa' ? 'Bueno si se completa la resección en el control.' : 'Excelente tras resección completa.';
    }

    /* coherencia óptica (segunda mirada) */
    if (d.nice === '1' && d.imp === 'adenoma') alerta(r, 'warn', 'NICE 1 orienta a hiperplásico/serrado pero la impresión dice adenoma. Revisar la caracterización.');
    if (d.nice === '2' && (d.imp === 'hp')) alerta(r, 'warn', 'NICE 2 orienta a adenoma pero la impresión dice hiperplásico.');
    if (wasp >= 2 && d.imp !== 'ssl' && d.imp !== 'ca') alerta(r, 'warn', 'WASP con ' + wasp + ' signos (≥2) sugiere lesión serrada sésil; la impresión registrada es ' + IMP_TXT[d.imp] + '.');
    if (d.imp === 'hp' && PROXIMAL[seg] && mm >= 10) alerta(r, 'warn', 'Hiperplásico ≥10 mm en colon proximal: alta probabilidad de que sea lesión serrada sésil. Resecar completo y tratarlo como tal.');
    if (d.imp === 'ssl' && d.moco !== 'si' && PROXIMAL[seg]) alerta(r, 'info', 'Las lesiones serradas proximales suelen tener capa de moco y bordes imprecisos: registrar el moco y marcar bordes antes de resecar ayuda a una resección completa.');
    if (d.jnet === '2B' || d.kudo === 'VI') { alerta(r, 'warn', (d.jnet === '2B' ? 'JNET 2B' : 'Kudo V-I') + ': posible displasia de alto grado o invasión superficial. Indicada resección en bloque (EMR en bloque si ≤20 mm o ESD); considerar cristal violeta.'); if (fragmentada('polipo', d)) alerta(r, 'err', 'JNET 2B / Kudo V-I resecado en fragmentos: la evaluación histológica del margen queda comprometida.'); }
    if (d.lst && d.lst !== 'no') {
      var rk = LST_RIESGO[d.lst];
      r.tecnico += ' Riesgo publicado de invasión submucosa para ' + LST_TXT[d.lst] + ': ~' + String(rk).replace('.', ',') + ' %.';
      if (d.lst === 'NGPD' && d.res !== 'esd' && !cancer) alerta(r, 'warn', 'LST-NG pseudodeprimida (riesgo de invasión ~31,6 %): se prefiere ESD para resección en bloque.');
      if (d.lst === 'GNM') alerta(r, 'info', 'LST-G nodular mixta: resecar en bloque el nódulo dominante (concentra el riesgo de invasión).');
      if (mm !== null && mm < 10) alerta(r, 'info', 'La clasificación LST se usa en lesiones ≥10 mm.');
    }
    if (d.paris === '0-IIc' && !cancer) alerta(r, 'warn', 'Componente deprimido (0-IIc): mayor riesgo de invasión submucosa; evaluar con magnificación y considerar resección en bloque.');
    /* técnica según tamaño */
    if (mm !== null && mm <= 9 && (d.res === 'caliente' || d.res === 'emrf')) alerta(r, 'info', 'Para lesiones ≤9 mm la guía ESGE recomienda asa fría (menos complicaciones).');
    if (mm !== null && mm <= 3 && d.res === 'fria') { /* ok */ }
    if (mm !== null && mm > 3 && d.res === 'pinza') alerta(r, 'warn', 'Pinza en lesión >3 mm: alta tasa de resección incompleta; se recomienda asa fría.');
    if (d.paris === '0-Ip' && mm >= 20 && d.res === 'caliente') r.tratamiento.push('Pediculado grande: considerar profilaxis mecánica del sangrado (endoloop o clips) si cabeza ≥20 mm o pedículo ≥10 mm');
    if (d.res === 'no' && !cancer) alerta(r, 'warn', 'Lesión no resecada: dejar explicado el motivo y planificar la resección.');
    if (d.recup === 'no' && d.res !== 'no' && d.res !== 'bx') alerta(r, 'info', 'Pieza no recuperada: el intervalo se calcula con la impresión óptica.');
    if (fragmentada('polipo', d) && mm >= 20) r.tratamiento.push('Control del sitio de resección a los 3-6 meses (fragmentada ≥20 mm), luego a los 12 meses');
    /* 10-19 mm: la ESGE 2020 subió el corte de 10 a 20 mm; BSG/ACPGBI/PHE 2020: control a los 2-6 meses si no se sabe si salió completa; JGES 2015 no pone tamaño. Decide el médico. */
    if (reglas32(ctx && ctx.est) && fragmentada('polipo', d) && mm >= 10 && mm < 20 && !cancer && d.completa !== 'no' && d.completa !== 'dudosa') alerta(r, 'info', 'Resección en fragmentos de 10 a 19 mm: las guías no coinciden en el control temprano. ESGE y USMSTF 2020 lo piden desde 20 mm; la británica (BSG 2020) sugiere considerarlo a los 2-6 meses si no se sabe si salió completa; la japonesa (JGES 2015), a los 6 meses. Si hay dudas, marcá ' + (reglas33(ctx.est) ? '«¿Salió completa?»: Dudosa' : '«Resección: Dudosa»') + ' y el control pasa a los 3-6 meses.');
    if ((d.completa === 'no' || d.completa === 'dudosa') && !(reglas25(ctx && ctx.est) && benigno && mm < 10)) alerta(r, 'warn', 'Resección ' + (d.completa === 'no' ? 'incompleta' : 'de completitud dudosa') + ': control del sitio a los 3-6 meses.');
    if (d.imp === 'hp' && RECTOSIGMA[seg] && mm <= 5 && d.nice === '1') r.tratamiento.push('Hiperplásico diminuto de rectosigma con NICE 1: puede dejarse sin resecar con alta confianza óptica (estrategia "diagnosticar y no resecar").');
    /* diferenciales a considerar mientras no hay histología (segunda mirada) */
    if (!h && !cancer) {
      if (d.imp === 'ssl') r.diferencial = ['Pólipo hiperplásico', 'Adenoma serrado tradicional'];
      else if (d.imp === 'hp' && PROXIMAL[seg] && mm >= 10) r.diferencial = ['Lesión serrada sésil'];
      else if (d.imp === 'adenoma' && (d.jnet === '2B' || d.kudo === 'VI' || d.paris === '0-IIc' || d.lst === 'NGPD')) r.diferencial = ['Adenoma con displasia de alto grado', 'Adenocarcinoma con invasión submucosa superficial (T1)'];
    }
    if (d.res && d.res !== 'no' && d.recup !== 'no') r.muestra = 'Pólipo ' + d.mm + ' mm, ' + segNombre(seg).toLowerCase() + ' (' + RES_TXT[d.res] + (enPieza('polipo', d) ? ', ' + enPieza('polipo', d) : '') + ')';
    if (h && d.imp && !cancer) {
      var concord = { hp: ['hp'], ssl: ['ssl', 'ssld'], adenoma: ['at', 'atv', 'dag'], tsa: ['tsa'] };
      if (concord[d.imp] && concord[d.imp].indexOf(h) < 0) alerta(r, 'info', 'La histología (' + HISTO_TXT[h] + ') no coincide con la impresión óptica (' + IMP_TXT[d.imp] + '). Prevalece la anatomía patológica; útil para auditar el diagnóstico óptico.');
    }
    return r;
  };

  EV.diverticulos = function (d, ctx, seg) {
    var r = R({ refs: ['AGA 2021 diverticulitis'] });
    r.titulo = 'Diverticulosis ' + ({ aisl: 'aislada', mod: 'moderada', mult: 'múltiple' })[d.grado] + ' en ' + segNombre(seg).toLowerCase();
    r.tecnico = r.titulo + '. Complicación: ' + d.compl + '.';
    r.nivel = d.compl === 'no' ? 0 : d.compl === 'sang' ? 3 : 2;
    r.dx = d.compl === 'no' ? 'Enfermedad diverticular no complicada' : 'Enfermedad diverticular complicada';
    r.paciente = 'Hay pequeños "bolsillos" (divertículos) en la pared del colon.';
    r.significa = d.compl === 'no' ? (reglas33(ctx && ctx.est) ? 'Son muy frecuentes con la edad. Hoy no muestran complicaciones, aunque alguna vez pueden inflamarse o sangrar.' : 'Son muy frecuentes con la edad y, en general, no son peligrosos.') : 'Uno de ellos muestra una complicación que se trata.';
    r.tratamiento = ['Dieta rica en fibra y buena hidratación', 'Actividad física'];
    r.seguimiento = 'No requiere controles endoscópicos por los divertículos.';
    if (d.compl === 'infl') alerta(r, 'info', 'Inflamación diverticular hallada en colonoscopía: confirmar que no haya diverticulitis aguda. Tras una diverticulitis, la colonoscopía se hace a las 6-8 semanas o cuando ceden los síntomas, lo que sea más tarde; antes si hay síntomas de alarma (AGA 2021).');
    return r;
  };

  var CALMA = 'Hoy no se ve inflamación: es un buen resultado. La enfermedad sigue y necesita tratamiento y controles, aunque te sientas bien.';
  EV.cu = function (d, ctx, seg) {
    var m = d.mayo, anios = num(d.anios), r = R({ refs: ['Mayo endoscópico', 'Montreal', 'ECCO / STRIDE-II'] });
    var dueno = !ctx || !ctx.dueno || ctx.dueno('ext');
    var cus = ctx && ctx.est ? (ctx.est.hallazgos || []).filter(function (x) { return x.tipo === 'cu' && x.d && x.d.mayo !== undefined && x.d.mayo !== ''; }) : [];
    var peor = cus.reduce(function (a, x) { return Math.max(a, +x.d.mayo); }, -1);
    r.titulo = 'Colitis ulcerosa ' + d.ext + ', Mayo ' + m;
    r.tecnico = dueno ? 'Colitis ulcerosa extensión ' + d.ext + ' (Montreal)' + (anios !== null ? ', ' + anios + ' años de evolución' : '') + '; subpuntaje endoscópico de Mayo ' + m + ' en ' + segNombre(seg).toLowerCase() + (cus.length > 1 ? ' (Mayo global, del segmento más afectado: ' + peor + ')' : '') + '.'
      : 'Colitis ulcerosa: subpuntaje endoscópico de Mayo ' + m + ' en ' + segNombre(seg).toLowerCase() + '.';
    r.nivel = m === '0' ? 0 : m === '1' ? 1 : m === '2' ? 2 : 3;
    var cron = reglas33(ctx && ctx.est); if (cron) r.grupo = Math.max(2, r.nivel); /* enfermedad crónica: el color dice la actividad de ese tramo; la explicación va siempre en «Requiere tratamiento o control» */
    /* diagnóstico, tratamiento y control salen del Mayo global (el del segmento más afectado), iguales en todos los segmentos */
    m = peor >= 0 ? String(peor) : m;
    r.dx = m === '0' ? 'Colitis ulcerosa en remisión endoscópica' : 'Colitis ulcerosa activa ' + ({ '1': 'leve', '2': 'moderada', '3': 'grave' })[m];
    var INT = { '0': 'sin inflamación', '1': 'inflamación leve', '2': 'inflamación moderada', '3': 'inflamación intensa' };
    if (cus.length > 1) {
      /* varios segmentos: el paciente lee cuánto en cada uno, en el orden del recorrido (mismo color que su número en el dibujo) */
      var ix = {}; (SEG[(ctx.est && ctx.est.tipo) || 'vcc'] || []).forEach(function (s, i) { ix[s.id] = i; });
      var ls = cus.slice().sort(function (a, b) { return (ix[a.seg] || 0) - (ix[b.seg] || 0); }).map(function (x) { return 'en ' + (x.seg === 'recto' ? 'el recto' : 'el ' + segNombre(x.seg).replace(/ \(.*\)/, '').toLowerCase()) + ', ' + INT[x.d.mayo]; });
      r.paciente = 'Colitis ulcerosa: ' + ls.join('; ') + '.';
      r.pacGlobal = true;
    } else r.paciente = 'La colitis ulcerosa ' + (m === '0' ? (cron ? 'está tranquila.' : 'está tranquila: la mucosa curó.') : 'muestra inflamación ' + ({ '1': 'leve', '2': 'moderada', '3': 'intensa' })[m] + '.');
    r.significa = m === '0' ? (cron ? CALMA : 'Es el objetivo del tratamiento; se mantiene igual.') : 'Conviene ajustar el tratamiento para lograr que la mucosa cure.';
    r.tratamiento = m === '0' ? ['Mantener tratamiento actual'] : m === '1' ? ['Optimizar mesalazina (oral + tópica)'] : ['Escalar tratamiento (corticoides, inmunomoduladores o biológicos según historia)'];
    if (m === '3') r.tratamiento.push('Evaluar internación si hay criterios de colitis grave (Truelove-Witts)');
    if (d.ext !== 'E1' && anios !== null && anios >= 8) {
      /* ECCO 2017, enunciado 8G: riesgo alto 1 año (colitis extensa con inflamación activa grave, CEP, estenosis o displasia en los últimos 5 años);
         intermedio 2-3 años (colitis extensa con inflamación activa leve o moderada, pseudopólipos, familiar de 1.er grado con CCR a los 50 años o más);
         sin esos factores, 5 años. La extensión es la del cuadro y la actividad, la del segmento más afectado (Mayo global). */
      var ext3 = d.ext === 'E3';
      if (ext3 && m === '3') { r.seguimiento = 'Vigilancia de displasia con cromoendoscopia (virtual o con colorante) al año: colitis extensa con inflamación activa grave (ECCO 2017, riesgo alto).'; r.meses = 12; }
      else if (ext3 && m !== '0') { r.seguimiento = 'Vigilancia de displasia con cromoendoscopia (virtual o con colorante) a los 2-3 años: colitis extensa con inflamación activa ' + (m === '1' ? 'leve' : 'moderada') + ' (ECCO 2017, riesgo intermedio).'; r.meses = 24; }
      else { r.seguimiento = 'Vigilancia de displasia con cromoendoscopia (virtual o con colorante) a los 5 años: ' + (ext3 ? 'colitis extensa sin inflamación activa' : 'colitis que no es extensa') + ', sin otros factores de riesgo (ECCO 2017).'; r.meses = 60; }
      alerta(r, 'info', 'El intervalo de vigilancia es al año si hay colangitis esclerosante primaria, estenosis o displasia en los últimos 5 años, y a los 2-3 años si hay pseudopólipos o un familiar de primer grado con cáncer colorrectal a los 50 años o más (ECCO 2017).');
    } else if (d.ext !== 'E1') r.seguimiento = 'Iniciar vigilancia de displasia a los 8 años del comienzo de los síntomas (ECCO).';
    else r.seguimiento = 'Proctitis: no requiere vigilancia de displasia adicional.';
    if (m !== '0' && anios >= 8) alerta(r, 'info', 'La vigilancia de displasia rinde mejor con la enfermedad en remisión; si está activa, repetir al lograr remisión.');
    if (d.bx === 'si') r.muestra = 'Biopsias de ' + segNombre(seg).toLowerCase() + ' (actividad / displasia)';
    return r;
  };

  EV.crohn = function (d, ctx, seg) {
    var r = R({ refs: ['Rutgeerts', 'ECCO / STRIDE-II'] });
    var post = d.post === 'postop';
    var dueno = !ctx || !ctx.dueno || ctx.dueno('post');
    var ULC = { no: 'sin úlceras', aft: 'úlceras aftoides', gr: 'úlceras grandes / profundas' }, EST = { no: 'sin estenosis', franq: 'estenosis franqueable', nofranq: 'estenosis no franqueable' };
    r.titulo = 'Enfermedad de Crohn' + (post ? ' posquirúrgica' + (d.rut ? ', Rutgeerts ' + d.rut : '') : '');
    r.tecnico = (dueno ? r.titulo + '. En ' : 'Enfermedad de Crohn en ') + segNombre(seg).toLowerCase() + ': ' + (ULC[d.ulc] || d.ulc) + ', ' + (EST[d.est] || d.est) + '.';
    var rec = post && ['i2b', 'i3', 'i4'].indexOf(d.rut) >= 0;
    r.nivel = d.est === 'nofranq' || d.rut === 'i4' ? 3 : (rec || d.ulc === 'gr') ? 2 : d.ulc === 'no' ? 0 : 1;
    r.dx = post ? (rec ? 'Recurrencia endoscópica posquirúrgica' : 'Sin recurrencia endoscópica significativa') : 'Enfermedad de Crohn ' + (d.ulc === 'no' ? 'sin actividad ulcerosa' : 'activa');
    r.paciente = 'La enfermedad de Crohn ' + (r.nivel === 0 ? 'no muestra actividad en lo que se vio.' : 'muestra inflamación activa.');
    var cron = reglas33(ctx && ctx.est); if (cron) r.grupo = Math.max(2, r.nivel);
    r.significa = r.nivel === 0 ? (cron ? CALMA : 'Es un buen resultado.') : 'Conviene ajustar el tratamiento con su gastroenterólogo.';
    r.tratamiento = rec || d.ulc === 'gr' ? ['Intensificar tratamiento (biológico / inmunomodulador)'] : ['Mantener tratamiento'];
    if (post && d.rut === 'i2a') alerta(r, 'info', 'i2a (lesiones limitadas a la anastomosis) tiene significado pronóstico discutido; decidir según factores de riesgo.');
    if (post && !d.rut && dueno) alerta(r, 'warn', 'Crohn posquirúrgico sin puntaje de Rutgeerts: es el que define la conducta.');
    if (d.est === 'nofranq') r.tratamiento.push('Entero-RM para evaluar la estenosis', 'Considerar dilatación con balón o cirugía');
    r.seguimiento = post ? 'Ileocolonoscopía a los 6-12 meses tras cambios de tratamiento.' : 'Reevaluar según respuesta al tratamiento.';
    r.meses = post ? 12 : null;
    return r;
  };

  EV.hemorroides = function (d) {
    var g = d.gol, r = R({ refs: ['Goligher'] });
    r.titulo = 'Hemorroides internas grado ' + g; r.tecnico = 'Hemorroides internas grado ' + g + ' de Goligher en retrovisión.';
    r.nivel = g === 'I' || g === 'II' ? 0 : 1; r.dx = 'Enfermedad hemorroidal';
    r.paciente = 'Hay hemorroides (venas dilatadas) en la salida del recto.';
    r.significa = 'Son frecuentes y pueden explicar sangrado rojo al evacuar, pero el sangrado igual siempre se consulta.';
    r.tratamiento = g === 'I' || g === 'II' ? ['Fibra, agua y evitar el esfuerzo evacuatorio', 'Ligadura elástica si sangran'] : g === 'III' ? ['Ligadura elástica o cirugía según síntomas'] : ['Consulta con coloproctología para cirugía'];
    r.seguimiento = 'Sin control endoscópico.';
    return r;
  };

  EV.masa = function (d, ctx, seg) {
    var r = R({ refs: ['ESGE / NCCN cáncer colorrectal'] });
    r.titulo = 'Lesión tumoral en ' + segNombre(seg).toLowerCase() + (d.dist ? ' a ' + d.dist + ' cm del margen anal' : '');
    r.tecnico = 'Lesión vegetante que compromete ' + d.circ + ' de la circunferencia, ' + (d.franq === 'si' ? 'franqueable' : 'no franqueable') + '. Biopsias: ' + d.bx + '. Tatuaje: ' + d.tatuaje + '.';
    r.nivel = 3; r.dx = 'Lesión sospechosa de neoplasia colorrectal (confirmar por histología)';
    r.paciente = 'Encontramos una lesión que puede ser un tumor. Se tomaron muestras para saber exactamente qué es.';
    r.significa = 'Es importante completar los estudios rápido. Hoy muchos tumores de colon pueden curarse con el tratamiento adecuado.';
    r.tratamiento = ['TC de tórax, abdomen y pelvis', 'CEA', seg === 'recto' ? 'RM de pelvis de alta resolución para estadificar' : 'Estadificación', 'Ateneo multidisciplinario'];
    r.seguimiento = 'Turno preferencial con oncología y cirugía.'; r.meses = 1;
    r.pronostico = 'Depende del estadio (lo define la estadificación).';
    if (d.bx !== 'si') alerta(r, 'err', 'Lesión tumoral sin biopsias.'); else r.muestra = 'Biopsias de lesión tumoral, ' + segNombre(seg).toLowerCase();
    if (d.tatuaje !== 'si' && seg !== 'recto' && seg !== 'ciego') alerta(r, 'warn', 'Sin tatuaje: marcar 3-5 cm distal a la lesión facilita la cirugía laparoscópica.');
    if (d.franq === 'no') alerta(r, 'warn', 'Lesión no franqueable: el colon proximal quedó sin ver. Completar con colonografía por TC antes de la cirugía o colonoscopía completa dentro de los 3-6 meses posteriores.');
    return r;
  };

  EV.gave = function (d, ctx) {
    var r = R({ refs: ['GAVE'] }), PAT = { estriado: 'patrón estriado («estómago en sandía»)', difuso: 'patrón difuso (en panal)', nodular: 'patrón nodular' }, TR = { apc: 'argón plasma', lig: 'ligadura con bandas', rfa: 'radiofrecuencia' };
    var sangra = d.sangrado === 'anemia' || d.sangrado === 'activo';
    r.titulo = 'Ectasia vascular antral (GAVE), ' + PAT[d.patron];
    r.tecnico = 'Ectasia vascular gástrica antral, ' + PAT[d.patron] + '. Sangrado: ' + ({ no: 'no', anemia: 'anemia o sangrado lento', activo: 'activo' })[d.sangrado] + '.' + (TR[d.trat] ? ' Se trata con ' + TR[d.trat] + '.' : '') + (d.bx === 'si' ? ' Se toman biopsias.' : '');
    r.dx = 'Ectasia vascular gástrica antral (GAVE)';
    r.nivel = d.sangrado === 'activo' ? 3 : d.sangrado === 'anemia' ? 2 : 1;
    r.paciente = 'En la parte final del estómago hay vasos sanguíneos chiquitos dilatados (se lo llama «estómago en sandía»).';
    r.significa = 'Pueden sangrar de a poco y dar anemia. Si pasa, se tratan con la cámara.';
    r.tratamiento = sangra ? ['Tratamiento endoscópico: argón plasma (APC) de primera elección; alternativas: ligadura con bandas o radiofrecuencia', 'Hierro (oral o endovenoso) y control de hemoglobina'] : ['Sin tratamiento endoscópico si no hay anemia ni sangrado', 'Control de hemoglobina'];
    if (sangra && TR[d.trat]) { r.seguimiento = 'Nuevas sesiones cada 4 a 6 semanas hasta controlar la anemia.'; r.meses = 1; }
    else r.seguimiento = 'Control de hemoglobina; nueva endoscopía si aparece anemia o sangrado.';
    r.pronostico = 'Suele necesitar varias sesiones; puede volver a aparecer.';
    if (sangra && !TR[d.trat]) alerta(r, 'warn', 'GAVE con anemia o sangrado sin tratamiento endoscópico registrado: si no se trató, dejarlo explicado.');
    if (d.contexto === 'cirrosis') alerta(r, 'info', 'Con cirrosis: diferenciar de la gastropatía hipertensiva portal (predomina en fondo y cuerpo, en mosaico). El GAVE no mejora con betabloqueantes ni con TIPS.');
    if (d.patron === 'nodular' && d.bx !== 'si') alerta(r, 'info', 'Patrón nodular: las biopsias ayudan a confirmarlo y a descartar otras lesiones.');
    r.diferencial = ['Gastropatía hipertensiva portal', 'Gastritis erosiva'];
    if (d.bx === 'si' && reglas27(ctx && ctx.est)) r.muestra = 'Biopsias de ectasia vascular antral (GAVE)';
    return r;
  };

  EV.angio = function (d, ctx, seg) {
    var r = R({ refs: [] });
    r.titulo = (num(d.n) > 1 ? d.n + ' angiodisplasias' : 'Angiodisplasia') + ' en ' + segNombre(seg).toLowerCase();
    r.tecnico = r.titulo + '. Sangrado: ' + d.sangrado + (d.apc === 'si' ? '. Tratadas con argón plasma.' : '.');
    r.nivel = d.sangrado === 'si' ? 2 : 1; r.dx = 'Angiodisplasia';
    r.paciente = 'Hay pequeños vasos sanguíneos dilatados en la pared.';
    r.significa = 'Pueden causar sangrados lentos y anemia; si sangran se queman con argón.';
    r.tratamiento = d.sangrado === 'si' ? ['Argón plasma', 'Hierro y control de hemoglobina'] : ['Tratar solo si hay anemia o sangrado'];
    if (d.sangrado === 'si' && d.apc !== 'si') alerta(r, 'warn', 'Angiodisplasia sangrante sin tratamiento registrado.');
    r.seguimiento = 'Control de hemoglobina.';
    return r;
  };

  EV.otro = function (d, ctx, seg) {
    var r = R({ refs: [] });
    r.titulo = d.txt || 'Hallazgo'; r.tecnico = (d.txt || '') + ' (' + segNombre(seg).toLowerCase() + ').';
    r.nivel = +d.nivel || 0; r.dx = d.txt || '';
    r.paciente = 'Se describió: ' + (d.txt || '') + '.'; r.significa = 'Tu médico te va a explicar este hallazgo.';
    alerta(r, 'info', 'Hallazgo de texto libre: el motor no lo puede interpretar. Si existe una clasificación, preferir el formulario estructurado.');
    return r;
  };

  Object.keys(SIMPLES).forEach(function (k) {
    var x = SIMPLES[k];
    EV[k] = function (d, ctx, seg) {
      var r = R({ titulo: NUEVOS[k] ? x.n.replace(/ \(.*\)$/, '') + ', ' + segNombre(seg).toLowerCase().replace(/ \(.*\)$/, '') : x.n + ' (' + segNombre(seg).toLowerCase() + ')', tecnico: x.tec, dx: x.dx, nivel: x.nivel, paciente: x.pac, significa: x.sig, tratamiento: x.tto.slice(), refs: (x.refs || []).slice(), seguimiento: x.seg || (x.nivel ? 'Según evolución y estudios complementarios.' : 'Sin control por este hallazgo.') });
      if (x.alerta) alerta(r, 'info', x.alerta);
      if (x.f) x.f(r, d, seg);
      if (d.nota) r.tecnico += ' ' + d.nota + '.';
      return r;
    };
  });

  EV.parche_g = function (d, ctx, seg) {
    var r = R({ refs: ['BSG/AUGIS 2017 calidad en endoscopía alta', 'ESGE 2020 hallazgos sin vigilancia'] }), mm = num(d.mm), ir = d.irreg === 'si';
    r.titulo = 'Parche gástrico en esófago superior'; r.nombre = 'Parche gástrico (mucosa gástrica ectópica)';
    r.tecnico = 'Parche de mucosa gástrica ectópica en esófago superior' + (mm ? ', de ' + String(mm).replace('.', ',') + ' mm' : '') + (ir ? ', con una zona irregular (nódulo, úlcera, depresión o patrón irregular).' : ': área rosada salmón, plana, de bordes netos, sin zonas irregulares.');
    r.dx = 'Parche gástrico (mucosa gástrica ectópica)' + (ir ? ' con zona irregular, a definir por histología' : '');
    r.nivel = ir ? 2 : 0;
    r.paciente = 'En la parte alta del esófago hay una pequeña zona con mucosa igual a la del estómago.';
    r.significa = ir ? 'Suele ser algo de nacimiento' + (reglas33(ctx && ctx.est) ? '' : ' y sin importancia') + ', pero una parte se ve distinta y conviene analizarla.' : 'Es algo de nacimiento, frecuente, y casi nunca da problemas.';
    r.seguimiento = ir ? (d.bxg === 'si' ? 'Según el resultado de la biopsia.' : 'Biopsia dirigida a la zona irregular.') : 'Sin control endoscópico (ESGE 2020).';
    if (ir && d.bxg !== 'si') alerta(r, 'warn', 'Parche gástrico con zona irregular sin biopsia: tomar biopsias dirigidas a esa zona.');
    if (!ir && d.bxg === 'si') alerta(r, 'info', 'Parche gástrico típico: no se biopsia de rutina (BSG/AUGIS 2017). Si la tomaste por otro motivo, está bien: la muestra ya figura en la orden.');
    if (!((ctx && ctx.est && ctx.est.fotos) || []).length) alerta(r, 'info', 'Parche gástrico: conviene dejar una foto (BSG/AUGIS 2017).');
    return r;
  };

  EV.bx_normal = function (d, ctx, seg) {
    var n = num(d.bxgn), sg = segNombre(seg).toLowerCase(), M = { micro: 'colitis microscópica', celiaca: 'enfermedad celíaca', eoe: 'esofagitis eosinofílica', hp: 'H. pylori y gastritis', eii: 'enfermedad inflamatoria intestinal', displasia: 'displasia', otro: 'otro motivo: ' + String(d.motivoTxt || '').trim() }[d.motivo];
    var r = R({ titulo: 'Mucosa de aspecto normal, con biopsias (' + sg + ')', nombre: 'Mucosa de aspecto normal, con biopsias' });
    r.tecnico = 'Mucosa de aspecto normal en ' + sg + '. Se toman biopsias' + (n ? ' (' + n + ')' : '') + (d.motivo === 'otro' ? '.' : ' para descartar ' + M + '.');
    r.dx = 'Mucosa de aspecto normal, con biopsias'; r.muestra = 'Biopsias de mucosa de aspecto normal, ' + sg + (n ? ' (' + n + ')' : '') + ' · ' + (d.motivo === 'otro' ? M : 'descartar ' + M);
    r.paciente = 'La zona se ve normal. Se tomaron muestras para mirarlas con el microscopio.'; r.significa = 'Hay cosas que solo se ven con el microscopio: el resultado completa el estudio.';
    r.seguimiento = 'Según el resultado de las biopsias.';
    return r;
  };

  EV.anastomosis = (function (base) {
    return function (d, ctx, seg) {
      var r = base(d, ctx, seg);
      if (!d.motivo) return r; /* informe viejo: queda el aviso general */
      r.alertas = [];
      r.tecnico = r.tecnico.replace('permeable,', 'permeable (cirugía ' + (d.motivo === 'ca' ? 'por cáncer colorrectal' : 'por otra causa') + '),');
      if (d.motivo === 'ca') r.seguimiento = '';
      return r;
    };
  })(EV.anastomosis);

  /* Un pólipo que hay que sacar y no se sacó («resecar») o que quedó incompleto («sitio»). Las tablas de vigilancia
     valen solo con todas las lesiones neoplásicas resecadas por completo (ESGE 2020, USMSTF 2020). */
  function polipoPendiente(d) {
    var mm = num(d.mm) || 0, h = d.histo && d.histo !== 'pend' ? d.histo : null, hp = h ? h === 'hp' : d.imp === 'hp';
    if (hp && mm < 10) return null;
    if (d.res === 'no' || (d.res === 'bx' && d.completa !== 'si')) return 'resecar';
    if (d.completa === 'no' || d.completa === 'dudosa') return 'sitio';
    return null;
  }

  /* Situaciones del paciente que acortan el plazo, haya o no pólipos: síndrome hereditario y cirugía por cáncer */
  var RE_HERED = /lynch|hnpcc|mlh1|msh2|msh6|pms2|poliposis(?! nas)|\bpaf\b|\bfap\b|mutyh/i;
  function pistaHereditaria(est) {
    if (!est || est.tipo !== 'vcc' || !reglas25(est)) return null;
    var p = est.paciente || {}, t = (p.antecedentes || '') + ' ' + (p.indicacion || ''), m = t.match(RE_HERED);
    return !m ? null : /poliposis|paf|fap|mutyh/i.test(m[0]) ? 'polip' : 'lynch';
  }
  function condicionesColon(est) {
    var l = [], p = est.paciente || {}, her = p.hered || pistaHereditaria(est);
    if (!reglas25(est)) return l;
    if (her === 'lynch') l.push({ hered: her, meses: 24, texto: 'Síndrome de Lynch: colonoscopía de alta calidad cada 2 años.', motivo: 'Síndrome de Lynch (ESGE 2019)' });
    if (her === 'polip') l.push({ hered: her, meses: 12, texto: 'Poliposis: colonoscopía cada 1 a 2 años, según la cantidad de pólipos.', motivo: 'Poliposis adenomatosa familiar o asociada a MUTYH (ESGE 2019)' });
    (est.hallazgos || []).forEach(function (h) {
      var d = h.d || {}; if (h.tipo !== 'anastomosis' || d.motivo !== 'ca' || faltantes(h, est).length) return;
      var MOT = 'Seguimiento de la cirugía por cáncer colorrectal: al año, a los 4 y a los 9 años; después cada 5 (USMSTF 2016, ESGE/ESDO 2019)';
      if (d.ctrl === '0') l.push({ meses: Math.max(1, Math.min(12, Math.round(12 - (num(d.mesesq) || 0)))), texto: 'Colonoscopía de control al cumplirse un año de la cirugía.', motivo: MOT });
      else if (d.ctrl === '1') l.push({ meses: 36, texto: 'Colonoscopía de control a los 3 años de esta (4 años de la cirugía).', motivo: MOT });
      else l.push({ meses: 60, texto: 'Colonoscopía de control a los 5 años de esta.', motivo: MOT });
    });
    return l.sort(function (a, b) { return a.meses - b.meses; });
  }

  /* ---------- Vigilancia colorrectal (ESGE 2020 / USMSTF 2020) ---------- */
  /* colitis ulcerosa o Crohn sin plazo fijo: qué se le dice al paciente y al médico. La vigilancia de displasia empieza a los 8 años del comienzo de los síntomas si la colitis pasa del recto (ECCO 2017). */
  function controlEii(est, falt) {
    var l = (est.hallazgos || []).filter(function (h) { return (h.tipo === 'cu' || h.tipo === 'crohn') && !falt(h, est).length; });
    if (!l.length) return null;
    var out = { falta: null, ini: '', medico: '' }, cu = l.filter(function (h) { return h.tipo === 'cu'; });
    if (!cu.length) return out;
    var ex = est.hallazgos.filter(function (h) { return h.id === duenoCampo(est, 'ext', 'cu'); })[0], an = est.hallazgos.filter(function (h) { return h.id === duenoCampo(est, 'anios', 'cu'); })[0];
    ex = ex && ex.d.ext; an = an ? num(an.d.anios) : null;
    if (ex !== 'E2' && ex !== 'E3') return out;
    if (an === null) { out.ini = 'Las colonoscopías de vigilancia empiezan a los 8 años del comienzo de los síntomas: preguntale a tu médico cuándo te toca.'; out.medico = 'Vigilancia de displasia desde los 8 años del comienzo de los síntomas (ECCO 2017). Falta cargar los años de enfermedad.'; return out; }
    if (an >= 8) return out;
    out.falta = Math.ceil(8 - an);
    var y = parseInt(String((est.paciente || {}).fecha || ''), 10);
    if (y > 1900) { out.ini = 'En ' + (y + out.falta) + ' se cumplen 8 años del comienzo de los síntomas: desde entonces se hacen colonoscopías de vigilancia.'; out.medico = 'Vigilancia de displasia desde ' + (y + out.falta) + ', a los 8 años del comienzo de los síntomas (ECCO 2017).'; }
    return out;
  }
  function vigilanciaColon(polipos, guia, ctx) {
    var adenomas = 0, adGrande = false, adAvanz = false, ssl = 0, sslGrande = false, sslDisp = false, tsa = false, hpGrande = false, fragm20 = false, carcinoma = false, provisorio = false, n = 0;
    polipos.forEach(function (p) {
      var d = p.d, mm = num(d.mm) || 0, cant = num(d.n) || 1;
      var h = d.histo && d.histo !== 'pend' ? d.histo : null;
      if (!h) provisorio = true;
      var cls = h || (invasionProfunda(d) ? 'ca' : ({ hp: 'hp', ssl: 'ssl', adenoma: 'at', tsa: 'tsa', ca: 'ca' })[d.imp]);
      n += cant;
      if (fragmentada('polipo', d) && mm >= 20) fragm20 = true;
      if (cls === 'ca') carcinoma = true;
      else if (cls === 'at' || cls === 'atv' || cls === 'dag') { adenomas += cant; if (mm >= 10) adGrande = true; if (cls !== 'at') adAvanz = true; }
      else if (cls === 'ssl' || cls === 'ssld') { ssl += cant; if (mm >= 10) sslGrande = true; if (cls === 'ssld') sslDisp = true; }
      else if (cls === 'tsa') tsa = true;
      else if (cls === 'hp' && mm >= 10) hpGrande = true;
    });
    var out = { meses: null, texto: '', motivo: '', provisorio: provisorio, alertas: [] };
    if (carcinoma) { out.texto = 'Definido por el equipo oncológico (no aplica la tabla de vigilancia de pólipos).'; out.motivo = 'carcinoma'; return out; }
    var rastreo = ctx.rastreoMeses || 120, rastreoTxt = rastreo === 120 ? 'a los 10 años' : 'a los ' + (rastreo / 12) + ' años (criterio de la Unidad; la guía indica 10)';
    if (adenomas >= 10) out.alertas.push('10 o más adenomas: asesoramiento genético (descartar poliposis).');
    if (reglas25(ctx.est)) {
      var pend = polipos.map(function (p) { return polipoPendiente(p.d); });
      if (pend.indexOf('resecar') >= 0) {
        out.meses = 3; out.sitio = true; out.que = 'Colonoscopía para sacar el pólipo pendiente';
        out.provisorio = polipos.some(function (p, i) { return pend[i] === 'resecar' && p.d.res === 'bx' && !(p.d.histo && p.d.histo !== 'pend'); }); /* sin muestra no hay patología que esperar */
        out.texto = 'Programar la colonoscopía para sacar el pólipo que quedó, dentro de los 3 meses. El plazo de los controles se cuenta recién después de sacarlo.';
        out.motivo = 'Pólipo sin resecar: las tablas de vigilancia valen con todas las lesiones resecadas (ESGE 2020)'; return out;
      }
      if (pend.indexOf('sitio') >= 0) {
        out.meses = 6; out.sitio = true; out.que = 'Colonoscopía de control del sitio de resección';
        out.texto = 'Control del lugar donde se sacó el pólipo a los 3-6 meses, porque puede no haber salido completo. El plazo de los controles se cuenta recién después.';
        out.motivo = 'Resección incompleta o dudosa: las tablas de vigilancia valen con resección completa (ESGE 2020)'; return out;
      }
      if (fragm20) out.sitio = true;
    }
    if (fragm20) { out.meses = 6; out.texto = 'Control del sitio de resección fragmentada a los ' + (guia === 'esge' ? '3-6' : '6') + ' meses; luego control a los 12 meses de ese estudio.'; out.motivo = 'Resección fragmentada ≥20 mm'; return out; }
    if (guia === 'esge') {
      var alto = adGrande || adenomas >= 5 || sslGrande || sslDisp || tsa || hpGrande || polipos.some(function (p) { return p.d.histo === 'dag'; });
      if (adenomas >= 10) { out.meses = 12; out.texto = 'Colonoscopía al año (10 o más adenomas) y asesoramiento genético.'; out.motivo = reglas25(ctx.est) ? '10 o más adenomas: la ESGE 2020 pide consulta genética; el control al año es el de la USMSTF 2020 (más de 10)' : 'ESGE 2020: ≥10 adenomas'; }
      else if (alto) { out.meses = 36; out.texto = 'Colonoscopía de vigilancia a los 3 años. Si ese control es normal, la siguiente a los 5 años.'; out.motivo = 'Alto riesgo ESGE 2020 (adenoma ≥10 mm o con displasia de alto grado, ≥5 adenomas, o pólipo serrado —incluido hiperplásico— ≥10 mm o con displasia)'; }
      else if (n > 0) { out.meses = 120; out.meses = rastreo; out.texto = 'Sin vigilancia especial: volver al rastreo (sangre oculta inmunológica) o nueva colonoscopía ' + rastreoTxt + '.'; out.motivo = 'Bajo riesgo ESGE 2020 (1-4 adenomas <10 mm con bajo grado, o serrados <10 mm sin displasia)'; }
      else { out.meses = rastreo; out.texto = 'Colonoscopía completa sin pólipos: nueva colonoscopía de rastreo ' + rastreoTxt + '.'; out.motivo = 'Sin pólipos'; }
      out.sinPolipos = !n;
    } else {
      var cand = [];
      if (adenomas > 10) cand.push([12, '>10 adenomas', '1 año']);
      if (adenomas >= 5) cand.push([36, '5-10 adenomas']);
      if (adGrande || adAvanz) cand.push([36, 'Adenoma ≥10 mm, velloso o con displasia de alto grado']);
      if (sslGrande || sslDisp || tsa) cand.push([36, 'Lesión serrada ≥10 mm, con displasia o serrado tradicional']);
      if (ssl >= 5) cand.push([36, '5-10 lesiones serradas <10 mm']);
      if (adenomas >= 3 && adenomas <= 4) cand.push([36, '3-4 adenomas <10 mm (3-5 años)', '3-5 años']);
      if (ssl >= 3 && ssl <= 4) cand.push([36, '3-4 lesiones serradas <10 mm (3-5 años)', '3-5 años']);
      if (hpGrande) cand.push([36, 'Hiperplásico ≥10 mm (3-5 años)', '3-5 años']);
      if (ssl >= 1 && ssl <= 2) cand.push([60, '1-2 lesiones serradas <10 mm (5-10 años)', '5-10 años']);
      if (adenomas >= 1 && adenomas <= 2) cand.push([84, '1-2 adenomas tubulares <10 mm (7-10 años)', '7-10 años']);
      if (!cand.length) cand.push([rastreo, (n ? 'Solo hiperplásicos <10 mm' : 'Colonoscopía normal') + (rastreo !== 120 ? ' · criterio del consultorio' : ''), (rastreo / 12) + ' años']);
      cand.sort(function (a, b) { return a[0] - b[0]; });
      var c = cand[0]; out.sinPolipos = !n && reglas25(ctx.est);
      out.meses = c[0]; out.motivo = c[1] + ' (USMSTF 2020)';
      out.texto = 'Próxima colonoscopía en ' + (c[2] || (c[0] / 12) + ' año' + (c[0] > 12 ? 's' : '')) + '.';
    }
    if (ctx.edad >= 80 && out.meses) out.alertas.push('Paciente de ' + ctx.edad + ' años: ESGE sugiere terminar la vigilancia a los 80 años (USMSTF: individualizar entre 75 y 85).');
    if (ctx.famCCR === 'si' && out.meses && (out.meses > 60 || (out.sinPolipos && out.meses === 60 && reglas25(ctx.est)))) { out.sinPolipos = false; out.meses = 60; out.texto = 'Antecedente familiar de primer grado de cáncer colorrectal: colonoscopía cada 5 años (según edad del familiar).'; out.motivo += ' · ajustado por antecedente familiar'; }
    return out;
  }

  /* ---------- Equipo Fujifilm: BLI/LCI solo con endoscopios serie 700 (ficha EP-6000) ---------- */
  function equipoAviso(est, a) {
    var p = est.paciente || {}, tec = p.tec || [];
    if ((p.equipo === 'c600' || p.equipo === 'g600') && (tec.indexOf('bli') >= 0 || tec.indexOf('blib') >= 0 || tec.indexOf('lci') >= 0)) a.push({ tipo: 'warn', txt: 'Con el procesador EP-6000, BLI y LCI funcionan con endoscopios serie 700/800 y con los 600 EG-600WR y EC-600WL; los demás 600/500 solo tienen FICE. Revisar equipo o tecnología.' });
  }

  /* ---------- Calidad del estudio ---------- */
  function calidad(est) {
    var q = est.calidad || {}, a = [], ok = [];
    if (est.tipo === 'vcc') {
      var b = q.boston || {}, bd = num(b.d), bt = num(b.t), bi = num(b.i);
      var tot = (bd !== null && bt !== null && bi !== null) ? bd + bt + bi : null;
      var adecuada = tot !== null && tot >= 6 && bd >= 2 && bt >= 2 && bi >= 2;
      if (tot === null) a.push({ tipo: 'err', txt: 'Falta la escala de Boston por segmento.' });
      else if (!adecuada) a.push({ tipo: 'err', txt: 'Preparación inadecuada (Boston ' + tot + '/9; se requiere ≥6 y cada segmento ≥2): repetir la colonoscopía dentro del año. Los intervalos de vigilancia no son válidos.' });
      else ok.push('Boston ' + tot + '/9, adecuada');
      if (q.ciego !== 'si') a.push({ tipo: 'err', txt: 'Ciego no alcanzado o no documentado: estudio incompleto. Completar con nueva colonoscopía o colonografía por TC.' });
      else ok.push('Intubación cecal documentada');
      var ret = num(q.retirada);
      if (ret === null) a.push({ tipo: 'warn', txt: 'Falta el tiempo de retirada.' });
      else if (ret < 6) a.push({ tipo: 'warn', txt: 'Tiempo de retirada ' + ret + ' min: el indicador de calidad es ≥6 min (ESGE).' });
      else ok.push('Retirada ' + ret + ' min');
      if (q.retro !== 'si') a.push({ tipo: 'info', txt: 'No figura la retrovisión rectal.' });
      equipoAviso(est, a);
      return { alertas: a, ok: ok, boston: tot, adecuada: adecuada };
    }
    var t = num(q.tiempo);
    if (!q.visual) a.push({ tipo: 'warn', txt: 'Falta la calidad de visualización.' });
    else if (q.visual === 'mala') a.push({ tipo: 'err', txt: 'Visualización mala: considerar repetir el estudio.' });
    else ok.push('Visualización ' + q.visual);
    if (t === null) a.push({ tipo: 'info', txt: 'Falta la duración del procedimiento.' });
    else if (t < 7) a.push({ tipo: 'warn', txt: 'Duración ' + t + ' min: ESGE propone ≥7 min en una endoscopía diagnóstica inicial.' });
    else ok.push('Duración ' + t + ' min');
    if (q.retro !== 'si') a.push({ tipo: 'warn', txt: 'No figura la retrovisión del cardias/fondo.' });
    equipoAviso(est, a);
    return { alertas: a, ok: ok };
  }

  /* ---------- Evaluación completa ---------- */
  function evaluar(est) {
    var p = est.paciente || {};
    var ctx = { est: est, edad: num(p.edad), antiag: p.antiag, famCCR: p.famCCR, rastreoMeses: num(est.rastreoMeses) || 120, tipos: {} };
    (est.hallazgos || []).forEach(function (h) { ctx.tipos[h.tipo] = true; });
    var gas = (est.hallazgos || []).filter(function (h) { return h.tipo === 'gastropatia'; });
    ctx.gastro = { mi: gas.filter(function (h) { return (h.d.zona || []).indexOf('mi') >= 0; }).map(function (h) { return h.seg; }), bxHp: gas.some(function (h) { return (h.d.bxr || []).indexOf('hp') >= 0; }), zonas: gas.some(function (h) { return (h.d.zona || []).length > 0; }) };
    var rep = est.tipo === 'eda' ? reparos(est) : { hernia: null, barrett: null, txt: '', alertas: [] };
    ctx.rep = rep; ctx.retro = est.retro || {}; ctx.eba = est.eba || null;
    var res = [], alertas = [], frascos = [], nivelMax = 0, meses = [], ed = editor(est);
    rep.alertas.forEach(function (a) { alertas.push({ tipo: a.tipo, txt: a.txt, donde: 'Unión GE · distancias' }); });
    (est.hallazgos || []).forEach(function (h) {
      ctx.hid = h.id;
      ctx.dueno = function (k) { return !esUnaVez(h.tipo, k) || duenoCampo(est, k, h.tipo) === h.id; };
      var falta = faltantes(h, est);
      /* datos que se cargan en otra región del mismo cuadro y allá todavía faltan: esta región espera, sin sumar pendientes */
      var espera = !falta.length && UNA_VEZ[h.tipo] ? TIPOS[h.tipo].campos.filter(function (c) { if (!c.req || !esUnaVez(h.tipo, c.k)) return false; var id = duenoCampo(est, c.k, h.tipo); if (id === h.id) return false; var o = est.hallazgos.filter(function (x) { return x.id === id; })[0]; return vacio(o && o.d ? o.d[c.k] : null); }) : [];
      var r;
      if (espera.length) {
        var oE = est.hallazgos.filter(function (x) { return x.id === duenoCampo(est, espera[0].k, h.tipo); })[0];
        r = R({ titulo: TIPOS[h.tipo].n, tecnico: TIPOS[h.tipo].n + ' (incompleto).', nivel: 0, incompleto: espera.map(function (c) { return c.l + ' (en ' + segNombre(oE.seg).toLowerCase() + ')'; }), espera: oE.id });
        if (todoUnaVez(h.tipo)) r.continua = oE.id;
      } else if (falta.length) {
        r = R({ titulo: TIPOS[h.tipo].n, tecnico: TIPOS[h.tipo].n + ' (incompleto).', paciente: '', nivel: 0, incompleto: falta });
      } else {
        try { r = EV[h.tipo](UNA_VEZ[h.tipo] ? datosUnidos(h, est) : h.d, ctx, h.seg); } catch (e) { r = R({ titulo: TIPOS[h.tipo].n, tecnico: 'Error al interpretar.', alertas: [{ tipo: 'err', txt: String(e) }] }); }
      }
      if (!r.incompleto) { sumarBiopsia(r, h); avisarAntitromboticos(r, h, est); }
      r.id = h.id; r.seg = h.seg; r.tipo = h.tipo; r.segNombre = segNombre(h.seg);
      if (!r.nombre || r.incompleto) r.nombre = TIPOS[h.tipo].n;
      if (UNA_VEZ[h.tipo] && !r.incompleto && todoUnaVez(h.tipo)) {
        var dueno1 = duenoCampo(est, UNA_VEZ[h.tipo][0], h.tipo);
        if (dueno1 !== h.id) { var o1 = est.hallazgos.filter(function (x) { return x.id === dueno1; })[0]; r.tecnico = 'Continuación del hallazgo descripto en ' + segNombre(o1.seg).toLowerCase() + '.'; r.continua = o1.id; r.alertas = []; }
      }
      if (!r.incompleto) editarHallazgo(ed, r, r.segNombre + ' · ' + (r.dx || r.nombre));
      if (r.muestra) {
        /* el mismo protocolo de biopsias de un cuadro que abarca varias regiones va en un solo frasco; un hallazgo puede tener más de un frasco */
        r.frascos = [];
        [].concat(r.muestra).forEach(function (txt) {
          var igual = UNA_VEZ[h.tipo] ? frascos.filter(function (f) { return f.txt === txt && f.tipo === h.tipo; })[0] : null;
          if (igual) r.frascos.push(igual.n); else { frascos.push({ n: frascos.length + 1, txt: txt, hid: h.id, tipo: h.tipo }); r.frascos.push(frascos.length); }
        });
        r.frasco = r.frascos[0];
      }
      r.alertas.forEach(function (a) {
        /* el mismo aviso va una vez: si es del mismo cuadro en otra región no se cuenta; si es de otro hallazgo, se cuenta «en N hallazgos» */
        var ya = alertas.filter(function (x) { return x.txt === a.txt; })[0];
        if (ya) { if (!(UNA_VEZ[h.tipo] && ya.tipoH === h.tipo)) ya.n = (ya.n || 1) + 1; return; }
        alertas.push({ tipo: a.tipo, txt: a.txt, donde: r.titulo, hid: h.id, tipoH: h.tipo, n: 1 });
      });
      if (!r.incompleto) { nivelMax = Math.max(nivelMax, r.nivel, r.grupo || 0); if (r.meses) meses.push({ m: r.meses, por: r.titulo, txt: r.seguimiento }); }
      res.push(r);
    });
    var nF = {}; frascos.forEach(function (f) { nF[f.hid] = (nF[f.hid] || 0) + 1; f.auto = f.txt; f.txt = ed.texto('frasco|' + f.hid + '|' + nF[f.hid], 'Muestras para anatomía patológica', 'Frasco ' + f.n, f.txt); });
    var q = calidad(est);
    q.alertas.forEach(function (a) { alertas.push({ tipo: a.tipo, txt: a.txt, donde: 'Calidad del estudio' }); });

    var vig = null, eii = null;
    if (est.tipo === 'vcc') {
      var pol = (est.hallazgos || []).filter(function (h) { return h.tipo === 'polipo' && !faltantes(h, est).length; });
      var hayCu = (est.hallazgos || []).some(function (h) { return h.tipo === 'cu' || h.tipo === 'crohn' || h.tipo === 'masa'; });
      vig = vigilanciaColon(pol, est.guia || 'esge', ctx);
      var sitio = vig.sitio ? vig : null, conds = condicionesColon(est), her = conds.filter(function (x) { return x.hered; })[0];
      if (q.adecuada === false || q.boston === null) { vig = her ? { meses: 3, texto: 'Repetir la colonoscopía dentro de los 3 meses, con buena preparación.', motivo: 'Preparación inadecuada en un síndrome hereditario (ESGE 2019)', que: 'Repetir la colonoscopía', provisorio: false, alertas: [] } : { meses: 12, texto: 'Repetir la colonoscopía dentro del año por preparación inadecuada; recién entonces se define la vigilancia.', motivo: 'Preparación inadecuada', provisorio: false, alertas: [] }; }
      else if (est.calidad && est.calidad.ciego !== 'si') { vig = { meses: 3, texto: 'Completar la evaluación del colon (colonoscopía o colonografía por TC) en los próximos meses.', motivo: 'Estudio incompleto', provisorio: false, alertas: [] }; }
      /* lo que quedó por sacar o por controlar no espera al plazo de la preparación ni al del estudio incompleto */
      if (sitio && vig !== sitio) {
        if (sitio.meses <= vig.meses) { sitio.texto += ' Ese estudio también completa la revisión: ' + (est.calidad && est.calidad.ciego !== 'si' ? 'esta vez no se llegó al final del colon.' : 'esta vez la limpieza no alcanzó.'); vig = sitio; }
        else vig.texto += ' En ese estudio, revisar también el lugar donde se sacó el pólipo.';
      }
      if (hayCu && vig && vig.sinPolipos) vig = null;
      /* colitis o Crohn (27-12): los plazos largos de la tabla de pólipos y del rastreo son para quien no tiene la enfermedad. Tampoco valen si caen después del año en que empieza la vigilancia (8 años, ECCO). */
      eii = reglas33(est) ? controlEii(est, faltantes) : null;
      if (eii && vig && vig.meses && !vig.sitio && q.adecuada !== false && q.boston !== null && (est.calidad || {}).ciego === 'si' && ((vig.meses >= 60 && !(ctx.famCCR === 'si' && vig.meses <= 60)) || (eii.falta !== null && eii.falta * 12 < vig.meses))) {
        alertas.push({ tipo: 'info', txt: 'Con colitis ulcerosa o Crohn no se usa el plazo de la tabla de pólipos o de rastreo (' + enLetras(vig.meses) + '): el control lo define la enfermedad. Podés fijarlo en «Próxima endoscopía».', donde: 'Vigilancia' });
        vig = null;
      }
      var tumor = (est.hallazgos || []).some(function (h) { return h.tipo === 'masa'; }) || (vig && vig.motivo === 'carcinoma');
      if (conds[0] && !tumor && (!vig || !vig.meses || conds[0].meses < vig.meses)) vig = { meses: conds[0].meses, texto: conds[0].texto, motivo: conds[0].motivo, provisorio: vig ? vig.provisorio && !vig.sinPolipos : false, alertas: vig ? vig.alertas : [] };
      if (vig) {
        delete vig.sinPolipos; vig.clave = vig.motivo;
        vig.texto = ed.texto('vig|texto', 'Próximo control', 'Qué control y cuándo', vig.texto);
        vig.motivo = ed.texto('vig|motivo', 'Próximo control', 'Motivo', vig.motivo);
        vig.alertas.forEach(function (t) { alertas.push({ tipo: 'warn', txt: t, donde: 'Vigilancia' }); }); if (vig.meses) meses.push({ m: vig.meses, por: conds[0] && vig.clave === conds[0].motivo ? 'Vigilancia' : 'Vigilancia de pólipos', txt: vig.texto });
      }
    }
    meses.sort(function (a, b) { return a.m - b.m; });
    var proximo = meses.length ? meses[0] : null;
    /* criterio del endoscopista (pedido de Claudio, 20-12): si eligió otro intervalo, manda el suyo y queda a la vista lo que sugería la guía */
    var sugeridoApp = proximo ? { m: proximo.m, por: proximo.por, txt: proximo.txt } : null, criterio = null, ct = (est.cierre || {}).control;
    if (ct && +ct.meses > 0 && ct.usar !== 'app') {
      criterio = { meses: +ct.meses, texto: ct.texto || '', origen: ct.origen || 'endoscopista' };
      proximo = { m: criterio.meses, por: 'Criterio del endoscopista', txt: criterio.texto || ('Control ' + enLetras(criterio.meses) + ', según criterio del endoscopista.') };
      if (!sugeridoApp || sugeridoApp.m !== criterio.meses) alertas.push({ tipo: 'info', txt: 'Próxima endoscopía por criterio del endoscopista: ' + enLetras(criterio.meses) + '. La guía sugiere ' + (sugeridoApp ? enLetras(sugeridoApp.m) + ' (' + String(sugeridoApp.por || '').toLowerCase() + ')' : eii ? 'que la fecha la defina el médico, según la enfermedad' : 'no programar control por estos hallazgos') + '.', donde: 'Seguimiento' });
    }
    var controlMedico = eii && !proximo ? { txt: ed.texto('hoja|control', 'Hoja del paciente', 'Próximo control', 'La fecha de tu próximo control la define tu médico, según tu enfermedad.'), ini: eii.ini ? ed.texto('hoja|controlIni', 'Hoja del paciente', 'Desde cuándo se vigila', eii.ini) : '', medico: 'La fecha la define el médico, según la enfermedad', medicoIni: eii.medico } : null;

    /* segmentos */
    var segs = SEG[est.tipo], vistos = est.vistos || {}, sinVer = [];
    /* íleon terminal no canulado (pedido de Claudio, 20-12): queda fuera del recorrido y no se pide para firmar */
    var ileonNoCanulado = est.tipo === 'vcc' && (est.calidad || {}).ileon === 'no' && !(est.hallazgos || []).some(function (h) { return h.seg === 'ileon'; });
    segs.forEach(function (s) {
      var tiene = (est.hallazgos || []).some(function (h) { return h.seg === s.id; });
      if (!tiene && !vistos[s.id] && !(s.id === 'ileon' && ileonNoCanulado)) sinVer.push(s);
    });
    sinVer.forEach(function (s) { alertas.push({ tipo: 'warn', txt: s.n + ': sin evaluar (marcar normal o cargar hallazgo).', donde: 'Recorrido' }); });

    /* lo demás que escribe la app: hoja del paciente, uniones, estaciones sin lesiones y segunda mirada */
    var vccE = est.tipo === 'vcc', GP = 'Hoja del paciente', hsOk = ordenRecorrido(res.filter(function (h) { return !h.incompleto; }), est.tipo);
    var rtx = est.tipo === 'eda' ? retroTxt(est) : '', textoNormal = {};
    if (rep.txt) rep.txt = ed.texto('reparos', 'Unión gastroesofágica y cardias', 'Unión gastroesofágica', rep.txt);
    if (rtx) rtx = ed.texto('retro', 'Unión gastroesofágica y cardias', 'Cardias en retrovisión', rtx);
    if (rep.txt) textoNormal.uge = rep.txt;
    if (rtx) textoNormal.cardias = rtx.replace(/\.$/, '') + (/grado (III|IV)|con erosiones/.test(rtx) ? '; sin otras lesiones.' : '; cardias sin lesiones.');
    segs.forEach(function (s) { if (textoNormal[s.id] || !vistos[s.id] || (est.hallazgos || []).some(function (h) { return h.seg === s.id; })) return; textoNormal[s.id] = ed.texto('normal|' + s.id, 'Estaciones sin lesiones', s.n, NORMAL[s.id]); });
    var seda = p.sedacion && p.sedacion !== 'topica';
    var hoja = {
      frase: ed.texto('hoja|frase', GP, 'En una frase', (reglas33(est) && !nivelMax ? (hsOk.length ? 'Encontramos algo que conviene conocer; hoy no es urgente' : 'No encontramos lesiones') : NIVEL_FRASE[nivelMax]) + '.'),
      hoy: ed.texto('hoja|hoy', GP, 'Hoy', (seda ? 'Recibiste sedación: no manejes ni firmes papeles importantes hasta mañana. ' : '') + 'Podés comer liviano cuando se te pase el efecto.'),
      guardia: ed.texto('hoja|guardia', GP, 'Cuándo ir a la guardia', ['Dolor de panza fuerte o que aumenta', 'Fiebre', vccE ? 'Sangrado por el ano en cantidad (hasta 2 semanas después)' : 'Vómitos con sangre o materia fecal negra', 'Vómitos que no paran', 'Panza muy hinchada', 'Falta de aire o dolor de pecho'], 1)
    };
    var glo = glosario(est, frascos, hsOk); if (glo.length || ed.hay('hoja|glosario')) hoja.glosario = ed.texto('hoja|glosario', GP, 'Palabras que aparecen en tu informe', glo, 1, 1); else hoja.glosario = [];
    var obs = [], porO = {}; alertas.forEach(function (a) { if (a.tipo === 'info') return; if (porO[a.txt]) { porO[a.txt].n += a.n || 1; return; } obs.push(porO[a.txt] = { tipo: a.tipo, txt: a.txt, n: a.n || 1 }); });
    var obsT = obs.map(function (o) { return o.txt + (o.n > 1 ? ' (en ' + o.n + ' hallazgos)' : ''); });
    if (obsT.length || ed.hay('ia|revision')) { var obsM = ed.texto('ia|revision', 'Segunda mirada por IA', 'Revisión automática', obsT, 1, 1); hoja.revision = ed.lista[ed.lista.length - 1].cambio ? obsM : null; }
    hoja.ia = iaVigente(est) && est.ia.texto ? ed.texto('ia|opinion', 'Segunda mirada por IA', 'Opinión de la IA', est.ia.texto) : '';
    var editables = ed.juntos(), viejos = editables.filter(function (x) { return x.viejo; });
    if (viejos.length) alertas.push({ tipo: 'err', txt: 'Cambiaron los datos después de que editaste ' + (viejos.length > 1 ? viejos.length + ' textos' : 'un texto') + ' (' + viejos.map(function (x) { return x.l.toLowerCase(); }).filter(function (x, i, l) { return l.indexOf(x) === i; }).join(', ') + '). Abrí «Editar los textos» y revisá que sigan siendo correctos.', donde: 'Textos editados', editar: true });

    /* resultado de la biopsia (27-12-2026): cargado en el cierre cuando llega. Con él, el informe deja de decir «falta el resultado» */
    var c0 = (est.cierre || {}).ap, ap = c0 && c0.llego === 'si' ? { nro: String(c0.nro || '').trim(), txt: String(c0.txt || '').trim(), msg: String(c0.msg || '').trim() } : null;
    var sinTipo = ap ? (est.hallazgos || []).filter(function (h) { return h.tipo === 'polipo' && (!h.d.histo || h.d.histo === 'pend') && frascos.some(function (f) { return f.hid === h.id; }); }) : [];
    if (sinTipo.length && !criterio) alertas.push({ tipo: 'err', txt: 'Llegó la anatomía patológica: falta cargar el resultado en ' + (sinTipo.length > 1 ? sinTipo.length + ' pólipos' : 'el pólipo de ' + segNombre(sinTipo[0].seg).toLowerCase()) + '. El próximo control se calcula con ese dato.', donde: 'Vigilancia' });

    /* cuidados de los remedios sugeridos: una sola vez, para el médico (prospectos argentinos, EMA 2013-2014) */
    if (reglas36(est)) {
      var ttoT = res.map(function (h) { return ((h.orig || h).tratamiento || []).join(' '); }).join(' ');
      if (/vonoprazan/.test(ttoT)) alertas.push({ tipo: 'info', txt: 'Vonoprazan: 10 mg por día si el filtrado es menor de 30 o hay daño moderado o grave del hígado. No usar en embarazo o lactancia, ni con atazanavir, nelfinavir o rilpivirina. Las guías no lo ponen como primera opción en úlcera ni en esofagitis A o B.', donde: 'Tratamiento' });
      if (/ucralfato(, | 1 g)/.test(ttoT)) alertas.push({ tipo: 'info', txt: 'Sucralfato: no usar en insuficiencia renal grave ni diálisis (tiene aluminio). Tomar los otros remedios 2 horas antes, sobre todo levotiroxina, digoxina, quinolonas y tetraciclinas (también las de la erradicación de H. pylori). Con acenocumarol o warfarina, controlar el RIN.', donde: 'Tratamiento' });
      if (/domperidona/.test(ttoT)) alertas.push({ tipo: 'info', txt: 'Proquinéticos: domperidona, máximo 30 mg por día; no usar con QT largo, enfermedad cardíaca, potasio o magnesio alterados, daño del hígado moderado o grave, ni con remedios que alargan el QT o inhiben el CYP3A4. Metoclopramida: 10 mg hasta tres veces al día, máximo 5 días (EMA), por el riesgo de movimientos involuntarios.', donde: 'Tratamiento' });
    }

    /* segunda lectura con el resultado (27-12-2026): ratifica o rectifica lo óptico */
    var rev = ap && reglas36(est) ? revisionAP(est, res, proximo) : null;
    if (rev) {
      if (rev.v === 'ratifica' && rev.motivos.length) alertas.push({ tipo: 'warn', txt: 'Marcaste que la anatomía patológica ratifica lo observado, pero hay diferencias: ' + rev.motivos.join(' ') + ' Revisalo antes de firmar.', donde: 'Anatomía patológica' });
      if (rev.v === 'rectifica' && criterio && rev.cambia === false) alertas.push({ tipo: 'info', txt: 'La anatomía patológica rectifica lo observado, pero el control sigue siendo el que fijaste a mano (' + enLetras(criterio.meses) + '). Fijate si corresponde cambiarlo.', donde: 'Anatomía patológica' });
      (est.hallazgos || []).forEach(function (h) {
        var d = h.d || {}, sg = segNombre(h.seg).toLowerCase();
        if (h.tipo === 'barrett' && d.disp === 'desc') alertas.push({ tipo: 'warn', txt: 'Llegó la anatomía patológica: en el Barrett sigue «Sin histología previa». Cargá la displasia: de eso depende el control.', donde: segNombre(h.seg) });
        if (h.tipo === 'gastropatia' && d.hp === 'pend') alertas.push({ tipo: 'warn', txt: 'Llegó la anatomía patológica: H. pylori sigue «pendiente» en ' + sg + '.', donde: segNombre(h.seg) });
      });
      if (est.adjunto && est.antesAP && est.adjunto.v && est.adjunto.v <= est.antesAP.v) alertas.push({ tipo: 'warn', txt: 'El PDF de E-BA adjunto es anterior al resultado de la biopsia: reemplazalo por la versión nueva firmada en E-BA.', donde: 'Cierre' });
    }

    /* completitud */
    var total = 0, hecho = 0, faltan = [];
    if (rev) { total++; if (rev.v) hecho++; else faltan.push({ txt: 'Si la anatomía patológica ratifica o rectifica lo observado', pes: 'cierre' }); }
    if (ap) { total++; if (ap.txt) hecho++; else faltan.push({ txt: 'Qué dice el informe de anatomía patológica', pes: 'cierre' }); }
    var reqP = ['nombre', 'edad', 'fecha', 'indicacion', 'endoscopista', 'consentimiento'], NOMP = { nombre: 'Apellido y nombre del paciente', edad: 'Edad', fecha: 'Fecha del estudio', indicacion: 'Indicación', endoscopista: 'Endoscopista', consentimiento: 'Consentimiento informado' };
    reqP.forEach(function (k) { total++; if (p[k]) hecho++; else faltan.push({ txt: NOMP[k], pes: 'paciente' }); });
    total += segs.length - (ileonNoCanulado ? 1 : 0); hecho += segs.length - (ileonNoCanulado ? 1 : 0) - sinVer.length;
    var pista = pistaHereditaria(est);
    if (pista && !p.hered) { total++; faltan.push({ txt: 'Síndrome hereditario de colon: los antecedentes o la indicación lo nombran, marcá cuál es (o «No»)', pes: 'paciente' }); }
    else if (pista) { total++; hecho++; }
    sinVer.forEach(function (s) { faltan.push({ txt: s.n + ': sin evaluar (marcar Normal o cargar el hallazgo)', pes: 'segmento', seg: s.id }); });
    (est.hallazgos || []).forEach(function (h) { var t = TIPOS[h.tipo]; var rq = t.campos.filter(function (c) { return esReq(h, c, est) && campoCorresponde(h, c.k) && !(h.tipo === 'anastomosis' && !reglas25(est)); }).length, fl = faltantes(h, est); total += rq; hecho += rq - fl.length; fl.forEach(function (l) { faltan.push({ txt: t.n + ' en ' + segNombre(h.seg).toLowerCase() + ': falta «' + l + '»', pes: 'segmento', seg: h.seg, hid: h.id }); }); });
    if (est.tipo === 'vcc') {
      total += 4; var b = (est.calidad || {}).boston || {}, bd = b.d != null && b.d !== '', bt = b.t != null && b.t !== '', bi = b.i != null && b.i !== '', ci = !!(est.calidad || {}).ciego;
      hecho += (bd ? 1 : 0) + (bt ? 1 : 0) + (bi ? 1 : 0) + (ci ? 1 : 0);
      if (!bd) faltan.push({ txt: 'Boston del colon derecho', pes: 'calidad' }); if (!bt) faltan.push({ txt: 'Boston del colon transverso', pes: 'calidad' }); if (!bi) faltan.push({ txt: 'Boston del colon izquierdo', pes: 'calidad' }); if (!ci) faltan.push({ txt: 'Si se llegó al ciego', pes: 'calidad' });
    }
    else { total += 1; if ((est.calidad || {}).visual) hecho += 1; else faltan.push({ txt: 'Calidad de la visualización (Buena / Regular / Mala)', pes: 'calidad' }); }
    total += 1; if ((est.cierre || {}).firma || est.firmado) hecho += 1; else faltan.push({ txt: 'Firma del endoscopista (dibujarla o subir la imagen guardada)', pes: 'cierre' });
    var completitud = total ? Math.round(100 * hecho / total) : 0;

    var errores = alertas.filter(function (a) { return a.tipo === 'err'; }).length;
    return { ap: ap, revAP: rev, iaVigente: iaVigente(est), esperaAP: frascos.length > 0 && !ap, sinTipoAP: sinTipo, editables: editables, hoja: hoja, hallazgos: res, alertas: alertas, frascos: frascos, nivelMax: nivelMax, proximo: proximo, sinPlazoEii: !!eii && !sugeridoApp, controlMedico: controlMedico, vigilancia: vig, calidad: q, completitud: completitud, faltan: faltan, sinVer: sinVer, errores: errores, ileonNoCanulado: ileonNoCanulado, reparos: rep, retroTxt: rtx, textoNormal: textoNormal, criterio: criterio, sugeridoApp: sugeridoApp, version: VERSION };
  }

  /* ---------- segunda lectura con la anatomía patológica (pedido de Claudio, 27-12-2026) ----------
     est.antesAP = lo último firmado sin el resultado: { v, m: meses del control, dx: { id: diagnóstico } }. Lo guarda «Cargar el resultado».
     cierre.ap.veredicto = 'ratifica' | 'rectifica' | 'noconc': lo elige el médico; la app sugiere. */
  var AP_CONCORD = { hp: ['hp'], ssl: ['ssl', 'ssld'], adenoma: ['at', 'atv', 'dag'], tsa: ['tsa'], ca: ['ca'] };
  function dxLimpio(t) { return String(t || '').replace(/\s*\([^)]*histolog[^)]*\)/gi, '').trim().toLowerCase(); }
  function fotoAP(est, ev) {
    var dx = {}; ev.hallazgos.forEach(function (h) { if (!h.incompleto) dx[h.id] = (h.orig || h).dx || ''; });
    return { v: est.version || 1, m: ev.proximo ? ev.proximo.m : null, dx: dx };
  }
  function tipoCargado(d) { return d && d.histo && d.histo !== 'pend' ? d.histo : null; }
  function revisionAP(est, res, proximo) {
    var c = est.cierre.ap, a = est.antesAP || null, ahora = proximo ? proximo.m : null, filas = [], motivos = [], datos = 0;
    (est.hallazgos || []).forEach(function (h) {
      var d = h.d || {}, t = tipoCargado(d), sg = segNombre(h.seg), r = res.filter(function (x) { return x.id === h.id; })[0];
      if (h.tipo === 'polipo') {
        if (!t || !d.imp) return;
        datos++; var igual = (AP_CONCORD[d.imp] || []).indexOf(t) >= 0 && t !== 'ssld' && t !== 'dag';
        filas.push({ seg: sg, antes: IMP_TXT[d.imp], ahora: HISTO_TXT[t], igual: igual });
        if (!igual) motivos.push(sg + ': la impresión óptica fue ' + IMP_TXT[d.imp] + ' y el laboratorio informó ' + HISTO_TXT[t] + '.');
        return;
      }
      if (!a || !a.dx || a.dx[h.id] == null || !r || r.incompleto) return;
      var n = (r.orig || r).dx || ''; if (n === a.dx[h.id]) return;
      datos++; var ig = dxLimpio(n) === dxLimpio(a.dx[h.id]);
      filas.push({ seg: sg, antes: a.dx[h.id], ahora: n, igual: ig });
      if (!ig) motivos.push(sg + ': el diagnóstico pasó de «' + a.dx[h.id] + '» a «' + n + '».');
    });
    var cambia = a ? a.m !== ahora : null;
    if (cambia) motivos.push('El próximo control pasó de «' + plazoAP(a.m) + '» a «' + plazoAP(ahora) + '».');
    var v = ['ratifica', 'rectifica', 'noconc'].indexOf(c.veredicto) >= 0 ? c.veredicto : '';
    var ctl = ahora == null ? 'sin control programado por estos hallazgos' : 'próximo control ' + enLetras(ahora);
    var txt = !v ? '' : ({ ratifica: 'La anatomía patológica ratifica lo observado', rectifica: 'La anatomía patológica rectifica lo observado', noconc: 'La anatomía patológica no alcanza para definir el diagnóstico' })[v] +
      (cambia ? ': el control pasa de «' + plazoAP(a.m) + '» a «' + plazoAP(ahora) + '».' : cambia === false ? ': se mantiene el protocolo de seguimiento (' + ctl + ').' : ': ' + ctl + '.');
    return { v: v, sugerido: motivos.length ? 'rectifica' : datos ? 'ratifica' : '', motivos: motivos, filas: filas, antes: a ? a.m : null, ahora: ahora, cambia: cambia, txt: txt };
  }
  function plazoAP(m) { return m == null ? 'sin fecha programada' : enLetras(m); }
  /* en palabras para el paciente: sin diagnóstico; lo delicado igual queda retenido hasta hablarlo */
  function pacienteAP(ev) {
    var r = ev.revAP; if (!r || !r.v) return '';
    return ({ ratifica: 'Confirma lo que se vio en el estudio.', rectifica: 'Aportó datos nuevos y tu informe se actualizó.', noconc: 'Todavía no alcanza para definirlo: tu médico te va a decir cómo seguir.' })[r.v] +
      (r.cambia ? ' Cambió lo indicado para tu próximo control: vale lo que dice este informe.' : r.cambia === false && r.v !== 'noconc' ? ' Lo indicado para tu próximo control no cambia.' : '');
  }
  /* datos en que se basó la opinión de la IA: si después cambió la biopsia, esa opinión ya no vale para esta versión */
  function baseAP(est) {
    var c = (est.cierre || {}).ap; if (!c || c.llego !== 'si') return '';
    return 'ap|' + (est.hallazgos || []).map(function (h) { var d = h.d || {}; return [h.id, d.histo || '', d.disp || '', d.hp || ''].join(':'); }).join('|') + '|' + (c.veredicto || '');
  }
  function iaVigente(est) { return !!est.ia && (!reglas36(est) || (est.ia.base || '') === baseAP(est)); }
  /* la indicación la escribe el médico: antes de ir a la IA se le sacan nombre, documento, correo y teléfonos */
  function sinDatos(t, p) {
    var s = String(t || '').replace(/\S+@\S+/g, '').replace(/\d[\d.\s-]{5,}\d/g, '').replace(/\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/g, '');
    String(p.nombre || '').split(/[\s,.]+/).forEach(function (n) { if (n.length > 2) s = s.replace(new RegExp('(^|[^a-záéíóúüñ])' + n.replace(/[^a-záéíóúüñ]/gi, '.') + '(?![a-záéíóúüñ])', 'gi'), '$1'); });
    return s.replace(/\s{2,}/g, ' ').trim();
  }

  /* ---------- Resumen anónimo para la IA (sin nombre, DNI ni fechas) ---------- */
  function resumenAnonimo(est, ev) {
    var p = est.paciente || {};
    var l = [];
    l.push('Estudio: ' + (est.tipo === 'vcc' ? 'colonoscopía' : 'endoscopía digestiva alta') + '. Edad: ' + (p.edad || '?') + '. Sexo: ' + (p.sexo || '?') + '.');
    l.push('Indicación: ' + String(sinDatos(p.indicacion, p) || '?').replace(/[.\s]+$/, '') + '.');
    /* el texto del laboratorio no va nunca: puede traer el nombre. Va lo que se eligió en la app */
    if (ev.revAP) l.push('SEGUNDA LECTURA, YA CON LA ANATOMÍA PATOLÓGICA. ' + (ev.revAP.filas.length ? ev.revAP.filas.map(function (f) { return f.seg + ': antes ' + f.antes + '; con el resultado, ' + f.ahora; }).join('. ').replace(/\.\./g, '.') + '. ' : '') + (ev.revAP.v ? 'El médico considera que ' + ({ ratifica: 'ratifica lo óptico', rectifica: 'rectifica lo óptico', noconc: 'no alcanza para definir' })[ev.revAP.v] + '. ' : '') + (ev.revAP.cambia === null ? '' : 'Control antes: ' + plazoAP(ev.revAP.antes) + '. ') + 'Control ahora: ' + plazoAP(ev.revAP.ahora) + '.');
    if (p.antiag === 'si' && reglas27(est)) l.push('Toma antitrombóticos: ' + ((p.antit || []).map(function (k) { return ANTIT.filter(function (x) { return x[0] === k; })[0][1].toLowerCase(); }).join('; ') || 'sin especificar') + (p.antitRiesgo ? '. Riesgo de trombosis: ' + (p.antitRiesgo === 'si' ? 'alto' : 'bajo') : '') + (p.antitSusp ? '. ' + (p.antitSusp === 'si' ? 'Suspendido antes del estudio' : 'Sin suspender') : '') + '.');
    if (ev.calidad.ok.length) l.push('Calidad: ' + ev.calidad.ok.join('; ') + '.');
    ev.hallazgos.forEach(function (h, i) { l.push((i + 1) + '. ' + (h.orig || h).tecnico); }); /* a la IA va lo que armó la app, nunca lo escrito a mano: podría tener un nombre */
    if (!ev.hallazgos.length) l.push('Sin hallazgos patológicos.');
    l.push('Conclusiones del motor: ' + ev.hallazgos.map(function (h) { return (h.orig || h).dx; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(' | '));
    return l.join('\n');
  }


  /* Diagnósticos diferenciales: explicación y publicación de respaldo (verificadas en Crossref el 20-12-2026) */
  var PUB = {
    baveno: { c: 'de Franchis R, et al. Baveno VII – Renewing consensus in portal hypertension. J Hepatol. 2022;76(4):959-974.', u: 'https://doi.org/10.1016/j.jhep.2021.12.022' },
    nvugih: { c: 'Gralnek IM, et al. Endoscopic diagnosis and management of nonvariceal upper gastrointestinal hemorrhage (NVUGIH): ESGE Guideline – Update 2021. Endoscopy. 2021;53(3):300-332.', u: 'https://doi.org/10.1055/a-1369-5274' },
    maastricht: { c: 'Malfertheiner P, et al. Management of Helicobacter pylori infection: the Maastricht VI/Florence consensus report. Gut. 2022;71(9):1724-1762.', u: 'https://doi.org/10.1136/gutjnl-2022-327745' },
    esd: { c: 'Pimentel-Nunes P, et al. Endoscopic submucosal dissection for superficial gastrointestinal lesions: ESGE Guideline – Update 2022. Endoscopy. 2022;54(6):591-622.', u: 'https://doi.org/10.1055/a-1811-7025' },
    maps: { c: 'Pimentel-Nunes P, et al. Management of epithelial precancerous conditions and lesions in the stomach (MAPS II): ESGE, EHMSG, ESP y SPED, 2019. Endoscopy. 2019;51(4):365-388.', u: 'https://doi.org/10.1055/a-0859-1883' },
    xantoma: { c: 'Kitamura S, et al. Clinicopathological assessment of gastric xanthoma as potential predictive marker of gastric cancer. Digestion. 2017;96(4):199-206.', u: 'https://doi.org/10.1159/000481346' },
    polip: { c: 'Ferlitsch M, et al. Colorectal polypectomy and endoscopic mucosal resection: ESGE Guideline – Update 2024. Endoscopy. 2024;56(7):516-545.', u: 'https://doi.org/10.1055/a-2304-3219' },
    jnet: { c: 'Sano Y, et al. Narrow-band imaging (NBI) magnifying endoscopic classification of colorectal tumors proposed by the Japan NBI Expert Team. Dig Endosc. 2016;28(5):526-533.', u: 'https://doi.org/10.1111/den.12644' },
    burgess: { c: 'Burgess NG, et al. Risk stratification for covert invasive cancer among patients referred for colonic endoscopic mucosal resection. Gastroenterology. 2017;153(3):732-742.', u: 'https://doi.org/10.1053/j.gastro.2017.05.047' },
    wasp: { c: 'IJspeert JEG, et al. Development and validation of the WASP classification system for optical diagnosis of adenomas, hyperplastic polyps and sessile serrated adenomas/polyps. Gut. 2016;65(6):963-970.', u: 'https://doi.org/10.1136/gutjnl-2014-308411' }
  };
  var DIFERENCIAL = {
    'Gastropatía hipertensiva portal': { e: 'Predomina en fondo y cuerpo, con patrón en mosaico, en pacientes con hipertensión portal. El GAVE predomina en el antro con patrón estriado o difuso. La gastropatía portal mejora al bajar la presión portal; el GAVE no.', p: 'baveno' },
    'Gastritis erosiva': { e: 'Erosiones sin el patrón vascular ordenado del GAVE, en general vinculadas a antiinflamatorios (AINE), alcohol o H. pylori. Si el aspecto es dudoso, las biopsias ayudan.', p: 'nvugih' },
    'Úlcera neoplásica (bordes irregulares/sobreelevados)': { e: 'Bordes irregulares, sobreelevados o nodulares y pliegues que se cortan o se engrosan al llegar a la úlcera hacen sospechar malignidad: biopsias de los bordes y control hasta la cicatrización.', p: 'nvugih' },
    'Linfoma gástrico': { e: 'Puede verse como úlceras múltiples o de bordes engrosados y pliegues gruesos. Se confirma con biopsias múltiples y profundas.', p: 'maastricht' },
    'Linfoma MALT': { e: 'Linfoma de bajo grado ligado a H. pylori: mucosa nodular, erosiones o pliegues engrosados. Se descarta con biopsias; en estadio localizado, erradicar H. pylori es el primer tratamiento.', p: 'maastricht' },
    'Linfoma MALT gástrico': { e: 'La nodularidad gástrica se asocia sobre todo a H. pylori, pero el linfoma MALT puede tener el mismo aspecto. Las biopsias lo descartan; en estadio localizado, erradicar H. pylori es el primer tratamiento.', p: 'maastricht' },
    'Adenocarcinoma temprano': { e: 'Lesión con borde de demarcación neto y patrón de superficie o vascular irregular con magnificación. Si se confirma y cumple los criterios, la disección submucosa (ESD) puede ser curativa.', p: 'esd' },
    'Displasia de alto grado': { e: 'Comparte los signos ópticos del cáncer temprano; la diferencia la da la histología. Se trata con resección endoscópica en bloque.', p: 'esd' },
    'Gastritis focal': { e: 'Cambio inflamatorio localizado, sin borde de demarcación neto. La biopsia dirigida lo diferencia de una neoplasia.', p: 'maps' },
    'Metaplasia intestinal': { e: 'Placas blanquecinas o grisáceas, más visibles con cromoendoscopía digital. Las biopsias Sydney permiten estadificarla (OLGIM) y definir la vigilancia.', p: 'maps' },
    'Xantoma': { e: 'Placa amarillenta bien delimitada y benigna. Se asocia a atrofia y a mayor riesgo de cáncer gástrico: conviene revisar con cuidado el resto del estómago.', p: 'xantoma' },
    'Adenocarcinoma con invasión submucosa profunda': { e: 'Patrón de superficie o vascular amorfo (NICE 3 / JNET 3), depresión o pérdida de la estructura. No se reseca por endoscopía: biopsia, tatuaje y estadificación.', p: 'polip' },
    'Adenoma con displasia de alto grado': { e: 'JNET 2B o un componente deprimido orientan a displasia de alto grado o invasión superficial. Se prefiere la resección en bloque para que la patología evalúe los márgenes.', p: 'jnet' },
    'Adenocarcinoma con invasión submucosa superficial (T1)': { e: 'La morfología LST-NG pseudodeprimida y el componente 0-IIc concentran el riesgo de cáncer encubierto. La resección en bloque permite medir la invasión (menos de 1000 µm puede ser curativa).', p: 'burgess' },
    'Pólipo hiperplásico': { e: 'Suele ser pequeño, pálido y distal, sin signos WASP. La lesión serrada sésil es más proximal, con capa de moco, bordes imprecisos, superficie nubosa y puntos oscuros dentro de las criptas.', p: 'wasp' },
    'Adenoma serrado tradicional': { e: 'Más frecuente en el colon distal, protruido y con superficie en «piña» o en helecho. Tiene potencial de displasia: se reseca completo.', p: 'polip' },
    'Lesión serrada sésil': { e: 'Un «hiperplásico» de 10 mm o más en colon proximal tiene alta probabilidad de ser lesión serrada sésil: buscar los signos WASP y resecar completo con margen.', p: 'wasp' }
  };
  function infoDiferencial(n) { var x = DIFERENCIAL[n]; if (!x) return null; var pb = PUB[x.p]; return { explica: x.e, cita: pb.c, url: pb.u }; }

  /* Orden topográfico: el mismo de la columna «Recorrido»; en la misma estación, lo más importante primero */
  function ordenRecorrido(hs, tipo) {
    var idx = {}; (SEG[tipo] || []).forEach(function (s, i) { idx[s.id] = i; });
    return hs.map(function (h, i) { return [h, i]; }).sort(function (a, b) {
      var x = idx[a[0].seg], y = idx[b[0].seg]; x = x == null ? 99 : x; y = y == null ? 99 : y;
      return (x - y) || ((b[0].nivel || 0) - (a[0].nivel || 0)) || (a[1] - b[1]);
    }).map(function (p) { return p[0]; });
  }
  /* hallazgos que al paciente le dicen exactamente lo mismo (el mismo cuadro en varias regiones) van en una sola tarjeta */
  function agruparIguales(hs) {
    var gn = function (h) { return Math.max(h.nivel, h.grupo || 0); };
    var gr = [], por = {};
    hs.forEach(function (h) { var k = h.tipo + '|' + h.paciente + '|' + h.significa + '|' + (h.seguimiento || '') + (h.pacGlobal ? '' : '|' + h.nivel); /* distinta gravedad = tarjeta aparte, salvo que el texto ya cuente cada segmento (21-12) */ if (por[k]) { por[k].items.push(h); por[k].nivel = Math.max(por[k].nivel, gn(h)); return; } por[k] = { items: [h], nivel: gn(h), h: h }; gr.push(por[k]); });
    gr.forEach(function (g) { var ns = g.items.map(function (x) { return x.segNombre; }).filter(function (n, i, a) { return a.indexOf(n) === i; }); ns = ns.map(function (n, i) { return i ? n.charAt(0).toLowerCase() + n.slice(1) : n; }); g.segs = ns.length > 1 ? ns.slice(0, -1).join(', ') + ' y ' + ns[ns.length - 1] : ns[0]; });
    return gr;
  }
  /* gravedad en palabras para el paciente (21-12): título y qué quiere decir; nada se da por sentado */
  var NIVEL_P = [['Sin importancia', 'Normal o sin actividad'], ['Leve', 'Con el tratamiento o el control que indique tu médico'], ['Requiere tratamiento o control', 'Con tu médico, en los plazos que te indique'], ['Importante: actuar pronto', 'Consultá a tu médico en los próximos días']]; /* describen, no indican: el tratamiento lo dice cada hallazgo y el médico */
  var NIVEL_CORTO = ['Normal', 'Leve', 'Tratamiento o control', 'Actuar pronto']; /* leyendas de los dibujos, médico y paciente */
  /* 0.3.33 (pedido de Claudio, 27-12): si se encontró algo no es «normal» ni «sin importancia», porque puede evolucionar. Lo firmado antes conserva sus palabras. */
  function nivelP(est) { return reglas33(est) ? [['Para conocer y tener en cuenta', 'Hoy no es urgente. Puede cambiar con el tiempo: conversalo con tu médico.']].concat(NIVEL_P.slice(1)) : NIVEL_P; }
  /* renglón de arriba: nunca nombra una gravedad que no hay («Nada en… actuar pronto» asustaba), y no tranquiliza si hay algo urgente o sospechoso */
  function renglonP(est, ev) {
    var hay = ev.hallazgos.some(function (h) { return !h.incompleto; }), l = [];
    if (!reglas33(est)) return null;
    if (hay && ev.nivelMax < 3 && !delicados(est, ev).length) l.push('No encontramos nada urgente.');
    if (ev.ap) l.push('Ya está el resultado de las muestras.'); else if (ev.frascos.length) l.push('Falta el resultado de las muestras.');
    return l;
  }
  /* ---- noticias que se dan en persona ----
     Busca las palabras y lee la frase: «sin lesiones neoplásicas» o «prevención de cáncer» no son un hallazgo. Ante la duda, avisa. */
  var DELICADA = /[a-záéíóúñ]*(?:carcinoma|c[áa]ncer|neopl[áa]s|linfoma|malign|sospechos|tumor|met[áa]stas)[a-záéíóúñ]*|alto grado/gi;
  function esAviso(antes, despues) {
    var a = ' ' + antes.toLowerCase().replace(/\s+/g, ' '), d = despues.toLowerCase();
    if (/(?:prevenci[óo]n|prevenir|rastreo|tamizaje|screening|pesquisa|detecci[óo]n (?:temprana|precoz))(?: [a-záéíóúñ]+){0,3} $/.test(a) || / bajo riesgo de $/.test(a)) return false;
    if (/(?:antecedentes? (?:familiar(?:es)?|heredofamiliar(?:es)?)|familiar(?:es)?|padre|madre|herman[oa]s?|ti[oa]|abuel[oa]|hij[oa])(?: [a-záéíóúñ.º°0-9]+){0,5} (?:de|con|por) $/.test(a)) return false;
    /* «no se descarta», «para descartar», «sin poder descartar»: hay sospecha */
    if (/(?:no (?:se )?(?:puede |pudo |permite )?descart|sin (?:poder )?descart|(?:para|a|debe|hay que|conviene|a fin de) descartar|no excluye|no se excluye)/.test(a)) return true;
    /* entre el «no» y la palabra solo se aceptan estas, o una enumeración de cosas ausentes: cualquier otra cosa («no se pudo avanzar por tumor») avisa */
    var PUENTE = '(?:evidencias?|signos?|im[áa]gen(?:es)?|lesi[óo]n(?:es)?|hallazgos?|elementos?|[áa]reas?|c[ée]lulas?|focos?|datos?|criterios?|caracter[íi]sticas?|se|hay|hubo|observ[a-zó]+|v[ei][a-zó]*|identific[a-zó]+|reconoc[a-zó]+|detect[a-zó]+|encontr[a-zó]+|visualiz[a-zó]+|presenta|muestran?|macrosc[óo]pic[oa]s?|endosc[óo]pic[oa]s?|sospechos[oa]s?|visibles?|aparentes?|claros?|alguna?|ningun[oa]?|ning[úu]n|otr[oa]s?|p[óo]lipos?|tumores|[úu]lceras?|sangrado|estenosis|masas?|de|del|la|el|los|las|una?|ni|o|y|para|en|colon|recto|est[óo]mago|es[óo]fago|mucosa)';
    /* después de una coma sigue negado solo si es una enumeración con «ni»: «sin sangrado, lesión sospechosa» avisa */
    if (/,[^,]*$/.test(a) && !/ ni /.test(a.slice(a.lastIndexOf(','))) && !/^[^.;:,]{0,40}? ni /.test(d)) return true;
    return !new RegExp(' (?:sin|no|ni|ningun[oa]?|ning[úu]n|tampoco|ausencia|libre|negativ[oa]s?|se descarta|se descartan|se descart[óo]|se descartaron|descartad[oa]s?)(?:,? ' + PUENTE + ')*,? $').test(a);
  }
  function frasesDelicadas(txt) {
    var out = [];
    String(txt || '').split(/(?:[.;\n]+(?:\s|$)|\b(?:pero|aunque|sin embargo|excepto|salvo)\b)/i).forEach(function (f) {
      var m; DELICADA.lastIndex = 0;
      while ((m = DELICADA.exec(f))) if (esAviso(f.slice(0, m.index), f.slice(m.index + m[0].length))) { out.push({ palabra: m[0], frase: f.trim() }); break; }
    });
    return out;
  }
  /* [{ donde, palabra, frase, firme }] · firme: lo dice el semáforo o el diagnóstico; si no, es solo una frase escrita */
  function delicados(e, ev) {
    var l = [], c = e.cierre || {};
    function ver(donde, txt, firme) { frasesDelicadas(txt).forEach(function (x) { l.push({ donde: donde, palabra: x.palabra, frase: x.frase, firme: !!firme }); }); }
    ev.hallazgos.forEach(function (h) {
      if (h.nivel >= 3) l.push({ donde: 'Hallazgo', palabra: '', frase: h.titulo || h.dx, firme: true });
      var o = h.orig || h; /* aunque el médico lo reescriba, lo que detectó la app sigue contando */
      else_(h, o);
    });
    function else_(h, o) { var antes = l.length; [h.dx, h.titulo, o.dx, o.titulo].concat(h.diferencial || [], o.diferencial || []).some(function (t) { ver('Diagnóstico', t, true); return l.length > antes; }); }
    if (ev.nivelMax >= 3 && !l.length) l.push({ donde: 'Semáforo', palabra: '', frase: 'Importante: actuar pronto', firme: true });
    ver('Conclusión', c.conclusion); ver('Desarrollo', c.desarrollo); ver('Indicaciones', c.indicaciones); if (ev.ap) { ver('Anatomía patológica', ev.ap.txt, true); ver('Mensaje para el paciente', ev.ap.msg); } ver('Opinión de la IA', iaVigente(e) && e.ia.texto);
    ev.alertas.forEach(function (a) { if (a.tipo !== 'info') ver('Aviso de la app', a.txt, true); });
    return l;
  }
  var NIVEL_FRASE = ['Tu estudio no mostró lesiones de importancia', 'Encontramos cambios leves', 'Encontramos algo que requiere tratamiento o control', 'Encontramos algo importante: hay que actuar pronto'];
  /* ---------- tratamiento MÉDICO por diagnóstico, para «Tratamiento sugerido» de METRIA (24-12-2026) ----------
     Remedios, dieta, medidas y derivaciones. Quedan afuera los procedimientos endoscópicos, las biopsias y los estudios: esos siguen en el informe.
     pruebas/prueba-tratamiento.js tiene la decisión tomada para CADA frase: al sumar una nueva hay que decidirla ahí. */
  var NO_MEDICO = /^(Tratamiento endoscópico|Sin tratamiento endoscópico|Resección|Luego, ablación|Confirmar con un segundo|Si se confirma: (terapia endoscópica|ESD)|Ligadura|Considerar (TIPS|remover|dilatación)|Cianoacrilato|Si IGV1|Dilatación|Biopsia|Hemostasia|TC de|Ateneo|No intentar|Revisar criterios|CEA|RM de|Estadificación|Argón|Tratar solo si|Entero-RM|Manometría|Esofagograma|Descartar pseudo|Ecoendoscopía|Si hubo impacto|Si da síntomas: tratamiento endoscópico|Z-POEM|Si sangra: argón|Serología|Pediculado|Control del sitio|Hiperplásico|RM |TC |Ecoendoscopía rectal|Biopsias (del fondo|múltiples)|Radiografía|Lavar y volver|Imágenes y|Valoración quirúrgica|Desimpactación|Consulta preferencial|Pedir toxina|Si se confirma: fidaxomicina|TC o RM|Suspender el antibiótico que la causó|Coprocultivo|Tratamiento por el especialista|Ofrecer estudio|Evaluar hipertensión|Buscar inmunosupresión|Rehabilitación|Considerar antibióticos|Calprotectina|Antiparasitario|Tratamiento según síntomas|Si da síntomas: evaluar enemas|Hidratación, reposo|Hidratación; antibiótico|Antiviral si se)/;
  /* frases que mezclan las dos cosas: queda la parte médica */
  var SOLO_MEDICO = [
    [/^Profilaxis primaria: betabloqueante/, 'Profilaxis primaria: betabloqueante no selectivo (carvedilol de preferencia)'],
    [/^Se manejan como las esofágicas/, 'Betabloqueante, como en las várices esofágicas'],
    [/^Aciclovir si se confirma/, 'Aciclovir si la biopsia confirma herpes'],
    [/^Oxígeno hiperbárico/, 'Oxígeno hiperbárico si el sangrado no responde a los otros tratamientos'],
    [/^H\. pylori: test de ureasa y biopsias/, 'Erradicar H. pylori si el resultado es positivo']
  ];
  function parteMedica(t) {
    for (var i = 0; i < SOLO_MEDICO.length; i++) if (SOLO_MEDICO[i][0].test(t)) return SOLO_MEDICO[i][1];
    return NO_MEDICO.test(t) ? null : t;
  }
  /* [{ d: diagnóstico, t: [indicaciones] }] en el orden del informe (lo más importante primero). d vacío = indicaciones que escribió el médico */
  function tratamientoMedico(e, ev) {
    var l = [];
    ordenRecorrido(ev.hallazgos.filter(function (h) { return !h.incompleto; }), e.tipo).sort(function (a, b) { return b.nivel - a.nivel; }).forEach(function (h) {
      var d = h.dx || h.titulo, g = l.filter(function (x) { return x.d === d; })[0];
      (h.tratamiento || []).map(function (t) { return h.orig && h.orig.tratamiento.indexOf(t) < 0 ? (NO_MEDICO.test(t) ? null : t) : parteMedica(t); }).filter(Boolean).forEach(function (t) {
        if (!g) l.push(g = { d: d, t: [] });
        if (g.t.indexOf(t) < 0) g.t.push(t);
      });
    });
    var ind = String((e.cierre || {}).indicaciones || '').split('\n').map(function (t) { return t.trim(); }).filter(Boolean);
    if (ind.length) l.push({ d: '', t: ind });
    return l;
  }

  return { reglas36: reglas36, fotoAP: fotoAP, baseAP: baseAP, iaVigente: iaVigente, pacienteAP: pacienteAP, sinDatos: sinDatos, campoCorresponde: campoCorresponde, esReq: esReq, enPieza: enPieza, fragmentada: fragmentada, pistaHereditaria: pistaHereditaria, NORMAL: NORMAL, difPartes: difPartes, tratamientoMedico: tratamientoMedico, parteMedica: parteMedica, ESTOMAGO: ESTOMAGO, NIVEL_P: NIVEL_P, nivelP: nivelP, renglonP: renglonP, NIVEL_CORTO: NIVEL_CORTO, NIVEL_FRASE: NIVEL_FRASE, delicados: delicados, frasesDelicadas: frasesDelicadas, VERSION: VERSION, reparos: reparos, agruparIguales: agruparIguales, esUnaVez: esUnaVez, todoUnaVez: todoUnaVez, UNA_VEZ: UNA_VEZ, SEG: SEG, ordenRecorrido: ordenRecorrido, TIPOS: TIPOS, tiposPara: tiposPara, faltantes: faltantes, sydneyDueno: sydneyDueno, duenoCampo: duenoCampo, evaluar: evaluar, num: num, ANTIT: ANTIT, antitromboticos: antitromboticos, segNombre: segNombre, resumenAnonimo: resumenAnonimo, enLetras: enLetras, vigilanciaColon: vigilanciaColon, infoDiferencial: infoDiferencial };
})();
if (typeof module !== 'undefined') module.exports = LUMEN;
