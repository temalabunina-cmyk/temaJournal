/* Preferito "TeMA ← OJS" (v.221). Caricato dal preferito del browser mentre si è su una pagina di OJS.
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
    window.open(G + '#ojsimporta=' + encodeURIComponent(btoa(bs)), 'temaGestionale');
  } catch (e) { alert('Importazione non riuscita: ' + e.message); }
})();
