import { createSlice } from '@reduxjs/toolkit';

const CART_KEY = 'ag_cart';

const getInitialCart = () => {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || '[]');
  } catch {
    return [];
  }
};

const persist = (items) => {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
};

const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: getInitialCart() },
  reducers: {
    addItem(state, action) {
      const { productId, title, price, quantity = 1, sellerId, sellerStripeAccountId, image } = action.payload;
      const existing = state.items.find((i) => i.productId === productId);
      if (existing) {
        existing.quantity += quantity;
      } else {
        state.items.push({ productId, title, price, quantity, sellerId, sellerStripeAccountId, image });
      }
      persist(state.items);
    },
    removeItem(state, action) {
      state.items = state.items.filter((i) => i.productId !== action.payload);
      persist(state.items);
    },
    updateQty(state, action) {
      const { productId, quantity } = action.payload;
      const item = state.items.find((i) => i.productId === productId);
      if (item) {
        if (quantity <= 0) {
          state.items = state.items.filter((i) => i.productId !== productId);
        } else {
          item.quantity = quantity;
        }
      }
      persist(state.items);
    },
    clearCart(state) {
      state.items = [];
      localStorage.removeItem(CART_KEY);
    },
  },
});

export const { addItem, removeItem, updateQty, clearCart } = cartSlice.actions;
export default cartSlice.reducer;

// Selectors
export const selectCartItems = (state) => state.cart.items;
export const selectCartCount = (state) => state.cart.items.reduce((sum, i) => sum + i.quantity, 0);
export const selectCartTotal = (state) =>
  state.cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
