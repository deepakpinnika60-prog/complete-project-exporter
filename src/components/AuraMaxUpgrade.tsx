import { useEffect, useState } from "react";
import { ArrowLeft, Check, Copy, Globe, Infinity as InfinityIcon, Loader2, Mail, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AuraMaxBrand } from "@/components/AuraMaxBrand";
import { AURA_PLANS, UPI_ID, upiLink } from "@/components/AuraUpgradeModal";
import { usePublicConfig } from "@/hooks/usePublicConfig";
import { supabase } from "@/integrations/supabase/client";
import { submitPaymentRequest } from "@/lib/payment.functions";
import qrUltra from "@/assets/qr-a.jpg";

const PLAN = AURA_PLANS["AURA Ultra"];

const PERKS = [
  { Icon: InfinityIcon, title: "Unlimited MAX tasks", text: "No daily cap. Hand over as much work as you like." },
  { Icon: Globe, title: "Browser tasks", text: "MAX works on real websites while you watch or walk away." },
  { Icon: Mail, title: "Send what MAX drafts", text: "Emails from finished tasks go out from your own Gmail." },
  { Icon: Sparkles, title: "All of AURA Ultra", text: "Unlimited chat, images, files, Live and meetings too." },
] as const;

/** Why MAX's upgrade sheet is open. `limit` is set only when today's free MAX tasks are used up. */
export type MaxUpgradeAsk = { reason?: string; limit?: boolean };

/**
 * MAX's own upgrade sheet, in MAX's blue and white. It opens when a free limit is reached or when
 * the person asks for it, never by itself. Payment is the same UPI flow AURA uses.
 */
export function AuraMaxUpgrade({ ask, onClose }: { ask: MaxUpgradeAsk | null; onClose: () => void }) {
  const limits = usePublicConfig();
  const open = ask !== null;
  const [step, setStep] = useState<"plan" | "pay">("plan");
  const [utr, setUtr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep("plan");
    setUtr("");
    // Warm the QR so the pay step shows at once.
    const img = new Image();
    img.src = qrUltra;
    let live = true;
    void (async () => {
      const { data: s } = await supabase.auth.getSession();
      const mail = s.session?.user.email;
      if (!mail) return;
      // Own request only: an admin account can read everyone's.
      const { data } = await supabase
        .from("aura_payment_requests")
        .select("utr_number")
        .eq("email", mail)
        .eq("plan", PLAN.plan)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (live) setPending(data?.utr_number ?? null);
    })();
    return () => {
      live = false;
    };
  }, [open]);

  const submit = async () => {
    if (!/^\d{12}$/.test(utr)) {
      toast.error("Enter the 12-digit UTR number from your UPI app.");
      return;
    }
    setBusy(true);
    let res: { ok: boolean; code: string };
    try {
      res = await submitPaymentRequest({ data: { plan: PLAN.plan, amount: PLAN.price, utr } });
    } catch {
      res = { ok: false, code: "error" };
    }
    setBusy(false);
    if (!res.ok) {
      toast.error(res.code === "23505" ? "This UTR number was already used." : "Could not submit. Try again.");
      return;
    }
    setPending(utr);
    setUtr("");
    setStep("plan");
    toast.success("Payment sent for checking. Your plan unlocks once it is verified.");
  };

  const copy = () => {
    void navigator.clipboard?.writeText(UPI_ID);
    toast.success("UPI ID copied");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-workspace mx-dialog mx-up [&>button:last-child]:hidden" data-step={step}>
        <button type="button" className="mx-up-close" aria-label="Close" onClick={onClose}>
          <X size={18} />
        </button>
        {step === "plan" ? (
          <>
            <div className="mx-up-top">
              <span className="mx-up-ring" aria-hidden="true" />
              <span className="mx-up-ring" aria-hidden="true" />
              <i aria-hidden="true" />
              <i aria-hidden="true" />
              <i aria-hidden="true" />
              <AuraMaxBrand size={128} className="mx-up-figure" />
              <span className="mx-up-tag">AURA Ultra</span>
            </div>
            <div className="mx-up-body">
              <DialogTitle className="mx-up-title">
                {ask?.limit ? "That's today's free tasks" : "Let MAX work without limits"}
              </DialogTitle>
              <DialogDescription className="mx-up-sub">
                {ask?.reason || "Upgrade once and MAX keeps going for a whole month."}
              </DialogDescription>
              {ask?.limit && (
                <div className="mx-up-meter" role="img" aria-label={`${limits.limit_max} of ${limits.limit_max} free MAX tasks used today`}>
                  <span>
                    {Array.from({ length: Math.min(Math.max(limits.limit_max, 1), 10) }, (_, i) => (
                      <b key={i} style={{ animationDelay: `${i * 90}ms` }} />
                    ))}
                  </span>
                  <small>
                    {limits.limit_max} of {limits.limit_max} used · free tasks come back tomorrow
                  </small>
                </div>
              )}
              <ul className="mx-up-perks">
                {PERKS.map(({ Icon, title, text }, i) => (
                  <li key={title} style={{ animationDelay: `${120 + i * 70}ms` }}>
                    <span>
                      <Icon size={18} />
                    </span>
                    <div>
                      <strong>{title}</strong>
                      <small>{text}</small>
                    </div>
                    <Check size={16} />
                  </li>
                ))}
              </ul>
              {pending ? (
                <p className="mx-up-pending" role="status">
                  <Loader2 size={16} className="animate-spin" />
                  Payment being checked (UTR {pending}). Your plan unlocks as soon as it is verified.
                </p>
              ) : (
                <button type="button" className="mx-up-go" onClick={() => setStep("pay")}>
                  <span>Upgrade</span>
                  <em>
                    ₹{PLAN.price}
                    <small> / month</small>
                  </em>
                </button>
              )}
              <button type="button" className="mx-up-later" onClick={onClose}>
                {ask?.limit ? "I'll wait until tomorrow" : "Not now"}
              </button>
            </div>
          </>
        ) : (
          <div className="mx-up-body mx-up-pay">
            <button type="button" className="mx-up-back" onClick={() => setStep("plan")}>
              <ArrowLeft size={16} />
              Back
            </button>
            <DialogTitle className="mx-up-title">Pay ₹{PLAN.price} by UPI</DialogTitle>
            <DialogDescription className="mx-up-sub">
              Scan the code or tap Pay with UPI, then enter the UTR number your UPI app shows.
            </DialogDescription>
            <img src={qrUltra} alt={`UPI QR code for ₹${PLAN.price}`} width={224} height={346} className="mx-up-qr" />
            <button type="button" className="mx-up-upi" onClick={copy}>
              <span>{UPI_ID}</span>
              <Copy size={16} />
            </button>
            <a className="mx-up-go" href={upiLink(PLAN.price, PLAN.plan)}>
              <span>Pay with UPI</span>
              <em>₹{PLAN.price}</em>
            </a>
            <label className="mx-field">
              UTR / UPI reference number
              <input
                value={utr}
                onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
                inputMode="numeric"
                placeholder="12 digits"
              />
            </label>
            <button type="button" className="mx-up-submit" disabled={busy} onClick={() => void submit()}>
              {busy ? "Submitting…" : "I've paid — submit"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
