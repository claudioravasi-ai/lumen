# LUMEN · Informe endoscópico

App para el informe diario de VEDA y VCC: el endoscopista recorre la «línea» estación por estación, carga cada hallazgo con su clasificación, y la app arma sola:

- **Informe médico** (descripción por segmento, frascos numerados, diagnóstico, pronóstico, tratamiento aconsejado y seguimiento con fecha).
- **Versión para el paciente** (qué vimos, qué significa, qué sigue, próximo control y señales de alarma).
- **Segunda mirada**: revisión automática de coherencia (p. ej. NICE 1 con «adenoma», WASP ≥2, JNET 2B resecado en fragmentos, Forrest IIa sin hemostasia, Barrett sin Seattle, Boston inadecuado, retirada < 6 min) + segunda opinión con IA gratuita (IA del navegador Chrome o copiar a Gemini) usando un resumen **sin nombre, DNI ni fechas**.
- **Clasificaciones**: París, LST, NICE, JNET, Kudo, WASP, Los Ángeles, Praga, Hill, Forrest, Baveno/Sarin, Kimura-Takemoto, VS/MESDA-G, EREFS, Boston, Mayo, Rutgeerts, Goligher.

El botón **Firmar** se enciende recién cuando el informe está 100 % completo (todas las estaciones evaluadas y los datos obligatorios). Si hay advertencias importantes, pide confirmación y deja constancia.

Guías del motor (las mismas ya verificadas en METRIA): ESGE 2020 / USMSTF 2020 (pólipos), ESGE 2019 (preparación), ESGE 2023 (Barrett), MAPS III 2025 (estómago), ACG 2022 (ERGE), ESGE 2021 (HDA), Baveno VII, ECCO.
Rastreo de bajo riesgo: 10 años (ESGE) o 5 años (criterio del consultorio), se elige en «4 · Cierre».

Tomado de apps anteriores: campos del «Formulario Web definitivo» del HRU (procedimiento, sedación, equipo, tecnología, preparación, hallazgos frecuentes, fotos, firma) y del protocolo de Barrett; formularios de la charla de ChatGPT (pólipos serrados, LST, EMR/ESD, VS/MESDA-G).

## Datos
Todo queda en el equipo (localStorage). No hay servidor ni base de datos. No usa la API paga de Claude.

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
