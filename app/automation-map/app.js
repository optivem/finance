(function () {
  // Serbian strings are written in Latin script and shown in Cyrillic.
  const cyrDeep = (v) => typeof v === "string" ? toCyrillic(v)
    : Array.isArray(v) ? v.map(cyrDeep)
    : typeof v === "function" ? (...a) => toCyrillic(v(...a))
    : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cyrDeep(x)]))
    : v;
  const DICT = { en: T.en, sr: cyrDeep(T.sr) };
  const lang = () => (window.Shell && window.Shell.lang() === "sr" ? "sr" : "en");
  const t = () => DICT[lang()];
  const name = (p) => (lang() === "sr" ? toCyrillic(p.sr) : p.en);
  const int = (n) => new Intl.NumberFormat(lang() === "sr" ? "sr-Cyrl-RS" : "en-GB").format(n);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const $ = (id) => document.getElementById(id);

  const impact = (p) => p.hours + p.errors;
  const effort = (p) => 12 - p.clarity - p.data;
  const prio = (p) => impact(p) - effort(p);
  const quad = (p) => (impact(p) >= IMPACT_HIGH ? (effort(p) <= EFFORT_LOW ? "win" : "bet") : (effort(p) <= EFFORT_LOW ? "fill" : "not"));
  const RANKED = PROCESSES.slice().sort((a, b) => prio(b) - prio(a) || b.hrs - a.hrs)
    .map((p, i) => Object.assign({ rank: i + 1 }, p));

  function kpis() {
    const L = t();
    const built = RANKED.filter((p) => p.status === "built");
    const all = RANKED.reduce((s, p) => s + p.hrs, 0);
    const cov = built.reduce((s, p) => s + p.hrs, 0);
    $("kpis").innerHTML = [
      [L.kScored, RANKED.length, ""], [L.kBuilt, built.length, "good"], [L.kHours, int(all), "ai"], [L.kCovered, int(cov), "good"],
    ].map(([l, v, c]) => `<div class="kpi ${c}"><span>${v}</span><small>${l}</small></div>`).join("");
  }

  // Insight lines under the totals: pre-written sentences, figures from the same data as the tiles.
  let ins = null;
  function insightItems(lg) {
    const sr = lg === "sr", x = (s) => (sr ? toCyrillic(s) : s);
    const built = RANKED.filter((p) => p.status === "built");
    const all = RANKED.reduce((s, p) => s + p.hrs, 0), cov = built.reduce((s, p) => s + p.hrs, 0);
    const pct = Math.round((cov / all) * 100), top = RANKED[0];
    const nm = (p) => (sr ? toCyrillic(p.sr) : p.en);
    const rest = all - cov;
    return [
      { id: "hours", label: x(sr ? "Sati mesečno (svi procesi)" : "Hours per month (all processes)"),
        text: x(sr ? `Ocenjeni procesi troše ${int(all)} sati mesečno; najviše vremena odlazi na ${nm(RANKED.slice().sort((a, b) => b.hrs - a.hrs)[0])}.`
          : `The ${RANKED.length} scored processes take ${int(all)} hours a month, and the biggest share goes to ${nm(RANKED.slice().sort((a, b) => b.hrs - a.hrs)[0])}.`),
        basis: [[x(sr ? "Procesi" : "Processes"), RANKED.length], [x(sr ? "Sati mesečno" : "Hours per month"), int(all)],
          [x(sr ? "Najviše sati" : "Largest"), `${nm(RANKED.slice().sort((a, b) => b.hrs - a.hrs)[0])}, ${RANKED.slice().sort((a, b) => b.hrs - a.hrs)[0].hrs}`]] },
      { id: "covered", label: x(sr ? "Sati pokriveno gotovim" : "Hours covered by built"),
        text: x(sr ? `Gotovi moduli pokrivaju ${int(cov)} sati, ${pct}% ukupnog; najviši po rangu je ${nm(top)}.`
          : `The built modules cover ${int(cov)} hours, ${pct}% of the total; the top-ranked process is ${nm(top)}.`),
        basis: [[x(sr ? "Pokriveno" : "Covered"), int(cov)], [x(sr ? "Nije pokriveno" : "Not covered"), int(rest)],
          [x(sr ? "Gotovi moduli" : "Built modules"), built.length], [x(sr ? "Prvi na listi" : "Rank 1"), nm(top)]] },
    ];
  }

  // Impact 2..10 maps onto 1.5..11.5 (high at the top), effort 2..10 onto 0.5..10.5 (low on the left), so dots never sit on the frame.
  function matrix() {
    const L = t();
    const qs = ["win", "bet", "fill", "not"].map((k) => `<div class="quad q-${k}"><span>${L.q[k]}</span></div>`).join("");
    const dots = RANKED.map((p) => {
      const x = ((effort(p) - 0.5) / 10) * 100;
      const y = ((11.5 - impact(p)) / 10) * 100;
      return `<span class="dot ${p.status}" style="left:${x}%;top:${y}%" title="${esc(name(p))}">${p.rank}</span>`;
    }).join("");
    $("matrix").innerHTML = qs + dots;
    $("matrix").setAttribute("aria-label", L.matrixTitle);
    $("yLab").textContent = L.yAxis;
    $("xLab").textContent = L.xAxis;
    $("legend").innerHTML = RANKED.map((p) => `<li value="${p.rank}"><span class="dot ${p.status}">${p.rank}</span><span>${esc(name(p))}</span></li>`).join("");
  }

  function statusCell(p) {
    const L = t();
    if (p.status === "built") return `<a class="tag built" href="${p.href}">${L.built} · ${L.open} →</a>`;
    if (p.status === "planned") return `<a class="tag planned" href="${p.href}" target="_blank" rel="noopener">${L.planned} · ${L.issue} #${p.href.split("/").pop()}</a>`;
    return `<span class="tag">${L.idea}</span>`;
  }

  function ranking() {
    const L = t();
    const c = L.cols;
    const num = ["rank", "hrs", "prio"];
    const cols = ["rank", "proc", "hrs", "impact", "effort", "prio", "quad", "status"];
    const cell = (k, p) => ({
      rank: p.rank, proc: `<b>${esc(name(p))}</b>`, hrs: int(p.hrs),
      impact: L.impactFmt(impact(p), p.hours, p.errors), effort: L.effortFmt(effort(p), p.clarity, p.data),
      prio: (prio(p) > 0 ? "+" : "") + prio(p), quad: L.q[quad(p)], status: statusCell(p),
    })[k];
    $("tblRank").innerHTML =
      "<thead><tr>" + cols.map((k) => `<th class="${num.includes(k) ? "num" : ""}">${c[k]}</th>`).join("") + "</tr></thead>" +
      "<tbody>" + RANKED.map((p) => "<tr>" + cols.map((k) => `<td class="${num.includes(k) ? "num" : ""} c-${k}" data-label="${c[k]}">${cell(k, p)}</td>`).join("") + "</tr>").join("") + "</tbody>";
    $("rankNote").textContent = L.rankNote;
  }

  function render() {
    const L = t();
    document.documentElement.lang = lang() === "sr" ? "sr-Cyrl" : "en";
    document.title = `${L.title.split(":")[0]} · demo`;
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = L[el.dataset.i18n]; });
    kpis();
    if (ins) ins.render(); else ins = window.Insight.mount($("insights"), insightItems);
    matrix();
    ranking();
  }

  // Built in English with ';' separator and a UTF-8 BOM so Excel opens it correctly.
  function csvText() {
    const L = T.en;
    const abs = (h) => (h && !/^https?:/.test(h) ? "https://finance.optivem.com/" + h.replace(/^\.\.\//, "") : h);
    const rows = [CSV_HEAD].concat(RANKED.map((p) => [p.rank, p.en, p.hrs, p.hours, p.errors, p.clarity, p.data, impact(p), effort(p), prio(p), L.q[quad(p)], L[p.status], abs(p.href)]));
    return "﻿" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  }
  window.__automationMapCsv = csvText;

  function exportCsv() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csvText()], { type: "text/csv;charset=utf-8" }));
    a.download = "automation-map-ranking.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  document.addEventListener("click", (e) => { if (e.target.closest("#exportBtn")) exportCsv(); });
  document.addEventListener("shell-lang", render);
  render();
})();
