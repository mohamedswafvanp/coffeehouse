import { formatMoney, shopDateTime } from "@/lib/format";

export type ReceiptKind = "KITCHEN" | "CASHIER" | "TEST";

export type ReceiptItem = {
  name: string;
  qty: number;
  pricePaise?: number;
  note?: string | null;
};

export type ReceiptData = {
  kind: ReceiptKind;
  orderId?: string;
  orderNo: string;
  billNo?: number | null;
  tokenNo?: number | null;
  createdAt: string;
  supplierName: string;
  tableNo: string | null;
  orderType: string;
  items: ReceiptItem[];
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  shopName: string;
  tagline: string;
  address: string;
  branches: string;
  phone: string | null;
  gstin: string | null;
  footer: string;
  taxPercent: number;
};

export type ReceiptStyle =
  | "normal"
  | "bold"
  | "large"
  | "center"
  | "centerBold"
  | "centerLarge"
  | "highlight"
  | "divider";

export type ReceiptSegment =
  | { type: "text"; text: string; style: ReceiptStyle }
  | { type: "row"; label: string; value: string; style: ReceiptStyle };

export const PAPER_WIDTH = 48;
export const SHOP_PHONE = "+91 98470 16595";

export function formatPrintAmount(paise: number) {
  return `Rs.${(paise / 100).toFixed(paise % 100 === 0 ? 0 : 2)}`;
}

export function receiptTemplate(data: ReceiptData): ReceiptSegment[] {
  if (data.kind === "KITCHEN") return kitchenTemplate(data);
  return cashierTemplate(data);
}

function line(text: string, style: ReceiptStyle = "normal"): ReceiptSegment {
  return { type: "text", text, style };
}

function row(label: string, value: string, style: ReceiptStyle = "normal"): ReceiptSegment {
  return { type: "row", label, value, style };
}

function divider(character = "-"): ReceiptSegment {
  return line(character.repeat(PAPER_WIDTH), "divider");
}

function sequenceDigits(value: number | null | undefined, orderNo: string, width = 4) {
  if (typeof value === "number" && value > 0) return String(value).padStart(width, "0");
  const match = orderNo.match(/-(\d+)$/);
  return match ? match[1].padStart(width, "0") : orderNo;
}

function kitchenTemplate(data: ReceiptData): ReceiptSegment[] {
  const token = sequenceDigits(data.tokenNo, data.orderNo);
  const bill = sequenceDigits(data.billNo, data.orderNo);
  const segments: ReceiptSegment[] = [
    line("KITCHEN SLIP", "centerLarge"),
    line(data.orderNo, "centerBold"),
    line(`TOKEN NO ${token}   BILL NO ${bill}`, "highlight"),
    line(shopDateTime(new Date(data.createdAt)), "center"),
    divider("="),
    line(`${data.orderType === "TAKEAWAY" ? "TAKEAWAY" : `TABLE ${data.tableNo || "-"}`}`, "large"),
    line(`Supplier: ${data.supplierName}`, "bold"),
    divider(),
  ];

  for (const item of data.items) {
    segments.push(line(`${item.qty}x ${item.name}`, "large"));
    if (item.note) segments.push(line(`   Note: ${item.note}`, "normal"));
  }

  segments.push(divider("="));
  segments.push(line(`Total items: ${data.items.reduce((sum, item) => sum + item.qty, 0)}`, "bold"));
  segments.push(line(""));
  segments.push(line("Kitchen copy - prepare against order number", "center"));
  segments.push(line(""));
  return segments;
}

function cashierTemplate(data: ReceiptData): ReceiptSegment[] {
  const phone = data.phone || SHOP_PHONE;
  const segments: ReceiptSegment[] = [
    line(data.shopName, "centerLarge"),
    line(data.tagline, "center"),
    line(data.address, "center"),
    line(`Branches: ${data.branches}`, "center"),
    line(`Ph: ${phone}`, "center"),
  ];
  if (data.gstin) segments.push(line(`GSTIN: ${data.gstin}`, "center"));
  segments.push(divider("="));
  segments.push(line(`Order: ${data.orderNo}`));
  segments.push(line(`Date : ${shopDateTime(new Date(data.createdAt))}`));
  segments.push(line(`By   : ${data.supplierName}`));
  segments.push(line(`Mode : ${data.orderType === "TAKEAWAY" ? "Takeaway" : `Table ${data.tableNo || "-"}`}`));
  segments.push(line(`Bill No: ${sequenceDigits(data.billNo, data.orderNo)}    Token No: ${sequenceDigits(data.tokenNo, data.orderNo)}`, "highlight"));
  segments.push(divider("="));
  segments.push(line(`${"ITEM".padEnd(27)}${"QTY".padStart(4)}${"RATE".padStart(8)}${"AMT".padStart(9)}`, "bold"));
  segments.push(divider());

  for (const item of data.items) {
    const rate = formatPrintAmount(item.pricePaise ?? 0);
    const amount = formatPrintAmount((item.pricePaise ?? 0) * item.qty);
    const name = item.name.length > 27 ? `${item.name.slice(0, 27)}...` : item.name;
    const namePad = name.padEnd(27, " ");
    segments.push(line(`${namePad}${String(item.qty).padStart(4)}${rate.padStart(8)}${amount.padStart(9)}`));
    if (item.note) segments.push(line(`  Note: ${item.note}`));
  }

  segments.push(divider("="));
  segments.push(row("SUBTOTAL", formatMoney(data.subtotalPaise)));
  if (data.taxPaise > 0) segments.push(row(`TAX (${data.taxPercent}%)`, formatMoney(data.taxPaise)));
  segments.push(divider("="));
  segments.push(row("GRAND TOTAL", formatMoney(data.totalPaise), "large"));
  segments.push(divider("="));
  segments.push(line("Home Delivery Available", "centerBold"));
  segments.push(line(data.footer || "Thank you! Visit again", "center"));
  segments.push(line(""));
  return segments;
}

type ReceiptOrder = {
  id: string;
  orderNo: string;
  billNo?: number | null;
  tokenNo?: number | null;
  createdAt: Date | string;
  supplierId: string;
  supplierName: string | null;
  tableNo: string | null;
  type: string;
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
  items: { nameSnapshot: string; pricePaise: number; qty: number; note: string | null }[];
};

type ReceiptSetting = {
  shopName: string;
  tagline: string;
  address: string;
  branches: string;
  phone: string | null;
  gstin: string | null;
  footer: string;
  taxPercent: number;
};

export function buildOrderReceipt(order: ReceiptOrder, setting: ReceiptSetting, kind: ReceiptKind): ReceiptData {
  return {
    kind,
    orderId: order.id,
    orderNo: order.orderNo,
    billNo: order.billNo ?? null,
    tokenNo: order.tokenNo ?? null,
    createdAt: new Date(order.createdAt).toISOString(),
    supplierName: order.supplierName || order.supplierId,
    tableNo: order.tableNo,
    orderType: order.type,
    items: order.items.map((item) => ({
      name: item.nameSnapshot,
      qty: item.qty,
      pricePaise: item.pricePaise,
      note: item.note,
    })),
    subtotalPaise: order.subtotalPaise,
    taxPaise: order.taxPaise,
    totalPaise: order.totalPaise,
    shopName: setting.shopName,
    tagline: setting.tagline,
    address: setting.address,
    branches: setting.branches,
    phone: setting.phone,
    gstin: setting.gstin,
    footer: setting.footer,
    taxPercent: setting.taxPercent,
  };
}

export function buildSampleReceipt(kind: ReceiptKind): ReceiptData {
  return {
    kind,
    orderNo: "TEST-0001",
    billNo: 1,
    tokenNo: 1,
    createdAt: new Date().toISOString(),
    supplierName: "Counter Staff",
    tableNo: "01",
    orderType: "DINE_IN",
    items: [
      { name: "Coffee", qty: 2, pricePaise: 2000 },
      { name: "Chicken Cheese Burger", qty: 1, pricePaise: 10000 },
    ],
    subtotalPaise: 14000,
    taxPaise: 0,
    totalPaise: 14000,
    shopName: "COFFEE HOUSE",
    tagline: "Imagination and Inspiration",
    address: "Puzhal-Ambattur Road, Surappettu - 600 066",
    branches: "Potheri, Rathinamangalam, Thailavaram",
    phone: SHOP_PHONE,
    gstin: null,
    footer: "Thank you! Visit again",
    taxPercent: 0,
  };
}
