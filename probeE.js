function f(lvl, h2) {
  let html = "";
  html += `<h${lvl}>${inline(h2)}</h${lvl}>`;
  return html;
}
