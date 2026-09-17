import type { CartItem, CustomerDetails } from "@/types/cart";
import { formatPrice } from "./formatPrice";

export function buildWhatsAppUrl(
  items: CartItem[],
  customer: CustomerDetails,
  whatsappNumber: string
): string {
  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const itemLines = items
    .map(
      (item) =>
        `  • ${item.quantity}x ${item.name} @ ${formatPrice(item.price)} = *${formatPrice(item.price * item.quantity)}*`
    )
    .join("\n");

  const lines = [
    "*AL BAYT RESTAURANT*",
    "*New Takeaway Order*",
    "————————————————",
    "",
    "*ORDER DETAILS*",
    itemLines,
    "",
    "————————————————",
    `*TOTAL: ${formatPrice(total)}*`,
    "————————————————",
    "",
    "*CUSTOMER DETAILS*",
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}`,
    `Pickup: ${customer.pickupTime}`,
    customer.notes ? `Notes: ${customer.notes}` : null,
  ]
    .filter((line) => line !== null)
    .join("\n");

  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(lines)}`;
}
