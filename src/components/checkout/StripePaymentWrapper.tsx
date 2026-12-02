import { useState, useEffect } from "react";
import { PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { createPaymentIntent } from "@/api/stripe";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { StripeProvider } from "./StripeProvider";

function CheckoutForm({
  clientSecret,
  onSuccess,
  amountLabel,
}: {
  clientSecret: string;
  onSuccess: () => void;
  amountLabel: string;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setIsProcessing(true);
    const { error } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });

    if (error) {
      toast.error(error.message ?? "Payment failed");
      setIsProcessing(false);
    } else {
      // The order is marked paid by the signed Stripe webhook, not by the browser.
      toast.success("Payment received — we'll confirm your order by email.");
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <Button disabled={!stripe || isProcessing} className="w-full min-h-[48px]">
        {isProcessing ? "Processing..." : `Pay ${amountLabel}`}
      </Button>
    </form>
  );
}

export function StripePaymentWrapper({
  orderId,
  onSuccess,
  amountLabel,
}: {
  orderId: string;
  /** Display only; the charged amount always comes from the server-priced order. */
  amountPkr?: number;
  onSuccess: () => void;
  amountLabel: string;
}) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  useEffect(() => {
    createPaymentIntent({ data: { order_id: orderId } })
      .then((res) => {
        setClientSecret(res.clientSecret);
      })
      .catch((err) => {
        console.error(err);
        toast.error(err instanceof Error ? err.message : "Failed to initialize payment");
      });
  }, [orderId]);

  if (!clientSecret) {
    return (
      <div className="text-sm text-muted-foreground py-4 text-center">
        Initializing secure payment gateway...
      </div>
    );
  }

  return (
    <StripeProvider clientSecret={clientSecret}>
      <CheckoutForm
        clientSecret={clientSecret}
        amountLabel={amountLabel}
        onSuccess={onSuccess}
      />
    </StripeProvider>
  );
}
