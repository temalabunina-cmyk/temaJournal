/* =====================================================================
   Impaginazione nel template TeMA (v.184; dalla v.193 si usa impaginaSulFile: modifiche in revisione sul file caricato)
   Dal .docx degli autori crea un nuovo .docx sul template ufficiale
   Format_TeMA_paper_2026.docx: testata compilata con i dati del file degli autori (+ ID per il DOI),
   titoli TITLE1/TITLE2 numerati, PARAGRAPH, elenchi PARAGRAPHINDENT,
   figure al massimo 15,3 cm e centrate, didascalie Caption1 sotto figure
   e tabelle, tabelle Table1/Table2 con i bordi TeMA, bibliografia,
   Image sources e Author's profile. Tutto nel browser: il file non esce dal computer.
   ===================================================================== */
(function () {
  'use strict';
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
  const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const MAXW = 5509260;                       // 15,3 cm in EMU: campo di testo del template
  const TEMPLATE = 'Format_TeMA_paper_2026.docx';
  const MESI = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  /* ---------- utilità XML ---------- */
  const parse = s => new DOMParser().parseFromString(s, 'application/xml');
  const ser = d => new XMLSerializer().serializeToString(d);
  const kids = (e, ln, ns) => [...e.childNodes].filter(c => c.nodeType === 1 && c.localName === ln && (!ns || c.namespaceURI === ns));
  const kid = (e, ln, ns) => kids(e, ln, ns)[0] || null;
  const desc = (e, ln, ns) => [...e.getElementsByTagNameNS(ns || W, ln)];
  const wv = (e, a) => e ? (e.getAttributeNS(W, a) || e.getAttribute('w:' + a) || '') : '';
  let OUT = null;                              // documento di uscita (per createElementNS)
  function el(tag, attrs, children) {
    const [pfx, ln] = tag.includes(':') ? tag.split(':') : ['w', tag];
    const ns = { w: W, wp: WP, a: A, r: R }[pfx];
    const e = OUT.createElementNS(ns, pfx + ':' + ln);
    for (const k in (attrs || {})) {
      const [ap, al] = k.includes(':') ? k.split(':') : ['w', k];
      e.setAttributeNS({ w: W, r: R }[ap] || null, ap + ':' + al, String(attrs[k]));
    }
    (children || []).forEach(c => c && e.appendChild(c));
    return e;
  }
  const txtOf = p => desc(p, 't').filter(t => !inDel(t)).map(t => t.textContent).join('') ;
  function inDel(n) { for (let a = n.parentNode; a; a = a.parentNode) if (a.namespaceURI === W && (a.localName === 'del' || a.localName === 'moveFrom')) return true; return false; }
  function paraText(p) {
    let s = '';
    const walk = n => {
      for (const c of n.childNodes) {
        if (c.nodeType !== 1) continue;
        if (c.namespaceURI === W && (c.localName === 'del' || c.localName === 'moveFrom' || c.localName === 'pPr' || c.localName === 'rPr' || c.localName === 'instrText')) continue;
        if (c.namespaceURI === W && c.localName === 't') s += c.textContent;
        else if (c.namespaceURI === W && c.localName === 'tab') s += '\t';
        else if (c.namespaceURI === W && (c.localName === 'br' || c.localName === 'cr')) s += ' ';
        else walk(c);
      }
    };
    walk(p); return s;
  }
  const hasDrawing = p => desc(p, 'drawing').length > 0 || desc(p, 'pict').length > 0 || desc(p, 'object').length > 0;
  const hasMath = p => p.getElementsByTagNameNS('http://schemas.openxmlformats.org/officeDocument/2006/math', 'oMath').length > 0;

  /* ---------- testo: maiuscole e frasi ---------- */
  const SPECIALI = [
    [/^(references?|bibliography|literature( cited)?|works cited)$/i, 'References', 'refs'],
    [/^(acknowledge?ments?|acknowledgements?)$/i, 'Acknowledgements', 'decl'],
    [/^funding( information| sources?)?$/i, 'Funding', 'decl'],
    [/^(data availability( statement)?)$/i, 'Data availability', 'decl'],
    [/^(competing interests?|conflicts? of interests?|declaration of (competing )?interests?)$/i, 'Competing interests', 'decl'],
    [/^(authors?'?’?s?'? contributions?|credit authorship contribution statement|author contributions?)$/i, "Authors' contributions", 'decl'],
    [/^(ethical approval|ethics( statement)?)$/i, 'Ethical approval', 'decl'],
    [/^(ai disclosure|declaration of (generative )?ai.*|use of ai.*)$/i, 'AI disclosure', 'decl'],
    [/^image sources?$/i, 'Image sources', 'img'],
    [/^(authors?'?’?s?'? profiles?|about the authors?|authors? biograph(y|ies)|biographical notes?)$/i, "Author's profile", 'prof'],
    [/^(appendix|appendices)\b.*$/i, null, 'app']
  ];
  function speciale(t) { const c = t.replace(/^[\d.\s]+/, '').replace(/[:.]\s*$/, '').trim(); for (const [re, nome, k] of SPECIALI) if (re.test(c)) return { nome: nome || c, k }; return null; }
  function sentenceCase(t) {
    const LU = window.__temaLuoghi;   // elenco città/nazioni del revisore, se presente
    const nl = w => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    return t.replace(/[\p{L}][\p{L}’']*/gu, (w, i) => {
      if (i === 0 || t.slice(0, i).trim() === '') return w;
      if (w === 'A') return 'a';                                         // articolo "A" (anche dopo i due punti)
      if (!/^\p{Lu}[\p{Ll}’']+$/u.test(w)) return w;                 // sigle e maiuscole miste
      if (LU && LU.has(nl(w))) return w;
      return w.charAt(0).toLowerCase() + w.slice(1);
    });
  }
  function ordinale(n) { return (n % 10 === 1 && n !== 11) ? 'st' : (n % 10 === 2 && n !== 12) ? 'nd' : (n % 10 === 3 && n !== 13) ? 'rd' : 'th'; }
  function dataParti(iso) {
    const d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return null;
    return { g: d.getDate(), m: MESI[d.getMonth()], y: d.getFullYear() };
  }
  function nomeAPA(full) {                       // "Mario Rossi" → "Rossi, M."; "Rossi M." resta
    const t = full.replace(/\s+/g, ' ').trim(); if (!t) return '';
    if (/,/.test(t)) return t;
    const p = t.split(' '); if (p.length === 1) return t;
    const cog = p.pop(); const iniz = p.map(x => x.split('-').map(y => y.charAt(0).toUpperCase() + '.').join('-')).join(' ');
    return cog + ', ' + iniz.replace(/\. /g, '.');
  }

  /* ---------- run e paragrafi di uscita ---------- */
  const TAHOMA = () => el('rFonts', { ascii: 'Tahoma', hAnsi: 'Tahoma', cs: 'Tahoma' });
  function run(t, o) {
    o = o || {};
    const rPr = el('rPr');
    if (o.tahoma) rPr.appendChild(TAHOMA());
    if (o.b) rPr.appendChild(el('b'));
    if (o.i) rPr.appendChild(el('i'));
    if (o.sz) { rPr.appendChild(el('sz', { val: o.sz })); rPr.appendChild(el('szCs', { val: o.sz })); }
    if (o.hl) rPr.appendChild(el('highlight', { val: 'yellow' }));
    if (o.sup) rPr.appendChild(el('vertAlign', { val: 'superscript' }));
    const r = el('r', {}, rPr.childNodes.length ? [rPr] : []);
    String(t).split('\t').forEach((pz, i) => {
      if (i) r.appendChild(el('tab'));
      if (pz) { const te = el('t', {}); te.setAttribute('xml:space', 'preserve'); te.textContent = pz; r.appendChild(te); }
    });
    return r;
  }
  function para(style, runs, extraPPr) {
    const pPr = el('pPr', {}, [style ? el('pStyle', { val: style }) : null].concat(extraPPr || []));
    return el('p', {}, [pPr].concat(runs || []));
  }
  const pRef = runs => para(null, runs, [el('spacing', { after: '160', line: '240', lineRule: 'auto' }), el('jc', { val: 'both' })]);

  /* ---------- pulizia dei run dell'autore ---------- */
  const RPR_TENUTI = ['b', 'bCs', 'i', 'iCs', 'u', 'strike', 'dstrike', 'vertAlign', 'smallCaps', 'caps'];
  function pulisciRun(r, piccolo) {
    const rPr = kid(r, 'rPr', W);
    let nuovo = null;
    if (rPr) {
      nuovo = OUT.importNode(rPr, true);
      [...nuovo.childNodes].forEach(c => {
        if (c.nodeType !== 1) return;
        if (c.localName === 'rStyle') { const v = wv(c, 'val'); if (!/footnote|nota|Rimandonota/i.test(v)) nuovo.removeChild(c); else c.setAttributeNS(W, 'w:val', 'Rimandonotaapidipagina'); return; }
        if (!RPR_TENUTI.includes(c.localName)) nuovo.removeChild(c);
        else if (c.localName === 'u' && /hyperlink|collegamento/i.test(wv(rPr.getElementsByTagNameNS(W, 'rStyle')[0], 'val'))) nuovo.removeChild(c);
      });
    }
    if (piccolo) {
      if (!nuovo) nuovo = el('rPr');
      nuovo.appendChild(TAHOMA()); nuovo.appendChild(el('sz', { val: '16' })); nuovo.appendChild(el('szCs', { val: '16' }));
    }
    if (nuovo) ordina(nuovo, ORDINE_RPR);
    const out = el('r');
    if (nuovo && nuovo.childNodes.length) out.appendChild(nuovo);
    [...r.childNodes].forEach(c => {
      if (c.nodeType !== 1 || (c.namespaceURI === W && c.localName === 'rPr')) return;
      if (c.namespaceURI === W && c.localName === 'br' && wv(c, 'type') === 'page') return;   // niente interruzioni di pagina
      if (c.namespaceURI === W && (c.localName === 'lastRenderedPageBreak')) return;
      out.appendChild(OUT.importNode(c, true));
    });
    return out;
  }
  // ordine degli elementi richiesto dallo schema di Word (altrimenti Word può dire che il file è danneggiato)
  const ORDINE_RPR = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
  const ORDINE_TCPR = ['cnfStyle', 'tcW', 'gridSpan', 'hMerge', 'vMerge', 'tcBorders', 'shd', 'noWrap', 'tcMar', 'textDirection', 'tcFitText', 'vAlign', 'hideMark'];
  const ORDINE_TRPR = ['cnfStyle', 'divId', 'gridBefore', 'gridAfter', 'wBefore', 'wAfter', 'cantSplit', 'trHeight', 'tblHeader', 'tblCellSpacing', 'jc', 'hidden'];
  const ORDINE_TBLPR = ['tblStyle', 'tblpPr', 'tblOverlap', 'bidiVisual', 'tblStyleRowBandSize', 'tblStyleColBandSize', 'tblW', 'jc', 'tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription'];
  function ordina(e, ordine) {
    const figli = [...e.childNodes].filter(c => c.nodeType === 1);
    const pos = c => { const k = ordine.indexOf(c.localName); return k < 0 ? 999 : k; };
    const visti = {};
    figli.sort((a, b) => pos(a) - pos(b)).forEach(c => { if (visti[c.localName] && c.localName !== 'rPrChange') { e.removeChild(c); return; } visti[c.localName] = 1; e.appendChild(c); });
  }
  /* contenuto di un paragrafo dell'autore → elenco di nodi puliti */
  function contenuto(p, piccolo) {
    const out = [];
    const walk = n => {
      for (const c of n.childNodes) {
        if (c.nodeType !== 1) continue;
        const ln = c.localName, isW = c.namespaceURI === W;
        if (isW && ln === 'pPr') continue;
        if (isW && (ln === 'del' || ln === 'moveFrom' || ln === 'proofErr' || ln === 'bookmarkStart' || ln === 'bookmarkEnd' || ln === 'permStart' || ln === 'permEnd' || ln === 'commentRangeStart' || ln === 'commentRangeEnd')) continue;
        if (isW && ln === 'r') { if (desc(c, 'commentReference').length) continue; out.push(pulisciRun(c, piccolo)); continue; }
        if (isW && (ln === 'hyperlink' || ln === 'ins' || ln === 'moveTo' || ln === 'smartTag' || ln === 'customXml' || ln === 'sdt' || ln === 'sdtContent' || ln === 'fldSimple' || ln === 'dir' || ln === 'bdo')) { walk(c); continue; }
        if (isW && ln === 'sdtPr') continue;
        out.push(OUT.importNode(c, true));            // formule (m:oMath) e altro: invariati
      }
    };
    walk(p); return out;
  }
  function togliPrefisso(nodi, quanti) {             // toglie i primi `quanti` caratteri di testo
    let rest = quanti;
    for (const n of nodi) {
      if (rest <= 0) break;
      for (const t of [...n.getElementsByTagNameNS(W, 't')]) {
        if (rest <= 0) break;
        const s = t.textContent;
        if (s.length <= rest) { rest -= s.length; t.textContent = ''; } else { t.textContent = s.slice(rest); rest = 0; }
        t.setAttribute('xml:space', 'preserve');
      }
    }
  }
  function finale(nodi, ch) {                         // sostituisce la punteggiatura finale con ch
    const ts = nodi.flatMap(n => [...n.getElementsByTagNameNS(W, 't')]).filter(t => t.textContent.trim());
    const t = ts[ts.length - 1]; if (!t) return;
    t.textContent = t.textContent.replace(/[\s;:,.]*$/, '') + ch;
  }

  /* ---------- immagini ---------- */
  function sistemaDisegno(dr) {
    let inline = kid(dr, 'inline', WP);
    const anchor = kid(dr, 'anchor', WP);
    if (!inline && anchor) {                           // immagine flottante → in linea
      inline = OUT.createElementNS(WP, 'wp:inline');
      ['distT', 'distB', 'distL', 'distR'].forEach(a => inline.setAttribute(a, '0'));
      ['extent', 'docPr', 'cNvGraphicFramePr'].forEach(n => { const x = kid(anchor, n, WP); if (x) inline.appendChild(x.cloneNode(true)); });
      const ee = OUT.createElementNS(WP, 'wp:effectExtent'); ['l', 't', 'r', 'b'].forEach(a => ee.setAttribute(a, '0'));
      const ext = kid(inline, 'extent', WP); if (ext) ext.after(ee); else inline.appendChild(ee);
      const g = kid(anchor, 'graphic', A); if (g) inline.appendChild(g.cloneNode(true));
      dr.replaceChild(inline, anchor);
    }
    if (!inline) return null;
    const ext = kid(inline, 'extent', WP); if (!ext) return null;
    let cx = +ext.getAttribute('cx'), cy = +ext.getAttribute('cy');
    const ee = kid(inline, 'effectExtent', WP); if (ee) ['l', 't', 'r', 'b'].forEach(a => ee.setAttribute(a, '0'));
    if (cx > MAXW) {
      const k = MAXW / cx; cx = MAXW; cy = Math.round(cy * k);
      ext.setAttribute('cx', cx); ext.setAttribute('cy', cy);
      desc(inline, 'ext', A).forEach(x => { if (x.parentNode && x.parentNode.localName === 'xfrm') { x.setAttribute('cx', cx); x.setAttribute('cy', cy); } });
      return { cx, cy, ridotta: true };
    }
    return { cx, cy, ridotta: false };
  }

  /* ---------- tabelle ---------- */
  function bordi(tag, attrs) { return el(tag, Object.assign({ val: 'single', sz: '4', space: '0', color: '0D0D0D' }, attrs || {})); }
  const nessuno = tag => el(tag, { val: 'nil' });
  function tabellaDati(tbl, nota) {
    const t = OUT.importNode(tbl, true);
    const righe = kids(t, 'tr', W);
    const soloImmagini = righe.length <= 2 && desc(t, 'drawing').length > 0;
    // v.190: tabella di una sola riga usata per le formule (formula + numero) → niente bordi, tutto centrato
    const formula = !soloImmagini && righe.length === 1;
    let tblPr = kid(t, 'tblPr', W); if (!tblPr) { tblPr = el('tblPr'); t.insertBefore(tblPr, t.firstChild); }
    ['tblStyle', 'tblW', 'jc', 'tblBorders', 'tblLayout', 'tblInd', 'shd', 'tblpPr', 'tblOverlap'].forEach(n => { const x = kid(tblPr, n, W); if (x) tblPr.removeChild(x); });
    const prima = tblPr.firstChild;
    [el('tblW', { w: '5000', type: 'pct' }), el('jc', { val: 'center' }),
     el('tblBorders', {}, ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => el(b, { val: 'none', sz: '0', space: '0', color: 'auto' }))),
     el('tblLayout', { type: soloImmagini ? 'autofit' : 'fixed' })].forEach(x => tblPr.insertBefore(x, prima));
    ordina(tblPr, ORDINE_TBLPR);
    // colonne: larghezze in proporzione al 100%
    const grid = kid(t, 'tblGrid', W);
    if (grid) { const cols = kids(grid, 'gridCol', W); const tot = cols.reduce((s, c) => s + (+wv(c, 'w') || 0), 0) || 1; cols.forEach(c => c.setAttributeNS(W, 'w:w', Math.round((+wv(c, 'w') || 0) / tot * 8676))); }
    righe.forEach((tr, ri) => {
      let trPr = kid(tr, 'trPr', W);
      if (!soloImmagini && !formula) {
        if (!trPr) { trPr = el('trPr'); tr.insertBefore(trPr, tr.firstChild); }
        [...trPr.childNodes].filter(c => c.localName === 'trHeight').forEach(c => trPr.removeChild(c));
        trPr.appendChild(el('trHeight', { val: '340', hRule: 'atLeast' }));
        ordina(trPr, ORDINE_TRPR);
      }
      kids(tr, 'tc', W).forEach((tc, ci) => {
        let tcPr = kid(tc, 'tcPr', W); if (!tcPr) { tcPr = el('tcPr'); tc.insertBefore(tcPr, tc.firstChild); }
        ['tcBorders', 'shd', 'vAlign'].forEach(n => { const x = kid(tcPr, n, W); if (x) tcPr.removeChild(x); });
        const tcW = kid(tcPr, 'tcW', W); if (tcW && wv(tcW, 'type') === 'dxa' && grid) { /* lasciata: la griglia comanda */ }
        if (formula) {
          tcPr.appendChild(el('tcBorders', {}, ['top', 'left', 'bottom', 'right'].map(nessuno)));
          tcPr.appendChild(el('vAlign', { val: 'center' }));
        } else if (!soloImmagini) {
          const b = el('tcBorders', {}, ri === 0
            ? [nessuno('top'), nessuno('left'), bordi('bottom'), nessuno('right')]
            : ri === righe.length - 1 ? [bordi('top'), nessuno('left'), bordi('bottom'), nessuno('right')]
              : [bordi('top'), nessuno('left'), nessuno('bottom'), nessuno('right')]);
          tcPr.appendChild(b); tcPr.appendChild(el('vAlign', { val: 'center' }));
        }
        ordina(tcPr, ORDINE_TCPR);
        kids(tc, 'p', W).forEach(p => {
          const nuovo = para(soloImmagini || formula ? null : (ri === 0 ? 'Table1' : 'Table2'), contenuto(p, false).map(n => {
            if (!soloImmagini && !formula && n.localName === 'r') { const rp = kid(n, 'rPr', W); if (rp && ri === 0) [...rp.childNodes].filter(x => x.localName === 'b' && wv(x, 'val') === '0').forEach(x => rp.removeChild(x)); }
            return n;
          }), (formula ? [el('spacing', { before: '120', after: '120' })] : []).concat([el('jc', { val: soloImmagini || formula ? 'center' : (ci === 0 ? 'left' : 'center') })]));   // v.186: intestazione centrata come le righe dei dati
          if (soloImmagini) desc(nuovo, 'drawing').forEach(d => sistemaDisegno(d));
          tc.replaceChild(nuovo, p);
        });
        desc(tc, 'numPr').forEach(n => n.parentNode.removeChild(n));
      });
    });
    return t;
  }

  /* ---------- parti del pacchetto (immagini, grafici, oggetti) ---------- */
  async function copiaParti(zA, zT, nodi, stato) {
    const relsA = stato.relsA, relsT = stato.relsT;
    const ctA = stato.ctA, ctT = stato.ctT;
    const nuovoId = () => 'rIdTeMA' + (++stato.rid);
    const giaCopiate = {};
    async function copiaParte(pathA) {                 // path assoluto nel pacchetto A, es. word/media/image1.png
      if (giaCopiate[pathA]) return giaCopiate[pathA];
      const f = zA.file(pathA); if (!f) return null;
      const base = pathA.split('/').pop(), dir = pathA.slice(0, pathA.length - base.length);
      let pathT = dir + 'tema_' + base, k = 1; while (zT.file(pathT)) pathT = dir + 'tema' + (k++) + '_' + base;
      giaCopiate[pathA] = pathT;
      const relsPath = dir + '_rels/' + base + '.rels';
      if (/\.xml$/i.test(base) && zA.file(relsPath)) {          // parte con relazioni proprie (grafici)
        const rx = parse(await zA.file(relsPath).async('string'));
        for (const rel of [...rx.getElementsByTagNameNS(PR, 'Relationship')]) {
          if (rel.getAttribute('TargetMode') === 'External') continue;
          const tgt = risolvi(dir, rel.getAttribute('Target'));
          const nt = await copiaParte(tgt); if (nt) rel.setAttribute('Target', relativo(dir, nt));
        }
        zT.file(dir + '_rels/' + pathT.split('/').pop() + '.rels', ser(rx));
      }
      zT.file(pathT, await f.async('uint8array'));
      const ov = [...ctA.getElementsByTagNameNS(CT, 'Override')].find(o => o.getAttribute('PartName') === '/' + pathA);
      if (ov) { const o = ctT.createElementNS(CT, 'Override'); o.setAttribute('PartName', '/' + pathT); o.setAttribute('ContentType', ov.getAttribute('ContentType')); ctT.documentElement.appendChild(o); }
      else {
        const ext = base.split('.').pop().toLowerCase();
        if (![...ctT.getElementsByTagNameNS(CT, 'Default')].some(d => d.getAttribute('Extension').toLowerCase() === ext)) {
          const def = [...ctA.getElementsByTagNameNS(CT, 'Default')].find(d => d.getAttribute('Extension').toLowerCase() === ext);
          const d = ctT.createElementNS(CT, 'Default'); d.setAttribute('Extension', ext); d.setAttribute('ContentType', def ? def.getAttribute('ContentType') : ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', emf: 'image/x-emf', wmf: 'image/x-wmf', tif: 'image/tiff', tiff: 'image/tiff', svg: 'image/svg+xml', bin: 'application/vnd.openxmlformats-officedocument.oleObject', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }[ext] || 'application/octet-stream'));
          ctT.documentElement.appendChild(d);
        }
      }
      return pathT;
    }
    const mappa = {};
    for (const n of nodi) {
      const attrs = [];
      const scan = e => { for (const a of [...(e.attributes || [])]) if (a.namespaceURI === R) attrs.push([e, a]); for (const c of e.childNodes) if (c.nodeType === 1) scan(c); };
      scan(n);
      for (const [e, a] of attrs) {
        const vecchio = a.value;
        if (!mappa[vecchio]) {
          const rel = relsA[vecchio]; if (!rel) continue;
          let target = rel.target, ext = rel.external;
          if (!ext) { const nt = await copiaParte(risolvi('word/', target)); if (!nt) continue; target = relativo('word/', nt); }
          const id = nuovoId();
          const r = relsT.createElementNS(PR, 'Relationship');
          r.setAttribute('Id', id); r.setAttribute('Type', rel.type); r.setAttribute('Target', target);
          if (ext) r.setAttribute('TargetMode', 'External');
          relsT.documentElement.appendChild(r); mappa[vecchio] = id;
        }
        e.setAttributeNS(R, a.name, mappa[vecchio]);
      }
    }
  }
  function risolvi(dir, target) {
    if (target.startsWith('/')) return target.slice(1);
    const parts = (dir + target).split('/'), out = [];
    for (const p of parts) { if (p === '..') out.pop(); else if (p !== '.' && p !== '') out.push(p); }
    return out.join('/');
  }
  function relativo(dir, path) { return path.startsWith(dir) ? path.slice(dir.length) : '/' + path; }

  /* ---------- analisi del documento dell'autore ---------- */
  function stiliAutore(stylesXml) {
    const m = {};
    if (!stylesXml) return m;
    const d = parse(stylesXml);
    for (const s of [...d.getElementsByTagNameNS(W, 'style')]) {
      const id = wv(s, 'styleId'), nome = (wv(kid(s, 'name', W), 'val') || '').toLowerCase();
      const ol = s.getElementsByTagNameNS(W, 'outlineLvl')[0];
      const numPr = s.getElementsByTagNameNS(W, 'numPr')[0];
      m[id] = { nome, ol: ol ? +wv(ol, 'val') : null, basedOn: wv(kid(s, 'basedOn', W), 'val'), lista: !!numPr };
    }
    return m;
  }
  function infoStile(stili, id) {
    let s = stili[id], nome = s ? s.nome : (id || '').toLowerCase(), ol = s ? s.ol : null, lista = s ? s.lista : false, g = 0;
    while (s && ol == null && s.basedOn && g++ < 6) { s = stili[s.basedOn]; if (s && s.ol != null) ol = s.ol; }
    return { nome, ol, lista };
  }
  function tipoLista(numXml) {                       // numId → elenco puntato o numerato
    const out = {};
    if (!numXml) return out;
    const d = parse(numXml), abs = {};
    for (const a of [...d.getElementsByTagNameNS(W, 'abstractNum')]) {
      const lvl = a.getElementsByTagNameNS(W, 'lvl')[0]; abs[wv(a, 'abstractNumId')] = lvl ? wv(lvl.getElementsByTagNameNS(W, 'numFmt')[0], 'val') : 'bullet';
    }
    for (const n of [...d.getElementsByTagNameNS(W, 'num')]) out[wv(n, 'numId')] = abs[wv(kid(n, 'abstractNumId', W), 'val')] || 'bullet';
    return out;
  }
  function tuttoGrassetto(p) {
    const rs = desc(p, 'r').filter(r => desc(r, 't').some(t => t.textContent.trim()));
    if (!rs.length) return false;
    return rs.every(r => { const rp = kid(r, 'rPr', W); const b = rp && kid(rp, 'b', W); return b && !/^(0|false)$/.test(wv(b, 'val')); });
  }
  function livelloTitolo(p, stili, testo) {
    const pPr = kid(p, 'pPr', W);
    const st = infoStile(stili, wv(pPr && kid(pPr, 'pStyle', W), 'val'));
    const t = testo.trim();
    if (!t || t.length > 200) return 0;
    if (/^(title|titolo)$/.test(st.nome)) return -1;
    if (/^(subtitle|sottotitolo)$/.test(st.nome)) return -2;
    let m = st.nome.match(/^(?:heading|titolo|title)\s*(\d)/);
    if (m) return +m[1];
    if (/^title ?1$|^title1$/.test(st.nome)) return 1;
    if (/^title ?2$/.test(st.nome)) return 2;
    const ol = pPr && kid(pPr, 'outlineLvl', W);
    if (ol && +wv(ol, 'val') < 9) return +wv(ol, 'val') + 1;
    if (st.ol != null && st.ol < 9) return st.ol + 1;
    if (t.length < 120 && !/[.;:]$/.test(t) && tuttoGrassetto(p)) {
      if (/^\d+\.\d+\.\d+\.?\s/.test(t)) return 3;
      if (/^\d+\.\d+\.?\s/.test(t)) return 2;
      if (/^\d+\.?\s+\S/.test(t)) return 1;
      if (speciale(t) || /^(introduction|conclusions?|discussion|results|methods?|methodology|materials and methods|literature review|background|case stud(y|ies)|study area)$/i.test(t)) return 1;
      return 3;
    }
    return 0;
  }
  const RE_DID = /^\s*(fig(?:ure)?s?\.?|tab(?:le)?s?\.?)\s*(\d+)\s*[.:\-–—|]?\s*/i;

  /* ---------- funzione principale ---------- */
  /* ---------- dati della testata letti dal file degli autori (v.192) ---------- */
  const MESI_EN = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
  function dataDaTesto(t) {
    let m = t.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s*,?\s+(\d{4})/) ; let g, me, y;
    if (m && MESI_EN[m[2].toLowerCase()] != null) { g = +m[1]; me = MESI_EN[m[2].toLowerCase()]; y = +m[3]; }
    else { m = t.match(/([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s+(\d{4})/); if (m && MESI_EN[m[1].toLowerCase()] != null) { g = +m[2]; me = MESI_EN[m[1].toLowerCase()]; y = +m[3]; } }
    if (!y) { m = t.match(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/); if (m) { g = +m[1]; me = +m[2] - 1; y = +m[3]; } }
    if (!y || g < 1 || g > 31) return '';
    return y + '-' + String(me + 1).padStart(2, '0') + '-' + String(g).padStart(2, '0');
  }
  function testoSenzaApici(p) {                     // testo del paragrafo senza i run in apice (lettere/numeri di affiliazione)
    let s = '';
    desc(p, 'r').forEach(r => {
      if (r.parentNode && (r.parentNode.localName === 'del' || r.parentNode.localName === 'moveFrom')) return;
      const rp = kid(r, 'rPr', W), va = rp && kid(rp, 'vertAlign', W);
      if (va && wv(va, 'val') === 'superscript') { s += ' '; return; }
      for (const c of r.childNodes) { if (c.localName === 't') s += c.textContent; else if (c.localName === 'tab') s += ' '; }
    });
    return s.replace(/\s+/g, ' ').trim();
  }
  const RE_AFF = /universit|department|dipartiment|institut|school|faculty|facolt|politecnic|college|cent(?:er|re)|laborator|academy|ministry|agency|council|research|foundation|hospital|\bCNR\b|\bInc\b|\bLtd\b/i;
  function sembraNomi(t) {
    if (/\d{3,}|@|https?:|universit|department|institut|abstract|keywords?/i.test(t) || t.length > 400) return false;
    const pz = t.split(/\s*(?:,|;|&|\band\b|\be\b)\s*/).map(x => x.trim()).filter(Boolean);
    return pz.length > 0 && pz.every(x => { const w = x.split(' '); return w.length >= 2 && w.length <= 5 && w.every(y => /^[A-ZÀ-ÝĀ-ſ][\p{L}'’.\-]*$/u.test(y) || /^(de|da|di|del|della|van|von|der|la|le|dos|du|el|al|bin)$/i.test(y)); });
  }
  function pulisciNome(n) { return n.replace(/[\d*†‡§¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, '').replace(/\s+[a-z]$/, '').replace(/\s+/g, ' ').trim(); }
  function datiDalFile(righe) {
    const r = { autori: [], affiliazioni: [], email: [], orcid: [], ricevuto: '', accettato: '', usate: new Set() };
    let ultima = -1;
    righe.forEach(x => {
      const grezzo = x.t, t = x.e ? testoSenzaApici(x.e) : grezzo, stile = (x.stile || '').toLowerCase();
      if (/^received\b/i.test(t) || /\baccepted\b/i.test(t) && /\b(19|20)\d\d\b/.test(t)) {
        const mr = t.match(/received[:\s]+([^,;]+?\d{4})/i), ma = t.match(/accepted[:\s]+([^,;]+?\d{4})/i);
        if (mr) r.ricevuto = dataDaTesto(mr[1]) || r.ricevuto; if (ma) r.accettato = dataDaTesto(ma[1]) || r.accettato;
        r.usate.add(grezzo); return;
      }
      if (/corresponding author/i.test(t) && !/@/.test(t)) { r.usate.add(grezzo); return; }
      const mv = t.match(/^TeMA\s+(\d{1,2})\s*\((\d{4})\)/); if (mv) { r.numero = mv[1]; r.anno = +mv[2]; r.usate.add(grezzo); return; }
      const md = t.match(/10\.609[23]\/1970-9870\/(\d{4,6})/); if (md) { r.id = md[1]; r.usate.add(grezzo); return; }
      const em = t.match(/[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+/g), oc = t.match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/g);
      if ((em || oc) && t.replace(/e-?mail|orcid|https?:\/\/orcid\.org\/|[\w.+\-]+@[\w\-]+(?:\.[\w\-]+)+|\d{4}-\d{4}-\d{4}-\d{3}[\dX]|[:;,()\s*]/gi, '').length < 3) {
        const k = Math.max(ultima, 0);
        if (em) r.email[k] = r.email[k] || em[0].toLowerCase();
        if (oc) r.orcid[k] = r.orcid[k] || oc[0];
        r.usate.add(grezzo); return;
      }
      if (!r.autori.length && (/author ?name/.test(stile) || (!x.inTab && sembraNomi(pulisciNome(t))))) {
        r.autori = t.split(/\s*(?:,|;|&|\band\b)\s*/).map(pulisciNome).filter(n => n.split(' ').length >= 2);
        r.usate.add(grezzo); return;
      }
      if (/affiliation/.test(stile) || (!x.inTab && r.autori.length && RE_AFF.test(t))) {
        let a = t.replace(/^\s*(?:[a-z]|\d+|[*†‡§])[\s.)]+(?=[A-Z])/, '').replace(/\s*(?:e-?mail|orcid)\b.*$/i, '').replace(/[,;\s]+$/, '').trim();
        if (em) { const k = r.affiliazioni.length; r.email[k] = em[0].toLowerCase(); }
        if (oc) { const k = r.affiliazioni.length; r.orcid[k] = oc[0]; }
        if (a.length > 3) { r.affiliazioni.push(a); ultima = r.affiliazioni.length - 1; }
        r.usate.add(grezzo); return;
      }
    });
    return r;
  }

  async function impagina(bufAutore, meta, templateBuf) {
    const note = [];
    const nota = (kind, text, ctx) => note.push({ sec: 'Impaginazione nel template', kind, text, ctx });
    const zA = await JSZip.loadAsync(bufAutore);
    const zT = await JSZip.loadAsync(templateBuf);
    const docA = parse(await zA.file('word/document.xml').async('string'));
    OUT = parse(await zT.file('word/document.xml').async('string'));
    const stili = stiliAutore(zA.file('word/styles.xml') ? await zA.file('word/styles.xml').async('string') : '');
    const liste = tipoLista(zA.file('word/numbering.xml') ? await zA.file('word/numbering.xml').async('string') : '');
    const relsAdoc = parse(zA.file('word/_rels/document.xml.rels') ? await zA.file('word/_rels/document.xml.rels').async('string') : '<Relationships xmlns="' + PR + '"/>');
    const relsA = {};
    [...relsAdoc.getElementsByTagNameNS(PR, 'Relationship')].forEach(r => relsA[r.getAttribute('Id')] = { type: r.getAttribute('Type'), target: r.getAttribute('Target'), external: r.getAttribute('TargetMode') === 'External' });
    const relsT = parse(await zT.file('word/_rels/document.xml.rels').async('string'));
    const ctA = parse(await zA.file('[Content_Types].xml').async('string'));
    const ctT = parse(await zT.file('[Content_Types].xml').async('string'));

    /* elementi del corpo dell'autore, con i contenitori aperti */
    const bodyA = docA.getElementsByTagNameNS(W, 'body')[0];
    const elem = [];
    const apri = n => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; if (c.namespaceURI === W && (c.localName === 'sdt')) { const sc = kid(c, 'sdtContent', W); if (sc) apri(sc); continue; } if (c.namespaceURI === W && (c.localName === 'p' || c.localName === 'tbl')) elem.push(c); } };
    apri(bodyA);
    const info = elem.map(e => {
      if (e.localName === 'tbl') return { e, tipo: 'tbl', testo: paraText(e).trim() };
      const testo = paraText(e);
      const pPr = kid(e, 'pPr', W);
      const numPr = pPr && kid(pPr, 'numPr', W);
      const st = infoStile(stili, wv(pPr && kid(pPr, 'pStyle', W), 'val'));
      return { e, tipo: 'p', testo, t: testo.trim(), liv: livelloTitolo(e, stili, testo), img: hasDrawing(e), math: hasMath(e), numId: numPr ? wv(kid(numPr, 'numId', W), 'val') : (st.lista ? 'stile' : null), stile: st.nome };
    });

    /* --- frontespizio: tutto prima del primo titolo di primo livello del testo --- */
    let inizio = info.findIndex(x => x.tipo === 'p' && x.liv === 1 && !/^(abstract|keywords?|key words)\b/i.test(x.t));
    if (inizio < 0) inizio = info.findIndex(x => x.tipo === 'p' && x.liv > 0 && !/^(abstract|keywords?|key words)\b/i.test(x.t));
    if (inizio < 0) { inizio = 0; nota('warn', 'Non trovo il primo titolo del testo (es. "1. Introduction"): tutto il documento è stato trattato come corpo del testo.'); }
    // anche i paragrafi dentro le tabelle (file già nel vecchio template, testata in tabella)
    const fronte = [];
    info.slice(0, inizio).forEach(x => {
      if (x.tipo === 'p') { if (x.t || x.img) fronte.push(x); return; }
      desc(x.e, 'p').forEach(p => { const t = paraText(p).trim(); if (!t) return; const pPr = kid(p, 'pPr', W); const st = infoStile(stili, wv(pPr && kid(pPr, 'pStyle', W), 'val')); fronte.push({ tipo: 'p', e: p, t, liv: /paper ?title/.test(st.nome) ? -1 : 0, stile: st.nome, inTab: true }); });
    });
    let titoloDoc = '', abstract = [], keywords = '', avanzi = [], modo = '';
    const infoFronte = [];
    fronte.forEach((x, i) => {
      const t = x.t;
      const mk = t.match(/^(?:keywords?|key words|index terms)\s*[:.\-–—]?\s*(.*)$/i);
      const ma = t.match(/^abstract\s*[:.\-–—]?\s*(.*)$/i);
      if (mk) { keywords = mk[1]; modo = 'kw'; return; }
      if (ma) { if (ma[1]) abstract.push(ma[1]); modo = 'abs'; return; }
      if (modo === 'kw' && !keywords) { keywords = t; return; }
      if (modo === 'abs') { if (/^how to cite/i.test(t)) { modo = 'fine'; return; } abstract.push(t); return; }
      if (modo === 'fine') return;
      if (!titoloDoc && (x.liv === -1 || (i === 0 && !x.inTab)) && !x.img) { titoloDoc = t; return; }
      infoFronte.push(x);
      if (x.inTab) return;                      // righe della vecchia testata: sostituite dalla nuova
      avanzi.push(t);
    });
    /* v.192: autori, affiliazioni, e-mail, ORCID e date presi dal file (non più dalle schede del gestionale) */
    const daFile = datiDalFile(infoFronte);
    meta = Object.assign({}, meta);
    ['autori', 'affiliazioni', 'email', 'orcid'].forEach(k => { if (!(meta[k] || []).length && daFile[k].length) meta[k] = daFile[k]; });
    ['ricevuto', 'accettato', 'numero', 'anno', 'id'].forEach(k => { if (!meta[k] && daFile[k]) meta[k] = daFile[k]; });
    avanzi = avanzi.filter(t => !daFile.usate.has(t));
    if (daFile.autori.length) nota('fix', 'Dal file: ' + daFile.autori.length + (daFile.autori.length === 1 ? ' autore' : ' autori') + (daFile.affiliazioni.length ? ', ' + daFile.affiliazioni.length + (daFile.affiliazioni.length === 1 ? ' affiliazione' : ' affiliazioni') : '') + (daFile.email.filter(Boolean).length ? ', e-mail' : '') + (daFile.orcid.filter(Boolean).length ? ', ORCID' : '') + ' — controllare lettere e corrispondente nella testata', daFile.autori.join(', '));
    if (avanzi.length) nota('warn', 'Righe del frontespizio non usate (note, ringraziamenti…): controllarle e, se servono, copiarle a mano', avanzi.join(' · ').slice(0, 400));

    /* --- corpo --- */
    const blocchi = { main: [], decl: [], refs: [], img: [], prof: [] };
    let dove = 'main', n1 = 0, n2 = 0, gruppoLista = [], fonti = [], immagini = 0, ridotte = 0, numLista = {};
    const chiudiLista = () => { if (gruppoLista.length) { gruppoLista.forEach((nodi, i) => finale(nodi, i === gruppoLista.length - 1 ? '.' : ';')); gruppoLista = []; } };
    const corpo = info.slice(inizio);
    let didInSospeso = null;
    const emetti = nodo => { (Array.isArray(nodo) ? nodo : [nodo]).forEach(n => blocchi[dove].push(n)); };
    const prossimo = i => { for (let j = i + 1; j < corpo.length; j++) { const y = corpo[j]; if (y.tipo === 'tbl' || y.img || y.t) return y; } return null; };
    function didascalia(x) {
      const m = x.t.match(RE_DID); const tipo = /^t/i.test(m[1]) ? 'Tab' : 'Fig';
      let resto = x.t.slice(m[0].length).trim();
      const ms = resto.match(/[.;,]?\s*\(?(?:source|sources|fonte|data source)s?\s*[:.]\s*([^)]*)\)?\.?\s*$/i) || resto.match(/[.;,]\s*(authors?['’]? (?:own )?elaborations?(?: based on [^.]*)?|elaborated by the authors?[^.]*|own elaboration[^.]*)\.?\s*$/i);
      if (ms) { fonti.push({ tipo, num: +m[2], testo: ms[1].trim().replace(/\.$/, '') }); resto = resto.slice(0, resto.length - ms[0].length).trim(); }
      resto = resto.replace(/\.\s*$/, '');
      // v.185: dopo la didascalia un a capo nello stesso stile (regola del format TeMA)
      // v.186: giustificata (su una sola riga resta allineata a sinistra, su più righe si giustifica)
      return [para('Caption1', [run(tipo + '.' + m[2] + ' ' + resto)], [el('jc', { val: 'both' })]), para('Caption1', [])];
    }
    corpo.forEach((x, i) => {
      if (x.tipo === 'tbl') {
        chiudiLista();
        emetti(tabellaDati(x.e));
        if (didInSospeso && didInSospeso.tipo === 'Tab') { emetti(didInSospeso.p); didInSospeso = null; }
        return;
      }
      if (!x.t && !x.img && !x.math) return;                       // paragrafi vuoti
      if (x.liv > 0 || x.liv === -1) {                              // titoli
        chiudiLista();
        const sp = speciale(x.t);
        if (sp && sp.k !== 'app') {
          dove = sp.k === 'refs' ? 'refs' : sp.k === 'img' ? 'img' : sp.k === 'prof' ? 'prof' : 'decl';
          emetti(para('TITLE1', [run(sp.nome)])); return;
        }
        if (dove === 'refs' || dove === 'img' || dove === 'prof') dove = 'main';
        const pulito = sentenceCase(x.t.replace(/^\s*(\d+(\.\d+)*\.?|[IVX]+\.)\s*/, '').replace(/[\s:]+$/, ''));
        const liv = x.liv === -1 ? 1 : x.liv;
        if (sp && sp.k === 'app') { emetti(para('TITLE1', [run(pulito)])); return; }
        if (liv === 1) { n1++; n2 = 0; emetti(para('TITLE1', [run(n1 + '.\t' + pulito)])); }
        else if (liv === 2) { n2++; emetti(para('TITLE2', [run((n1 || 1) + '.' + n2 + '\t' + pulito)])); }
        else emetti(para('TITLE2', [run(pulito)]));
        return;
      }
      if (RE_DID.test(x.t) && x.t.length < 600 && !x.img) {        // didascalie
        chiudiLista();
        const p = didascalia(x), tipo = /^t/i.test(x.t.trim()) ? 'Tab' : 'Fig';
        const nx = prossimo(i);
        if (nx && ((tipo === 'Tab' && nx.tipo === 'tbl') || (tipo === 'Fig' && nx.img))) didInSospeso = { tipo, p };
        else emetti(p);
        return;
      }
      if (dove === 'refs' || dove === 'img' || dove === 'prof') {   // bibliografia e sezioni finali, Tahoma 8
        const nodi = contenuto(x.e, true);
        const mnum = x.t.match(/^\s*(\[\d+\]|\d+\.)\s*/); if (mnum && dove === 'refs') togliPrefisso(nodi, x.testo.indexOf(mnum[0]) + mnum[0].length);
        emetti(pRef(nodi)); return;
      }
      if (x.img) {                                                  // figure
        chiudiLista();
        const nodi = contenuto(x.e, false);
        nodi.forEach(n => desc(n, 'drawing').forEach(d => { const r = sistemaDisegno(d); immagini++; if (r && r.ridotta) ridotte++; }));
        emetti(para('PARAGRAPH', nodi, [el('keepNext'), el('spacing', { before: '120', after: '120' }), el('ind', { left: '0', right: '0', firstLine: '0' }), el('jc', { val: 'center' })]));
        if (didInSospeso && didInSospeso.tipo === 'Fig') { emetti(didInSospeso.p); didInSospeso = null; }
        return;
      }
      const manuale = x.t.match(/^\s*([•▪◦●\-–*]|\(?[a-z0-9]{1,2}[.)])\s+/i);
      if (x.numId || (manuale && x.t.length < 1200 && /^[•▪◦●\-–*]/.test(manuale[1]))) {   // elenchi
        const nodi = contenuto(x.e, dove !== 'main' && dove !== 'decl' ? true : false);
        if (manuale && !x.numId) togliPrefisso(nodi, x.testo.indexOf(manuale[0]) + manuale[0].length);
        const fmt = x.numId && liste[x.numId];
        if (fmt && fmt !== 'bullet' && fmt !== 'none') { numLista[x.numId] = (numLista[x.numId] || 0) + 1; nodi.unshift(run('(' + numLista[x.numId] + ') ')); }
        gruppoLista.push(nodi);
        emetti(para('PARAGRAPHINDENT', nodi, [el('ind', { left: '567', hanging: '283' })])); return;
      }
      chiudiLista();
      emetti(para('PARAGRAPH', contenuto(x.e, false), x.math && !x.t.replace(/\s/g, '') ? [el('jc', { val: 'center' })] : []));
    });
    chiudiLista();
    if (didInSospeso) emetti(didInSospeso.p);

    /* --- Image sources e Author's profile se mancano --- */
    if (!blocchi.img.length && fonti.length) {
      blocchi.img.push(para('TITLE1', [run('Image sources')]));
      fonti.sort((a, b) => a.num - b.num).filter(f => f.tipo === 'Fig').forEach((f, k, arr) =>  blocchi.img.push(pRef([run('Fig.' + f.num + ': ' + f.testo.charAt(0).toUpperCase() + f.testo.slice(1) + (k === arr.length - 1 ? '.' : ';'), { tahoma: true, sz: 16 })])));
      if (blocchi.img.length === 1) blocchi.img = [];
    }
    const autori = (meta.autori || []).filter(Boolean);
    if (!blocchi.prof.length) {
      blocchi.prof.push(para('TITLE1', [run("Author's profile")]));
      (autori.length ? autori : ['Author name']).forEach(a => {
        blocchi.prof.push(pRef([run(a, { tahoma: true, sz: 16, b: true })]));
        blocchi.prof.push(pRef([run('Insert here a short author profile', { tahoma: true, sz: 16, hl: true })]));
      });
      nota('warn', "Author's profile: inseriti i nomi degli autori con un testo da completare (evidenziato in giallo)");
    }
    if (fonti.length) nota('fix', 'Fonti tolte dalle didascalie e spostate in "Image sources": ' + fonti.map(f => f.tipo + '.' + f.num).join(', '));
    if (immagini) nota('fix', immagini + (immagini === 1 ? ' figura centrata' : ' figure centrate') + (ridotte ? ', ' + ridotte + ' ridotte alla larghezza del testo (15,3 cm)' : '') + ', tutte in linea col testo');
    if (!blocchi.refs.length) nota('warn', 'Sezione "References" non trovata nel file degli autori');

    /* --- testata --- */
    const bodyT = OUT.getElementsByTagNameNS(W, 'body')[0];
    const tblT = kid(bodyT, 'tbl', W), sectT = kid(bodyT, 'sectPr', W);
    [...bodyT.childNodes].forEach(c => { if (c !== tblT && c !== sectT) bodyT.removeChild(c); });
    compilaTestata(tblT, meta, { titoloDoc, abstract: abstract.join(' ').replace(/\s+/g, ' ').trim(), keywords }, nota);
    const tutti = [].concat(blocchi.main, blocchi.decl, blocchi.refs, blocchi.img, blocchi.prof);
    tutti.forEach(n => bodyT.insertBefore(n, sectT));
    desc(OUT, 'numPr').forEach(n => { if (n.parentNode && n.parentNode.localName === 'pPr') n.parentNode.removeChild(n); });
    // commenti del template: via
    ['commentRangeStart', 'commentRangeEnd'].forEach(t => desc(OUT, t).forEach(n => n.parentNode.removeChild(n)));
    desc(OUT, 'commentReference').forEach(n => { const r = n.parentNode; r.parentNode.removeChild(r); });

    /* --- note a piè di pagina dell'autore --- */
    const fnRefs = desc(OUT, 'footnoteReference');
    if (fnRefs.length && zA.file('word/footnotes.xml') && zT.file('word/footnotes.xml')) {
      const fA = parse(await zA.file('word/footnotes.xml').async('string'));
      const fT = parse(await zT.file('word/footnotes.xml').async('string'));
      let maxId = Math.max(0, ...[...fT.getElementsByTagNameNS(W, 'footnote')].map(f => +wv(f, 'id') || 0));
      const prevOut = OUT;
      for (const ref of fnRefs) {
        const src = [...fA.getElementsByTagNameNS(W, 'footnote')].find(f => wv(f, 'id') === wv(ref, 'id')); if (!src) continue;
        const nid = ++maxId; ref.setAttributeNS(W, 'w:id', nid);
        OUT = fT;
        const fn = el('footnote', { id: nid });
        kids(src, 'p', W).forEach(p => { fn.appendChild(para('NOTES', contenuto(p, false))); });
        fT.documentElement.appendChild(fn);
        OUT = prevOut;
      }
      zT.file('word/footnotes.xml', ser(fT));
      nota('fix', fnRefs.length + ' note a piè di pagina riportate in stile NOTES');
    }

    /* --- parti collegate (immagini, grafici) --- */
    await copiaParti(zA, zT, tutti, { relsA, relsT, ctA, ctT, rid: 0 });
    const grafici = desc(OUT, 'chart', 'http://schemas.openxmlformats.org/drawingml/2006/chart').length;
    if (grafici) nota('warn', grafici + ' grafici di Excel incorporati copiati: controllare in Word che si vedano correttamente');

    /* --- togli i commenti dal pacchetto del template --- */
    ['word/comments.xml', 'word/commentsExtended.xml', 'word/commentsIds.xml', 'word/commentsExtensible.xml', 'word/_rels/comments.xml.rels', 'word/people.xml'].forEach(f => zT.remove(f));
    [...relsT.getElementsByTagNameNS(PR, 'Relationship')].forEach(r => { if (/comments|people/i.test(r.getAttribute('Type'))) r.parentNode.removeChild(r); });
    [...ctT.getElementsByTagNameNS(CT, 'Override')].forEach(o => { if (/comments|people/i.test(o.getAttribute('PartName'))) o.parentNode.removeChild(o); });

    await intestazioni(zT, meta, nota, titoloDoc);
    zT.file('word/document.xml', ser(OUT));
    zT.file('word/_rels/document.xml.rels', ser(relsT));
    zT.file('[Content_Types].xml', ser(ctT));
    const blob = await zT.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
    nota('fix', 'Testo impaginato sul template TeMA 2026: ' + n1 + ' titoli di primo livello, stili TITLE1/TITLE2, PARAGRAPH, PARAGRAPHINDENT, Caption1, Table1/Table2');
    return { blob, note };
  }

  /* ---------- intestazione e piè di pagina delle pagine interne ---------- */
  async function intestazioni(zT, meta, nota, titoloDoc) {
    // "Cognome N." (iniziali di tutti i nomi, anche composti: "Anna Maria Rossi" -> "Rossi A.M.")
    const sigla = a => { const p = a.trim().replace(/\s+/g, ' ').split(' '); const c = p.pop(); return c + (p.length ? ' ' + p.map(x => x.split('-').map(y => y.charAt(0).toUpperCase() + '.').join('-')).join('') : ''); };
    const autori = (meta.autori || []).map(a => (a || '').trim()).filter(Boolean).map(sigla);
    const chi = autori.length > 2 ? autori[0] + ' et al.' : autori.join(', ');
    let titolo = (meta.titolo || titoloDoc || '').replace(/\s+/g, ' ').trim();
    if (titolo.length > 75 && titolo.includes(':')) titolo = titolo.split(':')[0].trim();
    const vol = meta.anno ? (meta.anno - 2007) + ' (' + meta.anno + ')' : '';
    for (const f of Object.keys(zT.files).filter(n => /^word\/(header|footer)\d+\.xml$/.test(n))) {
      const d = parse(await zT.file(f).async('string'));
      let cambiato = false;
      for (const p of [...d.getElementsByTagNameNS(W, 'p')]) {
        const t = paraText(p);
        let pezzi = null;
        if (/Paper Title|HEADING/.test(t)) pezzi = [[chi || 'Surname N., Surname N.', !chi], [' - '], [titolo || 'Paper Title', !titolo]];
        else if (/Journal of Land Use Mobility and Environment/.test(t) && vol) pezzi = [['TeMA - Journal of Land Use Mobility and Environment ' + vol]];
        if (!pezzi) continue;
        // solo i run di testo fuori dai campi (il numero di pagina resta com'è)
        let inCampo = 0; const rs = [];
        [...p.getElementsByTagNameNS(W, 'r')].forEach(r => {
          const fc = r.getElementsByTagNameNS(W, 'fldChar')[0];
          if (fc) { const ty = fc.getAttributeNS(W, 'fldCharType') || fc.getAttribute('w:fldCharType'); if (ty === 'begin') inCampo++; else if (ty === 'end') inCampo--; return; }
          if (!inCampo && r.getElementsByTagNameNS(W, 't').length && !(r.parentNode && r.parentNode.localName === 'fldSimple')) rs.push(r);
        });
        if (!rs.length) continue;
        const base = rs[0];
        const rp0 = kid(base, 'rPr', W); if (rp0) [...rp0.childNodes].filter(c => c.localName === 'color' || c.localName === 'highlight' || c.localName === 'b' || c.localName === 'bCs').forEach(c => rp0.removeChild(c));
        rs.slice(1).forEach(r => r.parentNode.removeChild(r));
        let prima = base;
        pezzi.forEach(([testo, evid], k) => {
          const r = k === 0 ? base : base.cloneNode(true);
          [...r.getElementsByTagNameNS(W, 't')].forEach((tt, j) => { if (j) tt.parentNode.removeChild(tt); });
          const tt = r.getElementsByTagNameNS(W, 't')[0]; tt.textContent = testo; tt.setAttribute('xml:space', 'preserve');
          if (evid) { let rp = kid(r, 'rPr', W); if (!rp) { rp = d.createElementNS(W, 'w:rPr'); r.insertBefore(rp, r.firstChild); } rp.appendChild(d.createElementNS(W, 'w:highlight')).setAttributeNS(W, 'w:val', 'yellow'); }
          if (k) { prima.parentNode.insertBefore(r, prima.nextSibling); prima = r; }
        });
        cambiato = true;
      }
      if (cambiato) zT.file(f, ser(d));
    }
    if (chi && titolo) nota('fix', 'Intestazione delle pagine: "' + chi + ' - ' + titolo + '"' + (autori.length > 2 ? ' (più di due autori: primo autore + et al.)' : '') + ' — controllare che stia su una riga');
    else nota('warn', 'Intestazione delle pagine: ' + (!chi ? 'autori' : 'titolo') + ' non disponibili, lasciato il segnaposto evidenziato (da completare a mano)');
    if (vol) nota('fix', 'Piè di pagina: "TeMA - Journal of Land Use Mobility and Environment ' + vol + '"');
  }

  /* ---------- testata (tabella iniziale del template) ---------- */
  function compilaTestata(tbl, meta, dalDoc, nota) {
    const righe = kids(tbl, 'tr', W);
    const cella = (ri, ci) => kids(righe[ri], 'tc', W)[ci || 0];
    const svuota = tc => kids(tc, 'p', W).forEach(p => tc.removeChild(p));
    const T = (t, o) => run(t, Object.assign({ tahoma: true, sz: 16 }, o || {}));
    const P = (runs, extra) => para(null, runs, extra || []);
    const senzaAltezza = tr => { const trPr = kid(tr, 'trPr', W); const h = trPr && kid(trPr, 'trHeight', W); if (h) trPr.removeChild(h); };
    const atLeast = tr => { const trPr = kid(tr, 'trPr', W); const h = trPr && kid(trPr, 'trHeight', W); if (h) h.setAttributeNS(W, 'w:hRule', 'atLeast'); };
    const id = meta.id || '';
    // 1. volume e pagine
    const c1 = cella(1); svuota(c1); c1.appendChild(P([]));
    c1.appendChild(P([T('TeMA ' + (meta.numero || 'x') + ' (' + (meta.anno || 'xxxx') + ') ', { hl: !meta.numero }), T('xxx-xxx', { hl: true })]));
    // 3. DOI
    const c3 = cella(3); svuota(c3); c3.appendChild(P([T('DOI: 10.6093/1970-9870/'), T(id || 'xxxx', { hl: !id })], [el('spacing', { after: '60' })]));
    // 4. date
    const c4 = cella(4); svuota(c4);
    const data = (lab, iso) => { const d = dataParti(iso); return d ? [T(lab + d.g), T(ordinale(d.g), { sup: true }), T(' ' + d.m + ' ' + d.y)] : [T(lab), T('xx', { hl: true }), T('th', { sup: true, hl: true }), T(' Month YEAR', { hl: true })]; };
    c4.appendChild(P([].concat(data('Received ', meta.ricevuto), [T(', ')], data('Accepted ', meta.accettato), [T(', ')], data('Available online ', null)), [el('spacing', { after: '100' })]));
    if (!meta.ricevuto) nota('warn', 'Data di ricevimento non disponibile: da completare nella testata');
    if (!meta.accettato) nota('warn', 'Data di accettazione non trovata nel file: da completare nella testata');
    // 5. licenza: URL senza index.php
    desc(cella(5), 't').forEach(t => { t.textContent = t.textContent.replace('index.php/', ''); });
    // 6. titolo
    const c6 = cella(6); atLeast(righe[6]);
    const titolo = (meta.titolo || dalDoc.titoloDoc || 'Title').trim();
    const pt = kids(c6, 'p', W); svuota(c6);
    c6.appendChild(para('Papertitle', [run(titolo)]));
    if (!meta.titolo && !dalDoc.titoloDoc) nota('warn', 'Titolo non trovato');
    // 7. autori
    const autori = (meta.autori || []).filter(Boolean);
    const affs = (meta.affiliazioni || []).filter(Boolean);
    const lettere = 'abcdefghijklmnop';
    const lettAut = autori.map((a, k) => affs.length <= 1 ? 'a' : lettere[Math.min(k, affs.length - 1)]);
    const c7 = cella(7); svuota(c7); atLeast(righe[7]);
    const runsAut = [];
    (autori.length ? autori : ['Name Surname']).forEach((a, k) => {
      if (k) runsAut.push(run(', '));
      runsAut.push(run(a, { hl: !autori.length }));
      runsAut.push(run(' '));
      runsAut.push(run((lettAut[k] || 'a') + (k === 0 ? '*' : ''), { sup: true }));
    });
    c7.appendChild(para('Authorname', runsAut));
    if (!autori.length) nota('warn', 'Autori non trovati nel file: da completare nella testata');
    if (affs.length > 1 && affs.length !== autori.length) nota('warn', 'Numero di affiliazioni (' + affs.length + ') diverso dal numero di autori (' + autori.length + '): controllare le lettere nella testata');
    nota('warn', 'Testata: autore corrispondente (*) messo sul primo autore; e-mail e ORCID mancanti evidenziati in giallo');
    // 9-10. affiliazioni: due per riga
    const modello = righe[9];
    const elencoAff = affs.length ? affs : ['School/Department, University, City, Country'];
    const nuoveRighe = [];
    for (let k = 0; k < elencoAff.length; k += 2) {
      const tr = modello.cloneNode(true); atLeast(tr);
      kids(tr, 'tc', W).forEach((tc, ci) => {
        svuota(tc);
        const a = elencoAff[k + ci];
        if (!a) { tc.appendChild(para('Affiliation', [])); return; }
        const L = lettere[k + ci];
        tc.appendChild(para('Affiliation', [run(L, { sup: true }), run(' ' + a.replace(/\s+/g, ' ').trim(), { hl: !affs.length })]));
        const em = (meta.email || [])[k + ci], oc = (meta.orcid || [])[k + ci];
        tc.appendChild(para('Affiliation', [run('e-mail: '), run(em || 'xxxxx@xxxxxxxx', { hl: !em })]));
        tc.appendChild(para('Affiliation', [run('ORCID: https://orcid.org/'), run(oc || 'xxxx-xxxx-xxxx-xxxx', { hl: !oc })]));
        if (k + ci === 0) tc.appendChild(para('Affiliation', [run('* Corresponding author')]));
      });
      nuoveRighe.push(tr);
    }
    nuoveRighe.forEach(tr => tbl.insertBefore(tr, righe[9]));
    tbl.removeChild(righe[9]); tbl.removeChild(righe[10]);
    if (!affs.length) nota('warn', 'Affiliazioni non disponibili: da completare nella testata');
    // 12. abstract e keywords
    const c12 = cella(12); svuota(c12); senzaAltezza(righe[12]);
    c12.appendChild(para('Abstracttitle', [run('Abstract', { sz: 18 })], [el('spacing', { before: '120' })]));
    const abs = dalDoc.abstract || meta.abstract || '';
    c12.appendChild(para('Abstract', [run(abs || 'Abstract', { hl: !abs })]));
    c12.appendChild(para('Abstract', []));
    c12.appendChild(para('Abstracttitle', [run('Keywords', { sz: 18 })]));
    const kw = (dalDoc.keywords || '').split(/[;,]/).map(s => s.trim().replace(/\.$/, '')).filter(Boolean).map(s => s.charAt(0).toUpperCase() + s.slice(1));
    c12.appendChild(para('Abstract', [run(kw.length ? kw.join('; ') : 'Keyword 1; Keyword 2; Keyword 3', { hl: !kw.length })]));
    if (!abs) nota('warn', 'Abstract non trovato nel file');
    else { const parole = abs.split(/\s+/).length; if (parole > 200) nota('warn', 'Abstract di ' + parole + ' parole: la testata potrebbe non stare in prima pagina'); }
    if (!kw.length) nota('warn', 'Keywords non trovate nel file');
    // 13. How to cite
    const c13 = cella(13); const ps13 = kids(c13, 'p', W);
    if (ps13[0]) { const pp = kid(ps13[0], 'pPr', W); if (pp) { const jc = kid(pp, 'jc', W); pp.insertBefore(el('spacing', { before: '200' }), jc || pp.firstChild); } } ps13.slice(1).forEach(p => c13.removeChild(p)); senzaAltezza(righe[13]);
    const S = { tahoma: true, sz: 18 };
    const nomi = autori.map(nomeAPA);
    const citaAut = nomi.length ? (nomi.length === 1 ? nomi[0] : nomi.slice(0, -1).join(', ') + ' & ' + nomi[nomi.length - 1]) : 'Surname, N.';
    const vol = meta.anno ? String(meta.anno - 2007) : '';
    c13.appendChild(para(null, [
      run(citaAut + ' (' + (meta.anno || 'xxxx') + '). ' + titolo + '. ', S),
      run('TeMA - Journal of Land Use, Mobility and Environment', Object.assign({ i: true }, S)),
      run(', ', S), run(vol || 'xx', Object.assign({ i: true, hl: !vol }, S)), run(' (' + (meta.numero || 'x') + '), ', Object.assign({ hl: !meta.numero }, S)),
      run('xxx-xxx', Object.assign({ hl: true }, S)), run('. https://doi.org/10.6093/1970-9870/' + (id || ''), S), id ? null : run('xxxx', Object.assign({ hl: true }, S))
    ].filter(Boolean), [el('jc', { val: 'both' })]));
    nota('fix', 'Testata compilata: ' + [id ? 'DOI' : '', meta.ricevuto ? 'data di ricevimento' : '', meta.accettato ? 'data di accettazione' : '', meta.numero ? 'numero del fascicolo' : '', autori.length ? 'autori' : '', affs.length ? 'affiliazioni' : '', abs ? 'abstract' : '', kw.length ? 'keywords' : '', 'How to cite'].filter(Boolean).join(', ') + '; pagine e data di pubblicazione evidenziate in giallo');
  }

  /* =====================================================================
     v.193 — Impaginazione SUL FILE caricato (niente nuovo file):
     ogni modifica è una revisione Word (testo: w:ins/w:del; stili e
     formattazione: w:pPrChange / w:rPrChange / w:tblPrChange / w:tcPrChange).
     ===================================================================== */
  const AUT = 'Revisore TeMA';
  const ORDINE_PPR = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr', 'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'];
  const STILI_TEMA = ['TITLE1', 'TITLE2', 'PARAGRAPH', 'PARAGRAPHINDENT', 'Caption1', 'Table1', 'Table2', 'NOTES', 'HEADING', 'Abstract', 'Abstracttitle', 'Papertitle', 'Papersubtitle', 'Authorname', 'Affiliation', 'TABLE', 'REFERENCETITLE'];
  function revisioni() {
    let id = 70000 + Math.floor(Math.random() * 1000);
    const data = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const segno = tag => el(tag, { id: String(++id), author: AUT, date: data });
    const testoRun = r => { let s = ''; for (const c of r.childNodes) { if (c.namespaceURI !== W) continue; if (c.localName === 't') s += c.textContent; else if (c.localName === 'tab') s += '\t'; } return s; };
    const runsVisibili = p => desc(p, 'r').filter(r => !inDel(r) && !desc(r, 'fldChar').length && !desc(r, 'instrText').length && !(r.parentNode && r.parentNode.localName === 'rPr'));
    // un run con più t/tab → un run per pezzo (stessa formattazione)
    function normalizza(r) {
      const pezzi = [...r.childNodes].filter(c => c.namespaceURI === W && (c.localName === 't' || c.localName === 'tab'));
      if (pezzi.length <= 1) return [r];
      const rPr = kid(r, 'rPr', W), out = [];
      pezzi.forEach(pz => { const n = el('r'); if (rPr) n.appendChild(rPr.cloneNode(true)); n.appendChild(pz.cloneNode(true)); r.parentNode.insertBefore(n, r); out.push(n); });
      // altri figli (es. footnoteReference, drawing) restano nel run originale, svuotato del testo
      pezzi.forEach(pz => r.removeChild(pz));
      if (![...r.childNodes].some(c => c.nodeType === 1 && c.localName !== 'rPr')) r.parentNode.removeChild(r);
      return out;
    }
    function nuovoRun(modello, testo) {
      const r = el('r'); const rp = modello && kid(modello, 'rPr', W);
      if (rp) { const c = rp.cloneNode(true); kids(c, 'rPrChange', W).forEach(x => c.removeChild(x)); r.appendChild(c); }
      String(testo).split('\t').forEach((pz, i) => { if (i) r.appendChild(el('tab')); if (pz) { const t = el('t'); t.setAttribute('xml:space', 'preserve'); t.textContent = pz; r.appendChild(t); } });
      return r;
    }
    function cancellaRun(r) {
      const d = segno('del'); r.parentNode.insertBefore(d, r); d.appendChild(r);
      desc(r, 't').forEach(t => { const dt = el('delText'); dt.setAttribute('xml:space', 'preserve'); dt.textContent = t.textContent; t.parentNode.replaceChild(dt, t); });
      return d;
    }
    // sostituisce il testo visibile del paragrafo con `nuovo`, cambiando solo la parte diversa
    function cambiaTesto(p, nuovo) {
      let runs = []; runsVisibili(p).forEach(r => { runs = runs.concat(normalizza(r)); });
      runs = runs.filter(r => r.parentNode);
      const testi = runs.map(testoRun), vecchio = testi.join('');
      if (vecchio === nuovo) return false;
      let a = 0; while (a < vecchio.length && a < nuovo.length && vecchio[a] === nuovo[a]) a++;
      let b = 0; while (b < vecchio.length - a && b < nuovo.length - a && vecchio[vecchio.length - 1 - b] === nuovo[nuovo.length - 1 - b]) b++;
      const fine = vecchio.length - b, ins = nuovo.slice(a, nuovo.length - b);
      // spezza i run ai bordi [a, fine)
      let pos = 0; const coinvolti = []; let prima = null;
      runs.forEach((r, k) => {
        const t = testi[k], s = pos, e = pos + t.length; pos = e;
        if (!t) return;
        if (e <= a) { prima = r; return; }
        if (s >= fine) return;
        let rr = r, ss = s;
        if (ss < a) { const x = nuovoRun(rr, t.slice(0, a - ss)), y = nuovoRun(rr, t.slice(a - ss)); rr.parentNode.insertBefore(x, rr); rr.parentNode.insertBefore(y, rr); rr.parentNode.removeChild(rr); prima = x; rr = y; ss = a; }
        const tt = testoRun(rr);
        if (ss + tt.length > fine) { const x = nuovoRun(rr, tt.slice(0, fine - ss)), y = nuovoRun(rr, tt.slice(fine - ss)); rr.parentNode.insertBefore(x, rr); rr.parentNode.insertBefore(y, rr); rr.parentNode.removeChild(rr); rr = x; }
        coinvolti.push(rr);
      });
      let dove = null;
      coinvolti.forEach(r => { dove = cancellaRun(r); });
      if (ins) {
        const modello = coinvolti[0] || prima || runs[0] || null;
        const w = segno('ins'); w.appendChild(nuovoRun(modello, ins));
        if (dove) dove.parentNode.insertBefore(w, dove.nextSibling);
        else if (prima) prima.parentNode.insertBefore(w, prima.nextSibling);
        else { const pPr = kid(p, 'pPr', W); p.insertBefore(w, pPr ? pPr.nextSibling : p.firstChild); }
      }
      return true;
    }
    // modifica le proprietà del paragrafo registrando quelle vecchie (w:pPrChange)
    function cambiaPPr(p, fn) {
      let pPr = kid(p, 'pPr', W); if (!pPr) { pPr = el('pPr'); p.insertBefore(pPr, p.firstChild); }
      const prima = ser(pPr);
      const vecchio = pPr.cloneNode(true); ['rPr', 'sectPr', 'pPrChange'].forEach(n => kids(vecchio, n, W).forEach(x => vecchio.removeChild(x)));
      fn(pPr);
      ordina(pPr, ORDINE_PPR);
      if (ser(pPr) === prima) return false;
      if (!kid(pPr, 'pPrChange', W)) { const ch = segno('pPrChange'); ch.appendChild(vecchio); pPr.appendChild(ch); ordina(pPr, ORDINE_PPR); }
      return true;
    }
    function cambiaRPr(r, fn) {
      let rPr = kid(r, 'rPr', W); const c = !!rPr; if (!rPr) { rPr = el('rPr'); r.insertBefore(rPr, r.firstChild); }
      const prima = ser(rPr);
      const vecchio = rPr.cloneNode(true); kids(vecchio, 'rPrChange', W).forEach(x => vecchio.removeChild(x));
      fn(rPr); ordina(rPr, ORDINE_RPR);
      if (ser(rPr) === prima) { if (!c && !rPr.childNodes.length) r.removeChild(rPr); return false; }
      if (!kid(rPr, 'rPrChange', W)) { const ch = segno('rPrChange'); ch.appendChild(vecchio); rPr.appendChild(ch); }
      return true;
    }
    function cambiaProp(cont, nome, fn, ordine) {             // tblPr / trPr / tcPr
      let pr = kid(cont, nome, W); if (!pr) { pr = el(nome); cont.insertBefore(pr, cont.firstChild); }
      const prima = ser(pr);
      const vecchio = pr.cloneNode(true); kids(vecchio, nome + 'Change', W).forEach(x => vecchio.removeChild(x));
      fn(pr); ordina(pr, ordine.concat([nome + 'Change']));
      if (ser(pr) === prima) return false;
      if (!kid(pr, nome + 'Change', W)) { const ch = segno(nome + 'Change'); ch.appendChild(vecchio); pr.appendChild(ch); }
      return true;
    }
    function cancellaParagrafo(p) {
      runsVisibili(p).forEach(cancellaRun);
      let pPr = kid(p, 'pPr', W); if (!pPr) { pPr = el('pPr'); p.insertBefore(pPr, p.firstChild); }
      let rPr = kid(pPr, 'rPr', W); if (!rPr) { rPr = el('rPr'); pPr.appendChild(rPr); }
      if (!kid(rPr, 'del', W)) rPr.insertBefore(segno('del'), rPr.firstChild);
      ordina(pPr, ORDINE_PPR);
    }
    function nuovoParagrafo(stile, testo, extra, modello) {
      const pPr = el('pPr', {}, [stile ? el('pStyle', { val: stile }) : null].concat(extra || []));
      const rPr = el('rPr'); rPr.appendChild(segno('ins')); pPr.appendChild(rPr); ordina(pPr, ORDINE_PPR);
      const p = el('p', {}, [pPr]);
      if (testo) { const w = segno('ins'); w.appendChild(nuovoRun(modello || null, testo)); p.appendChild(w); }
      return p;
    }
    // v.205: evidenzia in giallo (revisione di formattazione) il testo tra le posizioni a e fine del paragrafo
    function testoVisibile(p) { let runs = []; runsVisibili(p).forEach(r => { runs = runs.concat(normalizza(r)); }); runs = runs.filter(r => r.parentNode); return { runs, testo: runs.map(testoRun).join('') }; }
    function evidenzia(p, a, fine) {
      const { runs } = testoVisibile(p); let pos = 0; const coinvolti = [];
      runs.forEach(r => {
        const t = testoRun(r), s0 = pos, e0 = pos + t.length; pos = e0;
        if (!t || e0 <= a || s0 >= fine) return;
        let rr = r, ss = s0;
        if (ss < a) { const x = nuovoRun(rr, t.slice(0, a - ss)), y = nuovoRun(rr, t.slice(a - ss)); rr.parentNode.insertBefore(x, rr); rr.parentNode.insertBefore(y, rr); rr.parentNode.removeChild(rr); rr = y; ss = a; }
        const tt = testoRun(rr);
        if (ss + tt.length > fine) { const x = nuovoRun(rr, tt.slice(0, fine - ss)), y = nuovoRun(rr, tt.slice(fine - ss)); rr.parentNode.insertBefore(x, rr); rr.parentNode.insertBefore(y, rr); rr.parentNode.removeChild(rr); rr = x; }
        coinvolti.push(rr);
      });
      coinvolti.forEach(r => cambiaRPr(r, rPr => { kids(rPr, 'highlight', W).forEach(h => rPr.removeChild(h)); rPr.appendChild(el('highlight', { val: 'yellow' })); }));
      return coinvolti.length;
    }
    return { cambiaTesto, cambiaPPr, cambiaRPr, cambiaProp, cancellaParagrafo, nuovoParagrafo, runsVisibili, cancellaRun, segno, testoVisibile, evidenzia };
  }

  // stili TeMA mancanti nel file: copiati dal template (con gli stili da cui dipendono)
  function aggiungiStili(stylesA, stylesT) {
    const ids = new Set([...stylesA.getElementsByTagNameNS(W, 'style')].map(s => wv(s, 'styleId')));
    const tT = {}; [...stylesT.getElementsByTagNameNS(W, 'style')].forEach(s => { tT[wv(s, 'styleId')] = s; });
    const aggiunti = [];
    const aggiungi = id => {
      if (!id || ids.has(id) || !tT[id]) return;
      ids.add(id); const s = tT[id];
      ['basedOn', 'link', 'next'].forEach(n => aggiungi(wv(kid(s, n, W), 'val')));
      stylesA.documentElement.appendChild(stylesA.importNode(s, true)); aggiunti.push(id);
    };
    STILI_TEMA.forEach(aggiungi);
    return aggiunti;
  }

  const RPR_VIA = ['rFonts', 'sz', 'szCs', 'color', 'shd', 'kern', 'spacing', 'w', 'position', 'effect', 'bdr', 'caps', 'smallCaps', 'rStyle'];
  async function impaginaSulFile(buf, meta, templateBuf) {
    const note = [];
    const nota = (kind, text, ctx) => note.push({ sec: 'Impaginazione nel template', kind, text, ctx });
    const z = await JSZip.loadAsync(buf);
    const doc = parse(await z.file('word/document.xml').async('string'));
    OUT = doc;
    const Rv = revisioni();
    const conta = { stili: 0, testo: 0, fmt: 0, did: 0, spostate: 0, vuoti: 0, tab: 0, img: 0, ridotte: 0 };
    // stili
    if (templateBuf && z.file('word/styles.xml')) {
      const zT = await JSZip.loadAsync(templateBuf);
      const sA = parse(await z.file('word/styles.xml').async('string')), sT = parse(await zT.file('word/styles.xml').async('string'));
      const agg = aggiungiStili(sA, sT);
      if (agg.length) { z.file('word/styles.xml', ser(sA)); nota('warn', 'Il file non aveva gli stili TeMA: aggiunti dal template (' + agg.join(', ') + '). Meglio partire dal template Format_TeMA_paper_2026.docx'); }
    }
    const stili = stiliAutore(z.file('word/styles.xml') ? await z.file('word/styles.xml').async('string') : '');
    const liste = tipoLista(z.file('word/numbering.xml') ? await z.file('word/numbering.xml').async('string') : '');
    const idStile = p => { const pPr = kid(p, 'pPr', W); return wv(pPr && kid(pPr, 'pStyle', W), 'val'); };
    const body = doc.getElementsByTagNameNS(W, 'body')[0];
    // elementi di primo livello (anche dentro sdt)
    const elem = [];
    const apri = n => { for (const c of n.childNodes) { if (c.nodeType !== 1 || c.namespaceURI !== W) continue; if (c.localName === 'sdt') { const sc = kid(c, 'sdtContent', W); if (sc) apri(sc); continue; } if (c.localName === 'p' || c.localName === 'tbl') elem.push(c); } };
    apri(body);
    // testata: la tabella con il titolo (Papertitle) o con "How to cite"
    let inizio = elem.findIndex(e => e.localName === 'tbl' && (desc(e, 'pStyle').some(s => wv(s, 'val') === 'Papertitle') || /how to cite/i.test(paraText(e))));
    const testata = inizio >= 0 ? elem[inizio] : null;
    if (inizio >= 0) {
      // DOI della testata e del How to cite con l'ID dell'articolo (in revisione)
      if (meta.id) desc(elem[inizio], 'p').forEach(p => { const t = paraText(p); const nt = t.replace(/(10\.6093\/1970-9870\/)([^\s,;]*)/g, (m0, a, b) => a + meta.id + (/[.]$/.test(b) ? '.' : '')); if (nt !== t && Rv.cambiaTesto(p, nt)) nota('fix', 'DOI con l\'ID ' + meta.id + ' (in revisione)', nt.match(/10\.6093\/1970-9870\/\d+/)[0]); });
      inizio++;
    } else {
      nota('warn', 'Testata TeMA non trovata: il file non sembra costruito sul template. La testata va inserita a mano (copiandola da Format_TeMA_paper_2026.docx); il resto è stato sistemato');
      inizio = elem.findIndex(e => e.localName === 'p' && livelloTitolo(e, stili, paraText(e)) === 1 && !/^(abstract|keywords?)\b/i.test(paraText(e).trim()));
      if (inizio < 0) inizio = 0;
    }
    const info = elem.slice(inizio).map(e => {
      if (e.localName === 'tbl') return { e, tipo: 'tbl' };
      const pPr = kid(e, 'pPr', W), numPr = pPr && kid(pPr, 'numPr', W);
      const st = infoStile(stili, idStile(e)), testo = paraText(e);
      return { e, tipo: 'p', t: testo.trim(), testo, liv: /^(TITLE1|TITLE2)$/.test(idStile(e)) ? (idStile(e) === 'TITLE1' ? 1 : 2) : livelloTitolo(e, stili, testo), img: hasDrawing(e), math: hasMath(e), numId: numPr ? wv(kid(numPr, 'numId', W), 'val') : (st.lista ? 'stile' : null), stile: idStile(e) };
    });
    const pulisciPPr = (pPr, stile, tieni) => {
      [...pPr.childNodes].forEach(c => { if (c.nodeType === 1 && !['rPr', 'sectPr', 'pPrChange'].concat(tieni || []).includes(c.localName)) pPr.removeChild(c); });
      if (stile) pPr.insertBefore(el('pStyle', { val: stile }), pPr.firstChild);
    };
    const imposta = (p, stile, extra, tieni) => {
      const giusto = stile && idStile(p) === stile;            // stile già corretto: si toglie solo ciò che disturba
      if (Rv.cambiaPPr(p, pPr => {
        if (giusto) {
          ['numPr', 'outlineLvl', 'pageBreakBefore'].forEach(n => kids(pPr, n, W).forEach(c => pPr.removeChild(c)));
          (extra || []).forEach(x => { kids(pPr, x.localName, W).forEach(c => pPr.removeChild(c)); pPr.appendChild(x); });
        } else { pulisciPPr(pPr, stile, tieni); (extra || []).forEach(x => pPr.appendChild(x)); }
      })) conta.stili++;
    };
    const pulisciRuns = (p, piccolo) => {
      Rv.runsVisibili(p).forEach(r => {
        if (Rv.cambiaRPr(r, rPr => {
          [...rPr.childNodes].forEach(c => {
            if (c.nodeType !== 1 || !RPR_VIA.includes(c.localName)) return;
            const ln = c.localName, v = wv(c, 'val');
            if (ln === 'rStyle' && /footnote|nota|Rimando/i.test(v)) return;
            if (ln === 'rFonts' && /tahoma/i.test(wv(c, 'ascii') || wv(c, 'hAnsi'))) return;      // Tahoma è il carattere TeMA
            if ((ln === 'sz' || ln === 'szCs') && v === (piccolo ? '16' : '18')) return;
            if (ln === 'color' && /^(auto|000000|0D0D0D)$/i.test(v)) return;
            if (ln === 'shd' && /^(auto|FFFFFF)$/i.test(wv(c, 'fill'))) return;
            rPr.removeChild(c);
          });
          if (piccolo) { if (!kid(rPr, 'rFonts', W)) rPr.appendChild(TAHOMA()); if (!kid(rPr, 'sz', W)) rPr.appendChild(el('sz', { val: '16' })); if (!kid(rPr, 'szCs', W)) rPr.appendChild(el('szCs', { val: '16' })); }
        })) conta.fmt++;
      });
    };
    const testo = (p, t) => { if (Rv.cambiaTesto(p, t)) conta.testo++; };
    let dove = 'main', n1 = 0, n2 = 0, gruppo = [], numLista = {}, fonti = [], titoloImg = null, ultimoImgSrc = null; const vociRef = [], corpoP = [], tabelleT = [];
    const chiudiLista = () => { if (gruppo.length) delete numLista.manuale; gruppo.forEach((x, k) => { const t = x.e ? paraText(x.e) : ''; const fin = k === gruppo.length - 1 ? '.' : ';'; const nt = t.replace(/[\s;:,.]*$/, '') + fin; if (t.trim() && nt !== t) testo(x.e, nt); }); gruppo = []; };
    const succ = i => { for (let j = i + 1; j < info.length; j++) { const y = info[j]; if (y.tipo === 'tbl' || y.img || y.t) return { y, j }; } return null; };
    const prec = i => { for (let j = i - 1; j >= 0; j--) { const y = info[j]; if (y.tipo === 'tbl' || y.img || y.t) return { y, j }; } return null; };
    const spostate = new Set();
    info.forEach((x, i) => {
      if (spostate.has(x.e)) return;
      if (x.tipo === 'p' && (dove === 'main' || dove === 'decl')) corpoP.push(x.e);
      if (x.tipo === 'tbl') { chiudiLista(); tabellaSulFile(x.e, Rv, conta); tabelleT.push(x.e); return; }
      // interruzioni di pagina manuali: via
      desc(x.e, 'br').filter(b => wv(b, 'type') === 'page' && !inDel(b)).forEach(b => { const r = b.parentNode; if (r.localName === 'r' && !paraText(r).trim()) { Rv.cancellaRun(r); conta.testo++; } });
      if (!x.t && !x.img && !x.math) {                         // paragrafi vuoti
        const a = prec(i), b = succ(i);
        const vuotoDopoTitolo = a && a.y.tipo === 'p' && a.y.liv > 0 && a.j === i - 1;
        const traTesto = a && b && a.y.tipo === 'p' && b.y.tipo === 'p' && !a.y.liv && !b.y.liv && !a.y.img && !b.y.img && !RE_DID.test(b.y.t) && !RE_DID.test(a.y.t) && (a.y.stile || '') === (b.y.stile || '');
        const dopoDid = a && a.y.tipo === 'p' && RE_DID.test(a.y.t) && a.j === i - 1;
        if (dopoDid) { imposta(x.e, 'Caption1'); return; }
        if ((vuotoDopoTitolo || traTesto) && !desc(x.e, 'sectPr').length) { Rv.cancellaParagrafo(x.e); conta.vuoti++; }
        return;
      }
      const eDid = RE_DID.test(x.t) && x.t.length < 600 && !x.img && !/^TITLE/.test(x.stile || '');
      // v.208: nome e cognome nell'Author's profile (anche se in grassetto): mai trattati come titoli, maiuscole intatte
      const eNome = dove === 'prof' && !speciale(x.t) && x.t.length <= 80 && !/[.;:]$/.test(x.t) && /^\p{Lu}[\p{L}'’.\-]*(\s+(\p{Lu}[\p{L}'’.\-]*|de|da|di|del|della|van|von|der|la|le|dos|y))+$/u.test(x.t);
      if (!eDid && !eNome && (x.liv > 0 || x.liv === -1)) {               // titoli
        chiudiLista();
        const sp = speciale(x.t);
        if (sp && sp.k !== 'app') {
          dove = sp.k === 'refs' ? 'refs' : sp.k === 'img' ? 'img' : sp.k === 'prof' ? 'prof' : 'decl';
          if (dove === 'img') titoloImg = x.e;
          imposta(x.e, 'TITLE1'); pulisciRuns(x.e); testo(x.e, sp.nome); return;
        }
        if (dove !== 'main') dove = 'main';
        const pulito = sentenceCase(x.t.replace(/^\s*(\d+(\.\d+)*\.?|[IVX]+\.)\s*/, '').replace(/[\s:]+$/, ''));
        const liv = x.liv === -1 ? 1 : x.liv;
        let nuovo;
        if (sp && sp.k === 'app') nuovo = pulito;
        else if (liv === 1) { n1++; n2 = 0; nuovo = n1 + '.\t' + pulito; }
        else if (liv === 2) { n2++; nuovo = (n1 || 1) + '.' + n2 + '\t' + pulito; }
        else nuovo = pulito;
        imposta(x.e, liv === 1 || (sp && sp.k === 'app') ? 'TITLE1' : 'TITLE2'); pulisciRuns(x.e);
        Rv.runsVisibili(x.e).forEach(r => Rv.cambiaRPr(r, rPr => kids(rPr, 'b', W).concat(kids(rPr, 'bCs', W)).forEach(b => rPr.removeChild(b))));
        testo(x.e, nuovo); return;
      }
      if (eDid) {                                              // didascalie
        chiudiLista();
        const m = x.t.match(RE_DID), tipo = /^t/i.test(m[1]) ? 'Tab' : 'Fig';
        let resto = x.t.slice(m[0].length).trim();
        const ms = resto.match(/[.;,]?\s*\(?(?:source|sources|fonte|data source)s?\s*[:.]\s*([^)]*)\)?\.?\s*$/i) || resto.match(/[.;,]\s*(authors?['’]? (?:own )?elaborations?(?: based on [^.]*)?|elaborated by the authors?[^.]*|own elaboration[^.]*)\.?\s*$/i);
        if (ms) { fonti.push({ tipo, num: +m[2], testo: ms[1].trim().replace(/\.$/, '') }); resto = resto.slice(0, resto.length - ms[0].length).trim(); }
        resto = resto.replace(/\.\s*$/, '');
        const nuovoT = tipo + '.' + m[2] + ' ' + resto;
        conta.did++;
        const b = succ(i);
        const sopra = b && ((tipo === 'Tab' && b.y.tipo === 'tbl') || (tipo === 'Fig' && b.y.img)) && !(prec(i) && ((tipo === 'Tab' && prec(i).y.tipo === 'tbl') || (tipo === 'Fig' && prec(i).y.img)) && prec(i).j === i - 1);
        if (sopra) {                                           // didascalia sopra → sotto (cancellata e reinserita)
          const target = b.y.e;
          const np = Rv.nuovoParagrafo('Caption1', nuovoT, [el('jc', { val: 'both' })], null);
          const vuoto = Rv.nuovoParagrafo('Caption1', '', []);
          target.parentNode.insertBefore(np, target.nextSibling); np.parentNode.insertBefore(vuoto, np.nextSibling);
          Rv.cancellaParagrafo(x.e); conta.spostate++;
          return;
        }
        imposta(x.e, 'Caption1', [el('jc', { val: 'both' })]); pulisciRuns(x.e); testo(x.e, nuovoT);
        // a capo in stile Caption1 dopo la didascalia
        const nx = x.e.nextSibling && x.e.nextSibling.nodeType === 1 ? x.e.nextSibling : null;
        const nxVuoto = nx && nx.localName === 'p' && !paraText(nx).trim() && !hasDrawing(nx);
        if (nxVuoto) imposta(nx, 'Caption1'); else x.e.parentNode.insertBefore(Rv.nuovoParagrafo('Caption1', '', []), x.e.nextSibling);
        return;
      }
      if (eNome) {
        // v.207/209: nome e cognome nell'Author's profile: Tahoma 8 grassetto, interlinea 1,15, solo 8 pt dopo
        if (Rv.cambiaPPr(x.e, pPr => { ['pStyle', 'numPr', 'outlineLvl', 'pageBreakBefore', 'ind', 'tabs', 'spacing', 'jc'].forEach(n => kids(pPr, n, W).forEach(c => pPr.removeChild(c))); pPr.appendChild(el('spacing', { before: '0', after: '160', line: '276', lineRule: 'auto' })); })) conta.stili++;
        Rv.runsVisibili(x.e).forEach(r => { if (Rv.cambiaRPr(r, rPr => { ['rFonts', 'sz', 'szCs', 'b', 'bCs', 'color', 'shd', 'highlight', 'caps', 'smallCaps', 'rStyle'].forEach(n => kids(rPr, n, W).forEach(c => rPr.removeChild(c))); rPr.appendChild(TAHOMA()); rPr.appendChild(el('b')); rPr.appendChild(el('sz', { val: '16' })); rPr.appendChild(el('szCs', { val: '16' })); /* v.209: 8 pt */ })) conta.fmt++; });
        return;
      }
      if (dove === 'refs' || dove === 'img' || dove === 'prof') {
        if (dove === 'img') ultimoImgSrc = x.e;
        if (Rv.cambiaPPr(x.e, pPr => { ['pStyle', 'numPr', 'outlineLvl', 'pageBreakBefore', 'ind', 'tabs'].forEach(n => kids(pPr, n, W).forEach(c => pPr.removeChild(c))); const sp = kid(pPr, 'spacing', W); if (!sp || wv(sp, 'after') !== '160' || wv(sp, 'afterLines')) { if (sp) pPr.removeChild(sp); pPr.appendChild(el('spacing', { after: '160', line: '240', lineRule: 'auto' })); } const jc = kid(pPr, 'jc', W); if (!jc || wv(jc, 'val') !== 'both') { if (jc) pPr.removeChild(jc); pPr.appendChild(el('jc', { val: 'both' })); } })) conta.stili++;
        pulisciRuns(x.e, true);
        const mnum = dove === 'refs' && x.t.match(/^\s*(\[\d+\]|\d+\.)\s*/); if (mnum) testo(x.e, x.testo.replace(/^\s*(\[\d+\]|\d+\.)\s*/, ''));
        if (/^\t/.test(x.testo)) testo(x.e, x.testo.replace(/^\t+/, ''));
        if (dove === 'refs') vociRef.push(x.e);
        return;
      }
      if (x.img) {                                             // figure
        chiudiLista();
        imposta(x.e, 'PARAGRAPH', [el('keepNext'), el('spacing', { before: '120', after: '120' }), el('ind', { left: '0', right: '0', firstLine: '0' }), el('jc', { val: 'center' })]);
        desc(x.e, 'drawing').forEach(d => { const r = sistemaDisegno(d); conta.img++; if (r && r.ridotta) conta.ridotte++; });
        return;
      }
      const manuale = x.t.match(/^\s*([•▪◦●\-–*])\s+/);
      const manualeNum = !x.numId && x.t.length < 1200 && x.t.match(/^\s*\(?(\d{1,2})[.)]\s+(?=\S)/);
      if (x.numId || manualeNum || (manuale && x.t.length < 1200)) {         // elenchi
        const fmt = x.numId && liste[x.numId];
        const numerato = !!manualeNum || (fmt && fmt !== 'bullet' && fmt !== 'none');
        // v.200: rientro sinistro 0,5 cm; v.201: elenchi numerati "1." "2." con le stesse misure, senza il punto dello stile
        imposta(x.e, 'PARAGRAPHINDENT', (numerato ? [el('numPr', {}, [el('ilvl', { val: '0' }), el('numId', { val: '0' })])] : []).concat([el('ind', { left: '567', hanging: '283' })])); pulisciRuns(x.e);
        let t = paraText(x.e);
        if (manuale && !x.numId && !manualeNum) t = t.replace(/^\s*[•▪◦●\-–*]\s+/, '');
        if (numerato) {
          const chiave = x.numId || 'manuale';
          if (manualeNum) t = t.replace(/^\s*\(?\d{1,2}[.)]\s+/, '');
          numLista[chiave] = (numLista[chiave] || 0) + 1; t = numLista[chiave] + '.\t' + t;
        }
        if (t !== paraText(x.e)) testo(x.e, t);
        gruppo.push(x); return;
      }
      chiudiLista();
      const stOk = /^(PARAGRAPH|PARAGRAPHINDENT|NOTES|TestoArticolo)$/.test(x.stile);
      imposta(x.e, stOk ? x.stile : 'PARAGRAPH', x.math && !x.t.replace(/\s/g, '') ? [el('jc', { val: 'center' })] : [], stOk ? ['spacing', 'ind', 'jc', 'keepNext', 'keepLines'] : []);
      pulisciRuns(x.e);
    });
    chiudiLista();
    ordinaBibliografia(vociRef, Rv, nota);
    // v.206: "Table 4" → "Tab.4", "Figure 4" → "Fig.4"; numeri in formato anglosassone (testo e tabelle)
    { let nRif = 0, nNum = 0;
      const daSistemare = corpoP.concat(tabelleT.flatMap(t => desc(t, 'p')));
      daSistemare.forEach(p => {
        if (!p.parentNode) return;
        const st = wv(kid(kid(p, 'pPr', W) || p, 'pStyle', W), 'val');
        const t = Rv.testoVisibile(p).testo; if (!t.trim()) return;
        let nt = /^Caption1$|^TITLE/.test(st) ? t : rifTabFig(t);
        if (nt !== t) nRif++;
        const n2 = /^TITLE/.test(st) ? nt : numeriAnglo(nt);
        if (n2 !== nt) nNum++;
        if (n2 !== t) Rv.cambiaTesto(p, n2);
      });
      if (nRif) nota('fix', 'Richiami "Table/Figure N" → "Tab.N/Fig.N" in ' + nRif + (nRif === 1 ? ' paragrafo' : ' paragrafi') + ' (in revisione)');
      if (nNum) nota('fix', 'Numeri in formato anglosassone (virgola delle migliaia, punto decimale) in ' + nNum + (nNum === 1 ? ' paragrafo' : ' paragrafi') + ' (in revisione): controllare i casi dubbi come anni o codici');
    }
    controllaCitazioni(corpoP, vociRef, Rv, nota);
    if (testata) testataSentenceCase(testata, Rv, nota);
    // fonti tolte dalle didascalie → Image sources (se la sezione c'è), altrimenti nota
    if (fonti.length) {
      const righe = fonti.filter(f => f.tipo === 'Fig').sort((a, b) => a.num - b.num).map(f => 'Fig.' + f.num + ': ' + f.testo.charAt(0).toUpperCase() + f.testo.slice(1) + ';');
      if (titoloImg && righe.length) {
        let dopo = ultimoImgSrc || titoloImg;
        righe.forEach(t => { const np = Rv.nuovoParagrafo(null, t, [el('spacing', { after: '160', line: '240', lineRule: 'auto' }), el('jc', { val: 'both' })], null); const rr = desc(np, 'r')[0]; if (rr) { const rp = el('rPr', {}, [TAHOMA(), el('sz', { val: '16' }), el('szCs', { val: '16' })]); rr.insertBefore(rp, rr.firstChild); } dopo.parentNode.insertBefore(np, dopo.nextSibling); dopo = np; });
        nota('fix', 'Fonti tolte dalle didascalie e aggiunte in "Image sources" (in revisione): ' + righe.join(' '));
      } else nota('warn', 'Fonti tolte dalle didascalie: aggiungerle in "Image sources"', fonti.map(f => f.tipo + '.' + f.num + ': ' + f.testo).join(' · '));
    }
    if (!titoloImg) nota('warn', 'Sezione "Image sources" assente: aggiungerla se le figure hanno fonti');
    if (!info.some(x => x.tipo === 'p' && /^author'?s? profile/i.test(x.t))) nota('warn', 'Sezione "Author\'s profile" assente');
    // v.202: link solo come testo (anche DOI e URL della licenza)
    const link = togliLink(doc, Rv);
    if (link) nota('fix', link + (link === 1 ? ' collegamento tolto' : ' collegamenti tolti') + ' (resta solo il testo; stile e sottolineatura del link tolti in revisione)');
    // v.202: testata senza bordi e con righe che si allungano invece di tagliare il testo
    if (testata) testataLayout(testata, Rv, nota);
    const commenti = [];
    // intestazione delle pagine e piè di pagina (in revisione)
    const int = await intestazioniSulFile(z, meta, nota, info, Rv);
    OUT = doc;
    // v.202: niente testo tagliato: ciò che supera i limiti si segnala con un commento
    if (int && int.lungo && testata) { const pt = desc(testata, 'p').find(p => /^Paper(title|subtitle)$/.test(wv(kid(kid(p, 'pPr', W) || p, 'pStyle', W), 'val')) && paraText(p).trim()); if (pt) commenti.push([pt, 'Running head: the title is longer than 75 characters and may not fit on one line in the page header ("' + int.testo + '"). Please provide a short title.']); }
    if (testata) {
      const abs = desc(testata, 'p').filter(p => wv(kid(kid(p, 'pPr', W) || p, 'pStyle', W), 'val') === 'Abstract');
      const kwI = abs.findIndex(p => { const pr = p.previousSibling; return pr && /^keywords?\b/i.test(paraText(pr).trim()); });
      const pAbs = (kwI >= 0 ? abs.slice(0, kwI) : abs).filter(p => paraText(p).trim());
      const parole = pAbs.map(paraText).join(' ').trim().split(/\s+/).filter(Boolean).length;
      if (parole > 200 && pAbs[0]) commenti.push([pAbs[0], 'Abstract of ' + parole + ' words: the article header must fit on the first page. Please shorten the abstract to about 200 words.']);
    }
    if (commenti.length) { await aggiungiCommenti(z, doc, commenti); nota('warn', commenti.length + (commenti.length === 1 ? ' commento' : ' commenti') + ' per testi oltre i limiti (nessun testo è stato tagliato)', commenti.map(c => c[1]).join(' · ')); }
    z.file('word/document.xml', ser(doc));
    // revisioni visibili all'apertura
    if (z.file('word/settings.xml')) { const s = parse(await z.file('word/settings.xml').async('string')); }
    nota('fix', 'Impaginazione sul file in revisione: ' + [conta.stili + ' cambi di stile/paragrafo', conta.fmt + ' formattazioni dirette tolte', conta.testo + ' correzioni di testo', conta.did + ' didascalie' + (conta.spostate ? ' (' + conta.spostate + ' spostate sotto)' : ''), conta.vuoti + ' paragrafi vuoti tolti', conta.tab + ' tabelle'].join(', '));
    if (conta.img) nota(conta.ridotte ? 'warn' : 'fix', conta.img + (conta.img === 1 ? ' figura centrata' : ' figure centrate') + (conta.ridotte ? '; ' + conta.ridotte + ' ridotte a 15,3 cm e figure flottanti messe in linea: queste modifiche delle immagini NON sono revisioni (Word non le registra)' : ''));
    nota('warn', 'Controllare in Word con "Tutti i markup" e accettare/rifiutare; l\'impaginazione finale (pagine, buchi bianchi) si valuta in "Nessun markup"');
    const blob = await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
    return { blob, note };
  }
  const JC_STILE = { Table1: 'left', Table2: 'center' };

  /* v.201: bibliografia in ordine alfabetico (le voci fuori posto vengono cancellate e reinserite, in revisione) */
  function copiaAccettata(p, Rv) {                     // copia del paragrafo con le revisioni già accettate, poi tutta "inserita"
    const c = p.cloneNode(true);
    desc(c, 'del').forEach(d => { if (d.parentNode && d.parentNode.localName !== 'rPr') d.parentNode.removeChild(d); });
    desc(c, 'ins').forEach(i => { if (!i.parentNode) return; if (i.parentNode.localName === 'rPr') { i.parentNode.removeChild(i); return; } while (i.firstChild) i.parentNode.insertBefore(i.firstChild, i); i.parentNode.removeChild(i); });
    ['pPrChange', 'rPrChange'].forEach(n => desc(c, n).forEach(x => x.parentNode.removeChild(x)));
    desc(c, 'r').forEach(r => { if (!r.parentNode || r.parentNode.localName === 'ins') return; const w = Rv.segno('ins'); r.parentNode.insertBefore(w, r); w.appendChild(r); });
    let pPr = kid(c, 'pPr', W); if (!pPr) { pPr = el('pPr'); c.insertBefore(pPr, c.firstChild); }
    let rPr = kid(pPr, 'rPr', W); if (!rPr) { rPr = el('rPr'); pPr.appendChild(rPr); }
    kids(rPr, 'del', W).forEach(x => rPr.removeChild(x)); rPr.insertBefore(Rv.segno('ins'), rPr.firstChild);
    return c;
  }
  function ordinaBibliografia(voci, Rv, nota) {
    if (voci.length < 2) return;
    const chiave = p => paraText(p).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^[\s"“'‘(]+/, '').toLowerCase();
    const k = voci.map(chiave);
    const ordine = voci.map((p, i) => i).sort((a, b) => k[a].localeCompare(k[b], 'en') || a - b);
    const pos = []; ordine.forEach((orig, r) => { pos[orig] = r; });
    // sottosequenza crescente più lunga: quelle voci restano dove sono
    const n = voci.length, lun = Array(n).fill(1), prec = Array(n).fill(-1);
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (pos[j] < pos[i] && lun[j] + 1 > lun[i]) { lun[i] = lun[j] + 1; prec[i] = j; }
    let fine = 0; for (let i = 1; i < n; i++) if (lun[i] > lun[fine]) fine = i;
    const ferme = new Set(); for (let i = fine; i >= 0; i = prec[i]) ferme.add(i);
    const spostare = voci.map((p, i) => i).filter(i => !ferme.has(i)).sort((a, b) => pos[a] - pos[b]);   // in ordine: ognuna va prima della voce ferma successiva
    if (!spostare.length) return;
    const nuove = [];
    spostare.forEach(i => {
      // si inserisce prima della prima voce ferma che viene dopo in ordine alfabetico
      const dopo = [...ferme].filter(j => pos[j] > pos[i]).sort((a, b) => pos[a] - pos[b])[0];
      const copia = copiaAccettata(voci[i], Rv);
      if (dopo != null) voci[dopo].parentNode.insertBefore(copia, voci[dopo]);
      else { const ultima = [...ferme].sort((a, b) => pos[b] - pos[a])[0]; voci[ultima].parentNode.insertBefore(copia, voci[ultima].nextSibling); }
      Rv.cancellaParagrafo(voci[i]);
      nuove[i] = copia;
    });
    nuove.forEach((c, i) => { if (c) voci[i] = c; });   // v.205: i controlli successivi lavorano sulle copie reinserite
    nota('fix', 'Bibliografia in ordine alfabetico: ' + spostare.length + (spostare.length === 1 ? ' voce spostata' : ' voci spostate') + ' (cancellate e reinserite al posto giusto, in revisione)', spostare.map(i => paraText(voci[i]).slice(0, 60)).join(' · '));
  }
  /* v.201: sentence case del titolo (testata e How to cite) e keywords con la sola prima lettera maiuscola */
  function testataSentenceCase(tbl, Rv, nota) {
    const ps = desc(tbl, 'p'), stile = p => wv(kid(kid(p, 'pPr', W) || p, 'pStyle', W), 'val');
    const cambiati = [];
    ps.forEach((p, i) => {
      const t = paraText(p);
      if (/^Paper(title|subtitle)$/.test(stile(p)) && t.trim() && !/\(style|x{4}/i.test(t)) {
        // v.203: titolo spezzato su più righe: dopo i due punti si continua in minuscolo (salvo eccezioni)
        const prev = i > 0 ? ps[i - 1] : null, segue = prev && /^Paper(title|subtitle)$/.test(stile(prev)) && /:\s*$/.test(paraText(prev));
        let nt = segue ? sentenceCase('X ' + t).slice(2) : sentenceCase(t);
        if (!segue) nt = nt.replace(/^(\s*)(\p{Ll})/u, (a, b, c) => b + c.toUpperCase());
        if (nt !== t && Rv.cambiaTesto(p, nt)) cambiati.push(stile(p) === 'Papertitle' ? 'titolo' : 'sottotitolo');
      }
      const m = t.match(/^(.*?\((?:\d{4}|x{4})\)\.\s)(.+?)(\.\s*TeMA\b.*)$/);
      if (m && /how to cite/i.test(ps.slice(Math.max(0, i - 3), i).map(paraText).join(' ') + ' ' + t)) { const nt = m[1] + sentenceCase(m[2]) + m[3]; if (nt !== t && Rv.cambiaTesto(p, nt)) cambiati.push('How to cite'); }
    });
    // keywords: dopo l'etichetta "Keywords" (o sulla stessa riga)
    let dopoEtichetta = false;
    ps.forEach(p => {
      const t = paraText(p), tt = t.trim();
      const mk = tt.match(/^keywords?\s*(?::|\.|$)\s*(.*)$/i);
      let corpo = null, pref = '';
      if (mk) { if (mk[1]) { corpo = mk[1]; pref = t.slice(0, t.length - mk[1].length); } else { dopoEtichetta = true; return; } }
      else if (dopoEtichetta && tt) { corpo = t; dopoEtichetta = false; }
      if (corpo == null) return;
      const kw = corpo.split(/\s*[;,]\s*/).filter(Boolean).map(k => { const s = sentenceCase(k.trim()); return s.charAt(0).toUpperCase() + s.slice(1); });
      const nt = pref + kw.join('; ');
      if (nt !== t && Rv.cambiaTesto(p, nt)) cambiati.push('keywords');
    });
    if (cambiati.length) nota('fix', 'Sentence case in revisione: ' + [...new Set(cambiati)].join(', '));
  }

  /* v.202: collegamenti → solo testo (w:hyperlink e campi HYPERLINK tolti; stile/sottolineatura/colore del link tolti in revisione) */
  function togliLink(doc, Rv) {
    let n = 0;
    desc(doc, 'hyperlink').forEach(h => { const par = h.parentNode; while (h.firstChild) par.insertBefore(h.firstChild, h); par.removeChild(h); n++; });
    // campi HYPERLINK: si tolgono codice e delimitatori, resta il risultato
    desc(doc, 'instrText').filter(t => /^\s*HYPERLINK\b/i.test(t.textContent)).forEach(t => {
      const rIstr = t.parentNode; if (!rIstr || !rIstr.parentNode) return;
      let r = rIstr; while (r.previousSibling && !(desc(r, 'fldChar')[0] && wv(desc(r, 'fldChar')[0], 'fldCharType') === 'begin')) r = r.previousSibling;
      const da = [], fine = [];
      let x = r, fase = 0;
      while (x) { const fc = x.nodeType === 1 && desc(x, 'fldChar')[0]; const ty = fc ? wv(fc, 'fldCharType') : '';
        if (ty === 'begin' || ty === 'separate' || (fase === 0 && x.nodeType === 1 && desc(x, 'instrText').length)) da.push(x);
        if (ty === 'separate') fase = 1;
        if (ty === 'end') { da.push(x); break; }
        x = x.nextSibling; }
      da.forEach(e => e.parentNode && e.parentNode.removeChild(e)); n++;
    });
    desc(doc, 'r').forEach(r => {
      const rp = kid(r, 'rPr', W), st = rp && kid(rp, 'rStyle', W);
      if (!st || !/hyperlink|collegamento/i.test(wv(st, 'val'))) return;
      Rv.cambiaRPr(r, rPr => { [...rPr.childNodes].forEach(c => { if (c.nodeType === 1 && (c.localName === 'rStyle' || c.localName === 'u' || c.localName === 'color')) rPr.removeChild(c); }); });
    });
    return n;
  }
  /* v.202: testata senza bordi; righe ad altezza fissa → "almeno", così il testo non viene tagliato */
  function testataLayout(tbl, Rv, nota) {
    // v.203b: i bordi si tolgono solo dai campi verdi di Abstract, Keywords e How to cite; il resto della tabella resta com'è
    let bordi = 0, righe = 0;
    const stile = p => wv(kid(kid(p, 'pPr', W) || p, 'pStyle', W), 'val');
    kids(tbl, 'tr', W).forEach(tr => {
      const h = kid(kid(tr, 'trPr', W) || tr, 'trHeight', W);
      if (h && wv(h, 'hRule') === 'exact') { Rv.cambiaProp(tr, 'trPr', trPr => { const hh = kid(trPr, 'trHeight', W); hh.setAttributeNS(W, 'w:hRule', 'atLeast'); }, ORDINE_TRPR); righe++; }
      const ps = desc(tr, 'p');
      const verde = ps.some(p => /^Abstract(title)?$/.test(stile(p))) || /\b(abstract|keywords?|how to cite)\b/i.test(ps.map(paraText).join(' '));
      if (!verde) return;
      // il bordo in comune con la riga sopra (non verde) è anche il bordo superiore del campo verde: si toglie solo quel lato
      const su = tr.previousSibling && tr.previousSibling.nodeType === 1 && tr.previousSibling.localName === 'tr' ? tr.previousSibling : null;
      if (su && !su.__verde) kids(su, 'tc', W).forEach(tc => {
        const tb = kid(kid(tc, 'tcPr', W) || tc, 'tcBorders', W), bb = tb && kid(tb, 'bottom', W);
        if (!(bb && /^(nil|none)$/.test(wv(bb, 'val'))) && Rv.cambiaProp(tc, 'tcPr', tcPr => { let t2 = kid(tcPr, 'tcBorders', W); if (!t2) { t2 = el('tcBorders'); tcPr.appendChild(t2); } kids(t2, 'bottom', W).forEach(x => t2.removeChild(x)); t2.appendChild(nessuno('bottom')); ordina(t2, ['top', 'start', 'left', 'bottom', 'end', 'right', 'insideH', 'insideV', 'tl2br', 'tr2bl']); }, ORDINE_TCPR)) bordi++;
      });
      tr.__verde = true;
      kids(tr, 'tc', W).forEach(tc => {
        const tb = kid(kid(tc, 'tcPr', W) || tc, 'tcBorders', W);
        const giaSenza = tb && ['top', 'left', 'bottom', 'right'].every(n => { const b = kid(tb, n, W); return b && /^(nil|none)$/.test(wv(b, 'val')); });
        if (!giaSenza && Rv.cambiaProp(tc, 'tcPr', tcPr => { kids(tcPr, 'tcBorders', W).forEach(x => tcPr.removeChild(x)); tcPr.appendChild(el('tcBorders', {}, ['top', 'left', 'bottom', 'right'].map(nessuno))); }, ORDINE_TCPR)) bordi++;
      });
    });
    if (bordi || righe) nota('fix', 'Testata: ' + [bordi ? 'bordi tolti dai campi verdi di Abstract, Keywords e How to cite' : '', righe ? righe + ' righe ad altezza fissa rese "almeno" (si allungano con il testo, nulla viene tagliato)' : ''].filter(Boolean).join('; ') + ' (in revisione)');
  }
  /* v.202: commenti Word (autore Revisore TeMA) */
  async function aggiungiCommenti(z, doc, lista) {
    const CN = 'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml';
    const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments';
    let cx = z.file('word/comments.xml') ? parse(await z.file('word/comments.xml').async('string')) : parse('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments xmlns:w="' + W + '"/>');
    if (!z.file('word/comments.xml')) {
      const rels = parse(await z.file('word/_rels/document.xml.rels').async('string'));
      if (![...rels.getElementsByTagNameNS(PR, 'Relationship')].some(r => r.getAttribute('Type') === RT)) { const r = rels.createElementNS(PR, 'Relationship'); r.setAttribute('Id', 'rIdTeMAcom'); r.setAttribute('Type', RT); r.setAttribute('Target', 'comments.xml'); rels.documentElement.appendChild(r); z.file('word/_rels/document.xml.rels', ser(rels)); }
      const ct = parse(await z.file('[Content_Types].xml').async('string'));
      if (![...ct.getElementsByTagNameNS(CT, 'Override')].some(o => o.getAttribute('PartName') === '/word/comments.xml')) { const o = ct.createElementNS(CT, 'Override'); o.setAttribute('PartName', '/word/comments.xml'); o.setAttribute('ContentType', CN); ct.documentElement.appendChild(o); z.file('[Content_Types].xml', ser(ct)); }
    }
    let id = Math.max(-1, ...[...cx.getElementsByTagNameNS(W, 'comment')].map(c => +wv(c, 'id') || 0), ...desc(doc, 'commentRangeStart').map(c => +wv(c, 'id') || 0)) + 1;
    const data = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const mk = (d, tag, a) => { const e = d.createElementNS(W, 'w:' + tag); for (const k in (a || {})) e.setAttributeNS(W, 'w:' + k, a[k]); return e; };
    lista.forEach(([p, testo]) => {
      const c = mk(cx, 'comment', { id: String(id), author: 'Revisore TeMA', date: data, initials: 'TeMA' });
      const cp = mk(cx, 'p'); const r1 = mk(cx, 'r'); r1.appendChild(mk(cx, 'annotationRef')); cp.appendChild(r1);
      const r2 = mk(cx, 'r'); const t = mk(cx, 't'); t.setAttribute('xml:space', 'preserve'); t.textContent = testo; r2.appendChild(t); cp.appendChild(r2);
      c.appendChild(cp); cx.documentElement.appendChild(c);
      const pPr = kid(p, 'pPr', W);
      p.insertBefore(mk(doc, 'commentRangeStart', { id: String(id) }), pPr ? pPr.nextSibling : p.firstChild);
      p.appendChild(mk(doc, 'commentRangeEnd', { id: String(id) }));
      const rr = mk(doc, 'r'); rr.appendChild(mk(doc, 'commentReference', { id: String(id) })); p.appendChild(rr);
      id++;
    });
    z.file('word/comments.xml', ser(cx));
  }

  /* v.205: citazioni senza voce in bibliografia e voci mai citate → evidenziate in giallo (in revisione) */
  function controllaCitazioni(corpo, voci, Rv, nota) {
    voci = voci.filter(p => p.parentNode && !(kid(kid(p, 'pPr', W) || p, 'rPr', W) && kid(kid(kid(p, 'pPr', W), 'rPr', W), 'del', W)));
    if (!voci.length) return;
    const norm = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const refs = voci.map(p => { const t = Rv.testoVisibile(p).testo; const m = t.match(/\((\d{4})([a-z]?)\)/); return { p, t, anno: m ? m[1] : '', suf: m ? m[2] : '', autori: norm(m ? t.slice(0, m.index) : t.slice(0, 120)), primo: norm((t.split(/[,(]/)[0] || '').trim()) }; });
    const reC = /([A-ZÀ-ÝĀ-Ž][\p{L}'’\-]+(?:\s(?:[A-ZÀ-ÝĀ-Ž][\p{L}'’\-]+|de|da|di|del|van|von|der|la|le|dos))*)(?:,?\s(?:et al\.?|&|and)\s?(?:[A-ZÀ-ÝĀ-Ž][\p{L}'’\-]+)?)?(?:,\s|\s\()(\d{4})([a-z]?)(?![\d])/gu;
    const VIA = /^(Fig|Figs|Tab|Table|Figure|In|The|See|Since|From|Section|Eq|Equation|Chapter|Law|Decree|Act|Regulation|Directive|Agenda|Report|Census|ISTAT|Istat|January|February|March|April|May|June|July|August|September|October|November|December|Accessed|Retrieved|Year)$/;
    const citate = new Set(); let senzaVoce = 0;
    corpo.forEach(p => {
      if (!p.parentNode) return;
      const { testo } = Rv.testoVisibile(p); const da = [];
      let m; reC.lastIndex = 0;
      while ((m = reC.exec(testo))) {
        const nomi = m[1].split(/\s/), sur = nomi[nomi.length - 1];
        if (VIA.test(nomi[0]) || VIA.test(sur)) continue;
        const s = norm(sur), cand = refs.filter(r => r.anno === m[2] && (!m[3] || !r.suf || r.suf === m[3]) && (r.primo.includes(s) || r.autori.includes(s)));
        if (cand.length) cand.forEach(r => citate.add(r)); else da.push([m.index, m.index + m[0].length]);
      }
      da.reverse().forEach(([a, b]) => { if (Rv.evidenzia(p, a, b)) senzaVoce++; });
    });
    let maiCitate = 0;
    refs.forEach(r => { if (!citate.has(r) && r.anno) { const t = Rv.testoVisibile(r.p).testo; if (t.trim() && Rv.evidenzia(r.p, 0, t.length)) maiCitate++; } });
    if (senzaVoce || maiCitate) nota('warn', 'Evidenziate in giallo (in revisione): ' + [senzaVoce ? senzaVoce + (senzaVoce === 1 ? ' citazione senza voce in bibliografia' : ' citazioni senza voce in bibliografia') : '', maiCitate ? maiCitate + (maiCitate === 1 ? ' voce di bibliografia mai citata nel testo' : ' voci di bibliografia mai citate nel testo') : ''].filter(Boolean).join(' e ') + '. Controllare anche a mano: nomi scritti diversamente o anni sbagliati risultano come mancanti');
    else nota('fix', 'Citazioni e bibliografia: tutte le citazioni hanno una voce e tutte le voci sono citate');
  }

  /* v.206: richiami a tabelle e figure */
  function rifTabFig(t) {
    return t
      .replace(/\b(Tables|Figures|Figs\.?)\s*(\d+)\s*(and|&|,)\s*(\d+)/g, (m, w, a, c, b) => { const T = /^T/.test(w) ? 'Tab.' : 'Fig.'; return T + a + (c === ',' ? ', ' : ' ' + c + ' ') + T + b; })
      .replace(/\b(Tables?|Figures?|Figs?\.?|Tab\.)\s*(\d+)(\s*[-–]\s*(\d+))?/gi, (m, w, a, r, b) => { if (/^tab\.$/i.test(w) && !/\s/.test(m.slice(w.length, w.length + 1)) && w === 'Tab.') return m; const T = /^t/i.test(w) ? 'Tab.' : 'Fig.'; return T + a + (b ? '-' + b : ''); });
  }
  /* v.206: numerazione anglosassone: 1.234,5 → 1,234.5; 3,5 → 3.5; 15000 → 15,000 (numeri di 4 cifre tra 1000 e 2099 lasciati: possono essere anni) */
  function numeriAnglo(t) {
    const migliaia = d => d.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return t.replace(/(?<![\w.,\/\-:@#])(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d{1,2}|\d{4,}(?:\.\d+)?)(?![\w\/@]|[.,]\d)/g, (m) => {
      if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(m)) { const [int, dec] = m.split(','); return int.replace(/\./g, ',') + (dec ? '.' + dec : ''); }
      if (/^\d+,\d{1,2}$/.test(m)) return m.replace(',', '.');
      const [int, dec] = m.split('.');
      if (int.length === 4 && +int >= 1000 && +int <= 2099 && !dec) return m;   // probabile anno (anche citazioni storiche): resta
      return migliaia(int) + (dec ? '.' + dec : '');
    });
  }
  function tabellaSulFile(t, Rv, conta) {
    const righe = kids(t, 'tr', W);
    const soloImmagini = righe.length <= 2 && desc(t, 'drawing').length > 0;
    if (soloImmagini) return;
    const formula = righe.length === 1;
    conta.tab++;
    Rv.cambiaProp(t, 'tblPr', tblPr => {
      ['tblStyle', 'tblW', 'jc', 'tblBorders', 'tblLayout', 'tblInd', 'shd', 'tblpPr', 'tblOverlap'].forEach(n => kids(tblPr, n, W).forEach(x => tblPr.removeChild(x)));
      [el('tblW', { w: '5000', type: 'pct' }), el('jc', { val: 'center' }), el('tblBorders', {}, ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(b => el(b, { val: 'none', sz: '0', space: '0', color: 'auto' }))), el('tblLayout', { type: 'fixed' })].forEach(x => tblPr.appendChild(x));
    }, ORDINE_TBLPR);
    righe.forEach((tr, ri) => {
      const trPr0 = kid(tr, 'trPr', W), h0 = trPr0 && kid(trPr0, 'trHeight', W);
      if (!formula && !(h0 && +wv(h0, 'val') >= 280 && +wv(h0, 'val') <= 420 && wv(h0, 'hRule') !== 'exact')) Rv.cambiaProp(tr, 'trPr', trPr => { kids(trPr, 'trHeight', W).forEach(x => trPr.removeChild(x)); trPr.appendChild(el('trHeight', { val: '340', hRule: 'atLeast' })); }, ORDINE_TRPR);
      kids(tr, 'tc', W).forEach((tc, ci) => {
        const voluti = formula ? { top: 0, left: 0, bottom: 0, right: 0 } : ri === 0 ? { top: 0, left: 0, bottom: 1, right: 0 } : ri === righe.length - 1 ? { top: 1, left: 0, bottom: 1, right: 0 } : { top: 1, left: 0, bottom: 0, right: 0 };
        const tcPr0 = kid(tc, 'tcPr', W), tb0 = tcPr0 && kid(tcPr0, 'tcBorders', W), va0 = tcPr0 && kid(tcPr0, 'vAlign', W), sh0 = tcPr0 && kid(tcPr0, 'shd', W);
        const lato = n => { const b = tb0 && kid(tb0, n, W); if (!b) return null; return /^(nil|none)$/.test(wv(b, 'val')) ? 0 : 1; };
        const ok = tb0 && Object.keys(voluti).every(n => { const v = lato(n); return v === null ? voluti[n] === 0 : v === voluti[n]; }) && va0 && wv(va0, 'val') === 'center';   // v.201: l'ombreggiatura originale delle celle resta
        if (!ok) Rv.cambiaProp(tc, 'tcPr', tcPr => {
          ['tcBorders', 'vAlign'].forEach(n => kids(tcPr, n, W).forEach(x => tcPr.removeChild(x)));
          const b = formula ? ['top', 'left', 'bottom', 'right'].map(nessuno)
            : ri === 0 ? [nessuno('top'), nessuno('left'), bordi('bottom'), nessuno('right')]
              : ri === righe.length - 1 ? [bordi('top'), nessuno('left'), bordi('bottom'), nessuno('right')]
                : [bordi('top'), nessuno('left'), nessuno('bottom'), nessuno('right')];
          tcPr.appendChild(el('tcBorders', {}, b)); tcPr.appendChild(el('vAlign', { val: 'center' }));
        }, ORDINE_TCPR);
        kids(tc, 'p', W).forEach(p => {
          const voluto = formula ? null : (ri === 0 ? 'Table1' : 'Table2'), jcV = formula || ci > 0 ? 'center' : 'left';
          const pPr0 = kid(p, 'pPr', W), st0 = wv(pPr0 && kid(pPr0, 'pStyle', W), 'val');
          // v.201: nelle celle niente spaziatura prima/dopo (lo stile Table1/Table2 ne ha)
          const sp0 = pPr0 && kid(pPr0, 'spacing', W), spOk = sp0 && wv(sp0, 'before') === '0' && wv(sp0, 'after') === '0' && !wv(sp0, 'beforeLines') && !wv(sp0, 'afterLines');
          if (voluto && st0 === voluto) {                  // stile già giusto: solo allineamento e spaziatura, se serve
            const jc0 = pPr0 && kid(pPr0, 'jc', W), eff = jc0 ? wv(jc0, 'val') : JC_STILE[voluto];
            if (eff !== jcV || !spOk) Rv.cambiaPPr(p, pPr => { kids(pPr, 'jc', W).concat(kids(pPr, 'spacing', W)).forEach(c => pPr.removeChild(c)); pPr.appendChild(el('spacing', { before: '0', after: '0' })); if (JC_STILE[voluto] !== jcV) pPr.appendChild(el('jc', { val: jcV })); });
          } else Rv.cambiaPPr(p, pPr => {
            [...pPr.childNodes].forEach(c => { if (c.nodeType === 1 && !['rPr', 'sectPr', 'pPrChange'].includes(c.localName)) pPr.removeChild(c); });
            if (voluto) pPr.insertBefore(el('pStyle', { val: voluto }), pPr.firstChild);
            if (voluto) pPr.appendChild(el('spacing', { before: '0', after: '0' }));
            if (formula) pPr.appendChild(el('spacing', { before: '120', after: '120' }));
            if (!voluto || JC_STILE[voluto] !== jcV) pPr.appendChild(el('jc', { val: jcV }));
          });
          if (!formula) Rv.runsVisibili(p).forEach(r => Rv.cambiaRPr(r, rPr => [...rPr.childNodes].forEach(c => { if (c.nodeType !== 1 || !RPR_VIA.includes(c.localName)) return; const v = wv(c, 'val'); if (c.localName === 'rFonts' && /tahoma/i.test(wv(c, 'ascii'))) return; if ((c.localName === 'sz' || c.localName === 'szCs') && v === '16') return; if (c.localName === 'color' || c.localName === 'shd') return; if (c.localName === 'rStyle' && /footnote|nota|Rimando/i.test(v)) return; rPr.removeChild(c); })));   // v.201: colori originali conservati
        });
      });
    });
  }
  async function intestazioniSulFile(z, meta, nota, info, Rv) {
    const sigla = a => { const p = a.trim().replace(/\s+/g, ' ').split(' '); const c = p.pop(); return c + (p.length ? ' ' + p.map(x => x.split('-').map(y => y.charAt(0).toUpperCase() + '.').join('-')).join('') : ''); };
    // autori e titolo dalla testata del file
    const docXml = parse(await z.file('word/document.xml').async('string'));
    // v.203: il titolo può essere su più righe (Papertitle e/o Papersubtitle consecutive)
    const _ps = desc(docXml, 'p'), _st = p => wv(kid(kid(p, 'pPr', W) || p, 'pStyle', W), 'val');
    let _i = _ps.findIndex(p => /^Paper(title|subtitle)$/.test(_st(p)) && paraText(p).trim()); const _righe = [];
    while (_i >= 0 && _i < _ps.length && /^Paper(title|subtitle)$/.test(_st(_ps[_i]))) { const tx = paraText(_ps[_i]).trim(); if (tx) _righe.push(tx); _i++; }
    let _tit = _righe[0] || '';
    for (let k = 1; k < _righe.length && /:$/.test(_righe[k - 1]); k++) _tit += ' ' + _righe[k];   // titolo che continua dopo i due punti
    const pTit = _tit ? { testo: _tit } : null;
    const pAut = _ps.find(p => _st(p) === 'Authorname');
    let titolo = (meta.titolo || (pTit ? pTit.testo : '')).replace(/\s+/g, ' ').trim();
    let autori = meta.autori && meta.autori.length ? meta.autori : (pAut ? testoSenzaApici(pAut).split(/\s*(?:,|;|&|\band\b)\s*/).map(pulisciNome).filter(n => n.split(' ').length >= 2) : []);
    if (/\(style|x{4}/i.test(titolo)) titolo = '';
    autori = autori.filter(a => !/^name surname$|surname/i.test(a.trim()));
    const nomi = autori.map(sigla);
    const chi = nomi.length > 2 ? nomi[0] + ' et al.' : nomi.join(' & ');      // v.201: due autori uniti da &
    if (titolo) titolo = sentenceCase(titolo);                                    // v.201: sentence case anche nell'intestazione (anche dopo i due punti)
    const lungo = titolo.length > 75;                                             // v.202: il titolo non si accorcia più: commento
    for (const f of Object.keys(z.files).filter(n => /^word\/header\d+\.xml$/.test(n))) {
      const d = parse(await z.file(f).async('string')); OUT = d; let cambiato = false;
      for (const p of desc(d, 'p')) {
        const t = paraText(p).trim();
        // v.203: anche intestazioni senza stile HEADING: riga "Autori - Titolo"
        const ini = titolo ? titolo.slice(0, 12).toLowerCase() : '';
        if (!(wv(kid(kid(p, 'pPr', W) || p, 'pStyle', W), 'val') === 'HEADING' || /Paper Title|\(style:/.test(t) || (/\s[-–]\s/.test(t) && t.length > 15 && (!ini || t.toLowerCase().includes(ini) || /et al\.|&/.test(t))))) continue;
        if (!t && !chi) continue;
        if (chi && titolo) { const nuovo = chi + ' - ' + titolo; if (Rv.cambiaTesto(p, nuovo)) cambiato = true; }
      }
      if (cambiato) z.file(f, ser(d));
    }
    if (chi && titolo) nota('fix', 'Intestazione delle pagine (in revisione): "' + chi + ' - ' + titolo + '"');
    else nota('warn', 'Intestazione delle pagine: autori o titolo non trovati nella testata del file');
    // v.206: piè di pagina "TeMA - Journal of Land Use Mobility and Environment N (anno)" come nella testata
    const rigaNum = _ps.map(p => paraText(p).trim()).find(t => /^TeMA\s+\S+\s*\(\d{4}\)/.test(t));
    const mNum = rigaNum && rigaNum.match(/^TeMA\s+(\S+)\s*\((\d{4})\)/);
    if (mNum) {
      const piede = 'TeMA - Journal of Land Use Mobility and Environment ' + mNum[1] + ' (' + mNum[2] + ')';
      let fatti = 0;
      for (const f of Object.keys(z.files).filter(n => /^word\/footer\d+\.xml$/.test(n))) {
        const d = parse(await z.file(f).async('string')); OUT = d; let cambiato = false;
        for (const p of desc(d, 'p')) {
          const t = Rv.testoVisibile(p).testo, i = t.search(/TeMA\s*[-–]?\s*Journal of Land Use/i);
          if (i < 0) continue;
          const nuovo = t.slice(0, i) + piede;
          if (nuovo !== t && Rv.cambiaTesto(p, nuovo)) { cambiato = true; fatti++; }
        }
        if (cambiato) z.file(f, ser(d));
      }
      if (fatti) nota('fix', 'Piè di pagina (in revisione): "' + piede + '"' + (/x/i.test(mNum[1]) ? ' — numero ancora da completare nella testata' : ''));
    } else nota('warn', 'Piè di pagina: riga "TeMA N (anno)" non trovata nella testata, piè di pagina non aggiornato');
    return { lungo: !!(chi && titolo && lungo), testo: titolo };
  }

  window.TeMAImpagina = { impagina, impaginaSulFile, TEMPLATE };
})();
