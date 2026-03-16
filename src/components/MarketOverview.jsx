import { useState, useEffect } from "react";
import { api } from "../hooks/useApi";

const MiniTable = ({ title, data, color, onAnalyze }) => (
  <div style={{ background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.05)", borderRadius:8, overflow:"hidden" }}>
    <div style={{ padding:"10px 14px", borderBottom:"1px solid rgba(255,255,255,0.05)", fontSize:9, color, letterSpacing:2, fontFamily:"monospace" }}>{title}</div>
    <table style={{ width:"100%", borderCollapse:"collapse" }}>
      <thead>
        <tr>
          {["SYMBOL","PRICE","CHANGE","VOL"].map(h=>(
            <th key={h} style={{ padding:"7px 12px", textAlign:h==="SYMBOL"?"left":"right", color:"#374151", fontSize:9, letterSpacing:1, borderBottom:"1px solid rgba(255,255,255,0.05)", fontFamily:"monospace" }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {(data||[]).map((s,i)=>(
          <tr key={i} onClick={()=>onAnalyze(s.symbol)} style={{ cursor:"pointer" }}
            onMouseEnter={e=>e.currentTarget.style.background="rgba(0,255,153,0.04)"}
            onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
            <td style={{ padding:"7px 12px", color:"#00FF99", fontWeight:700, fontFamily:"monospace", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>{s.symbol}</td>
            <td style={{ padding:"7px 12px", textAlign:"right", color:"#E2E8F0", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>Rs.{s.price}</td>
            <td style={{ padding:"7px 12px", textAlign:"right", color:s.change>=0?"#00FF99":"#F87171", fontWeight:600, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>{s.change>=0?"+":""}{s.change}</td>
            <td style={{ padding:"7px 12px", textAlign:"right", color:"#374151", fontSize:10, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
              {s.volume>999999?`${(s.volume/1e6).toFixed(1)}M`:s.volume>999?`${(s.volume/1000).toFixed(0)}K`:s.volume||"—"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default function MarketOverview({ onAnalyze }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const d = await api.topMovers();
      setData(d);
      setUpdated(new Date().toLocaleTimeString());
    } catch(e) { setError(e.message); }
    finally { setLoading(false); }
  };

  useEffect(()=>{ load(); },[]);

  return (
    <div style={{ padding:16 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14, flexWrap:"wrap", gap:8 }}>
        <div style={{ fontSize:9, color:"#00FF99", letterSpacing:3 }}>MARKET OVERVIEW · LIVE</div>
        <div style={{ display:"flex", gap:8, alignItems:"center" }}>
          {updated&&<span style={{ fontSize:9, color:"#374151" }}>Updated: {updated}</span>}
          <button onClick={load} disabled={loading} style={{ background:"rgba(0,255,153,0.06)", border:"1px solid rgba(0,255,153,0.2)", color:"#00FF99", borderRadius:4, padding:"4px 12px", fontSize:10, cursor:"pointer", fontFamily:"monospace" }}>
            {loading?"Loading...":"⟳ Refresh"}
          </button>
        </div>
      </div>

      {error&&(
        <div style={{ color:"#F87171", background:"rgba(248,113,113,0.06)", border:"1px solid rgba(248,113,113,0.15)", borderRadius:6, padding:"10px 14px", marginBottom:12, fontSize:11 }}>
          ⚠️ {error} — Make sure backend is running
        </div>
      )}

      {loading&&!data&&<div style={{ textAlign:"center", padding:40, color:"#374151", fontSize:11 }}>Fetching live market data...</div>}

      {data&&(
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(280px, 1fr))", gap:12 }}>
          <MiniTable title="🟢 TOP GAINERS"  data={data.gainers} color="#00FF99" onAnalyze={onAnalyze}/>
          <MiniTable title="🔴 TOP LOSERS"   data={data.losers}  color="#F87171" onAnalyze={onAnalyze}/>
          <MiniTable title="⚡ MOST ACTIVE"  data={data.active}  color="#6366F1" onAnalyze={onAnalyze}/>
        </div>
      )}
    </div>
  );
}
