import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { submitInboxLead } from "@/api/inbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** "Get a quote" form on product pages. Requests land in Admin → Inbox as IoT leads. */
export function ProductQuoteForm({
  productTitle,
  productSlug,
  buttonText,
}: {
  productTitle: string;
  productSlug: string;
  buttonText?: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [qty, setQty] = useState("1");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Please enter your name");
    if (!email.includes("@")) return toast.error("Please enter a valid email address");
    setSending(true);
    try {
      await submitInboxLead({
        data: {
          source: "iot_lead",
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          solution: productTitle,
          subject: `Quote request: ${productTitle}`,
          message: [
            `Product: ${productTitle}`,
            `Link: https://smartzone.pk/products/${productSlug}`,
            `Quantity: ${qty || "1"}`,
            "",
            message.trim() || "Please send me a quotation.",
          ].join("\n"),
        },
      });
      setSent(true);
      toast.success("Quote request sent — we'll reply shortly.");
    } catch {
      toast.error("Could not send your request. Please try WhatsApp or email.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="quote" className="mt-12 rounded-xl border bg-card p-4 sm:p-6 scroll-mt-24">
      <h2 className="text-xl sm:text-2xl font-bold text-[#0B192C] dark:text-foreground">
        {buttonText || "Get a quote"}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Need bulk pricing or installation for {productTitle}? Send your requirements and our team
        will reply with a quotation.
      </p>
      {sent ? (
        <p className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
          Thanks! Your request was received. We usually reply within one business day.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="q-name">Name *</Label>
            <Input
              id="q-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </div>
          <div>
            <Label htmlFor="q-email">Email *</Label>
            <Input
              id="q-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <div>
            <Label htmlFor="q-phone">Phone / WhatsApp</Label>
            <Input
              id="q-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel"
            />
          </div>
          <div>
            <Label htmlFor="q-qty">Quantity</Label>
            <Input
              id="q-qty"
              type="number"
              min="1"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="q-msg">Requirements</Label>
            <Textarea
              id="q-msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              disabled={sending}
              className="min-h-[44px] bg-[#FF7A00] hover:bg-[#E56E00] text-white font-semibold"
            >
              {sending ? "Sending…" : buttonText || "Get a quote"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
