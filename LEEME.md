# LUMEN · Informe endoscópico

App para el informe diario de VEDA y VCC: el endoscopista recorre la «línea» estación por estación, carga cada hallazgo con su clasificación, y la app arma sola:

- **Informe médico** (descripción por segmento, frascos numerados, diagnóstico, pronóstico, tratamiento aconsejado y seguimiento con fecha).
- **Versión para el paciente** (qué vimos, qué significa, qué sigue, próximo control y señales de alarma).
- **Segunda mirada**: revisión automática de coherencia (p. ej. NICE 1 con «adenoma», WASP ≥2, JNET 2B resecado en fragmentos, Forrest IIa sin hemostasia, Barrett sin Seattle, Boston inadecuado, retirada < 6 min) + segunda opinión con IA gratuita (IA del navegador Chrome o copiar a Gemini) usando un resumen **sin nombre, DNI ni fechas**.
- **Clasificaciones**: París, LST, NICE, JNET, Kudo, WASP, Los Ángeles, Praga, Hill, Forrest, Paquet/Baveno/Sarin, Kimura-Takemoto, VS/MESDA-G, EREFS, Boston, Mayo, Rutgeerts, Goligher.

El botón **Firmar** firma recién cuando el informe está 100 % completo (todas las estaciones evaluadas, los datos obligatorios y la firma del endoscopista). Mientras falte algo se ve apagado; al tocarlo muestra la lista de lo que falta y cada renglón lleva al lugar donde se completa. Si hay advertencias importantes, pide confirmación y deja constancia.

Guías del motor (las mismas ya verificadas en METRIA): ESGE 2020 / USMSTF 2020 (pólipos), ESGE 2019 (preparación), ESGE 2023 (Barrett), MAPS III 2025 (estómago), ACG 2022 (ERGE), ESGE 2021 (HDA), Baveno VII, ECCO.
Rastreo de bajo riesgo: 10 años (ESGE) o 5 años (criterio del consultorio), se elige en «4 · Cierre».

Tomado de apps anteriores: campos del «Formulario Web definitivo» del HRU (procedimiento, sedación, equipo, tecnología, preparación, hallazgos frecuentes, fotos, firma) y del protocolo de Barrett; formularios de la charla de ChatGPT (pólipos serrados, LST, EMR/ESD, VS/MESDA-G).

## Datos
Todo queda en el equipo, sin servidor y sin la API paga de Claude:
- **Base de informes** (IndexedDB, `db.js`): una fila por versión, buscador por fecha, DNI, apellido o nombre y endoscopista firmante. Las fotos se guardan aparte en binario, una sola vez aunque haya varias versiones, y se traen solo al tocar «Ver estudio».
- **Firma electrónica** (`firma.js`, Ley 25.506): código `LUM-XXXX-XXXX-XXXX`, huella SHA-256 del contenido y QR propio (`qr.js`) que abre `verificar.html` (sin datos del paciente).
- **Informe firmado bloqueado**: para cambiarlo, «Modificar informe» con motivo obligatorio; la versión firmada queda guardada y la nueva dice quién, cuándo y por qué.
- **Auditoría imborrable**: cada evento lleva la huella del anterior (cadena), con copia espejo en la base; si se borra o cambia una entrada, la app lo muestra. Se puede descargar.
- Con la base en línea activada, todo lo firmado queda además en Firebase (no se puede cambiar ni borrar desde la app). Sin ella, si alguien borra los datos del navegador, se pierde lo de ese equipo.

## 0.3.28 (25-12-2026) · la hernia se completa en su tarjeta y se conecta con E-BA
- **Válvula de Hill** en la misma tarjeta de la hernia hiatal (antes había que ir a «Cardias · retrovisión» y no dejaba firmar). Suma «No se pudo evaluar». Es el mismo dato en los dos lugares.
- En «Para firmar falta completar», cada renglón lleva directo al casillero que falta.
- **Traer de E-BA** (Unión GE, con Barrett cargado): busca el protocolo del mismo DNI y del mismo día y completa Praga, distancias, displasia, lesión visible y Seattle. El informe cita el número de protocolo.
- El número sobre amarillo y el «?» se leen mejor de día.
- **Cambian las reglas de Firebase** (`firestore.rules`: `eba_casos`, `eba_cuerpos`, `eba_seguimiento`, `eba_recepcion`). Lo firmado antes no cambia.

## 0.3.27 (25-12-2026) · orden de histopatología, parche gástrico y anticoagulados
- **Orden de histopatología** (`orden.js`): una por estudio (VEDA, VCC, rectosigmoidoscopía) con todas las muestras marcadas, el mismo número de frasco que el informe, lo que se vio en cada sitio y qué se pide informar según el tipo (Sydney con OLGA / OLGIM, pólipos, piezas de resección, Barrett, colitis, celiaquía, etc.). Botón en «4 · Cierre» y en la vista «Médico»; apagado si no hay muestras. Se revisa e imprime a mano: no se manda sola. Mientras el informe no esté firmado dice «Borrador», y avisa si hay hallazgos sin completar.
- **Biopsia tomada** (Sí / No y cantidad) en los hallazgos que no lo tenían, y «Biopsias de mucosa de aspecto normal» para cualquier región (por ejemplo colitis microscópica).
- **Parche gástrico** (mucosa gástrica ectópica): benigno, con foto, sin biopsia de rutina ni control (BSG/AUGIS 2017, ESGE 2020). Pide biopsia dirigida solo si hay una zona irregular.
- **Anticoagulados y antiagregados** (BSG/ESGE 2021; donde difiere, ACG/CAG 2022): en «1 · Paciente» se marca qué toma, si lo suspendió, el riesgo de trombosis y el RIN; la app muestra la conducta para biopsias y para resecciones, y avisa en el hallazgo y en la segunda mirada. Orientativo: suspender o seguir se decide con quien indicó la medicación. El resumen para la IA lo incluye, sin datos personales.
- **Barra superior**: todos los botones secundarios más chicos en cualquier tamaño de pantalla.
- Los informes firmados antes no cambian.

## 0.3.26 (25-12-2026) · adjuntar el PDF de E-BA y los tres sectores siempre a la vista
- **Adjuntar E-BA:** en «4 · Cierre» de la VEDA se elige el PDF del protocolo de Barrett. Lo acepta solo si es de E-BA y el DNI coincide con el del estudio (la orden de histopatología no se adjunta). Si después se cambia el DNI, no deja firmar hasta corregirlo.
- Las hojas salen al final del PDF completo y del PDF del médico, **no** en la hoja simple del paciente. Se guardan junto a las fotos (hasta 8 hojas) y entran en la huella de la firma: cambiar una hoja rompe la firma.
- Entrega por QR: un informe con adjunto queda «En espera» hasta que el médico toque «Lo revisé: puede verlo».
- **Tablet y computadora:** recorrido, carga e informe siempre visibles, también con la tablet parada (desde 700 px de ancho). En el celular va uno por vez, con los botones de abajo.
- **Barra superior:** «Ejemplos», «Guardados» y «Segunda mirada IA» más chicos. La barra ya no tapa las columnas al deslizar.
- **Lectura y dedo:** grises, rótulos y botones verdes con más contraste; botones de 44 px en celular y tablet.
- Lo firmado antes conserva su huella. Sin cambios de reglas de Firebase.

## 0.3.25 (24-12-2026) · seis plazos corregidos
Salió de comparar LUMEN con el borrador del «Protocolo HRU de tamizaje y vigilancia endoscópica». Los plazos que tiene que validar el Servicio no se tocaron.
- **Pólipo sin resecar o solo biopsiado:** colonoscopía para sacarlo dentro de los 3 meses. **Resección incompleta o dudosa:** control del sitio a los 3-6 meses. Antes daba el plazo de la tabla (hasta 10 años). Un hiperplásico de menos de 10 mm no cambia nada. Los 3 meses son criterio de LUMEN (la guía solo dice que su tabla no vale).
- **Lynch y poliposis:** casillero nuevo en «Paciente» (VCC). Lynch, cada 2 años; poliposis, 1 a 2 años (ESGE 2019); con mala preparación, repetir en 3 meses. Si los antecedentes o la indicación lo nombran, hay que contestar para firmar.
- **Anastomosis:** pregunta por qué se operó. Si fue por cáncer: al año, a los 4 y a los 9 años de la cirugía, y después cada 5.
- **Kimura C3** cuenta como atrofia extensa: 3 años. **Extensa con familiar de 1.er grado con cáncer gástrico:** 1 a 2 años (MAPS III 2025).
- **Tabla USMSTF con colitis, proctitis o Crohn:** ya no agrega un control a 10 años. Con familiar con cáncer de colon queda en 5 años en las dos tablas.
- **10 o más adenomas:** sigue en 1 año, pero ahora dice que ese plazo es de la USMSTF; la ESGE pide consulta genética.
- Lo firmado antes no cambia: al firmar se guarda la versión del motor (`firmado.motor`) y lo que no la tiene usa las reglas anteriores. Prueba: `pruebas/prueba-plazos-0325.js`.

## 0.3.24 (24-12-2026) · el QR abre con el DNI correcto y «hallazgo importante» sin falsas alarmas
- El DNI se compara solo por sus números (`LUMEN_ENTREGA.num`): puntos, espacios o «DNI» adelante ya no cambian la llave. METRIA usa la misma función (`numDoc`).
- Si se corrige el DNI o la fecha con «Modificar informe», el mismo QR impreso pasa a abrir con el dato nuevo. El QR de otra persona no se toca.
- Al abrir la ventana del QR la app lo prueba como lo haría el paciente: «✓ Comprobado: abre». Lo que no abre se vuelve a entregar solo.
- La página del paciente dice qué pasó de verdad: DNI distinto, informe incompleto o falta de internet.
- «Hallazgo importante» muestra la frase que lo frenó. Entiende negaciones («sin signos de malignidad»); ante la duda, avisa. Prueba: `pruebas/prueba-delicado.js`.
- Sin cambios de reglas de Firebase ni del PDF.

## 0.3.23 (24-12-2026) · el tratamiento médico llega a METRIA
- La entrega con QR suma, por estudio, el tratamiento MÉDICO ordenado por diagnóstico (`LUMEN.tratamientoMedico`): remedios, dieta, medidas, derivaciones y las indicaciones del médico. Los procedimientos endoscópicos, las biopsias y los estudios no viajan: siguen en el informe.
- Va cifrado con la misma llave que el informe: solo se abre con el QR y el DNI. METRIA 1.12.0 lo muestra en «Tratamiento sugerido».
- Suma también, sin decir qué es, si el informe pide actuar pronto: METRIA lo pone en Urgente.
- `pruebas/prueba-tratamiento.js` tiene la decisión tomada para cada frase de tratamiento: al sumar una nueva hay que decidirla ahí.
- Los informes ya entregados siguen abriendo igual; el tratamiento aparece en los que se entreguen o corrijan desde esta versión.
- Sin cambios de reglas de Firebase ni del PDF.
- Tratamiento sugerido también en gastritis sin H. pylori y en hernia hiatal sin úlceras de Cameron, solo si hay síntomas. Lo firmado antes del 24-12 no cambia.
- «✎ Editar los textos»: todo lo que escribe la app (hallazgos, tratamiento, seguimiento, diferenciales, hoja del paciente, segunda mirada) se puede cambiar antes de firmar. Los casilleros aparecen solo al tocar el botón. Se guarda en `est.textos[clave] = { t, b, c }` (lo tuyo, lo que decía la app, cuándo) y se aplica en `evaluar()`. Si después cambian los datos, avisa; nunca pisa lo escrito. A la IA de afuera va siempre el texto de la app. Prueba: `pruebas/prueba-textos.js`.

## 0.3.22 (23-12-2026) · el próximo control llega a METRIA
- Al firmar con el QR del paciente activo, la entrega guarda por estudio tres datos nuevos: en cuántos meses es el próximo control (0 = no hace falta), si hay muestras en estudio y el día del estudio. Nunca el hallazgo ni el nombre. METRIA 1.11.0 los lee al sumar el QR.
- Si el informe tiene algo importante y no se cargó ningún plazo, no se manda «sin control»: METRIA avisa que hay que mirarlo en el informe.
- Los informes ya entregados siguen abriendo igual; el plazo aparece en los que se firmen o corrijan desde esta versión.
- Sin cambios de reglas de Firebase ni del PDF.

## 0.3.21 (23-12-2026) · preparación usada y botón «Sumar a METRIA»
- «Preparación usada» en la colonoscopia: tres opciones, FOSFO-DOM, PICOPREP y polietilenglicol 4 litros (las que indica METRIA). Un informe guardado con «Polietilenglicol 2 litros con ascorbato» u «Otra» la conserva y la sigue mostrando.
- Página del paciente (`paciente.html`): botón «Sumar a METRIA». Abre METRIA con el código del informe después del `#` (el navegador no lo manda a ningún servidor); METRIA lo suma a la lista del paciente, que lo confirma. No aparece cuando el médico mira «como paciente». Necesita METRIA 1.10.0.
- Sin cambios de reglas de Firebase ni del PDF.

## 0.3.20 (23-12-2026) · hojas sin cortes ni textos huérfanos
- PDF del paciente, «Qué vimos, qué significa y qué sigue»: una columna por gravedad, del mismo ancho y alto; si una gravedad tiene muchos hallazgos, cada gravedad va en su fila, centrada. Ninguna tarjeta se parte.
- Todas las hojas (médico, segunda mirada, fotos y paciente) miden una A4 exacta. `lumenHojas()` (en `pdf.js`, corre dentro del documento): achica hasta 92 %; si no entra, reparte por secciones enteras. La firma y el pie van siempre con la última sección. Solo se divide lo que ocupa más de una hoja, entre renglones y con «(continúa)».
- Las hojas de continuación del médico repiten nombre y DNI, y se numeran «hoja 1 de 2».
- «Tu médico te va a explicar…» en lugar de «Su médico…».
- Los informes ya entregados por QR quedan como fueron. Sin cambios de reglas de Firebase.

## 0.3.19 (22-12-2026, publicada) · QR para el paciente
- Un QR por paciente y día (DNI + fecha): sirve para la VEDA y la VCC. Archivos: `entrega.js`, `paciente.html`, y agregados en `app.js`, `nube.js`, `pdf.js`, `estilos.css`, `index.html`, `firestore.rules`.
- El informe se cifra en el equipo del médico (AES-256-GCM). La llave va en el QR después del «#» y se combina con el DNI; a `entregas` sube solo lo cifrado. `accesos` guarda la llave y la leen solo los médicos habilitados.
- Límite: no hay contador de intentos. Quien tenga el papel podría probar DNI; por eso el QR se anula si se pierde.
- Se entrega al firmar si el QR ya existe. Rojo, o cualquier mención de cáncer o lesión sospechosa: espera «Ya hablé con el paciente», y se vuelve a pedir en cada versión.
- El paciente recibe **exactamente** los PDF de LUMEN: «PDF para el paciente» y el del médico completo (con segunda mirada y fotos). No se le quita ni agrega nada. Vence a los 30 días.
- El sello de la firma ya no lleva el renglón de movimientos (salía sin la hora y cambiaba con cada uso): así el PDF de la app y el del paciente son iguales. La auditoría completa sigue en la app.
- La espera por malas noticias también mira la opinión de la IA y los avisos, porque ahora el paciente los lee.
- Da lo mismo crear el QR antes o después de firmar. Cada estudio (VEDA, VCC) aparece cuando está firmado.
- Se suma sola toda VEDA o VCC firmada con el mismo DNI y la misma fecha, aunque no se haya marcado al crear el QR.
- El paciente ve en pantalla las mismas hojas A4 del PDF de LUMEN (`LUMEN_PDF.documento`), achicadas al ancho del teléfono, con «Agrandar». No hay una segunda versión del informe.
- «Salir» (página del paciente) borra los informes de la pantalla y saca la llave de la dirección; cierra la pestaña si el navegador lo permite.
- Tarjeta del QR (`.tq` en `estilos.css`): ficha del paciente, visor del QR y recorrido Firmado → Entró → Leyó → Guardó por estudio.
- La ventana del QR se cierra con ✕ o «Cerrar» y muestra, por estudio: entró, leyó y guardó el PDF, con hora (colección `aperturas`, sin datos personales). «Ver como paciente» (`&m=1`) no cuenta. En el celular se anota cuando el paciente termina de guardar o compartir; en la computadora, cuando se inicia la descarga.
- «Guardar PDF» arma el archivo en el teléfono (`LUMEN_ENTREGA.pdf`): cada hoja A4 va como imagen, por eso el texto no se puede seleccionar. Se agranda con `zoom` y no con `viewBox`: Safari achicaba la hoja y corría las fotos. Si falla, queda la impresión como respaldo.
- Si la nube no contesta en 25 s, la ventana del QR avisa en vez de quedar esperando.
- Para publicar: republicar `firestore.rules` y probar con Firebase real y con celulares (iPhone y Android).
- Para probar: copiar `pruebas/qr-paciente/nube-simulada-qr.js` como `nube-config.js` SOLO en una copia.

## 0.3.18 (21-12-2026, publicada) · textos contra las guías
- Barrett con displasia de bajo grado sin ablación: 6 meses; si no hay displasia, 12 meses; con dos controles sin displasia, vuelve a la vigilancia del Barrett sin displasia (ESGE 2023).
- Pólipo hiperplásico gástrico: el «qué significa» depende del tamaño (≥10 mm puede tener displasia y conviene sacarlo).
- **Úlcera gástrica según la BSG 2026** (Mohamed y col., Frontline Gastroenterology 2026): nuevos campos «Biopsias tomadas» y «Otros signos de sospecha» (fondo de color irregular o con necrosis, pliegues interrumpidos, bordes que sangran al roce; los bordes irregulares ya estaban). LUMEN indica solo: sin biopsias, repetir dentro de las 2 semanas; con biopsias, control dentro de las 12 semanas; al menos 6 biopsias de borde y fondo (8 con signos de sospecha) y avisa si se tomaron menos; cita el puntaje de riesgo (tamaño, fuera del antro, edad). La úlcera duodenal no cambia. La próxima endoscopía puede darse en semanas (fecha exacta en el PDF). 12 controles nuevos (pruebas/prueba-ulcera.js).
- **Cada hallazgo nombra su guía**: Mallory-Weiss (ESGE 2021), estenosis esofágica (BSG 2018: biopsias de toda estenosis), divertículos (AGA 2021: colonoscopía 6-8 semanas tras diverticulitis), cándida (IDSA 2016: fluconazol 200-400 mg 14-21 días), Zenker (ESGE 2020: tratamiento endoscópico flexible primero, Z-POEM solo en investigación), acalasia (ACG 2020), cuerpo extraño (ESGE 2016), lesión subepitelial y lipoma (ESGE 2022), gastropatía portal (Baveno VII), deformidad bulbar (Maastricht VI), proctitis actínica (ASCRS 2018), anastomosis (ESGE/ESDO 2019 y USMSTF 2016: tras cáncer colorrectal, 1-3-5 años), hernia hiatal (SAGES 2024, «cómo seguir» según síntomas). Sin guía de sociedad: herpes, anillo de Schatzki y divertículo duodenal (no se inventa cita). 16 controles nuevos (pruebas/prueba-guias.js).
- Modo noche: los avisos rojo, naranja y azul de las tarjetas y los recuadros dentro de la hoja del informe se leen (antes la letra y el fondo quedaban del mismo tono).
- Hernia hiatal: se saca «o si es muy grande» (no figura en la guía); se opera solo en casos seleccionados, sobre todo con síntomas que no ceden (SAGES 2024).

## 0.3.17 (21-12-2026, publicada)
- Hoja del paciente con **semáforo**: las explicaciones van de menor a mayor gravedad, en columnas parejas, sin huecos; arriba un renglón con lo normal. Una sola terminología de gravedad en toda la app (Sin importancia · Leve · Requiere tratamiento o control · Importante: actuar pronto; en los dibujos: Normal · Leve · Tratamiento o control · Actuar pronto). Las líneas de cada grupo describen, no indican tratamiento.
- Úlcera péptica sin estigmas de alto riesgo: pasa de «Leve» a «Requiere tratamiento o control».
- Colitis ulcerosa: vigilancia de displasia según ECCO 2017 (8G): extensa con actividad grave, 1 año; extensa con actividad leve o moderada, 2-3 años (fecha a los 2); sin esos factores, 5 años. Aviso con los factores que la app no registra (CEP, estenosis, displasia previa, pseudopólipos, familiar con CCR).

## 0.3.16 (21-12-2026, publicada) · lo de la VEDA, adaptado a la colonoscopía
- **Colitis ulcerosa**: la extensión (Montreal) y los años de enfermedad se marcan una sola vez (en el primer segmento); el Mayo va en cada segmento. El informe dice el Mayo de cada segmento y el **Mayo global** (el del segmento más afectado). El diagnóstico, el tratamiento y el control salen de ese Mayo global y aparecen una sola vez. Un frasco por segmento.
- **Enfermedad de Crohn**: posquirúrgico y Rutgeerts se marcan una sola vez. El texto ya no muestra códigos internos («gr», «nofranq»): dice «úlceras grandes / profundas», «estenosis no franqueable». El aviso de falta de Rutgeerts sale una vez.
- **«?» de ayuda en el colon**: pólipo (tamaño, cantidad, Paris/NICE, resección, recuperado, histología), divertículos, colitis (Mayo, Montreal), Crohn (Rutgeerts, úlceras, estenosis), lesión tumoral, angiodisplasia, y en ciego, íleon y recto.
- **Glosario del paciente**: antes era siempre el mismo (pólipo, biopsia, divertículo / úlcera, H. pylori, hernia). Ahora muestra solo las palabras de lo que de verdad aparece en su informe, en VEDA y en colon.
- Hoja del paciente: cada número lleva el color de su propio hallazgo, igual que en el dibujo. Con colitis en varios segmentos, el texto dice cuánto en cada uno («en el recto, inflamación moderada; en el colon sigmoides, inflamación leve»).
- Hoja del paciente (VEDA y colon): hallazgos iguales pero de distinta gravedad ya no se juntan en una tarjeta (ej.: una úlcera Forrest Ib y otra III; várices, divertículos, hemorroides, angiodisplasias, Crohn). Solo la colitis se junta, porque su texto ya cuenta cada segmento. En la vista Paciente de la app, un punto por hallazgo con su color. En «Diagnósticos diferenciales», cada número con su color.
- Guías sin «ECCO» repetido. Ejemplo nuevo: «VCC · colitis ulcerosa en vigilancia (Mayo por segmento)».
- Prueba nueva: `pruebas/prueba-colon.js` (28 controles).

## 0.3.15 (21-12-2026) · publicada (incluye 0.3.14)
Ideas tomadas de proyectos de GitHub con más de 1000 estrellas (solo la idea, código propio):
- **Tarjetas que entran y salen** (idea de auto-animate): el hallazgo nuevo aparece con un destello corto, el que se quita se va deslizando y al cambiar de estación el editor se nota. Respeta «reducir movimiento» del sistema.
- **Atajos de teclado** (idea de hotkeys-js): N = normal y seguir; → ← = estación siguiente o anterior sin marcar; 1 a 4 = Hill en Cardias; ? = ayuda de atajos. No actúan mientras se escribe en una casilla. En la estación hay una línea que los recuerda (no aparece en celular o tablet).
- **Buscador rápido** (idea de cmdk): ⌘K / Ctrl+K o «/», o el botón «⌕ Buscar hallazgo o estación» arriba del catálogo. Escribís «barrett» o «antro pólipo» y con Enter se agrega en esa estación (primero la estación donde estás); también lleva a una estación o a una solapa.

## 0.3.14 (21-12-2026) · publicada con 0.3.15

- **Unión GE con tres distancias desde la arcada dentaria**: línea Z (límite de la mucosa, histológico), unión gastroesofágica (límite anatómico, extremo superior de los pliegues gástricos) y pinzamiento diafragmático (el hiato del diafragma). Con eso la app calcula sola:
  - **la hernia hiatal** = pinzamiento − UGE. Si da 2 cm o más agrega sola «Hernia hiatal» con esa medida; si después las distancias dan menos, la saca (solo si la agregó ella).
  - **sospecha de Barrett** si la línea Z queda 1 cm o más por encima de la UGE: avisa y ofrece «Agregar Esófago de Barrett» con la Praga M ya puesta.
  - avisa si una distancia es imposible (Z por debajo de la UGE, pinzamiento por encima, números fuera de 15-60 cm).
- **Cardias (retrovisión)**: la válvula de Hill y las erosiones de Cameron se marcan ahí, no dentro de la hernia. Se informan una sola vez, en el Cardias. Con hernia, el Hill es obligatorio y dice dónde se marca.
- Cargar las distancias o el Hill deja la estación como evaluada.
- **«?» en cada dato** de esas dos estaciones y en el nombre de cada estación: en la computadora se abre un globito al pasar el mouse; en el celular, al tocarlo. Vale para todos los «?» de la app. Los «?» no frenan el Tab entre casillas.
- PDF del médico: renglones «Unión gastroesofágica: desde la arcada dentaria…» y «Cardias: en retrovisión…»; la hernia muestra los cm calculados. Decimales con coma.
- Informes viejos (Hill dentro de la hernia) se leen igual. Importar informe lee las distancias, el Hill y Cameron.
- Ejemplo de VEDA con distancias (37 / 37 / 40) y Hill III.
- Revisión HUMANOIDE, DISEÑO y FUNCIÓN antes de subir (21-12):
  - Al escribir un número en un hallazgo (por ejemplo la Praga C) la tarjeta se actualiza sola («Faltan…» y el renglón rojo) sin perder el Tab.
  - Las distancias se ven en el informe aunque la hernia esté sin completar; con el Barrett cargado no se repite «sospecha».
  - Si quitás la hernia que se agregó sola, el recuadro ofrece «Agregar Hernia hiatal». Letras en una distancia: avisa.
  - El globito del «?» siempre entra en la pantalla (medido en 13 tamaños, 21 globitos cada uno).
  - **Tres columnas desde 981 px de ancho** (antes desde 1181): en la Mac y notebooks el informe ya no baja al final.
- Prueba fija nueva: `pruebas/prueba-reparos.js` (26 casos).
- Archivos que cambian: `motor.js`, `app.js`, `pdf.js`, `importar.js`, `estilos.css`.

## 0.3.13 (21-12-2026) · publicada

- **«Gastritis» a secas**: si no marcás atrofia ni metaplasia, el informe y el PDF dicen «Gastritis» (ya no «Gastritis · atrofia · metaplasia» ni «Kimura 0»). Ese nombre largo queda solo en el botón para agregar el hallazgo.
- **Atrofia y metaplasia por región**: nuevo campo «En esta región se ve» (Atrofia / Metaplasia intestinal), que se marca en cada región donde aparezca (techo, antro…). El PDF dice «Gastritis con atrofia», «Gastritis con metaplasia intestinal» o las dos. Kimura-Takemoto sigue siendo una sola para todo el estómago (es la extensión). Si marcás atrofia en una región y Kimura dice «Sin atrofia», avisa.
- **Metaplasia en antro y cuerpo = extensa** → control a los 3 años (MAPS III 2025). Metaplasia solo en una zona y sin factores de riesgo → sin vigilancia. Metaplasia sin Sydney también avisa.
- **Biopsias por región fuera de Sydney**: nuevo campo «Biopsias de esta región» (Mucosa · Para H. pylori). Cada región con biopsias va a su propio frasco («Biopsias de mucosa gástrica, antro (histología y H. pylori)») y en «Tratamiento realizado» del PDF. Si hay biopsia para H. pylori y figura «No evaluado», pide marcar «Test pendiente».
- PDF del médico: las regiones que continúan un mismo cuadro dicen «(continuación)».
- PDF del paciente: los números juntos (1·2·3…) ya no se deforman: van redondos, arriba del nombre de las regiones.
- Importar informe: lee «atrofia», «metaplasia», «biopsias» y «ureasa/Giemsa» y las pone en la región; «Sydney» solo si el informe lo dice.
- Ejemplo «VEDA · úlcera con vaso visible y H. pylori» (app y maqueta del PDF): antro con atrofia y Sydney, cuerpo con metaplasia intestinal y biopsia de mucosa (frasco 2), para ver lo nuevo.
- Prueba fija nueva: `pruebas/prueba-gastritis-region.js` (20 casos).
- Archivos que cambian: `motor.js`, `app.js`, `pdf.js`, `importar.js` (y `maqueta-pdf.html`, que es solo de prueba y no hace falta subir).

## 0.3.12 (21-12-2026) · publicada

- VEDA: **Biopsias Sydney** y **Helicobacter pylori** se marcan una sola vez por estudio. Si hay «Gastritis · atrofia · metaplasia» en varias regiones (fondo, cuerpo, antro, píloro…), se preguntan en una sola; en las demás aparece «se marca una vez, en …». Un solo frasco Sydney, una sola indicación de erradicar y un solo aviso de «H. pylori no evaluado» o «Atrofia sin Sydney». Los estudios viejos con el dato repetido se leen bien (manda el «Sí» / «Positivo»).
- Vista «Informe»: si varias regiones dan el mismo diagnóstico, pronóstico o seguimiento, la frase sale una sola vez (el PDF ya lo hacía).
- **Kimura-Takemoto, EGGIM y factores de riesgo gástrico** también se marcan una sola vez (son de todo el estómago). Por región queda solo «Signos». En la tarjeta de las otras regiones aparece un solo renglón: «Se marca una sola vez, en fondo gástrico: Kimura-Takemoto C2 · H. pylori Positivo · Sydney Sí».
- Lo mismo para los cuadros que abarcan varias regiones: **Los Ángeles** (esofagitis), **Barrett** (Praga, displasia, Seattle), **hernia hiatal**, **várices esofágicas**, **esofagitis eosinofílica** (EREFS y biopsias), **GAVE** y las **biopsias de celiaquía**. Si todo el hallazgo se carga en otra región, la tarjeta dice «Es el mismo cuadro que ya cargaste en…» y en la descripción figura «Continuación del hallazgo descripto en…». Mientras la primera región no esté completa, la otra muestra «Se completa allá» y no suma pendientes.
- Las **úlceras** siguen pidiendo Forrest en cada una (cada úlcera puede ser distinta) y siguen siendo frascos aparte.
- Estudios viejos con el dato repetido y distinto: manda el más importante (el grado más alto, «Sí», «Positivo», el número mayor).
- Hoja del paciente (pantalla y PDF): el mismo cuadro en varias regiones va en **una sola tarjeta** («Fondo gástrico, cuerpo gástrico y antro», con los números 1·2·3 del dibujo); «Vimos una cosa» en singular.
- Segunda mirada: el mismo aviso sale una vez (con «en N hallazgos» si viene de hallazgos distintos, por ejemplo dos úlceras); los diagnósticos diferenciales iguales, una vez. El resumen para la IA no repite conclusiones.
- Prueba fija: `pruebas/prueba-una-vez.js` (42 casos).
- Archivos que cambian: `motor.js`, `app.js`, `pdf.js` y `estilos.css`.

## 0.3.11 (20-12-2026) · publicada

- **«✎ Marcar» más fácil de encontrar.** En la vista «Informe», arriba de las imágenes, aparece **«✎ Marcar las fotos»**, que lleva directo a «4 · Cierre», donde cada foto tiene su «✎ Marcar». Solo se ve si el informe se puede modificar (borrador o versión nueva en curso).
- **Informe firmado:** ya no muestra «✎ Marcar» ni «✕» sobre las fotos, porque estaban en gris y no respondían. En su lugar dice: «El informe está firmado: para marcar las fotos tocá «Modificar» (arriba), escribí el motivo y aparece «✎ Marcar» en cada foto».
- **«Guardados»:** «Ver estudio» y «Borrar» ya no se parten en dos líneas. En celular bajan juntos a su propio renglón.

## 0.3.10 (20-12-2026) · publicada

**Seguir una lesión de un estudio al siguiente.**
- Al escribir el **DNI** en «1 · Paciente», la app busca los informes **firmados** anteriores de ese paciente, del mismo tipo (VCC o VEDA), en este equipo y, con cuenta, en la base de la Unidad. Muestra hasta los 3 más recientes: fecha, endoscopista, cuántas lesiones hay para controlar y «Ver fotos» (con sus marcas).
- **Sin DNI**, busca por apellido y nombre más fecha de nacimiento, pero **no muestra nada hasta que el médico confirme** «Sí, es el mismo paciente» (o «No es»).
- Cada lesión anterior (las que no eran normales) aparece en **su estación del recorrido** con el signo ↺ (coral: falta anotar; verde: ya anotada). En esa estación se elige cómo está hoy:
  - si se había resecado: «Cicatriz sana», «Lesión residual o recidiva» o «No se encontró el sitio»;
  - si no: «Sin cambios», «Mejoró», «Empeoró o creció» o «No se vio».
- Si hay recidiva o empeoró, la app recuerda cargarla también como hallazgo (así entra en el tratamiento y en el próximo control).
- Lo anotado sale en el informe («Control de lesiones de estudios anteriores») y en el PDF del médico, una fila corta por lesión dentro de «Detalle de hallazgos». La firma electrónica también lo cubre.
- Arreglo: en 0.3.9 (sin publicar) el botón «✎ Marcar» compartía un nombre interno con el botón para pasar a la estación siguiente, y ese botón dejaba de andar. Corregido y probado.

## 0.3.9 (20-12-2026) · sin publicar

**Marcar sobre la foto** (en «4 · Cierre» → Imágenes, botón «✎ Marcar» en cada foto).
- Tres herramientas: **flecha** (se arrastra desde donde nace hasta la lesión), **círculo** (de una esquina a la otra, rodea la lesión) y **regla** (de punta a punta; se escribe cuántos mm estima el endoscopista: la foto sola no da la medida, se compara con la pinza o el asa abiertas).
- «Deshacer», «Borrar todas», «Cancelar» y «Guardar marcas». No se guarda una regla sin su medida.
- Las marcas se guardan aparte: **la foto original no se toca** y se pueden cambiar o quitar mientras el informe no esté firmado.
- Se ven en la miniatura, en la vista del informe y en la hoja «Imágenes del estudio» del PDF, en amarillo con borde oscuro (se distinguen sobre la mucosa).
- Forman parte de lo que cubre la firma electrónica (si se cambia una marca, cambia la huella) y viajan con el estudio a «Guardados» y a la base en línea.
- Probado en celular parado y acostado, tablet, computadora y modo noche.

## 0.3.8 (20-12-2026) · sin publicar

**Explicación para el paciente en potencial** (pedido de Claudio: no se puede asegurar que una lesión sea benigna o que no vaya a transformarse).
- «Qué vimos» y «Qué significa» ya no afirman certezas: «parece», «podría», «según lo que se sabe hoy». Ejemplos:
  - pólipo hiperplásico: «Por su aspecto parece un pólipo benigno que, según lo que se sabe hoy, no tendería a transformarse en cáncer. Lo confirma el análisis de la muestra.» (con la anatomía patológica cargada: «El análisis lo informa como…»; sin muestra, sin la última frase);
  - adenoma o serrado: «Parece ser el tipo de pólipo que, con los años, podría transformarse. Según lo que se sabe hoy, sacarlo completo reduciría mucho ese riesgo.» (si no se sacó: «Por eso conviene sacarlo; su médico le indicará cómo.»);
  - también Barrett, úlcera, gastritis, pólipos gástricos, estenosis, divertículos, lipoma, candidiasis y tumor de colon.
- Pie de la hoja del paciente: «Este resumen explica tu informe en palabras simples y según la evidencia médica actual. No reemplaza la consulta con tu médico.»
- Glosario: «Pólipo: … se saca para estudiarla y para que no crezca».
- La hoja del paciente sigue entrando en una sola carilla A4 (medido en los 3 ejemplos).

## 0.3.7 (20-12-2026) · publicada

**Importar un informe ya hecho** (botón «Importar», al lado de «Nuevo»; en la computadora también se puede soltar el PDF encima de la app).
- Se adjunta el PDF de una VEDA o VCC (o una foto del informe en papel). La app lee sola los datos del paciente, la calidad (Boston, ciego, sedación, técnicas), los hallazgos con sus clasificaciones (París, NICE, tamaño, distancia al margen anal, resección) y la próxima endoscopía.
- El texto se lee **en el equipo**: no se manda a ningún servidor (pdf.js y Tesseract, gratis; solo se descargan las librerías). Si la descripción viene como imagen, se lee con reconocimiento de letras.
- Las **fotos del endoscopio** se copian solas (hasta 12; antes el límite era 8). Se descartan la firma, el sello, los logos y el texto escaneado: una foto del endoscopio siempre tiene color.
- El desarrollo se pasa por la **IA de Chrome del equipo** (gratis) solo para corregir ortografía. Si la IA cambia algún número, se descarta su versión. Si en el equipo no hay IA de Chrome, queda el texto leído y se puede corregir con un botón o a mano.
- Tarjeta **«Informe importado»** arriba del editor:
  - las diferencias con lo que sugiere la app (por ejemplo, tu informe: control en 1 año; la guía: 3 años), con «Usar la de mi informe» o «Usar la de la app»;
  - lo que la app completó por su cuenta, con un enlace a cada lugar;
  - lo que falta para firmar y el texto leído del archivo.
- Cada hallazgo importado muestra la frase original del informe.
- Se firma y se guarda como cualquier informe («Guardados», QR, auditoría con la línea «Informe importado»).

**Próxima endoscopía con criterio del endoscopista** (en «4 · Cierre», para todos los informes):
- Se elige entre lo que sugiere la app y tu propio intervalo, con su motivo.
- El PDF del médico y el del paciente usan tu criterio; el del médico aclara «La guía sugería…».

**Descripción del endoscopista**:
- Es el campo «Desarrollo del informe», en el cierre.
- Sale en el PDF del médico, arriba de las imágenes (o en la primera hoja si no hay fotos).
- Con más de 4 fotos, la hoja de imágenes pasa a 3 columnas para que entren las 12.

Repaso DISEÑO, FUNCIÓN y HUMANOIDE (20-12), con arreglos:
- Celulares bajos (SE, Android chico): la barra de arriba ocupaba más de media pantalla y tapaba el informe; ahí ahora sube con la página.
- Botones de la tarjeta y de la ventana de error a 44 px; etiqueta «Importado» a 12 px; textos grises con más contraste.
- Errores del lector siempre en castellano (antes salía «Invalid PDF structure»).
- Foto de un informe en papel: el nombre ya no arrastra el DNI y avisa que las imágenes del endoscopio hay que agregarlas a mano.
- Tocar dos veces «Importar» ya no abre dos lecturas a la vez.
- Mientras falten datos de un hallazgo, la tarjeta no muestra un intervalo provisorio que confunda (decía «10 años»).
- Tocar una duda lleva directo al casillero que falta, con un destello; la duda queda marcada con ✓.
- La tarjeta completa se ve en «1 · Paciente»; en las otras pestañas queda un renglón «Revisión del informe importado · ver».
- Si el médico cambia el intervalo a mano, pasa a decir «Mi criterio».
- Al modificar un informe firmado, la revisión queda plegada.
- El botón se llama «Importar informe» para los lectores de pantalla.
- Fotos del endoscopio soltadas encima de un estudio que se está cargando: se suman a sus imágenes (no se toman como un informe en papel). Un PDF soltado se importa; una sola foto con la pantalla vacía se toma como foto del informe.
- Comparado con 0.3.6 (20-12): el motor da lo mismo en 2183 estudios (hallazgos, intervalos, alertas, faltantes, texto para la IA y diferenciales) y los PDF de los ejemplos salen con el mismo texto. Lo nuevo de la carga a mano: el bloque «Próxima endoscopía» del cierre (de entrada en «Lo que sugiere la app»), el desarrollo opcional y hasta 12 imágenes.

Probado con un informe de VCC de prueba en PDF: lectura completa, 11 fotos sin la firma, firmado, en Guardados y con PDF del médico y del paciente en A4. Pantallas probadas: celular vertical y horizontal, tablet y computadora, también en modo noche. No se probó en Windows de verdad ni con la IA de Chrome encendida.

## 0.3.6 (20-12-2026)
- **PDF rediseñado (VEDA y colonoscopía, hoja del médico y del paciente)**: «atlas» del recorrido con el dibujo anatómico grande al centro (estómago y duodeno con pliegues; marco colónico con haustras, ciego, apéndice e íleon) y las tarjetas de la conclusión repartidas a los dos costados, parejas, cada una unida a su estación con una línea curva del color del hallazgo. Las tarjetas tienen borde completo y el número sobre el borde.
- «Detalle de hallazgos» con títulos: Topografía · Lesión hallada · Tratamiento realizado.
- **Próxima endoscopía sugerida** resaltada (calendario con mes y año, motivo, «provisorio hasta la patología»). **Muestras de anatomía patológica** en un recuadro azul destacado, con los frascos numerados y el n.º del hallazgo del mapa. El tratamiento y las muestras se acomodan solos para que no queden huecos.
- Firma más grande; el pie se compacta cuando lleva el sello con QR para que todo entre en una hoja (probado: el QR impreso se lee).
- Segunda mirada: alertas sin repetir y **diagnósticos diferenciales explicados con su fuente** (cita y enlace DOI, verificados en Crossref).
- **«Guardados» ordenados por apellido** de la A a la Z.
- Colonoscopía: botón **«No canulado»** en el íleon terminal. La estación queda fuera del 100 % y se puede firmar igual; el informe dice «Íleon terminal no canulado».
- Sin sombras difuminadas al imprimir (algunos visores las mostraban como cuadrados grises).

## 0.3.5 (19-12-2026)
- «Firmar» apagado ya no queda mudo: al tocarlo muestra «Para firmar falta completar» con cada dato que falta (paciente, calidad, estaciones sin evaluar, campos de cada hallazgo y la firma del endoscopista); cada renglón lleva a su lugar. Debajo del círculo dice cuántos datos faltan. La firma dibujada o subida ahora cuenta en el porcentaje (antes llegaba al 100 % sin firma y el botón no hacía nada).
- Várices esofágicas con la clasificación de **Paquet** (I a IV, con su explicación). I-II se toman como pequeñas y III-IV como grandes para la conducta de Baveno VII. Los informes viejos con «pequeñas/grandes» siguen valiendo igual.
- Esofagitis con la clasificación de **Los Ángeles** escrita en cada opción (A a D).
- Nuevo hallazgo del antro y el píloro: **GAVE (ectasia vascular antral)**, con patrón (estriado, difuso, nodular), sangrado, contexto (cirrosis, esclerodermia, insuficiencia renal) y tratamiento (APC, ligadura, radiofrecuencia). Conducta, control al mes si se trató por sangrado y aviso de diferenciarla de la gastropatía hipertensiva portal.
- PDF rediseñado en «Mapa del recorrido» y «Conclusión»: el mapa ya no tapa el comienzo del esófago, tiene leyenda de colores y un resumen (estaciones revisadas, con hallazgos, frascos). La conclusión va **en el orden del recorrido** (VEDA de esófago a duodeno; VCC como la columna Recorrido), agrupada por órgano, con la estación debajo de cada diagnóstico; el mismo diagnóstico en dos estaciones va en un solo renglón con sus dos números. La numeración del mapa, el detalle y la hoja del paciente siguen ese mismo orden. La conclusión escrita por el endoscopista va aparte, con su título.
- En el PDF el detalle de hallazgos muestra Paquet, signos rojos, el patrón del GAVE y su tratamiento.

## 0.3.2 (19-12-2026)
- «Indicadores» de la solapa Calidad se actualizan mientras se escribe: el aviso «Falta el tiempo de retirada» desaparece apenas se carga el número (antes quedaba hasta cambiar de solapa).
- Tiempo de retirada, duración, fotos y edad aceptan «14 min» o «7,5»: al salir del casillero queda solo el número; teclado numérico en el celular.
- Los casos de «Ejemplos» no se guardan en «Guardados» ni se suben a la base, aunque se firmen; los que ya estaban en este equipo se borran solos al abrir «Guardados».
- Debajo de la firma (pantalla, informe y PDF) va el nombre y la matrícula de quien firma; con cuenta conectada, al firmar se toman los de la cuenta.
- «Segunda mirada por IA» (solapa «2.ª mirada IA», informe y PDF) con deslinde de responsabilidad: herramienta de apoyo, no dispositivo médico certificado, no reemplaza criterio, diagnóstico ni responsabilidad del médico; el diagnóstico definitivo es de anatomía patológica u otros estudios.
- «Modificar informe» solo con la cuenta que firmó: sin cuenta pide ingresar; con otra cuenta lo bloquea. Cada intento queda en la auditoría.
- Con base de la Unidad, sin cuenta no se escribe ni se firma ni se ve «Guardados»: aparece «Ingresá para escribir un informe»; los ejemplos siguen libres. Al salir, el informe en curso se guarda y la pantalla se limpia.
- Reglas: la versión 2 en adelante de un informe solo la crea la cuenta que subió la anterior; «reemplazada por» solo lo marca quien firmó (hay que volver a publicar `firestore.rules`).
- Arriba de las solapas Médico / Paciente / 2.ª mirada por IA / Escalas: «Vista del informe del estudio · elegí cómo verlo».
- El número rojo de «2.ª mirada por IA» explica al pasar el mouse cuántos avisos son importantes y cuántos a revisar.
- Pólipos de colon: secciones «Descripción óptica · cromoendoscopia digital (BLI / LCI)», «Descripción óptica de lesión serrada» e «Impresión y conducta»; distancia al margen anal (MA) y «Marcación con tinta china (tatuaje)».
- Cada sigla (París, LST, NICE, JNET, Kudo, WASP, Forrest, Los Ángeles, Praga, Hill, Kimura, EGGIM, Sydney, Seattle, Sarin, Goligher, Mayo, Montreal, Rutgeerts, MESDA-G/VS, EREFS…) tiene debajo su explicación para el clínico; en el informe, NICE/JNET/Kudo/WASP van con su significado.
- «Anatomía patológica (cuando llegue)» en un recuadro aparte: para completar más adelante, no forma parte del informe de hoy.
- 0.3.4 · Modo noche «☾ Sala»: las opciones marcadas (Sí/No, escalas, chips, sedación) se ven en verde agua; antes quedaban casi invisibles.
- 0.3.3 · Borradores: un estudio abierto sin escribir nada (sin nombre, DNI, indicación, recorrido, hallazgos ni fotos) ya no se guarda ni se sube. En «Guardados», tus borradores sin firmar tienen «Borrar» aunque estén solo en la nube; se borran del equipo y de la nube. Los de otro médico y los firmados no se pueden borrar.
- El círculo de completitud explica su número al pasar el mouse o tocarlo: la fecha de hoy y el endoscopista de la cuenta ya vienen cargados, por eso no arranca en 0 %.
- Diseño (19-12): letra mínima de 12 px; botones de 44 px para el dedo en celular y tablet; la explicación de cada sigla se abre con «?» (queda abierta mientras se trabaja); dibujo de cada forma de París en sus botones; botón «☾ Sala» para el modo noche (la pantalla se oscurece, la hoja del informe sigue clara y el PDF sale igual; se recuerda en ese equipo).
- PDF: si el informe ocupa más de una hoja A4, la continuación se imprime con su margen y sin partir tarjetas ni renglones.
- «Cómo calcular la próxima colonoscopía»: al elegir ESGE o USMSTF los intervalos se calculan solos; la opción de 10 o 5 años para la colonoscopía normal es aparte y opcional.
- Revisión HUMANOIDE/FUNCIÓN/DISEÑO (19-12): doble toque en «Firmar» ya no firma dos veces; el correo del médico no sale impreso (solo en la auditoría); sin cuenta, «Nuevo» pide ingresar y en el celular se ve primero «Ingresá»; celular de 320 px y acostado sin nada que se salga; tamaños de hallazgos aceptan «12 mm» o «7,5».
- En «4 · Cierre», debajo de la firma: aclara que el código y el QR se generan al tocar «Firmar informe».

## 0.3.1 (19-12-2026)
- Botón de la cuenta con LED: verde = conectado, naranja = hay informes sin subir, rojo = sin cuenta o sin conexión; muestra iniciales y nombre de quien entró.
- Al entrar, los informes nuevos se completan con nombre, matrícula y firma de la cuenta. La firma queda en la cuenta (`firmas/{uid}`) y sirve en cualquier equipo.
- «Subir imagen de mi firma»: saca el fondo, recorta y la guarda. El sello dice con qué cuenta se firmó.
- Reglas: se agregó `firmas/{uid}` (hay que volver a publicar `firestore.rules`).

## 0.3.0 (18-12-2026)
- Base en línea opcional con Firebase (`nube.js`, `nube-config.js`, `firestore.rules`, guía en `GUIA-FIREBASE.md`): ingreso por endoscopista habilitado, subida al guardar/firmar/abrir «Guardados», búsqueda en la nube desde cualquier equipo, fotos solo al abrir, QR verificable desde cualquier celular y aviso de versión reemplazada.
- Arreglo: en un equipo sin datos la app no arrancaba (0.2.2 sin publicar).

## 0.2.2 (18-12-2026)
- Firma electrónica con código, huella y QR; página `verificar.html`.
- Auditoría encadenada imborrable, visible en el informe y descargable.
- Informe firmado bloqueado: modificar con motivo, versiones guardadas y leyenda «Modificado por … el … · Motivo …» en app y PDF.
- Base de informes con buscador; fotos solo al abrir el estudio; la lista vieja se pasa sola a la base.
- PDF: hoja «Segunda mirada» aparte con la opinión de IA completa; leyenda legal (Leyes 17.132, 26.529/26.742, 25.326); todo entra en A4.
- Diseño: solapas del informe como control segmentado con íconos; tarjetas y sello sin franjas de color.

## Probar
- Motor: `jsc pruebas/prueba-motor.js` (32 casos).
- Vista previa: entrada «lumen» (puerto 9630) sirviendo una copia en el scratchpad.

## 0.2.0 (18-12-2026)
- PDF nuevo (pdf.js): hoja del médico con mapa del recorrido numerado, conclusión, seguimiento en línea de tiempo, calidad, detalle sin repetidos, tratamiento, frascos y Segunda mirada (revisión automática + opinión de IA guardada); hoja del paciente con frase y semáforo, mapa, próximo control, tarjetas y guardia; hoja de imágenes si hay fotos. Se abre en vista previa y se imprime o guarda como PDF.
- Encabezado «Unidad de Endoscopía Digestiva · HRU»; equipo Fujifilm EP-6000 con BLI, BLI brillante, LCI y FICE (aviso si se marca BLI/LCI con serie 600/500).
- Sedación y anestesia en bloque propio (nivel, drogas, ASA, a cargo de, tolerancia, eventos).
- Ajustes de próxima colonoscopía explicados; USMSTF respeta el rastreo de 5 años de la unidad.
- Botón «✦ Segunda mirada IA» siempre visible; la respuesta de Gemini se puede pegar y queda en el informe.

## 0.2.1 (18-12-2026)
- Aclaración en el informe, el PDF del médico y el del paciente: los diagnósticos ópticos con el endoscopio y la cromoendoscopía digital son orientativos y deben corroborarse o rectificarse por histopatología u otro estudio que indique el médico tratante.
- La firma ya no se pierde al moverse entre estaciones o solapas ni al guardar la opinión de la IA.
- Segunda opinión con IA como un buscador: la pregunta viene escrita con el caso anónimo, se puede editar y «✦ Preguntar» abre el Modo IA de Google con la respuesta. También ChatGPT, Gemini (copia y abre) y la IA de Chrome si está. La respuesta se pega y queda en el informe y el PDF.
- Logo nuevo (luz del colon con su luz al fondo y un punto coral de hallazgo): en la barra, en el PDF, en la pestaña y como ícono al instalarla (Dock de la Mac, celular). manifest.webmanifest y carpeta iconos/.

