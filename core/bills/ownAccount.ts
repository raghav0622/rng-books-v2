/** Which book the last digits on payment screens belong to, learned from saved entries. Kept on this device. */
const KEY = "rng-books:own-accounts";

type Account = { id: string; accountNumber?: string | null; locked?: boolean };

const read = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
};

/** "XX1234" on a payment screen: the account with that number, or the book such a payment was saved in before. */
export function ownAccount(accounts: Account[], ending?: string): string | undefined {
  if (!ending) return undefined;
  const open = accounts.filter((account) => !account.locked);
  const fits = open.filter((account) => account.accountNumber?.replace(/\D/g, "").endsWith(ending));
  if (fits.length === 1) return fits[0].id;
  const before = read()[ending];
  return open.find((account) => account.id === before)?.id;
}

export function rememberOwnAccount(ending: string, bookId: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [ending]: bookId }));
  } catch {}
}
