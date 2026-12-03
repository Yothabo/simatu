import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type CartItem = {
  id: string; name: string; price: string; placeholderColor: string;
  image_url?: string | null; description?: string | null; category: string;
  size?: string | null; variantId?: string | null; variantName?: string | null; variantOptions?: Record<string, unknown> | null; quantity: number; storefront: string; storeName: string;
};
export type NewCartItem = Omit<CartItem, 'quantity' | 'storeName'> & { storeName?: string; quantity?: number };
export type CartState = {
  cartItems: CartItem[];
  addToCart: (item: NewCartItem) => void;
  removeFromCart: (id: string, storefront?: string, variantId?: string | null, size?: string | null) => void;
  increaseQuantity: (id: string, storefront?: string, variantId?: string | null, size?: string | null) => void;
  decreaseQuantity: (id: string, storefront?: string, variantId?: string | null, size?: string | null) => void;
  clearCart: () => void;
  cartTotal: number;
};

const CartContext = createContext<CartState | undefined>(undefined);
export const MARKETPLACE_CART_KEY = 'simatu-marketplace-cart';
export const STOREFRONT_CART_KEYS: Record<string, string> = {
  yotaabo: 'yotaabo-cart',
  poshies: 'poshies-cart',
};

const parsePrice = (price: string) => {
  const num = parseFloat(price.replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) ? num : 0;
};

function normalizeItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter(item => typeof item.id === 'string' && typeof item.name === 'string')
    .map(item => {
      const storefront = typeof item.storefront === 'string' ? item.storefront : 'unknown';
      return {
        id: String(item.id),
        name: String(item.name),
        price: String(item.price ?? 'R 0'),
        placeholderColor: String(item.placeholderColor ?? 'bg-[var(--sf-surface-soft)]'),
        image_url: typeof item.image_url === 'string' ? item.image_url : null,
        description: typeof item.description === 'string' ? item.description : null,
        category: String(item.category ?? 'General'),
        size: typeof item.size === 'string' ? item.size : null,
        variantId: typeof item.variantId === 'string' ? item.variantId : null,
        variantName: typeof item.variantName === 'string' ? item.variantName : null,
        variantOptions: item.variantOptions && typeof item.variantOptions === 'object' ? item.variantOptions as Record<string, unknown> : null,
        quantity: Math.max(1, Number(item.quantity) || 1),
        storefront,
        storeName: typeof item.storeName === 'string' ? item.storeName : storefront,
      };
    });
}

function readCart(storageKey: string): CartItem[] {
  try {
    return normalizeItems(JSON.parse(window.localStorage.getItem(storageKey) || '[]'));
  } catch {
    return [];
  }
}

/** One cart engine; each provider instance is isolated by its storage key and storefront scope. */
export function CartProvider({
  storageKey,
  defaultStorefront,
  forceStorefront,
  children,
}: {
  storageKey: string;
  defaultStorefront?: string;
  forceStorefront?: string;
  children: ReactNode;
}) {
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    const items = readCart(storageKey);
    return forceStorefront ? items.filter((item) => item.storefront === forceStorefront) : items;
  });

  useEffect(() => {
    try { window.localStorage.setItem(storageKey, JSON.stringify(cartItems)); } catch {}
  }, [storageKey, cartItems]);

  const addToCart = (item: NewCartItem) => setCartItems(prev => {
    const storefront = forceStorefront || item.storefront || defaultStorefront || 'unknown';
    const requestedQuantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const found = prev.find(p => p.id === item.id && p.storefront === storefront && (p.size || null) === (item.size || null) && (p.variantId || null) === (item.variantId || null));
    if (found) return prev.map(p => p.id === item.id && p.storefront === storefront && (p.size || null) === (item.size || null) && (p.variantId || null) === (item.variantId || null) ? { ...p, quantity: p.quantity + requestedQuantity } : p);
    return [...prev, {
      ...item,
      storefront,
      storeName: item.storeName || defaultStorefront || storefront,
      quantity: requestedQuantity,
    }];
  });

  const matches = (item: CartItem, id: string, storefront?: string, variantId?: string | null, size?: string | null) =>
    item.id === id && (storefront === undefined || item.storefront === storefront) && (variantId === undefined || (item.variantId || null) === variantId) && (size === undefined || (item.size || null) === size);
  const removeFromCart = (id: string, storefront?: string, variantId?: string | null, size?: string | null) => setCartItems(prev => prev.filter(item => !matches(item, id, storefront, variantId, size)));
  const increaseQuantity = (id: string, storefront?: string, variantId?: string | null, size?: string | null) => setCartItems(prev => prev.map(item => matches(item, id, storefront, variantId, size) ? { ...item, quantity: item.quantity + 1 } : item));
  const decreaseQuantity = (id: string, storefront?: string, variantId?: string | null, size?: string | null) => setCartItems(prev => prev.map(item => matches(item, id, storefront, variantId, size) ? { ...item, quantity: Math.max(1, item.quantity - 1) } : item));
  const clearCart = () => setCartItems([]);
  const cartTotal = cartItems.reduce((total, item) => total + parsePrice(item.price) * item.quantity, 0);

  return <CartContext.Provider value={{ cartItems, addToCart, removeFromCart, increaseQuantity, decreaseQuantity, clearCart, cartTotal }}>{children}</CartContext.Provider>;
}

export function useScopedCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('Cart hooks must be used within a CartProvider scope');
  return context;
}

export function GlobalCartProvider({ children }: { children: ReactNode }) {
  return <CartProvider storageKey={MARKETPLACE_CART_KEY} defaultStorefront="marketplace" forceStorefront="marketplace">{children}</CartProvider>;
}

export const useGlobalCart = useScopedCart;
