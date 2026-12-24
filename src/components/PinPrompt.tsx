import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader, Lock } from "lucide-react";
import { PaveBtn } from "./UI";
import { PinSettings } from "./PinSettings";
import { PIN_LENGTH } from "../api/pin";

interface PinPromptProps {
  amountLabel: string;
  action?: "send" | "pay";
  pending: boolean;
  error: string;
  onSubmit: (pin: string) => void;
  onCancel: () => void;
}

/** Asks for the transaction PIN before money moves. The PIN is never stored. */
export function PinPrompt({ amountLabel, action = "send", pending, error, onSubmit, onCancel }: PinPromptProps) {
  const [pin, setPin] = useState("");
  const [creating, setCreating] = useState(false);
  const ready = pin.length === PIN_LENGTH && !pending;

  // A rejected attempt starts again with an empty field.
  useEffect(() => {
    if (error) setPin("");
  }, [error]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, onCancel]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (ready) onSubmit(pin);
  };

  // Rendered on <body> so the bottom navigation can't cover it.
  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/60 p-4 animate-fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-prompt-title"
        className="w-full max-w-sm max-h-full overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl animate-scale-in"
      >
        {creating ? (
          <div className="flex flex-col gap-3">
            <h2 id="pin-prompt-title" className="sr-only">Create transaction PIN</h2>
            <PinSettings initialMode="create" />
            <PaveBtn variant="ghost" onClick={() => setCreating(false)}>Back to payment</PaveBtn>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2FF] text-[#3730A3]">
              <Lock size={22} />
            </div>
            <h2 id="pin-prompt-title" className="text-lg font-bold text-[#0D0F1C]">Enter your PIN</h2>
            <p className="text-center text-[13px] text-[#4B5563]">
              Enter your {PIN_LENGTH}-digit transaction PIN to {action}{amountLabel ? ` ${amountLabel}` : " for this transaction"}.
            </p>
            <input
              autoFocus
              type="password"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Transaction PIN"
              value={pin}
              disabled={pending}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH))}
              className="w-full rounded-xl border border-[#D5DAEE] bg-[#F1F3FB] py-3.5 text-center text-2xl tracking-[0.6em] text-[#0D0F1C] outline-none focus:border-[#3730A3] focus:ring-4 focus:ring-[#3730A3]/15"
            />
            {error && <p role="alert" className="text-center text-sm text-red-600">{error}</p>}
            <PaveBtn type="submit" disabled={!ready}>
              {pending ? (<><Loader size={16} className="animate-spin" />Sending...</>) : action === "send" ? "Send money" : "Confirm payment"}
            </PaveBtn>
            <PaveBtn variant="ghost" onClick={onCancel} disabled={pending}>Cancel</PaveBtn>
            <button type="button" disabled={pending} onClick={() => setCreating(true)}
              className="text-[13px] font-semibold text-[#3730A3] cursor-pointer">
              No PIN yet? Create one
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
