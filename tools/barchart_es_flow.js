// ttechou · przepływ opcji ES z Barcharta co 5 min (wklejać do karty barchart.com/futures/quotes/ESZ26/options).
// Pn–pt 7:00–22:15 PL: seria 0 DTE i 1 DTE, przepływ = 100·(Σ wol_call·|δ| − Σ wol_put·|δ|)/suma (24 strike'y wokół ceny i wszystkie).
// Zapis w localStorage 'ttechouESflow_v1' → {dzień:[{t,F,d0:[symbol,f24[],fAll[],ivATM,[kmin,kmax]],d1:…}]}. Odczyt: TTES.exportDay('2026-11-23').
// Symbole Barcharta: pon MI6–9/MI0, wt MV1–5, śr MI1–5, czw MV6–9/MV0, pt MW1–5 (3. piątek kw. = ES<mc>), ostatni dzień rob. miesiąca T8<mc>.
// Karta musi zostać otwarta, komputer nie może zasnąć. Po przeładowaniu strony wkleić ponownie (dane zostają).
window.TTES = (function(){
  const KEY='ttechouESflow_v1', MC='FGHJKMNQUVXZ';
  const tok=()=>decodeURIComponent((document.cookie.split('; ').find(c=>c.startsWith('XSRF-TOKEN'))||'').split('=')[1]||'');
  const api=async(path,params)=>{const r=await fetch('/proxies/core-api/v1/'+path+'?'+new URLSearchParams(params),{headers:{'x-xsrf-token':tok()}});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
  const plDate=(d)=>new Date(d.toLocaleString('en-US',{timeZone:'Europe/Warsaw'}));
  const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  function cands(d){const wd=d.getDay(),occ=Math.ceil(d.getDate()/7),mc=MC[d.getMonth()]+String(d.getFullYear()).slice(2);const L=[];
    if(wd===1)L.push('MI'+((5+occ)%10)+mc);
    if(wd===2)L.push('MV'+occ+mc);
    if(wd===3)L.push('MI'+occ+mc);
    if(wd===4)L.push('MV'+((5+occ)%10)+mc);
    if(wd===5){if(occ===3)L.push('ES'+mc);L.push('MW'+occ+mc);}
    const last=new Date(d.getFullYear(),d.getMonth()+1,0);let le=new Date(last);while(le.getDay()===0||le.getDay()===6)le.setDate(le.getDate()-1);
    if(ymd(le)===ymd(d))L.push('T8'+mc);
    return L;}
  function nextTD(d){const x=new Date(d);do{x.setDate(x.getDate()+1)}while(x.getDay()===0||x.getDay()===6);return x}
  async function chain(sym){const j=await api('quotes/get',{symbol:sym,list:'futures.options',fields:'strikePrice,optionType,volume,openInterest,delta,optImpliedVolatility,lastPrice',groupBy:'optionType',orderBy:'strikePrice',orderDir:'asc',raw:'1'});
    const C=((j.data||{}).Call||[]).map(x=>x.raw),P=((j.data||{}).Put||[]).map(x=>x.raw);return C.length?{C,P}:null}
  async function findSeries(d){for(const s of cands(d)){try{const c=await chain(s);if(c)return {sym:s,c}}catch(e){}}return null}
  function flow(c,F){const Pm={};c.P.forEach(r=>Pm[r.strikePrice]=r);const near=c.C.slice().sort((a,b)=>Math.abs(a.strikePrice-F)-Math.abs(b.strikePrice-F)).slice(0,24);
    const f=rows=>{let cd=0,pd=0,cv=0,pv=0;rows.forEach(r=>{const q=Pm[r.strikePrice]||{};cd+=(r.volume||0)*Math.abs(r.delta||0);pd+=(q.volume||0)*Math.abs(q.delta||0);cv+=r.volume||0;pv+=q.volume||0});return [Math.round(1000*(cd-pd)/((cd+pd)||1))/10,Math.round(cd),Math.round(pd),cv,pv]};
    const atm=near[0]||{};return {f24:f(near),fAll:f(c.C),iv:atm.optImpliedVolatility??null,k:[Math.min(...near.map(r=>r.strikePrice)),Math.max(...near.map(r=>r.strikePrice))]}}
  const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return {}}};
  const save=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){console.log('TTES zapis',e)}};
  let st={last:null,err:null,n:0,timer:null};
  async function read(force){const now=new Date(),pl=plDate(now),hm=pl.getHours()*60+pl.getMinutes();
    if(!force&&(pl.getDay()===0||pl.getDay()===6||hm<7*60||hm>22*60+15))return 'poza godzinami';
    const q=await api('quotes/get',{symbols:'ESZ26',fields:'lastPrice,tradeTime',raw:'1'});const F=((q.data||[])[0]||{}).raw?.lastPrice;
    const D=ymd(pl),out={t:String(pl.getHours()).padStart(2,'0')+':'+String(pl.getMinutes()).padStart(2,'0'),F};
    for(const [lab,day] of [['d0',pl],['d1',nextTD(pl)]]){const s=await findSeries(day);if(s){const r=flow(s.c,F);out[lab]=[s.sym,r.f24,r.fAll,r.iv,r.k]}else out[lab]=null}
    const db=load();(db[D]=db[D]||[]).push(out);save(db);st.last=out;st.n++;st.err=null;badge();return out}
  function badge(){let b=document.getElementById('ttesb');if(!b){b=document.createElement('div');b.id='ttesb';b.style.cssText='position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#111;color:#fff;font:12px monospace;padding:8px 10px;border-radius:8px;max-width:420px;opacity:.92';document.body.appendChild(b)}
    const l=st.last;b.textContent='ttechou · przepływ ES co 5 min (nie zamykaj karty) · odczytów: '+st.n+(l?' · '+l.t+' F '+l.F+' · 0DTE '+(l.d0?l.d0[0]+' '+l.d0[1][0]:'brak')+' · 1DTE '+(l.d1?l.d1[0]+' '+l.d1[1][0]:'brak'):'')+(st.err?' · BŁĄD: '+st.err:'')}
  async function tick(){try{await read(false)}catch(e){st.err=e.message}badge()}
  function start(){if(st.timer)clearInterval(st.timer);st.timer=setInterval(tick,5*60*1000);tick();badge();return 'start'}
  function exportDay(D){const db=load();return JSON.stringify(D?db[D]:db)}
  return {read,start,exportDay,cands,load,st};
})();
TTES.start();
