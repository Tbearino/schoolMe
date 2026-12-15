// Uvoz iz e-študija (eCampus): obvestila, e-učilnice, e-gradiva
// Deluje na shranjeni strani (.mhtml / .html) ali prek zaznamka "Pošlji v schoolMe"

// iz .mht/.mhtml potegne HTML del (quoted-printable ali base64)
export function mhtToHtml(txt) {
  const b = (txt.slice(0, 4000).match(/boundary="?([^"\r\n;]+)"?/i) || [])[1];
  if (!b) return txt;
  for (const part of txt.split('--' + b)) {
    const i = part.search(/\r?\n\r?\n/);
    if (i < 0) continue;
    const head = part.slice(0, i), body = part.slice(i).replace(/^\s+/, '');
    if (!/content-type:\s*text\/html/i.test(head)) continue;
    let bytes;
    if (/content-transfer-encoding:\s*quoted-printable/i.test(head)) {
      const s = body.replace(/=\r?\n/g, ''); bytes = [];
      for (let k = 0; k < s.length; k++) {
        if (s[k] === '=' && /^[0-9A-F]{2}$/i.test(s.substr(k + 1, 2))) { bytes.push(parseInt(s.substr(k + 1, 2), 16)); k += 2; }
        else bytes.push(s.charCodeAt(k) & 255);
      }
    } else if (/content-transfer-encoding:\s*base64/i.test(head)) {
      const bin = atob(body.replace(/\s+/g, '')); bytes = [...bin].map(c => c.charCodeAt(0));
    } else return body;
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  }
  return txt;
}

// izvleče podatke iz DOM-a e-študija (ista logika kot zaznamek)
export function extract(doc) {
  const q = (e, s) => e.querySelector(s), t = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
  const href = a => (a && a.getAttribute('href')) || '';
  return {
    c: [...doc.querySelectorAll('a.tile.classroom')].map(a => ({ t: t(q(a, '.tileDesc1')) || a.getAttribute('title') || '', m: t(q(a, '.tileDesc2')), u: href(a), n: t(q(a, '.tileNum1')), a: t(q(a, '.tileNum2')) })),
    g: [...doc.querySelectorAll('a.tile.econtent')].map(a => ({ t: t(q(a, '.tileDesc1')) || a.getAttribute('title') || '', u: href(a), p: t(q(a, '.tileDesc2')) })),
    o: [...doc.querySelectorAll('.tile.news')].map(x => ({ t: t(q(x, '.name')), d: t(q(x, '.tileAdditionalTxt')), u: href(q(x, 'a.moreBtn')) })),
    k: classroom(doc),
  };
}
// stran e-učilnice predmeta: aktivnosti (gradiva, roki) in zadnje teme foruma
function classroom(doc) {
  const q = (e, s) => e.querySelector(s), t = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
  const name = t(q(doc, '.eClassroomName'));
  if (!name) return null;
  const sid = ((doc.documentElement.innerHTML.match(/skupina_id=(\d+)/) || [])[1]) || '';
  const acts = [...doc.querySelectorAll('.activityList a.tile')].map(a => ({
    t: t(q(a, '.name')), u: a.getAttribute('href') || '', sub: /repSubActivitesList/.test(a.id || ''),
    from: t(q(a, '.tileNumB .tileNum1')), to: t(q(a, '.tileNumB .tileNum2')).replace(/^-\s*/, ''),
    p: ((q(a, '.tileProgress') || {}).getAttribute?.('style') || '').match(/width:\s*(\d+)/)?.[1] || '',
  })).filter(x => x.t);
  const seen = {}, forum = [];
  doc.querySelectorAll('tr a[href*="SeznamSporocil"]').forEach(a => {
    const u = a.getAttribute('href'), tr = a.closest('tr'), d = t(tr && tr.lastElementChild);
    if (seen[u]) { if (d > seen[u].d) seen[u].d = d; return; }
    seen[u] = { t: t(a), u, d }; forum.push(seen[u]);
  });
  return { name, sid, acts, forum: forum.slice(0, 8) };
}

export const fromFile = async file => {
  const html = mhtToHtml(await file.text());
  return extract(new DOMParser().parseFromString(html, 'text/html'));
};

// zaznamek: na strani e-študija prebere ploščice in odpre schoolMe s podatki v #
export const bookmarklet = origin => `javascript:(()=>{const q=(e,s)=>e.querySelector(s),t=e=>e?e.textContent.replace(/\\s+/g,' ').trim():'',h=a=>a?a.getAttribute('href')||'':'';const d={c:[...document.querySelectorAll('a.tile.classroom')].map(a=>({t:t(q(a,'.tileDesc1'))||a.title,m:t(q(a,'.tileDesc2')),u:h(a),n:t(q(a,'.tileNum1')),a:t(q(a,'.tileNum2'))})),g:[...document.querySelectorAll('a.tile.econtent')].map(a=>({t:t(q(a,'.tileDesc1'))||a.title,u:h(a),p:t(q(a,'.tileDesc2'))})),o:[...document.querySelectorAll('.tile.news')].map(x=>({t:t(q(x,'.name')),d:t(q(x,'.tileAdditionalTxt')),u:h(q(x,'a.moreBtn'))}))};const n=t(q(document,'.eClassroomName'));if(n){const f={};d.k={name:n,sid:(location.href.match(/skupina_id=(\\d+)/)||[])[1]||'',acts:[...document.querySelectorAll('.activityList a.tile')].map(a=>({t:t(q(a,'.name')),u:h(a),sub:/repSubActivitesList/.test(a.id),from:t(q(a,'.tileNumB .tileNum1')),to:t(q(a,'.tileNumB .tileNum2')).replace(/^-\\s*/,''),p:((q(a,'.tileProgress')||{}).style||{}).width||''})).filter(x=>x.t),forum:[]};document.querySelectorAll('tr a[href*=SeznamSporocil]').forEach(a=>{const u=h(a);if(f[u])return;f[u]=1;const tr=a.closest('tr');d.k.forum.push({t:t(a),u,d:t(tr&&tr.lastElementChild)})});d.k.forum=d.k.forum.slice(0,8)}if(!d.c.length&&!d.g.length&&!d.o.length&&!d.k){alert('Odpri domačo stran e-študija in poskusi znova.');return}location.href='${origin}/#estudij='+encodeURIComponent(JSON.stringify(d))})()`;

// d.m.yyyy -> yyyy-mm-dd
export const isoDate = s => { const m = String(s).match(/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
// "Predmet Strateški management (MII; MM) 26_27" -> "strateški management"
export const normName = s => String(s).replace(/^predmet\s+/i, '').replace(/\(.*?\)/g, '').replace(/\b\d{2}_\d{2}\b/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
