import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type CartItem = {
  id: string;
  name: string;
  price: string;
  placeholderColor: string;
  image_url?: string | null;
  description?: string | null;
  category: string;
  size?: string | null;
  variantId?: string | null;
  variantName?: string | null;
  variantOptions?: Record<string, unknown> | null;
  quantity: number;
};

export type NewCartItem = Omit<CartItem, 'quantity'> & { quantity?: number };

export type CartState = {
  cartItems: CartItem[];
  addToCart: (item: NewCartItem) => void;
  removeFromCart: (id: string, variantId?: string | null, size?: string | null) => void;
  increaseQuantity: (id: string, variantId?: string | null, size?: string | null) => void;
  decreaseQuantity: (id: string, variantId?: string | null, size?: string | null) => void;
  clearCart: () => void;
  cartTotal: number;
};

const CartContext = createContext<CartState | undefined>(undefined);
export const MARKETPLACE_CART_KEY = 'simatu-marketplace-cart';

const parsePrice = (price: string) => {
  const num = parseFloat(price.replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) ? num : 0;
};

function normalizeItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .filter((item) => typeof item.id === 'string' && typeof item.name === 'string')
    .map((item) => ({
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
      variantOptions: item.variantOptions && typeof item.variantOptions === 'object'
        ? item.variantOptions as Record<string, unknown>
        : null,
      quantity: Math.max(1, Number(item.quantity) || 1),
    }));
}

function readCart(): CartItem[] {
  try {
    return normalizeItems(JSON.parse(window.localStorage.getItem(MARKETPLACE_CART_KEY) || '[]'));
  } catch {
    return [];
  }
}

function MarketplaceCartProvider({ children }: { children: ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>(readCart);

  useEffect(() => {
    try {
      window.localStorage.setItem(MARKETPLACE_CART_KEY, JSON.stringify(cartItems));
    } catch {
      // The cart remains usable when browser storage is unavailable.
    }
  }, [cartItems]);

  const addToCart = (item: NewCartItem) => setCartItems((previous) => {
    const requestedQuantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const matches = (candidate: CartItem) =>
      candidate.id === item.id &&
      (candidate.size || null) === (item.size || null) &&
      (candidate.variantId || null) === (item.variantId || null);
    const found = previous.find(matches);

    if (found) {
      return previous.map((candidate) =>
        matches(candidate)
          ? { ...candidate, quantity: candidate.quantity + requestedQuantity }
          : candidate,
      );
    }

    return [...previous, { ...item, quantity: requestedQuantity }];
  });

  const matches = (
    item: CartItem,
    id: string,
    variantId?: string | null,
    size?: string | null,
  ) =>
    item.id === id &&
    (variantId === undefined || (item.variantId || null) === variantId) &&
    (size === undefined || (item.size || null) === size);

  const removeFromCart = (id: string, variantId?: string | null, size?: string | null) =>
    setCartItems((items) => items.filter((item) => !matches(item, id, variantId, size)));

  const increaseQuantity = (id: string, variantId?: string | null, size?: string | null) =>
    setCartItems((items) => items.map((item) =>
      matches(item, id, variantId, size)
        ? { ...item, quantity: item.quantity + 1 }
        : item,
    ));

  const decreaseQuantity = (id: string, variantId?: string | null, size?: string | null) =>
    setCartItems((items) => items.map((item) =>
      matches(item, id, variantId, size)
        ? { ...item, quantity: Math.max(1, item.quantity - 1) }
        : item,
    ));

  const clearCart = () => setCartItems([]);
  const cartTotal = cartItems.reduce((total, item) => total + parsePrice(item.price) * item.quantity, 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      increaseQuantity,
      decreaseQuantity,
      clearCart,
      cartTotal,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function GlobalCartProvider({ children }: { children: ReactNode }) {
  return <MarketplaceCartProvider>{children}</MarketplaceCartProvider>;
}

export function useGlobalCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('Global cart hooks must be used within a GlobalCartProvider scope');
  return context;
}
