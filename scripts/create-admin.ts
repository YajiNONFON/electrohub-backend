import { required } from "../src/config/env.js";
import { PERMISSIONS } from "../src/domain/auth/auth.types.js";
import { createDatabase } from "../src/shared/database.js";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
if (!email) throw new Error("Set ADMIN_EMAIL in .env");

const db = createDatabase(required("DATABASE_URL"));
const role = await db.role.upsert({
  where: { name: "Administrator" },
  update: { permissions: [...PERMISSIONS] },
  create: { name: "Administrator", permissions: [...PERMISSIONS] },
});
await db.member.upsert({ where: { email }, update: { roleId: role.id }, create: { email, name: "Administrator", roleId: role.id } });
console.log("Administrator ready");
await db.$disconnect();
