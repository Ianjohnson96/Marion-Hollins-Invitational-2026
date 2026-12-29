const U = ['', 'k', 'm', 'b', 't', 'q'];
/** $9.4, $312, $11k, $89.1k, $1.2m */
export function money(v) {
  if (v < 10) return '$' + (Math.floor(v * 10 + 1e-6) / 10).toFixed(v < 9.95 && v % 1 ? 1 : 0);
  let i = 0; while (i < U.length - 1 && v >= (i ? 1000 : 10000)) { v /= 1000; i++; }
  return '$' + (i ? (v < 100 ? String(Math.floor(v * 10 + 1e-6) / 10) : Math.floor(v)) : Math.floor(v).toLocaleString('en-US')) + U[i];
}
export const time = (s) => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : m ? `${m} min` : `${Math.floor(s)} s`; };
/** How big a fuss a load of money makes: a bigger one rains coins for longer. */
export function pour(v) { const k = Math.log10(1 + Math.max(0, v)); return { secs: Math.min(1.9, 0.38 + k * 0.17), coins: Math.min(36, Math.round(5 + k * 3.4)) }; }
