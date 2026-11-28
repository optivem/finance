// Use case diagrams for the explainer panel (#31). One data structure (actors, use cases, links, EN/SR labels)
// and a small renderer that draws inline SVG. Colours come from CSS classes in topics.css (theme tokens).
// Primary actors sit on the left, secondary actors (AI assistant, bank, state systems) on the right.
(function () {
  const A = {
    acct: { en: "Accountant", sr: "Računovođa" }, appr: { en: "Approver", sr: "Odobravalac" }, owner: { en: "Owner", sr: "Vlasnik" },
    advisor: { en: "Read-only advisor", sr: "Savetnik" }, ai: { en: "AI assistant", sr: "AI asistent" },
    bank: { en: "Bank", sr: "Banka" }, sef: { en: "SEF e-invoices", sr: "SEF e-fakture" }, tax: { en: "Tax office", sr: "Poreska uprava" },
  };
  const LOG = { en: "Log audit entry", sr: "Upis u evidenciju izmena" };
  const SUG = { en: "suggests", sr: "predlaže" };
  const INC = { en: "«include»", sr: "«uključuje»" };
  const SYS = {
    "supplier-invoices": { en: "Supplier invoices", sr: "Ulazne fakture" }, "bank-reconciliation": { en: "Bank reconciliation", sr: "Usklađivanje izvoda" },
    "vat-readiness": { en: "VAT readiness", sr: "Spremnost PDV prijave" }, "automation-map": { en: "Automation map", sr: "Mapa automatizacije" },
    roles: { en: "Roles and limits", sr: "Uloge i limiti" }, ai: { en: "AI in the demos", sr: "AI u demoima" },
  };
  // cases: [id, en, sr]; links: [actor, case, "s"?] ("s" = labelled "suggests"); include: [fromCase, toCase] (adjacent)
  const D = {
    "supplier-invoices": { L: ["acct", "appr"], R: ["sef", "ai"],
      cases: [["read", "Read the invoice", "Čitanje fakture"], ["review", "Review and post invoice", "Pregled i knjiženje fakture"], ["pay", "Approve or reject payment", "Odobravanje ili odbijanje plaćanja"], ["log", LOG.en, LOG.sr]],
      links: [["sef", "read"], ["ai", "read", "s"], ["ai", "review", "s"], ["acct", "review"], ["appr", "pay"]], include: ["pay", "log"] },
    "bank-reconciliation": { L: ["acct", "appr"], R: ["bank", "ai"],
      cases: [["imp", "Import bank statement", "Uvoz bankovnog izvoda"], ["match", "Match lines to invoices", "Uparivanje stavki sa fakturama"], ["left", "Review leftover lines", "Pregled neuparenih stavki"], ["ok", "Approve or reject match", "Odobravanje ili odbijanje uparivanja"], ["log", LOG.en, LOG.sr]],
      links: [["bank", "imp"], ["ai", "match", "s"], ["acct", "left"], ["acct", "match"], ["appr", "ok"]], include: ["ok", "log"] },
    "vat-readiness": { L: ["acct"], R: ["ai", "tax"],
      cases: [["cmp", "Compare books with the return", "Poređenje knjiga sa prijavom"], ["fix", "Resolve each difference", "Rešavanje svake razlike"], ["draft", "Prepare return draft", "Priprema nacrta prijave"], ["file", "File the return", "Podnošenje prijave"]],
      links: [["ai", "cmp", "s"], ["acct", "fix"], ["ai", "draft", "s"], ["acct", "file"], ["tax", "file"]] },
    "automation-map": { L: ["owner"], R: ["ai"],
      cases: [["score", "Score each routine", "Ocenjivanje svake rutine"], ["rank", "Rank by benefit and effort", "Rangiranje po koristi i trudu"], ["pick", "Choose what to build first", "Izbor šta se gradi prvo"], ["exp", "Export the ranking", "Izvoz rang liste"]],
      links: [["ai", "score", "s"], ["ai", "rank", "s"], ["owner", "pick"], ["owner", "exp"]] },
    roles: { L: ["owner", "acct", "appr", "advisor"], R: ["ai"],
      cases: [["set", "Set roles and limits", "Određivanje uloga i limita"], ["post", "Post entries, fix VAT codes", "Knjiženje i ispravka PDV šifri"], ["pay", "Approve payment up to the limit", "Odobravanje plaćanja do limita"], ["view", "Look at everything", "Pregled svega"]],
      links: [["owner", "set"], ["owner", "pay"], ["acct", "post"], ["appr", "pay"], ["advisor", "view"], ["ai", "pay", "s"]] },
    ai: { L: ["acct", "appr"], R: ["ai"],
      cases: [["prop", "Read documents, propose a fix", "Čitanje dokumenata, predlog ispravke"], ["conf", "Show confidence level", "Prikaz nivoa pouzdanosti"], ["rev", "Review the suggestion", "Pregled predloga"], ["dec", "Approve or reject", "Odobravanje ili odbijanje"], ["log", LOG.en, LOG.sr]],
      links: [["ai", "prop", "s"], ["ai", "conf", "s"], ["acct", "rev"], ["appr", "dec"]], include: ["dec", "log"] },
  };
  const OV = { L: ["acct", "appr", "owner"], R: ["ai", "bank", "tax"],
    groups: [
      { t: { en: "Payables", sr: "Obaveze prema dobavljačima" }, cases: [["inv", "Check supplier invoice", "Provera ulazne fakture"], ["pay", "Approve payment", "Odobravanje plaćanja"]] },
      { t: { en: "Cash and bank", sr: "Novac i banka" }, cases: [["rec", "Reconcile bank statement", "Usklađivanje izvoda"]] },
      { t: { en: "Tax / VAT", sr: "Porezi / PDV" }, cases: [["vat", "Prepare VAT return", "Priprema PDV prijave"]] },
      { t: { en: "Close", sr: "Zatvaranje" }, cases: [["mc", "Track month-end close", "Praćenje zatvaranja meseca"], ["je", "Test journal entries", "Testiranje knjiženja"]] },
      { t: { en: "Controlling", sr: "Kontroling" }, cases: [["cfo", "View CFO dashboard", "Pregled dashboarda za CFO"]] },
    ],
    links: [["acct", "inv"], ["acct", "rec"], ["acct", "vat"], ["acct", "mc"], ["acct", "je"], ["appr", "pay"], ["owner", "cfo"], ["ai", "inv", "s"], ["ai", "rec", "s"], ["ai", "je", "s"], ["bank", "rec"], ["tax", "vat"]] };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function wrap(s, n) {
    const out = []; let cur = "";
    s.split(" ").forEach((w) => { if (cur && (cur + " " + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + " " + w : w; });
    if (cur) out.push(cur); return out;
  }
  function lines(x, y, ls, cls, lh) {
    const y0 = y - ((ls.length - 1) * lh) / 2;
    return `<text class="${cls}" x="${x}" text-anchor="middle">${ls.map((l, i) => `<tspan x="${x}" y="${y0 + i * lh}" dominant-baseline="central">${esc(l)}</tspan>`).join("")}</text>`;
  }
  const CX = 320, RX = 122, LX = 56, RXA = 584;

  // Shared drawing: placed cases [{id, cy, ry, rx, ls}], then actors and links
  function draw(H, boxes, cases, actorsL, actorsR, links, tx, l, inc, aria) {
    const pos = {}; cases.forEach((c) => { pos[c.id] = c; });
    const place = (list, x) => {
      const items = list.map((k) => { const ys = links.filter((e) => e[0] === k).map((e) => pos[e[1]].cy); return { k, x, y: ys.reduce((a, b) => a + b, 0) / (ys.length || 1) }; }).sort((a, b) => a.y - b.y);
      for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < 84) items[i].y = items[i - 1].y + 84;
      return items;
    };
    const al = place(actorsL, LX), ar = place(actorsR, RXA); const ap = {}; al.concat(ar).forEach((a) => { ap[a.k] = a; });
    H = Math.max(H, ...al.concat(ar).map((a) => a.y + 64));
    let s = `<svg class="uc-svg" viewBox="0 0 640 ${H}" role="img" aria-label="${esc(aria)}" xmlns="http://www.w3.org/2000/svg">`;
    s += `<defs><marker id="ucArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10" class="uc-arrow"/></marker></defs>`;
    s += boxes(H);
    links.forEach(([a, c, sug]) => {
      const A0 = ap[a], C = pos[c], left = A0.x < CX;
      const x1 = A0.x + (left ? 14 : -14), y1 = A0.y, x2 = CX + (left ? -C.rx : C.rx), y2 = C.cy;
      s += `<line class="uc-link" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
      if (sug) { const mx = x1 + (x2 - x1) * 0.55, my = y1 + (y2 - y1) * 0.55; s += `<text class="uc-lbl" x="${mx}" y="${my - 4}" text-anchor="middle">${esc(tx(SUG[l]))}</text>`; }
    });
    if (inc) { const a = pos[inc[0]], b = pos[inc[1]]; s += `<line class="uc-inc" x1="${CX}" y1="${a.cy + a.ry}" x2="${CX}" y2="${b.cy - b.ry - 1}" marker-end="url(#ucArrow)"/><text class="uc-lbl" x="${CX + 8}" y="${(a.cy + a.ry + b.cy - b.ry) / 2 + 3}">${esc(tx(INC[l]))}</text>`; }
    cases.forEach((c) => { s += `<ellipse class="uc-case" cx="${CX}" cy="${c.cy}" rx="${c.rx}" ry="${c.ry}"/>` + lines(CX, c.cy, c.ls, "uc-txt", 15); });
    al.concat(ar).forEach((a) => {
      const ai = a.k === "ai" ? " uc-ai" : "";
      s += `<g class="uc-actor${ai}"><circle cx="${a.x}" cy="${a.y - 16}" r="7"/><path d="M${a.x} ${a.y - 9}V${a.y + 9}M${a.x - 11} ${a.y - 3}H${a.x + 11}M${a.x} ${a.y + 9}L${a.x - 9} ${a.y + 22}M${a.x} ${a.y + 9}L${a.x + 9} ${a.y + 22}"/></g>`;
      s += lines(a.x, a.y + 36, wrap(tx(A[a.k][l]), 13), "uc-act", 14);
    });
    return s + "</svg>";
  }
  function topicSvg(id, l, tx) {
    const d = D[id]; if (!d) return "";
    const cases = d.cases.map((c, i) => ({ id: c[0], cy: 52 + i * 72, ry: 25, rx: RX, ls: wrap(tx(c[l === "sr" ? 2 : 1]), 24) }));
    const H = 52 + (cases.length - 1) * 72 + 25 + 16;
    const boxes = (h) => `<rect class="uc-sys" x="124" y="4" width="392" height="${h - 8}" rx="10"/><text class="uc-sysname" x="136" y="20">${esc(tx(SYS[id][l]))}</text>`;
    const aria = tx(SYS[id][l]) + ": " + d.links.map(([a, c, s]) => `${tx(A[a][l])} ${s ? tx(SUG[l]) + " " : "- "}${cases.find((x) => x.id === c).ls.join(" ")}`).join("; ");
    return draw(H, boxes, cases, d.L, d.R, d.links, tx, l, d.include, aria);
  }
  function overviewSvg(l, tx) {
    const cases = [], rects = []; let y = 6;
    OV.groups.forEach((g) => {
      const h = 28 + g.cases.length * 54 + 4; rects.push({ y, h, t: g.t });
      g.cases.forEach((c, i) => cases.push({ id: c[0], cy: y + 28 + 27 + i * 54, ry: 24, rx: 128, ls: wrap(tx(c[l === "sr" ? 2 : 1]), 24) }));
      y += h + 12;
    });
    const boxes = () => rects.map((r) => `<rect class="uc-sys" x="124" y="${r.y}" width="392" height="${r.h}" rx="10"/><text class="uc-sysname" x="136" y="${r.y + 18}">${esc(tx(r.t[l]))}</text>`).join("");
    const aria = (l === "sr" ? "Celina" : "The whole picture") + ": " + OV.groups.map((g) => tx(g.t[l]) + " (" + g.cases.map((c) => tx(c[l === "sr" ? 2 : 1])).join(", ") + ")").join("; ");
    return draw(y, boxes, cases, OV.L, OV.R, OV.links, tx, l, null, aria);
  }
  window.UseCase = {
    has: (id) => id === "overview" || !!D[id],
    svg: (id, l, tx) => `<div class="uc-wrap" tabindex="0" role="group" aria-label="${esc(tx(l === "sr" ? "Dijagram" : "Diagram"))}">${id === "overview" ? overviewSvg(l, tx) : topicSvg(id, l, tx)}</div>`,
  };
  document.dispatchEvent(new CustomEvent("diagrams-ready"));
})();
