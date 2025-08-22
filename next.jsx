# File: package.json
{
  "name": "food-safety-dashboard",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "next": "^14.2.7",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "recharts": "^2.12.7"
  },
  "devDependencies": {
    "autoprefixer": "^10.4.19",
    "eslint": "^8.57.0",
    "eslint-config-next": "^14.2.7",
    "postcss": "^8.4.38",
    "tailwindcss": "^3.4.10"
  }
}

---
# File: next.config.mjs
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};
export default nextConfig;

---
# File: tailwind.config.js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./pages/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  theme: { extend: {} },
  plugins: [],
};

---
# File: postcss.config.js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};

---
# File: .gitignore
node_modules
.next
out
.DS_Store
.env*

---
# File: app/globals.css
@tailwind base;
@tailwind components;
@tailwind utilities;

html, body { height: 100%; }

---
# File: app/layout.js
export const metadata = {
  title: "Dashboard Keamanan Pangan",
  description: "Simulasi pengujian Sianida, E. coli, dan Nitrit per subdivisi Bidokkes",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className="bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}

---
# File: app/page.js
"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  LineChart,
  Line,
  Cell,
} from "recharts";
import "./globals.css";

// =============================
// Dashboard Keamanan Pangan (Simulasi)
// - 100 sampel individu
// - Subdivisi: Bidokkes Polda Sumatera Utara, Sumatera Selatan, Lampung
// - Tes: Sianida (mg/kg), E. coli (CFU/g), Nitrit (mg/kg)
// - Data simulasi & proyeksi edukatif (bukan standar resmi)
// =============================

const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#ef4444", "#a855f7", "#06b6d4"]; // palet
const REGIONS = [
  "Bidokkes Polda Sumatera Utara",
  "Bidokkes Polda Sumatera Selatan",
  "Bidokkes Polda Lampung",
];
const EDUCATION = ["SD", "SMP", "SMA", "D3", "S1+"];
const GENDER = ["Laki-laki", "Perempuan"];
const AREA = ["Urban", "Rural"];

const THRESHOLDS = { sianida_mgkg: 0.05, ecoli_cfu: 100, nitrit_mgkg: 150 };

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeDataset(n = 100, seed = 123456) {
  const r = mulberry32(seed);
  const regionsSplit = [0.4, 0.35, 0.25];
  const data = [];
  for (let i = 1; i <= n; i++) {
    const p = r();
    let regionIndex = 0;
    if (p < regionsSplit[0]) regionIndex = 0;
    else if (p < regionsSplit[0] + regionsSplit[1]) regionIndex = 1;
    else regionIndex = 2;

    const region = REGIONS[regionIndex];
    const age = Math.floor(r() * 48) + 18; // 18-65
    const gender = GENDER[Math.floor(r() * GENDER.length)];
    const education = EDUCATION[Math.floor(r() * EDUCATION.length)];
    const area = AREA[Math.floor(r() * AREA.length)];
    const regionBias = [1.05, 0.95, 1.0][regionIndex];
    const sianida_mgkg = Number(((r() * 0.09) * regionBias).toFixed(3));
    const ecoli_cfu = Math.floor(r() * 320 * regionBias);
    const nitrit_mgkg = Math.floor(r() * 220 * regionBias);

    const fail_sianida = sianida_mgkg > THRESHOLDS.sianida_mgkg;
    const fail_ecoli = ecoli_cfu > THRESHOLDS.ecoli_cfu;
    const fail_nitrit = nitrit_mgkg > THRESHOLDS.nitrit_mgkg;

    data.push({
      id: i,
      region,
      age,
      gender,
      education,
      area,
      sianida_mgkg,
      ecoli_cfu,
      nitrit_mgkg,
      fail_sianida,
      fail_ecoli,
      fail_nitrit,
    });
  }
  return data;
}

function downloadCSV(rows, filename = "simulasi_keamanan_pangan.csv") {
  if (!rows?.length) return;
  const header = Object.keys(rows[0]);
  const csv = [header.join(",")]
    .concat(
      rows.map((row) =>
        header
          .map((k) => {
            const val = row[k];
            if (typeof val === "string") {
              return `"${val.replaceAll('"', '""')}"`;
            }
            return String(val);
          })
          .join(",")
      )
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function Page() {
  const [seed, setSeed] = useState(123456);
  const [regionFilter, setRegionFilter] = useState(new Set(REGIONS));
  const [selectedTest, setSelectedTest] = useState("Semua");
  const [monthlyDelta, setMonthlyDelta] = useState(5);

  const data = useMemo(() => makeDataset(100, seed), [seed]);

  const filtered = useMemo(() => {
    const f = data.filter((d) => regionFilter.has(d.region));
    if (selectedTest === "Semua") return f;
    if (selectedTest === "Sianida") return f.filter((d) => d.fail_sianida);
    if (selectedTest === "E. coli") return f.filter((d) => d.fail_ecoli);
    if (selectedTest === "Nitrit") return f.filter((d) => d.fail_nitrit);
    return f;
  }, [data, regionFilter, selectedTest]);

  const kpi = useMemo(() => {
    const total = filtered.length;
    const failS = filtered.filter((d) => d.fail_sianida).length;
    const failE = filtered.filter((d) => d.fail_ecoli).length;
    const failN = filtered.filter((d) => d.fail_nitrit).length;
    const anyFail = filtered.filter((d) => d.fail_sianida || d.fail_ecoli || d.fail_nitrit).length;
    return { total, anyFail, rateAny: total ? (anyFail / total) * 100 : 0, failS, failE, failN };
  }, [filtered]);

  const perRegion = useMemo(() => {
    return REGIONS.filter((r) => regionFilter.has(r)).map((region) => {
      const rows = filtered.filter((d) => d.region === region);
      const total = rows.length || 1;
      const s = rows.filter((d) => d.fail_sianida).length;
      const e = rows.filter((d) => d.fail_ecoli).length;
      const n = rows.filter((d) => d.fail_nitrit).length;
      return {
        region: region.replace("Bidokkes Polda ", ""),
        Sianida: Number(((s / total) * 100).toFixed(1)),
        "E. coli": Number(((e / total) * 100).toFixed(1)),
        Nitrit: Number(((n / total) * 100).toFixed(1)),
      };
    });
  }, [filtered, regionFilter]);

  const eduDist = useMemo(() => {
    const res = EDUCATION.map((e) => ({ name: e, value: 0 }));
    filtered.forEach((d) => {
      const idx = EDUCATION.indexOf(d.education);
      if (idx >= 0) res[idx].value += 1;
    });
    return res;
  }, [filtered]);

  const ageBuckets = [
    { name: "18-25", min: 18, max: 25 },
    { name: "26-35", min: 26, max: 35 },
    { name: "36-45", min: 36, max: 45 },
    { name: "46-55", min: 46, max: 55 },
    { name: "56-65", min: 56, max: 65 },
  ];
  const ageDist = useMemo(() => {
    return ageBuckets.map((b) => ({
      range: b.name,
      count: filtered.filter((d) => d.age >= b.min && d.age <= b.max).length,
    }));
  }, [filtered]);

  const failedRows = useMemo(() => {
    const scored = filtered
      .map((d) => ({ ...d, failCount: [d.fail_sianida, d.fail_ecoli, d.fail_nitrit].filter(Boolean).length }))
      .filter((d) => d.failCount > 0)
      .sort((a, b) => b.failCount - a.failCount);
    return scored.slice(0, 15);
  }, [filtered]);

  const projection = useMemo(() => {
    const rateNow = kpi.total ? kpi.anyFail / kpi.total : 0;
    const delta = monthlyDelta / 100;
    const months = ["Bulan 0", "Bulan 1", "Bulan 2", "Bulan 3"];
    return months.map((m, i) => ({
      name: m,
      "Tingkat Gagal (%)": Number((Math.min(1, rateNow * Math.pow(1 + delta, i)) * 100).toFixed(2)),
    }));
  }, [kpi, monthlyDelta]);

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">Dashboard Keamanan Pangan – Simulasi</h1>
            <p className="text-sm text-slate-600 mt-1">100 sampel | Subdivisi: Bidokkes Polda Sumatera Utara, Sumatera Selatan, Lampung. Tes: Sianida, E. coli, Nitrit.</p>
            <p className="text-xs text-slate-500 mt-1">Catatan: Data & ambang bersifat ilustratif untuk latihan, bukan standar resmi.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setSeed((s) => s + 1)} className="px-4 py-2 rounded-2xl bg-blue-600 text-white hover:bg-blue-700 shadow">Regenerasi Data</button>
            <button onClick={() => downloadCSV(filtered)} className="px-4 py-2 rounded-2xl bg-emerald-600 text-white hover:bg-emerald-700 shadow">Unduh CSV (Filter Aktif)</button>
          </div>
        </header>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-semibold mb-2">Filter Subdivisi</h2>
            <div className="flex flex-col gap-2">
              {REGIONS.map((rgn) => (
                <label key={rgn} className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={regionFilter.has(rgn)} onChange={(e) => {
                    const next = new Set(regionFilter);
                    if (e.target.checked) next.add(rgn); else next.delete(rgn);
                    setRegionFilter(next);
                  }} />
                  <span>{rgn}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-semibold mb-2">Sorotan Tes</h2>
            <div className="flex flex-wrap gap-2">
              {["Semua", "Sianida", "E. coli", "Nitrit"].map((t) => (
                <button key={t} onClick={() => setSelectedTest(t)} className={`px-3 py-1.5 rounded-2xl border ${selectedTest === t ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-700 hover:bg-slate-50 border-slate-300"}`}>{t}</button>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-2">Mode "Semua" menampilkan seluruh sampel (filter subdivisi tetap aktif). Mode per tes hanya menampilkan kasus gagal untuk tes tersebut.</p>
          </div>

          <div className="bg-white rounded-2xl shadow p-4">
            <h2 className="font-semibold mb-2">Proyeksi 3 Bulan</h2>
            <label className="text-sm">Perubahan bulanan (–30% s.d. +30%): <span className="font-semibold">{monthlyDelta}%</span></label>
            <input type="range" min={-30} max={30} step={1} value={monthlyDelta} onChange={(e) => setMonthlyDelta(parseInt(e.target.value))} className="w-full mt-2" />
            <p className="text-xs text-slate-500 mt-2">Ubah asumsi tren tingkat kegagalan. Positif = naik; negatif = turun.</p>
          </div>
        </section>

        <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl shadow p-4"><h3 className="text-sm text-slate-500">Total Sampel</h3><p className="text-2xl font-bold">{kpi.total}</p></div>
          <div className="bg-white rounded-2xl shadow p-4"><h3 className="text-sm text-slate-500">Gagal (Sianida)</h3><p className="text-2xl font-bold">{kpi.failS}</p></div>
          <div className="bg-white rounded-2xl shadow p-4"><h3 className="text-sm text-slate-500">Gagal (E. coli)</h3><p className="text-2xl font-bold">{kpi.failE}</p></div>
          <div className="bg-white rounded-2xl shadow p-4"><h3 className="text-sm text-slate-500">Gagal (Nitrit)</h3><p className="text-2xl font-bold">{kpi.failN}</p></div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl shadow p-4">
            <h3 className="font-semibold mb-2">% Kasus Gagal per Subdivisi & Tes</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={perRegion} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="region" />
                  <YAxis unit="%" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Sianida" fill={COLORS[0]} />
                  <Bar dataKey="E. coli" fill={COLORS[3]} />
                  <Bar dataKey="Nitrit" fill={COLORS[2]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow p-4">
            <h3 className="font-semibold mb-2">Komposisi Pendidikan</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={eduDist} dataKey="value" nameKey="name" outerRadius={100} label>
                    {eduDist.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl shadow p-4">
            <h3 className="font-semibold mb-2">Distribusi Umur (Jumlah Sampel)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ageDist} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill={COLORS[5]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow p-4">
            <h3 className="font-semibold mb-2">Proyeksi Tingkat Gagal (Keseluruhan)</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={projection} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis unit="%" domain={[0, 100]} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="Tingkat Gagal (%)" stroke={COLORS[1]} strokeWidth={3} dot />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl shadow p-4">
          <h3 className="font-semibold mb-2">Kasus Gagal (Top 15)</h3>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2">ID</th>
                  <th>Subdivisi</th>
                  <th>Umur</th>
                  <th>Gender</th>
                  <th>Pendidikan</th>
                  <th>Area</th>
                  <th>Sianida (mg/kg)</th>
                  <th>E. coli (CFU/g)</th>
                  <th>Nitrit (mg/kg)</th>
                  <th>Gagal Tes</th>
                </tr>
              </thead>
              <tbody>
                {failedRows.map((d) => (
                  <tr key={d.id} className="border-b hover:bg-slate-50">
                    <td className="py-2">{d.id}</td>
                    <td>{d.region}</td>
                    <td>{d.age}</td>
                    <td>{d.gender}</td>
                    <td>{d.education}</td>
                    <td>{d.area}</td>
                    <td className={d.fail_sianida ? "text-red-600 font-semibold" : ""}>{d.sianida_mgkg}</td>
                    <td className={d.fail_ecoli ? "text-red-600 font-semibold" : ""}>{d.ecoli_cfu}</td>
                    <td className={d.fail_nitrit ? "text-red-600 font-semibold" : ""}>{d.nitrit_mgkg}</td>
                    <td>{[d.fail_sianida && "Sianida", d.fail_ecoli && "E. coli", d.fail_nitrit && "Nitrit"].filter(Boolean).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="text-xs text-slate-500">Dashboard simulasi. Ambang & parameter dapat disesuaikan sesuai SOP/Permenkes/standar institusi.</footer>
      </div>
    </div>
  );
}

---
# File: README.md

## Food Safety Dashboard – Next.js (Vercel Ready)

**Stack**: Next.js App Router, Tailwind CSS, Recharts.

### Cara Jalankan Lokal
```bash
npm i
npm run dev
```
Buka http://localhost:3000

### Deploy ke Vercel
1. Push project ini ke GitHub (atau GitLab/Bitbucket).
2. Buka https://vercel.com → **Add New Project** → pilih repo → **Deploy**.
3. (Opsional) Tambahkan custom domain di **Project → Settings → Domains**.

### Penyesuaian
- Ganti ambang pada `THRESHOLDS` di `app/page.js`.
- Ubah subdivisi/variabel demografi di konstanta `REGIONS`, `EDUCATION`, `GENDER`, `AREA`.
- Tambahkan indikator/tes baru dengan menambahkan kolom pada dataset dan chart terkait.

### Catatan
Data & ambang bersifat **simulasi edukatif**, bukan acuan regulasi. Sesuaikan dengan SOP/Permenkes jika digunakan untuk operasional.
