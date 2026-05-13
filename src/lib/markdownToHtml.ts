// src/lib/markdownToHtml.ts

function inlineFormat(text: string): string {
  return text
    .replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/_(.+?)_/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
}

export function markdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");

  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Empty line — skip
    if (!trimmed) {
      i++;
      continue;
    }

    // Headings
    if (/^### /.test(trimmed)) {
      html.push(`<h3>${inlineFormat(trimmed.slice(4).trim())}</h3>`);
      i++;
      continue;
    }
    if (/^## /.test(trimmed)) {
      html.push(`<h2>${inlineFormat(trimmed.slice(3).trim())}</h2>`);
      i++;
      continue;
    }
    if (/^# /.test(trimmed)) {
      html.push(`<h1>${inlineFormat(trimmed.slice(2).trim())}</h1>`);
      i++;
      continue;
    }

    // Blockquote — collect consecutive > lines
    if (/^> /.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^> /.test(lines[i].trim())) {
        items.push(inlineFormat(lines[i].trim().replace(/^> ?/, "")));
        i++;
      }
      html.push(`<blockquote><p>${items.join("<br>")}</p></blockquote>`);
      continue;
    }

    // Ordered list — collect consecutive numbered lines
    if (/^\d+\. /.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i].trim())) {
        items.push(`<li>${inlineFormat(lines[i].trim().replace(/^\d+\. /, ""))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Unordered list — collect consecutive - or * lines
    if (/^[-*] /.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*] /.test(lines[i].trim())) {
        items.push(`<li>${inlineFormat(lines[i].trim().replace(/^[-*] /, ""))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Paragraph — collect consecutive plain lines
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{1,3} /.test(lines[i].trim()) &&
      !/^> /.test(lines[i].trim()) &&
      !/^\d+\. /.test(lines[i].trim()) &&
      !/^[-*] /.test(lines[i].trim())
    ) {
      paraLines.push(inlineFormat(lines[i].trim()));
      i++;
    }
    if (paraLines.length > 0) {
      html.push(`<p>${paraLines.join("<br>")}</p>`);
    }
  }

  return html.join("\n");
}
