const { SchemaType } = require('@google/generative-ai');
const { Order, Product } = require('../models');
const productService = require('../services/productService');
const cartService = require('../services/cartService');
const supportService = require('../services/supportService');
const { serializeProductCard } = require('../utils/helpers');

/**
 * Gemini function calling declarations for all 10 ShopBot AI tools.
 * Every price, stock quantity, order ID, cart total, and ticket number MUST come
 * exclusively from these real backend tool executions.
 */
const geminiToolDeclarations = [
  {
    name: 'search_products',
    description: 'Search the live product catalog using natural language query, category, brand, price range, stock status, and sort order.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        query: { type: SchemaType.STRING, description: 'Search keyword(s) such as "wireless headphones", "programming laptop", "mechanical keyboard"' },
        category: { type: SchemaType.STRING, description: 'Category slug or name (e.g. audio, laptops, smartphones, wearables, gaming, accessories, home-office)' },
        brand: { type: SchemaType.STRING, description: 'Optional brand filter' },
        minPrice: { type: SchemaType.NUMBER, description: 'Minimum price in INR' },
        maxPrice: { type: SchemaType.NUMBER, description: 'Maximum price in INR' },
        inStockOnly: { type: SchemaType.BOOLEAN, description: 'Only return products with available stock > 0' },
        sortBy: {
          type: SchemaType.STRING,
          description: 'Sort order: relevance, price_asc, price_desc, rating, bestselling, newest',
        },
        limit: { type: SchemaType.NUMBER, description: 'Max number of products to return (1-10)' },
      },
    },
  },
  {
    name: 'get_product_details',
    description: 'Fetch full authoritative details, pricing, specifications, rating, and live stock for a specific product by ID, slug, or title.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        identifier: { type: SchemaType.STRING, description: 'Product ID, slug, or exact/partial title' },
      },
      required: ['identifier'],
    },
  },
  {
    name: 'check_inventory',
    description: 'Check real-time stock, reserved stock, and available stock for a product.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        identifier: { type: SchemaType.STRING, description: 'Product ID, slug, SKU, or title' },
      },
      required: ['identifier'],
    },
  },
  {
    name: 'recommend_products',
    description: 'Recommend in-stock top-rated products tailored to user preferences, category, or budget.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        category: { type: SchemaType.STRING, description: 'Optional category name or slug' },
        maxPrice: { type: SchemaType.NUMBER, description: 'Optional budget ceiling in INR' },
        limit: { type: SchemaType.NUMBER, description: 'Number of recommendations (1-8)' },
      },
    },
  },
  {
    name: 'compare_products',
    description: 'Compare 2 to 4 products side by side using real database specifications, pricing, ratings, and stock.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        identifiers: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING },
          description: 'List of 2 to 4 product IDs, slugs, or titles to compare',
        },
      },
      required: ['identifiers'],
    },
  },
  {
    name: 'add_to_cart',
    description: 'Add a real product from the catalog into the authenticated customer’s shopping cart.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        identifier: { type: SchemaType.STRING, description: 'Product ID, slug, or title' },
        quantity: { type: SchemaType.NUMBER, description: 'Quantity to add (default 1)' },
      },
      required: ['identifier'],
    },
  },
  {
    name: 'get_cart_summary',
    description: 'Retrieve the authenticated customer’s current shopping cart items, subtotal, discount, tax, shipping, and total from the database.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {},
    },
  },
  {
    name: 'get_order_status',
    description: 'Fetch the authenticated customer’s specific order by orderNumber or their most recent orders from the database.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        orderNumber: { type: SchemaType.STRING, description: 'Optional specific order number like ORD-261230-ABC123' },
      },
    },
  },
  {
    name: 'create_support_ticket',
    description: 'Create a real customer support ticket in the database for returns, refunds, damaged items, or unresolved issues.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        subject: { type: SchemaType.STRING, description: 'Short ticket subject' },
        description: { type: SchemaType.STRING, description: 'Detailed description of the issue' },
        category: {
          type: SchemaType.STRING,
          description: 'One of: order_issue, return, refund, product_query, payment, technical, other',
        },
        priority: {
          type: SchemaType.STRING,
          description: 'One of: low, normal, high, urgent',
        },
        orderNumber: { type: SchemaType.STRING, description: 'Optional related order number' },
      },
      required: ['subject', 'description'],
    },
  },
  {
    name: 'request_human_support',
    description: 'Transfer the conversation immediately from the AI assistant to a live human support agent queue.',
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        reason: { type: SchemaType.STRING, description: 'Brief reason the customer requested a human agent' },
      },
    },
  },
];

/**
 * Executes a named AI tool against real backend services & MongoDB.
 * Returns { data, uiPayload, summary } so callers get structured DB data AND
 * rich UI card payloads without inventing values.
 */
async function executeTool(toolName, args = {}, context = {}) {
  const { user, conversationId, onHandoff } = context;

  switch (toolName) {
    case 'search_products': {
      const result = await productService.searchProducts({
        q: args.query,
        category: args.category,
        brand: args.brand,
        minPrice: args.minPrice,
        maxPrice: args.maxPrice,
        inStock: args.inStockOnly,
        sort: args.sortBy || 'relevance',
        limit: Math.min(8, Math.max(1, Number(args.limit) || 5)),
      });
      const cards = result.items.map(serializeProductCard);
      return {
        summary: `Found ${result.pagination.total} product(s); showing ${cards.length}`,
        data: { total: result.pagination.total, products: cards },
        uiPayload: { productCards: cards },
      };
    }

    case 'get_product_details': {
      const product = await productService.getProductByIdOrSlug(args.identifier);
      const card = { ...serializeProductCard(product), description: product.description, specs: product.specs || {} };
      return {
        summary: `Fetched details for ${product.title} (₹${product.price})`,
        data: card,
        uiPayload: { productCards: [card] },
      };
    }

    case 'check_inventory': {
      const product = await productService.getProductByIdOrSlug(args.identifier);
      const available = Math.max(0, product.stock - product.reservedStock);
      const status = available === 0 ? 'out_of_stock' : available <= product.lowStockThreshold ? 'low_stock' : 'in_stock';
      return {
        summary: `${product.title}: ${available} available (${status})`,
        data: {
          productId: String(product._id),
          title: product.title,
          sku: product.sku,
          price: product.price,
          stock: product.stock,
          reservedStock: product.reservedStock,
          availableStock: available,
          status,
        },
        uiPayload: { productCards: [serializeProductCard(product)] },
      };
    }

    case 'recommend_products': {
      const recs = await productService.getRecommendations({
        user,
        category: args.category,
        maxPrice: args.maxPrice,
        limit: Math.min(8, Math.max(1, Number(args.limit) || 4)),
      });
      return {
        summary: `Recommended ${recs.length} product(s)`,
        data: { products: recs },
        uiPayload: { productCards: recs },
      };
    }

    case 'compare_products': {
      const comparison = await productService.compareProducts(args.identifiers || []);
      return {
        summary: `Compared ${comparison.products.length} products`,
        data: comparison,
        uiPayload: { comparisonTable: comparison, productCards: comparison.products },
      };
    }

    case 'add_to_cart': {
      if (!user) {
        return {
          summary: 'Login required to add items to cart',
          data: { error: 'Please sign in to add items to your cart.' },
          uiPayload: {},
        };
      }
      const product = await productService.getProductByIdOrSlug(args.identifier);
      const qty = Math.max(1, Math.min(10, Number(args.quantity) || 1));
      const cartSummary = await cartService.addItemToCart(user._id, product._id, qty);
      return {
        summary: `Added ${qty} × ${product.title} to cart (Total: ₹${cartSummary.totalAmount})`,
        data: { added: { title: product.title, quantity: qty, unitPrice: product.price }, cart: cartSummary },
        uiPayload: { cartSummary, productCards: [serializeProductCard(product)] },
      };
    }

    case 'get_cart_summary': {
      if (!user) {
        return {
          summary: 'Login required to view cart',
          data: { error: 'Please sign in to view your cart.' },
          uiPayload: {},
        };
      }
      const cartSummary = await cartService.buildCartSummary(user._id);
      return {
        summary: `Cart has ${cartSummary.itemCount} item(s), total ₹${cartSummary.totalAmount}`,
        data: cartSummary,
        uiPayload: { cartSummary },
      };
    }

    case 'get_order_status': {
      if (!user) {
        return {
          summary: 'Login required to track orders',
          data: { error: 'Please sign in to track your orders.' },
          uiPayload: {},
        };
      }
      const query = { user: user._id };
      if (args.orderNumber) {
        query.orderNumber = String(args.orderNumber).trim().toUpperCase();
      }
      const orders = await Order.find(query).sort({ createdAt: -1 }).limit(args.orderNumber ? 1 : 3);
      if (orders.length === 0) {
        return {
          summary: 'No matching orders found',
          data: { orders: [] },
          uiPayload: {},
        };
      }
      const serialized = orders.map((o) => ({
        _id: String(o._id),
        orderNumber: o.orderNumber,
        status: o.status,
        totalAmount: o.totalAmount,
        paymentStatus: o.payment?.status,
        isMockPayment: Boolean(o.payment?.isMock),
        trackingNumber: o.trackingNumber,
        carrier: o.carrier,
        itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
        items: o.items.map((i) => ({ title: i.title, quantity: i.quantity, unitPrice: i.unitPrice })),
        createdAt: o.createdAt,
        timeline: o.timeline.slice(-4),
      }));
      return {
        summary: `Retrieved ${serialized.length} order(s); latest is ${serialized[0].orderNumber} (${serialized[0].status})`,
        data: { orders: serialized },
        uiPayload: { orderCard: serialized[0] },
      };
    }

    case 'create_support_ticket': {
      if (!user) {
        return {
          summary: 'Login required to create ticket',
          data: { error: 'Please sign in to create a support ticket.' },
          uiPayload: {},
        };
      }
      const validCats = ['order_issue', 'return', 'refund', 'product_query', 'payment', 'technical', 'other'];
      const validPriorities = ['low', 'normal', 'high', 'urgent'];
      const ticket = await supportService.createSupportTicket({
        userId: user._id,
        subject: args.subject || 'Customer Support Request',
        description: args.description || 'Customer requested assistance via ShopBot AI.',
        category: validCats.includes(args.category) ? args.category : 'other',
        priority: validPriorities.includes(args.priority) ? args.priority : 'normal',
        orderNumber: args.orderNumber || null,
        conversationId: conversationId || null,
      });
      const ticketData = {
        _id: String(ticket._id),
        ticketNumber: ticket.ticketNumber,
        subject: ticket.subject,
        category: ticket.category,
        priority: ticket.priority,
        status: ticket.status,
      };
      return {
        summary: `Created support ticket ${ticket.ticketNumber}`,
        data: ticketData,
        uiPayload: { ticketCard: ticketData },
      };
    }

    case 'request_human_support': {
      if (!user || !conversationId) {
        return {
          summary: 'Unable to escalate without an active signed-in conversation',
          data: { error: 'Please sign in to connect with a live support agent.' },
          uiPayload: {},
        };
      }
      const handoff = await supportService.triggerHumanHandoff({
        conversationId,
        customerId: user._id,
        reason: args.reason || 'Customer requested human assistance',
      });
      if (typeof onHandoff === 'function') {
        await onHandoff(handoff);
      }
      return {
        summary: `Transferred conversation to human support (${handoff.onlineAgents} agent(s) online)`,
        data: {
          transferred: true,
          status: handoff.conversation.status,
          mode: handoff.conversation.mode,
          onlineAgents: handoff.onlineAgents,
        },
        uiPayload: { handoffTriggered: true, handoffStatus: handoff.conversation.status },
      };
    }

    default:
      throw new Error(`Unknown AI tool: ${toolName}`);
  }
}

async function resolveSkuOrTitleForTest(sku) {
  return Product.findOne({ sku: String(sku).toUpperCase() });
}

module.exports = {
  geminiToolDeclarations,
  executeTool,
  resolveSkuOrTitleForTest,
};
