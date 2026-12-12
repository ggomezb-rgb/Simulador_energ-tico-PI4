// Motor v2: programación de lotes según el diagrama de procesos, encendido/apagado, energía,
// pronóstico de demanda (promedio móvil) y comparación planificado vs real.
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function normal(r){let u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r());}
const NMIN = 2880; // dos días de minutos para permitir turnos que se extienden

const CAMPOS2 = ["P","fc","esp","arranque","precal","apagar"];
const CAMPOS2_NOM = {P:"Potencia nominal",fc:"Fracción de potencia al producir",esp:"Potencia en espera",arranque:"Pico y duración del arranque",precal:"Precalentamiento",apagar:"Tiempo para apagar por inactividad"};

// ── Proporción real de datos faltantes: campos marcados como estimación (E) ──
function datosFaltantes(planta){
  let tot=0, est=0; const det=[];
  for(const it of planta){ if(!it.qty) continue; const q=it.m.q;
    for(const c of CAMPOS2){ const k = c==="arranque"?"k":c; const v=q[k]; if(v==null) continue; tot++; const e=(v==="E"); if(e) est++; det.push({id:it.m.id,campo:c,q:v,est:e}); } }
  return { tot, est, p: tot? est/tot : 0, det };
}

// ── Imputación (cuando un dato falta) ──
function medianaP(cat, MAQ){const v=MAQ.filter(m=>m.categoria===cat).map(m=>m.sim.P).sort((a,b)=>a-b);if(!v.length)return 1;const h=v.length>>1;return v.length%2?v[h]:(v[h-1]+v[h])/2;}
function imputar(m, faltan, ctx){
  const d=ctx.DEF[m.categoria], s=Object.assign({}, m.sim);
  if(faltan.has("P")){
    if(s.hp) s.P=s.hp*0.746/d.eta;
    else if(s.I&&s.V) s.P=s.V*s.I*ctx.PF*(s.fases===3?Math.sqrt(3):1)/1000;
    else s.P=medianaP(m.categoria, ctx.MAQ);
  }
  if(faltan.has("fc")) s.fc=d.fc;
  if(faltan.has("esp")) s.esp=d.espFrac*s.P;
  if(faltan.has("arranque")){ s.k=d.k; s.t=d.t; }
  if(faltan.has("precal") && s.precal>0) s.precal=d.precal;
  if(faltan.has("apagar")) s.apagar=d.apagar;
  return Object.assign({}, m, {sim:s});
}
// modo "real": se ocultan exactamente los datos estimados; modo "azar": cada dato se oculta con probabilidad p
function plantaParcial(planta, modo, p, r, ctx){
  return planta.map(it=>{
    const f=new Set(); const q=it.m.q;
    for(const c of CAMPOS2){ const k=c==="arranque"?"k":c; if(q[k]==null) continue;
      if(modo==="real" ? q[k]==="E" : r()<p) f.add(c); }
    return { m: imputar(it.m, f, ctx), qty: it.qty, faltan: f };
  });
}

// ── Lotes del día, agrupados por familia en el orden de la secuencia ──
function lotesDia(proc, dem){
  const L=[]; const fams=proc.familias.slice().sort((a,b)=>a.orden-b.orden);
  for(const f of fams) for(const p of proc.productos.filter(p=>p.fam===f.id)){
    let u=Math.max(0,Math.round(dem[p.id]||0)); const lote=Math.max(1,p.lote|0);
    while(u>0){const n=Math.min(u,lote); L.push({prod:p,fam:f,units:n}); u-=n;}
  }
  return L;
}

// Busca el primer hueco libre de una unidad de máquina donde quepa la operación (con cambio de línea si hace falta)
function hueco(x, r, dur, fam){
  const iv=x.iv; let prevEnd=-Infinity, prevFam=null;
  for(let i=0;i<=iv.length;i++){
    const nx=iv[i]; const setup=(prevFam && prevFam!==fam.id)?(fam.cambio||0):0;
    const s=Math.max(r, prevEnd+setup, (prevEnd===-Infinity? r : prevEnd+setup));
    if(!nx || s+dur<=nx.s - ((nx.fam && nx.fam!==fam.id && !nx.setup)?(0):0)) return {s, setup: (prevFam && prevFam!==fam.id && s-setup>=prevEnd)?setup:0};
    prevEnd=Math.max(prevEnd===-Infinity?nx.e:prevEnd, nx.e); prevFam=nx.fam||prevFam;
  }
}
// ── Programación: cada lote recorre las operaciones del diagrama en orden ──
function programarDia(proc, planta, dem, t0){
  const R={}; for(const it of planta) if(it.qty>0) R[it.m.id]={m:it.m,u:Array.from({length:it.qty},()=>({free:t0,fam:null,iv:[],fuera:0}))};
  const lots=lotesDia(proc,dem); const avisos=new Set(); let fin=t0;
  for(const lot of lots){
    let r=t0;
    for(const op of proc.ops){
      const tm=+lot.prod.t[op.id]||0; if(tm<=0) continue;
      const dur= op.base==="lote"? tm : tm*lot.units;
      if(op.maq){
        const res=R[op.maq];
        if(!res){ avisos.add(op.nombre); r+=dur; continue; }
        let best=null;
        const sm=res.m.sim, w0=(sm.hIni!=null&&sm.hIni!=="")? sm.hIni*60 : -Infinity, w1=(sm.hFin!=null&&sm.hFin!=="")? sm.hFin*60 : Infinity;
        for(const x of res.u){ const c=hueco(x, Math.max(r,w0), dur, lot.fam); if(!best || c.s<best.c.s) best={x,c}; }
        const {x,c}=best; if(c.s+dur>w1) x.fuera+= c.s+dur-Math.max(c.s,w1);
        if(c.setup>0) x.iv.push({s:c.s-c.setup,e:c.s,setup:true,fam:lot.fam.id});
        x.iv.push({s:c.s,e:c.s+dur,prod:lot.prod.id,fam:lot.fam.id,units:lot.units,op:op.id});
        x.iv.sort((p,q)=>p.s-q.s); r=c.s+dur;
      } else r+=dur;
    }
    lot.fin=r; if(r>fin) fin=r;
  }
  return {R,lots,fin,t0,avisos:[...avisos]};
}

// ── Energía del día a partir de la programación ──
function energiaDia(planta, sched, esc, conSeg){
  const pw=new Float64Array(NMIN), pk=new Float64Array(NMIN);
  const add=(a,b,kw)=>{ if(b<=a||kw===0) return; a=Math.max(0,a); b=Math.min(NMIN,b); for(let i=Math.floor(a);i<b;i++){ const o=Math.min(b,i+1)-Math.max(a,i); if(o>0) pw[i]+=kw*o; } };
  const porMaq={}, porProd={}, segs=[], onPer={}, cargaPer={};
  const kwh=(kw,min)=>kw*min/60;
  const reg=(id)=>porMaq[id]||(porMaq[id]={kwh:0,carga:0,espera:0,precal:0,arranque:0,minCarga:0,minEspera:0,minPrecal:0,arranques:0,minEnc:0});
  const arrancar=(id,s,t,qq)=>{ const extra=Math.max(0,s.k-(s.fc||0))*s.P; if(extra<=0||s.t<=0){reg(id).arranques++;return;} const e=extra*s.t/3600; const i=Math.max(0,Math.min(NMIN-1,Math.floor(t))); pw[i]+=e*60; pk[i]=Math.max(pk[i],extra); const g=reg(id); g.arranque+=e; g.kwh+=e; g.arranques++; };
  // máquinas de proceso
  for(const id in sched.R){ const {m,u}=sched.R[id]; const s=m.sim; if(s.regla && s.regla!=="proceso") continue;
    onPer[id]=[]; cargaPer[id]=[];
    u.forEach((x,ui)=>{ const iv=x.iv.slice().sort((a,b)=>a.s-b.s); if(!iv.length) return;
      const key=id+"#"+(ui+1), sg=[]; let on=false, last=0, onStart=0;
      const encender=(t)=>{ if(s.precal>0){ const a=t-s.precal; add(a,t,s.P); const g=reg(id); g.precal+=kwh(s.P,s.precal); g.kwh+=kwh(s.P,s.precal); g.minPrecal+=s.precal; arrancar(id,s,a); sg.push({a,b:t,st:"precal",kw:s.P}); onStart=a; } else { arrancar(id,s,t); sg.push({a:t,b:t+(s.t||0)/60,st:"arranque",kw:s.k*s.P}); onStart=t; } };
      for(const v of iv){
        if(!on){ encender(v.s); on=true; }
        else { const gap=v.s-last;
          if(gap>(s.apagar||0)+(s.precal||0)){ onPer[id].push([onStart,last]); sg.push({a:last,b:last,st:"apagar",kw:0}); encender(v.s); }
          else if(gap>0){ add(last,v.s,s.esp||0); const g=reg(id); const e=kwh(s.esp||0,gap); g.espera+=e; g.kwh+=e; g.minEspera+=gap; sg.push({a:last,b:v.s,st:"espera",kw:s.esp||0}); }
        }
        const dur=v.e-v.s;
        if(v.setup){ add(v.s,v.e,s.esp||0); const g=reg(id); const e=kwh(s.esp||0,dur); g.espera+=e; g.kwh+=e; g.minEspera+=dur; sg.push({a:v.s,b:v.e,st:"cambio",kw:s.esp||0}); }
        else { cargaPer[id].push([v.s,v.e]); const kw=(s.fc||0)*s.P; add(v.s,v.e,kw); const g=reg(id); const e=kwh(kw,dur); g.carga+=e; g.kwh+=e; g.minCarga+=dur; sg.push({a:v.s,b:v.e,st:"carga",kw,prod:v.prod});
          const pp=porProd[v.prod]||(porProd[v.prod]={kwh:0,units:0}); pp.kwh+=e; }
        last=v.e;
      }
      onPer[id].push([onStart,last]); sg.push({a:last,b:last,st:"apagar",kw:0});
      if(conSeg) segs.push({key,id,sg});
    });
  }
  // equipos de apoyo
  const dia0=sched.t0, diaF=Math.max(sched.fin, sched.t0+1);
  for(const id in sched.R){ const {m,u}=sched.R[id]; const s=m.sim; if(!s.regla||s.regla==="proceso") continue;
    u.forEach((x,ui)=>{ const key=id+"#"+(ui+1), sg=[]; let ventanas=[];
      if(s.regla==="24h") ventanas=[[0,1440]];
      else if(s.regla==="turno") ventanas=[[ s.hIni!=null&&s.hIni!==""? s.hIni*60 : dia0, s.hFin!=null&&s.hFin!==""? Math.max(s.hFin*60, s.hIni*60+1) : diaF ]];
      else if(s.regla==="sigue"){ const all=[]; const fuente= s.sigueCarga? cargaPer : onPer; for(const o of (s.sigue||[])) for(const p of (fuente[o]||[])) all.push(p.slice()); all.sort((a,b)=>a[0]-b[0]);
        for(const p of all){ const L=ventanas[ventanas.length-1]; if(L && p[0]<=L[1]) L[1]=Math.max(L[1],p[1]); else ventanas.push(p); } }
      const ciclico = s.regla==="24h" || s.regla==="turno" || (s.regla==="sigue" && s.ciclo>0);
      for(const [a,b] of ventanas){
        if(ciclico){ const per=s.periodo||30, on=Math.max(1,(s.ciclo||0.4)*per); let t=a; while(t<b){ const e=Math.min(b,t+on); arrancar(id,s,t); const kw=(s.fc||1)*s.P; add(t,e,kw); const g=reg(id); g.carga+=kwh(kw,e-t); g.kwh+=kwh(kw,e-t); g.minCarga+=e-t; sg.push({a:t,b:e,st:"carga",kw}); if(e<b) sg.push({a:e,b:Math.min(b,t+per),st:"espera",kw:0}); t+=per; } }
        else { arrancar(id,s,a); const kw=(s.fc||1)*s.P; add(a,b,kw); const g=reg(id); g.carga+=kwh(kw,b-a); g.kwh+=kwh(kw,b-a); g.minCarga+=b-a; sg.push({a,b,st:"carga",kw}); }
        sg.push({a:b,b,st:"apagar",kw:0});
      }
      if(conSeg) segs.push({key,id,sg});
    });
  }
  let total=0, pico=0; for(let i=0;i<NMIN;i++){ total+=pw[i]/60; const v=pw[i]+pk[i]; if(v>pico) pico=v; }
  for(const id in porMaq) porMaq[id].minEnc=porMaq[id].minCarga+porMaq[id].minEspera+porMaq[id].minPrecal;
  for(const id in sched.R){ const f=sched.R[id].u.reduce((a,x)=>a+(x.fuera||0),0); if(porMaq[id]) porMaq[id].fuera=f; else if(f) (porMaq[id]={kwh:0,carga:0,espera:0,precal:0,arranque:0,minCarga:0,minEspera:0,minPrecal:0,arranques:0,minEnc:0}).fuera=f; }
  return {kwh:total,pico,pw,porMaq,porProd,segs};
}

// ── Demanda: historial simulado, pronóstico por promedio móvil, demanda real ──
function demandaDia(p, wf, d, r){ return Math.max(0, Math.round(p.dem*wf[d]*(1+p.cv*normal(r)))); }
function historial(proc, H, r){ // H semanas × 6 días por producto
  const h={}; for(const p of proc.productos){ h[p.id]=[]; for(let w=0;w<H;w++){ const dias=proc.wf.map((_,d)=>demandaDia(p,proc.wf,d,r)); h[p.id].push(dias); } } return h; }
function pronosticar(proc, hist, n, ajuste){
  const out={}, sw=proc.wf.reduce((a,b)=>a+b,0);
  for(const p of proc.productos){ const sem=(hist[p.id]||[]).map(d=>d.reduce((a,b)=>a+b,0)); const ult=sem.slice(-n);
    const F=ult.length? ult.reduce((a,b)=>a+b,0)/ult.length : p.dem*sw;
    const Fa=F*(1+(ajuste||0)); const plan=proc.wf.map(w=>Math.round(Fa*w/sw));
    // error histórico del método (backtest)
    let ae=0, e=0, c=0; for(let w=n; w<sem.length; w++){ const f=sem.slice(w-n,w).reduce((a,b)=>a+b,0)/n; if(sem[w]>0){ ae+=Math.abs(sem[w]-f)/sem[w]; e+=(f-sem[w])/sem[w]; c++; } }
    out[p.id]={sem, F, Fa, plan, mape: c? ae/c : null, sesgo: c? e/c : null};
  }
  return out;
}

// ── Capacidad: horas-máquina necesarias contra disponibles ──
function capacidad(proc, planta, demDia, horasTurno){
  const req={}; const lots=lotesDia(proc, demDia); let lastFam={};
  for(const lot of lots) for(const op of proc.ops){ const tm=+lot.prod.t[op.id]||0; if(tm<=0||!op.maq) continue; const dur= op.base==="lote"? tm : tm*lot.units; req[op.maq]=(req[op.maq]||0)+dur; if(lastFam[op.maq] && lastFam[op.maq]!==lot.fam.id) req[op.maq]+=lot.fam.cambio||0; lastFam[op.maq]=lot.fam.id; }
  const filas=[]; for(const it of planta){ const id=it.m.id; if(it.m.sim.regla && it.m.sim.regla!=="proceso") continue; const r=req[id]||0; const sm=it.m.sim; const hw=(sm.hIni!=null&&sm.hIni!==""&&sm.hFin!=null&&sm.hFin!=="")? Math.max(0,sm.hFin-sm.hIni) : horasTurno; const disp=hw*60*Math.max(0,it.qty);
    filas.push({id, req:r, disp, qty:it.qty, util: disp? r/disp : (r>0?Infinity:0), necesarias: Math.ceil(r/(Math.max(0.01,hw)*60)) }); }
  filas.sort((a,b)=>b.util-a.util); return filas;
}

// ── Semana completa: plan vs real ──
function energiaSemana(proc, planta, demSemana /* {prod:[d]} */, t0){
  let kwh=0, pico=0; const porMaq={}, porProd={}, dias=[], porMaqT={};
  for(let d=0; d<proc.wf.length; d++){ const dem={}; for(const p of proc.productos) dem[p.id]=(demSemana[p.id]||[])[d]||0;
    const sc=programarDia(proc, planta, dem, t0); const en=energiaDia(planta, sc);
    kwh+=en.kwh; pico=Math.max(pico,en.pico); dias.push({kwh:en.kwh, fin:sc.fin, pico:en.pico});
    for(const id in en.porMaq){ const g=en.porMaq[id]; porMaq[id]=(porMaq[id]||0)+g.kwh; const T=porMaqT[id]||(porMaqT[id]={kwh:0,minEnc:0,minCarga:0,minEspera:0,minPrecal:0,arranques:0,fuera:0});
      T.kwh+=g.kwh; T.minEnc+=g.minEnc; T.minCarga+=g.minCarga; T.minEspera+=g.minEspera; T.minPrecal+=g.minPrecal; T.arranques+=g.arranques; T.fuera+=g.fuera||0; }
    for(const id in en.porProd) porProd[id]=(porProd[id]||0)+en.porProd[id].kwh; }
  return {kwh,pico,porMaq,porProd,dias,porMaqT};
}

function simularSemana(proc, planta, cfg, r, t0, demRealFija){
  const hist=historial(proc, cfg.H, r);
  const pr=pronosticar(proc, hist, cfg.n, cfg.ajuste);
  const plan={}, real={}; let uPlan=0, uReal=0, sobre=0, falta=0, eAbs=0, eSig=0;
  for(const p of proc.productos){ plan[p.id]=pr[p.id].plan; real[p.id]= demRealFija&&demRealFija[p.id] ? demRealFija[p.id] : proc.wf.map((_,d)=>demandaDia(p,proc.wf,d,r));
    const up=plan[p.id].reduce((a,b)=>a+b,0), ur=real[p.id].reduce((a,b)=>a+b,0); uPlan+=up; uReal+=ur; if(up>ur) sobre+=up-ur; else falta+=ur-up; }
  eAbs = uReal? (sobre+falta)/uReal : 0; eSig = uReal? (uPlan-uReal)/uReal : 0;
  return {hist, pr, plan, real, uPlan, uReal, sobre, falta, errUnid:eAbs, sesgoUnid:eSig};
}

function ejecutarLote2(escId, proc, planta, cfg, ctx){
  const t0=ctx.ESC[escId].inicio*60; const df=datosFaltantes(planta); const runs=[];
  for(let i=0;i<cfg.nComp+cfg.nPar;i++){
    const parcial=i>=cfg.nComp, base= parcial? i-cfg.nComp : i, seed=(cfg.seed|0)+base*7919;
    const r=mulberry32(seed); const sem=simularSemana(proc, planta, cfg, r, t0);
    let pl=planta, faltan=0;
    if(parcial){
      if(cfg.ref){ // versión mejorada: se imputan los datos de la base y luego se aplican encima los cambios de la mejora
        const pb=plantaParcial(cfg.ref, cfg.modo, datosFaltantes(cfg.ref).p, mulberry32(seed^0x9E3779B9), ctx);
        pl=planta.map(it=>{ const ib=cfg.ref.findIndex(x=>x.m.id===it.m.id); if(ib<0) return plantaParcial([it], cfg.modo, df.p, mulberry32(seed^0x9E3779B9), ctx)[0];
          const sb=cfg.ref[ib].m.sim, sc=it.m.sim, m=JSON.parse(JSON.stringify(pb[ib].m)), si=m.sim;
          for(const k of new Set([...Object.keys(sb),...Object.keys(sc)])){ if(JSON.stringify(sb[k])===JSON.stringify(sc[k])) continue;
            si[k]=(k==="fc"&&typeof sb[k]==="number"&&sb[k]>0&&typeof sc[k]==="number")? si[k]*sc[k]/sb[k] : sc[k]; }
          return { m, qty: it.qty, faltan: pb[ib].faltan }; });
      } else pl=plantaParcial(planta, cfg.modo, df.p, mulberry32(seed^0x9E3779B9), ctx);
      faltan=pl.reduce((a,x)=>a+x.faltan.size,0); }
    const EP=energiaSemana(proc, pl, sem.plan, t0), ER=energiaSemana(proc, pl, sem.real, t0);
    const cap=capacidad(proc, pl, Object.fromEntries(Object.entries(sem.plan).map(([k,v])=>[k,Math.max(...v)])), proc.horasTurno);
    runs.push({ n:i+1, tipo: parcial?"Parcial":"Completa", par:base+1, seed,
      kwhPlan:EP.kwh, kwhReal:ER.kwh, difKwh:EP.kwh-ER.kwh, difPct: ER.kwh? (EP.kwh-ER.kwh)/ER.kwh*100 : 0,
      uPlan:sem.uPlan, uReal:sem.uReal, sobre:sem.sobre, falta:sem.falta, errUnid:sem.errUnid*100, sesgoUnid:sem.sesgoUnid*100,
      kwhUnid: sem.uPlan? EP.kwh/sem.uPlan : 0, pico:EP.pico, costo: EP.kwh*cfg.tarifa,
      cuello: cap[0]?cap[0].id:"", utilCuello: cap[0]? cap[0].util*100 : 0,
      faltan, porMaq:EP.porMaq, porProd:EP.porProd, porMaqT:EP.porMaqT,
      hEnc: Object.values(EP.porMaqT).reduce((a,x)=>a+x.minEnc,0)/60, hProd: Object.values(EP.porMaqT).reduce((a,x)=>a+x.minCarga,0)/60, hFuera: Object.values(EP.porMaqT).reduce((a,x)=>a+x.fuera,0)/60 });
  }
  for(const r of runs) if(r.tipo==="Parcial"){ const c=runs[r.par-1]; r.errPct=(r.kwhPlan-c.kwhPlan)/c.kwhPlan*100; }
  return {runs, df};
}

function estad(arr){ const v=arr.filter(x=>x!=null&&isFinite(x)).slice().sort((a,b)=>a-b), n=v.length; if(!n) return {n:0};
  const mean=v.reduce((a,b)=>a+b,0)/n, sd=Math.sqrt(v.reduce((a,b)=>a+(b-mean)**2,0)/Math.max(1,n-1));
  const q=p=>{const i=(n-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return v[lo]+(v[hi]-v[lo])*(i-lo)};
  return {n,mean,sd,min:v[0],max:v[n-1],p5:q(.05),p50:q(.5),p95:q(.95)}; }

if (typeof module!=="undefined") module.exports={mulberry32,normal,datosFaltantes,plantaParcial,lotesDia,programarDia,energiaDia,historial,pronosticar,capacidad,energiaSemana,simularSemana,ejecutarLote2,estad,CAMPOS2,CAMPOS2_NOM,NMIN};
