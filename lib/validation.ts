import { z } from "zod";

export const EXPENSE_CATEGORIES = [
  "Raw Materials",
  "Milk & Dairy",
  "Fruits",
  "Salary",
  "Rent",
  "Electricity",
  "Gas",
  "Maintenance",
  "Packaging",
  "Other",
] as const;

export const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank Transfer", "Other"] as const;

export const ORDER_TYPES = ["DINE_IN", "TAKEAWAY"] as const;

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const loginSchema = z
  .object({
    role: z.enum(["ADMIN", "SUPPLIER"]),
    supplierId: z.string().trim().max(40).optional(),
    password: z.string().min(1).max(200),
  })
  .superRefine((value, context) => {
    if (value.role === "SUPPLIER" && !value.supplierId) {
      context.addIssue({ code: "custom", path: ["supplierId"], message: "Supplier ID is required" });
    }
  });

export const createOrderSchema = z.object({
  type: z.enum(ORDER_TYPES),
  tableNo: z.string().trim().max(20).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
  print: z.boolean().optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        qty: z.number().int().min(1).max(99),
        note: z.string().trim().max(200).optional().nullable(),
      }),
    )
    .min(1)
    .max(100),
});

export const expenseSchema = z.object({
  date: dateString,
  category: z.enum(EXPENSE_CATEGORIES),
  amount: z.coerce.number().positive().max(10000000),
  paymentMethod: z.enum(PAYMENT_METHODS),
  note: z.string().trim().max(500).optional().nullable(),
  receiptPath: z.string().trim().max(500).optional().nullable(),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2).max(80),
  supplierId: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/),
  phone: z.string().trim().max(20).optional().nullable(),
  password: z.string().min(6).max(200).optional(),
  active: z.boolean().optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  active: z.boolean().optional(),
});

export const menuItemSchema = z.object({
  name: z.string().trim().min(1).max(100),
  categoryId: z.string().min(1),
  price: z.coerce.number().positive().max(100000),
  active: z.boolean().optional(),
});

export const settingsSchema = z.object({
  shopName: z.string().trim().min(2).max(100),
  tagline: z.string().trim().max(150).optional().nullable(),
  address: z.string().trim().min(2).max(300),
  branches: z.string().trim().max(300).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  gstin: z.string().trim().max(20).optional().nullable(),
  footer: z.string().trim().max(150).optional().nullable(),
  taxPercent: z.coerce.number().min(0).max(50),
  autoPrint: z.boolean().optional(),
});

export const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
});

export const printerSchema = z.object({
  mode: z.enum(["NETWORK", "BROWSER", "BLUETOOTH"]),
  kitchenIp: z.string().trim().max(120).optional().nullable(),
  cashierIp: z.string().trim().max(120).optional().nullable(),
  port: z.coerce.number().int().min(1).max(65535),
  kitchenDrawerKick: z.boolean().optional(),
  cashierDrawerKick: z.boolean().optional(),
});

export const reportQuerySchema = z.object({
  preset: z.enum(["today", "week", "month", "custom"]).optional(),
  from: dateString.optional(),
  to: dateString.optional(),
  format: z.enum(["json", "csv", "pdf"]).optional(),
  type: z.enum(["sales", "expenses", "all"]).optional(),
});
