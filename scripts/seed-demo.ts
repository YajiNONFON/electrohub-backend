import { required } from "../src/config/env.js";
import { createCatalogRepository } from "../src/domain/catalog/catalog.repository.js";
import { createProduct } from "../src/domain/catalog/catalog.types.js";
import { createDatabase } from "../src/shared/database.js";

const db = createDatabase(required("DATABASE_URL"));
const repo = createCatalogRepository(db);

const brand = await db.brand.upsert({ where: { name: "Demo" }, update: {}, create: { name: "Demo" } });
const category = await db.category.upsert({ where: { name: "Audio" }, update: {}, create: { name: "Audio" } });
const subcategory = await db.subcategory.upsert({
  where: { categoryId_name: { categoryId: category.id, name: "Headphones" } },
  update: {},
  create: { categoryId: category.id, name: "Headphones" },
});

for (const [name, price, stock] of [["Demo Wireless Headphones", 45000, 12], ["Demo Studio Headphones", 69000, 3]] as const) {
  if (await db.product.findFirst({ where: { name } })) continue;
  await repo.createProduct(createProduct.parse({ name, price, stock, description: "Fictional demo product.", brandId: brand.id, subcategoryId: subcategory.id }));
}
const methods = [["momo", "Mobile Money", true], ["card", "Card", true], ["cash", "Cash", false]] as const;
for (const [id, name, online] of methods) await db.paymentMethod.upsert({ where: { id }, update: {}, create: { id, name, online } });
const rules = [
  { id: "cod", name: "Cash on delivery", mode: "COD", payBefore: false, payAfter: true, methodIds: ["momo", "cash"] },
  { id: "prepaid", name: "Pay before delivery", mode: "PREPAID", payBefore: true, payAfter: false, methodIds: ["momo", "card"] },
  { id: "pickup", name: "Store pickup", mode: "PICKUP", payBefore: true, payAfter: true, methodIds: ["momo", "card", "cash"] },
] as const;
for (const { methodIds, ...rule } of rules) await db.salesRule.upsert({ where: { id: rule.id }, update: {}, create: { ...rule, methodIds: [...methodIds] } });
for (const [name, fee] of [["Cotonou", 2000], ["Porto-Novo", 3000]] as const) await db.zone.upsert({ where: { name }, update: {}, create: { name, fee } });
await db.storeSettings.upsert({
  where: { id: 1 },
  update: {},
  create: { name: "ElectroHub", email: "contact@electrohub.example", phone: "+22900000000", address: "Cotonou", pickupDays: ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"], pickupFrom: "09:00", pickupTo: "18:00", pickupCapacity: 4 },
});
console.log("Demo data ready");
await db.$disconnect();
