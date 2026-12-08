import { PAPER_WIDTH, receiptTemplate, type ReceiptData, type ReceiptStyle } from "@/lib/print/receipt";

const ESC = 0x1b;
const GS = 0x1d;
const LINE_FEED = 0x0a;

function ascii(value: string) {
  return value
    .replace(/₹/g, "Rs.")
    .replace(/[^\x20-\x7E]/g, "?");
}

function wrap(value: string, width: number) {
  if (!value) return [""];
  const result: string[] = [];
  let current = "";
  for (const character of value) {
    current += character;
    if (current.length >= width) {
      result.push(current);
      current = "";
    }
  }
  if (current) result.push(current);
  return result;
}

function isLarge(style: ReceiptStyle) {
  return style === "large" || style === "centerLarge";
}

function isCentered(style: ReceiptStyle) {
  return style === "center" || style === "centerBold" || style === "centerLarge" || style === "highlight";
}

function styleByte(style: ReceiptStyle) {
  if (isLarge(style)) return 0x38;
  if (style === "bold" || style === "centerBold") return 0x08;
  return 0x00;
}

function effectiveWidth(style: ReceiptStyle) {
  return isLarge(style) ? Math.floor(PAPER_WIDTH / 2) : PAPER_WIDTH;
}

function rowLines(label: string, value: string, style: ReceiptStyle) {
  const width = effectiveWidth(style);
  const left = ascii(label);
  const right = ascii(value);
  if (left.length + right.length + 1 <= width) {
    return [`${left}${" ".repeat(width - left.length - right.length)}${right}`];
  }
  if (right.length >= width) return [left.slice(0, width), right];
  return [left.slice(0, width), `${" ".repeat(width - right.length)}${right}`];
}

export function buildEscPos(data: ReceiptData, options: { drawerKick?: boolean; cut?: boolean } = {}) {
  const chunks: Buffer[] = [Buffer.from([ESC, 0x40])];

  for (const segment of receiptTemplate(data)) {
    if (segment.type === "text" && segment.style === "highlight") {
      const text = ascii(segment.text).slice(0, PAPER_WIDTH);
      const total = Math.max(0, PAPER_WIDTH - text.length);
      const leftPad = Math.floor(total / 2);
      const band = `${" ".repeat(leftPad)}${text}${" ".repeat(total - leftPad)}`;
      chunks.push(Buffer.from([ESC, 0x61, 0x00]));
      chunks.push(Buffer.from([ESC, 0x21, 0x08]));
      chunks.push(Buffer.from([GS, 0x42, 0x01]));
      chunks.push(Buffer.from(band, "ascii"), Buffer.from([LINE_FEED]));
      chunks.push(Buffer.from([GS, 0x42, 0x00]));
      chunks.push(Buffer.from([ESC, 0x21, 0x00]));
      continue;
    }

    const width = effectiveWidth(segment.style);
    const centered = isCentered(segment.style);

    chunks.push(Buffer.from([ESC, 0x61, centered ? 0x01 : 0x00]));
    chunks.push(Buffer.from([ESC, 0x21, styleByte(segment.style)]));

    const lines = segment.type === "row"
      ? rowLines(segment.label, segment.value, segment.style)
      : wrap(segment.text, width);

    for (const part of lines) {
      chunks.push(Buffer.from(ascii(part), "ascii"), Buffer.from([LINE_FEED]));
    }
  }

  chunks.push(Buffer.from([ESC, 0x21, 0x00]), Buffer.from([ESC, 0x61, 0x00]));
  chunks.push(Buffer.from([LINE_FEED, LINE_FEED, LINE_FEED]));

  if (options.drawerKick) chunks.push(Buffer.from([ESC, 0x70, 0x00, 25, 250]));
  if (options.cut !== false) chunks.push(Buffer.from([GS, 0x56, 0x42, 0x00]));

  return Buffer.concat(chunks);
}
