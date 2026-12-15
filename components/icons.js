const paths = {
  home:'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z', grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  swap:'M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4', layers:'m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5',
  cube:'m12 2.8 9 4.7v9l-9 4.7-9-4.7v-9zm-9 4.7 9 4.7 9-4.7m-9 4.7v9', book:'M12 5.5C8 3 4 4 2.5 5v14c3-1.5 6.5-1.5 9.5.5 3-2 6.5-2 9.5-.5V5C20 4 16 3 12 5.5zm0 0v14',
  star:'m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9z',
  clock:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-15v5l3 2', search:'M10.8 18a7.2 7.2 0 1 0 0-14.4 7.2 7.2 0 0 0 0 14.4zm5.2-2 4.5 4.5',
  moon:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14z', sun:'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0-14v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4',
  settings:'m10 3-.6 2.4-2 .9-2.2-1.2L3 7.3l1.2 2.2-.9 2-2.3.6v2.8l2.3.6.9 2L3 19.7 5.2 22l2.2-1.2 2 .9.6 2.3h3l.6-2.3 2-.9 2.2 1.2 2.2-2.3-1.2-2.2.9-2 2.3-.6v-2.8l-2.3-.6-.9-2L20 7.3l-2.2-2.2-2.2 1.2-2-.9L13 3zm4.5 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  sidebar:'M3 4h18v16H3zM9 4v16', chevron:'m9 5 7 7-7 7', down:'m5 9 7 7 7-7', arrow:'M4 12h15m-6-6 6 6-6 6', external:'M6 18 18 6M8 6h10v10',
  glass:'M3 4h18v16H3zM3 12h18M12 4v16m2.5-6 3-3M6 9l2-2', rebar:'m4 15 11-11 5 5-11 11zM7 12l5 5m-2-8 5 5m-2-8 5 5',
  gauge:'M3 17a9 9 0 1 1 18 0H3zm9 0 4-6m-9-1 1 1m4-4v1m5 2-1 1',
  receipt:'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zm3 5h8m-8 4h8m-8 4h4',
  scale:'m3 16 13-13 5 5L8 21zm5-5 2 2m1-5 2 2m1-5 2 2', ruler:'m3 16 13-13 5 5L8 21zm5-5 2 2m1-5 2 2m1-5 2 2',
  slope:'M3 19h18V5L3 19zm13 0v-4h5', weight:'M9 9a3 3 0 1 1 6 0m-9 0h12l3 12H3z', area:'M4 4h16v16H4zm4 8h8m-3-3 3 3-3 3',
  bolt:'m13 2-9 12h7l-1 8 10-12h-7z', drop:'M12 2c3 5 7 8 7 13a7 7 0 0 1-14 0c0-5 4-8 7-13z',
  pipe:'M3 7h10v10H3zm10 3h8v4h-8M6 7v10m4-10v10', truck:'M2 5h13v12H2zm13 5h4l3 3v4h-7M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  copy:'M8 8h12v12H8zM4 16V4h12', save:'M4 3h13l3 3v15H4zM8 3v6h8V3m-8 18v-7h8v7', refresh:'M20 8a8 8 0 1 0 .4 7M20 3v5h-5',
  clear:'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5', download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  print:'M6 8V3h12v5M6 17H3V8h18v9h-3m-12-4h12v8H6zm12-2h.1', plus:'M12 5v14M5 12h14',
  x:'m6 6 12 12M6 18 18 6', check:'m4 12 5 5L20 6', wifi:'M2.5 8.5a15 15 0 0 1 19 0m-16 3a10 10 0 0 1 13 0m-10 3a5.5 5.5 0 0 1 7 0M12 19h.01',
  info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zm0-11v5m0-8h.01', list:'M9 6h12M9 12h12M9 18h12M3 6h.1M3 12h.1M3 18h.1',
  keypad:'M4 4h16v16H4zm4 4h.1m4 0h.1m4 0h.1m-8 4h.1m4 0h.1m4 0h.1m-8 4h.1m4 0h.1m4 0h.1'
};
export function icon(name,size=20,extra='') {
  const p = paths[name] ?? paths.grid;
  return `<svg class="icon ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p}"/></svg>`;
}
