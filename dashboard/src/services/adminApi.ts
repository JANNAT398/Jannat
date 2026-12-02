import { dispatchAdminRequest, readStorage, STORAGE_KEYS, writeStorage } from './apiClient'
import {
  DEFAULT_BANNERS,
  DEFAULT_BLOGS,
  DEFAULT_CATEGORIES,
  DEFAULT_COLLECTIONS,
  DEFAULT_COUPONS,
  DEFAULT_CUSTOMERS,
  DEFAULT_FAQS,
  DEFAULT_ORDERS,
  DEFAULT_PAGES,
  DEFAULT_PRODUCTS,
  DEFAULT_PROMO_BANNER,
  DEFAULT_QUESTIONS,
  DEFAULT_REVIEWS,
  DEFAULT_SETTINGS,
  DEFAULT_TESTIMONIALS,
  DEFAULT_TRUST_FEATURES,
} from './seedData'
import type {
  BlogPost,
  ContactMessage,
  ContactMessageStatus,
  Category,
  Coupon,
  Customer,
  FaqItem,
  FeaturedCollection,
  HeroBanner,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductQuestion,
  PromoBannerConfig,
  Review,
  ReviewStatus,
  StaticPagesConfig,
  StoreSettings,
  Testimonial,
  TrustFeature,
} from '../types/admin'

const formatToday = () =>
  new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

function syncFrontendProductOverrides(products: Product[], deletedId?: number): void {
  const existing = readStorage<{ added: Product[]; updated: Record<string, Product>; deletedIds: number[] }>(
    STORAGE_KEYS.PRODUCT_OVERRIDES,
    { added: [], updated: {}, deletedIds: [] }
  )
  const deletedSet = new Set(existing.deletedIds || [])
  if (deletedId !== undefined) deletedSet.add(deletedId)

  const updatedMap: Record<string, Product> = {}
  products.forEach((p) => {
    updatedMap[String(p.id)] = p
  })

  writeStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, {
    added: products.filter((p) => p.id >= 2000),
    updated: updatedMap,
    deletedIds: Array.from(deletedSet),
  })
}

function syncFrontendCategoryOverrides(categories: Category[], deletedSlug?: string): void {
  const existing = readStorage<{ added: Category[]; updated: Record<string, Category>; deletedSlugs: string[] }>(
    STORAGE_KEYS.CATEGORY_OVERRIDES,
    { added: [], updated: {}, deletedSlugs: [] }
  )
  const deletedSet = new Set(existing.deletedSlugs || [])
  if (deletedSlug) deletedSet.add(deletedSlug)

  const updatedMap: Record<string, Category> = {}
  categories.forEach((c) => {
    updatedMap[c.slug] = c
  })

  writeStorage(STORAGE_KEYS.CATEGORY_OVERRIDES, {
    added: [],
    updated: updatedMap,
    deletedSlugs: Array.from(deletedSet),
  })
}

export function bootstrapAllStoreData() {
  const orders = readStorage<Order[]>(STORAGE_KEYS.ORDERS, DEFAULT_ORDERS)
  const products = readStorage<Product[]>(STORAGE_KEYS.PRODUCTS_FULL, DEFAULT_PRODUCTS)
  const categories = readStorage<Category[]>(STORAGE_KEYS.CATEGORIES_FULL, DEFAULT_CATEGORIES)
  const collections = readStorage<FeaturedCollection[]>(STORAGE_KEYS.COLLECTIONS, DEFAULT_COLLECTIONS)
  const banners = readStorage<HeroBanner[]>(STORAGE_KEYS.BANNERS, DEFAULT_BANNERS)
  const promoBanner = readStorage<PromoBannerConfig>(STORAGE_KEYS.PROMO_BANNER, DEFAULT_PROMO_BANNER)
  const trustFeatures = readStorage<TrustFeature[]>(STORAGE_KEYS.TRUST_FEATURES, DEFAULT_TRUST_FEATURES)
  const testimonials = readStorage<Testimonial[]>(STORAGE_KEYS.TESTIMONIALS, DEFAULT_TESTIMONIALS)
  const coupons = readStorage<Coupon[]>(STORAGE_KEYS.COUPONS, DEFAULT_COUPONS)
  const reviews = readStorage<Review[]>(STORAGE_KEYS.REVIEWS, DEFAULT_REVIEWS)
  const questions = readStorage<ProductQuestion[]>(STORAGE_KEYS.QUESTIONS, DEFAULT_QUESTIONS)
  const blogs = readStorage<BlogPost[]>(STORAGE_KEYS.BLOGS, DEFAULT_BLOGS)
  const faqs = readStorage<FaqItem[]>(STORAGE_KEYS.FAQS, DEFAULT_FAQS)
  const pages = readStorage<StaticPagesConfig>(STORAGE_KEYS.PAGES, DEFAULT_PAGES)
  const customers = readStorage<Customer[]>(STORAGE_KEYS.USERS, DEFAULT_CUSTOMERS)
  const messages = readStorage<ContactMessage[]>(STORAGE_KEYS.CONTACT_MESSAGES, [])
  const storedSettings = readStorage<Partial<StoreSettings>>(STORAGE_KEYS.SETTINGS, {})
  const settings: StoreSettings = {
    ...DEFAULT_SETTINGS,
    ...storedSettings,
    paymentMethods:
      Array.isArray(storedSettings.paymentMethods) && storedSettings.paymentMethods.length > 0
        ? storedSettings.paymentMethods
        : DEFAULT_SETTINGS.paymentMethods,
  }

  return {
    orders,
    products,
    categories,
    collections,
    banners,
    promoBanner,
    trustFeatures,
    testimonials,
    coupons,
    reviews,
    questions,
    blogs,
    faqs,
    pages,
    customers,
    messages,
    settings,
  }
}

export type StoreSnapshot = ReturnType<typeof bootstrapAllStoreData>

export const adminApi = {
  // --- Orders --------------------------------------------------------------
  async updateOrder(
    id: string,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus; trackingNumber?: string; note?: string },
    currentOrders: Order[]
  ): Promise<Order[]> {
    return dispatchAdminRequest({
      method: 'PATCH',
      endpoint: `/admin/orders/${encodeURIComponent(id)}`,
      payload: patch,
      localHandler: () => {
        const next = currentOrders.map((order) => {
          if (order.id !== id) return order
          const nextStatus = patch.status ?? order.status
          const nextTimeline = [...(order.timeline || [])]
          if (patch.status && patch.status !== order.status) {
            nextTimeline.push({
              status: patch.status,
              date: formatToday(),
              note: patch.note?.trim() || `Order status updated to ${patch.status}.`,
            })
          } else if (patch.note?.trim()) {
            nextTimeline.push({
              status: nextStatus,
              date: formatToday(),
              note: patch.note.trim(),
            })
          }
          return {
            ...order,
            status: nextStatus,
            paymentStatus: patch.paymentStatus ?? order.paymentStatus,
            trackingNumber: patch.trackingNumber ?? order.trackingNumber,
            timeline: nextTimeline,
          }
        })
        writeStorage(STORAGE_KEYS.ORDERS, next)
        return next
      },
    })
  },

  // --- Products ------------------------------------------------------------
  async createProduct(product: Omit<Product, 'id'>, currentProducts: Product[]): Promise<Product[]> {
    const newId = Math.max(2000, ...currentProducts.map((p) => Number(p.id) || 0)) + 1
    const created: Product = { ...product, id: newId }
    return dispatchAdminRequest({
      method: 'POST',
      endpoint: '/admin/products',
      payload: created,
      localHandler: () => {
        const next = [created, ...currentProducts]
        writeStorage(STORAGE_KEYS.PRODUCTS_FULL, next)
        syncFrontendProductOverrides(next)
        return next
      },
    })
  },

  async updateProduct(id: number, patch: Partial<Product>, currentProducts: Product[]): Promise<Product[]> {
    return dispatchAdminRequest({
      method: 'PATCH',
      endpoint: `/admin/products/${id}`,
      payload: patch,
      localHandler: () => {
        const next = currentProducts.map((p) => (p.id === id ? { ...p, ...patch } : p))
        writeStorage(STORAGE_KEYS.PRODUCTS_FULL, next)
        syncFrontendProductOverrides(next)
        return next
      },
    })
  },

  async deleteProduct(id: number, currentProducts: Product[]): Promise<Product[]> {
    return dispatchAdminRequest({
      method: 'DELETE',
      endpoint: `/admin/products/${id}`,
      localHandler: () => {
        const next = currentProducts.filter((p) => p.id !== id)
        writeStorage(STORAGE_KEYS.PRODUCTS_FULL, next)
        syncFrontendProductOverrides(next, id)
        return next
      },
    })
  },

  // --- Categories & Collections -------------------------------------------
  async saveCategory(category: Category, isNew: boolean, currentCategories: Category[]): Promise<Category[]> {
    return dispatchAdminRequest({
      method: isNew ? 'POST' : 'PUT',
      endpoint: isNew ? '/admin/categories' : `/admin/categories/${encodeURIComponent(category.slug)}`,
      payload: category,
      localHandler: () => {
        const exists = currentCategories.some((c) => c.slug === category.slug)
        const next = exists
          ? currentCategories.map((c) => (c.slug === category.slug ? category : c))
          : [...currentCategories, category]
        writeStorage(STORAGE_KEYS.CATEGORIES_FULL, next)
        syncFrontendCategoryOverrides(next)
        return next
      },
    })
  },

  async deleteCategory(slug: string, currentCategories: Category[]): Promise<Category[]> {
    return dispatchAdminRequest({
      method: 'DELETE',
      endpoint: `/admin/categories/${encodeURIComponent(slug)}`,
      localHandler: () => {
        const next = currentCategories.filter((c) => c.slug !== slug)
        writeStorage(STORAGE_KEYS.CATEGORIES_FULL, next)
        syncFrontendCategoryOverrides(next, slug)
        return next
      },
    })
  },

  async saveCollections(collections: FeaturedCollection[]): Promise<FeaturedCollection[]> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: '/admin/collections',
      payload: { collections },
      localHandler: () => {
        writeStorage(STORAGE_KEYS.COLLECTIONS, collections)
        return collections
      },
    })
  },

  // --- Hero Banners, Promo Banner, Trust Features & Testimonials -----------
  async saveBanners(banners: HeroBanner[], endpointSuffix = ''): Promise<HeroBanner[]> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: `/admin/banners${endpointSuffix}`,
      payload: { banners },
      localHandler: () => {
        writeStorage(STORAGE_KEYS.BANNERS, banners)
        return banners
      },
    })
  },

  async savePromoBanner(promo: PromoBannerConfig): Promise<PromoBannerConfig> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: '/admin/promo-banner',
      payload: promo,
      localHandler: () => {
        writeStorage(STORAGE_KEYS.PROMO_BANNER, promo)
        return promo
      },
    })
  },

  async saveTrustFeatures(features: TrustFeature[]): Promise<TrustFeature[]> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: '/admin/trust-features',
      payload: { features },
      localHandler: () => {
        writeStorage(STORAGE_KEYS.TRUST_FEATURES, features)
        return features
      },
    })
  },

  async saveTestimonials(testimonials: Testimonial[]): Promise<Testimonial[]> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: '/admin/testimonials',
      payload: { testimonials },
      localHandler: () => {
        writeStorage(STORAGE_KEYS.TESTIMONIALS, testimonials)
        return testimonials
      },
    })
  },

  // --- Coupons -------------------------------------------------------------
  async saveCoupon(coupon: Coupon, isNew: boolean, currentCoupons: Coupon[]): Promise<Coupon[]> {
    return dispatchAdminRequest({
      method: isNew ? 'POST' : 'PATCH',
      endpoint: isNew ? '/admin/coupons' : `/admin/coupons/${encodeURIComponent(coupon.id)}`,
      payload: coupon,
      localHandler: () => {
        const next = isNew
          ? [coupon, ...currentCoupons]
          : currentCoupons.map((c) => (c.id === coupon.id ? coupon : c))
        writeStorage(STORAGE_KEYS.COUPONS, next)
        return next
      },
    })
  },

  async deleteCoupon(id: string, currentCoupons: Coupon[]): Promise<Coupon[]> {
    return dispatchAdminRequest({
      method: 'DELETE',
      endpoint: `/admin/coupons/${encodeURIComponent(id)}`,
      localHandler: () => {
        const next = currentCoupons.filter((c) => c.id !== id)
        writeStorage(STORAGE_KEYS.COUPONS, next)
        return next
      },
    })
  },

  // --- Reviews & Q&A -------------------------------------------------------
  async updateReviewStatus(id: string, status: ReviewStatus, currentReviews: Review[]): Promise<Review[]> {
    return dispatchAdminRequest({
      method: 'PATCH',
      endpoint: `/admin/reviews/${encodeURIComponent(id)}`,
      payload: { status },
      localHandler: () => {
        const next = currentReviews.map((r) => (r.id === id ? { ...r, status } : r))
        writeStorage(STORAGE_KEYS.REVIEWS, next)
        return next
      },
    })
  },

  async deleteReview(id: string, currentReviews: Review[]): Promise<Review[]> {
    return dispatchAdminRequest({
      method: 'DELETE',
      endpoint: `/admin/reviews/${encodeURIComponent(id)}`,
      localHandler: () => {
        const next = currentReviews.filter((r) => r.id !== id)
        writeStorage(STORAGE_KEYS.REVIEWS, next)
        return next
      },
    })
  },

  async answerQuestion(id: string, answer: string, currentQuestions: ProductQuestion[]): Promise<ProductQuestion[]> {
    return dispatchAdminRequest({
      method: 'PATCH',
      endpoint: `/admin/questions/${encodeURIComponent(id)}`,
      payload: { answer },
      localHandler: () => {
        const next = currentQuestions.map((q) =>
          q.id === id ? { ...q, answer, answeredAt: new Date().toISOString() } : q
        )
        writeStorage(STORAGE_KEYS.QUESTIONS, next)
        return next
      },
    })
  },

  async deleteQuestion(id: string, currentQuestions: ProductQuestion[]): Promise<ProductQuestion[]> {
    return dispatchAdminRequest({
      method: 'DELETE',
      endpoint: `/admin/questions/${encodeURIComponent(id)}`,
      localHandler: () => {
        const next = currentQuestions.filter((q) => q.id !== id)
        writeStorage(STORAGE_KEYS.QUESTIONS, next)
        return next
      },
    })
  },

  // --- Content: Blogs, FAQs & Pages ----------------------------------------
  async saveBlog(post: BlogPost, isNew: boolean, currentBlogs: BlogPost[]): Promise<BlogPost[]> {
    return dispatchAdminRequest({
      method: isNew ? 'POST' : 'PUT',
      endpoint: isNew ? '/admin/blogs' : `/admin/blogs/${post.id}`,
      payload: post,
      localHandler: () => {
        const next = isNew ? [post, ...currentBlogs] : currentBlogs.map((b) => (b.id === post.id ? post : b))
        writeStorage(STORAGE_KEYS.BLOGS, next)
        return next
      },
    })
  },

  async deleteBlog(id: number, currentBlogs: BlogPost[]): Promise<BlogPost[]> {
    return dispatchAdminRequest({
      method: 'DELETE',
      endpoint: `/admin/blogs/${id}`,
      localHandler: () => {
        const next = currentBlogs.filter((b) => b.id !== id)
        writeStorage(STORAGE_KEYS.BLOGS, next)
        return next
      },
    })
  },

  async saveFaqs(faqs: FaqItem[]): Promise<FaqItem[]> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: '/admin/faqs',
      payload: { faqs },
      localHandler: () => {
        writeStorage(STORAGE_KEYS.FAQS, faqs)
        return faqs
      },
    })
  },

  async savePages(pages: StaticPagesConfig, sectionKey: keyof StaticPagesConfig): Promise<StaticPagesConfig> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: `/admin/pages/${sectionKey}`,
      payload: pages[sectionKey],
      localHandler: () => {
        writeStorage(STORAGE_KEYS.PAGES, pages)
        return pages
      },
    })
  },

  // --- Customers -----------------------------------------------------------
  async updateCustomerStatus(id: string, status: 'active' | 'blocked', currentCustomers: Customer[]): Promise<Customer[]> {
    return dispatchAdminRequest({
      method: 'PATCH',
      endpoint: `/admin/customers/${encodeURIComponent(id)}/status`,
      payload: { status },
      localHandler: () => {
        const next = currentCustomers.map((c) => (c.id === id ? { ...c, status } : c))
        writeStorage(STORAGE_KEYS.USERS, next)
        return next
      },
    })
  },

  // --- Contact Messages ----------------------------------------------------
  async updateMessage(
    id: string,
    patch: { status?: ContactMessageStatus; adminNote?: string },
    currentMessages: ContactMessage[]
  ): Promise<ContactMessage[]> {
    return dispatchAdminRequest({
      method: 'PATCH',
      endpoint: `/admin/messages/${encodeURIComponent(id)}`,
      payload: patch,
      localHandler: () => {
        const next = currentMessages.map((m) => (m.id === id ? { ...m, ...patch } : m))
        writeStorage(STORAGE_KEYS.CONTACT_MESSAGES, next)
        return next
      },
    })
  },

  async deleteMessage(id: string, currentMessages: ContactMessage[]): Promise<ContactMessage[]> {
    return dispatchAdminRequest({
      method: 'DELETE',
      endpoint: `/admin/messages/${encodeURIComponent(id)}`,
      localHandler: () => {
        const next = currentMessages.filter((m) => m.id !== id)
        writeStorage(STORAGE_KEYS.CONTACT_MESSAGES, next)
        return next
      },
    })
  },

  // --- Store Settings ------------------------------------------------------
  async saveSettings(settings: StoreSettings): Promise<StoreSettings> {
    return dispatchAdminRequest({
      method: 'PUT',
      endpoint: '/admin/settings',
      payload: settings,
      localHandler: () => {
        writeStorage(STORAGE_KEYS.SETTINGS, settings)
        return settings
      },
    })
  },
}
