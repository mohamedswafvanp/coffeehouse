import { PAPER_WIDTH, receiptTemplate, type ReceiptData } from "@/lib/print/receipt";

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

export function buildEscPos(data: ReceiptData, options: { drawerKick?: boolean; cut?: boolean } = {}) {
  const chunks: Buffer[] = [Buffer.from([ESC, 0x40])];

  for (const segment of receiptTemplate(data)) {
    const centered = segment.style === "center" || segment.style === "centerBold" || segment.style === "centerLarge";
    const width = segment.style === "large" || segment.style === "centerLarge" ? Math.floor(PAPER_WIDTH / 2) : PAPER_WIDTH;
    const styleByte =
      segment.style === "large" || segment.style === "centerLarge"
        ? 0x38
        : segment.style === "bold" || segment.style === "centerBold"
          ? 0x08
          : 0x00;

    chunks.push(Buffer.from([ESC, 0x61, centered ? 0x01 : 0x00]));
    chunks.push(Buffer.from([ESC, 0x21, styleByte]));
    for (const part of wrap(segment.text, width)) {
      chunks.push(Buffer.from(ascii(part), "ascii"), Buffer.from([LINE_FEED]));
    }
  }

  chunks.push(Buffer.from([ESC, 0x21, 0x00]), Buffer.from([ESC, 0x61, 0x00]));
  chunks.push(Buffer.from([LINE_FEED, LINE_FEED, LINE_FEED]));

  if (options.drawerKick) chunks.push(Buffer.from([ESC, 0x70, 0x00, 25, 250]));
  if (options.cut !== false) chunks.push(Buffer.from([GS, 0x56, 0x42, 0x00]));

  return Buffer.concat(chunks);
}
