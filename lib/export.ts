export function csvCell(value: unknown) {
  if (value === null || value === undefined) return "";
  const text = String(value).replace(/₹/g, "Rs.");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: unknown[][]) {
  return [headers.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))].join("\r\n");
}

export async function toPdf(title: string, headers: string[], rows: unknown[][]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setFontSize(15);
  doc.text(title.replace(/₹/g, "Rs."), 14, 16);
  doc.setFontSize(9);

  const pageWidth = doc.internal.pageSize.getWidth() - 28;
  const columnWidth = pageWidth / Math.max(headers.length, 1);
  let y = 25;

  function drawRow(values: string[], bold = false) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    values.forEach((value, index) => {
      const text = String(value).slice(0, 90);
      doc.text(doc.splitTextToSize(text, columnWidth - 3), 14 + index * columnWidth, y);
    });
    y += bold ? 9 : 7;
    if (y > doc.internal.pageSize.getHeight() - 14) {
      doc.addPage();
      y = 16;
    }
  }

  drawRow(headers, true);
  for (const row of rows) drawRow(row.map((cell) => csvCell(cell)));
  return new Uint8Array(doc.output("arraybuffer"));
}
