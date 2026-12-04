import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { useGlobalCart } from '../../../../shared/cart/CartContext';
import { FiTrash2, FiPlus, FiMinus } from 'react-icons/fi';
import { FaOpencart } from 'react-icons/fa';
import RippleButton from '../components/RippleButton';
import toast from 'react-hot-toast';
import ConfirmModal from '../../../../shared/components/ConfirmModal';
import ProductModal from '../components/ProductModal';
import MarketplaceCheckoutModal from '../components/MarketplaceCheckoutModal';
import './MarketplaceCartPage.css';

export default function MarketplaceCartPage() {
  const location = useLocation();
  const isCheckoutView = location.pathname === '/checkout';
  const { cartItems, removeFromCart, increaseQuantity, decreaseQuantity } = useGlobalCart();
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<{
    id: string;
    name: string;
    variantId?: string | null;
    size?: string | null;
  } | null>(null);
  const [showMarketplaceCheckout, setShowMarketplaceCheckout] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<typeof cartItems[number] | null>(null);

  const handleRemoveClick = (
    id: string,
    name: string,
    variantId?: string | null,
    size?: string | null,
  ) => setItemToDelete({ id, name, variantId, size });

  const confirmDelete = () => {
    if (!itemToDelete) return;
    const { id, name, variantId, size } = itemToDelete;
    setItemToDelete(null);
    setSelectedProduct(null);
    setRemovingId(id);

    setTimeout(() => {
      removeFromCart(id, variantId ?? null, size ?? null);
      setRemovingId(null);
      toast.error(`${name} removed from cart`, {
        style: { background: '#4d4d4d', color: '#fff', borderRadius: 0 },
        iconTheme: { primary: '#fff', secondary: '#4d4d4d' },
      });
    }, 300);
  };

  const subtotal = cartItems.reduce(
    (total, item) => total + Number(item.price.replace(/[^0-9.]/g, '')) * item.quantity,
    0,
  );

  return (
    <>
      {cartItems.length > 0 && (
        <header className="marketplace-cart__topbar">
          <Link to="/" className="marketplace-cart__back">← Discover</Link>
          <Link to="/cart" className="marketplace-cart__toplink">Marketplace cart</Link>
        </header>
      )}
      <main className="marketplace-cart">
        <div className="marketplace-cart__container">
          {cartItems.length > 0 && (
            <header className="marketplace-cart__heading">
              <h1 className="marketplace-cart__title">{isCheckoutView ? 'Checkout' : 'Your marketplace cart'}</h1>
              <p className="marketplace-cart__intro">Review your products and place one marketplace order.</p>
            </header>
          )}

          {cartItems.length === 0 ? (
            <div className="marketplace-cart__empty">
              <FaOpencart className="marketplace-cart__empty-icon" aria-hidden="true" />
              <h2 className="marketplace-cart__empty-title">Your cart is empty.</h2>
              <p className="marketplace-cart__empty-copy">
                Explore the Simatu marketplace to discover products and add them to your cart.
              </p>
              <Link to="/" className="marketplace-cart__button marketplace-cart__button--primary">
                Explore Marketplace
              </Link>
            </div>
          ) : (
            <div className="marketplace-cart__items-list">
              <section className="marketplace-cart__items">
                {cartItems.map((item) => (
                  <div
                    key={item.id + '-' + (item.variantId || item.size || '')}
                    className={`marketplace-cart__item transition-all duration-300 ease-in-out ${
                      removingId === item.id
                        ? 'opacity-0 scale-95 translate-x-4 pointer-events-none'
                        : 'opacity-100 scale-100 translate-x-0'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(item)}
                      aria-label={`View ${item.name} details`}
                      className={`marketplace-cart__product-image ${item.placeholderColor}`}
                    >
                      {item.image_url && (
                        <img src={item.image_url} alt={item.name} loading="lazy" className="h-full w-full object-contain p-2" />
                      )}
                    </button>

                    <div className="flex flex-1 flex-col min-w-0">
                      <div className="flex w-full items-start justify-between gap-4">
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(item)}
                          className="marketplace-cart__product-name"
                          aria-label={`View ${item.name} details`}
                        >
                          {item.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveClick(item.id, item.name, item.variantId ?? null, item.size ?? null)}
                          aria-label="Remove item"
                          className="marketplace-cart__remove"
                        >
                          <FiTrash2 size={18} />
                        </button>
                      </div>

                      <div className="marketplace-cart__product-meta">
                        <div className="marketplace-cart__quantity">
                          <RippleButton
                            onClick={() => decreaseQuantity(item.id, item.variantId ?? null, item.size ?? null)}
                            className="marketplace-cart__quantity-button"
                            ariaLabel="Decrease quantity"
                            rippleColor="#c4471d"
                          >
                            <FiMinus size={16} />
                          </RippleButton>
                          <span className="marketplace-cart__quantity-value">{item.quantity}</span>
                          <RippleButton
                            onClick={() => increaseQuantity(item.id, item.variantId ?? null, item.size ?? null)}
                            className="marketplace-cart__quantity-button"
                            ariaLabel="Increase quantity"
                            rippleColor="#c4471d"
                          >
                            <FiPlus size={16} />
                          </RippleButton>
                        </div>
                        <span className="marketplace-cart__price">{item.price}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </section>

              <div className="marketplace-cart__summary">
                <div className="marketplace-cart__subtotal">
                  Subtotal: <span className="font-medium">R {subtotal.toFixed(2)}</span>
                </div>
                <div className="flex gap-4">
                  <Link to="/" className="marketplace-cart__button marketplace-cart__button--secondary">
                    Continue Shopping
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowMarketplaceCheckout(true)}
                    className="marketplace-cart__button marketplace-cart__button--primary"
                  >
                    Checkout
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <ProductModal
        product={selectedProduct}
        bgColor="bg-white"
        placeholderColor={selectedProduct?.placeholderColor ?? ''}
        accentColor="text-[var(--hp-color-primary)]"
        isDark={false}
        mode="cart"
        cartQuantity={selectedProduct?.quantity ?? 1}
        onQuantityChange={(nextQuantity) => {
          if (!selectedProduct) return;
          const currentItem = cartItems.find((item) =>
            item.id === selectedProduct.id &&
            (item.variantId || null) === (selectedProduct.variantId || null) &&
            (item.size || null) === (selectedProduct.size || null),
          );
          if (!currentItem) return;

          const difference = nextQuantity - currentItem.quantity;
          if (difference > 0) {
            for (let i = 0; i < difference; i++) increaseQuantity(selectedProduct.id, selectedProduct.variantId ?? null, selectedProduct.size ?? null);
          } else if (difference < 0) {
            for (let i = 0; i < Math.abs(difference); i++) decreaseQuantity(selectedProduct.id, selectedProduct.variantId ?? null, selectedProduct.size ?? null);
          }
        }}
        onRemoveFromCart={() => {
          if (!selectedProduct) return;
          setItemToDelete({
            id: selectedProduct.id,
            name: selectedProduct.name,
            variantId: selectedProduct.variantId ?? null,
            size: selectedProduct.size ?? null,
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

      <MarketplaceCheckoutModal
        isOpen={showMarketplaceCheckout}
        onClose={() => setShowMarketplaceCheckout(false)}
        items={cartItems}
        onSuccess={() => cartItems.forEach((item) => removeFromCart(item.id, item.variantId ?? null, item.size ?? null))}
      />
    </>
  );
}
