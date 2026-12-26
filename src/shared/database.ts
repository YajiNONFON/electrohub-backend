import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

export const createDatabase = (url: string) => new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
