import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ProductCard } from '../components/ProductCard';
import { ChatMessageView } from '../components/FloatingChatWidget';
import { LoginPage } from '../pages/LoginPage';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';

const mockProduct = {
  _id: '507f1f77bcf86cd799439011',
  title: 'Pulse ANC Wireless Headphones',
  slug: 'pulse-anc-wireless-headphones',
  brand: 'SonicCore',
  price: 2799,
  compareAtPrice: 4499,
  discountPercent: 38,
  stock: 12,
  reservedStock: 2,
  availableStock: 10,
  ratingAvg: 4.8,
  shortDescription: 'Hybrid noise cancelling wireless headphones.',
  images: ['/products/pulse-anc-wireless-headphones.svg'],
};

function wrap(ui) {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthProvider>
          <CartProvider>{ui}</CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('ShopBot AI Frontend Components', () => {
  it('renders ProductCard with discount badge, price in INR, and triggers login callback if signed out', () => {
    const onRequireLogin = vi.fn();
    wrap(<ProductCard product={mockProduct} onRequireLogin={onRequireLogin} />);

    expect(screen.getByText('Pulse ANC Wireless Headphones')).toBeInTheDocument();
    expect(screen.getByText('SonicCore')).toBeInTheDocument();
    expect(screen.getByText('-38%')).toBeInTheDocument();
    expect(screen.getByText('₹2,799')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add to cart/i }));
    expect(onRequireLogin).toHaveBeenCalledTimes(1);
  });

  it('disables Add to Cart when product is out of stock', () => {
    wrap(<ProductCard product={{ ...mockProduct, stock: 0, reservedStock: 0, availableStock: 0 }} />);
    const btn = screen.getByRole('button', { name: /out of stock/i });
    expect(btn).toBeDisabled();
  });

  it('renders AI ChatMessageView with fallback badge, tool call pill, product card, and order card', () => {
    const msg = {
      _id: 'm1',
      senderRole: 'ai',
      senderName: 'ShopBot AI',
      content: 'Found **Pulse ANC** for you!',
      aiMeta: { provider: 'deterministic_fallback', isFallback: true },
      toolCalls: [{ name: 'search_products', resultSummary: 'Found 1 product' }],
      productCards: [
        {
          _id: mockProduct._id,
          title: mockProduct.title,
          slug: mockProduct.slug,
          price: 2799,
          availableStock: 10,
          image: '',
        },
      ],
      orderCard: {
        orderNumber: 'ORD-TEST-9001',
        status: 'shipped',
        totalAmount: 2799,
        itemCount: 1,
      },
    };

    wrap(<ChatMessageView msg={msg} />);
    expect(screen.getByText('Fallback')).toBeInTheDocument();
    expect(screen.getByText('search_products')).toBeInTheDocument();
    expect(screen.getByText('ORD-TEST-9001')).toBeInTheDocument();
    expect(screen.getByText('shipped')).toBeInTheDocument();
  });

  it('renders LoginPage with email/password inputs and quick demo account buttons', () => {
    wrap(<LoginPage />);
    expect(screen.getByText(/welcome back/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Customer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agent' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Admin' })).toBeInTheDocument();
  });
});
