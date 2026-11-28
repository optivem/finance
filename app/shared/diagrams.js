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
    "month-end-close": { en: "Month-end close", sr: "Zatvaranje meseca" }, "journal-entry-testing": { en: "Journal entry testing", sr: "Testiranje knjiženja" },
    "expense-checks": { en: "Expense report checks", sr: "Provera izveštaja o troškovima" },
    "cfo-dashboard": { en: "CFO dashboard", sr: "Dashboard za CFO" },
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
    "month-end-close": { L: ["acct", "appr"], R: ["ai"],
      cases: [["list", "Work through the close list", "Rad po listi zatvaranja"], ["block", "Clear each blocker", "Rešavanje svake prepreke"], ["fc", "Check the forecast close day", "Provera predviđenog dana zatvaranja"]],
      links: [["acct", "list"], ["ai", "block", "s"], ["appr", "block"], ["acct", "fc"]] },
    "journal-entry-testing": { L: ["acct", "appr"], R: ["ai"],
      cases: [["run", "Run the five rules", "Pokretanje pet pravila"], ["flag", "Review each flag", "Pregled svake oznake"], ["fix", "Approve or reject a correction", "Odobravanje ili odbijanje ispravke"]],
      links: [["acct", "run"], ["ai", "flag", "s"], ["acct", "flag"], ["appr", "fix"]] },
    "expense-checks": { L: ["acct", "appr"], R: ["ai"],
      cases: [["run", "Check every travel order", "Provera svakog putnog naloga"], ["flag", "Review each flag", "Pregled svake oznake"], ["ok", "Confirm, return or accept", "Potvrda, vraćanje ili prihvatanje"], ["log", LOG.en, LOG.sr]],
      links: [["acct", "run"], ["ai", "flag", "s"], ["acct", "flag"], ["appr", "ok"]], include: ["ok", "log"] },
    "cfo-dashboard": { L: ["owner", "acct"], R: ["ai"],
      cases: [["view", "View clients against budget", "Pregled klijenata prema budžetu"], ["com", "Review variance comments", "Pregled komentara odstupanja"], ["pack", "Share the management pack", "Slanje paketa za upravu"]],
      links: [["owner", "view"], ["ai", "com", "s"], ["acct", "com"], ["owner", "pack"]] },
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
  // Process diagrams (#34): core BPMN (start/end event, task, exclusive gateway, sequence flow) in swimlanes.
  // Node: [id, kind, lane, col, en, sr]; kind s=start, e=end, t=task, a=AI task (always a "suggests" task), g=gateway.
  // Flow: [from, to, "y"|"n"?]. An AI task is always followed by a human task (responsible AI).
  const PR = {
    "supplier-invoices": { lanes: ["acct", "appr", "ai"],
      nodes: [["s", "s", "acct", 0, "Invoice arrives", "Stiže faktura"], ["a", "a", "ai", 1, "invoice fields and VAT code", "polja fakture i PDV šifru"], ["r", "t", "acct", 2, "Check suggestion, post invoice", "Provera predloga, knjiženje fakture"],
        ["g", "g", "acct", 3, "Suggestion correct?", "Predlog tačan?"], ["p", "t", "appr", 4, "Approve or reject payment", "Odobravanje ili odbijanje plaćanja"], ["e1", "e", "appr", 5, "Paid, logged", "Plaćeno, upisano"], ["e2", "e", "acct", 4, "Sent back to supplier", "Vraćeno dobavljaču"]],
      flows: [["s", "a"], ["a", "r"], ["r", "g"], ["g", "p", "y"], ["g", "e2", "n"], ["p", "e1"]] },
    "bank-reconciliation": { lanes: ["acct", "appr", "ai"],
      nodes: [["s", "s", "acct", 0, "Statement imported", "Izvod uvezen"], ["a", "a", "ai", 1, "a match for each line", "uparivanje svake stavke"], ["r", "t", "acct", 2, "Review matches and leftovers", "Pregled uparivanja i ostatka"],
        ["p", "t", "appr", 3, "Approve or reject match", "Odobravanje ili odbijanje uparivanja"], ["g", "g", "appr", 4, "Approved?", "Odobreno?"], ["e1", "e", "appr", 5, "Reconciled, logged", "Usklađeno, upisano"], ["e2", "e", "acct", 5, "Back to accountant", "Vraćeno računovođi"]],
      flows: [["s", "a"], ["a", "r"], ["r", "p"], ["p", "g"], ["g", "e1", "y"], ["g", "e2", "n"]] },
    "vat-readiness": { lanes: ["acct", "ai"],
      nodes: [["s", "s", "acct", 0, "Month ends", "Kraj meseca"], ["a1", "a", "ai", 1, "differences between books and return", "razlike između knjiga i prijave"], ["r", "t", "acct", 2, "Resolve each difference", "Rešavanje svake razlike"],
        ["a2", "a", "ai", 3, "a draft of the return", "nacrt prijave"], ["c", "t", "acct", 4, "Check the draft", "Provera nacrta"], ["g", "g", "acct", 5, "Draft correct?", "Nacrt tačan?"], ["f", "t", "acct", 6, "File the return", "Podnošenje prijave"], ["e", "e", "acct", 7, "Filed by the 15th", "Podneto do 15."]],
      flows: [["s", "a1"], ["a1", "r"], ["r", "a2"], ["a2", "c"], ["c", "g"], ["g", "f", "y"], ["g", "r", "n"], ["f", "e"]] },
    "month-end-close": { lanes: ["acct", "appr", "ai"],
      nodes: [["s", "s", "acct", 0, "Month ends", "Kraj meseca"], ["w", "t", "acct", 1, "Work through the task list", "Rad po listi zadataka"], ["g", "g", "acct", 2, "Blocker open?", "Ima prepreka?"], ["a", "a", "ai", 3, "how to clear the blocker", "kako se prepreka otklanja"],
        ["d", "t", "appr", 4, "Decide on the blocker", "Odluka o prepreci"], ["f", "t", "acct", 5, "Check forecast close day", "Provera predviđenog dana zatvaranja"], ["e", "e", "acct", 6, "Month closed", "Mesec zatvoren"]],
      flows: [["s", "w"], ["w", "g"], ["g", "a", "y"], ["g", "f", "n"], ["a", "d"], ["d", "f"], ["f", "e"]] },
    "journal-entry-testing": { lanes: ["acct", "appr", "ai"],
      nodes: [["s", "s", "acct", 0, "November journal ready", "Novembarski dnevnik spreman"], ["r1", "t", "acct", 1, "Run the five rules", "Pokretanje pet pravila"], ["a", "a", "ai", 2, "a risk score and flags", "ocenu rizika i oznake"], ["r2", "t", "acct", 3, "Review each flag", "Pregled svake oznake"],
        ["g", "g", "acct", 4, "Correction needed?", "Potrebna ispravka?"], ["p", "t", "appr", 5, "Approve or reject correction", "Odobravanje ili odbijanje ispravke"], ["e1", "e", "appr", 6, "Correction logged", "Ispravka upisana"], ["e2", "e", "acct", 5, "Flag closed, logged", "Oznaka zatvorena, upisano"]],
      flows: [["s", "r1"], ["r1", "a"], ["a", "r2"], ["r2", "g"], ["g", "p", "y"], ["g", "e2", "n"], ["p", "e1"]] },
    "expense-checks": { lanes: ["acct", "appr", "ai"],
      nodes: [["s", "s", "acct", 0, "Travel orders submitted", "Putni nalozi predati"], ["r1", "t", "acct", 1, "Run the six rules", "Pokretanje šest pravila"], ["a", "a", "ai", 2, "private or unclear purchases", "privatne ili nejasne kupovine"], ["r2", "t", "acct", 3, "Review each flag", "Pregled svake oznake"],
        ["p", "t", "appr", 4, "Confirm, return or accept", "Potvrda, vraćanje ili prihvatanje"], ["e", "e", "appr", 5, "Decision logged", "Odluka upisana"]],
      flows: [["s", "r1"], ["r1", "a"], ["a", "r2"], ["r2", "p"], ["p", "e"]] },
    "cfo-dashboard": { lanes: ["owner", "acct", "ai"],
      nodes: [["s", "s", "acct", 0, "Month closed", "Mesec zatvoren"], ["r", "t", "acct", 1, "Review figures against budget", "Pregled brojki prema budžetu"], ["a", "a", "ai", 2, "comments on big variances", "komentare velikih odstupanja"],
        ["d", "t", "acct", 3, "Accept, edit or reject comments", "Prihvatanje, izmena ili odbijanje komentara"], ["g", "g", "acct", 4, "Pack ready?", "Paket spreman?"], ["o", "t", "owner", 5, "Read the management pack", "Čitanje paketa za upravu"], ["e", "e", "owner", 6, "Decisions taken", "Odluke donete"]],
      flows: [["s", "r"], ["r", "a"], ["a", "d"], ["d", "g"], ["g", "o", "y"], ["g", "d", "n"], ["o", "e"]] },
  };
  const YN = { y: { en: "Yes", sr: "Da" }, n: { en: "No", sr: "Ne" } };
  function processSvg(id, l, tx) {
    const d = PR[id]; if (!d) return "";
    const COLW = 128, X0 = 96, LH = 132, TW = 112, TH = 66, GH = 26, R = 14;
    const nodes = {}; let maxCol = 0;
    d.nodes.forEach(([k, kind, lane, col, en, sr]) => { nodes[k] = { k, kind, lane, text: tx(l === "sr" ? sr : en), cx: X0 + col * COLW + COLW / 2, cy: d.lanes.indexOf(lane) * LH + LH / 2, col }; maxCol = Math.max(maxCol, col); });
    const W = X0 + (maxCol + 1) * COLW + 8, H = d.lanes.length * LH;
    const isT = (n) => n.kind === "t" || n.kind === "a";
    const hw = (n) => (isT(n) ? TW / 2 : n.kind === "g" ? GH : R);
    const hh = (n) => (isT(n) ? TH / 2 : n.kind === "g" ? GH : R);
    const arrow = (path) => `<path class="pr-flow" d="${path}" marker-end="url(#prArrow)"/>`;
    const lbl = (x, y, t) => `<text class="uc-lbl" x="${x}" y="${y}" text-anchor="start">${esc(t)}</text>`;
    const parts = [];
    let s = `<svg class="uc-svg pr-svg" style="min-width:${W}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="@@ARIA@@" xmlns="http://www.w3.org/2000/svg">`;
    s += `<defs><marker id="prArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10" class="uc-arrow"/></marker></defs>`;
    d.lanes.forEach((k, n) => {
      s += `<rect class="uc-sys" x="1" y="${n * LH + 1}" width="${W - 2}" height="${LH - 2}" rx="8"/><line class="pr-sep" x1="${X0 - 8}" y1="${n * LH + 1}" x2="${X0 - 8}" y2="${(n + 1) * LH - 1}"/>`;
      s += lines(46, n * LH + LH / 2, wrap(tx(A[k][l]), 10), "pr-lane-txt", 14);
    });
    d.flows.forEach(([a, b, yn]) => {
      const f = nodes[a], t = nodes[b], rx = f.cx + hw(f), lx = t.cx - hw(t), ynt = yn ? tx(YN[yn][l]) : "";
      if (t.col <= f.col) {
        const yb = f.cy + 44; s += arrow(`M${f.cx} ${f.cy + hh(f)} V${yb} H${t.cx} V${t.cy + hh(t) + 1}`);
        if (yn) s += lbl(f.cx + 6, yb - 5, ynt);
      } else if (f.cy === t.cy) {
        s += arrow(`M${rx} ${f.cy} H${lx - 1}`);
        if (yn) s += lbl(rx + 5, f.cy - 6, ynt);
      } else if (f.kind === "g") {
        const sg = t.cy > f.cy ? 1 : -1; s += arrow(`M${f.cx} ${f.cy + sg * GH} V${t.cy} H${lx - 1}`);
        if (yn) s += lbl(f.cx + 6, f.cy + sg * (GH + 14), ynt);
      } else {
        const mx = (rx + lx) / 2; s += arrow(`M${rx} ${f.cy} H${mx} V${t.cy} H${lx - 1}`);
      }
    });
    Object.values(nodes).forEach((n) => {
      if (n.kind === "s" || n.kind === "e") {
        const ls = wrap(n.text, 15);
        s += `<circle class="pr-ev${n.kind === "e" ? " pr-end" : ""}" cx="${n.cx}" cy="${n.cy}" r="${R}"/>` + lines(n.cx, n.cy + R + 14 + (ls.length - 1) * 6.5, ls, "pr-txt", 13);
      } else if (n.kind === "g") {
        const ls = wrap(n.text, 14);
        s += `<path class="pr-gw" d="M${n.cx} ${n.cy - GH}L${n.cx + GH} ${n.cy}L${n.cx} ${n.cy + GH}L${n.cx - GH} ${n.cy}Z"/>`;
        s += `<text class="pr-txt" text-anchor="end">${ls.map((q, j) => `<tspan x="${n.cx - 6}" y="${n.cy - GH - 18 - (ls.length - 1 - j) * 13}" dominant-baseline="central">${esc(q)}</tspan>`).join("")}</text>`;
      } else {
        const ai = n.kind === "a", ls = wrap(n.text, 13), all = ai ? [tx(SUG[l])].concat(ls) : ls, y0 = n.cy - ((all.length - 1) * 13) / 2;
        s += `<rect class="pr-task${ai ? " pr-ai" : ""}" x="${n.cx - TW / 2}" y="${n.cy - TH / 2}" width="${TW}" height="${TH}" rx="8"/>`;
        s += `<text class="pr-txt" text-anchor="middle">${all.map((q, j) => `<tspan${ai && j === 0 ? ' class="pr-tag"' : ""} x="${n.cx}" y="${y0 + j * 13}" dominant-baseline="central">${esc(q)}</tspan>`).join("")}</text>`;
      }
      parts.push(tx(A[n.lane][l]) + ": " + (n.kind === "a" ? tx(SUG[l]) + " " : "") + n.text);
    });
    return (s + "</svg>").replace("@@ARIA@@", esc((l === "sr" ? "Proces: " : "Process: ") + parts.join("; ")));
  }
  window.UseCase = {
    hasProcess: (id) => !!PR[id],
    process: (id, l, tx) => `<div class="uc-wrap" tabindex="0" role="group" aria-label="${esc(tx(l === "sr" ? "Dijagram procesa" : "Process diagram"))}">${processSvg(id, l, tx)}</div>`,
    has: (id) => id === "overview" || !!D[id],
    svg: (id, l, tx) => `<div class="uc-wrap" tabindex="0" role="group" aria-label="${esc(tx(l === "sr" ? "Dijagram" : "Diagram"))}">${id === "overview" ? overviewSvg(l, tx) : topicSvg(id, l, tx)}</div>`,
  };
  document.dispatchEvent(new CustomEvent("diagrams-ready"));
})();
