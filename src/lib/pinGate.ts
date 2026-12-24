/**
 * One place that decides which requests move money and asks for the PIN
 * before they are sent. Bank transfer collects its PIN on its own screen.
 */
const PIN_PROTECTED: RegExp[] = [
  /\/bills\/buy-(airtime|data|tv-subscription|electric-energy|waec-pin)$/,
  /\/saving\/withdraw-contribution\/[^/]+$/,
  /\/contribution\/savings\/[^/]+\/contributions$/,
  /\/group-saving\/(contribute|withdraw-contribute)\/[^/]+$/,
  /\/product\/(create-purchase|continue-installment-purchased)\/[^/]+$/,
];

export function needsPin(method: string | undefined, url: string | undefined): boolean {
  const m = (method || "").toLowerCase();
  if (m !== "post" && m !== "put") return false;
  return PIN_PROTECTED.some((re) => re.test(url || ""));
}

/** Resolves with the PIN, or null if the user cancels. */
export type PinAsker = (amount: number | null) => Promise<string | null>;

let asker: PinAsker | null = null;

export function registerPinAsker(next: PinAsker | null) {
  asker = next;
}

/** Fails closed: without a PIN nothing is sent. */
export async function withPin(data: unknown): Promise<Record<string, unknown>> {
  const body = (data ?? {}) as Record<string, unknown>;
  const amount = Number(body.amount ?? body.amountToPay);
  const pin = asker ? await asker(Number.isFinite(amount) && amount > 0 ? amount : null) : null;
  if (!pin) throw new Error("Payment cancelled. No money was taken.");
  return { ...body, pin };
}
