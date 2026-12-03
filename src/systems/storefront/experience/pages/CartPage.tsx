import { useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/Header';
import { useCart } from '../../core/context/CartContext';
import { FiTrash2, FiPlus, FiMinus } from 'react-icons/fi';
import { FaOpencart } from 'react-icons/fa';
import RippleButton from '../components/RippleButton';
import toast from 'react-hot-toast';
import ConfirmModal from '../../../../shared/components/ConfirmModal';
import ProductModal from '../components/ProductModal';
import useStorefront from '../../core/hooks/useStorefront';

export default function CartPage() {
  const { primaryAccent } = useStorefront();
  const { cartItems, removeFromCart, increaseQuantity, decreaseQuantity } = useCart();
  const storeGroups = Array.from(new Map(cartItems.map((item) => [item.storefront, {
    storefront: item.storefront,
    storeName: item.storeName,
    items: cartItems.filter((candidate) => candidate.storefront === item.storefront),
  }] as const)).values());
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<{ id: string; name: string } | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<typeof cartItems[number] | null>(null);

  const handleRemoveClick = (id: string, name: string) => {
    setItemToDelete({ id, name });
  };

  const confirmDelete = () => {
    if (!itemToDelete) return;
    const { id, name } = itemToDelete;
    setItemToDelete(null);
    setSelectedProduct(null);
    setRemovingId(id);

    setTimeout(() => {
      removeFromCart(id);
      setRemovingId(null);
      toast.error(`${name} removed from cart`, {
        style: { background: 'var(--sf-inverse-background)', color: 'var(--sf-inverse-text)', borderRadius: 0 },
        iconTheme: { primary: 'var(--sf-inverse-text)', secondary: 'var(--sf-inverse-background)' },
      });
    }, 300);
  };

  return (
    <>
      <Header sticky={true} showBack={true} />
      <main className="flex min-h-screen flex-col bg-[var(--sf-inverse-background)] px-6 pt-0 pb-12 sm:px-10 lg:px-12 lg:pt-0 lg:pb-20">
        <div className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col">

          {cartItems.length > 0 && <header className="mb-8 mt-8">
            <h1 className="font-heading text-3xl italic text-[var(--sf-inverse-text)]">Saved storefront items</h1>
            <p className="mt-2 max-w-xl font-heading text-sm leading-relaxed text-[var(--sf-inverse-text-muted)]">These items were saved from an earlier storefront catalogue. Provider storefronts are moving to service discovery and bookings; physical products are purchased centrally through Simatu Marketplace.</p>
          </header>}

          {cartItems.length === 0 ? (
            <div className="mt-20 flex flex-col items-center justify-center text-center">
              {/* Cart Icon */}
              <FaOpencart size={64} style={{ color: primaryAccent }} />

              {/* Heading */}
              <h2 className="mt-8 font-heading text-3xl italic text-[var(--sf-inverse-text)]">
                Your cart is empty.
              </h2>

              {/* Paragraph */}
              <p className="mt-3 max-w-sm font-heading text-base leading-relaxed text-[var(--sf-inverse-text-muted)]">
                Explore the Simatu marketplace to discover products from multiple stores and add them to your shared cart.
              </p>

              {/* CTA */}
              <Link
                to="/"
                className="mt-8 inline-flex min-h-12 items-center justify-center border border-[var(--sf-accent)] bg-[var(--sf-accent)] px-8 text-xs font-semibold tracking-wide text-[var(--sf-accent-contrast)] transition-colors hover:bg-transparent hover:text-[var(--sf-accent)]"
              >
                Explore Marketplace
              </Link>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-2">
              {storeGroups.map((group) => (
                <section key={group.storefront} className="mb-5">
                  <div className="mb-3 flex items-center gap-3 border-b border-[var(--sf-inverse-border)] pb-3 text-sm text-[var(--sf-inverse-text)]">
                    <strong>{group.storeName}</strong>
                    <span className="text-xs text-[var(--sf-inverse-text-muted)]">{group.items.length} saved {group.items.length === 1 ? 'item' : 'items'}</span>
                  </div>
                  {group.items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-6 bg-[var(--sf-inverse-background)] pr-3 transition-all duration-300 ease-in-out ${
                    removingId === item.id
                      ? 'opacity-0 scale-95 translate-x-4 pointer-events-none'
                      : 'opacity-100 scale-100 translate-x-0'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(item)}
                    aria-label={`View ${item.name} details`}
                    className={`h-24 w-24 shrink-0 overflow-hidden ${item.placeholderColor} cursor-pointer`}
                  >
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        loading="lazy"
                        className="h-full w-full object-contain p-2"
                      />
                    )}
                  </button>

                  <div className="flex flex-1 flex-col min-w-0">
                    <div className="flex w-full items-start justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(item)}
                        className="truncate text-left font-heading text-base text-[var(--sf-inverse-text)]"
                        aria-label={`View ${item.name} details`}
                      >
                        {item.name}
                      </button>
                      <button
                        onClick={() => handleRemoveClick(item.id, item.name)}
                        aria-label="Remove item"
                        className="shrink-0 flex h-8 w-8 items-center justify-center text-[var(--sf-inverse-text-muted)] transition-colors hover:text-red-500"
                      >
                        <FiTrash2 size={18} />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-4">
                      <div className="flex items-center">
                        <div className="flex items-center border border-[var(--sf-inverse-border)]">
                          <RippleButton
                            onClick={() => decreaseQuantity(item.id)}
                            className="flex h-8 w-8 items-center justify-center bg-[var(--sf-inverse-background)] text-[var(--sf-inverse-text-muted)] transition-colors hover:bg-[var(--sf-accent)] hover:text-[var(--sf-inverse-text)] active:bg-[var(--sf-accent)]"
                            ariaLabel="Decrease quantity"
                            rippleColor={primaryAccent}
                          >
                            <FiMinus size={16} />
                          </RippleButton>
                          <span className="min-w-[1.75rem] text-center font-heading text-base text-[var(--sf-inverse-text)]">
                            {item.quantity}
                          </span>
                          <RippleButton
                            onClick={() => increaseQuantity(item.id)}
                            className="flex h-8 w-8 items-center justify-center bg-[var(--sf-inverse-background)] text-[var(--sf-inverse-text-muted)] transition-colors hover:bg-[var(--sf-accent)] hover:text-[var(--sf-inverse-text)] active:bg-[var(--sf-accent)]"
                            ariaLabel="Increase quantity"
                            rippleColor={primaryAccent}
                          >
                            <FiPlus size={16} />
                          </RippleButton>
                        </div>
                      </div>

                      <span className="shrink-0 text-right font-heading text-base text-[var(--sf-inverse-text-muted)] tabular-nums">
                        {item.price}
                      </span>
                    </div>
                  </div>
                </div>
                  ))}
                </section>
              ))}

              <div className="sticky bottom-0 mt-6 flex flex-col items-start gap-4 border-t border-[var(--sf-inverse-border)] bg-[var(--sf-inverse-background)] pt-5 pb-6">
                <p className="max-w-2xl font-heading text-sm leading-relaxed text-[var(--sf-inverse-text-muted)]">
                  Storefront product checkout is retired. Your saved items remain here so you can review or remove them, but they cannot be purchased through a provider storefront.
                </p>
                <Link
                  to="/"
                  className="inline-flex min-h-12 items-center justify-center border border-[var(--sf-accent)] bg-[var(--sf-accent)] px-8 text-xs font-semibold tracking-wide text-[var(--sf-accent-contrast)] transition-colors hover:bg-transparent hover:text-[var(--sf-accent)]"
                >
                  Explore Simatu Marketplace
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <ProductModal
        product={selectedProduct}
        bgColor="bg-white"
        placeholderColor={selectedProduct?.placeholderColor ?? ''}
        accentColor="text-[var(--sf-accent)]"
        isDark={false}
        mode="cart"
        cartQuantity={selectedProduct?.quantity ?? 1}
        onQuantityChange={(nextQuantity) => {
          if (!selectedProduct) return;
          const currentItem = cartItems.find((item) => item.id === selectedProduct.id);
          if (!currentItem) return;

          const difference = nextQuantity - currentItem.quantity;
          if (difference > 0) {
            for (let i = 0; i < difference; i++) increaseQuantity(selectedProduct.id);
          } else if (difference < 0) {
            for (let i = 0; i < Math.abs(difference); i++) decreaseQuantity(selectedProduct.id);
          }
        }}
        onRemoveFromCart={() => {
          if (!selectedProduct) return;
          setItemToDelete({
            id: selectedProduct.id,
            name: selectedProduct.name,
          });
        }}
        onClose={() => setSelectedProduct(null)}
      />

      <ConfirmModal
        isOpen={!!itemToDelete}
        title="Remove from cart?"
        message={itemToDelete ? `Are you sure you want to remove "${itemToDelete.name}" from your cart? This action cannot be undone.` : ''}
        confirmText="Remove"
        cancelText="Keep it"
        variant="green"
        onConfirm={confirmDelete}
        onCancel={() => setItemToDelete(null)}
      />

    </>
  );
}
