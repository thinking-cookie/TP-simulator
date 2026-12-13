// Builds the public "What's new" page (/updates) from CHANGELOG.md. Called by build-site.mjs at every deploy.
// Only dated releases ("## 2026-12-05" or "## 2026-12-05: title") are published, newest first, numbered
// Version 1, 2, 3… from the oldest. Sections without a date ("## Unreleased …") stay hidden until they are dated.
// CHANGELOG.md markup understood: "**Group title**" lines, "- " bullets, plain paragraphs, **bold**, `code`, [text](url).
import { readFileSync } from 'node:fs';

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = s => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/`(.+?)`/g, '<code>$1</code>')
  .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
const DATE = /^(\d{4})-(\d{2})-(\d{2})(?:\s*[:·-]\s*(.+))?$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Returns the dated releases, oldest first: [{ date, title, version, blocks: [{ kind: 'group'|'list'|'p', ... }] }].
export function parseChangelog(md) {
  const releases = []; let cur = null;
  for (const raw of md.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    const h = /^##\s+(.+)$/.exec(line);
    if (h) {
      const d = DATE.exec(h[1].trim());
      cur = d ? { date: `${d[1]}-${d[2]}-${d[3]}`, title: d[4] || '', blocks: [] } : null;   // undated: hidden
      if (cur) releases.push(cur);
      continue;
    }
    if (!cur || !line.trim() || /^#\s/.test(line)) continue;
    const g = /^\*\*(.+)\*\*$/.exec(line.trim());
    const b = /^\s*[-*]\s+(.+)$/.exec(line);
    const last = cur.blocks[cur.blocks.length - 1];
    if (g) cur.blocks.push({ kind: 'group', text: g[1] });
    else if (b) { if (last && last.kind === 'list') last.items.push(b[1]); else cur.blocks.push({ kind: 'list', items: [b[1]] }); }
    else cur.blocks.push({ kind: 'p', text: line.trim() });
  }
  releases.sort((a, b) => a.date.localeCompare(b.date));
  releases.forEach((r, i) => { r.version = i + 1; });
  return releases;
}

const fmtDate = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };

export function renderPage(releases) {
  const newest = [...releases].reverse();
  const cards = newest.map((r, i) => {
    const groups = r.blocks.filter(b => b.kind === 'group').map(b => b.text);
    const body = r.blocks.map(b => b.kind === 'group' ? `<h3>${inline(b.text)}</h3>`
      : b.kind === 'list' ? `<ul>${b.items.map(t => `<li>${inline(t)}</li>`).join('')}</ul>`
      : `<p class="note">${inline(b.text)}</p>`).join('\n      ');
    return `  <article class="rel${i === 0 ? ' latest' : ''}" id="v${r.version}">
    <div class="dot" aria-hidden="true"></div>
    <header>
      <span class="ver">Version ${r.version}</span>${i === 0 ? '<span class="now">Latest</span>' : ''}
      <time datetime="${r.date}">${fmtDate(r.date)}</time>
    </header>
    ${r.title ? `<h2>${inline(r.title)}</h2>` : groups.length ? `<h2>${groups.slice(0, 3).map(inline).join(' · ')}</h2>` : ''}
    <details${i === 0 ? ' open' : ''}><summary>${i === 0 ? 'What changed' : 'Show what changed'}</summary>
      ${body}
    </details>
  </article>`;
  }).join('\n');
  const latest = newest[0];
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>What's new · TP Circuit Trainer</title>
<meta name="description" content="Every update to the TP Circuit Trainer, newest first.">
<!-- Generated from CHANGELOG.md by scripts/changelog-page.mjs at deploy. Edit CHANGELOG.md, not this file. -->
<style>
  :root{--bg:#111418;--panel:#191d23;--raise:#21262e;--line:#2c333d;--fg:#eceef1;--muted:#98a1ad;--accent:#f6c915;--ok:#3fca8b;--sky:#62ccff;color-scheme:dark}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,'Segoe UI',sans-serif;font-size:15px;line-height:1.5;padding:20px max(16px,env(safe-area-inset-left)) 40px}
  main{max-width:640px;margin:0 auto}
  .top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
  .top a{color:var(--sky);font-weight:700;text-decoration:none}
  h1{font-size:30px;line-height:1.1;margin:18px 0 4px}
  .sub{color:var(--muted);margin:0 0 22px}
  .line{position:relative;padding-left:26px}
  .line::before{content:"";position:absolute;left:7px;top:8px;bottom:8px;width:2px;background:var(--line)}
  .rel{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px 16px;margin-bottom:14px}
  .rel.latest{border-color:var(--accent)}
  .dot{position:absolute;left:-25px;top:18px;width:14px;height:14px;border-radius:50%;background:var(--bg);border:2px solid var(--muted)}
  .latest .dot{background:var(--accent);border-color:var(--accent);box-shadow:0 0 0 4px rgba(246,201,21,.18)}
  header{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .ver{font-weight:800;font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:var(--accent)}
  .now{font-size:11px;font-weight:800;color:#16181b;background:var(--ok);border-radius:4px;padding:1px 6px}
  time{color:var(--muted);font-size:13px;margin-left:auto}
  h2{font-size:17px;margin:6px 0 4px;line-height:1.3}
  h3{font-size:14px;margin:14px 0 4px;color:var(--fg)}
  details summary{cursor:pointer;color:var(--sky);font-size:14px;font-weight:700;margin-top:6px}
  details[open] summary{margin-bottom:2px}
  ul{margin:4px 0 0;padding-left:20px} li{margin:3px 0;color:#d4d8de}
  .note{color:var(--muted);font-size:14px;margin:12px 0 0}
  code{background:var(--raise);border-radius:4px;padding:0 4px;font-size:13px}
  a{color:var(--sky)} a:focus-visible,summary:focus-visible{outline:2px solid var(--sky);outline-offset:2px}
  .empty{color:var(--muted)}
</style>
</head>
<body>
<main>
  <div class="top"><b>TP Circuit Trainer</b><a href="/">Back to the trainer →</a></div>
  <h1>What's new</h1>
  <p class="sub">${latest ? `Now on version ${latest.version}, updated ${fmtDate(latest.date)}.` : 'No updates yet.'} Every change to the trainer, newest first.</p>
  <div class="line">
${cards || '  <p class="empty">No updates yet.</p>'}
  </div>
</main>
</body>
</html>
`;
}

export function buildUpdatesPage(changelogPath) {
  return renderPage(parseChangelog(readFileSync(changelogPath, 'utf8')));
}
