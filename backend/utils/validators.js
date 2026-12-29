const { z } = require('zod');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectId = z.string().regex(objectIdRegex, 'Invalid ID format');

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(20),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(12),
  country: z.string().trim().min(2).max(80).optional().default('India'),
  isDefault: z.boolean().optional(),
});

const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(150),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    phone: z.string().trim().max(20).optional().default(''),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  }),
});

const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().max(20).optional(),
    preferences: z
      .object({
        categories: z.array(z.string().trim().max(60)).max(15).optional(),
        brands: z.array(z.string().trim().max(60)).max(15).optional(),
        budgetMax: z.number().nonnegative().nullable().optional(),
      })
      .optional(),
  }),
});

const addAddressSchema = z.object({
  body: addressSchema,
});

const productCreateSchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(160),
    slug: z.string().trim().min(2).max(180).optional(),
    sku: z.string().trim().min(2).max(60),
    brand: z.string().trim().min(1).max(80),
    category: objectId,
    shortDescription: z.string().trim().max(280).optional().default(''),
    description: z.string().trim().min(5).max(8000),
    price: z.coerce.number().positive(),
    compareAtPrice: z.coerce.number().positive().nullable().optional(),
    images: z.array(z.string().trim().min(1).max(500)).max(10).optional().default([]),
    stock: z.coerce.number().int().min(0),
    lowStockThreshold: z.coerce.number().int().min(0).optional().default(5),
    specs: z.record(z.any()).optional().default({}),
    tags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
    isFeatured: z.boolean().optional().default(false),
    isTrending: z.boolean().optional().default(false),
    isActive: z.boolean().optional().default(true),
  }),
});

const productUpdateSchema = z.object({
  params: z.object({ id: objectId }),
  body: productCreateSchema.shape.body.partial(),
});

const categoryCreateSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80),
    slug: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).optional().default(''),
    image: z.string().trim().max(500).optional().default(''),
    icon: z.string().trim().max(40).optional().default('Tag'),
    displayOrder: z.coerce.number().int().optional().default(0),
    isActive: z.boolean().optional().default(true),
  }),
});

const cartAddSchema = z.object({
  body: z.object({
    productId: objectId,
    quantity: z.coerce.number().int().min(1).max(20).default(1),
  }),
});

const cartUpdateSchema = z.object({
  params: z.object({ itemId: objectId }),
  body: z.object({
    quantity: z.coerce.number().int().min(1).max(20),
  }),
});

const applyCouponSchema = z.object({
  body: z.object({
    code: z.string().trim().min(2).max(40),
  }),
});

const draftOrderCreateSchema = z.object({
  body: z.object({
    customerInfo: z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email(),
      phone: z.string().trim().min(7).max(20),
    }),
    shippingAddress: addressSchema,
    paymentMethod: z.enum(['mock_card', 'mock_upi', 'mock_cod']).default('mock_card'),
    couponCode: z.string().trim().max(40).nullable().optional(),
    notes: z.string().trim().max(500).optional().default(''),
  }),
});

const confirmOrderSchema = z.object({
  body: z.object({
    draftOrderId: objectId,
    idempotencyKey: z.string().trim().min(8).max(120),
    paymentMethod: z.enum(['mock_card', 'mock_upi', 'mock_cod']).optional(),
  }),
});

const reviewCreateSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().min(2).max(120),
    comment: z.string().trim().min(5).max(2000),
  }),
});

const orderStatusUpdateSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    status: z.enum(['confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refund_requested', 'refunded']),
    note: z.string().trim().max(400).optional().default(''),
    trackingNumber: z.string().trim().max(80).optional(),
    carrier: z.string().trim().max(80).optional(),
  }),
});

const refundRequestSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    reason: z.string().trim().min(5).max(1000),
  }),
});

const refundReviewSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    decision: z.enum(['approved', 'rejected']),
    adminNote: z.string().trim().max(500).optional().default(''),
  }),
});

const chatMessageSchema = z.object({
  body: z.object({
    conversationId: objectId.optional(),
    message: z.string().trim().min(1).max(4000),
  }),
});

const supportTicketCreateSchema = z.object({
  body: z.object({
    subject: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(4000),
    category: z.enum(['order_issue', 'return', 'refund', 'product_query', 'payment', 'technical', 'other']).default('other'),
    priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
    orderId: objectId.optional(),
    conversationId: objectId.optional(),
  }),
});

const couponCreateSchema = z.object({
  body: z.object({
    code: z.string().trim().min(2).max(40),
    description: z.string().trim().max(240).optional().default(''),
    discountType: z.enum(['percent', 'fixed']),
    discountValue: z.coerce.number().positive(),
    minOrderAmount: z.coerce.number().min(0).optional().default(0),
    maxDiscountAmount: z.coerce.number().positive().nullable().optional(),
    usageLimit: z.coerce.number().int().positive().nullable().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
    isActive: z.boolean().optional().default(true),
  }),
});

module.exports = {
  objectId,
  registerSchema,
  loginSchema,
  updateProfileSchema,
  addAddressSchema,
  productCreateSchema,
  productUpdateSchema,
  categoryCreateSchema,
  cartAddSchema,
  cartUpdateSchema,
  applyCouponSchema,
  draftOrderCreateSchema,
  confirmOrderSchema,
  reviewCreateSchema,
  orderStatusUpdateSchema,
  refundRequestSchema,
  refundReviewSchema,
  chatMessageSchema,
  supportTicketCreateSchema,
  couponCreateSchema,
};
