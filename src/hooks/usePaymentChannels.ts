import { useEffect, useState } from "react";
import Cookies from "js-cookie";

export type PaymentChannels = { smartpay_enabled: boolean; onebill_enabled: boolean };

/** Which online payment channels the admin has switched on (Admin > Security Settings).
 *  Both read as off until loaded, so a switched-off option never flashes up. */
export function usePaymentChannels(): PaymentChannels {
  const [channels, setChannels] = useState<PaymentChannels>({ smartpay_enabled: false, onebill_enabled: false });
  useEffect(() => {
    let cancelled = false;
    fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000"}/api/admin-panel/payment-channels`, {
      headers: { Authorization: `Bearer ${Cookies.get("auth_token")}` },
    })
      .then((r) => r.json())
      .then((j) => { if (!cancelled && j.success) setChannels(j.settings); })
      .catch((e) => console.error("Failed to load payment channels:", e));
    return () => { cancelled = true; };
  }, []);
  return channels;
}
