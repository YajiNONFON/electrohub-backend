export const getHealth = () => ({ status: "ok" as const, uptime: Math.round(process.uptime()) });
