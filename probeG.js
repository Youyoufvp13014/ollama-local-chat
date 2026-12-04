function renderTextBlock(text) {
  const lines = text.split("\n");
  let html = "", i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    const h = /^(#{1,6})\s+(.+)$/.exec(line);
    if (h) {
      const lvl = Math.min(h[1].length + 2, 6);
      html += `<h${lvl}>${inline(h[2])}</h${lvl}>`;
      i++; continue;
    }

    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { html += "<hr>"; i++; continue; }

    if (/^\s*\|.*\|\s*$/.test(line) && lines[i + 1] && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
      html += renderTable(rows); continue;
    }

    i++;
  }
  return html;
}
