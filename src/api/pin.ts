import { api } from "../lib/api-client";

/** Assumed length; confirm with the backend (the API docs don't say). */
export const PIN_LENGTH = 4;

export interface PinPayload {
  pin: string;
  confirmPin: string;
  /** Required when changing an existing PIN. */
  oldPin?: string;
}

export type PinMode = "create" | "update";

/** Returns a user-facing problem with the entered PIN, or null if it is fine. */
export function validatePin(
  { pin, confirmPin, oldPin }: PinPayload,
  mode: PinMode = "create",
): string | null {
  if (mode === "update") {
    if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(oldPin || "")) {
      return `Enter your current ${PIN_LENGTH}-digit PIN.`;
    }
    if (pin === oldPin) return "Your new PIN must be different from the current one.";
  }
  if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) {
    return `Your PIN must be ${PIN_LENGTH} digits.`;
  }
  if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) {
    return "That PIN is too easy to guess. Choose another one.";
  }
  if (pin !== confirmPin) return "The two PINs do not match.";
  return null;
}

export async function savePin(mode: PinMode, payload: PinPayload) {
  const { data } =
    mode === "create"
      ? await api.post<{ message?: string }>("/api/v1/pin/create-pin", payload)
      : await api.put<{ message?: string }>("/api/v1/pin/update-pin", payload);
  return data;
}
