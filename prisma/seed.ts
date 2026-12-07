import { config } from "dotenv";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

config();

if (process.env.DIRECT_URL) {
  process.env.DATABASE_URL = process.env.DIRECT_URL;
}

const prisma = new PrismaClient();

type SeedItem = [string, number];

const menu: { name: string; items: SeedItem[] }[] = [
  {
    name: "Fresh Juice",
    items: [
      ["Watermelon", 40], ["Chikoo", 60], ["Mosambi", 50], ["Muskmelon", 50],
      ["Grape", 60], ["Fig", 60], ["Pineapple", 50], ["Pomegranate", 60],
      ["Papaya", 50], ["Cucumber", 50], ["Guava", 50], ["Apple", 60],
      ["Orange", 60], ["Strawberry", 60], ["Banana", 60], ["Carrot", 60],
      ["Custard Apple", 70], ["Mango", 70], ["Kiwi", 70], ["Avocado", 90],
      ["Dragon", 60], ["Beetroot", 60], ["Mixed Juice", 80], ["ABC", 90],
    ],
  },
  {
    name: "Milk Shake",
    items: [
      ["Papaya", 75], ["Chikoo", 75], ["Muskmelon", 75], ["Pomegranate", 75],
      ["Apple", 85], ["Guava", 75], ["Fig", 80], ["Dates", 85],
      ["Banana", 85], ["Carrot", 85], ["Strawberry", 90], ["Custard Apple", 90],
      ["Avocado", 95], ["Mango", 90], ["Mango Special", 95], ["Kiwi", 95],
      ["Dragon", 85], ["Sharjah", 95], ["Mixed Fruit", 85], ["Dry Fruit", 120],
      ["Watermelon", 65], ["Pineapple", 75], ["Oreo", 80], ["Snickers", 95],
      ["Kit Kat", 95], ["Dairy Milk", 95], ["Brownie", 95], ["Choco Banana", 95],
      ["Choco Chikoo", 95], ["Tender Coconut", 95], ["Jack Fruit", 95],
    ],
  },
  {
    name: "Hot Items",
    items: [
      ["Tea", 15], ["Ginger Tea", 20], ["Black Tea", 15], ["Black Coffee", 15],
      ["Lime Tea", 20], ["Coffee", 20], ["Boost", 25], ["Horlicks", 25],
      ["Chukka Coffee", 25],
    ],
  },
  {
    name: "Ice Cream Varieties",
    items: [
      ["Fruit Salad", 70], ["Classic Falooda", 120], ["Royal Falooda", 150],
      ["Dry Fruit Falooda", 170], ["Mango Mastani", 120], ["Spanish Delight", 140],
      ["Dry Fruit Sundae", 130], ["Chocolate Shake", 80], ["Strawberry Shake", 80],
      ["Vanilla Shake", 80], ["Pista Shake", 80], ["Butterscotch Shake", 90],
      ["Black Currant Shake", 90],
    ],
  },
  {
    name: "Sandwich",
    items: [
      ["Cheese Toast", 45], ["Veg Sandwich", 50], ["Chilli Cheese Sandwich", 50],
      ["Egg Sandwich", 60], ["Chicken Sandwich", 80], ["Paneer Sandwich", 80],
      ["Veg Cheese Sandwich", 75], ["Egg Cheese Sandwich", 75],
      ["Chilli Cheese Toast", 50], ["Chicken Cheese Sandwich", 90],
      ["Paneer Cheese Sandwich", 90],
    ],
  },
  {
    name: "Burger",
    items: [
      ["Chicken Burger", 90], ["Veg Burger", 80], ["Chicken Cheese Burger", 100],
      ["Veg Cheese Burger", 90], ["Paneer Burger", 85], ["Paneer Cheese Burger", 95],
      ["Aloo Tikki Burger", 80],
    ],
  },
  {
    name: "Pasta",
    items: [
      ["White Sauce Pasta", 140], ["Red Sauce Pasta", 130],
      ["Cheesy Creamy Pasta", 150], ["Rose Pasta", 160],
      ["Chicken Rose Pasta", 220], ["Red Sauce Chicken Pasta", 220],
      ["Cheesy Creamy Chicken Pasta", 220], ["White Sauce Chicken Pasta", 190],
    ],
  },
  {
    name: "Fries & Snacks",
    items: [
      ["Smiley Fries (6pcs)", 75], ["French Fries (L)", 90],
      ["Peri Peri Fries (L)", 110], ["Cheesy Fries (L)", 140],
      ["Chicken Loaded Fries", 199], ["Veg Loaded Fries", 179],
      ["Chicken Nuggets (6pcs)", 99], ["Veg Nuggets (6pcs)", 85],
      ["Chicken Momos", 99], ["Veg Momos", 89],
    ],
  },
  {
    name: "Maggi",
    items: [
      ["Maggi", 50], ["Veg Maggi", 60], ["Egg Maggi", 60], ["Cheese Maggi", 60],
      ["Chicken Maggi", 80], ["Paneer Maggi", 80], ["Veg Cheese Maggi", 75],
      ["Veg Masala Maggi", 75], ["Egg Cheese Maggi", 75], ["Egg Masala Maggi", 75],
      ["Cheese Masala Maggi", 75], ["Masala Maggi", 60],
      ["Chicken Cheese Maggi", 90], ["Paneer Cheese Maggi", 90],
    ],
  },
  {
    name: "Roll",
    items: [
      ["Chicken Chapathi Roll", 100], ["Chicken Porotta Roll", 110],
      ["Paneer Chapathi Roll", 80], ["Paneer Porotta Roll", 90],
      ["Chicken Cheese Porotta Roll", 120], ["Chicken Cheese Chapathi Roll", 110],
      ["Double Egg Chicken Porotta Roll", 120],
      ["Double Egg Chicken Chapathi Roll", 110],
    ],
  },
  {
    name: "Omelette Variety",
    items: [
      ["Omelette", 35], ["Bread Omelette", 50], ["Cheese Bread Omelette", 60],
      ["Chicken Bread Omelette", 80], ["Paneer Bread Omelette", 80],
      ["Chicken Cheese Bread Omelette", 90], ["Paneer Cheese Bread Omelette", 90],
      ["Chilli Cheese Bread Omelette", 70],
    ],
  },
  {
    name: "Lassi Variety",
    items: [
      ["Lassi", 40], ["Pineapple Lassi", 50], ["Grape Lassi", 50],
      ["Mango Lassi", 60], ["Strawberry Lassi", 60], ["Banana Lassi", 60],
      ["Butterscotch Lassi", 60], ["Chocolate Lassi", 60], ["Vanilla Lassi", 55],
    ],
  },
  {
    name: "Milk Variety",
    items: [
      ["Rose Milk", 40], ["Badam Milk", 40], ["Pista Milk", 40], ["Choco Milk", 50],
    ],
  },
  {
    name: "Mojitos",
    items: [
      ["Blue Curacao", 70], ["Orange", 70], ["Green Apple", 70],
      ["Passion Fruit", 70], ["Green Mint", 70], ["Black Currant", 70],
      ["Lemon Ice Tea", 70], ["Kiwi", 70], ["Mango", 70], ["Blueberry", 70],
      ["Strawberry", 70], ["Pineapple", 70], ["Litchi", 70],
    ],
  },
  {
    name: "Soda Variety",
    items: [
      ["Lime Soda", 30], ["Mint Soda", 40], ["Grape Soda", 40],
      ["SP Lime Soda", 40], ["Masala Cola", 40], ["Lemon Dew", 40],
    ],
  },
  {
    name: "Lime Variety",
    items: [
      ["Fresh Lime", 20], ["Ginger Lime", 30], ["Jaljeera Lime", 30],
      ["Mint Lime", 35], ["Pineapple Lime", 30], ["Grape Lime", 30],
      ["Mango Lime", 30], ["Strawberry Lime", 30], ["Blue Lime", 30],
    ],
  },
  {
    name: "Cold Variety",
    items: [
      ["Cold Coffee", 80], ["Cold Boost", 80], ["Cold Horlicks", 80],
    ],
  },
];

async function main() {
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
  if (adminPassword === "admin123") {
    console.warn("WARNING: using default admin password. Set ADMIN_PASSWORD and change it in Settings.");
  }

  const existingAdmin = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        role: "ADMIN",
        name: "Administrator",
        passwordHash: await bcrypt.hash(adminPassword, 12),
        active: true,
      },
    });
  }

  await prisma.user.upsert({
    where: { supplierId: "SUP001" },
    update: {},
    create: {
      role: "SUPPLIER",
      supplierId: "SUP001",
      name: "Demo Supplier",
      phone: "",
      passwordHash: await bcrypt.hash("supplier123", 12),
      active: true,
    },
  });

  for (const [index, category] of menu.entries()) {
    const saved = await prisma.category.upsert({
      where: { name: category.name },
      update: { sortOrder: index, active: true },
      create: { name: category.name, sortOrder: index, active: true },
    });

    for (const [name, price] of category.items) {
      await prisma.menuItem.upsert({
        where: { categoryId_name: { categoryId: saved.id, name } },
        update: {},
        create: { categoryId: saved.id, name, pricePaise: price * 100, active: true },
      });
    }
  }

  await prisma.setting.upsert({
    where: { id: "shop" },
    update: {},
    create: { id: "shop", phone: "+91 98470 16595" },
  });

  await prisma.printerConfig.upsert({
    where: { id: "printers" },
    update: {},
    create: { id: "printers" },
  });

  const categories = await prisma.category.count();
  const items = await prisma.menuItem.count();
  console.log(`Seed complete: ${categories} categories, ${items} menu items.`);
  console.log("Supplier login: SUP001 / supplier123");
  console.log(`Admin login: ${adminPassword === "admin123" ? "admin123 (CHANGE THIS)" : "password from ADMIN_PASSWORD"}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
