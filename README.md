# Simulador energético de pequeñas plantas industriales (PI4)

**Autora:** Gabriela Gómez Brol · Facultad de Ingeniería, Universidad del Istmo · ggomezb@unis.edu.gt

Simulador de eventos discretos que calcula, minuto a minuto, la energía eléctrica de tres pequeñas plantas industriales (panadería, taller textil y carpintería) y compara dos versiones de cada una con la misma demanda:

- **Versión teórica (base):** máquinas, procesos y tiempos tomados de fichas técnicas, literatura y estimaciones documentadas.
- **Versión mejorada (propuesta):** la versión teórica más mejoras de operación (horarios productivos, orden de producción, reglas de apagado y programa de fugas de aire comprimido).

## Cómo abrir el simulador

- **En línea:** abra la página de GitHub Pages de este repositorio (enlace en la sección "About", a la derecha).
- **Sin internet:** descargue `index.html` y ábralo con doble clic en cualquier navegador (Chrome, Edge, Firefox o Safari). No necesita instalar nada.

## Cómo usarlo

1. Elija arriba la planta (Panadería, Taller textil o Carpintería) y la versión (teórica o mejorada).
2. Pestañas principales:
   - **1 · Planta:** máquinas, parámetros y horario productivo de cada máquina. Cada dato muestra su origen: F fabricante, D distribuidor, L literatura, E estimado, U usuario.
   - **2 · Diagrama de procesos** y **3 · Productos:** ruta de cada producto y tiempos por lote.
   - **4 · Pronóstico y plan:** demanda, plan semanal y tiempos de utilización por máquina.
   - **6 · Simulación por lotes:** corridas completas y parciales de la versión elegida.
   - **9 · Base vs. mejorado:** compara las dos versiones con las mismas semanas de demanda (botón "Comparar los 3 escenarios").
   - **8 · Metodología:** explicación del modelo en lenguaje sencillo.
3. Los cambios se guardan en el navegador de quien los hace.

## Resultados principales (50 semanas pareadas por planta)

| Planta | Energía teórica (kWh/semana) | Energía mejorada (kWh/semana) | Ahorro | Ahorro con datos estimados reemplazados |
|---|---|---|---|---|
| Panadería | 1194.5 | 1097.2 | 8.2 % | 5.9 % |
| Taller textil | 86.3 | 54.7 | 36.6 % | 27.9 % |
| Carpintería | 183.7 | 172.1 | 6.3 % | 7.0 % |

## Contenido del repositorio

| Carpeta o archivo | Contenido |
|---|---|
| `index.html` | El simulador completo, en un solo archivo |
| `paper/Paper_PI4_IEEE.pdf` | Artículo final en formato IEEE |
| `paper/latex/` | Código LaTeX del artículo (compilar con XeLaTeX) |
| `documentos/Fichas_tecnicas_maquinas_PI4.pdf` | Fichas técnicas de las máquinas con sus referencias |
| `codigo/` | Código fuente del simulador: datos (`data1.js`, `data2.js`), mejoras (`mejoras.js`), motor de simulación (`engine2.js`) y plantilla de la interfaz (`template2.html`). `python3 build.py` vuelve a generar `index.html` |
