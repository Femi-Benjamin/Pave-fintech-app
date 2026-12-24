import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader } from "lucide-react";
import { Input, PaveBtn } from "./UI";
import { getApiErrorMessage } from "../api/auth";
import { PIN_LENGTH, savePin, validatePin, type PinMode } from "../api/pin";

const digits = (value: string) => value.replace(/\D/g, "").slice(0, PIN_LENGTH);

export function PinSettings({ initialMode = "update" }: { initialMode?: PinMode }) {
  const [mode, setMode] = useState<PinMode>(initialMode);
  const [oldPin, setOldPin] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      savePin(mode, mode === "update" ? { oldPin, pin, confirmPin } : { pin, confirmPin }),
    onSuccess: (res) => {
      setOldPin("");
      setPin("");
      setConfirmPin("");
      setDone(res?.message || "Your transaction PIN has been saved.");
    },
  });

  const reset = () => {
    setProblem("");
    setDone("");
    mutation.reset();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mutation.isPending) return;
    reset();
    const invalid = validatePin({ pin, confirmPin, oldPin }, mode);
    if (invalid) setProblem(invalid);
    else mutation.mutate();
  };

  const error =
    problem ||
    (mutation.isError ? getApiErrorMessage(mutation.error, "Unable to save your PIN.") : "");

  return (
    <section className="pave-card !rounded-xl p-4 animate-scale-in">
      <h3 className="mb-1 text-[15px] font-semibold text-[#0D0F1C]">
        {mode === "create" ? "Create transaction PIN" : "Change transaction PIN"}
      </h3>
      <p className="mb-3 text-[13px] text-[#4B5563]">
        Choose a {PIN_LENGTH}-digit PIN. Don't share it with anyone.
      </p>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === "update" && (
          <Input label="Current PIN" type="password" value={oldPin}
            onChange={(v: string) => { setOldPin(digits(v)); reset(); }} />
        )}
        <Input label="New PIN" type="password" value={pin}
          onChange={(v: string) => { setPin(digits(v)); reset(); }} />
        <Input label="Confirm PIN" type="password" value={confirmPin}
          onChange={(v: string) => { setConfirmPin(digits(v)); reset(); }} />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {done && <p role="status" className="text-sm text-green-700">{done}</p>}
        <PaveBtn type="submit"
          disabled={!pin || !confirmPin || (mode === "update" && !oldPin) || mutation.isPending}>
          {mutation.isPending ? (
            <><Loader size={16} className="animate-spin" />Saving...</>
          ) : mode === "create" ? "Create PIN" : "Change PIN"}
        </PaveBtn>
      </form>
      <button type="button"
        onClick={() => { setMode(mode === "create" ? "update" : "create"); reset(); }}
        className="mt-3 text-[13px] font-semibold text-[#3730A3] cursor-pointer">
        {mode === "create" ? "Already have a PIN? Change it" : "No PIN yet? Create one"}
      </button>
    </section>
  );
}
