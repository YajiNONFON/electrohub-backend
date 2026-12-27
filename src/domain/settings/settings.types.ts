import { z } from "zod";
import { PERMISSIONS } from "../auth/auth.types.js";

const name = z.string().trim().min(1).max(100);
const id = z.string().max(40);
const amount = z.number().int().min(0).max(1_000_000_000);
const hour = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const isTimeZone = (zone: string) => {
  try { new Intl.DateTimeFormat("en", { timeZone: zone }); return true; } catch { return false; }
};

export const storeBody = z.strictObject({
  name, email: z.email(), phone: z.string().trim().max(20), address: z.string().trim().max(300),
  timezone: z.string().refine(isTimeZone, "Unknown time zone"), currency: z.enum(["XOF", "XAF", "EUR", "USD"]), language: z.enum(["fr", "en"]),
  pickupDays: z.array(z.enum(["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"])),
  pickupFrom: hour, pickupTo: hour, pickupCapacity: z.number().int().min(1).max(100),
}).refine((s) => s.pickupFrom < s.pickupTo, { message: "pickupFrom must be before pickupTo", path: ["pickupTo"] });

const methodFields = { name, online: z.boolean(), active: z.boolean() };
export const methodBody = z.strictObject({ ...methodFields, active: methodFields.active.default(true) });
export const methodUpdate = z.strictObject(methodFields).partial();

const ruleFields = { name, mode: z.enum(["COD", "PREPAID", "PICKUP"]), payBefore: z.boolean(), payAfter: z.boolean(), methodIds: z.array(id).max(20), minOrder: amount, freeFrom: amount, delay: z.string().trim().max(100), active: z.boolean() };
export const ruleBody = z.strictObject({ ...ruleFields, payBefore: ruleFields.payBefore.default(true), payAfter: ruleFields.payAfter.default(true), minOrder: amount.default(0), freeFrom: amount.default(0), delay: ruleFields.delay.default(""), active: ruleFields.active.default(false) });
export const ruleUpdate = z.strictObject(ruleFields).partial();

export const zoneBody = z.strictObject({ name, fee: amount });
const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,30}$/);
const rate = z.number().int().min(1).max(90);
export const promoBody = z.strictObject({ code, rate, endsOn: z.iso.date(), active: z.boolean().default(true) });
export const promoUpdate = z.strictObject({ rate, endsOn: z.iso.date(), active: z.boolean() }).partial();

const permissions = z.array(z.enum(PERMISSIONS));
export const roleBody = z.strictObject({ name, permissions });
export const roleUpdate = z.strictObject({ permissions });
export const memberBody = z.strictObject({ name, email: z.email().toLowerCase(), roleId: id });
export const memberUpdate = z.strictObject({ roleId: id });

export type StoreData = z.infer<typeof storeBody>;
export type RuleData = z.infer<typeof ruleBody>;
export type MethodData = z.infer<typeof methodBody>;
export interface PromoData { code: string; rate: number; endsAt: Date; active: boolean }
export interface Role { id: string; name: string; permissions: string[] }
