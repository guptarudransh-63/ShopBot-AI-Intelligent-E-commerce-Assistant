const { executeTool } = require('./tools');
const { Product } = require('../models');
const { formatINR } = require('../utils/helpers');

function extractPriceLimit(text) {
  const lower = text.toLowerCase();
  const match = lower.match(/(?:under|below|less than|max|budget|upto|up to|within)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(k)?/i);
  if (match) {
    let value = Number(match[1].replace(/,/g, ''));
    if (match[2] === 'k') value *= 1000;
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  const bareRupee = lower.match(/(?:₹|rs\.?)\s*([\d,]+)\s*(k)?/i);
  if (bareRupee && /(under|below|budget|max)/.test(lower)) {
    let value = Number(bareRupee[1].replace(/,/g, ''));
    if (bareRupee[2] === 'k') value *= 1000;
    return value;
  }
  return null;
}

function detectCategory(text) {
  const lower = text.toLowerCase();
  if (/headphone|earbud|earphone|speaker|audio|soundbar|airpod|mic\b/.test(lower)) return 'audio';
  if (/laptop|notebook|macbook|ultrabook|coding laptop|programming/.test(lower)) return 'laptops';
  if (/phone|smartphone|mobile|iphone|android|5g/.test(lower)) return 'smartphones';
  if (/watch|smartwatch|band|fitness|wearable/.test(lower)) return 'wearables';
  if (/game|gaming|controller|mouse|keyboard|headset|console/.test(lower)) return 'gaming';
  if (/chair|desk|monitor|webcam|hub|dock|stand|lamp|office/.test(lower)) return 'home-office';
  if (/charger|cable|power bank|case|bag|sleeve|adapter|accessor/.test(lower)) return 'accessories';
  return null;
}

async function findMentionedProducts(text, limit = 4) {
  const lower = text.toLowerCase();
  const products = await Product.find({ isActive: true }).select('title slug brand sku tags');
  const scored = [];
  for (const p of products) {
    const titleLower = p.title.toLowerCase();
    let score = 0;
    if (lower.includes(titleLower)) score += 10;
    if (lower.includes(p.slug)) score += 10;
    if (lower.includes(p.sku.toLowerCase())) score += 10;
    const words = titleLower.split(/\s+/).filter((w) => w.length >= 3);
    for (const w of words) {
      if (lower.includes(w)) score += 2;
    }
    if (score >= 4) scored.push({ p, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.p);
}

/**
 * Deterministic fallback assistant invoked when GEMINI_API_KEY is absent or the
 * live Gemini API fails. Always invokes the exact same real DB tool functions.
 */
async function runDeterministicFallback({ message, context }) {
  const startedAt = Date.now();
  const text = String(message || '').trim();
  const lower = text.toLowerCase();
  const toolCalls = [];
  const mergedUi = {
    productCards: [],
    comparisonTable: null,
    orderCard: null,
    cartSummary: null,
    ticketCard: null,
    handoffTriggered: false,
  };

  const runTool = async (name, args) => {
    const res = await executeTool(name, args, context);
    toolCalls.push({ name, args, resultSummary: res.summary });
    if (res.uiPayload?.productCards?.length) mergedUi.productCards = res.uiPayload.productCards;
    if (res.uiPayload?.comparisonTable) mergedUi.comparisonTable = res.uiPayload.comparisonTable;
    if (res.uiPayload?.orderCard) mergedUi.orderCard = res.uiPayload.orderCard;
    if (res.uiPayload?.cartSummary) mergedUi.cartSummary = res.uiPayload.cartSummary;
    if (res.uiPayload?.ticketCard) mergedUi.ticketCard = res.uiPayload.ticketCard;
    if (res.uiPayload?.handoffTriggered) mergedUi.handoffTriggered = true;
    return res;
  };

  let replyText = '';

  // 1. Human support handoff
  if (/(human|agent|live support|real person|speak to someone|talk to support|representative|escalate|connect me)/i.test(lower)) {
    const res = await runTool('request_human_support', { reason: text });
    if (res.data?.transferred) {
      replyText =
        'I have transferred your conversation to our human support team. I am stepping back so a real support specialist can assist you directly. Your chat history is preserved.';
    } else {
      replyText = res.data?.error || 'Please sign in first so I can connect you to a live support agent.';
    }
  }
  // 2. Return / refund / support ticket creation
  else if (/(return|refund|damaged|defective|missing item|create ticket|support ticket|complaint|broken)/i.test(lower)) {
    const orderMatch = text.match(/ORD-[A-Z0-9-]+/i);
    const category = /refund/i.test(lower) ? 'refund' : /return/i.test(lower) ? 'return' : 'order_issue';
    const res = await runTool('create_support_ticket', {
      subject: `${category === 'refund' ? 'Refund' : category === 'return' ? 'Return' : 'Order'} request via ShopBot AI`,
      description: text,
      category,
      priority: /urgent|damaged|broken|missing/i.test(lower) ? 'high' : 'normal',
      orderNumber: orderMatch ? orderMatch[0].toUpperCase() : undefined,
    });
    if (res.data?.ticketNumber) {
      replyText = `I've opened support ticket **${res.data.ticketNumber}** (${res.data.category}, priority: ${res.data.priority}) for your request. Our support team will follow up promptly. Would you also like me to connect you with a live human agent?`;
    } else {
      replyText = res.data?.error || 'Please sign in so I can create a support ticket for your return or refund.';
    }
  }
  // 3. Track / order status
  else if (/(track|order status|where is my order|recent order|my order|delivery status|ord-)/i.test(lower)) {
    const orderMatch = text.match(/ORD-[A-Z0-9-]+/i);
    const res = await runTool('get_order_status', { orderNumber: orderMatch ? orderMatch[0].toUpperCase() : undefined });
    if (res.data?.error) {
      replyText = res.data.error;
    } else if (!res.data?.orders?.length) {
      replyText = orderMatch
        ? `I could not find an order matching **${orderMatch[0].toUpperCase()}** under your account.`
        : 'You do not have any orders yet. Explore our catalog or ask me for recommendations!';
    } else {
      const o = res.data.orders[0];
      replyText = `Your order **${o.orderNumber}** is currently **${o.status.replace(/_/g, ' ')}** (Total: ${formatINR(o.totalAmount)}, ${o.itemCount} item(s)${o.trackingNumber ? `, Tracking: ${o.trackingNumber}` : ''}).${o.isMockPayment ? ' *(Demo mock payment record)*' : ''}`;
    }
  }
  // 4. Add to cart
  else if (/add\s+.+\s+to\s+(?:my\s+)?cart|buy this|add to cart/i.test(lower)) {
    const mentioned = await findMentionedProducts(text, 1);
    const target = mentioned[0] || (context.lastProductId ? { _id: context.lastProductId } : null);
    if (!target) {
      replyText = 'Please tell me the exact product name you would like to add to your cart (for example: "Add Pulse ANC Headphones to my cart").';
    } else {
      const qtyMatch = lower.match(/\b(\d+)\s*(?:x|units?|pieces?|qty)?\b/);
      const qty = qtyMatch ? Math.min(10, Math.max(1, Number(qtyMatch[1]))) : 1;
      try {
        const res = await runTool('add_to_cart', { identifier: String(target._id), quantity: qty });
        if (res.data?.error) {
          replyText = res.data.error;
        } else {
          replyText = `Added **${res.data.added.quantity} × ${res.data.added.title}** (${formatINR(res.data.added.unitPrice)} each) to your cart. Your updated cart total is **${formatINR(res.data.cart.totalAmount)}** across ${res.data.cart.itemCount} item(s).`;
        }
      } catch (err) {
        replyText = `I couldn't add that item to your cart: ${err.message}`;
      }
    }
  }
  // 5. View cart
  else if (/(show cart|view cart|my cart|cart summary|what's in my cart|whats in my cart|in my bag)/i.test(lower)) {
    const res = await runTool('get_cart_summary', {});
    if (res.data?.error) {
      replyText = res.data.error;
    } else if (res.data.itemCount === 0) {
      replyText = 'Your shopping cart is currently empty. Ask me to find products or recommend deals!';
    } else {
      replyText = `You have **${res.data.itemCount} item(s)** in your cart. Subtotal: ${formatINR(res.data.subtotal)}${res.data.discountAmount > 0 ? `, Discount: -${formatINR(res.data.discountAmount)}` : ''}, GST: ${formatINR(res.data.taxAmount)}, Shipping: ${res.data.shippingAmount === 0 ? 'FREE' : formatINR(res.data.shippingAmount)}. **Total: ${formatINR(res.data.totalAmount)}**.`;
    }
  }
  // 6. Compare products
  else if (/(compare|versus|\bvs\.?\b|difference between)/i.test(lower)) {
    const mentioned = await findMentionedProducts(text, 4);
    let identifiers = mentioned.map((p) => String(p._id));
    if (identifiers.length < 2) {
      const cat = detectCategory(lower) || 'smartphones';
      const fallbackList = await runTool('search_products', { category: cat, sortBy: 'rating', limit: 2 });
      identifiers = (fallbackList.data?.products || []).map((p) => p._id);
    }
    if (identifiers.length >= 2) {
      const res = await runTool('compare_products', { identifiers: identifiers.slice(0, 3) });
      const cmp = res.data;
      replyText = `Here is a live side-by-side comparison of **${cmp.products.map((p) => p.title).join(' vs ')}**. Lowest price: **${cmp.winnerByPrice}**. Highest rated: **${cmp.winnerByRating}**.`;
    } else {
      replyText = 'Please mention two specific products to compare, e.g., "Compare Nova X Pro 5G and PixelEdge Ultra".';
    }
  }
  // 7. Best-selling / trending
  else if (/(best.?sell|top selling|popular|trending|most bought)/i.test(lower)) {
    const maxPrice = extractPriceLimit(lower);
    const category = detectCategory(lower);
    const res = await runTool('search_products', {
      category: category || undefined,
      maxPrice: maxPrice || undefined,
      sortBy: 'bestselling',
      inStockOnly: true,
      limit: 5,
    });
    const list = res.data?.products || [];
    replyText = list.length
      ? `Here are our top **${list.length} best-selling** products${category ? ` in ${category}` : ''}${maxPrice ? ` under ${formatINR(maxPrice)}` : ''} right from our live catalog:`
      : 'No best-selling products matched that filter.';
  }
  // 8. Check stock / availability
  else if (/(in stock|available|stock|availability|inventory)/i.test(lower)) {
    const mentioned = await findMentionedProducts(text, 1);
    if (mentioned.length > 0 && !/(which|all|show|list)/i.test(lower)) {
      const res = await runTool('check_inventory', { identifier: String(mentioned[0]._id) });
      const d = res.data;
      replyText = `**${d.title}** (SKU: ${d.sku}) is currently **${d.status.replace(/_/g, ' ')}** with **${d.availableStock}** unit(s) available to purchase (${d.reservedStock} reserved in active checkouts). Price: **${formatINR(d.price)}**.`;
    } else {
      const category = detectCategory(lower);
      const maxPrice = extractPriceLimit(lower);
      const res = await runTool('search_products', {
        category: category || undefined,
        maxPrice: maxPrice || undefined,
        inStockOnly: true,
        sortBy: 'bestselling',
        limit: 6,
      });
      replyText = `Here are **${res.data.total}** products currently in stock${category ? ` in ${category}` : ''}. Showing the top ${res.data.products.length}:`;
    }
  }
  // 9. Personalized recommendations
  else if (/(recommend|suggest|best .* for|looking for|preferences|gift|programming|gaming|work from home)/i.test(lower)) {
    const category = detectCategory(lower);
    const maxPrice = extractPriceLimit(lower);
    if (/programming|coding|developer/i.test(lower)) {
      const res = await runTool('search_products', { category: 'laptops', query: '', maxPrice: maxPrice || undefined, inStockOnly: true, sortBy: 'rating', limit: 4 });
      replyText = `For programming and development, I recommend these top-rated in-stock laptops${maxPrice ? ` under ${formatINR(maxPrice)}` : ''} with strong CPU, RAM, and battery specs:`;
      if (!res.data?.products?.length) {
        await runTool('recommend_products', { maxPrice: maxPrice || undefined, limit: 4 });
      }
    } else {
      const res = await runTool('recommend_products', { category: category || undefined, maxPrice: maxPrice || undefined, limit: 4 });
      replyText = res.data?.products?.length
        ? `Based on live ratings, stock, and ${context.user?.preferences?.categories?.length ? 'your saved preferences' : 'popularity'}, here are my top recommendations${maxPrice ? ` under ${formatINR(maxPrice)}` : ''}:`
        : `I couldn't find in-stock recommendations within that exact filter. Try raising your budget slightly.`;
    }
  }
  // 10. General search / greeting
  else if (/^(hi|hello|hey|good morning|good evening|help|what can you do)/i.test(lower)) {
    const res = await runTool('recommend_products', { limit: 4 });
    replyText = `Hello${context.user?.name ? `, ${context.user.name.split(' ')[0]}` : ''}! I'm **ShopBot AI** *(running in Deterministic Fallback Mode — live database connected)*. I can help you search products, compare specs, check stock, manage your cart, track orders, create return tickets, or transfer you to a human specialist. Here are a few popular picks to start:`;
    if (!res.data?.products?.length) mergedUi.productCards = [];
  } else {
    const maxPrice = extractPriceLimit(lower);
    const category = detectCategory(lower);
    const cleanedQuery = lower
      .replace(/(find|show|me|give|search|under|below|less than|upto|up to|with|for|the|a|an|please|i want|need|buy)/g, ' ')
      .replace(/(?:₹|rs\.?|inr)?\s*[\d,]+k?/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const res = await runTool('search_products', {
      q: undefined,
      query: cleanedQuery.length >= 2 && !category ? cleanedQuery : category && cleanedQuery.length >= 4 && !/^(wireless )?(headphones|laptop|phone|smartphone|watch)s?$/.test(cleanedQuery) ? cleanedQuery : undefined,
      category: category || undefined,
      maxPrice: maxPrice || undefined,
      sortBy: maxPrice ? 'price_asc' : 'relevance',
      limit: 5,
    });

    if (res.data?.products?.length) {
      replyText = `I found **${res.data.total}** matching product(s)${maxPrice ? ` under ${formatINR(maxPrice)}` : ''} in our live catalog:`;
    } else if (cleanedQuery) {
      // Retry without category constraint
      const broad = await runTool('search_products', { query: cleanedQuery.split(' ')[0], maxPrice: maxPrice || undefined, limit: 4 });
      replyText = broad.data?.products?.length
        ? `Here are the closest matches from our catalog${maxPrice ? ` under ${formatINR(maxPrice)}` : ''}:`
        : `I couldn't find exact matches for "${text}"${maxPrice ? ` under ${formatINR(maxPrice)}` : ''}. Try broadening your price range or ask for recommendations!`;
    } else {
      await runTool('recommend_products', { limit: 4 });
      replyText = `I didn't find an exact filter match, so here are some popular in-stock products from our store:`;
    }
  }

  return {
    content: replyText,
    toolCalls,
    uiPayload: mergedUi,
    aiMeta: {
      provider: 'deterministic_fallback',
      model: 'deterministic-rules-v1',
      isFallback: true,
      latencyMs: Date.now() - startedAt,
    },
  };
}

module.exports = { runDeterministicFallback };
