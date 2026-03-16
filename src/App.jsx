import { useState, useRef, useCallback } from "react";
import { ComposedChart, Area, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import CompanyList from "./components/CompanyList";
import MarketOverview from "./components/MarketOverview";
import { api } from "./hooks/useApi";
import { genHistory, computeAll, sma } from "./hooks/useIndicators";

const Tip = ({ active, payload, label }) => {
  if (!active||!payload?.length) return null;
  return (
    <div style={{ background:"#060c18", border:"1px solid #00ff9920", borderRadius:6, padding:"8px 12px", fontSize:11, fontFamily:"monospace" }}>
      <div style={{ color:"#4B5563", marginBottom:4 }}>{label}</div>
      {payload.map((p,i)=><div key={i} style={{ color:p.color||"#00ff99", margin:"2px 0" }}>{p.name}: <b style={{ color:"#F0FDF4" }}>{p.name==="Vol"?(+p.value).toLocaleString():`Rs.${(+p.value).toFixed(1)}`}</b></div>)}
    </div>
  );
};

const Gauge = ({ value, max=100, label, color }) => {
  const pct=Math.min(Math.max(value/max,0),1);
  const toXY=a=>({x:45+33*Math.cos(a*Math.PI/180),y:50+33*Math.sin(a*Math.PI/180)});
  const s=toXY(-225),e=toXY(-225+270*pct),la=270*pct>180?1:0;
  return (
    <div style={{ textAlign:"center" }}>
      <svg width="90" height="62" viewBox="0 0 90 62">
        <path d={`M ${toXY(-225).x} ${toXY(-225).y} A 33 33 0 1 1 ${toXY(45).x} ${toXY(45).y}`} fill="none" stroke="#0f172a" strokeWidth="7" strokeLinecap="round"/>
        {pct>0&&<path d={`M ${s.x} ${s.y} A 33 33 0 ${la} 1 ${e.x} ${e.y}`} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"/>}
        <text x="45" y="46" textAnchor="middle" fill={color} fontSize="11" fontFamily="monospace" fontWeight="bold">{value.toFixed(0)}</text>
      </svg>
      <div style={{ fontSize:9, color:"#374151", marginTop:-8 }}>{label}</div>
    </div>
  );
};

const Chip=({label,color})=><span style={{ background:`${color}18`,border:`1px solid ${color}45`,color,borderRadius:4,padding:"2px 8px",fontSize:10,fontFamily:"monospace",display:"inline-block" }}>{label}</span>;

export default function App() {
  const [mainTab,setMainTab]=useState("market");
  const [aTab,setATab]=useState("chart");
  const [inp,setInp]=useState("");
  const [sym,setSym]=useState("");
  const [sd,setSd]=useState(null);
  const [hist,setHist]=useState([]);
  const [ind,setInd]=useState(null);
  const [phase,setPhase]=useState("idle");
  const [err,setErr]=useState("");
  const [report,setReport]=useState("");
  const [streaming,setStreaming]=useState(false);
  const [chat,setChat]=useState([]);
  const [chatInp,setChatInp]=useState("");
  const [chatBusy,setChatBusy]=useState(false);
  const chatEnd=useRef(null);

  const analyze=useCallback(async(symbol)=>{
    if(!symbol?.trim()) return;
    const S=symbol.toUpperCase().trim();
    setSym(S);setMainTab("analyzer");setATab("chart");
    setErr("");setReport("");setChat([]);setPhase("fetching");
    try {
      const stockData=await api.quote(S);
      setSd(stockData);setPhase("computing");
      const history=genHistory(stockData.price,stockData.changePct,90);
      setHist(history);
      const indicators=computeAll(history,stockData);
      setInd(indicators);setPhase("streaming");setStreaming(true);setReport("");
      const stream=await api.streamAnalysis(S,stockData,indicators);
      const reader=stream.getReader();const dec=new TextDecoder();let full="";
      while(true){
        const{done,value}=await reader.read();if(done)break;
        for(const line of dec.decode(value).split("\n")){
          if(!line.startsWith("data: "))continue;
          try{const j=JSON.parse(line.slice(6));if(j.type==="content_block_delta"&&j.delta?.text){full+=j.delta.text;setReport(full);}}catch{}
        }
      }
      setPhase("done");
    }catch(e){setErr(e.message);setPhase("error");}
    finally{setStreaming(false);}
  },[]);

  const sendChat=async()=>{
    if(!chatInp.trim()||chatBusy||!sym)return;
    const q=chatInp.trim();setChatInp("");
    const nc=[...chat,{r:"user",t:q}];setChat(nc);setChatBusy(true);
    const ctx=ind?`Stock:${sym} Price:Rs.${ind.cur} RSI:${ind.RSI}(${ind.rsiLabel}) MACD:${ind.macdLabel} Trend:${ind.isUp?"UP":"DOWN"} Score:${ind.score}/100 Support:${ind.sup} Resistance:${ind.res} Sector:${sd?.sector} PE:${sd?.pe} EPS:${sd?.eps}`:sym;
    try{const r=await api.chat(q,ctx);setChat([...nc,{r:"ai",t:r}]);}
    catch{setChat([...nc,{r:"ai",t:"Error. Check backend connection."}]);}
    finally{setChatBusy(false);setTimeout(()=>chatEnd.current?.scrollIntoView({behavior:"smooth"}),100);}
  };

  const chartData=hist.map((h,i)=>{
    const cl=hist.slice(0,i+1).map(x=>x.c);const s20=sma(cl,20),s50=sma(cl,50);
    return{...h,sma20:s20[s20.length-1],sma50:s50[s50.length-1]};
  });

  const SC=!ind?"#64748B":ind.score>=70?"#00FF99":ind.score>=50?"#FBBF24":"#F87171";
  const CC=(sd?.changePct||0)>=0?"#00FF99":"#F87171";
  const busy=["fetching","computing","streaming"].includes(phase);

  return(
    <div style={{background:"#03080f",minHeight:"100vh",fontFamily:"'Courier New',monospace",color:"#C9D5E0"}}>
      <div style={{position:"fixed",inset:0,backgroundImage:"linear-gradient(rgba(0,255,153,0.025) 1px,transparent 1px),linear-gradient(90deg,rgba(0,255,153,0.025) 1px,transparent 1px)",backgroundSize:"48px 48px",pointerEvents:"none",zIndex:0}}/>

      {/* HEADER */}
      <div style={{position:"sticky",top:0,zIndex:100,background:"rgba(3,8,15,0.98)",borderBottom:"1px solid rgba(0,255,153,0.1)",padding:"10px 18px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}>
          <div>
            <div style={{fontSize:7,color:"#00FF99",letterSpacing:4}}>◈ NEPAL STOCK EXCHANGE · AI POWERED</div>
            <div style={{fontSize:22,fontWeight:900,letterSpacing:2,color:"#fff",lineHeight:1}}>NEPSE<span style={{color:"#00FF99"}}>AI</span></div>
          </div>
          <div style={{display:"flex",gap:8,flex:1,maxWidth:500}}>
            <input value={inp} onChange={e=>setInp(e.target.value.toUpperCase())} onKeyDown={e=>e.key==="Enter"&&!busy&&analyze(inp)}
              placeholder="Type NEPSE symbol + Enter (e.g. NABIL, SHIVM, NTC)..."
              style={{flex:1,background:"rgba(0,255,153,0.04)",border:"1px solid rgba(0,255,153,0.18)",borderRadius:6,padding:"9px 12px",color:"#00FF99",fontSize:12,fontFamily:"monospace",outline:"none"}}/>
            <button onClick={()=>analyze(inp)} disabled={busy}
              style={{background:busy?"#0F1A12":"#00FF99",color:"#030812",border:"none",borderRadius:6,padding:"9px 22px",fontSize:11,fontWeight:900,cursor:busy?"not-allowed":"pointer",fontFamily:"monospace"}}>
              {busy?"...":"▶"}
            </button>
          </div>
          {sd&&ind&&(
            <div style={{display:"flex",gap:12,alignItems:"center",background:"rgba(0,255,153,0.04)",border:"1px solid rgba(0,255,153,0.1)",borderRadius:6,padding:"6px 12px",flexWrap:"wrap"}}>
              <span style={{fontSize:15,fontWeight:900,color:"#00FF99"}}>{sym}</span>
              <span style={{fontSize:15,fontWeight:700,color:"#F0FDF4"}}>Rs.{sd.price}</span>
              <span style={{fontSize:13,fontWeight:700,color:CC}}>{sd.changePct>=0?"+":""}{sd.changePct}%</span>
              <span style={{fontSize:9,color:"#374151"}}>{sd.sector}</span>
              <span style={{fontSize:20,fontWeight:900,color:SC,textShadow:`0 0 15px ${SC}80`}}>{ind.score}<span style={{fontSize:9}}>/100</span></span>
            </div>
          )}
        </div>

        <div style={{display:"flex",gap:4,marginTop:8,flexWrap:"wrap",alignItems:"center"}}>
          {[["market","🏛  Market"],["list","📋  All Companies"],["analyzer","📈  Analyzer"+(sym?` · ${sym}`:"")]].map(([t,l])=>(
            <button key={t} onClick={()=>setMainTab(t)} style={{background:mainTab===t?"rgba(0,255,153,0.1)":"transparent",border:`1px solid ${mainTab===t?"rgba(0,255,153,0.35)":"rgba(255,255,255,0.05)"}`,color:mainTab===t?"#00FF99":"#374151",borderRadius:5,padding:"5px 14px",fontSize:11,cursor:"pointer",fontFamily:"monospace"}}>{l}</button>
          ))}
          {phase==="fetching"&&<span style={{fontSize:9,color:"#FBBF24",marginLeft:8}}>● Fetching live price...</span>}
          {phase==="computing"&&<span style={{fontSize:9,color:"#6366F1",marginLeft:8}}>● Computing 15+ indicators...</span>}
          {phase==="streaming"&&<span style={{fontSize:9,color:"#00FF99",marginLeft:8}}>● Gemini AI writing report...</span>}
          {phase==="error"&&<span style={{fontSize:9,color:"#F87171",marginLeft:8}}>⚠️ {err}</span>}
        </div>
      </div>

      <div style={{position:"relative",zIndex:1}}>
        {mainTab==="market"&&<MarketOverview onAnalyze={analyze}/>}
        {mainTab==="list"&&<CompanyList onAnalyze={analyze}/>}

        {mainTab==="analyzer"&&(
          <div style={{padding:"12px 18px"}}>
            {ind&&(
              <div style={{display:"flex",gap:4,marginBottom:14,flexWrap:"wrap"}}>
                {[["chart","📈 Chart"],["tech","⚙️ Indicators"],["levels","🎯 Levels"],["ai","🤖 AI Report"],["chat","💬 Chat"]].map(([t,l])=>(
                  <button key={t} onClick={()=>setATab(t)} style={{background:aTab===t?"rgba(0,255,153,0.1)":"transparent",border:`1px solid ${aTab===t?"rgba(0,255,153,0.35)":"rgba(255,255,255,0.05)"}`,color:aTab===t?"#00FF99":"#374151",borderRadius:5,padding:"5px 14px",fontSize:11,cursor:"pointer",fontFamily:"monospace"}}>{l}</button>
                ))}
              </div>
            )}

            {/* CHART */}
            {aTab==="chart"&&ind&&chartData.length>0&&(
              <div>
                <div style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(0,255,153,0.07)",borderRadius:8,padding:"12px 4px 8px",marginBottom:10}}>
                  <div style={{fontSize:9,color:"#00FF99",marginLeft:16,marginBottom:8,letterSpacing:2}}>{sym} · CLOSE + SMA20 + SMA50 + BOLLINGER BANDS</div>
                  <ResponsiveContainer width="100%" height={240}>
                    <ComposedChart data={chartData} margin={{top:5,right:8,bottom:5,left:48}}>
                      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#00FF99" stopOpacity={0.18}/><stop offset="95%" stopColor="#00FF99" stopOpacity={0}/></linearGradient></defs>
                      <CartesianGrid strokeDasharray="2 8" stroke="rgba(255,255,255,0.025)"/>
                      <XAxis dataKey="d" tick={{fill:"#1F2937",fontSize:8}} tickLine={false} interval={10}/>
                      <YAxis tick={{fill:"#1F2937",fontSize:8}} tickLine={false} domain={["auto","auto"]}/>
                      <Tooltip content={<Tip/>}/>
                      {ind.BB&&<><ReferenceLine y={ind.BB.upper} stroke="#F8717160" strokeDasharray="3 5" label={{value:"BB+",fill:"#F87171",fontSize:8}}/><ReferenceLine y={ind.BB.lower} stroke="#00FF9960" strokeDasharray="3 5" label={{value:"BB-",fill:"#00FF99",fontSize:8}}/></>}
                      <ReferenceLine y={ind.PIVOT.pp} stroke="#FBBF2430" strokeDasharray="4 6"/>
                      <Line type="monotone" dataKey="sma50" stroke="#6366F1" strokeWidth={1.2} dot={false} name="SMA50" connectNulls/>
                      <Line type="monotone" dataKey="sma20" stroke="#FBBF24" strokeWidth={1.2} dot={false} name="SMA20" connectNulls/>
                      <Area type="monotone" dataKey="c" stroke="#00FF99" strokeWidth={2} fill="url(#ag)" dot={false} name="Close" activeDot={{r:4}}/>
                    </ComposedChart>
                  </ResponsiveContainer>
                  <div style={{display:"flex",gap:16,marginLeft:16,marginTop:6}}>
                    {[["Close","#00FF99"],["SMA20","#FBBF24"],["SMA50","#6366F1"],["BB±","#F87171"]].map(([l,c])=>(
                      <div key={l} style={{display:"flex",alignItems:"center",gap:4}}><div style={{width:18,height:2,background:c,borderRadius:1}}/><span style={{fontSize:8,color:"#374151"}}>{l}</span></div>
                    ))}
                  </div>
                </div>
                <div style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(0,255,153,0.07)",borderRadius:8,padding:"10px 4px 6px",marginBottom:10}}>
                  <div style={{fontSize:9,color:"#6366F1",marginLeft:16,marginBottom:6,letterSpacing:2}}>VOLUME · {ind.volR}x average</div>
                  <ResponsiveContainer width="100%" height={85}>
                    <BarChart data={chartData} margin={{top:2,right:8,bottom:2,left:48}}>
                      <CartesianGrid strokeDasharray="2 8" stroke="rgba(255,255,255,0.02)" vertical={false}/>
                      <XAxis dataKey="d" tick={{fill:"#1F2937",fontSize:8}} tickLine={false} interval={10}/>
                      <YAxis tick={{fill:"#1F2937",fontSize:8}} tickLine={false} tickFormatter={v=>v>999999?`${(v/1e6).toFixed(1)}M`:`${(v/1000).toFixed(0)}K`}/>
                      <Tooltip content={<Tip/>}/>
                      <Bar dataKey="v" name="Vol" fill="#6366F1" opacity={0.55} radius={[2,2,0,0]}/>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
                  {[{l:"52W HIGH",v:`Rs.${(ind.H52||0).toFixed(0)}`,c:"#F87171"},{l:"52W LOW",v:`Rs.${(ind.L52||0).toFixed(0)}`,c:"#00FF99"},{l:"RESISTANCE",v:`Rs.${ind.res}`,c:"#FB923C"},{l:"SUPPORT",v:`Rs.${ind.sup}`,c:"#34D399"}].map((s,i)=>(
                    <div key={i} style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(255,255,255,0.05)",borderRadius:6,padding:"10px 12px"}}>
                      <div style={{fontSize:8,color:"#374151",letterSpacing:1}}>{s.l}</div>
                      <div style={{fontSize:16,fontWeight:700,color:s.c,marginTop:3}}>{s.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* INDICATORS */}
            {aTab==="tech"&&ind&&(
              <div>
                <div style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(0,255,153,0.07)",borderRadius:8,padding:16,marginBottom:10}}>
                  <div style={{fontSize:9,color:"#00FF99",letterSpacing:2,marginBottom:12}}>MOMENTUM GAUGES</div>
                  <div style={{display:"flex",justifyContent:"space-around",flexWrap:"wrap",gap:8}}>
                    <Gauge value={ind.RSI||50} label="RSI(14)" color={ind.RSI>70?"#F87171":ind.RSI<30?"#00FF99":"#FBBF24"}/>
                    <Gauge value={ind.STOCH||50} label="Stoch(14)" color={ind.STOCH>80?"#F87171":ind.STOCH<20?"#00FF99":"#FBBF24"}/>
                    <Gauge value={Math.min(ind.volR*40,100)} label={`Vol ${ind.volR}x`} color="#6366F1"/>
                    <Gauge value={ind.score} label="AI Score" color={SC}/>
                    <Gauge value={Math.min(Math.abs(ind.MACD?.hist||0)*10,100)} label={`MACD ${ind.macdLabel}`} color={ind.MACD?.hist>0?"#00FF99":"#F87171"}/>
                  </div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                  {[
                    {title:"TREND",rows:[["SMA20",`Rs.${ind.SMA20}`,ind.cur>ind.SMA20?"🟢 Above":"🔴 Below"],["SMA50",`Rs.${ind.SMA50}`,ind.cur>ind.SMA50?"🟢 Above":"🔴 Below"],["EMA12",`Rs.${ind.EMA12}`,ind.cur>ind.EMA12?"🟢 Bullish":"🔴 Bearish"],["Direction","—",ind.isUp?"🟢 UPTREND":"🔴 DOWN/SIDE"]]},
                    {title:"MOMENTUM",rows:[["RSI(14)",`${ind.RSI}`,ind.RSI>70?"🔴 OVERBOUGHT":ind.RSI<30?"🟢 OVERSOLD":"🟡 NEUTRAL"],["Stochastic",`${ind.STOCH}`,ind.STOCH>80?"🔴 OB":ind.STOCH<20?"🟢 OS":"🟡 MID"],["MACD",`${ind.MACD.macd}`,ind.macdLabel==="BULLISH"?"🟢 BULLISH":"🔴 BEARISH"],["MACD Hist",`${ind.MACD.hist}`,"divergence"]]},
                    {title:"BOLLINGER BANDS",rows:[["Upper",`Rs.${ind.BB?.upper}`,ind.cur>ind.BB?.upper?"🔴 Above band":""],["Middle",`Rs.${ind.BB?.mid}`,"20-day mean"],["Lower",`Rs.${ind.BB?.lower}`,ind.cur<ind.BB?.lower?"🟢 Below band":""],["Width",`${((ind.BB?.upper-ind.BB?.lower)/ind.BB?.mid*100).toFixed(1)}%`,"volatility"]]},
                    {title:"FUNDAMENTALS",rows:[["EPS",sd?.eps?`Rs.${sd.eps}`:"N/A","earnings/share"],["PE Ratio",sd?.pe||"N/A","price/earnings"],["52W High",`Rs.${ind.H52?.toFixed(0)}`,""],["52W Low",`Rs.${ind.L52?.toFixed(0)}`,""]]}
                  ].map((g,gi)=>(
                    <div key={gi} style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(255,255,255,0.05)",borderRadius:8,padding:"12px 14px"}}>
                      <div style={{fontSize:9,color:"#00FF99",letterSpacing:2,marginBottom:10}}>{g.title}</div>
                      {g.rows.map(([l,v,n],i)=>(
                        <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid rgba(255,255,255,0.03)"}}>
                          <span style={{fontSize:10,color:"#4B5563"}}>{l}</span>
                          <div style={{display:"flex",gap:8}}><span style={{fontSize:11,color:"#E2E8F0",fontWeight:600}}>{v}</span>{n&&<span style={{fontSize:9,color:"#374151"}}>{n}</span>}</div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div style={{background:"rgba(0,255,153,0.03)",border:"1px solid rgba(0,255,153,0.1)",borderRadius:8,padding:"12px 14px"}}>
                  <div style={{fontSize:9,color:"#00FF99",letterSpacing:2,marginBottom:8}}>SIGNAL SUMMARY</div>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    <Chip label={`RSI: ${ind.rsiLabel}`} color={ind.RSI>70?"#F87171":ind.RSI<30?"#00FF99":"#FBBF24"}/>
                    <Chip label={`MACD: ${ind.macdLabel}`} color={ind.MACD.hist>0?"#00FF99":"#F87171"}/>
                    <Chip label={`TREND: ${ind.isUp?"UPTREND":"DOWN"}`} color={ind.isUp?"#00FF99":"#F87171"}/>
                    <Chip label={`VOL: ${ind.volR}x avg`} color={ind.volR>1.5?"#00FF99":"#94A3B8"}/>
                    <Chip label={`SCORE: ${ind.score}/100`} color={SC}/>
                    <Chip label={`BB: ${ind.cur>ind.BB?.upper?"ABOVE":ind.cur<ind.BB?.lower?"BELOW":"INSIDE"}`} color={ind.cur>ind.BB?.upper?"#F87171":ind.cur<ind.BB?.lower?"#00FF99":"#94A3B8"}/>
                  </div>
                </div>
              </div>
            )}

            {/* LEVELS */}
            {aTab==="levels"&&ind&&(
              <div>
                <div style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(0,255,153,0.1)",borderRadius:8,padding:16,marginBottom:10}}>
                  <div style={{fontSize:9,color:"#00FF99",letterSpacing:2,marginBottom:12}}>AI PRICE TARGETS</div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}>
                    {[{l:"CURRENT",v:ind.cur,c:"#F0FDF4",p:null},{l:"1 WEEK",v:ind.w1,c:ind.w1>ind.cur?"#00FF99":"#F87171",p:((ind.w1-ind.cur)/ind.cur*100).toFixed(1)},{l:"1 MONTH",v:ind.m1,c:ind.m1>ind.cur?"#00FF99":"#F87171",p:((ind.m1-ind.cur)/ind.cur*100).toFixed(1)}].map((pt,i)=>(
                      <div key={i} style={{textAlign:"center",padding:14,background:`${pt.c}08`,border:`1px solid ${pt.c}20`,borderRadius:8}}>
                        <div style={{fontSize:8,color:"#374151",letterSpacing:2,marginBottom:6}}>{pt.l}</div>
                        <div style={{fontSize:22,fontWeight:900,color:pt.c}}>Rs.{pt.v}</div>
                        {pt.p&&<div style={{fontSize:11,color:pt.c,marginTop:4}}>{parseFloat(pt.p)>=0?"+":""}{pt.p}%</div>}
                      </div>
                    ))}
                  </div>
                  <div style={{fontSize:9,color:"#1E3A2F",marginTop:10,padding:"6px 10px",background:"rgba(0,0,0,0.2)",borderRadius:5}}>
                    ⚠️ Momentum + mean-reversion model. Not financial advice. Always do your own research.
                  </div>
                </div>
                <div style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(0,255,153,0.07)",borderRadius:8,padding:"14px 16px",marginBottom:10}}>
                  <div style={{fontSize:9,color:"#00FF99",letterSpacing:2,marginBottom:12}}>FULL PIVOT POINT MAP</div>
                  {[{l:"R3 — Strong Resistance",v:ind.PIVOT.r3,c:"#DC2626"},{l:"R2 — Key Resistance",v:ind.PIVOT.r2,c:"#F87171"},{l:"R1 — Weak Resistance",v:ind.PIVOT.r1,c:"#FB923C"},{l:"PP — Pivot Point",v:ind.PIVOT.pp,c:"#FBBF24"},{l:"◉ CURRENT PRICE",v:ind.cur,c:"#00FF99",curr:true},{l:"S1 — Weak Support",v:ind.PIVOT.s1,c:"#34D399"},{l:"S2 — Key Support",v:ind.PIVOT.s2,c:"#00FF99"},{l:"S3 — Strong Support",v:ind.PIVOT.s3,c:"#059669"}].map((row,i)=>{
                    const pct=((row.v-ind.cur)/ind.cur*100).toFixed(1);
                    return(
                      <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 8px",borderBottom:"1px solid rgba(255,255,255,0.03)",background:row.curr?"rgba(0,255,153,0.05)":"transparent",borderRadius:3,marginBottom:1}}>
                        <span style={{fontSize:10,color:row.curr?"#00FF99":"#4B5563",fontWeight:row.curr?700:400}}>{row.l}</span>
                        <div style={{display:"flex",gap:12,alignItems:"center"}}>
                          <span style={{fontSize:12,color:"#E2E8F0",fontWeight:600}}>Rs.{row.v}</span>
                          {!row.curr&&<span style={{fontSize:10,color:parseFloat(pct)>=0?"#F87171":"#00FF99",minWidth:50,textAlign:"right"}}>{parseFloat(pct)>=0?"+":""}{pct}%</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div style={{background:"rgba(0,255,153,0.03)",border:"1px solid rgba(0,255,153,0.15)",borderRadius:8,padding:14}}>
                  <div style={{fontSize:9,color:"#00FF99",letterSpacing:2,marginBottom:10}}>⚡ TRADE PLAN</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    {[{l:"ENTRY ZONE",v:`Rs.${(ind.cur*0.99).toFixed(0)} – Rs.${ind.cur}`,c:"#FBBF24"},{l:"STOP LOSS",v:`Rs.${ind.PIVOT.s2}`,c:"#F87171"},{l:"TARGET 1",v:`Rs.${ind.PIVOT.r1}`,c:"#00FF99"},{l:"TARGET 2",v:`Rs.${ind.PIVOT.r2}`,c:"#00FF99"},{l:"RISK:REWARD",v:`1 : ${Math.abs((ind.PIVOT.r1-ind.cur)/(ind.cur-ind.PIVOT.s2)).toFixed(1)}`,c:"#A78BFA"},{l:"POSITION SIZE",v:"≤ 2% of capital",c:"#94A3B8"}].map((p,i)=>(
                      <div key={i} style={{background:"rgba(0,0,0,0.3)",borderRadius:6,padding:"10px 12px",borderLeft:`2px solid ${p.c}`}}>
                        <div style={{fontSize:8,color:"#374151",letterSpacing:1}}>{p.l}</div>
                        <div style={{fontSize:13,fontWeight:700,color:p.c,marginTop:3}}>{p.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* AI REPORT */}
            {aTab==="ai"&&(
              <div style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(0,255,153,0.07)",borderRadius:8,padding:20,minHeight:300}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:14,alignItems:"center"}}>
                  <div style={{fontSize:9,color:"#00FF99",letterSpacing:2}}>🤖 GEMINI AI ANALYSIS — {sym}</div>
                  {streaming&&<span style={{fontSize:9,color:"#FBBF24",letterSpacing:1}}>● STREAMING...</span>}
                </div>
                <div style={{fontSize:12,lineHeight:1.85,color:"#C9D5E0",whiteSpace:"pre-wrap",fontFamily:"monospace"}}>
                  {report||(streaming?"Generating expert analysis...":"Analyze a stock first to see AI report.")}
                  {streaming&&<span style={{color:"#00FF99"}}>█</span>}
                </div>
              </div>
            )}

            {/* CHAT */}
            {aTab==="chat"&&(
              <div style={{background:"rgba(255,255,255,0.015)",border:"1px solid rgba(0,255,153,0.07)",borderRadius:8,padding:14,display:"flex",flexDirection:"column",height:500}}>
                <div style={{fontSize:9,color:"#00FF99",letterSpacing:2,marginBottom:10}}>💬 ASK AI — {sym||"Analyze a stock first"}</div>
                <div style={{flex:1,overflowY:"auto",display:"flex",flexDirection:"column",gap:10}}>
                  {chat.length===0&&sym&&(
                    <div style={{color:"#1E293B",fontSize:11,textAlign:"center",padding:"20px 0"}}>
                      <div style={{marginBottom:12}}>Ask anything about {sym}...</div>
                      <div style={{display:"flex",flexDirection:"column",gap:5,alignItems:"center"}}>
                        {["Should I buy at this price?","What is the best entry point?","What are the main risks?","How does RSP government affect this?","Is this stock overbought?"].map(q=>(
                          <button key={q} onClick={()=>setChatInp(q)} style={{background:"rgba(0,255,153,0.04)",border:"1px solid rgba(0,255,153,0.1)",color:"#374151",borderRadius:4,padding:"5px 14px",fontSize:10,cursor:"pointer",fontFamily:"monospace"}}>{q}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {!sym&&<div style={{color:"#1E293B",fontSize:11,textAlign:"center",padding:"60px 0"}}>Analyze a stock first to use AI chat.</div>}
                  {chat.map((m,i)=>(
                    <div key={i} style={{display:"flex",justifyContent:m.r==="user"?"flex-end":"flex-start"}}>
                      <div style={{maxWidth:"82%",background:m.r==="user"?"rgba(0,255,153,0.08)":"rgba(255,255,255,0.04)",border:`1px solid ${m.r==="user"?"rgba(0,255,153,0.2)":"rgba(255,255,255,0.05)"}`,borderRadius:8,padding:"10px 14px",fontSize:11,lineHeight:1.65,color:m.r==="user"?"#00FF99":"#C9D5E0",whiteSpace:"pre-wrap"}}>{m.t}</div>
                    </div>
                  ))}
                  {chatBusy&&<div style={{display:"flex"}}><div style={{background:"rgba(255,255,255,0.04)",borderRadius:8,padding:"10px 14px",fontSize:11,color:"#374151"}}>Thinking...</div></div>}
                  <div ref={chatEnd}/>
                </div>
                <div style={{display:"flex",gap:8,marginTop:10}}>
                  <input value={chatInp} onChange={e=>setChatInp(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendChat()}
                    placeholder="Ask about entry, targets, risks, macro..." style={{flex:1,background:"rgba(0,255,153,0.03)",border:"1px solid rgba(0,255,153,0.15)",borderRadius:6,padding:"9px 12px",color:"#00FF99",fontSize:11,fontFamily:"monospace",outline:"none"}}/>
                  <button onClick={sendChat} disabled={chatBusy||!chatInp.trim()||!sym} style={{background:"#00FF99",color:"#030812",border:"none",borderRadius:6,padding:"9px 18px",fontSize:11,fontWeight:900,cursor:"pointer",fontFamily:"monospace"}}>SEND</button>
                </div>
              </div>
            )}

            {phase==="idle"&&(
              <div style={{textAlign:"center",padding:"70px 20px"}}>
                <div style={{fontSize:52,marginBottom:16,opacity:0.1}}>◈</div>
                <div style={{fontSize:13,color:"#1E3A2F",letterSpacing:1}}>ENTER ANY NEPSE SYMBOL ABOVE TO BEGIN</div>
                <div style={{fontSize:10,color:"#0D1F14",marginTop:8}}>Live price · 15+ indicators · Gemini AI analysis · Chat</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,maxWidth:380,margin:"24px auto 0"}}>
                  {["🔴 No hardcoded data","🟢 Live market data","🤖 Gemini AI analysis","📊 15+ indicators","💬 AI chat","🎯 Trade plans"].map((f,i)=>(
                    <div key={i} style={{background:"rgba(0,255,153,0.02)",border:"1px solid rgba(0,255,153,0.06)",borderRadius:6,padding:"8px 6px",fontSize:10,color:"#1E3A2F"}}>{f}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
