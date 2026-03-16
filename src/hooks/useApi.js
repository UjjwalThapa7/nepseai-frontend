const BASE = import.meta.env.VITE_BACKEND_URL || "http://localhost:3001";

export const api = {
  quote: async (symbol) => {
    const res = await fetch(`${BASE}/api/quote/${symbol}`);
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Failed to fetch quote");
    }
    return res.json();
  },

  topMovers: async () => {
    const res = await fetch(`${BASE}/api/topmovers`);
    if (!res.ok) throw new Error("Failed to fetch market data");
    return res.json();
  },

  streamAnalysis: async (symbol, stockData, indicators) => {
    const res = await fetch(`${BASE}/api/ai/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol, stockData, indicators }),
    });
    if (!res.ok) throw new Error("Failed to start AI analysis");
    return res.body;
  },

  chat: async (message, context) => {
    const res = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, context }),
    });
    if (!res.ok) throw new Error("Chat failed");
    const d = await res.json();
    return d.reply;
  },
};
