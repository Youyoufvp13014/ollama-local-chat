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
