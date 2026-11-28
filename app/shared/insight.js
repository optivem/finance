// Insight lines: one pre-written sentence per KPI, an "AI-drafted" chip, the figures behind it,
// and Confirm / Edit buttons that write a line to a small log. Sentences are written by hand, not generated.
// Insight.mount(el, getItems): getItems(lang) returns [{ id, label, text, basis: [[name, value], ...] }].
// It re-renders itself on the "shell-lang" event; call .render() when the figures change.
(function () {
  const UI = {
    en: { ai: "AI-drafted", confirmed: "Confirmed", edited: "Edited", basis: "Show the basis", confirm: "Confirm", edit: "Edit",
      save: "Save", cancel: "Cancel", editLabel: "Edit the sentence", logTitle: "Review log", logEmpty: "Nothing confirmed yet.",
      logC: "Drafted by AI, confirmed by accountant", logE: "Drafted by AI, edited by accountant", date: "28 Nov", title: "Plain-language insights",
      note: "Pre-written for this demo, not generated. An accountant confirms or edits each line before it is used." },
    sr: { ai: "AI nacrt", confirmed: "Potvrđeno", edited: "Izmenjeno", basis: "Prikaži osnovu", confirm: "Potvrdi", edit: "Izmeni",
      save: "Sačuvaj", cancel: "Otkaži", editLabel: "Izmeni rečenicu", logTitle: "Dnevnik pregleda", logEmpty: "Još ništa nije potvrđeno.",
      logC: "AI nacrt, potvrdio računovođa", logE: "AI nacrt, izmenio računovođa", date: "28.11.", title: "Uvidi jednostavnim jezikom",
      note: "Unapred napisano za ovaj demo, nije generisano. Računovođa potvrđuje ili menja svaku rečenicu pre upotrebe." },
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => (window.Shell && window.Shell.lang() === "sr" ? "sr" : "en");
  const cyr = (s) => (window.toCyrillic ? window.toCyrillic(s) : s);
  let seq = 0;

  function mount(host, getItems) {
    const uid = "ins" + ++seq;
    const state = {}; // id -> { status, text, open, editing }
    const log = [];   // { id, status }
    host.classList.add("insight");
    const st = (id) => state[id] || (state[id] = { status: "draft", text: null, open: false, editing: false });

    function render() {
      const lg = lang(), U = UI[lg], f = lg === "sr" ? cyr : (s) => s;
      const items = getItems(lg);
      const hl = host.closest(".screen") ? 3 : 2; // under a step heading (h2) or directly under the page h1
      host.innerHTML = `<h${hl} class="ins-title">${f(U.title)}</h${hl}><p class="ins-note">${f(U.note)}</p>` +
        `<div class="ins-rows">${items.map((it) => row(it, U, f)).join("")}</div>` +
        `<div class="ins-log"><h${hl + 1}>${f(U.logTitle)}</h${hl + 1}><ul aria-live="polite" id="${uid}-log">${logHtml(items, U, f)}</ul></div>`;
    }

    function row(it, U, f) {
      const s = st(it.id), text = s.text != null ? s.text : it.text;
      const chip = s.status === "draft" ? `<span class="ins-chip">${f(U.ai)}</span>`
        : `<span class="ins-chip ${s.status}">${f(s.status === "confirmed" ? U.confirmed : U.edited)}</span>`;
      const basis = `<details class="ins-basis"${s.open ? " open" : ""} data-id="${it.id}"><summary>${f(U.basis)}</summary><dl>` +
        it.basis.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("") + "</dl></details>";
      const body = s.editing
        ? `<label class="ins-edit-l" for="${uid}-${it.id}-t">${f(U.editLabel)}</label><textarea id="${uid}-${it.id}-t" rows="3" data-id="${it.id}">${esc(text)}</textarea>` +
          `<div class="ins-btns"><button type="button" class="primary" data-act="save" data-id="${it.id}">${f(U.save)}</button><button type="button" data-act="cancel" data-id="${it.id}">${f(U.cancel)}</button></div>`
        : `<p class="ins-text">${esc(text)}</p>${basis}` +
          `<div class="ins-btns"><button type="button" class="primary" data-act="confirm" data-id="${it.id}"${s.status === "confirmed" ? " disabled" : ""}>${f(U.confirm)}</button>` +
          `<button type="button" data-act="edit" data-id="${it.id}">${f(U.edit)}</button></div>`;
      return `<section class="ins-row" data-row="${it.id}" aria-label="${esc(it.label)}"><div class="ins-head"><b>${esc(it.label)}</b>${chip}</div>${body}</section>`;
    }

    function logHtml(items, U, f) {
      if (!log.length) return `<li class="ins-empty">${f(U.logEmpty)}</li>`;
      return log.map((e) => {
        const it = items.find((x) => x.id === e.id);
        return `<li><b>${esc(it ? it.label : e.id)}</b>: ${f(e.status === "confirmed" ? U.logC : U.logE)}, ${f(U.date)}</li>`;
      }).join("");
    }

    function focusSel(sel) { const el = host.querySelector(sel); if (el) el.focus(); }
    host.addEventListener("toggle", (e) => { const d = e.target; if (d.classList && d.classList.contains("ins-basis")) st(d.dataset.id).open = d.open; }, true);
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act]");
      if (!b) return;
      const id = b.dataset.id, s = st(id), act = b.dataset.act;
      if (act === "confirm") { s.status = "confirmed"; log.push({ id, status: "confirmed" }); render(); focusSel(`[data-row="${id}"] [data-act="edit"]`); }
      else if (act === "edit") { s.editing = true; render(); focusSel(`textarea[data-id="${id}"]`); }
      else if (act === "cancel") { s.editing = false; render(); focusSel(`[data-row="${id}"] [data-act="edit"]`); }
      else if (act === "save") {
        const v = host.querySelector(`textarea[data-id="${id}"]`).value.trim();
        s.editing = false;
        if (v) { s.text = v; s.status = "edited"; log.push({ id, status: "edited" }); }
        render(); focusSel(`[data-row="${id}"] [data-act="edit"]`);
      }
    });
    document.addEventListener("shell-lang", render);
    render();
    return { render };
  }
  window.Insight = { mount };
})();
