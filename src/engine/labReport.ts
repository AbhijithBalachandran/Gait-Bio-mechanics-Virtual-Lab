export function labReport(title: string, description: string, rows: [string, string][], charts: string[]) {
  // The report accepts fixed app labels, validated case codes, and computed values.
  const escape = (value: string) => value.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
  return new Blob([`<!DOCTYPE html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${escape(title)}</title>
<style>
body{margin:2em auto;padding:0 1em;max-width:50em;font:16px/1.55 system-ui;color:#162033;background:#fff}
table{width:100%;border-collapse:collapse;margin:1em 0} th,td{text-align:left;border-bottom:1px solid #dae2ed;padding:.5em;vertical-align:top}
img{display:block;max-width:100%;height:auto;margin-top:1em} h1{line-height:1.2}
</style>
<h1>${escape(title)}</h1><p>${escape(description)}</p>
<table>${rows.map(([label, value]) => `<tr><th scope="row">${escape(label)}</th><td>${escape(value)}</td></tr>`).join('')}</table>
${charts.map((chart, index) => chart.startsWith('data:image/png;base64,')
  ? `<img alt="Signal plot ${index + 1} from the simulated trial" src="${escape(chart)}">` : '').join('')}
</html>`], { type: 'text/html;charset=utf-8' });
}
