import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (next.length > width) {
        if (line) lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

const HEADING_PATTERN =
  /^(summary|objective|skills|technical skills|experience|work experience|projects|education|certifications|achievements|publications|awards)$/i;

export async function textToPdf(title: string, body: string): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const margin = 48;
  const pageWidth = 612;
  const width = pageWidth - margin * 2;
  let page = document.addPage([pageWidth, 792]);
  let y = 744;

  const ensureSpace = (needed: number) => {
    if (y < margin + needed) {
      page = document.addPage([pageWidth, 792]);
      y = 744;
    }
  };

  const drawText = (text: string, size: number, face = font, xOffset = 0, color = rgb(0.1, 0.12, 0.14)) => {
    ensureSpace(size + 8);
    page.drawText(text, {
      x: margin + xOffset,
      y,
      size,
      font: face,
      color,
      maxWidth: width - xOffset,
    });
    y -= size + 5;
  };

  drawText(title.slice(0, 90), 16, bold, 0, rgb(0.08, 0.12, 0.16));
  y -= 4;

  const rawLines = body.split(/\n/);
  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      y -= 4;
      continue;
    }
    if (HEADING_PATTERN.test(trimmed)) {
      y -= 6;
      ensureSpace(24);
      page.drawText(trimmed.toUpperCase(), {
        x: margin,
        y,
        size: 11,
        font: bold,
        color: rgb(0.12, 0.45, 0.27),
      });
      y -= 4;
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageWidth - margin, y },
        thickness: 0.75,
        color: rgb(0.82, 0.85, 0.83),
      });
      y -= 11;
      continue;
    }

    const isBullet = trimmed.startsWith("•");
    const wrapped = wrap(trimmed, isBullet ? 88 : 94);
    for (let i = 0; i < wrapped.length; i += 1) {
      const indent = isBullet ? (i === 0 ? 8 : 16) : 0;
      drawText(wrapped[i] || " ", 10.5, font, indent);
    }
  }

  return document.save();
}
