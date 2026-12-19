(function () {
  "use strict";
  var DATA = window.ROADMAP || [];
  var KEY = "devsecops-academy-v1";
  var THEME_KEY = "devsecops-academy-theme";
  var mem = {};

  function load(k) { try { var v = localStorage.getItem(k); return v === null ? (mem[k] || null) : v; } catch (e) { return mem[k] || null; } }
  function save(k, v) { mem[k] = v; try { localStorage.setItem(k, v); } catch (e) { /* storage non disponibile: resta in memoria */ } }

  var state = { done: {}, notes: {} };
  try {
    var raw = load(KEY);
    if (raw) { var p = JSON.parse(raw); state.done = p.done || {}; state.notes = p.notes || {}; }
  } catch (e) { /* dati corrotti: riparti da zero */ }
  function persist() { save(KEY, JSON.stringify(state)); }

  var flat = [];
  DATA.forEach(function (s) { s.topics.forEach(function (t) { t._sec = s; flat.push(t); }); });
  var byId = {}; flat.forEach(function (t) { byId[t.id] = t; });

  var filter = "all", query = "", current = null, lastFocus = null;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function safeUrl(u) { return /^https:\/\//.test(u) ? u : "#"; }

  function matches(t) {
    var isDone = !!state.done[t.id];
    if (filter === "todo" && isDone) return false;
    if (filter === "done" && !isDone) return false;
    if (!query) return true;
    var hay = (t.t + " " + t.l + " " + t.k.join(" ")).toLowerCase();
    return hay.indexOf(query) !== -1;
  }

  function render() {
    var map = $("map"), html = "", shown = 0;
    DATA.forEach(function (s) {
      var total = s.topics.length;
      var done = s.topics.filter(function (t) { return state.done[t.id]; }).length;
      var vis = s.topics.filter(matches);
      if (!vis.length) return;
      shown += vis.length;
      html += '<section class="sec' + (done === total ? " complete" : "") + '" aria-labelledby="h-' + s.id + '">' +
        '<div class="node" aria-hidden="true">' + s.icon + "</div>" +
        '<h2 id="h-' + s.id + '">' + esc(s.title) + ' <span class="pct">' + done + "/" + total + "</span></h2>" +
        '<p class="intro">' + esc(s.intro) + "</p><ul class=\"topics\">";
      vis.forEach(function (t) {
        var d = !!state.done[t.id];
        html += '<li><button type="button" class="topic' + (d ? " done" : "") + '" data-id="' + t.id + '">' +
          '<span class="chk" aria-hidden="true">✓</span><span>' + esc(t.t) + (d ? '<span class="sr" hidden> (completato)</span>' : "") + "</span></button></li>";
      });
      html += "</ul></section>";
    });
    map.innerHTML = shown ? html : '<p class="empty">Nessun argomento corrisponde ai filtri.</p>';
    var total = flat.length, dn = flat.filter(function (t) { return state.done[t.id]; }).length;
    var pct = total ? Math.round(dn * 100 / total) : 0;
    $("overallFill").style.width = pct + "%";
    $("overallBar").setAttribute("aria-valuenow", pct);
    $("overallText").textContent = pct + "% (" + dn + "/" + total + ")";
  }

  function openTopic(id, pushHash) {
    var t = byId[id]; if (!t) return;
    current = t; lastFocus = document.activeElement;
    $("dSection").textContent = t._sec.title;
    $("dTitle").textContent = t.t;
    var i = flat.indexOf(t);
    var body = "<p>" + esc(t.l) + "</p>" +
      "<h3>Punti chiave</h3><ul>" + t.k.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
      "<h3>Esercizio pratico</h3><p class=\"practice\">" + esc(t.p) + "</p>" +
      "<h3>Risorse gratuite</h3><ul>" + t.r.map(function (r) { return '<li><a href="' + esc(safeUrl(r[1])) + '" target="_blank" rel="noopener noreferrer">' + esc(r[0]) + "</a></li>"; }).join("") + "</ul>" +
      "<h3>Verifica rapida</h3><p>" + esc(t.q) + '</p><button type="button" class="btn ghost reveal" id="revealBtn">Mostra risposta</button><div id="ans" class="ans" hidden>' + esc(t.a) + "</div>" +
      "<h3>I tuoi appunti</h3><textarea id=\"note\" aria-label=\"Appunti\" placeholder=\"Scrivi cosa hai capito, comandi utili, dubbi...\">" + esc(state.notes[t.id] || "") + "</textarea>" +
      '<div class="actions"><button type="button" class="btn" id="doneBtn"></button>' +
      '<button type="button" class="btn ghost" id="prevBtn"' + (i === 0 ? " disabled" : "") + '>← Precedente</button>' +
      '<button type="button" class="btn ghost" id="nextTopicBtn"' + (i === flat.length - 1 ? " disabled" : "") + ">Successivo →</button></div>";
    $("dBody").innerHTML = body;
    syncDoneBtn();
    $("revealBtn").onclick = function () { $("ans").hidden = false; this.hidden = true; };
    $("note").oninput = function () { if (this.value) state.notes[t.id] = this.value; else delete state.notes[t.id]; persist(); };
    $("doneBtn").onclick = function () { toggleDone(t.id); };
    $("prevBtn").onclick = function () { openTopic(flat[i - 1].id, true); };
    $("nextTopicBtn").onclick = function () { openTopic(flat[i + 1].id, true); };
    $("drawer").classList.add("open"); $("drawer").setAttribute("aria-hidden", "false");
    $("scrim").hidden = false; $("drawer").scrollTop = 0; $("closeBtn").focus();
    if (pushHash) { try { history.replaceState(null, "", "#" + id); } catch (e) { /* ignora */ } }
  }
  function syncDoneBtn() {
    if (!current) return;
    $("doneBtn").textContent = state.done[current.id] ? "Segna come da fare" : "Segna come completato";
  }
  function closeDrawer() {
    $("drawer").classList.remove("open"); $("drawer").setAttribute("aria-hidden", "true");
    $("scrim").hidden = true; current = null;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* ignora */ }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function toggleDone(id) {
    if (state.done[id]) delete state.done[id]; else state.done[id] = true;
    persist(); render(); syncDoneBtn();
  }

  $("map").addEventListener("click", function (e) {
    var b = e.target.closest(".topic"); if (b) openTopic(b.getAttribute("data-id"), true);
  });
  $("closeBtn").onclick = closeDrawer; $("scrim").onclick = closeDrawer;
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && current) closeDrawer(); });
  $("search").addEventListener("input", function () { query = this.value.trim().toLowerCase(); render(); });
  document.querySelectorAll(".seg button").forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll(".seg button").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on"); filter = b.getAttribute("data-f"); render();
    };
  });
  $("nextBtn").onclick = function () {
    var n = flat.filter(function (t) { return !state.done[t.id]; })[0];
    if (n) openTopic(n.id, true); else alert("Hai completato tutto il percorso. Ottimo lavoro!");
  };

  $("exportBtn").onclick = function () {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "devsecops-progressi.json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  };
  $("importBtn").onclick = function () { $("importFile").click(); };
  $("importFile").onchange = function () {
    var f = this.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var p = JSON.parse(r.result);
        var d = {}, n = {};
        Object.keys(p.done || {}).forEach(function (k) { if (byId[k]) d[k] = true; });
        Object.keys(p.notes || {}).forEach(function (k) { if (byId[k] && typeof p.notes[k] === "string") n[k] = p.notes[k]; });
        state.done = d; state.notes = n; persist(); render();
      } catch (e) { alert("File non valido."); }
    };
    r.readAsText(f); this.value = "";
  };
  $("resetBtn").onclick = function () {
    if (confirm("Azzerare tutti i progressi e gli appunti? L'operazione non è reversibile (esporta prima se vuoi un backup).")) {
      state = { done: {}, notes: {} }; persist(); render();
    }
  };

  function applyTheme(t) { document.documentElement.setAttribute("data-theme", t); }
  var th = load(THEME_KEY) || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(th);
  $("themeBtn").onclick = function () { th = th === "dark" ? "light" : "dark"; applyTheme(th); save(THEME_KEY, th); };

  render();
  var h = location.hash.slice(1); if (h && byId[h]) openTopic(h, false);
})();
