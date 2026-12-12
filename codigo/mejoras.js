// Mejoras propuestas por escenario (se aplican sobre la versión base)
const MEJORAS = {
  panaderia: [
    { id:"M1", titulo:"Producir primero el hojaldre", detalle:"El croissant tiene la fermentación más larga (105 min). Al iniciar con él, sus carros llegan al horno cuando el pan francés ya está horneándose y el horno pasa menos tiempo caliente sin producir.",
      aplicar:v=>{ const o={PF3:1,PF1:2,PF4:3}; for(const f of v.proc.familias) if(o[f.id]) f.orden=o[f.id]; } },
    { id:"M2", titulo:"Horario productivo del horno desde las 6:00", detalle:"El horno se enciende para que esté caliente cuando sale el primer carro de la cámara, en lugar de precalentarlo de madrugada y mantenerlo en espera.",
      aplicar:v=>{ mS(v,"PAN-01",{hIni:6}); } },
    { id:"M3", titulo:"Extractor solo durante el horneado", detalle:"Control automático del extractor ligado a la apertura del horno: funciona mientras se hornea, no mientras el horno espera caliente.",
      aplicar:v=>{ mS(v,"PAN-08",{sigueCarga:true}); } },
  ],
  textil: [
    { id:"M1", titulo:"Compresor en un bloque de 3 horas", detalle:"El compresor solo se necesita para limpieza y herramientas neumáticas. Se programa de 12:00 a 15:00 en lugar de todo el turno.",
      aplicar:v=>{ mS(v,"TEX-08",{hIni:12,hFin:15}); } },
    { id:"M2", titulo:"Programa de detección y reparación de fugas", detalle:"El DOE estima que las fugas desperdician 20–30 % de la producción de aire y que un programa de mantenimiento las baja a menos de 10 %. Se reduce 15 % la potencia media del compresor.",
      aplicar:v=>{ mS(v,"TEX-08",{fc:+(mG(v,"TEX-08").fc*0.85).toFixed(3)}); } },
    { id:"M3", titulo:"Planchado en bloque y apagado de equipos térmicos", detalle:"El planchado se concentra a partir de las 12:00 y la plancha y la prensa se apagan si quedan 10 minutos sin uso.",
      aplicar:v=>{ mS(v,"TEX-05",{hIni:12,apagar:10}); mS(v,"TEX-06",{apagar:10}); } },
    { id:"M4", titulo:"Máquinas de coser apagadas tras 15 minutos sin uso", detalle:"Los servomotores quedan encendidos en espera; se apagan si no se usan en 15 minutos.",
      aplicar:v=>{ for(const id of ["TEX-01","TEX-02","TEX-03"]) mS(v,id,{apagar:15}); } },
  ],
  carpinteria: [
    { id:"M1", titulo:"Apagar las máquinas tras 3 minutos sin uso", detalle:"Sierras, cepilladora, regruesadora y lijadora se apagan si no se usan en 3 minutos, en lugar de 10.",
      aplicar:v=>{ for(const id of ["CAR-01","CAR-02","CAR-03","CAR-04","CAR-05"]) mS(v,id,{apagar:3}); } },
    { id:"M2", titulo:"Producir primero los componentes de silla", detalle:"Cambia el orden de las familias para reducir esperas entre máquinas.",
      aplicar:v=>{ const o={CF2:1,CF1:2,CF3:3}; for(const f of v.proc.familias) if(o[f.id]) f.orden=o[f.id]; } },
    { id:"M3", titulo:"Programa de detección y reparación de fugas", detalle:"Igual que en el taller textil: se reduce 15 % la potencia media del compresor (DOE, Fact Sheet 7).",
      aplicar:v=>{ mS(v,"CAR-08",{fc:+(mG(v,"CAR-08").fc*0.85).toFixed(3)}); } },
  ],
};
function mG(v,id){ const it=v.planta.find(x=>(x.id||x.m.id)===id); return it.sim||it.m.sim; }
function mS(v,id,o){ Object.assign(mG(v,id),o); }
if (typeof module!=="undefined") module.exports={MEJORAS};
