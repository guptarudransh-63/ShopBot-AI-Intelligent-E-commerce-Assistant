import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cartApi } from '../api/client';
import { useAuth } from './AuthContext';

const emptyCart = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  discountAmount: 0,
  coupon: null,
  taxAmount: 0,
  shippingAmount: 0,
  totalAmount: 0,
  hasStockIssues: false,
};

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState(emptyCart);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(emptyCart);
      return emptyCart;
    }
    setLoading(true);
    try {
      const data = await cartApi.get();
      setCart(data);
      return data;
    } catch {
      return emptyCart;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = useCallback(
    async (productId, quantity = 1) => {
      const data = await cartApi.addItem(productId, quantity);
      setCart(data);
      return data;
    },
    []
  );

  const updateQuantity = useCallback(async (itemId, quantity) => {
    const data = await cartApi.updateItem(itemId, quantity);
    setCart(data);
    return data;
  }, []);

  const removeItem = useCallback(async (itemId) => {
    const data = await cartApi.removeItem(itemId);
    setCart(data);
    return data;
  }, []);

  const applyCoupon = useCallback(async (code) => {
    const data = await cartApi.applyCoupon(code);
    setCart(data);
    return data;
  }, []);

  const removeCoupon = useCallback(async () => {
    const data = await cartApi.removeCoupon();
    setCart(data);
    return data;
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        fetchCart,
        addToCart,
        updateQuantity,
        removeItem,
        applyCoupon,
        removeCoupon,
        setCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
