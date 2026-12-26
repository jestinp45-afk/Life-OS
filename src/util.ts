export const uid = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const total = (rows: any[]) => rows.reduce((s, x) => s + Number(x.amount || 0), 0);
