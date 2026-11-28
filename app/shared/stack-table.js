// Stacked-card tables for phones (#24). A table opts in with class="stack-table" and a data-stack config:
//   data-stack="party:1,amount:3,status:4,date:0,act:7"   (zero-based column indexes; all optional except party)
// Below 480px each row becomes a card (CSS in shell.css): party + amount on line 1, status + date on line 2,
// the other columns inside a native <details>, actions at the bottom. Rows are enhanced again whenever the
// app re-renders the table (language switch, decisions), so apps need no extra calls.
(function () {
  const MORE = { en: "More details", sr: "Više detalja" };
  const lang = () => ((document.documentElement.lang || "").indexOf("sr") === 0 ? "sr" : "en");
  const cyr = (s) => (window.toCyrillic ? window.toCyrillic(s) : s);
  const moreLabel = () => (lang() === "sr" ? cyr(MORE.sr) : MORE.en);

  function cfg(table) {
    const o = {};
    String(table.dataset.stack || "").split(",").forEach((p) => { const [k, v] = p.split(":"); if (k && v !== undefined) o[k.trim()] = +v; });
    return o;
  }

  function enhance(table) {
    const o = cfg(table);
    const heads = [...table.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    const roleOf = (i) => Object.keys(o).find((k) => o[k] === i);
    table.querySelectorAll("tbody tr").forEach((tr) => {
      tr.querySelectorAll("td.st-more-cell").forEach((x) => x.remove());
      const cells = [...tr.children];
      const rest = [];
      cells.forEach((td, i) => {
        const role = roleOf(i);
        td.classList.remove("st-party", "st-amount", "st-status", "st-date", "st-act", "st-more");
        if (!td.dataset.label && heads[i]) td.dataset.label = heads[i];
        if (role) td.classList.add("st-" + role);
        else { td.classList.add("st-more"); if (td.textContent.trim() || td.children.length) rest.push(td); }
      });
      if (!rest.length) return;
      const cell = document.createElement("td");
      cell.className = "st-more-cell";
      cell.innerHTML = `<details><summary>${moreLabel()}</summary><dl>` +
        rest.map((td) => `<dt>${td.dataset.label || ""}</dt><dd>${td.innerHTML}</dd>`).join("") + "</dl></details>";
      tr.appendChild(cell);
    });
  }

  let busy = false;
  const obs = new MutationObserver((list) => {
    if (busy) return;
    const hit = new Set();
    list.forEach((m) => {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const t = el && el.closest("table.stack-table");
      if (t) hit.add(t);
    });
    if (!hit.size) return;
    busy = true;
    hit.forEach(enhance);
    obs.takeRecords();
    busy = false;
  });

  function init() {
    document.querySelectorAll("table.stack-table").forEach((t) => { enhance(t); obs.observe(t, { childList: true, subtree: true }); });
  }
  // Tables are filled by the app scripts, which run after this one; the observer picks the first fill up.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.StackTable = { enhance };
})();
