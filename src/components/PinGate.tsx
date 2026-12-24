import React, { useCallback, useEffect, useRef, useState } from "react";
import { PinPrompt } from "./PinPrompt";
import { registerPinAsker } from "../lib/pinGate";
import { subscribeToAuthLogout } from "../lib/authStorage";
import { fmt } from "../pave-data";

/** Shows the PIN prompt whenever a protected payment is about to be sent. */
export function PinGate() {
  const [request, setRequest] = useState<{ amount: number | null } | null>(null);
  const resolver = useRef<((pin: string | null) => void) | null>(null);

  const finish = useCallback((pin: string | null) => {
    resolver.current?.(pin);
    resolver.current = null;
    setRequest(null);
  }, []);

  useEffect(() => {
    registerPinAsker((amount) => {
      // Only one payment can wait for a PIN at a time.
      if (resolver.current) return Promise.resolve(null);
      return new Promise((resolve) => {
        resolver.current = resolve;
        setRequest({ amount });
      });
    });
    const unsubscribe = subscribeToAuthLogout(() => finish(null));
    return () => {
      registerPinAsker(null);
      unsubscribe();
      finish(null);
    };
  }, [finish]);

  if (!request) return null;
  return (
    <PinPrompt
      amountLabel={request.amount ? fmt(request.amount) : ""}
      action="pay"
      pending={false}
      error=""
      onSubmit={finish}
      onCancel={() => finish(null)}
    />
  );
}
