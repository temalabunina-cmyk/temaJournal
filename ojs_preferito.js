/* Preferito "TeMA ← OJS" (v.221, pannello v.223). Caricato dal preferito del browser mentre si è su una pagina di OJS.
   Legge soltanto (richieste GET con la sessione dell'utente): articolo, publication, revisori, registro attività.
   Poi apre il gestionale con i dati nell'indirizzo (#ojsimporta=...). Non modifica nulla in OJS. */
(async function () {
  var G = 'https://temalabunina-cmyk.github.io/temaJournal/';
  if (!/sharepress\.it$/.test(location.hostname)) { alert('Usa il preferito «TeMA ← OJS» da una pagina di OJS (serena.sharepress.it).'); return; }
  var b = location.pathname.match(/^\/[^\/]+/); b = b ? b[0] : '/tema';
  var m = location.href.match(/(?:workflow\/(?:index|access)|submission|submissionId=)\/?(\d{4,6})/);
  var id = m ? m[1] : prompt('Importa da OJS nel gestionale TeMA\nID dell\'articolo:');
  if (!id || !/^\d{4,6}$/.test(String(id).trim())) return; id = String(id).trim();
  var L = function (o) { return !o ? '' : typeof o === 'string' ? o : (o.en_US || o.en || o.it_IT || o[Object.keys(o)[0]] || ''); };
  var J = async function (u) { var r = await fetch(b + u, { credentials: 'include' }); if (!r.ok) throw new Error(u + ' → ' + r.status); return r.json(); };
  var T = function (e) { return (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim(); };
  var D = function (s) { var q = String(s || '').match(/(\d{2})-(\d{2})-(\d{4})/); return q ? q[3] + '-' + q[2] + '-' + q[1] : ''; };
  /* v.223: pannello visibile in OJS (avanzamento, poi pulsante per aprire il gestionale se il browser blocca la finestra) */
  var P = document.getElementById('temaOjsPanel'); if (P) P.remove();
  P = document.createElement('div'); P.id = 'temaOjsPanel';
  P.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;width:340px;background:#fff;border:2px solid #1f4e8c;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.25);padding:14px 16px;font:14px/1.4 Arial,sans-serif;color:#16202e';
  var msg = function (h) { P.innerHTML = '<div style="font-weight:bold;color:#1f4e8c;margin-bottom:6px">TeMA ← OJS · articolo ' + id + '</div>' + h + '<div style="text-align:right;margin-top:8px"><a href="#" id="temaOjsChiudi" style="color:#666;font-size:12px">chiudi</a></div>'; var c = document.getElementById('temaOjsChiudi'); if (c) c.onclick = function (ev) { ev.preventDefault(); P.remove(); }; };
  msg('Leggo i dati da OJS (solo lettura)…'); document.body.appendChild(P);
  try {
    var s = await J('/api/v1/submissions/' + id);
    var pu = (s.publications || []); pu = pu[pu.length - 1] || {};
    var p = await J('/api/v1/submissions/' + id + '/publications/' + pu.id);
    var ra = {}; (s.reviewAssignments || []).forEach(function (x) { ra[x.id] = x; });
    var rev = [];
    for (var rr of (s.reviewRounds || [])) {
      try {
        var g = await J('/$$$call$$$/grid/users/reviewer/reviewer-grid/fetch-grid?submissionId=' + id + '&stageId=' + rr.stageId + '&reviewRoundId=' + rr.id);
        var d = document.createElement('div'); d.innerHTML = g.content || '';
        d.querySelectorAll('tr').forEach(function (tr) {
          var k = (tr.id || '').match(/(\d+)$/), td = tr.querySelectorAll('td'); if (!k || td.length < 2) return;
          var a = ra[k[1]] || {};
          rev.push({ nome: T(td[0]).replace(/^Settings\s*/i, ''), stato: T(td[1]), statusId: a.statusId, round: a.round || rr.round, scadenza: a.due || '' });
        });
      } catch (e) {}
    }
    /* registro attività: decisioni dell'editor e file caricati, con la data */
    var ev = [];
    try {
      var gl = await J('/$$$call$$$/grid/event-log/submission-event-log-grid/fetch-grid?submissionId=' + id);
      var dl = document.createElement('div'); dl.innerHTML = gl.content || '';
      dl.querySelectorAll('tr').forEach(function (tr) {
        var td = tr.querySelectorAll('td'); if (td.length < 3) return;
        var data = D(T(td[0])), tx = T(td[2]); if (!data) return;
        var dec = tx.match(/editor decision \(([^)]+)\)/i), up = /^Revision ".*" was uploaded/i.test(tx);
        var rv = tx.match(/^(.+?) has (accepted|declined) the round (\d+) review/i);
        if (dec || up || rv) ev.push({ data: data, utente: T(td[1]), decisione: dec ? dec[1] : '', caricamento: up, revisore: rv ? rv[1] : '', risposta: rv ? rv[2].toLowerCase() : '', round: rv ? +rv[3] : 0 });
      });
    } catch (e) {}
    var x = { v: 2, letto: new Date().toISOString(), id: String(s.id), dataSottomissione: String(s.dateSubmitted || '').slice(0, 10),
      titolo: L(p.fullTitle) || L(p.title), sezioneId: p.sectionId,
      autori: (p.authors || []).map(function (a) { return { nome: L(a.givenName).trim(), cognome: L(a.familyName).trim(), affiliazione: L(a.affiliation).trim(), paese: a.country || '' }; }),
      abstract: L(p.abstract).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(),
      references: String(p.citationsRaw || ''), revisori: rev, eventi: ev, fase: s.stageId, stato: s.status };
    var u8 = new TextEncoder().encode(JSON.stringify(x)), bs = ''; u8.forEach(function (c) { bs += String.fromCharCode(c); });
    var url = G + '?ojs=' + Date.now() + '#ojsimporta=' + encodeURIComponent(btoa(bs)), w = null;
    try { w = window.open(url, 'temaGestionale'); } catch (e) {}
    var nd = ev.filter(function (e) { return e.decisione; }).length;
    msg('Letti: ' + rev.length + ' revisori, ' + nd + ' decisioni dell\'editor.<br>' + (w ? 'Ho aperto il gestionale. Se non vedi i dati nella scheda, usa il pulsante:' : '<b>Il browser ha bloccato l\'apertura automatica.</b> Clicca il pulsante:') +
      '<div style="margin-top:10px"><a id="temaOjsApri" href="' + url.replace(/"/g, '&quot;') + '" target="temaGestionale" style="display:inline-block;background:#1f4e8c;color:#fff;padding:8px 14px;border-radius:6px;text-decoration:none;font-weight:bold">Apri nel gestionale</a></div>');
  } catch (e) { msg('<span style="color:#b91c1c">Importazione non riuscita: ' + String(e.message).replace(/</g, '&lt;') + '</span>'); }
})();
