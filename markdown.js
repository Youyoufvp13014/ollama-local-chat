"use strict";

/* =========================================================
   3. MARKDOWN -> HTML (renderer maison, sans dépendance)
   ========================================================= */
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

// Styles en ligne : `code`, **gras**, *italique*, ~~barré~~, [texte](lien)
function inline(s) {
  const codes = [];
  let t = esc(s);
  t = t.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(c); return "\u0000" + (codes.length - 1) + "\u0000"; });
  t = t.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/(^|[^\w*])\*([^*\n]+)\*(?![\w*])/g, "$1<em>$2</em>");
  t = t.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  t = t.replace(/\u0000(\d+)\u0000/g, (_, i) => "<code>" + codes[+i] + "</code>");
  return t;
}

function renderTable(rows) {
  const cells = r => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
  const head = cells(rows[0]);
  const body = rows.slice(2).map(cells);
  return '<div class="tbl"><table><thead><tr>' +
    head.map(h => "<th>" + inline(h) + "</th>").join("") +
    "</tr></thead><tbody>" +
    body.map(r => "<tr>" + r.map(c => "<td>" + inline(c) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div>";
}

// Blocs de texte (hors code)
function renderTextBlock(text) {
  const lines = text.split("\n");
  let html = "", i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) { i++; continue; }

    // Titres
    const h = /^(#{1,6})\s+(.+)$/.exec(line);
    if (h) {
      const lvl = Math.min(h[1].length + 2, 6);
      html += `<h${lvl}>${inline(h[2])}</h${lvl}>`;
      i++; continue;
    }

    // Séparateur
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { html += "<hr>"; i++; continue; }

    // Tableau
    if (/^\s*\|.*\|\s*$/.test(line) && lines[i + 1] && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
      html += renderTable(rows); continue;
    }

    // Citation
    if (/^\s*>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, "")); i++;
      }
      html += "<blockquote>" + renderTextBlock(buf.join("\n")) + "</blockquote>";
      continue;
    }

    // Listes
    if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const items = [];
      while (i < lines.length && /^\s*(?:[-*+]|\d+[.)])\s+/.test(lines[i])) {
        let item = lines[i].replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "");
        i++;
        // lignes de continuation indentées
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) &&
               !/^\s*(?:[-*+]|\d+[.)])\s+/.test(lines[i])) {
          item += " " + lines[i].trim(); i++;
        }
        items.push(item);
      }
      const tag = ordered ? "ol" : "ul";
      html += `<${tag}>` + items.map(t => `<li>${inline(t)}</li>`).join("") + `</${tag}>`;
      continue;
    }

    // Paragraphe
    const buf = [];
    while (i < lines.length && lines[i].trim() &&
           !/^(#{1,6}\s|>\s?|\s*(?:[-*+]|\d+[.)])\s+|\s*\|)/.test(lines[i])) {
      buf.push(lines[i]); i++;
    }
    if (buf.length) html += "<p>" + inline(buf.join("\n")).replace(/\n/g, "<br>") + "</p>";
    else i++;
  }
  return html;
}

// Découpe en blocs de code / texte, gère aussi un bloc de code non terminé (streaming)
function splitFences(src) {
  const parts = [];
  const re = /```([^\n`]*)\n?([\s\S]*?)(?:```|$)/g;
  let last = 0, m;
  while ((m = re.exec(src)) !== null) {
    if (m.index > last) parts.push({ type: "text", text: src.slice(last, m.index) });
    parts.push({ type: "code", lang: (m[1] || "").trim(), code: m[2] });
    last = re.lastIndex;
    if (m[0].length === 0) re.lastIndex++; // garde-fou anti-boucle infinie
  }
  if (last < src.length) parts.push({ type: "text", text: src.slice(last) });
  return parts;
}

function renderMarkdown(src) {
  if (!src) return "";
  return splitFences(src).map(p => {
    if (p.type === "code") {
      const label = p.lang || "code";
      return '<div class="code"><div class="code-head"><span>' + esc(label) + "</span>" +
        '<button class="copy" data-code="' + encodeURIComponent(p.code) + '">Copier</button></div>' +
        "<pre><code>" + esc(p.code.replace(/\n$/, "")) + "</code></pre></div>";
    }
    return renderTextBlock(p.text);
  }).join("");
}
