"use client";

import { useEffect, useReducer, useState } from "react";
import Image from "next/image";
import type { MenuItem } from "@/types/sanity";
import type { CartAction, CartItem, CartState, CustomerDetails } from "@/types/cart";
import { client } from "@/lib/sanity/client";
import { urlFor } from "@/lib/sanity/image";
import { formatPrice } from "@/lib/formatPrice";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { PICKUP_TIME_OPTIONS, MENU_ITEM_TAGS } from "@/lib/constants";
import DietaryDot from "@/components/menu/DietaryDot";
import QuantitySelector from "@/components/order/QuantitySelector";
import CartPanel from "@/components/order/CartPanel";
import CustomerDetailsForm from "@/components/order/CustomerDetailsForm";
import WhatsAppButton from "@/components/order/WhatsAppButton";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { translations } from "@/lib/i18n";

// ─── Cart reducer ────────────────────────────────────────────────────────────

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "ADD_ITEM": {
      const existing = state.items.find((i) => i.itemId === action.payload.itemId);
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.itemId === action.payload.itemId
              ? { ...i, quantity: i.quantity + 1 }
              : i
          ),
        };
      }
      return { items: [...state.items, { ...action.payload, quantity: 1 }] };
    }
    case "REMOVE_ITEM": {
      const existing = state.items.find((i) => i.itemId === action.payload.itemId);
      if (!existing) return state;
      if (existing.quantity === 1) {
        return { items: state.items.filter((i) => i.itemId !== action.payload.itemId) };
      }
      return {
        items: state.items.map((i) =>
          i.itemId === action.payload.itemId
            ? { ...i, quantity: i.quantity - 1 }
            : i
        ),
      };
    }
    case "UPDATE_QUANTITY": {
      if (action.payload.quantity <= 0) {
        return { items: state.items.filter((i) => i.itemId !== action.payload.itemId) };
      }
      return {
        items: state.items.map((i) =>
          i.itemId === action.payload.itemId
            ? { ...i, quantity: action.payload.quantity }
            : i
        ),
      };
    }
    case "CLEAR_CART":
      return { items: [] };
    default:
      return state;
  }
}

// ─── Validation ──────────────────────────────────────────────────────────────

type FormErrors = Partial<Record<keyof CustomerDetails, string>>;

function validate(customer: CustomerDetails, cart: CartItem[]): FormErrors {
  const errors: FormErrors = {};
  if (!customer.name.trim()) errors.name = "Please enter your name.";
  if (!customer.phone.trim()) {
    errors.phone = "Please enter your phone number.";
  } else if (!/^\d{10}$/.test(customer.phone)) {
    errors.phone = "Enter a valid 10-digit mobile number.";
  }
  if (cart.length === 0) errors.name = "Add at least one item before ordering.";
  return errors;
}

// ─── GROQ query (fresh, no ISR cache) ────────────────────────────────────────

const MENU_QUERY = `*[_type == "menuItem"] | order(category->order asc, order asc) {
  _id,
  name,
  nameRegional,
  description,
  price,
  category->{_id, name, slug, order},
  image,
  isVeg,
  tags,
  isAvailable,
  order
}`;

// ─── Page ────────────────────────────────────────────────────────────────────

export default function OrderPage() {
  const { language } = useLanguage();
  const t = translations[language];
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, dispatch] = useReducer(cartReducer, { items: [] });
  const [customer, setCustomer] = useState<CustomerDetails>({
    name: "",
    phone: "",
    notes: "",
    pickupTime: PICKUP_TIME_OPTIONS[1], // default: 30 mins
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [sent, setSent] = useState(false);

  // Fresh fetch on every mount — never use stale ISR cache for ordering
  useEffect(() => {
    client
      .fetch<MenuItem[]>(MENU_QUERY)
      .then((data) => {
        setItems(data ?? []);
        // Remove newly out-of-stock items from cart
        const availableIds = new Set(
          data.filter((i) => i.isAvailable !== false).map((i) => i._id)
        );
        cart.items.forEach((ci) => {
          if (!availableIds.has(ci.itemId)) {
            dispatch({ type: "REMOVE_ITEM", payload: { itemId: ci.itemId } });
          }
        });
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Group items by category
  const categories = Array.from(
    new Map(
      items
        .filter((i) => i.category)
        .map((i) => [i.category._id, i.category])
    ).values()
  );

  function getQuantity(itemId: string) {
    return cart.items.find((i) => i.itemId === itemId)?.quantity ?? 0;
  }

  function handleSend() {
    const errs = validate(customer, cart.items);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const whatsappNumber =
      process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";
    const url = buildWhatsAppUrl(cart.items, customer, whatsappNumber);
    window.open(url, "_blank", "noopener,noreferrer");
    setSent(true);
  }

  function handleReset() {
    dispatch({ type: "CLEAR_CART" });
    setCustomer({ name: "", phone: "", notes: "", pickupTime: PICKUP_TIME_OPTIONS[1] });
    setErrors({});
    setSent(false);
  }

  // ── Post-send confirmation ──
  if (sent) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="w-14 h-14 bg-gold/10 border border-gold/40 flex items-center justify-center mx-auto mb-5">
            <span className="text-gold text-2xl">✓</span>
          </div>
          <h2 className="font-display text-2xl font-normal text-midnight mb-2">
            {t.orderSent}
          </h2>
          <p className="text-warm-gray text-sm mb-6 leading-relaxed">
            {t.orderSentMessage}
          </p>
          <button
            onClick={handleReset}
            className="bg-gold hover:bg-[#b8943c] text-midnight font-semibold px-8 py-3 uppercase tracking-[0.15em] text-xs transition-colors"
          >
            {t.placeAnotherOrder}
          </button>
        </div>
      </div>
    );
  }

  const cartTotal = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const cartCount = cart.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 pb-28 lg:pb-8">
      <div className="mb-8">
        <p className="text-terracotta text-xs tracking-[0.4em] uppercase mb-2">
          {t.takeaway}
        </p>
        <h1 className="font-display text-3xl font-normal text-midnight">
          {t.orderViaWhatsApp}
        </h1>
        <p className="text-warm-gray text-sm mt-1">{t.pickItemsText}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8 items-start">
        {/* ── Left: Menu ── */}
        <div className="space-y-10">
          {loading && (
            <div className="text-center py-16 text-stone-400">
              <p className="text-2xl mb-2">🍽️</p>
              <p className="text-sm">Loading menu…</p>
            </div>
          )}

          {!loading && items.length === 0 && (
            <p className="text-stone-400 text-sm text-center py-16">
              Menu is being set up. Check back soon!
            </p>
          )}

          {categories.map((cat) => {
            const catItems = items.filter(
              (i) => i.category._id === cat._id
            );
            return (
              <section key={cat._id}>
                <h2 className="font-display text-xl font-normal text-midnight mb-3 border-b border-sand pb-2">
                  {cat.name}
                </h2>
                <div className="space-y-2">
                  {catItems.map((item) => {
                    const qty = getQuantity(item._id);
                    const outOfStock = item.isAvailable === false;
                    return (
                      <div
                        key={item._id}
                        className={`flex gap-3 p-3 border rounded-sm transition-all ${
                          outOfStock
                            ? "opacity-50 bg-sand/30 border-sand"
                            : "bg-white border-sand hover:border-gold/40"
                        }`}
                      >
                        {/* Image */}
                        {item.image && (
                          <div className="relative w-16 h-16 shrink-0 overflow-hidden bg-sand">
                            <Image
                              src={urlFor(item.image).width(128).height(128).url()}
                              alt={item.name}
                              fill
                              className="object-cover opacity-80"
                              sizes="64px"
                              loading="lazy"
                            />
                          </div>
                        )}

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start gap-1.5 mb-0.5">
                            <DietaryDot isVeg={item.isVeg} />
                            <span className={`text-sm font-display font-normal leading-tight ${outOfStock ? "text-warm-gray" : "text-midnight"}`}>
                              {item.name}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-warm-gray mb-1 line-clamp-1">
                              {item.description}
                            </p>
                          )}
                          {item.tags && item.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-1">
                              {item.tags.map((tag) => {
                                const cfg = MENU_ITEM_TAGS[tag];
                                return cfg ? (
                                  <span key={tag} className={`text-xs px-1.5 py-0.5 font-medium ${cfg.color}`}>
                                    {cfg.label}
                                  </span>
                                ) : null;
                              })}
                            </div>
                          )}
                          <div className="flex items-center justify-between mt-1">
                            <span className={`text-sm font-semibold ${outOfStock ? "text-warm-gray" : "text-gold"}`}>
                              {formatPrice(item.price)}
                            </span>
                            {outOfStock ? (
                              <span className="text-xs text-warm-gray bg-sand px-2 py-0.5">
                                Out of Stock
                              </span>
                            ) : (
                              <QuantitySelector
                                quantity={qty}
                                onAdd={() => dispatch({ type: "ADD_ITEM", payload: { itemId: item._id, name: item.name, price: item.price } })}
                                onRemove={() => dispatch({ type: "REMOVE_ITEM", payload: { itemId: item._id } })}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* ── Right: Cart + Form (sticky on desktop, scrollable if tall) ── */}
        <div
          id="order-form"
          className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto space-y-4 scroll-mt-24"
        >
          <CartPanel
            items={cart.items}
            onRemove={(itemId) =>
              dispatch({ type: "REMOVE_ITEM", payload: { itemId } })
            }
          />

          {cart.items.length > 0 && (
            <>
              <div className="bg-white border border-sand p-4">
                <CustomerDetailsForm
                  value={customer}
                  errors={errors}
                  onChange={setCustomer}
                />
              </div>
              <WhatsAppButton
                onClick={handleSend}
                disabled={cart.items.length === 0}
              />
            </>
          )}
        </div>
      </div>

      {/* ── Mobile sticky cart bar ── */}
      {cart.items.length > 0 && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-midnight border-t border-charcoal px-4 py-3 flex items-center justify-between gap-4 shadow-lg">
          <div className="text-sm">
            <span className="font-semibold text-cream">
              {cartCount} {cartCount === 1 ? "item" : "items"}
            </span>
            <span className="text-warm-gray mx-1.5">·</span>
            <span className="font-bold text-gold">{formatPrice(cartTotal)}</span>
          </div>
          <a
            href="#order-form"
            className="bg-gold hover:bg-[#b8943c] text-midnight text-xs font-semibold px-5 py-2.5 uppercase tracking-[0.12em] transition-colors"
          >
            {t.reviewOrder} →
          </a>
        </div>
      )}
    </div>
  );
}
