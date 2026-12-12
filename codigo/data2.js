// Versión 2: parámetros de máquina ajustados al modelo por procesos + catálogo de procesos y productos.
// Calidad: F fabricante · D distribuidor/terceros · L literatura técnica · E estimación del modelo.
var _D1 = (typeof module !== "undefined") ? require("./data1.js") : { ESCENARIOS, DEF_CAT, PF_DEF, MAQUINAS, CANT_DEF };

const DEF_CAT2 = {
  motor:         { fc: 0.50, k: 3.0, t: 2.0, espFrac: 0.27, eta: 0.82, precal: 0,  apagar: 10 },
  resistivo:     { fc: 0.60, k: 1.0, t: 0.0, espFrac: 0.30, eta: 1.00, precal: 20, apagar: 60 },
  refrigeracion: { fc: 1.00, k: 3.0, t: 1.0, espFrac: 0.00, eta: 0.80, precal: 0,  apagar: 0, ciclo: 0.40 },
  compresor:     { fc: 0.60, k: 3.0, t: 2.0, espFrac: 0.00, eta: 0.85, precal: 0,  apagar: 15, ciclo: 0.40 },
  electronico:   { fc: 0.30, k: 1.5, t: 0.5, espFrac: 0.05, eta: 0.85, precal: 0,  apagar: 30 },
  ventilacion:   { fc: 0.75, k: 3.0, t: 3.0, espFrac: 0.00, eta: 0.80, precal: 0,  apagar: 0 },
};

// Ajustes de parámetros de máquina para el modelo por procesos.
// fc = fracción de la potencia nominal que usa mientras produce (promedio).
// esp = potencia mientras está encendida esperando el siguiente lote.
// apagar = minutos de inactividad a partir de los cuales se apaga.
// regla: "proceso" (la enciende el plan), "24h", "turno" (todo el turno, cíclico), "sigue" (acompaña a otras máquinas).
const PATCH = {
  "PAN-01": { fc: 0.60, esp: 9.75, apagar: 60, regla: "proceso" },
  "PAN-02": { fc: 0.70, esp: 0, apagar: 5, regla: "proceso" },
  "PAN-03": { fc: 0.60, esp: 0, apagar: 5, regla: "proceso" },
  "PAN-04": { fc: 0.60, esp: 0, apagar: 5, regla: "proceso" },
  "PAN-05": { fc: 0.35, esp: 1.7, apagar: 60, regla: "proceso" },
  "PAN-06": { regla: "24h" },
  "PAN-07": { regla: "24h" },
  "PAN-08": { regla: "sigue", sigue: ["PAN-01"] },
  "TEX-01": { fc: 0.30, esp: 0.02, apagar: 60, regla: "proceso" },
  "TEX-02": { fc: 0.30, esp: 0.02, apagar: 60, regla: "proceso" },
  "TEX-03": { fc: 0.30, esp: 0.02, apagar: 60, regla: "proceso" },
  "TEX-04": { fc: 0.40, esp: 0, apagar: 5, regla: "proceso" },
  "TEX-05": { fc: 0.50, esp: 0.40, apagar: 30, regla: "proceso" },
  "TEX-06": { fc: 0.45, esp: 0.63, apagar: 30, regla: "proceso" },
  "TEX-07": { fc: 0.85, esp: 0.03, apagar: 60, regla: "proceso" },
  "TEX-08": { fc: 0.90, regla: "turno", ciclo: 0.30, periodo: 12 },
  "CAR-01": { fc: 0.45, esp: 0.74, apagar: 10, regla: "proceso" },
  "CAR-02": { fc: 0.45, esp: 0.74, apagar: 10, regla: "proceso" },
  "CAR-03": { fc: 0.50, esp: 0.50, apagar: 10, regla: "proceso" },
  "CAR-04": { fc: 0.55, esp: 1.19, apagar: 10, regla: "proceso" },
  "CAR-05": { fc: 0.50, esp: 0.74, apagar: 10, regla: "proceso" },
  "CAR-06": { fc: 0.60, esp: 0.25, apagar: 30, regla: "proceso" },
  "CAR-07": { fc: 0.80, regla: "sigue", sigue: ["CAR-01","CAR-02","CAR-03","CAR-04","CAR-05","CAR-06"] },
  "CAR-08": { fc: 0.60, esp: 0, apagar: 15, regla: "proceso" },
};
const MAQ2 = _D1.MAQUINAS.map(m => {
  const s = Object.assign({}, m.sim, PATCH[m.id] || {});
  delete s.horas; delete s.inicioOff; delete s.bloque; delete s.prod; delete s.unidad;
  if (s.regla !== "24h" && s.regla !== "turno") { delete s.ciclo; delete s.periodo; delete s.ciclico; }
  if (s.apagar == null) s.apagar = DEF_CAT2[m.categoria].apagar;
  const q = { P: m.q.P, fc: "E", esp: m.q.esp, k: m.q.k, t: m.q.k, precal: m.sim.precal > 0 ? (m.q.precal || "E") : null, apagar: "E" };
  if (s.regla === "24h" || s.regla === "turno") q.ciclo = "E";
  return Object.assign({}, m, { sim: s, q });
});

// Fuentes de tiempos de proceso.
const FUENTES_PROC = {
  ASBE_MIX: { t: "American Society of Baking — Bread processing: mezcla 9–15 min a alta velocidad", u: "https://asbe.org/?p=12534" },
  KA_FR: { t: "King Arthur Baking (profesional) — French bread with poolish: fermentación final ≈1 h", u: "https://www.kingarthurbaking.com/pro/formulas/french-bread-with-poolish" },
  BAGUETTE: { t: "The Good Life France — Baguette: horneado 18 min", u: "https://thegoodlifefrance.com/how-to-make-a-french-baguette/" },
  BP_CRO: { t: "BAKERpedia — Croissant: fermentación 90–120 min a 26 °C, 75–80 % HR", u: "https://bakerpedia.com/?p=25847" },
  PEPE: { t: "Pepe Saya — Laminating buttersheets technical info: croissant 18–22 min", u: "https://www.webstaurantstore.com/documents/pdf/874dis001066_pepe_saya_buttersheets_technical_info.pdf" },
  ASBE_CAKE: { t: "American Society of Baking — Butter cake: tiempo de horneado según peso y molde", u: "https://asbe.org/article/butter-cake/" },
  SAM_REF: { t: "ScanERP — Tabla de SAM de prendas básicas (con datos de OnlineClothingStudy)", u: "https://scanerp.pro/blog/sam-values-basic-garments-reference-table.html" },
  RAHMAN: { t: "Rahman et al. (2014) — SMV de una playera por estudio de trabajo, European Scientific Journal 10(30)", u: "https://eujournal.org/index.php/esj/article/view/4452" },
  OCS_CUT: { t: "OnlineClothingStudy — Cálculo del SAM de corte (tiempo casi constante por tendido)", u: "https://onlineclothingstudy.com/?p=10890" },
  ABTEW: { t: "Abtew et al. (2020) — Standard allowed minute y eficiencia de costura, Autex Research Journal 20(4)", u: "https://www.degruyterbrill.com/document/doi/10.2478/aut-2019-0045/html" },
  PS20: { t: "Lowe's / NIST PS 20 — Medidas nominales y reales de madera (1×6 = 3/4\" × 5-1/2\")", u: "https://pdf.lowes.com/productdocuments/1fc9eba8-1009-4c7a-811c-a484f35aa8bb/60012446.pdf" },
  NIST: { t: "NIST — Voluntary Product Standard PS 20-25, American Softwood Lumber Standard", u: "https://www.nist.gov/document/ps-20-25-final" },
  BASSETT: { t: "Bassett Furniture — Medidas estándar de muebles (asiento de silla 18\")", u: "https://www.bassettfurniture.com/blog/standard-furniture-dimensions.aspx" },
  PWW: { t: "Popular Woodworking — Drafting & design: mesa 29–30\", asiento 12\" más bajo", u: "https://popularwoodworking.com/wp-content/uploads/2010/10/Drafting_Design_Drawing_Tables.pdf" },
  BOBVILA: { t: "Bob Vila — Medidas estándar de gabinetes (anchos 12–36\")", u: "https://www.bobvila.com/articles/standard-kitchen-cabinet-sizes/" },
  PM209: { t: "Woodcraft — Powermatic 209HH: avance 24/31 FPM (tiempo de regruesado = largo ÷ avance)", u: "https://www.woodcraft.com/products/powermatic-20-planer-5-hp-1-ph-230v-helical-cutterhead-209hh" },
  TAJIMA: { t: "Tajima — TMEZ-SC: 1 200 rpm máx. (tiempo de bordado = puntadas ÷ velocidad efectiva)", u: "https://www.tajima.com/product/tmez-sc/" },
};

// Helper para productos
function P_(id, nombre, fam, lote, unidad, dem, cv, t, qt, refs, medida) { return { id, nombre, fam, lote, unidad, dem, cv, t, qt, refs, medida: medida || "" }; }

const PROCESOS = {
panaderia: {
  dias: ["Lun","Mar","Mié","Jue","Vie","Sáb"], wf: [0.90, 0.90, 0.95, 1.00, 1.10, 1.25], horasTurno: 10,
  ops: [
    { id: "P1", nombre: "Pesado de ingredientes", maq: null, base: "lote" },
    { id: "P2", nombre: "Batido de cobertura o batido", maq: "PAN-03", base: "lote" },
    { id: "P3", nombre: "Amasado", maq: "PAN-02", base: "lote" },
    { id: "P4", nombre: "División y formado", maq: null, base: "lote" },
    { id: "P5", nombre: "Laminado", maq: "PAN-04", base: "lote" },
    { id: "P6", nombre: "Reposo en frío (refrigerador)", maq: null, base: "lote" },
    { id: "P7", nombre: "Fermentación", maq: "PAN-05", base: "lote" },
    { id: "P8", nombre: "Horneado", maq: "PAN-01", base: "lote" },
    { id: "P9", nombre: "Enfriado y empaque", maq: null, base: "lote" },
  ],
  familias: [
    { id: "PF1", nombre: "Pan de masa magra", orden: 1, cambio: 10 },
    { id: "PF3", nombre: "Hojaldre laminado", orden: 2, cambio: 15 },
    { id: "PF4", nombre: "Pastelería batida", orden: 3, cambio: 15 },
  ],
  productos: [
    P_("PP01","Pan francés","PF1",432,"panes",1296,0.12,{P1:10,P3:12,P4:25,P7:60,P8:18,P9:30},{P3:"L",P7:"L",P8:"L"},["ASBE_MIX","KA_FR","BAGUETTE"],"≈65 g por pieza; 18 bandejas × 24 piezas por carro"),
    P_("PP06","Croissant","PF3",144,"piezas",576,0.18,{P1:10,P3:6,P4:20,P5:30,P6:60,P7:105,P8:20,P9:30},{P7:"L",P8:"L"},["BP_CRO","PEPE"],"≈60 g; 18 bandejas × 8 piezas"),
    P_("PP09","Pastel de mantequilla","PF4",36,"pasteles",72,0.25,{P1:10,P2:15,P4:10,P8:35,P9:60},{},["ASBE_CAKE"],"Molde de 9\"; 18 bandejas × 2 moldes"),
  ],
},
textil: {
  dias: ["Lun","Mar","Mié","Jue","Vie","Sáb"], wf: [1, 1, 1, 1, 1, 0.5], horasTurno: 9,
  ops: [
    { id: "T1", nombre: "Tendido de tela", maq: null, base: "lote" },
    { id: "T2", nombre: "Corte", maq: "TEX-04", base: "lote" },
    { id: "T3", nombre: "Habilitado e inspección", maq: null, base: "lote" },
    { id: "T4", nombre: "Bordado", maq: "TEX-07", base: "unidad" },
    { id: "T5", nombre: "Estampado por transfer", maq: "TEX-06", base: "unidad" },
    { id: "T6", nombre: "Uniones con overlock", maq: "TEX-02", base: "unidad" },
    { id: "T7", nombre: "Cuello, ruedos y recubrimiento", maq: "TEX-03", base: "unidad" },
    { id: "T8", nombre: "Pespuntes, etiquetas y remates (recta)", maq: "TEX-01", base: "unidad" },
    { id: "T9", nombre: "Planchado e inspección final", maq: "TEX-05", base: "unidad" },
    { id: "T10", nombre: "Doblado y empaque", maq: null, base: "unidad" },
  ],
  familias: [
    { id: "TF1", nombre: "Playeras básicas", orden: 2, cambio: 15 },
    { id: "TF2", nombre: "Playeras estampadas", orden: 3, cambio: 15 },
    { id: "TF3", nombre: "Prendas bordadas", orden: 1, cambio: 20 },
  ],
  productos: [
    P_("TP01","Playera cuello redondo","TF1",20,"prendas",120,0.15,{T1:12,T2:12,T3:15,T6:3.45,T7:2.35,T8:1.20,T9:0.5,T10:0.4},{T2:"E",T6:"L",T7:"L",T8:"L"},["SAM_REF","RAHMAN","OCS_CUT"],"Paquete de 20 prendas (tendido de 20 capas)"),
    P_("TP05","Playera estampada (transfer)","TF2",20,"prendas",80,0.20,{T1:12,T2:12,T3:15,T5:0.6,T6:3.45,T7:2.35,T8:1.20,T9:0.5,T10:0.4},{T6:"L",T7:"L",T8:"L",T5:"E"},["SAM_REF"],"Prensa 15–20 s + carga y descarga"),
    P_("TP06","Polo con logo bordado","TF3",10,"prendas",30,0.20,{T1:12,T2:15,T3:20,T4:10,T6:3.0,T7:0.6,T8:6.2,T9:0.6,T10:0.5},{T4:"D",T6:"L",T8:"L"},["SAM_REF","TAJIMA","ABTEW"],"Polo 10.39 SAM; logo ≈8 000 puntadas a ≈800 ppm efectivas"),
  ],
},
carpinteria: {
  dias: ["Lun","Mar","Mié","Jue","Vie","Sáb"], wf: [1, 1, 1, 1, 1, 0.5], horasTurno: 8,
  ops: [
    { id: "C1", nombre: "Recepción y selección de madera", maq: null, base: "lote" },
    { id: "C2", nombre: "Corte a largo", maq: "CAR-01", base: "unidad" },
    { id: "C3", nombre: "Cepillado de cara y canto", maq: "CAR-03", base: "unidad" },
    { id: "C4", nombre: "Regruesado (espesor)", maq: "CAR-04", base: "unidad" },
    { id: "C5", nombre: "Corte a ancho final", maq: "CAR-01", base: "unidad" },
    { id: "C6", nombre: "Corte curvo", maq: "CAR-02", base: "unidad" },
    { id: "C7", nombre: "Fresado, perfiles y ensambles (CNC)", maq: "CAR-06", base: "unidad" },
    { id: "C8", nombre: "Lijado", maq: "CAR-05", base: "unidad" },
    { id: "C9", nombre: "Ensamble y acabado (aire comprimido)", maq: "CAR-08", base: "unidad" },
  ],
  familias: [
    { id: "CF1", nombre: "Componentes de mesa", orden: 1, cambio: 15 },
    { id: "CF2", nombre: "Componentes de silla", orden: 2, cambio: 15 },
    { id: "CF3", nombre: "Gabinetes y cajones", orden: 3, cambio: 20 },
  ],
  productos: [
    P_("CP01","Tablero de mesa 30\" × 60\"","CF1",2,"tableros",4,0.30,{C1:10,C2:3.0,C3:6.0,C4:4.0,C5:3.0,C7:5.0,C8:10,C9:20},{C4:"D"},["PWW","PS20","PM209"],"6 tablas 1×6 (3/4\" × 5-1/2\") de 5 pies"),
    P_("CP05","Pata trasera curva 36\"","CF2",8,"patas",16,0.30,{C1:5,C2:0.6,C3:1.5,C4:1.0,C6:3.0,C8:3.0,C9:3},{},["BASSETT"],"Respaldo de silla de comedor ≈36\""),
    P_("CP07","Puerta de gabinete 15\" × 30\"","CF3",6,"puertas",12,0.25,{C1:5,C2:1.0,C3:2.0,C4:1.5,C5:1.0,C7:8.0,C8:4.0,C9:8},{},["BOBVILA"],"Ancho estándar de gabinete 12–36\""),
  ],
},
};

const CANT2 = { "PAN-05": 3, "TEX-01": 4, "TEX-02": 4, "TEX-03": 3 };

if (typeof module !== "undefined") module.exports = { CANT2, DEF_CAT2, MAQ2, PROCESOS, FUENTES_PROC, ESC2: _D1.ESCENARIOS, PF_DEF: _D1.PF_DEF, CANT_DEF: _D1.CANT_DEF };
