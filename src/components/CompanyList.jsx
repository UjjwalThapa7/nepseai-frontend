import { useState, useMemo } from "react";
import { COMPANIES, SECTORS, BY_SECTOR } from "../data/companies";

export default function CompanyList({ onAnalyze }) {
  const [search, setSearch] = useState("");
  const [sector, setSector] = useState("All");

  const filtered = useMemo(() => COMPANIES.filter(c => {
    const ms = !search || c.symbol.includes(search.toUpperCase()) || c.name.toLowerCase().includes(search.toLowerCase());
    const msc = sector === "All" || c.sector === sector;
    return ms && msc;
  }), [search, sector]);

  const sectorColors = {
    "Commercial Banks":"#6366F1","Development Banks":"#8B5CF6","Finance":"#A78BFA",
    "Microfinance":"#EC4899","Hydro Power":"#06B6D4","Non-Life Insurance":"#F59E0B",
    "Life Insurance":"#FBBF24","Manufacturing & Processing":"#F87171",
    "Hotels & Tourism":"#10B981","Trading":"#34D399","Investment":"#3B82F6",
    "Others":"#94A3B8","Mutual Funds":"#64748B"
  };

  return (
    <div style={{ padding:16 }}>
      {/* Stats */}
      <div style={{ display:"flex", gap:20, marginBottom:12, fontSize:10 }}>
        <span style={{ color:"#374151" }}>Total: <b style={{ color:"#00FF99" }}>{COMPANIES.length}</b></span>
        <span style={{ color:"#374151" }}>Showing: <b style={{ color:"#00FF99" }}>{filtered.length}</b></span>
        <span style={{ color:"#374151" }}>Sectors: <b style={{ color:"#00FF99" }}>{SECTORS.length}</b></span>
      </div>

      {/* Search */}
      <input value={search} onChange={e=>setSearch(e.target.value)}
        placeholder="Search by symbol or company name..."
        style={{ width:"100%", marginBottom:10, background:"rgba(0,255,153,0.04)", border:"1px solid rgba(0,255,153,0.2)", borderRadius:6, padding:"9px 14px", color:"#00FF99", fontSize:12, fontFamily:"monospace", outline:"none" }}/>

      {/* Sector filters */}
      <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginBottom:14 }}>
        {["All",...SECTORS].map(s => {
          const active = sector===s;
          const c = sectorColors[s]||"#00FF99";
          return (
            <button key={s} onClick={()=>setSector(s)} style={{ background:active?`${c}20`:"rgba(255,255,255,0.02)", border:`1px solid ${active?c:"rgba(255,255,255,0.06)"}`, color:active?c:"#374151", borderRadius:4, padding:"3px 10px", fontSize:10, cursor:"pointer", fontFamily:"monospace", whiteSpace:"nowrap" }}>
              {s} {s!=="All"&&<span style={{ opacity:0.5 }}>({BY_SECTOR[s]?.length||0})</span>}
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div style={{ overflowX:"auto", maxHeight:"calc(100vh - 300px)", overflowY:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", fontSize:11 }}>
          <thead style={{ position:"sticky", top:0, background:"#04080f" }}>
            <tr>
              {["#","SYMBOL","COMPANY NAME","SECTOR","ANALYZE"].map(h=>(
                <th key={h} style={{ padding:"8px 12px", textAlign:"left", color:"#374151", fontSize:9, letterSpacing:1, borderBottom:"1px solid rgba(255,255,255,0.05)", fontFamily:"monospace" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((c,i) => {
              const sc = sectorColors[c.sector]||"#94A3B8";
              return (
                <tr key={c.symbol+i}
                  onMouseEnter={e=>e.currentTarget.style.background="rgba(0,255,153,0.04)"}
                  onMouseLeave={e=>e.currentTarget.style.background=i%2===0?"rgba(255,255,255,0.01)":"transparent"}
                  style={{ background:i%2===0?"rgba(255,255,255,0.01)":"transparent", cursor:"pointer" }}>
                  <td style={{ padding:"7px 12px", color:"#1F2937", fontSize:10, borderBottom:"1px solid rgba(255,255,255,0.03)" }}>{i+1}</td>
                  <td style={{ padding:"7px 12px", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                    <span style={{ color:"#00FF99", fontWeight:700, fontFamily:"monospace" }}>{c.symbol}</span>
                  </td>
                  <td style={{ padding:"7px 12px", color:"#94A3B8", borderBottom:"1px solid rgba(255,255,255,0.03)", maxWidth:260 }}>{c.name}</td>
                  <td style={{ padding:"7px 12px", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                    <span style={{ background:`${sc}18`, border:`1px solid ${sc}40`, color:sc, borderRadius:4, padding:"1px 7px", fontSize:9, fontFamily:"monospace", whiteSpace:"nowrap" }}>{c.sector}</span>
                  </td>
                  <td style={{ padding:"7px 12px", borderBottom:"1px solid rgba(255,255,255,0.03)" }}>
                    <button onClick={()=>onAnalyze(c.symbol)} style={{ background:"rgba(0,255,153,0.1)", border:"1px solid rgba(0,255,153,0.3)", color:"#00FF99", borderRadius:4, padding:"4px 12px", fontSize:10, cursor:"pointer", fontFamily:"monospace" }}>▶ Analyze</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {filtered.length===0&&(
          <div style={{ textAlign:"center", padding:40, color:"#1F2937", fontSize:12 }}>No results for "{search}"</div>
        )}
      </div>
    </div>
  );
}
