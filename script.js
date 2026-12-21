const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
const PYODIDE_INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const PY_FILE_URL = "trapezoidal_rule.py";

let pyodideInstance = null;
let pythonSource = "";
let lastResultData = null;

const elStatus = document.getElementById("pyStatus");
const elStatusText = document.getElementById("pyStatusText");
const elLoadAlert = document.getElementById("pyLoadAlert");
const elLoadMsg = document.getElementById("pyLoadMsg");
const elPickerWrap = document.getElementById("pyPickerWrap");
const elBtnPickPy = document.getElementById("btnPickPy");
const elPyFileInput = document.getElementById("pyFileInput");
const elCalcAlert = document.getElementById("calcAlert");
const elNegWarn = document.getElementById("negWarn");
const elResults = document.getElementById("resultsArea");
const elBtnHitung = document.getElementById("btnHitung");
const elBtnRetry = document.getElementById("btnRetryPy");
const elBtnDownload = document.getElementById("btnDownloadPng");
const elInputT = document.getElementById("inputWaktu");
const elInputV = document.getElementById("inputKecepatan");
const elPyCodeView = document.getElementById("pyCodeView");

// Formatting helpers (Indonesian locale style)
function fmtNum(val, decimals = 2) {
  if (Math.abs(val) < 1e-12) val = 0;
  return val.toLocaleString("id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function fmtCompact(val) {
  if (Math.abs(val) < 1e-12) return "0";
  if (Math.abs(val - Math.round(val)) < 1e-9) return Math.round(val).toString();
  return val.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

function niceStep(range, targetTicks = 5) {
  if (range <= 0) return 1;
  const rough = range / targetTicks;
  const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
  const frac = rough / pow10;
  let nice;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  else nice = 10;
  return nice * pow10;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) existing.remove();
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Gagal mengunduh pyodide.js dari CDN."));
    document.head.appendChild(s);
  });
}

async function fetchPythonFile() {
  const res = await fetch(PY_FILE_URL, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`File ${PY_FILE_URL} gagal dimuat (HTTP ${res.status}).`);
  }
  return await res.text();
}

function applyPythonSource(sourceText) {
  pyodideInstance.runPython(sourceText);
  const hasFn = Boolean(
    pyodideInstance.runPython("'hitung_dari_input' in globals() and callable(hitung_dari_input)")
  );
  if (!hasFn) {
    throw new Error("Fungsi hitung_dari_input() tidak ditemukan di dalam file Python.");
  }

  pythonSource = sourceText;
  elPyCodeView.textContent = pythonSource;

  const pyVer = pyodideInstance.runPython("import sys; sys.version.split()[0]");
  elStatus.className = "status-pill ready";
  elStatusText.textContent = `Python ${pyVer} Aktif`;
  elLoadAlert.className = "alert";
  elPickerWrap.classList.add("is-hidden");
  elBtnRetry.classList.add("is-hidden");
  elBtnHitung.disabled = false;
  elBtnDownload.disabled = false;
  elResults.classList.remove("loading");

  runCalculation();
}

async function initPyodide() {
  elStatus.className = "status-pill";
  elStatusText.textContent = "Memuat Python (Pyodide)...";
  elLoadAlert.className = "alert info show";
  elLoadMsg.innerHTML =
    "Sedang mengunduh runtime <strong>Python (Pyodide)</strong> dari CDN pertama kali (±10 MB) dan memuat <code>trapezoidal_rule.py</code>. Mohon tunggu beberapa detik.";
  elPickerWrap.classList.add("is-hidden");
  elBtnRetry.classList.add("is-hidden");
  elBtnHitung.disabled = true;
  elBtnDownload.disabled = true;

  try {
    if (!pyodideInstance) {
      await loadScript(PYODIDE_CDN);
      pyodideInstance = await loadPyodide({ indexURL: PYODIDE_INDEX_URL });
    }
  } catch (err) {
    console.error(err);
    elStatus.className = "status-pill error";
    elStatusText.textContent = "Python Gagal Dimuat";
    elLoadAlert.className = "alert error show";
    elLoadMsg.innerHTML =
      "<strong>Pyodide gagal dimuat.</strong> Pastikan perangkat terhubung ke internet untuk memuat runtime Python. " +
      "Jika WebView memblokir WebAssembly/CDN, buka file <code>index.html</code> ini melalui browser Chrome.";
    elBtnRetry.classList.remove("is-hidden");
    return;
  }

  try {
    const sourceText = await fetchPythonFile();
    applyPythonSource(sourceText);
  } catch (err) {
    console.warn(err);
    elStatus.className = "status-pill error";
    elStatusText.textContent = "Pilih File .py";
    elLoadAlert.className = "alert warn show";
    elLoadMsg.innerHTML =
      "<strong>Runtime Python siap, tetapi <code>trapezoidal_rule.py</code> tidak bisa dibaca otomatis.</strong> " +
      "Jalankan lewat Preview Spck Editor, VS Code Live Server, atau <code>python -m http.server 8000</code> — " +
      "atau pilih file <code>trapezoidal_rule.py</code> secara manual di bawah ini.";
    elPickerWrap.classList.remove("is-hidden");
    elBtnRetry.classList.remove("is-hidden");
  }
}

function runCalculation() {
  if (!pyodideInstance || !pythonSource) return;
  elCalcAlert.className = "alert error";
  elNegWarn.className = "alert warn";

  pyodideInstance.globals.set("_in_t", elInputT.value);
  pyodideInstance.globals.set("_in_v", elInputV.value);

  let rawJson;
  try {
    rawJson = pyodideInstance.runPython("hitung_dari_input(_in_t, _in_v)");
  } catch (err) {
    elCalcAlert.textContent = "Terjadi error saat menjalankan Python: " + err.message;
    elCalcAlert.className = "alert error show";
    return;
  }

  const parsed = JSON.parse(rawJson);
  if (parsed.error) {
    elCalcAlert.textContent = parsed.error;
    elCalcAlert.className = "alert error show";
    return;
  }

  lastResultData = parsed.data;
  if (lastResultData.ada_negatif) {
    elNegWarn.className = "alert warn show";
  }

  renderKPIs(lastResultData);
  renderTable(lastResultData);
  drawVelocityChart(document.getElementById("canvasVelocity"), lastResultData);
  drawCumulativeChart(document.getElementById("canvasCumulative"), lastResultData);
}

function renderKPIs(d) {
  document.getElementById("kpiJarakM").textContent = `${fmtNum(d.total_jarak_m, 2)} m`;
  document.getElementById("kpiJarakKm").textContent = `${fmtNum(d.total_jarak_km, 3)} km`;
  document.getElementById("kpiVrataMs").textContent = `${fmtNum(d.v_rata_ms, 2)} m/s`;
  document.getElementById("kpiVrataKmh").textContent = `${fmtNum(d.v_rata_kmh, 2)} km/jam`;
  document.getElementById("kpiSubCount").textContent = `${d.luas_sub.length}`;
  document.getElementById("kpiPointCount").textContent = `dari ${d.t.length} titik data`;
  document.getElementById("kpiRentang").textContent = `${fmtCompact(d.t[0])}–${fmtCompact(d.t[d.t.length - 1])} s`;

  const firstDt = d.dt[0];
  const isUniform = d.dt.every((val) => Math.abs(val - firstDt) < 1e-9);
  document.getElementById("kpiIntervalTipe").textContent = isUniform
    ? `Seragam (Δt = ${fmtCompact(firstDt)} s)`
    : "Interval tidak seragam";
}

function renderTable(d) {
  const tbody = document.getElementById("tableBody");
  const tfoot = document.getElementById("tableFoot");
  tbody.innerHTML = "";

  for (let i = 0; i < d.luas_sub.length; i++) {
    const tr = document.createElement("tr");
    const rumusText = `½ × (${fmtCompact(d.v[i])} + ${fmtCompact(d.v[i + 1])}) × ${fmtCompact(d.dt[i])}`;
    tr.innerHTML = `
      <td><span class="tag-sub">L${i + 1}</span></td>
      <td>[${fmtCompact(d.t[i])}, ${fmtCompact(d.t[i + 1])}]</td>
      <td class="num">${fmtCompact(d.dt[i])}</td>
      <td>${fmtCompact(d.v[i])} &amp; ${fmtCompact(d.v[i + 1])}</td>
      <td class="code-formula">${rumusText}</td>
      <td class="num"><strong>${fmtNum(d.luas_sub[i], 2)}</strong></td>
      <td class="num">${fmtNum(d.kumulatif[i + 1], 2)}</td>
    `;
    tbody.appendChild(tr);
  }

  tfoot.innerHTML = `
    <tr>
      <td colspan="2">Total</td>
      <td class="num">${fmtCompact(d.rentang_t)}</td>
      <td colspan="2">Rata-rata: ${fmtNum(d.v_rata_ms, 2)} m/s (${fmtNum(d.v_rata_kmh, 2)} km/jam)</td>
      <td class="num">${fmtNum(d.total_jarak_m, 2)} m</td>
      <td class="num">${fmtNum(d.total_jarak_km, 3)} km</td>
    </tr>
  `;
}

// Setup Retina Canvas cleanly
function prepCanvas(canvas, cssHeight) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const cssWidth = canvas.parentElement.clientWidth || 640;
  canvas.style.height = cssHeight + "px";
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  return { ctx, W: cssWidth, H: cssHeight };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawVelocityChart(canvas, d, fixedDims = null) {
  let ctx, W, H;
  if (fixedDims) {
    ({ ctx, W, H } = fixedDims);
  } else {
    const cssH = (canvas.parentElement.clientWidth || 640) < 520 ? 270 : 340;
    ({ ctx, W, H } = prepCanvas(canvas, cssH));
  }

  const isNarrow = W < 500;
  const m = { top: isNarrow ? 26 : 30, right: isNarrow ? 18 : 26, bottom: 44, left: isNarrow ? 46 : 56 };
  const pw = W - m.left - m.right;
  const ph = H - m.top - m.bottom;

  const tMin = d.t[0];
  const tMax = d.t[d.t.length - 1];
  const tSpan = Math.max(tMax - tMin, 1);
  const xPad = 0.04 * tSpan;
  const xDomMin = tMin - xPad;
  const xDomMax = tMax + xPad;

  const vRawMin = Math.min(0, ...d.v);
  const vRawMax = Math.max(0, ...d.v);
  const vSpan = Math.max(vRawMax - vRawMin, 1);
  const yStep = niceStep(vSpan * 1.15, isNarrow ? 4 : 5);
  const yDomMin = vRawMin < 0 ? Math.floor((vRawMin - 0.12 * vSpan) / yStep) * yStep : 0;
  const yDomMax = Math.ceil((vRawMax + 0.25 * vSpan) / yStep) * yStep;

  const sx = (t) => m.left + ((t - xDomMin) / (xDomMax - xDomMin)) * pw;
  const sy = (v) => m.top + (1 - (v - yDomMin) / (yDomMax - yDomMin)) * ph;
  const yZero = sy(0);

  // Horizontal gridlines & Y ticks
  ctx.font = `${isNarrow ? 10.5 : 11.5}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let yVal = yDomMin; yVal <= yDomMax + 1e-9; yVal += yStep) {
    const py = sy(yVal);
    ctx.strokeStyle = Math.abs(yVal) < 1e-9 ? "#64748b" : "#e2e8f0";
    ctx.lineWidth = Math.abs(yVal) < 1e-9 ? 1.2 : 1;
    ctx.setLineDash(Math.abs(yVal) < 1e-9 ? [] : [3, 4]);
    ctx.beginPath();
    ctx.moveTo(m.left, py);
    ctx.lineTo(W - m.right, py);
    ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.fillText(fmtCompact(yVal), m.left - 8, py);
  }
  ctx.setLineDash([]);

  // Vertical gridlines & X ticks
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  let lastTickX = -999;
  for (let i = 0; i < d.t.length; i++) {
    const px = sx(d.t[i]);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(px, m.top);
    ctx.lineTo(px, m.top + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    if (px - lastTickX >= 32 || i === d.t.length - 1) {
      ctx.fillStyle = "#475569";
      ctx.fillText(fmtCompact(d.t[i]), px, m.top + ph + 8);
      lastTickX = px;
    }
  }

  // Draw trapezoids
  const colors = [
    { fill: "rgba(37, 99, 235, 0.22)", stroke: "rgba(37, 99, 235, 0.72)" },
    { fill: "rgba(13, 148, 136, 0.22)", stroke: "rgba(13, 148, 136, 0.72)" }
  ];

  for (let i = 0; i < d.luas_sub.length; i++) {
    const x1 = sx(d.t[i]);
    const x2 = sx(d.t[i + 1]);
    const y1 = sy(d.v[i]);
    const y2 = sy(d.v[i + 1]);
    const col = colors[i % 2];

    ctx.beginPath();
    ctx.moveTo(x1, yZero);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2, yZero);
    ctx.closePath();
    ctx.fillStyle = col.fill;
    ctx.fill();

    // Dashed vertical divider
    ctx.strokeStyle = "rgba(71, 85, 105, 0.45)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x1, yZero);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (i === d.luas_sub.length - 1) {
      ctx.beginPath();
      ctx.moveTo(x2, yZero);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Area label
    const segW = x2 - x1;
    const avgV = 0.5 * (d.v[i] + d.v[i + 1]);
    const segH = Math.abs(sy(avgV) - yZero);
    if (segW >= (isNarrow ? 34 : 44) && segH >= 28) {
      let lx = 0.5 * (x1 + x2);
      if (i === 0 && d.v[i] === 0 && d.v[i + 1] > 0) lx = x1 + 0.66 * segW;
      else if (i === d.luas_sub.length - 1 && d.v[i + 1] === 0 && d.v[i] > 0) lx = x1 + 0.34 * segW;
      const ly = yZero + 0.46 * (sy(avgV) - yZero);

      ctx.fillStyle = "#1e293b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${isNarrow ? 9.5 : 11}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(`L${i + 1}`, lx, ly - (isNarrow ? 5 : 6.5));
      ctx.font = `600 ${isNarrow ? 9 : 10.5}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(`${fmtCompact(d.luas_sub[i])} m`, lx, ly + (isNarrow ? 6 : 7));
    }
  }

  // Axes border
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(m.left, m.top);
  ctx.lineTo(m.left, m.top + ph);
  ctx.lineTo(W - m.right, m.top + ph);
  ctx.stroke();

  // Velocity curve
  ctx.strokeStyle = "#1e3a5f";
  ctx.lineWidth = 2.6;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < d.t.length; i++) {
    const px = sx(d.t[i]);
    const py = sy(d.v[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Markers & value labels
  let lastLblX = -999;
  for (let i = 0; i < d.t.length; i++) {
    const px = sx(d.t[i]);
    const py = sy(d.v[i]);
    ctx.beginPath();
    ctx.arc(px, py, isNarrow ? 4.5 : 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#1e3a5f";
    ctx.stroke();

    const isFirst = i === 0;
    const isLast = i === d.t.length - 1;
    if (px - lastLblX >= (isNarrow ? 34 : 38) || isLast) {
      let ox = 0;
      let oy = d.v[i] < 0 ? 15 : -11;
      ctx.textAlign = "center";
      if (isFirst && d.t.length > 1 && d.v[1] > d.v[0]) {
        ox = -4;
        oy = -15;
        ctx.textAlign = "left";
      } else if (isLast && d.t.length > 1 && d.v[d.v.length - 2] > d.v[i]) {
        ox = 4;
        oy = -15;
        ctx.textAlign = "right";
      }
      ctx.textBaseline = d.v[i] < 0 ? "top" : "bottom";
      ctx.fillStyle = "#0f172a";
      ctx.font = `600 ${isNarrow ? 9.5 : 10.8}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(isNarrow ? fmtCompact(d.v[i]) : `${fmtCompact(d.v[i])} m/s`, px + ox, py + oy);
      lastLblX = px;
    }
  }

  // Axis labels
  ctx.fillStyle = "#1e293b";
  ctx.font = `600 ${isNarrow ? 11 : 12}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("Waktu, t (detik)", m.left + pw / 2, H - 6);

  ctx.save();
  ctx.translate(15, m.top + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Kecepatan, v (m/s)", 0, 0);
  ctx.restore();

  // Summary box inside chart on wider screens
  if (!isNarrow) {
    const lines = [
      "Estimasi (Trapezoidal Rule)",
      `Total Jarak : ${fmtNum(d.total_jarak_m, 2)} m (${fmtNum(d.total_jarak_km, 3)} km)`,
      `v rata-rata : ${fmtNum(d.v_rata_ms, 2)} m/s (${fmtNum(d.v_rata_kmh, 1)} km/jam)`
    ];
    ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const boxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
    const boxH = 56;
    const bx = W - m.right - boxW - 6;
    const by = m.top + 6;
    ctx.fillStyle = "rgba(248, 250, 252, 0.94)";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, bx, by, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = '700 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(lines[0], bx + 10, by + 9);
    ctx.font = '500 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(lines[1], bx + 10, by + 24);
    ctx.fillText(lines[2], bx + 10, by + 39);
  }
}

function drawCumulativeChart(canvas, d, fixedDims = null) {
  let ctx, W, H;
  if (fixedDims) {
    ({ ctx, W, H } = fixedDims);
  } else {
    const cssH = (canvas.parentElement.clientWidth || 640) < 520 ? 220 : 250;
    ({ ctx, W, H } = prepCanvas(canvas, cssH));
  }

  const isNarrow = W < 500;
  const m = { top: 24, right: isNarrow ? 18 : 26, bottom: 44, left: isNarrow ? 50 : 60 };
  const pw = W - m.left - m.right;
  const ph = H - m.top - m.bottom;

  const tMin = d.t[0];
  const tMax = d.t[d.t.length - 1];
  const tSpan = Math.max(tMax - tMin, 1);
  const xPad = 0.04 * tSpan;
  const xDomMin = tMin - xPad;
  const xDomMax = tMax + xPad;

  const sRawMin = Math.min(0, ...d.kumulatif);
  const sRawMax = Math.max(0, ...d.kumulatif);
  const sSpan = Math.max(sRawMax - sRawMin, 1);
  const yStep = niceStep(sSpan * 1.15, 4);
  const yDomMin = sRawMin < 0 ? Math.floor((sRawMin - 0.1 * sSpan) / yStep) * yStep : 0;
  const yDomMax = Math.ceil((sRawMax + 0.24 * sSpan) / yStep) * yStep;

  const sx = (t) => m.left + ((t - xDomMin) / (xDomMax - xDomMin)) * pw;
  const sy = (s) => m.top + (1 - (s - yDomMin) / (yDomMax - yDomMin)) * ph;
  const yZero = sy(0);

  // Grid & Y ticks
  ctx.font = `${isNarrow ? 10.5 : 11.5}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let yVal = yDomMin; yVal <= yDomMax + 1e-9; yVal += yStep) {
    const py = sy(yVal);
    ctx.strokeStyle = Math.abs(yVal) < 1e-9 ? "#64748b" : "#e2e8f0";
    ctx.lineWidth = Math.abs(yVal) < 1e-9 ? 1.2 : 1;
    ctx.setLineDash(Math.abs(yVal) < 1e-9 ? [] : [3, 4]);
    ctx.beginPath();
    ctx.moveTo(m.left, py);
    ctx.lineTo(W - m.right, py);
    ctx.stroke();
    ctx.fillStyle = "#475569";
    ctx.fillText(fmtCompact(yVal), m.left - 8, py);
  }
  ctx.setLineDash([]);

  // X grid & ticks
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  let lastTickX = -999;
  for (let i = 0; i < d.t.length; i++) {
    const px = sx(d.t[i]);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(px, m.top);
    ctx.lineTo(px, m.top + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    if (px - lastTickX >= 32 || i === d.t.length - 1) {
      ctx.fillStyle = "#475569";
      ctx.fillText(fmtCompact(d.t[i]), px, m.top + ph + 8);
      lastTickX = px;
    }
  }

  // Fill under cumulative curve
  ctx.beginPath();
  ctx.moveTo(sx(d.t[0]), yZero);
  for (let i = 0; i < d.t.length; i++) ctx.lineTo(sx(d.t[i]), sy(d.kumulatif[i]));
  ctx.lineTo(sx(d.t[d.t.length - 1]), yZero);
  ctx.closePath();
  ctx.fillStyle = "rgba(13, 148, 136, 0.14)";
  ctx.fill();

  // Axis border
  ctx.strokeStyle = "#64748b";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(m.left, m.top);
  ctx.lineTo(m.left, m.top + ph);
  ctx.lineTo(W - m.right, m.top + ph);
  ctx.stroke();

  // Line
  ctx.strokeStyle = "#0f766e";
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < d.t.length; i++) {
    const px = sx(d.t[i]);
    const py = sy(d.kumulatif[i]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Square markers & labels
  let lastLblX = -999;
  for (let i = 0; i < d.t.length; i++) {
    const px = sx(d.t[i]);
    const py = sy(d.kumulatif[i]);
    const sz = isNarrow ? 7 : 8.5;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#0f766e";
    ctx.lineWidth = 2;
    ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    ctx.strokeRect(px - sz / 2, py - sz / 2, sz, sz);

    if (px - lastLblX >= (isNarrow ? 36 : 42) || i === d.t.length - 1) {
      let ox = 0;
      let oy = -10;
      ctx.textAlign = "center";
      if (i === 0) { ox = 6; ctx.textAlign = "left"; }
      else if (i === d.t.length - 1) { ox = -4; ctx.textAlign = "right"; }
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#134e4a";
      ctx.font = `600 ${isNarrow ? 9.5 : 10.6}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.fillText(isNarrow ? fmtCompact(d.kumulatif[i]) : `${fmtCompact(d.kumulatif[i])} m`, px + ox, py + oy);
      lastLblX = px;
    }
  }

  // Axis labels
  ctx.fillStyle = "#1e293b";
  ctx.font = `600 ${isNarrow ? 11 : 12}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("Waktu, t (detik)", m.left + pw / 2, H - 6);

  ctx.save();
  ctx.translate(15, m.top + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Jarak Kumulatif, s (m)", 0, 0);
  ctx.restore();
}

// Export combined high-res PNG for laporan/presentasi
function exportCombinedPNG() {
  if (!lastResultData) return;
  const scale = 2;
  const W = 960;
  const H = 716;
  const off = document.createElement("canvas");
  off.width = W * scale;
  off.height = H * scale;
  const ctx = off.getContext("2d");
  ctx.scale(scale, scale);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#1e3a5f";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = '800 19px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText("Kelompok 3 — Estimasi Jarak Tempuh Kendaraan (Integral Tentu)", W / 2, 16);

  ctx.fillStyle = "#475569";
  ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText("Grafik Kecepatan terhadap Waktu v(t) — Metode Trapezoidal Rule (Python/Pyodide)", W / 2, 44);

  ctx.fillStyle = "#0f766e";
  ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText("Kirana Romana Putri (26101019) & Azka Dzikrullah Azhar (26101024) | Prodi Informatika — STTM AR. FACHRUDDIN | Kalkulus", W / 2, 65);

  ctx.save();
  ctx.translate(20, 90);
  drawVelocityChart(null, lastResultData, { ctx, W: W - 40, H: 320 });
  ctx.restore();

  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText("Grafik Jarak Kumulatif terhadap Waktu s(t)", W / 2, 428);

  ctx.save();
  ctx.translate(20, 448);
  drawCumulativeChart(null, lastResultData, { ctx, W: W - 40, H: 242 });
  ctx.restore();

  const link = document.createElement("a");
  link.download = "grafik_kecepatan_vs_waktu.png";
  link.href = off.toDataURL("image/png");
  link.click();
}

// Event bindings
elBtnHitung.addEventListener("click", runCalculation);
elBtnRetry.addEventListener("click", initPyodide);
elBtnDownload.addEventListener("click", exportCombinedPNG);

elBtnPickPy.addEventListener("click", () => {
  elPyFileInput.click();
});

elPyFileInput.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !pyodideInstance) return;
  try {
    const sourceText = await file.text();
    applyPythonSource(sourceText);
  } catch (err) {
    elStatus.className = "status-pill error";
    elStatusText.textContent = "File .py Tidak Valid";
    elLoadAlert.className = "alert error show";
    elLoadMsg.textContent = "Gagal menjalankan file yang dipilih: " + err.message;
    elPickerWrap.classList.remove("is-hidden");
  } finally {
    e.target.value = "";
  }
});

document.getElementById("btnPresetUniform").addEventListener("click", () => {
  elInputT.value = "0, 10, 20, 30, 40, 50, 60";
  elInputV.value = "0, 8, 15, 20, 20, 12, 0";
  if (pyodideInstance && pythonSource) runCalculation();
});

document.getElementById("btnPresetNonUniform").addEventListener("click", () => {
  elInputT.value = "0, 5, 15, 22, 35, 50";
  elInputV.value = "0, 6, 14, 18, 10, 0";
  if (pyodideInstance && pythonSource) runCalculation();
});

document.getElementById("btnCopyPy").addEventListener("click", async (e) => {
  if (!pythonSource) return;
  const btn = e.currentTarget;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(pythonSource);
    } else {
      const ta = document.createElement("textarea");
      ta.value = pythonSource;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    btn.textContent = "Tersalin!";
  } catch {
    btn.textContent = "Gagal salin";
  }
  setTimeout(() => (btn.textContent = "Salin Kode"), 1800);
});

[elInputT, elInputV].forEach((inp) => {
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && pyodideInstance && pythonSource) runCalculation();
  });
});

let resizeTimer;
window.addEventListener("resize", () => {
  if (!lastResultData) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    drawVelocityChart(document.getElementById("canvasVelocity"), lastResultData);
    drawCumulativeChart(document.getElementById("canvasCumulative"), lastResultData);
  }, 80);
});

// Start loading Pyodide and trapezoidal_rule.py on page load
initPyodide();
