export const sma = (arr, p) =>
  arr.map((_, i) => i < p-1 ? null : +(arr.slice(i-p+1,i+1).reduce((s,v)=>s+v,0)/p).toFixed(2));

export const ema = (arr, p) => {
  const k = 2/(p+1);
  return arr.reduce((r,v,i) => { r.push(i===0?v:+(v*k+r[i-1]*(1-k)).toFixed(2)); return r; }, []);
};

export const rsi = (arr, p=14) => {
  if (arr.length < p+1) return 50;
  let g=0, l=0;
  for (let i=1;i<=p;i++) { const d=arr[i]-arr[i-1]; d>0?g+=d:l-=d; }
  let ag=g/p, al=l/p;
  for (let i=p;i<arr.length;i++) {
    const d=arr[i]-arr[i-1];
    ag=(ag*(p-1)+Math.max(d,0))/p;
    al=(al*(p-1)+Math.max(-d,0))/p;
  }
  return al===0?100:+(100-100/(1+ag/al)).toFixed(1);
};

export const macd = (arr) => {
  if (arr.length<26) return {macd:0,signal:0,hist:0};
  const e12=ema(arr,12), e26=ema(arr,26);
  const ml=e12.map((v,i)=>+(v-e26[i]).toFixed(2));
  const sig=ema(ml.slice(-9),9);
  const m=ml[ml.length-1], s=sig[sig.length-1];
  return {macd:m, signal:s, hist:+(m-s).toFixed(2)};
};

export const bollinger = (arr, p=20) => {
  if (arr.length<p) return null;
  const sl=arr.slice(-p), mean=sl.reduce((s,v)=>s+v,0)/p;
  const std=Math.sqrt(sl.reduce((s,v)=>s+(v-mean)**2,0)/p);
  return {upper:+(mean+2*std).toFixed(2), mid:+mean.toFixed(2), lower:+(mean-2*std).toFixed(2)};
};

export const stoch = (hi, lo, cl, p=14) => {
  const rh=Math.max(...hi.slice(-p)), rl=Math.min(...lo.slice(-p));
  return rh===rl?50:+((cl[cl.length-1]-rl)/(rh-rl)*100).toFixed(1);
};

export const pivot = (h, l, c) => {
  const pp=(h+l+c)/3;
  return {
    pp:+pp.toFixed(1), r1:+(2*pp-l).toFixed(1), r2:+(pp+h-l).toFixed(1), r3:+(h+2*(pp-l)).toFixed(1),
    s1:+(2*pp-h).toFixed(1), s2:+(pp-h+l).toFixed(1), s3:+(l-2*(h-pp)).toFixed(1),
  };
};

export const genHistory = (price, changePct=0, days=90) => {
  const out=[];
  const trend=changePct>4?0.003:changePct<-4?-0.002:0.0005;
  let p=price*(1-(changePct/100)*0.8);
  for (let i=days;i>=1;i--) {
    const dt=new Date(); dt.setDate(dt.getDate()-i);
    if (dt.getDay()===0||dt.getDay()===6) continue;
    const noise=(Math.random()-0.47)*0.028;
    p=Math.max(p*(1+trend+noise), price*0.5);
    const o=+p.toFixed(1), c=+(p*(1+(Math.random()-0.5)*0.01)).toFixed(1);
    const h=+(Math.max(o,c)*(1+Math.random()*0.013)).toFixed(1);
    const lo=+(Math.min(o,c)*(1-Math.random()*0.013)).toFixed(1);
    out.push({d:dt.toLocaleDateString("en-US",{month:"short",day:"numeric"}),o,h,l:lo,c,v:Math.floor(40000+Math.random()*500000)});
  }
  if (out.length) out[out.length-1].c=price;
  return out;
};

export const computeAll = (hist, sd) => {
  const cl=hist.map(h=>h.c), hi=hist.map(h=>h.h), lo=hist.map(h=>h.l), vl=hist.map(h=>h.v);
  const s20=sma(cl,20), s50=sma(cl,50), e12=ema(cl,12);
  const RSI=rsi(cl), MACD=macd(cl), BB=bollinger(cl), STOCH=stoch(hi,lo,cl);
  const avgV=vl.reduce((s,v)=>s+v,0)/vl.length;
  const cur=cl[cl.length-1];
  const SMA20=s20[s20.length-1], SMA50=s50[s50.length-1], EMA12=e12[e12.length-1];
  const isUp=cur>SMA20&&SMA20>SMA50;
  const PIVOT=pivot(Math.max(...hi.slice(-5)),Math.min(...lo.slice(-5)),cur);
  let score=50;
  if(isUp) score+=12; if(RSI<40) score+=12; if(RSI>70) score-=12;
  if(MACD.hist>0) score+=8; if((sd.changePct||0)>0) score+=5;
  if(BB&&cur<BB.lower) score+=10; if(BB&&cur>BB.upper) score-=10;
  if((sd.volume||0)>avgV*1.5) score+=5;
  score=Math.max(5,Math.min(95,Math.round(score)));
  const mom=(cur-cl[cl.length-11])/cl[cl.length-11];
  const mrev=BB?(BB.mid-cur)/cur:0;
  return {
    cur, SMA20:+SMA20?.toFixed(1), SMA50:+SMA50?.toFixed(1), EMA12:+EMA12?.toFixed(1),
    RSI, MACD, BB, STOCH, PIVOT, score, avgV:Math.round(avgV),
    volR:+((sd.volume||avgV)/avgV).toFixed(2),
    sup:+Math.min(...lo.slice(-10)).toFixed(1), res:+Math.max(...hi.slice(-10)).toFixed(1),
    isUp, H52:sd.w52h||Math.max(...hi), L52:sd.w52l||Math.min(...lo),
    w1:+(cur*(1+mom*0.25+mrev*0.08)).toFixed(1),
    m1:+(cur*(1+mom*0.45+mrev*0.22)).toFixed(1),
    rsiLabel:RSI>70?"OVERBOUGHT":RSI<30?"OVERSOLD":"NEUTRAL",
    macdLabel:MACD.hist>0?"BULLISH":"BEARISH",
  };
};
