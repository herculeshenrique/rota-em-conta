/* Rota em Conta — inicializador seguro (AES-256-GCM / WebCrypto) • versão 1.1.1.
   Desbloqueia pelo fragmento do link pessoal ou por colagem do link/código na tela protegida.
   O resultado é lembrado apenas no armazenamento local do aparelho onde foi desbloqueado. */
(async function () {
  "use strict";
  const vault = window.ROTA_VAULT;
  const cacheKey = "rota-em-conta:vault-cache:v1";
  const appView = document.getElementById("view");
  function b64urlBytes(text) {
    const b = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4));
    const out = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }
  function extractKey(text) {
    const raw = String(text || "").trim();
    const inLink = raw.match(/acesso=([A-Za-z0-9_-]+)/);
    if (inLink) return inLink[1];
    if (/^[A-Za-z0-9_-]{43}$/.test(raw)) return raw;
    return "";
  }
  async function decrypt(keyText) {
    const key = await crypto.subtle.importKey("raw", b64urlBytes(keyText), { name: "AES-GCM" }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64urlBytes(vault.iv), tagLength: 128 }, key, b64urlBytes(vault.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  function saveCache(data) {
    try { localStorage.setItem(cacheKey, JSON.stringify({ tag: vault.data.slice(0, 28), data: data })); } catch (e) { /* memória apenas nesta sessão */ }
  }
  function restoreChrome() {
    const nav = document.querySelector(".bottom-nav");
    if (nav) nav.style.display = "";
    const pill = document.querySelector(".real-pill");
    if (pill) pill.style.display = "";
  }
  function showLock(message, invalidLink) {
    const fab = document.getElementById("fab");
    if (fab) fab.classList.add("hidden");
    const nav = document.querySelector(".bottom-nav");
    if (nav) nav.style.display = "none";
    const pill = document.querySelector(".real-pill");
    if (pill) pill.style.display = "none";
    appView.innerHTML = '<div class="view"><div class="info-card" style="margin-top:18px;padding:24px 19px"><div style="text-align:center"><div style="width:58px;height:58px;border-radius:19px;margin:0 auto 12px;display:grid;place-items:center;background:#102A43;color:#fff;font-size:27px">🔒</div><h3 style="justify-content:center;font-size:19px">Conteúdo protegido</h3><p style="margin-top:9px;font-size:12.8px;text-align:center">' + message + '</p></div>' +
      '<form id="vault-unlock-form" novalidate style="margin-top:17px"><div class="field"><label for="vault-key-input">Link pessoal ou código de acesso</label><input id="vault-key-input" name="access" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Cole aqui o link completo ou o código" aria-describedby="vault-error"></div>' +
      '<button type="submit" class="btn primary" style="width:100%;margin-top:12px">Desbloquear neste aparelho</button><div id="vault-error" class="form-error" role="alert" style="margin-top:10px"></div></form>' +
      '<div class="privacy-note" style="margin-top:14px"><span>🔐</span><span>Seus dados são cifrados com AES-256-GCM e decriptados somente neste aparelho. O código não é enviado ao GitHub. No iPhone instalado pela Tela de Início, é necessário desbloquear uma vez dentro do próprio app.</span></div></div></div>';
    const form = document.getElementById("vault-unlock-form");
    const input = document.getElementById("vault-key-input");
    const errorBox = document.getElementById("vault-error");
    const button = form.querySelector('button[type="submit"]');
    if (invalidLink) { errorBox.textContent = "O link usado está incompleto ou foi alterado. Cole abaixo o link pessoal completo ou o código de acesso."; errorBox.classList.add("show"); }
    form.addEventListener("submit", async function (ev) {
      ev.preventDefault();
      const keyText = extractKey(input.value);
      errorBox.classList.remove("show");
      if (!keyText) { errorBox.textContent = "Cole o link pessoal completo (com #acesso=...) ou apenas o código de 43 caracteres."; errorBox.classList.add("show"); input.focus(); return; }
      button.disabled = true; button.textContent = "Desbloqueando…";
      try {
        const fresh = await decrypt(keyText);
        saveCache(fresh);
        try { history.replaceState(null, "", location.pathname + location.search + "#inicio"); } catch (e) { /* alguns navegadores restringem histórico */ }
        restoreChrome();
        window.ROTA_DATA = fresh;
        startRota();
      } catch (err) {
        errorBox.textContent = "Link ou código inválido. Confira se copiou o endereço completo e tente novamente."; errorBox.classList.add("show");
        button.disabled = false; button.textContent = "Desbloquear neste aparelho";
      }
    });
  }
  let data = null;
  const found = (location.hash || "").match(/acesso=([A-Za-z0-9_-]+)/);
  if (found) {
    try {
      data = await decrypt(found[1]);
      saveCache(data);
      history.replaceState(null, "", location.pathname + location.search + "#inicio");
    } catch (err) {
      showLock("Não foi possível desbloquear automaticamente com este link.", true);
      return;
    }
  } else {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (cached && cached.tag === vault.data.slice(0, 28) && cached.data) data = cached.data;
    } catch (e) { /* armazenamento indisponível ou cache inválido */ }
  }
  if (!data) {
    showLock("Este armazenamento ainda não foi desbloqueado. Se você abriu pelo ícone na Tela de Início, o iPhone pode usar um espaço separado do Safari. Cole abaixo o seu link pessoal completo ou o código de acesso.", false);
    window.addEventListener("hashchange", function () { if (/acesso=/.test(location.hash)) location.reload(); });
    return;
  }
  window.ROTA_DATA = data;
  startRota();

function startRota() {
/* Rota em Conta — lógica do aplicativo (vanilla JS, offline-first) */
(function () {
  "use strict";

  const BASE = window.ROTA_DATA;
  const MOV99 = Array.isArray(BASE.movimentacoes99) ? BASE.movimentacoes99 : [];
  const APP_VERSION = "1.1.1";
  const BACKUP_FORMAT = "rota-em-conta-backup-local";
  const BACKUP_SCHEMA = 1;
  const STORAGE_KEY = "rota-em-conta:user-data:v1";
  const TABS = ["inicio", "recebimentos", "abastecimentos", "custos", "mais"];
  const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  const CATEGORY_META = {
    "Lavagem": { color: "#0EA5E9", soft: "#E0F2FE", icon: "droplet" },
    "Manutenção": { color: "#2563EB", soft: "#E0ECFF", icon: "wrench" },
    "Pneus": { color: "#64748B", soft: "#E8EDF3", icon: "tire" },
    "Seguro": { color: "#7C3AED", soft: "#EDE9FE", icon: "shield" },
    "IPVA": { color: "#D97706", soft: "#FEF3C7", icon: "doc" },
    "Estacionamento": { color: "#F97316", soft: "#FFEDD5", icon: "parking" },
    "Outros": { color: "#94A3B8", soft: "#EEF2F6", icon: "wallet" }
  };
  const METRICS = {
    valor: { key: "fuelTotal", label: "Gasto em combustível", color: "#D97706", labelColor: "#8a4b05", area: "rgba(245,158,11,.12)" },
    litros: { key: "liters", label: "Litros abastecidos", color: "#0F766E", labelColor: "#0f5e59", area: "rgba(20,184,166,.12)" },
    preco: { key: "avgPrice", label: "Preço médio pago por litro", color: "#2563EB", labelColor: "#1d4ed8", area: "rgba(59,130,246,.10)" }
  };

  const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const brl0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const numInt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
  const num1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const num2 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num3 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const num4 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });

  function money(v) { return brl.format(Number.isFinite(Number(v)) ? Number(v) : 0).replace(/\u00a0/g, " "); }
  function money0(v) { return brl0.format(Number.isFinite(Number(v)) ? Number(v) : 0).replace(/\u00a0/g, " "); }
  function liters(v) { return num3.format(Number(v) || 0); }
  function liters1(v) { return num1.format(Number(v) || 0); }
  function price4(v) { return num4.format(Number(v) || 0); }
  function price2(v) { return num2.format(Number(v) || 0); }
  function pct(v, total) { return total > 0 ? (100 * v / total).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%" : "0%"; }
  function round(v, decimals) { const p = Math.pow(10, decimals); return Math.round((v + Number.EPSILON) * p) / p; }
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }
  function icon(name, cls) { return '<svg class="icon ' + (cls || "") + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>'; }
  function normalizeText(v) {
    return String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  // ---------------------------------------------------------------- Datas
  function parts(iso) {
    const p = String(iso || "").split("-").map(Number);
    return { y: p[0], m: p[1], d: p[2] };
  }
  function dateObj(iso) { const p = parts(iso); return new Date(p.y, p.m - 1, p.d, 12, 0, 0); }
  function dateBR(iso) { const p = parts(iso); return String(p.d).padStart(2, "0") + "/" + String(p.m).padStart(2, "0") + "/" + p.y; }
  function dateLong(iso) {
    const p = parts(iso); const dt = dateObj(iso);
    return WEEKDAYS[dt.getDay()] + ", " + p.d + " de " + MONTHS_LONG[p.m - 1] + " de " + p.y;
  }
  function dateShort(iso) { const p = parts(iso); return String(p.d).padStart(2, "0") + "/" + String(p.m).padStart(2, "0") + "/" + String(p.y).slice(2); }
  function monthKey(iso) { return String(iso).slice(0, 7); }
  function monthLong(key) { const p = key.split("-").map(Number); return MONTHS_LONG[p[1] - 1].charAt(0).toUpperCase() + MONTHS_LONG[p[1] - 1].slice(1) + " de " + p[0]; }
  function monthShort(key) { return MONTHS_SHORT[Number(key.split("-")[1]) - 1].charAt(0).toUpperCase() + MONTHS_SHORT[Number(key.split("-")[1]) - 1].slice(1); }
  function monthShortUpper(key) { return MONTHS_SHORT[Number(key.split("-")[1]) - 1].toUpperCase(); }
  function periodLabel(start, end) {
    const a = parts(start), b = parts(end);
    if (a.y === b.y) {
      return String(a.d).padStart(2, "0") + " " + MONTHS_SHORT[a.m - 1].toUpperCase() + " — " + String(b.d).padStart(2, "0") + " " + MONTHS_SHORT[b.m - 1].toUpperCase() + " DE " + b.y;
    }
    return dateShort(start) + " — " + dateShort(end);
  }
  function todayISO() {
    const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  // ---------------------------------------------------------------- Estado e dados locais
  const state = {
    tab: "inicio", fuelFilter: "todos", costFilter: "Todos", search: "", metric: "valor",
    receiptFilter: "todos",
    local: { fuel: [], costs: [], seqFuel: 0, seqCost: 0 }, fuel: [], costs: [], receipts: [], deferredPrompt: null, lastFocus: null
  };

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.fuel) && Array.isArray(parsed.costs)) {
        state.local = { fuel: parsed.fuel, costs: parsed.costs, seqFuel: parsed.seqFuel || parsed.fuel.length, seqCost: parsed.seqCost || parsed.costs.length };
      }
    } catch (err) { /* armazenamento indisponível ou dados inválidos: usa somente a base original */ }
  }
  function saveLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.local)); } catch (err) { showToast("Não foi possível salvar no aparelho."); }
  }
  function rebuild() {
    state.fuel = BASE.fuel.concat(state.local.fuel);
    state.costs = BASE.costs.concat(state.local.costs);
    state.receipts = MOV99.slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : a.time < b.time ? 1 : a.time > b.time ? -1 : 0;
    });
  }

  function computeSummary() {
    const fuel = state.fuel, costs = state.costs;
    const receipts = state.receipts;
    const receiptIn = receipts.filter(function (r) { return r.kind === "entrada"; });
    const receiptOut = receipts.filter(function (r) { return r.kind === "saida"; });
    const totalReceived = round(receiptIn.reduce(function (a, r) { return a + Number(r.amount); }, 0), 2);
    const totalSentPix = round(receiptOut.reduce(function (a, r) { return a - Number(r.amount); }, 0), 2);
    const receiptDi = receiptIn.reduce(function (a, r) { return a + Number(r.amount); }, 0);
    const receiptDo = receiptOut.reduce(function (a, r) { return a + Number(r.amount); }, 0);
    const receiptResult = round(receiptDi + receiptDo, 2);
    const receiptDates = receipts.map(function (r) { return r.date; }).sort();
    const keys = Array.from(new Set(fuel.map(function (r) { return monthKey(r.date); }).concat(costs.map(function (r) { return monthKey(r.date); })))).sort();
    const months = keys.map(function (key) {
      const fr = fuel.filter(function (r) { return monthKey(r.date) === key; });
      const cr = costs.filter(function (r) { return monthKey(r.date) === key; });
      const fuelTotal = fr.reduce(function (a, r) { return a + r.total; }, 0);
      const litersTotal = fr.reduce(function (a, r) { return a + r.liters; }, 0);
      const otherTotal = cr.reduce(function (a, r) { return a + (Number.isFinite(r.value) ? r.value : 0); }, 0);
      const otherByCategory = {};
      cr.forEach(function (r) { if (Number.isFinite(r.value)) otherByCategory[r.category] = (otherByCategory[r.category] || 0) + r.value; });
      return { key: key, label: monthLong(key), short: monthShort(key), count: fr.length, liters: litersTotal, fuelTotal: fuelTotal, otherTotal: otherTotal, total: fuelTotal + otherTotal, avgPrice: litersTotal > 0 ? fuelTotal / litersTotal : 0, otherByCategory: otherByCategory };
    });
    const totalFuel = fuel.reduce(function (a, r) { return a + r.total; }, 0);
    const totalLiters = fuel.reduce(function (a, r) { return a + r.liters; }, 0);
    const totalOther = costs.reduce(function (a, r) { return a + (Number.isFinite(r.value) ? r.value : 0); }, 0);
    const categoryTotals = {};
    costs.forEach(function (r) { if (Number.isFinite(r.value)) categoryTotals[r.category] = (categoryTotals[r.category] || 0) + r.value; });
    const allDates = fuel.map(function (r) { return r.date; }).concat(costs.map(function (r) { return r.date; })).concat(receiptDates).sort();
    const estimValue = fuel.filter(function (r) { return r.valueEstimated; });
    const estimLiters = fuel.filter(function (r) { return r.litersEstimated; });
    const flagged = fuel.filter(function (r) { return r.status !== "Informado"; });
    const divergent = fuel.filter(function (r) { return r.difference !== null && r.difference !== undefined && Math.abs(r.difference) >= 0.15; });
    return {
      months: months, totalFuel: totalFuel, totalLiters: totalLiters, totalOther: totalOther, total: totalFuel + totalOther,
      avgPrice: totalLiters > 0 ? totalFuel / totalLiters : 0, categoryTotals: categoryTotals,
      totalReceived: totalReceived, totalSentPix: totalSentPix, receiptResult: receiptResult,
      receiptInCount: receiptIn.length, receiptOutCount: receiptOut.length, receiptCount: receipts.length,
      receiptStart: receiptDates[0] || null, receiptEnd: receiptDates[receiptDates.length - 1] || null,
      receivedMinusRecorded: round(totalReceived - (totalFuel + totalOther), 2),
      start: allDates[0] || BASE.meta.periodStart, end: allDates[allDates.length - 1] || BASE.meta.periodEnd,
      flaggedCount: flagged.length, divergentCount: divergent.length, flagged: flagged, divergent: divergent,
      estimateValueCount: estimValue.length, estimateValueTotal: estimValue.reduce(function (a, r) { return a + r.total; }, 0),
      estimateLitersCount: estimLiters.length, estimateLitersTotal: estimLiters.reduce(function (a, r) { return a + r.liters; }, 0)
    };
  }

  // ---------------------------------------------------------------- Gráficos SVG
  function niceCeil(value) {
    if (!(value > 0)) return 1;
    const pow = Math.pow(10, Math.floor(Math.log10(value)));
    const n = value / pow;
    const steps = [1, 2, 2.5, 3, 4, 5, 6, 8, 10];
    let nice = 10;
    for (let i = 0; i < steps.length; i++) { if (n <= steps[i] + 1e-9) { nice = steps[i]; break; } }
    return nice * pow;
  }
  function axisMoney(v) { return v >= 1000 ? "R$ " + numInt.format(v / 1000) + " mil" : "R$ " + numInt.format(v); }
  function stackedMonthChart(months) {
    const W = 360, H = 236, L = 46, R = 12, T = 24, B = 35;
    const plotW = W - L - R, plotH = H - T - B, baseY = H - B;
    const shown = months.slice(-6);
    const maxVal = Math.max.apply(null, shown.map(function (m) { return m.total; }).concat([1]));
    const high = niceCeil(maxVal);
    const ticks = [0, high * 0.25, high * 0.5, high * 0.75, high];
    let s = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gráfico de colunas empilhadas com os gastos registrados por mês">';
    ticks.forEach(function (t) {
      const y = baseY - (t / high) * plotH;
      s += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" stroke="#E7EDF2" stroke-width="1"/>';
      s += '<text x="' + (L - 6) + '" y="' + (y + 3.2).toFixed(1) + '" text-anchor="end" font-size="9" fill="#718096">' + esc(axisMoney(t)) + '</text>';
    });
    const band = plotW / Math.max(shown.length, 1);
    const barW = Math.min(46, band * 0.52);
    shown.forEach(function (m, i) {
      const cx = L + (i + 0.5) * band;
      const x = cx - barW / 2;
      const fuelH = (m.fuelTotal / high) * plotH;
      const otherH = (m.otherTotal / high) * plotH;
      const yFuel = baseY - fuelH;
      const yOther = yFuel - otherH;
      const labelY = Math.max(12, yOther - 7);
      s += '<g class="chart-tap" data-action="open-month" data-month="' + esc(m.key) + '" role="button" tabindex="0" aria-label="Ver detalhes de ' + esc(m.label) + ': ' + esc(money(m.total)) + '">';
      s += '<title>' + esc(m.label + ": " + money(m.total)) + '</title>';
      s += '<rect x="' + (cx - band / 2 + 3).toFixed(1) + '" y="' + T + '" width="' + (band - 6).toFixed(1) + '" height="' + plotH + '" rx="8" fill="transparent"/>';
      if (fuelH > 0.2) s += '<rect class="bar-shape" x="' + x.toFixed(1) + '" y="' + yFuel.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(fuelH, 1).toFixed(1) + '" rx="4.5" fill="#D97706"/>';
      if (otherH > 0.2) s += '<rect class="bar-shape" x="' + x.toFixed(1) + '" y="' + yOther.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + Math.max(otherH, 1).toFixed(1) + '" rx="4.5" fill="#2563EB"/>';
      s += '<text x="' + cx.toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="middle" font-size="10" font-weight="800" fill="#102A43">' + esc(money0(Math.round(m.total))) + '</text>';
      s += '<text x="' + cx.toFixed(1) + '" y="' + (H - 13) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#64748B">' + esc(m.short) + '</text>';
      s += '</g>';
    });
    s += '</svg>';
    return s;
  }

  function metricChart(months, metric) {
    const cfg = METRICS[metric];
    const W = 360, H = 228, L = 52, R = 16, T = 27, B = 36;
    const plotW = W - L - R, plotH = H - T - B, baseY = H - B;
    const shown = months.slice(-6);
    const vals = shown.map(function (m) { return Number(m[cfg.key]) || 0; });
    let low = 0, high = niceCeil(Math.max.apply(null, vals.concat([1])));
    let ticks = [0, high * 0.25, high * 0.5, high * 0.75, high];
    if (metric === "preco") {
      const mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
      low = Math.floor((mn - 0.1) * 10) / 10;
      high = Math.ceil((mx + 0.1) * 10) / 10;
      if (high - low < 0.8) { const mid = (low + high) / 2; low = Math.floor((mid - 0.45) * 10) / 10; high = Math.ceil((mid + 0.45) * 10) / 10; }
      ticks = Array.from({ length: 5 }, function (_, i) { return low + (high - low) * i / 4; });
    }
    const range = high - low || 1;
    const xs = shown.map(function (_, i) { return shown.length === 1 ? L + plotW / 2 : L + (i / (shown.length - 1)) * plotW; });
    const ys = vals.map(function (v) { return baseY - ((v - low) / range) * plotH; });
    function fmtVal(v) { return metric === "valor" ? money0(Math.round(v)) : metric === "litros" ? liters1(v) + " L" : money(v); }
    function tick(v) { return metric === "valor" ? axisMoney(v) : metric === "litros" ? numInt.format(Math.round(v)) + " L" : money(v); }
    let s = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(cfg.label + " por mês") + '">';
    ticks.forEach(function (t) {
      const y = baseY - ((t - low) / range) * plotH;
      s += '<line x1="' + L + '" y1="' + y.toFixed(1) + '" x2="' + (W - R) + '" y2="' + y.toFixed(1) + '" stroke="#E7EDF2" stroke-width="1"/>';
      s += '<text x="' + (L - 7) + '" y="' + (y + 3.2).toFixed(1) + '" text-anchor="end" font-size="8.8" fill="#718096">' + esc(tick(t)) + '</text>';
    });
    if (shown.length > 1) {
      const area = ys.map(function (y, i) { return (i ? "L" : "M") + xs[i].toFixed(1) + " " + y.toFixed(1); }).join(" ") + " L" + xs[xs.length - 1].toFixed(1) + " " + baseY + " L" + xs[0].toFixed(1) + " " + baseY + " Z";
      s += '<path d="' + area + '" fill="' + cfg.area + '"/>';
      s += '<polyline points="' + xs.map(function (x, i) { return x.toFixed(1) + "," + ys[i].toFixed(1); }).join(" ") + '" fill="none" stroke="' + cfg.color + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    shown.forEach(function (m, i) {
      const x = xs[i], y = ys[i];
      s += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.6" fill="#FFFFFF" stroke="' + cfg.color + '" stroke-width="2.6"><title>' + esc(m.label + ": " + fmtVal(vals[i])) + '</title></circle>';
      const anchor = shown.length === 1 ? "middle" : (i === 0 ? "start" : i === shown.length - 1 ? "end" : "middle");
      const tx = shown.length === 1 ? x : (i === 0 ? x - 1 : i === shown.length - 1 ? x + 1 : x);
      s += '<text x="' + tx.toFixed(1) + '" y="' + Math.max(12, y - 10).toFixed(1) + '" text-anchor="' + anchor + '" font-size="9.5" font-weight="800" fill="' + cfg.labelColor + '">' + esc(fmtVal(vals[i])) + '</text>';
      s += '<text x="' + x.toFixed(1) + '" y="' + (H - 13) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#64748B">' + esc(m.short) + '</text>';
    });
    s += '</svg>';
    return s;
  }

  function donutChart(parts, total) {
    const r = 54, c = 2 * Math.PI * r, size = 144, center = 72;
    let offset = 0;
    let circles = '<circle cx="' + center + '" cy="' + center + '" r="' + r + '" fill="none" stroke="#EDF2F6" stroke-width="22"/>';
    parts.forEach(function (p) {
      const len = total > 0 ? (p.value / total) * c : 0;
      if (len <= 0) return;
      const visible = Math.max(len - 2.2, 0.5);
      circles += '<circle cx="' + center + '" cy="' + center + '" r="' + r + '" fill="none" stroke="' + p.color + '" stroke-width="22" stroke-dasharray="' + visible.toFixed(2) + " " + (c - visible).toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" stroke-linecap="butt"><title>' + esc(p.name + ": " + money(p.value)) + '</title></circle>';
      offset += len;
    });
    return '<div class="donut-box"><svg viewBox="0 0 144 144" role="img" aria-label="Composição dos custos registrados">' + circles + '</svg><div class="donut-center"><span>Total</span><strong>' + esc(money0(Math.round(total))) + '</strong></div></div>';
  }

  // ---------------------------------------------------------------- Componentes reutilizáveis
  function topHeader() { return; }

  function alertProfit(s) {
    return '<div class="alert-card">' +
      '<div class="alert-icon">' + icon("alert") + '</div>' +
      '<div class="alert-copy"><strong>Há recebimentos, mas ainda não dá para calcular lucro</strong>' +
      '<p>O extrato 99Pay mostra ' + esc(money(s.totalReceived)) + ' em saques recebidos. Isso não é lucro nem faturamento bruto: faltam comissões, gorjetas, incentivos e custos fixos.</p>' +
      '<button type="button" class="link-btn" data-action="open-profit-info">Entenda o que falta ' + icon("chevron") + '</button></div></div>';
  }

  // ---------------------------------------------------------------- Início
  function renderHome(s) {
    const compParts = [{ name: "Combustível", value: s.totalFuel, color: "#D97706" }];
    Object.keys(s.categoryTotals).sort(function (a, b) { return s.categoryTotals[b] - s.categoryTotals[a]; }).forEach(function (cat) {
      const meta = CATEGORY_META[cat] || CATEGORY_META["Outros"];
      compParts.push({ name: cat === "Manutenção" ? "Manutenção e revisão" : cat === "Pneus" ? "Pneus e reparos" : cat === "Lavagem" ? "Lavagem" : cat, value: s.categoryTotals[cat], color: meta.color });
    });
    const donut = donutChart(compParts, s.total);
    const donutRows = compParts.map(function (p) {
      return '<div class="donut-row"><span class="legend-dot" style="background:' + p.color + '"></span><span class="donut-name">' + esc(p.name) + '</span><span class="donut-value">' + esc(money0(Math.round(p.value))) + '<small>' + esc(pct(p.value, s.total)) + '</small></span></div>';
    }).join("");
    const otherSorted = Object.keys(s.categoryTotals).sort(function (a, b) { return s.categoryTotals[b] - s.categoryTotals[a]; });
    const maxOther = Math.max.apply(null, otherSorted.map(function (k) { return s.categoryTotals[k]; }).concat([1]));
    const hbars = otherSorted.length === 0 ? '<div class="empty-state"><strong>Nenhum outro custo registrado</strong><p>Os custos adicionados aparecerão aqui.</p></div>' : otherSorted.map(function (cat) {
      const meta = CATEGORY_META[cat] || CATEGORY_META["Outros"];
      const val = s.categoryTotals[cat];
      return '<div class="hbar-row"><div class="hbar-head"><span>' + esc(cat) + '</span><strong>' + esc(money(val)) + '<small>' + esc(pct(val, s.totalOther)) + ' dos outros</small></strong></div><div class="hbar-track"><div class="hbar-fill" style="width:' + Math.max(4, (val / maxOther) * 100).toFixed(1) + '%;background:' + meta.color + '"></div></div></div>';
    }).join("");
    const cfg = METRICS[state.metric];
    const metricValue = state.metric === "valor" ? money(s.totalFuel) : state.metric === "litros" ? liters(s.totalLiters) + " L" : money(s.avgPrice) + "/L";
    const metricCaption = state.metric === "valor" ? "Total de combustível no período" : state.metric === "litros" ? "Volume total registrado" : "Média ponderada paga no período";
    const fuelShare = pct(s.totalFuel, s.total);
    return '<div class="view">' +
      '<div class="hero-total">' + icon("route", "hero-watermark") +
        '<div class="hero-eyebrow">' + icon("income") + 'Recebido em saques • 99Pay</div>' +
        '<div class="hero-value">' + esc(money(s.totalReceived)) + '</div>' +
        '<div class="hero-caption">' + s.receiptInCount + ' saques creditados • ' + esc(periodLabel(s.receiptStart, s.receiptEnd)) + '</div>' +
        '<div class="hero-chips"><span class="hero-chip">' + icon("wallet") + 'Custos registrados: ' + esc(money(s.total)) + '</span><span class="hero-chip">' + icon("fuel") + s.fuelCount + ' abastecimentos</span></div>' +
      '</div>' +
      alertProfit(s) +
      '<div class="section-head"><div><span class="section-kicker">Resumo do período</span><h2>Seus números até agora</h2></div></div>' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card fuel"><div class="kpi-top"><div class="kpi-icon">' + icon("fuel") + '</div><span class="kpi-label">COMBUSTÍVEL</span></div><div class="kpi-value">' + esc(money(s.totalFuel)) + '</div><div class="kpi-foot">' + esc(fuelShare) + ' dos custos registrados</div></div>' +
        '<div class="kpi-card liters"><div class="kpi-top"><div class="kpi-icon">' + icon("droplet") + '</div><span class="kpi-label">LITROS ABASTECIDOS</span></div><div class="kpi-value small">' + esc(liters(s.totalLiters)) + ' L</div><div class="kpi-foot">Soma da litragem dos abastecimentos</div></div>' +
        '<div class="kpi-card price"><div class="kpi-top"><div class="kpi-icon">' + icon("wallet") + '</div><span class="kpi-label">PREÇO MÉDIO / LITRO</span></div><div class="kpi-value">' + esc(money(s.avgPrice)) + '</div><div class="kpi-foot">Média ponderada: valor pago ÷ litros</div></div>' +
        '<div class="kpi-card other"><div class="kpi-top"><div class="kpi-icon">' + icon("wrench") + '</div><span class="kpi-label">OUTROS CUSTOS</span></div><div class="kpi-value">' + esc(money(s.totalOther)) + '</div><div class="kpi-foot">Lavagem, manutenção/revisão e pneus</div></div>' +
      '</div>' +
      '<article class="chart-card" style="margin-top:13px">' +
        '<div class="chart-head"><div><h3>Extrato 99Pay</h3><p>O que entrou e o que saiu da conta 99Pay</p></div><span class="chart-badge">' + s.receiptCount + ' lançamentos</span></div>' +
        '<div class="summary-strip">' +
          '<div class="summary-tile received"><span>Saques recebidos</span><strong>' + esc(money(s.totalReceived)) + '</strong><small>' + s.receiptInCount + ' créditos na 99Pay</small></div>' +
          '<div class="summary-tile sent"><span>Pix enviados</span><strong>' + esc(money(s.totalSentPix)) + '</strong><small>' + s.receiptOutCount + ' débitos na 99Pay</small></div>' +
        '</div>' +
        '<div class="receipt-net"><span>Saques recebidos − Pix enviados</span><strong>' + esc(money(s.receiptResult)) + '</strong></div>' +
        '<button type="button" class="subtle-action" data-action="go-tab" data-tab="recebimentos">Ver extrato de recebimentos ' + icon("chevron") + '</button>' +
      '</article>' +
      '<div class="section-head"><div><span class="section-kicker">Visão do período</span><h2>Para onde foi seu dinheiro</h2><p>Toque nas barras mensais para abrir os detalhes.</p></div></div>' +
      '<article class="chart-card">' +
        '<div class="chart-head"><div><h3>Gastos registrados por mês</h3><p>Combustível + outros custos conhecidos</p></div><span class="chart-badge amber">Mensal</span></div>' +
        stackedMonthChart(s.months) +
        '<div class="legend-row"><span class="legend-item"><span class="legend-dot" style="background:#D97706"></span>Combustível</span><span class="legend-item"><span class="legend-dot" style="background:#2563EB"></span>Outros custos conhecidos</span></div>' +
        '<div class="chart-footnote">' + icon("info") + '<span>Os custos anotados vão de 17/09 a 23/12: setembro e dezembro são meses parciais.</span></div>' +
      '</article>' +
      '<article class="chart-card">' +
        '<div class="chart-head"><div><h3>Combustível mês a mês</h3><p>Compare gasto, volume e preço médio</p></div></div>' +
        '<div class="segmented" role="group" aria-label="Escolher indicador do gráfico">' +
          Object.keys(METRICS).map(function (k) { return '<button type="button" data-action="set-metric" data-metric="' + k + '" class="' + (state.metric === k ? "active" : "") + '" aria-pressed="' + (state.metric === k) + '">' + (k === "valor" ? "Gasto" : k === "litros" ? "Litros" : "Preço/L") + '</button>'; }).join("") +
        '</div>' +
        '<div class="metric-summary"><span>' + esc(metricCaption) + ':</span> <strong>' + esc(metricValue) + '</strong></div>' +
        metricChart(s.months, state.metric) +
        '<div class="chart-footnote">' + icon("info") + '<span>' + esc(cfg.label) + ' calculado com os abastecimentos registrados em cada mês.</span></div>' +
      '</article>' +
      '<article class="chart-card">' +
        '<div class="chart-head"><div><h3>Composição dos custos</h3><p>Quanto cada grupo representa do total</p></div><span class="chart-badge">Anual</span></div>' +
        '<div class="donut-layout">' + donut + '<div class="donut-legend">' + donutRows + '</div></div>' +
      '</article>' +
      '<article class="chart-card">' +
        '<div class="chart-head"><div><h3>Outros custos conhecidos</h3><p>Valores explícitos além do combustível</p></div><span class="chart-badge">' + esc(money(s.totalOther)) + '</span></div>' +
        '<div class="hbar-list">' + hbars + '</div>' +
        '<button type="button" class="subtle-action" data-action="go-tab" data-tab="custos">Ver todos os lançamentos ' + icon("chevron") + '</button>' +
      '</article>' +
      '<p class="app-footer-note">Rota em Conta • seus dados ficam salvos somente neste aparelho.<br>Versão 1.1 • custos de 17/09 a 23/12/2026 • 99Pay de 19/09 a 29/12/2026</p>' +
    '</div>';
  }

  // ---------------------------------------------------------------- Abastecimentos
  function fuelMatches(r, filter) {
    if (filter === "todos") return true;
    if (filter === "informado") return r.status === "Informado";
    if (filter === "ressalva") return r.status !== "Informado";
    if (filter === "estimado") return !!(r.valueEstimated || r.litersEstimated);
    if (filter === "divergencia") return r.difference !== null && r.difference !== undefined && Math.abs(r.difference) >= 0.15;
    return true;
  }
  function fuelSearch(r, query) {
    if (!query) return true;
    const q = normalizeText(query);
    const hay = normalizeText([r.id, dateBR(r.date), r.originalDate, r.fuel || "não informado", money(r.total), price4(r.effectivePrice), r.status, r.notes, r.total.toFixed(2), r.liters.toFixed(3)].join(" "));
    return q.split(/\s+/).every(function (t) { return hay.indexOf(t) >= 0; });
  }
  function renderFuelResults() {
    const filtered = state.fuel.filter(function (r) { return fuelMatches(r, state.fuelFilter) && fuelSearch(r, state.search.trim()); }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
    if (!filtered.length) return '<div class="empty-state">' + icon("search") + '<strong>Nenhum abastecimento encontrado</strong><p>Tente outro termo ou selecione outro filtro.</p></div>';
    const groups = {};
    filtered.forEach(function (r) { const k = monthKey(r.date); (groups[k] = groups[k] || []).push(r); });
    let html = '';
    Object.keys(groups).sort().reverse().forEach(function (k) {
      const g = groups[k]; const sub = g.reduce(function (a, r) { return a + r.total; }, 0);
      html += '<section class="month-group"><div class="month-heading"><h3>' + esc(monthLong(k)) + '</h3><span>' + g.length + (g.length === 1 ? ' registro' : ' registros') + ' • ' + esc(money(sub)) + '</span></div>';
      g.forEach(function (r) { html += fuelCard(r); });
      html += '</section>';
    });
    return html;
  }
  function fuelCard(r) {
    const p = parts(r.date); const alert = r.status !== "Informado";
    let tag = "";
    if (alert) {
      const txt = (r.valueEstimated || r.litersEstimated) ? "Estimado" : "Conferir";
      tag = '<span class="mini-tag warn">' + txt + '</span>';
    } else if (r.local) { tag = '<span class="mini-tag ok">Salvo</span>'; }
    const fuelLabel = r.fuel ? r.fuel : "combustível";
    return '<button type="button" class="record-card ' + (alert ? "has-alert" : "") + '" data-action="open-fuel" data-id="' + esc(r.id) + '">' +
      '<span class="date-tile"><span class="day">' + String(p.d).padStart(2, "0") + '</span><span class="mon">' + monthShortUpper(monthKey(r.date)) + '</span></span>' +
      '<span class="record-main"><span class="record-title">' + esc(liters(r.liters)) + ' L de ' + esc(fuelLabel) + '</span><span class="record-sub">' + esc(money(r.total)) + ' • ' + esc(price4(r.effectivePrice)) + '/L' + (r.local ? ' • adicionado por você' : '') + '</span></span>' +
      '<span class="record-side">' + tag + icon("chevron", "chev") + '</span></button>';
  }
  function renderFuelListOnly() {
    const target = document.getElementById("fuel-results");
    if (target) target.innerHTML = renderFuelResults();
  }
  function renderFuelPage(s) {
    const counts = {
      todos: s.fuelCount, ressalva: s.flaggedCount, informado: s.fuelCount - s.flaggedCount,
      estimado: state.fuel.filter(function (r) { return r.valueEstimated || r.litersEstimated; }).length, divergencia: s.divergentCount
    };
    const filters = [["todos", "Todos"], ["ressalva", "Com ressalva"], ["estimado", "Estimados"], ["divergencia", "Divergências"], ["informado", "Informados"]];
    return '<div class="view"><div class="page-head"><span class="page-eyebrow">COMBUSTÍVEL</span><h1>Abastecimentos</h1><p>' + s.fuelCount + ' registros • ' + esc(money(s.totalFuel)) + ' pagos em combustível.</p></div>' +
      '<div class="summary-strip"><div class="summary-tile"><span>Litros abastecidos</span><strong>' + esc(liters(s.totalLiters)) + ' L</strong><small>em ' + s.fuelCount + ' abastecimentos</small></div><div class="summary-tile"><span>Preço médio pago</span><strong>' + esc(money(s.avgPrice)) + '<small style="display:inline;font-size:11px;font-weight:600">/L</small></strong><small>média ponderada do período</small></div></div>' +
      '<div class="search-box">' + icon("search") + '<label class="sr-only" for="fuel-search">Buscar abastecimentos</label><input id="fuel-search" type="search" inputmode="search" autocomplete="off" placeholder="Buscar por data, valor, posto ou observação" value="' + esc(state.search) + '"></div>' +
      '<div class="chips-row" role="group" aria-label="Filtrar abastecimentos">' + filters.map(function (f) { return '<button type="button" class="filter-chip ' + (state.fuelFilter === f[0] ? "active" : "") + '" data-action="fuel-filter" data-filter="' + f[0] + '" aria-pressed="' + (state.fuelFilter === f[0]) + '">' + f[1] + '<span class="chip-count">' + counts[f[0]] + '</span></button>'; }).join("") + '</div>' +
      '<div id="fuel-results">' + renderFuelResults() + '</div>' +
      '<p class="app-footer-note">Os valores em âmbar foram estimados ou precisam de conferência.<br>Toque em um registro para ver a anotação completa.</p></div>';
  }

  // ---------------------------------------------------------------- Custos
  function categoryMeta(cat) { return CATEGORY_META[cat] || CATEGORY_META["Outros"]; }
  function costMetaLabel(cat) { return cat === "Manutenção" ? "Manutenção e revisão" : cat === "Pneus" ? "Pneus e reparos" : cat; }
  function renderCostsPage(s) {
    const categories = Array.from(new Set(state.costs.map(function (r) { return r.category; })));
    const filtered = state.costs.filter(function (r) { return state.costFilter === "Todos" || r.category === state.costFilter; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
    const chips = ['Todos'].concat(categories);
    let html = '<div class="view"><div class="page-head"><span class="page-eyebrow">CUSTOS AVULSOS</span><h1>Outros custos</h1><p>Lavagem, manutenção, pneus e outros gastos que não são abastecimentos.</p></div>' +
      '<div class="summary-strip"><div class="summary-tile"><span>Outros custos conhecidos</span><strong>' + esc(money(s.totalOther)) + '</strong><small>' + state.costs.filter(function (r) { return Number.isFinite(r.value); }).length + ' lançamentos com valor</small></div><div class="summary-tile"><span>Participação no total</span><strong>' + esc(pct(s.totalOther, s.total)) + '</strong><small>do total de custos registrados</small></div></div>';
    if (state.costs.some(function (r) { return r.status === "Valor não informado"; })) {
      html += '<div class="callout warn" style="margin-top:12px">' + icon("alert") + '<span>Há um serviço de <strong>troca de óleo e pastilhas de freio</strong> sem valor informado. Ele aparece na lista, mas ainda não entra nos totais.</span></div>';
    }
    html += '<div class="chips-row" role="group" aria-label="Filtrar por categoria">' + chips.map(function (catName) {
      const count = catName === "Todos" ? state.costs.length : state.costs.filter(function (r) { return r.category === catName; }).length;
      return '<button type="button" class="filter-chip ' + (state.costFilter === catName ? "active" : "") + '" data-action="cost-filter" data-category="' + esc(catName) + '" aria-pressed="' + (state.costFilter === catName) + '">' + esc(catName) + '<span class="chip-count">' + count + '</span></button>';
    }).join("") + '</div>';
    html += filtered.length ? '<div style="margin-top:13px">' + filtered.map(function (r) {
      const p = parts(r.date); const hasValue = Number.isFinite(r.value); const meta = categoryMeta(r.category);
      return '<button type="button" class="record-card ' + (!hasValue ? "has-alert" : "") + '" data-action="open-cost" data-id="' + esc(r.id) + '">' +
        '<span class="date-tile" style="background:' + meta.soft + ';color:' + meta.color + '"><span class="day">' + String(p.d).padStart(2, "0") + '</span><span class="mon">' + monthShortUpper(monthKey(r.date)) + '</span></span>' +
        '<span class="record-main"><span class="record-title">' + esc(r.description) + '</span><span class="record-sub">' + esc(r.category) + ' • ' + esc(dateShort(r.date)) + (r.local ? ' • adicionado por você' : '') + '</span></span>' +
        '<span class="record-side">' + (hasValue ? '<span class="record-amount">' + esc(money(r.value)) + '</span>' : '<span class="mini-tag pending">Sem valor</span>') + icon("chevron", "chev") + '</span></button>';
    }).join("") + '</div>' : '<div class="empty-state">' + icon("wallet") + '<strong>Nenhum custo nesta categoria</strong><p>Use o botão + para adicionar um gasto.</p></div>';
    html += '<p class="app-footer-note">A manutenção de 18/09 (óleo e pastilhas) está registrada como pendente de valor.<br>Toque em um custo para ver os detalhes.</p></div>';
    return html;
  }

  // ---------------------------------------------------------------- Mais
  function renderMorePage(s) {
    const journeyRows = BASE.journeys.map(function (j) {
      return '<div class="journey-row"><div class="journey-date">' + esc(dateShort(j.date).slice(0, 5)) + '<small>' + parts(j.date).y + '</small></div><div class="journey-info"><strong>' + esc(num1.format(j.hours)) + ' h' + (j.km !== null ? ' • ' + esc(num1.format(j.km)) + ' km anotados' : '') + (j.odometer !== null ? ' • odômetro ' + esc(numInt.format(j.odometer)) : '') + '</strong><p>' + esc(j.detail) + '</p></div></div>';
    }).join("");
    const reportedRows = BASE.reported.map(function (x) {
      return '<div class="reported-row"><div class="rd">' + esc(dateBR(x.date)) + ' • ' + esc(x.source) + '<small>' + esc(x.confidence) + '</small></div><div class="rv">' + esc(money(x.value)) + '</div></div>';
    }).join("");
    const reportedTotal = BASE.reported.reduce(function (a, x) { return a + x.value; }, 0);
    const flaggedChips = s.flagged.map(function (r) { return '<button type="button" class="id-chip ' + ((r.status !== "Informado") ? "warn" : "") + '" data-action="open-fuel" data-id="' + esc(r.id) + '">' + esc(r.id) + '</button>'; }).join("");
    const divChips = s.divergent.map(function (r) { return '<button type="button" class="id-chip warn" data-action="open-fuel" data-id="' + esc(r.id) + '">' + esc(r.id) + '</button>'; }).join("");
    const pendingCost = state.costs.filter(function (r) { return r.status === "Valor não informado"; });
    const localFuelCount = state.local.fuel.length;
    const localCostCount = state.local.costs.length;
    const localCount = localFuelCount + localCostCount;
    const backupSummary = localCount === 0
      ? "Você ainda não tem lançamentos adicionados neste aparelho. Quando adicionar, poderá exportá-los aqui."
      : "Inclui apenas os " + localCount + " lançamentos adicionados neste aparelho (" + localFuelCount + " abastecimentos e " + localCostCount + " custos). A base original e as movimentações da 99Pay já estão no app e não entram no arquivo.";
    const dateConfirm = state.fuel.filter(function (r) { return r.originalDate && r.originalDate !== dateBR(r.date); });
    const dateChips = dateConfirm.map(function (r) { return '<button type="button" class="id-chip warn" data-action="open-fuel" data-id="' + esc(r.id) + '">' + esc(r.id) + ' • ' + esc(dateBR(r.date)) + '</button>'; }).join("");
    return '<div class="view"><div class="page-head"><span class="page-eyebrow">TRANSPARÊNCIA E QUALIDADE</span><h1>Mais informações</h1><p>Entenda a origem dos números, o que está pendente e o que falta para calcular o lucro.</p></div>' +
      '<div class="info-card" style="margin-top:13px"><h3>' + icon("shieldcheck") + 'Qualidade dos dados</h3><p>Os registros abaixo foram sinalizados automaticamente. Toque em um código para abrir o lançamento.</p>' +
        '<div class="quality-grid">' +
          '<div class="quality-item"><strong>' + s.flaggedCount + ' de ' + s.fuelCount + '</strong><span>abastecimentos com alguma ressalva</span></div>' +
          '<div class="quality-item"><strong>' + s.divergentCount + '</strong><span>divergências de R$ 0,15 ou mais</span></div>' +
          '<div class="quality-item"><strong>' + esc(money(s.estimateValueTotal)) + '</strong><span>em valores pagos estimados (' + s.estimateValueCount + ' notas)</span></div>' +
          '<div class="quality-item blue"><strong>' + esc(liters(s.estimateLitersTotal)) + ' L</strong><span>de litragem estimada (' + s.estimateLitersCount + ' nota)</span></div>' +
        '</div>' +
        '<p class="mini-section-title">Abastecimentos com ressalva</p><div class="id-chip-row">' + flaggedChips + '</div>' +
        '<p class="mini-section-title">Divergências — valor pago prevaleceu</p><div class="id-chip-row">' + divChips + '</div>' +
        (dateChips ? '<p class="mini-section-title">Datas a confirmar</p><div class="id-chip-row">' + dateChips + '</div>' : '') +
      '</div>' +
      '<details class="accordion"><summary><span class="acc-icon" style="background:#E0F2FE;color:#0369A1">' + icon("road") + '</span><span class="acc-copy"><strong>Jornadas anotadas</strong><small>Horas, km e odômetro • ' + BASE.journeys.length + ' registros parciais</small></span>' + icon("chevron", "acc-chev") + '</summary><div class="acc-body"><p>Esses registros existem nas anotações, mas não formam uma jornada completa nem permitem calcular ganho por hora.</p>' + journeyRows + '</div></details>' +
      '<details class="accordion"><summary><span class="acc-icon" style="background:#FFF7E6;color:#B45309">' + icon("wallet") + '</span><span class="acc-copy"><strong>Valores adicionais anotados</strong><small>Histórico das anotações • não somados ao extrato 99Pay</small></span>' + icon("chevron", "acc-chev") + '</summary><div class="acc-body">' + reportedRows + '<div class="reported-total"><span>Total apenas informativo</span><strong>' + esc(money(reportedTotal)) + '</strong></div><p>Esses valores vieram das anotações iniciais e não foram somados aos recebimentos para evitar duplicidade. A referência de entradas agora é o extrato 99Pay: ' + s.receiptInCount + ' saques creditados, que totalizam ' + esc(money(s.totalReceived)) + '.</p></div></details>' +
      '<div class="info-card"><h3>' + icon("alert") + 'Por que ainda não há lucro?</h3><p>As anotações são um diário de custos. Para apurar lucro com segurança, ainda faltam:</p>' + missingList() + '</div>' +
      (pendingCost.length ? '<div class="info-card"><h3>' + icon("wrench") + 'Serviço sem valor</h3>' + pendingCost.map(function (r) { return '<p style="margin-top:8px"><strong>' + esc(dateBR(r.date)) + ' • ' + esc(r.description) + '.</strong> O valor não foi anotado; o registro aparece em Custos, mas não entra nos totais até ser completado.</p>'; }).join("") + '</div>' : '') +
      '<div class="info-card install-card"><h3>' + icon("phone") + 'Leve o app na tela inicial</h3><p>O Rota em Conta funciona offline depois de aberto. Adicione como aplicativo para acessar com um toque, sem precisar digitar o endereço novamente.</p><button type="button" class="btn-install" data-action="install-app">' + icon("download") + 'Como instalar no celular</button><div class="install-help">Android: menu do Chrome ⋮ → “Instalar aplicativo” ou “Adicionar à tela inicial”.<br>iPhone: Compartilhar → “Adicionar à Tela de Início”.</div></div>' +
      '<div class="info-card"><h3>' + icon("shieldcheck") + 'Privacidade e seus registros</h3><p>Os 86 abastecimentos, os demais custos e as ' + s.receiptCount + ' movimentações da 99Pay ficaram embutidos no aplicativo. Novos registros são salvos apenas no armazenamento deste aparelho e não são enviados para servidores.</p>' +
        '<div class="privacy-note">' + icon("info") + '<span>Os dados originais não podem ser apagados pelo app. Você pode excluir somente os registros que adicionou.</span></div>' +
        '<div class="backup-panel"><strong>Backup dos lançamentos adicionados</strong><p>' + esc(backupSummary) + '</p>' +
          '<div class="backup-actions">' +
            '<button type="button" class="btn-backup primary" data-action="export-local"' + (localCount === 0 ? ' disabled' : '') + '>' + icon("download") + 'Exportar backup</button>' +
            '<button type="button" class="btn-backup secondary" data-action="import-local">' + icon("upload") + 'Restaurar backup</button>' +
          '</div>' +
          '<p class="backup-warning">O arquivo JSON não é criptografado. Guarde-o em local seguro e não compartilhe.</p>' +
          '<input id="backup-import-input" type="file" accept=".json,application/json" hidden>' +
        '</div>' +
        (localCount > 0 ? '<button type="button" class="btn-ghost-danger" data-action="reset-local">' + icon("trash") + 'Apagar meus ' + localCount + ' registros adicionados</button>' : '') +
      '</div>' +
      '<p class="app-footer-note">Rota em Conta • versão ' + APP_VERSION + ' • base atualizada em 30/12/2026<br>Custos anotados de 17/09 a 23/12/2026 • extrato 99Pay de 19/09 a 29/12/2026.</p></div>';
  }
  function missingList() {
    return '<ul class="missing-list">' +
      '<li>' + icon("check") + '<span><strong>Faturamento e comissões:</strong> valor bruto das corridas, gorjetas, incentivos, comissões e taxas. O extrato 99Pay mostra saques e Pix, não o detalhamento das corridas.</span></li>' +
      '<li>' + icon("check") + '<span><strong>Operação:</strong> corridas, horas logadas em todos os dias, km rodados e km com passageiro.</span></li>' +
      '<li>' + icon("check") + '<span><strong>Custos fixos:</strong> financiamento ou aluguel, seguro, IPVA, celular/internet, MEI, tributos e outros.</span></li>' +
      '<li>' + icon("check") + '<span><strong>Veículo:</strong> valor, valor residual e vida útil para calcular a depreciação.</span></li>' +
    '</ul>';
  }

  // ---------------------------------------------------------------- Recebimentos 99Pay
  function receiptIsIn(r) { return r.kind === "entrada"; }
  function receiptCard(r) {
    const p = parts(r.date), incoming = receiptIsIn(r);
    return '<button type="button" class="record-card receipt-card ' + (incoming ? "credit" : "debit") + '" data-action="open-receipt" data-id="' + esc(r.id) + '">' +
      '<span class="date-tile"><span class="day">' + String(p.d).padStart(2, "0") + '</span><span class="mon">' + monthShortUpper(monthKey(r.date)) + '</span></span>' +
      '<span class="record-main"><span class="record-title">' + (incoming ? "Saque" : "Pix enviado") + '</span><span class="record-sub">' + esc(r.time.slice(0, 5)) + ' • ' + (incoming ? 'crédito na 99Pay' : 'débito na 99Pay') + '</span></span>' +
      '<span class="record-side"><span class="record-amount ' + (incoming ? "credit" : "debit") + '">' + (incoming ? "+ " : "− ") + esc(money(Math.abs(r.amount))) + '</span>' + icon("chevron", "chev") + '</span></button>';
  }
  function renderReceiptResults() {
    const filtered = state.receipts.filter(function (r) { return state.receiptFilter === "todos" || r.kind === state.receiptFilter; });
    if (!filtered.length) return '<div class="empty-state">' + icon("search") + '<strong>Nenhuma movimentação encontrada</strong><p>Selecione outro filtro.</p></div>';
    const groups = {};
    filtered.forEach(function (r) { const k = monthKey(r.date); (groups[k] = groups[k] || []).push(r); });
    let html = '';
    Object.keys(groups).sort().reverse().forEach(function (k) {
      const g = groups[k];
      const inSum = g.filter(receiptIsIn).reduce(function (a, r) { return a + Number(r.amount); }, 0);
      const outSum = g.filter(function (r) { return !receiptIsIn(r); }).reduce(function (a, r) { return a - Number(r.amount); }, 0);
      const partsHead = [];
      if (inSum > 0) partsHead.push('saques ' + money(inSum));
      if (outSum > 0) partsHead.push('Pix ' + money(outSum));
      html += '<section class="month-group"><div class="month-heading"><h3>' + esc(monthLong(k)) + '</h3><span>' + esc(partsHead.join(' • ')) + '</span></div>';
      g.forEach(function (r) { html += receiptCard(r); });
      html += '</section>';
    });
    return html;
  }
  function renderReceiptsPage(s) {
    const filters = [["todos", "Todos", s.receiptCount], ["entrada", "Saques", s.receiptInCount], ["saida", "Pix enviados", s.receiptOutCount]];
    return '<div class="view"><div class="page-head"><span class="page-eyebrow">EXTRATO 99PAY</span><h1>Recebimentos</h1><p>' + s.receiptInCount + ' saques creditados totalizam ' + esc(money(s.totalReceived)) + ' entre ' + esc(dateBR(s.receiptStart)) + ' e ' + esc(dateBR(s.receiptEnd)) + '.</p></div>' +
      '<div class="summary-strip">' +
        '<div class="summary-tile received"><span>Saques recebidos</span><strong>' + esc(money(s.totalReceived)) + '</strong><small>' + s.receiptInCount + ' créditos na 99Pay</small></div>' +
        '<div class="summary-tile sent"><span>Pix enviados</span><strong>' + esc(money(s.totalSentPix)) + '</strong><small>' + s.receiptOutCount + ' débitos na 99Pay</small></div>' +
        '<div class="summary-tile full neutral"><span>Entradas − Pix enviados no extrato</span><strong>' + esc(money(s.receiptResult)) + '</strong><small>Diferença das movimentações no período; não é lucro</small></div>' +
      '</div>' +
      '<div class="callout info" style="margin-top:12px">' + icon("info") + '<span><strong>O que o extrato mostra.</strong> Os saques aparecem como entradas e são somados em “Recebidos”. Os Pix enviados aparecem como saídas, mas o extrato não informa a finalidade — por isso não entram nos custos do carro. Nenhum dos dois é faturamento bruto das corridas; o app ainda não calcula lucro.</span></div>' +
      '<div class="chips-row" role="group" aria-label="Filtrar movimentações da 99Pay">' + filters.map(function (f) {
        return '<button type="button" class="filter-chip ' + (state.receiptFilter === f[0] ? "active" : "") + '" data-action="receipt-filter" data-filter="' + f[0] + '" aria-pressed="' + (state.receiptFilter === f[0]) + '">' + f[1] + '<span class="chip-count">' + f[2] + '</span></button>';
      }).join("") + '</div>' +
      '<div id="receipt-results">' + renderReceiptResults() + '</div>' +
      '<p class="app-footer-note">Fonte: Extrato 99Pay de 19/09/2026 a 29/12/2026, importado em 30/12/2026.<br>Saques recebidos e Pix enviados são registros separados dos custos do veículo.</p></div>';
  }
  function openReceiptDetail(id) {
    const r = state.receipts.find(function (x) { return x.id === id; });
    if (!r) { showToast("Movimentação não encontrada."); return; }
    const incoming = receiptIsIn(r);
    let html = sheetHead(incoming ? "income" : "wallet", incoming ? "" : "amber", incoming ? "Saque recebido" : "Pix enviado", "Extrato 99Pay • " + dateBR(r.date) + " às " + r.time);
    html += '<div class="badge-row"><span class="mini-tag ' + (incoming ? "ok" : "out") + '">' + (incoming ? "Entrada" : "Saída") + '</span><span class="mini-tag info">99Pay</span></div>';
    html += '<div class="detail-grid">' +
      '<div class="detail-item"><span>Descrição no extrato</span><strong>' + esc(r.description) + '</strong></div>' +
      '<div class="detail-item"><span>Valor</span><strong class="' + (incoming ? "amount-credit" : "amount-debit") + '">' + (incoming ? "+ " : "− ") + esc(money(Math.abs(r.amount))) + '</strong></div>' +
      '<div class="detail-item"><span>Data</span><strong>' + esc(dateBR(r.date)) + '</strong></div>' +
      '<div class="detail-item"><span>Horário</span><strong>' + esc(r.time) + '</strong></div>' +
    '</div>';
    if (incoming) {
      html += '<div class="callout info">' + icon("info") + '<span><strong>Registrado como recebido.</strong> O extrato classifica este lançamento como “Saque”. O valor entra na soma de recebimentos, mas o extrato não informa se veio de corridas, repasse ou outra origem. Não é faturamento bruto.</span></div>';
    } else {
      html += '<div class="callout warn">' + icon("info") + '<span><strong>Saída da conta 99Pay.</strong> O extrato classifica este lançamento como “Pagamento com Pix enviado”. A finalidade não é informada; por isso o valor aparece na lista de Pix enviados, mas não é somado aos custos do carro nem subtraído do total de saques recebidos.</span></div>';
    }
    html += '<div class="note-block"><strong>Fonte</strong>Extrato 99Pay importado em 30/12/2026. Lançamento interno ' + esc(r.id) + '.</div>';
    openSheet(html);
  }

  // ---------------------------------------------------------------- Backup local
  function localBackupTimestamp() {
    const d = new Date(), p = function (n) { return String(n).padStart(2, "0"); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  function validateLocalBackup(backup) {
    if (!backup || backup.format !== BACKUP_FORMAT || backup.schemaVersion !== BACKUP_SCHEMA || !backup.local ||
        !Array.isArray(backup.local.fuel) || !Array.isArray(backup.local.costs)) return false;
    const fuelOk = backup.local.fuel.every(function (r) {
      return r && typeof r.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || "")) &&
        Number.isFinite(Number(r.total)) && Number.isFinite(Number(r.liters));
    });
    const costOk = backup.local.costs.every(function (r) {
      return r && typeof r.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || "")) &&
        typeof r.description === "string" && (r.value === null || r.value === undefined || Number.isFinite(Number(r.value)));
    });
    return fuelOk && costOk;
  }
  function maxLocalSequence(items, prefix) {
    const pattern = new RegExp("^" + prefix + "(\\d+)$");
    return items.reduce(function (max, r) {
      const found = pattern.exec(String(r.id || ""));
      return found ? Math.max(max, Number(found[1])) : max;
    }, 0);
  }
  function normalizeLocalBackup(backup) {
    const fuel = JSON.parse(JSON.stringify(backup.local.fuel));
    const costs = JSON.parse(JSON.stringify(backup.local.costs));
    fuel.forEach(function (r) { r.local = true; if (!Array.isArray(r.flags)) r.flags = []; });
    costs.forEach(function (r) { r.local = true; });
    return {
      fuel: fuel, costs: costs,
      seqFuel: Math.max(Number(backup.local.seqFuel) || 0, maxLocalSequence(fuel, "LA")),
      seqCost: Math.max(Number(backup.local.seqCost) || 0, maxLocalSequence(costs, "LC"))
    };
  }
  function exportLocalBackup() {
    const fuelCount = state.local.fuel.length, costCount = state.local.costs.length;
    if (fuelCount + costCount === 0) { showToast("Você ainda não tem lançamentos adicionados para exportar."); return; }
    let url = "";
    try {
      const payload = {
        app: "Rota em Conta", format: BACKUP_FORMAT, schemaVersion: BACKUP_SCHEMA, appVersion: APP_VERSION,
        exportedAt: new Date().toISOString(), counts: { fuel: fuelCount, costs: costCount },
        local: JSON.parse(JSON.stringify(state.local))
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
      url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "rota-em-conta-backup-local-" + localBackupTimestamp() + ".json";
      a.rel = "noopener"; a.style.display = "none";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      showToast("Backup exportado. Guarde o arquivo em local seguro.");
    } catch (err) {
      if (url) URL.revokeObjectURL(url);
      showToast("Não foi possível gerar o arquivo de backup.");
    }
  }
  function restoreLocalBackup(backup) {
    const restored = normalizeLocalBackup(backup);
    const restoredCount = restored.fuel.length + restored.costs.length;
    if (restoredCount === 0) { showToast("O backup não contém lançamentos adicionados."); return; }
    const currentCount = state.local.fuel.length + state.local.costs.length;
    if (currentCount > 0 && !window.confirm("Restaurar o backup? Os " + currentCount + " lançamentos adicionados neste aparelho serão substituídos pelos " + restoredCount + " do arquivo. Os dados originais do app não mudam.")) return;
    state.local = restored;
    saveLocal(); rebuild(); render();
    showToast("Backup restaurado: " + restored.fuel.length + " abastecimentos e " + restored.costs.length + " custos adicionados.");
  }
  function handleBackupFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast("Arquivo de backup muito grande."); return; }
    const reader = new FileReader();
    reader.onload = function () {
      let backup;
      try { backup = JSON.parse(String(reader.result)); }
      catch (err) { showToast("Arquivo de backup inválido ou corrompido."); return; }
      if (!validateLocalBackup(backup)) { showToast("Este arquivo não é um backup válido do Rota em Conta."); return; }
      try { restoreLocalBackup(backup); }
      catch (err) { showToast("Não foi possível restaurar este backup."); }
    };
    reader.onerror = function () { showToast("Não foi possível ler o arquivo de backup."); };
    reader.readAsText(file);
  }

  // ---------------------------------------------------------------- Navegação e renderização
  function syncChrome() {
    document.querySelectorAll(".nav-item").forEach(function (b) {
      const active = b.dataset.tab === state.tab;
      b.classList.toggle("active", active);
      if (active) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    const fab = document.getElementById("fab");
    const hideFab = state.tab === "mais" || state.tab === "inicio" || state.tab === "recebimentos";
    fab.classList.toggle("hidden", hideFab);
    fab.tabIndex = hideFab ? -1 : 0;
    fab.setAttribute("aria-hidden", hideFab ? "true" : "false");
    const labels = { inicio: "Adicionar novo registro", recebimentos: "", abastecimentos: "Adicionar abastecimento", custos: "Adicionar outro custo", mais: "" };
    fab.setAttribute("aria-label", labels[state.tab] || "Adicionar");
  }
  function render() {
    const s = computeSummary();
    s.fuelCount = state.fuel.length;
    const view = document.getElementById("view");
    let html = "";
    if (state.tab === "inicio") html = renderHome(s);
    else if (state.tab === "recebimentos") html = renderReceiptsPage(s);
    else if (state.tab === "abastecimentos") html = renderFuelPage(s);
    else if (state.tab === "custos") html = renderCostsPage(s);
    else html = renderMorePage(s);
    view.innerHTML = html;
    syncChrome();
  }
  function navigate(tab) {
    if (TABS.indexOf(tab) < 0) tab = "inicio";
    if (state.tab === tab && location.hash === "#" + tab) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    state.tab = tab;
    if (location.hash !== "#" + tab) location.hash = tab; else { render(); window.scrollTo(0, 0); }
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  // ---------------------------------------------------------------- Folha inferior
  function openSheet(html) {
    const root = document.getElementById("sheet-root"), panel = document.getElementById("sheet-panel");
    state.lastFocus = document.activeElement;
    panel.innerHTML = '<div class="sheet-handle"></div>' + html;
    root.classList.add("open"); root.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    panel.scrollTop = 0;
    requestAnimationFrame(function () {
      panel.scrollTop = 0;
      const first = panel.querySelector("[data-autofocus]") || panel.querySelector(".sheet-close");
      if (first) first.focus({ preventScroll: true });
    });
  }
  function closeSheet() {
    const root = document.getElementById("sheet-root");
    if (!root.classList.contains("open")) return;
    root.classList.remove("open"); root.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (state.lastFocus && typeof state.lastFocus.focus === "function") { try { state.lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  function sheetHead(iconName, cls, titleText, subtitleText) {
    return '<div class="sheet-head"><div class="sheet-icon ' + cls + '">' + icon(iconName) + '</div><div class="sheet-headtext"><h2 id="sheet-title">' + esc(titleText) + '</h2><p>' + esc(subtitleText) + '</p></div><button type="button" class="sheet-close" data-close-sheet aria-label="Fechar">' + icon("close") + '</button></div>';
  }
  function statusBadges(r) {
    if (r.flags && r.flags.length) return r.flags.map(function (f) { return '<span class="mini-tag warn">' + esc(f) + '</span>'; }).join("");
    if (r.status === "Valor não informado") return '<span class="mini-tag pending">Valor não informado</span>';
    return '<span class="mini-tag ok">' + (r.local ? "Salvo no aparelho" : "Informado") + '</span>';
  }

  function openFuelDetail(id) {
    const r = state.fuel.find(function (x) { return x.id === id; });
    if (!r) { showToast("Registro não encontrado."); return; }
    let html = sheetHead("fuel", (r.valueEstimated || r.litersEstimated || r.status !== "Informado") ? "amber" : "", "Abastecimento " + r.id, dateLong(r.date) + (r.local ? " • adicionado por você" : ""));
    html += '<div class="badge-row">' + statusBadges(r) + '</div>';
    html += '<div class="detail-grid">' +
      '<div class="detail-item"><span>Combustível</span><strong>' + esc(r.fuel || "Não informado") + '</strong></div>' +
      '<div class="detail-item"><span>Litros</span><strong>' + esc(liters(r.liters)) + ' L' + (r.litersEstimated ? '<span class="tag-inline">estimado</span>' : '') + '</strong></div>' +
      '<div class="detail-item"><span>Preço informado por litro</span><strong>' + (r.price !== null && r.price !== undefined ? esc(money(r.price)) + '/L' : 'Não anotado') + '</strong></div>' +
      '<div class="detail-item"><span>Valor pago informado</span><strong>' + (r.paid !== null && r.paid !== undefined ? esc(money(r.paid)) : 'Não anotado') + '</strong></div>' +
      '<div class="detail-item"><span>Valor considerado</span><strong>' + esc(money(r.total)) + (r.valueEstimated ? '<span class="tag-inline">estimado</span>' : '') + '</strong></div>' +
      '<div class="detail-item"><span>Preço efetivo pago</span><strong>' + esc(money(r.effectivePrice)) + '/L</strong></div>' +
      (r.odometer !== null && r.odometer !== undefined ? '<div class="detail-item"><span>Odômetro</span><strong>' + esc(numInt.format(r.odometer)) + ' km</strong></div>' : '') +
      (r.autonomy !== null && r.autonomy !== undefined ? '<div class="detail-item"><span>Autonomia anotada</span><strong>' + esc(numInt.format(r.autonomy)) + ' km</strong></div>' : '') +
    '</div>';
    if (r.originalDate && r.originalDate !== dateBR(r.date)) {
      html += '<div class="callout warn">' + icon("alert") + '<span><strong>Data a confirmar.</strong> A anotação original diz ' + esc(r.originalDate) + ', mas foi lançada em ' + esc(dateBR(r.date)) + ' por causa da ordem cronológica das notas. Se a data original estiver correta, os totais de setembro e outubro mudam.</span></div>';
    }
    if (r.valueEstimated) {
      html += '<div class="callout warn">' + icon("info") + '<span><strong>Valor estimado.</strong> O valor pago não foi anotado. O total de ' + esc(money(r.total)) + ' foi calculado por litros × preço: ' + esc(liters(r.liters)) + ' L × ' + esc(money(r.price)) + '.</span></div>';
    }
    if (r.litersEstimated) {
      html += '<div class="callout warn">' + icon("info") + '<span><strong>Litragem estimada.</strong> O volume não foi anotado. Os ' + esc(liters(r.liters)) + ' L foram calculados por valor pago ÷ preço: ' + esc(money(r.paid)) + ' ÷ ' + esc(money(r.price)) + '. O valor pago é informado.</span></div>';
    }
    if (r.difference !== null && r.difference !== undefined && Math.abs(r.difference) >= 0.15) {
      html += '<div class="callout warn">' + icon("alert") + '<span><strong>Divergência para conferir.</strong> Litros × preço resultam em ' + esc(money(Math.round((r.liters * r.price + Number.EPSILON) * 100) / 100)) + '. O valor pago anotado foi ' + esc(money(r.paid)) + ' — diferença de ' + esc(money(Math.abs(r.difference))) + '. O valor pago anotado prevalece.</span></div>';
    }
    html += '<div class="note-block"><strong>Observação da anotação</strong>' + esc(r.notes || "Sem observações adicionais.") + '</div>';
    if (r.local) html += '<div class="sheet-actions"><button type="button" class="btn danger" data-action="delete-fuel" data-id="' + esc(r.id) + '">' + icon("trash") + 'Excluir este registro</button></div>';
    openSheet(html);
  }

  function openCostDetail(id) {
    const r = state.costs.find(function (x) { return x.id === id; });
    if (!r) { showToast("Registro não encontrado."); return; }
    const meta = categoryMeta(r.category); const hasValue = Number.isFinite(r.value);
    let html = sheetHead(meta.icon, hasValue ? "" : "amber", "Custo " + r.id, dateLong(r.date) + (r.local ? " • adicionado por você" : ""));
    html += '<div class="badge-row"><span class="mini-tag ' + (hasValue ? "ok" : "pending") + '">' + (hasValue ? (r.local ? "Salvo no aparelho" : "Informado") : "Valor não informado") + '</span><span class="mini-tag info">' + esc(r.category) + '</span></div>';
    html += '<div class="detail-grid">' +
      '<div class="detail-item"><span>Descrição</span><strong>' + esc(r.description) + '</strong></div>' +
      '<div class="detail-item"><span>Categoria</span><strong>' + esc(costMetaLabel(r.category)) + '</strong></div>' +
      '<div class="detail-item"><span>Valor</span><strong>' + (hasValue ? esc(money(r.value)) : 'Não informado') + '</strong></div>' +
      '<div class="detail-item"><span>Entra nos totais?</span><strong>' + (hasValue ? "Sim" : "Não, enquanto estiver sem valor") + '</strong></div>' +
    '</div>';
    if (!hasValue) html += '<div class="callout warn">' + icon("alert") + '<span>Este serviço foi anotado, mas nenhum valor foi informado. Ele permanece visível para não se perder, porém não é somado aos custos registrados.</span></div>';
    html += '<div class="note-block"><strong>Observação</strong>' + esc(r.notes || (r.local ? "Adicionado pelo aplicativo." : "Sem observações adicionais.")) + '</div>';
    if (r.local) html += '<div class="sheet-actions"><button type="button" class="btn danger" data-action="delete-cost" data-id="' + esc(r.id) + '">' + icon("trash") + 'Excluir este custo</button></div>';
    openSheet(html);
  }

  function openMonthDetail(key) {
    const s = computeSummary(); const m = s.months.find(function (x) { return x.key === key; });
    if (!m) return;
    const catRows = Object.keys(m.otherByCategory).sort(function (a, b) { return m.otherByCategory[b] - m.otherByCategory[a]; }).map(function (cat) { return '<div class="detail-item"><span>' + esc(cat) + '</span><strong>' + esc(money(m.otherByCategory[cat])) + '</strong></div>'; }).join("");
    const html = sheetHead("wallet", "amber", m.label, "Detalhamento dos custos registrados neste mês") +
      '<div class="detail-grid">' +
        '<div class="detail-item"><span>Total registrado no mês</span><strong>' + esc(money(m.total)) + '</strong></div>' +
        '<div class="detail-item"><span>Combustível</span><strong>' + esc(money(m.fuelTotal)) + '</strong></div>' +
        '<div class="detail-item"><span>Outros custos conhecidos</span><strong>' + esc(money(m.otherTotal)) + '</strong></div>' +
        '<div class="detail-item"><span>Abastecimentos</span><strong>' + m.count + ' registros</strong></div>' +
        '<div class="detail-item"><span>Litros abastecidos</span><strong>' + esc(liters(m.liters)) + ' L</strong></div>' +
        '<div class="detail-item"><span>Preço médio pago</span><strong>' + esc(money(m.avgPrice)) + '/L</strong></div>' +
      '</div>' + (catRows ? '<div class="note-block"><strong>Outros custos do mês</strong></div><div class="detail-grid" style="margin-top:7px">' + catRows + '</div>' : '') +
      '<div class="sheet-actions"><button type="button" class="btn secondary" data-action="view-month-fills" data-month="' + esc(key) + '">Ver abastecimentos do mês</button></div>';
    openSheet(html);
  }

  function openProfitInfo() {
    const s = computeSummary();
    openSheet(sheetHead("info", "amber", "Recebimentos e custos: leia com cuidado", "O que o extrato 99Pay permite afirmar — e o que ainda falta") +
      '<p class="sheet-intro">Agora o app reúne os custos anotados e as movimentações do extrato 99Pay. Isso permite acompanhar o que você recebeu, mas ainda não apura lucro.</p>' +
      '<div class="detail-grid">' +
        '<div class="detail-item"><span>Saques recebidos (99Pay)</span><strong>' + esc(money(s.totalReceived)) + '</strong></div>' +
        '<div class="detail-item"><span>Pix enviados (99Pay)</span><strong>' + esc(money(s.totalSentPix)) + '</strong></div>' +
        '<div class="detail-item"><span>Custos registrados</span><strong>' + esc(money(s.total)) + '</strong></div>' +
        '<div class="detail-item"><span>Saques recebidos − custos registrados</span><strong>' + esc(money(s.receivedMinusRecorded)) + '</strong></div>' +
      '</div>' +
      '<div class="callout warn" style="margin-top:12px">' + icon("alert") + '<span><strong>Essa diferença não é lucro.</strong> O extrato 99Pay não mostra o faturamento bruto das corridas, as comissões, as gorjetas ou os incentivos. Os Pix enviados têm sinal negativo e ficam separados: o extrato não informa a finalidade, então não foram tratados como custos do carro. Os custos anotados também não incluem todos os custos fixos nem a depreciação.</span></div>' +
      '<div class="note-block"><strong>Como o app leu o extrato</strong>Os lançamentos “Saque” com valor positivo foram registrados como recebidos. Os “Pagamentos com Pix enviado” com valor negativo foram registrados como saídas da conta 99Pay. O extrato não identifica a origem dos saques nem a finalidade dos Pix.</div>' +
      '<div class="note-block"><strong>O que ainda falta para calcular lucro</strong></div>' + missingList());
  }

  // ---------------------------------------------------------------- Formulários de inclusão
  function categoryOptions(selected) {
    return ["Lavagem", "Manutenção", "Pneus", "Seguro", "IPVA", "Estacionamento", "Outros"].map(function (c) { return '<option value="' + c + '" ' + (c === selected ? "selected" : "") + '>' + c + '</option>'; }).join("");
  }
  function openFuelForm() {
    const html = sheetHead("fuel", "", "Novo abastecimento", "Adicione um gasto novo. Ele ficará salvo somente neste aparelho.") +
      '<p class="sheet-intro">Informe os litros e pelo menos o preço por litro ou o valor pago. O campo que faltar será calculado e marcado como estimado.</p>' +
      '<form id="fuel-form" novalidate><div class="form-grid">' +
        '<div class="field-row"><div class="field"><label for="ff-date">Data</label><input id="ff-date" name="date" type="date" required value="' + todayISO() + '"></div>' +
        '<div class="field"><label for="ff-type">Combustível</label><select id="ff-type" name="fuel"><option value="Gasolina">Gasolina</option><option value="Álcool">Álcool / etanol</option><option value="Diesel">Diesel</option><option value="GNV">GNV</option><option value="Elétrico">Energia elétrica</option><option value="">Não informado</option></select></div></div>' +
        '<div class="field"><label for="ff-liters">Litros abastecidos</label><input id="ff-liters" name="liters" type="number" inputmode="decimal" step="0.001" min="0.001" placeholder="Ex.: 22,470"></div>' +
        '<div class="field-row"><div class="field"><label for="ff-price">Preço por litro <small>opcional</small></label><input id="ff-price" name="price" type="number" inputmode="decimal" step="0.001" min="0.001" placeholder="Ex.: 4,09"></div>' +
        '<div class="field"><label for="ff-paid">Valor pago <small>opcional</small></label><input id="ff-paid" name="paid" type="number" inputmode="decimal" step="0.01" min="0.01" placeholder="Ex.: 100,00"></div></div>' +
        '<details class="details-more"><summary>Mais detalhes (opcional)</summary><div class="inner"><div class="field-row"><div class="field"><label for="ff-odo">Odômetro (km)</label><input id="ff-odo" name="odometer" type="number" inputmode="numeric" step="1" min="0" placeholder="Ex.: 60031"></div><div class="field"><label for="ff-auto">Autonomia anotada (km)</label><input id="ff-auto" name="autonomy" type="number" inputmode="decimal" step="0.1" min="0" placeholder="Ex.: 134"></div></div><div class="field"><label for="ff-notes">Observação</label><textarea id="ff-notes" name="notes" maxlength="300" placeholder="Ex.: abastecimento na estrada; lavagem no mesmo dia…"></textarea></div></div></details>' +
        '<div id="fuel-form-error" class="form-error" role="alert"></div>' +
      '</div><div class="form-actions"><button type="button" class="btn secondary" data-close-sheet>Cancelar</button><button type="submit" class="btn primary">' + icon("check") + 'Salvar abastecimento</button></div></form>';
    openSheet(html);
    const form = document.getElementById("fuel-form");
    form.addEventListener("submit", submitFuel);
  }
  function formNumber(form, name) {
    const raw = String(new FormData(form).get(name) || "").trim().replace(",", ".");
    if (raw === "") return null;
    const n = Number(raw); return Number.isFinite(n) ? n : NaN;
  }
  function showFormError(id, msg) { const el = document.getElementById(id); if (el) { el.textContent = msg; el.classList.add("show"); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }
  function submitFuel(ev) {
    ev.preventDefault();
    const form = ev.currentTarget, fd = new FormData(form);
    const date = String(fd.get("date") || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { showFormError("fuel-form-error", "Informe uma data válida."); return; }
    let L = formNumber(form, "liters"), P = formNumber(form, "price"), T = formNumber(form, "paid");
    if (L !== null && (!(L > 0) || L > 500)) { showFormError("fuel-form-error", "Informe os litros em um valor maior que zero e menor que 500."); return; }
    if (P !== null && !(P > 0)) { showFormError("fuel-form-error", "O preço por litro deve ser maior que zero."); return; }
    if (T !== null && !(T > 0)) { showFormError("fuel-form-error", "O valor pago deve ser maior que zero."); return; }
    let litersEstimated = false, valueEstimated = false;
    if (L === null) {
      if (P !== null && T !== null) { L = round(T / P, 3); litersEstimated = true; }
      else { showFormError("fuel-form-error", "Informe os litros. Se não souber a litragem, informe também o preço por litro e o valor pago para calculá-la."); return; }
    }
    let total;
    if (T !== null) total = round(T, 2);
    else if (P !== null) { total = round(L * P, 2); valueEstimated = true; }
    else { showFormError("fuel-form-error", "Informe o valor pago ou o preço por litro para calcular o total."); return; }
    if (!(L > 0) || !(total > 0)) { showFormError("fuel-form-error", "Revise os valores: os litros e o total precisam ser maiores que zero."); return; }
    const diff = (P !== null && T !== null) ? round(round(L * P, 2) - T, 2) : null;
    const flags = [];
    if (valueEstimated) flags.push("Valor estimado");
    if (litersEstimated) flags.push("Litragem estimada");
    if (diff !== null && Math.abs(diff) >= 0.15) flags.push("Divergência de " + money(Math.abs(diff)));
    const odometer = formNumber(form, "odometer"), autonomy = formNumber(form, "autonomy");
    const notes = String(fd.get("notes") || "").trim();
    state.local.seqFuel = (state.local.seqFuel || 0) + 1;
    const record = {
      id: "LA" + String(state.local.seqFuel).padStart(2, "0"), date: date, originalDate: dateBR(date),
      fuel: String(fd.get("fuel") || "") || null, liters: L, price: P, paid: T, total: total,
      effectivePrice: round(total / L, 4), valueEstimated: valueEstimated, litersEstimated: litersEstimated,
      difference: diff, odometer: odometer !== null ? Math.round(odometer) : null, autonomy: autonomy,
      status: flags.length ? flags.join(" • ") : "Informado", flags: flags,
      notes: notes || "Adicionado pelo aplicativo.", local: true
    };
    state.local.fuel.push(record); saveLocal(); rebuild();
    state.fuelFilter = "todos"; state.search = ""; state.tab = "abastecimentos";
    closeSheet(); if (location.hash !== "#abastecimentos") location.hash = "abastecimentos"; else { render(); window.scrollTo(0, 0); }
    showToast("Abastecimento salvo no aparelho.");
  }

  function openCostForm() {
    const html = sheetHead("wallet", "blue", "Novo outro custo", "Lavagem, manutenção, seguro ou qualquer gasto fora do combustível.") +
      '<form id="cost-form" novalidate><div class="form-grid">' +
        '<div class="field-row"><div class="field"><label for="cf-date">Data</label><input id="cf-date" name="date" type="date" required value="' + todayISO() + '"></div>' +
        '<div class="field"><label for="cf-category">Categoria</label><select id="cf-category" name="category">' + categoryOptions("Lavagem") + '</select></div></div>' +
        '<div class="field"><label for="cf-desc">Descrição</label><input id="cf-desc" name="description" type="text" maxlength="90" placeholder="Ex.: Lavagem simples, troca de óleo…" required></div>' +
        '<div class="field"><label for="cf-value">Valor pago (R$)</label><input id="cf-value" name="value" type="number" inputmode="decimal" step="0.01" min="0.01" placeholder="Ex.: 40,00" required></div>' +
        '<div class="field"><label for="cf-notes">Observação <small>opcional</small></label><textarea id="cf-notes" name="notes" maxlength="300" placeholder="Ex.: lavagem após o turno;"></textarea></div>' +
        '<div id="cost-form-error" class="form-error" role="alert"></div>' +
      '</div><div class="form-actions"><button type="button" class="btn secondary" data-close-sheet>Cancelar</button><button type="submit" class="btn primary">' + icon("check") + 'Salvar custo</button></div></form>';
    openSheet(html);
    document.getElementById("cost-form").addEventListener("submit", submitCost);
  }
  function submitCost(ev) {
    ev.preventDefault();
    const form = ev.currentTarget, fd = new FormData(form);
    const date = String(fd.get("date") || "");
    const desc = String(fd.get("description") || "").trim();
    const value = formNumber(form, "value");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { showFormError("cost-form-error", "Informe uma data válida."); return; }
    if (desc.length < 2) { showFormError("cost-form-error", "Descreva o custo com pelo menos 2 caracteres."); return; }
    if (value === null || !(value > 0)) { showFormError("cost-form-error", "Informe um valor maior que zero."); return; }
    state.local.seqCost = (state.local.seqCost || 0) + 1;
    const notes = String(fd.get("notes") || "").trim();
    state.local.costs.push({
      id: "LC" + String(state.local.seqCost).padStart(2, "0"), date: date, category: String(fd.get("category") || "Outros"),
      description: desc, value: round(value, 2), status: "Informado", notes: notes || "Adicionado pelo aplicativo.", local: true
    });
    saveLocal(); rebuild(); state.costFilter = "Todos"; state.tab = "custos";
    closeSheet(); if (location.hash !== "#custos") location.hash = "custos"; else { render(); window.scrollTo(0, 0); }
    showToast("Custo salvo no aparelho.");
  }

  function openAddChooser() {
    openSheet(sheetHead("plus", "", "O que você quer registrar?", "Escolha o tipo de gasto para adicionar.") +
      '<div class="action-grid">' +
        '<button type="button" class="action-card" data-action="add-fuel"><span class="sheet-icon amber">' + icon("fuel") + '</span><span><strong>Abastecimento</strong><small>Litros, preço por litro, valor pago, odômetro e observação.</small></span>' + icon("chevron", "chev") + '</button>' +
        '<button type="button" class="action-card" data-action="add-cost"><span class="sheet-icon blue">' + icon("wallet") + '</span><span><strong>Outro custo</strong><small>Lavagem, manutenção, pneus, seguro, estacionamento e mais.</small></span>' + icon("chevron", "chev") + '</button>' +
      '</div>');
  }
  function openInstallHelp() {
    openSheet(sheetHead("phone", "", "Instalar no celular", "Tenha o Rota em Conta na tela inicial") +
      '<p class="sheet-intro">O app foi preparado como PWA: pode ficar em tela cheia e funcionar sem internet depois de carregado. O botão de instalação aparece automaticamente quando o navegador permite.</p>' +
      '<div class="detail-grid"><div class="detail-item"><span>Android — Chrome</span><strong>Menu ⋮ → Instalar aplicativo<br>ou Adicionar à tela inicial</strong></div><div class="detail-item"><span>iPhone — Safari</span><strong>Compartilhar → Adicionar à Tela de Início</strong></div><div class="detail-item"><span>Computador — Chrome/Edge</span><strong>Ícone de instalação na barra de endereço</strong></div></div>' +
      '<div class="callout info">' + icon("info") + '<span>Se estiver aberto por um endereço local HTTP, o navegador pode oferecer apenas “Adicionar à tela inicial”. Para instalação completa como PWA, o app precisa estar em HTTPS.</span></div>');
  }

  // ---------------------------------------------------------------- Eventos globais
  document.addEventListener("click", function (ev) {
    const close = ev.target.closest("[data-close-sheet]");
    if (close) { closeSheet(); return; }
    const el = ev.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    if (action === "open-profit-info") { openProfitInfo(); return; }
    if (action === "open-receipt") { openReceiptDetail(el.dataset.id); return; }
    if (action === "open-month") { openMonthDetail(el.dataset.month); return; }
    if (action === "open-fuel") { openFuelDetail(el.dataset.id); return; }
    if (action === "open-cost") { openCostDetail(el.dataset.id); return; }
    if (action === "set-metric") { if (state.metric !== el.dataset.metric) { state.metric = el.dataset.metric; const y = window.scrollY; render(); window.scrollTo(0, y); } return; }
    if (action === "fuel-filter") { state.fuelFilter = el.dataset.filter; render(); return; }
    if (action === "receipt-filter") { state.receiptFilter = el.dataset.filter; render(); return; }
    if (action === "cost-filter") { state.costFilter = el.dataset.category; render(); return; }
    if (action === "go-tab") { closeSheet(); navigate(el.dataset.tab); return; }
    if (action === "view-month-fills") { closeSheet(); state.fuelFilter = "todos"; state.search = ""; state.tab = "abastecimentos"; if (location.hash !== "#abastecimentos") location.hash = "abastecimentos"; else render(); return; }
    if (action === "add-fuel") { openFuelForm(); return; }
    if (action === "add-cost") { openCostForm(); return; }
    if (action === "export-local") { exportLocalBackup(); return; }
    if (action === "import-local") {
      const input = document.getElementById("backup-import-input");
      if (input) input.click();
      return;
    }
    if (action === "delete-fuel") {
      const id = el.dataset.id;
      if (!window.confirm("Excluir o abastecimento " + id + "? Esta ação não pode ser desfeita.")) return;
      state.local.fuel = state.local.fuel.filter(function (r) { return r.id !== id; }); saveLocal(); rebuild(); closeSheet(); render(); showToast("Abastecimento excluído.");
      return;
    }
    if (action === "delete-cost") {
      const id = el.dataset.id;
      if (!window.confirm("Excluir o custo " + id + "? Esta ação não pode ser desfeita.")) return;
      state.local.costs = state.local.costs.filter(function (r) { return r.id !== id; }); saveLocal(); rebuild(); closeSheet(); render(); showToast("Custo excluído.");
      return;
    }
    if (action === "reset-local") {
      if (!window.confirm("Apagar todos os registros que você adicionou neste aparelho? Os dados originais serão mantidos.")) return;
      state.local = { fuel: [], costs: [], seqFuel: 0, seqCost: 0 };
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      rebuild(); render(); showToast("Seus registros adicionais foram apagados.");
      return;
    }
    if (action === "install-app") {
      if (state.deferredPrompt) {
        state.deferredPrompt.prompt();
        state.deferredPrompt.userChoice.finally(function () { state.deferredPrompt = null; });
      } else { openInstallHelp(); }
      return;
    }
  });

  document.getElementById("view").addEventListener("input", function (ev) {
    if (ev.target && ev.target.id === "fuel-search") { state.search = ev.target.value; renderFuelListOnly(); }
  });
  document.getElementById("view").addEventListener("change", function (ev) {
    if (!ev.target || ev.target.id !== "backup-import-input") return;
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    handleBackupFile(file);
  });
  document.getElementById("view").addEventListener("keydown", function (ev) {
    if ((ev.key === "Enter" || ev.key === " ") && ev.target && ev.target.getAttribute && ev.target.getAttribute("role") === "button" && ev.target.dataset.action) {
      ev.preventDefault(); ev.target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    }
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") closeSheet();
  });
  document.querySelectorAll(".nav-item").forEach(function (btn) { btn.addEventListener("click", function () { navigate(btn.dataset.tab); }); });
  document.getElementById("fab").addEventListener("click", function () {
    if (state.tab === "abastecimentos") openFuelForm();
    else if (state.tab === "custos") openCostForm();
    else openAddChooser();
  });
  window.addEventListener("hashchange", function () {
    const t = location.hash.replace("#", "");
    state.tab = TABS.indexOf(t) >= 0 ? t : "inicio";
    closeSheet(); render(); window.scrollTo(0, 0);
  });
  window.addEventListener("beforeinstallprompt", function (ev) { ev.preventDefault(); state.deferredPrompt = ev; });

  // ---------------------------------------------------------------- Inicialização
  loadLocal(); rebuild();
  const initial = location.hash.replace("#", "");
  if (TABS.indexOf(initial) >= 0) state.tab = initial;
  render();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () { /* sem SW em contexto não seguro: app continua online */ });
    });
  }
})();

}

})();
