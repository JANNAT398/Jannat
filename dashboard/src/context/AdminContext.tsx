import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { adminApi, bootstrapAllStoreData, type StoreSnapshot } from '../services/adminApi'
import {
  STORAGE_KEYS,
  clearStoredApiLogs,
  fetchAdminBootstrap,
  getBackendConfig,
  getStoredApiLogs,
  saveBackendConfig,
  subscribeApiLogs,
} from '../services/apiClient'
import type {
  ApiLogEntry,
  BackendConfig,
  BlogPost,
  Category,
  ContactMessage,
  ContactMessageStatus,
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

export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'info'
  title: string
  detail?: string
}

export interface OrderSummaryStats {
  total: number
  pending: number
  processing: number
  shipped: number
  delivered: number
  cancelled: number
  grossRevenue: number
  paidRevenue: number
  pendingCollection: number
  averageOrderValue: number
}

interface AdminContextValue {
  orders: Order[]
  orderStats: OrderSummaryStats
  products: Product[]
  categories: Category[]
  collections: FeaturedCollection[]
  banners: HeroBanner[]
  promoBanner: PromoBannerConfig
  trustFeatures: TrustFeature[]
  testimonials: Testimonial[]
  coupons: Coupon[]
  reviews: Review[]
  questions: ProductQuestion[]
  blogs: BlogPost[]
  faqs: FaqItem[]
  pages: StaticPagesConfig
  customers: Customer[]
  messages: ContactMessage[]
  settings: StoreSettings
  lastSyncedAt: string | null
  syncing: boolean
  refreshData: () => Promise<void>
  backendConfig: BackendConfig
  apiLogs: ApiLogEntry[]
  inspectorOpen: boolean
  setInspectorOpen: (open: boolean) => void
  toasts: ToastMessage[]
  dismissToast: (id: string) => void
  notify: (type: ToastMessage['type'], title: string, detail?: string) => void

  // Actions
  updateOrder: (
    id: string,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus; trackingNumber?: string; note?: string }
  ) => Promise<void>
  createProduct: (product: Omit<Product, 'id'>) => Promise<void>
  updateProduct: (id: number, patch: Partial<Product>) => Promise<void>
  deleteProduct: (id: number) => Promise<void>
  saveCategory: (category: Category, isNew: boolean) => Promise<void>
  deleteCategory: (slug: string) => Promise<void>
  saveCollections: (collections: FeaturedCollection[]) => Promise<void>
  saveBanners: (banners: HeroBanner[], endpointSuffix?: string) => Promise<void>
  savePromoBanner: (promo: PromoBannerConfig) => Promise<void>
  saveTrustFeatures: (features: TrustFeature[]) => Promise<void>
  saveTestimonials: (testimonials: Testimonial[]) => Promise<void>
  saveCoupon: (coupon: Coupon, isNew: boolean) => Promise<void>
  deleteCoupon: (id: string) => Promise<void>
  updateReviewStatus: (id: string, status: ReviewStatus) => Promise<void>
  deleteReview: (id: string) => Promise<void>
  answerQuestion: (id: string, answer: string) => Promise<void>
  deleteQuestion: (id: string) => Promise<void>
  saveBlog: (post: BlogPost, isNew: boolean) => Promise<void>
  deleteBlog: (id: number) => Promise<void>
  saveFaqs: (faqs: FaqItem[]) => Promise<void>
  savePages: (pages: StaticPagesConfig, sectionKey: keyof StaticPagesConfig) => Promise<void>
  updateCustomerStatus: (id: string, status: 'active' | 'blocked') => Promise<void>
  updateMessage: (id: string, patch: { status?: ContactMessageStatus; adminNote?: string }) => Promise<void>
  deleteMessage: (id: string) => Promise<void>
  saveSettings: (settings: StoreSettings) => Promise<void>
  updateBackendConfig: (config: BackendConfig) => void
  clearLogs: () => void
  resetDemoData: () => void
}

const AdminContext = createContext<AdminContextValue | null>(null)

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => bootstrapAllStoreData(), [])

  const [orders, setOrders] = useState<Order[]>(initial.orders)
  const [products, setProducts] = useState<Product[]>(initial.products)
  const [categories, setCategories] = useState<Category[]>(initial.categories)
  const [collections, setCollections] = useState<FeaturedCollection[]>(initial.collections)
  const [banners, setBanners] = useState<HeroBanner[]>(initial.banners)
  const [promoBanner, setPromoBanner] = useState<PromoBannerConfig>(initial.promoBanner)
  const [trustFeatures, setTrustFeatures] = useState<TrustFeature[]>(initial.trustFeatures)
  const [testimonials, setTestimonials] = useState<Testimonial[]>(initial.testimonials)
  const [coupons, setCoupons] = useState<Coupon[]>(initial.coupons)
  const [reviews, setReviews] = useState<Review[]>(initial.reviews)
  const [questions, setQuestions] = useState<ProductQuestion[]>(initial.questions)
  const [blogs, setBlogs] = useState<BlogPost[]>(initial.blogs)
  const [faqs, setFaqs] = useState<FaqItem[]>(initial.faqs)
  const [pages, setPages] = useState<StaticPagesConfig>(initial.pages)
  const [customers, setCustomers] = useState<Customer[]>(initial.customers)
  const [messages, setMessages] = useState<ContactMessage[]>(initial.messages)
  const [settings, setSettings] = useState<StoreSettings>(initial.settings)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)

  const [backendConfig, setBackendConfig] = useState<BackendConfig>(() => getBackendConfig())
  const [apiLogs, setApiLogs] = useState<ApiLogEntry[]>(() => getStoredApiLogs())
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  useEffect(() => {
    return subscribeApiLogs((entry) => {
      setApiLogs((prev) => [entry, ...prev].slice(0, 60))
    })
  }, [])

  const applySnapshot = useCallback((data: Partial<StoreSnapshot>) => {
    if (data.orders) setOrders(data.orders)
    if (data.products) setProducts(data.products)
    if (data.categories) setCategories(data.categories)
    if (data.collections) setCollections(data.collections)
    if (data.banners) setBanners(data.banners)
    if (data.promoBanner) setPromoBanner(data.promoBanner)
    if (data.trustFeatures) setTrustFeatures(data.trustFeatures)
    if (data.testimonials) setTestimonials(data.testimonials)
    if (data.coupons) setCoupons(data.coupons)
    if (data.reviews) setReviews(data.reviews)
    if (data.questions) setQuestions(data.questions)
    if (data.blogs) setBlogs(data.blogs)
    if (data.faqs) setFaqs(data.faqs)
    if (data.pages) setPages(data.pages)
    if (data.customers) setCustomers(data.customers)
    if (data.messages) setMessages(data.messages)
    if (data.settings) setSettings((prev) => ({ ...prev, ...data.settings }))
  }, [])

  const refreshData = useCallback(async () => {
    if (backendConfig.mode !== 'api') {
      applySnapshot(bootstrapAllStoreData())
      setLastSyncedAt(new Date().toISOString())
      return
    }
    setSyncing(true)
    try {
      applySnapshot(await fetchAdminBootstrap<Partial<StoreSnapshot>>())
      setLastSyncedAt(new Date().toISOString())
    } finally {
      setSyncing(false)
    }
  }, [applySnapshot, backendConfig.mode])

  // Live backend: load server data on start and poll for new orders, messages and reviews.
  useEffect(() => {
    if (backendConfig.mode !== 'api') return
    let cancelled = false
    const load = () => {
      refreshData().catch((err) => {
        if (!cancelled) console.warn('Backend sync failed:', err)
      })
    }
    load()
    const timer = window.setInterval(load, 30000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [backendConfig.mode, backendConfig.apiBaseUrl, backendConfig.authToken, refreshData])

  // Local demo mode: pick up storefront writes made in another tab on the same origin.
  useEffect(() => {
    if (backendConfig.mode === 'api') return
    const watched = new Set<string>(Object.values(STORAGE_KEYS))
    const onStorage = (e: StorageEvent) => {
      if (e.key && watched.has(e.key)) applySnapshot(bootstrapAllStoreData())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [applySnapshot, backendConfig.mode])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, detail?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
      setToasts((prev) => [...prev, { id, type, title, detail }])
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 4200)
    },
    []
  )

  const runAction = useCallback(
    async <T,>(fn: () => Promise<T>, successTitle: string, successDetail?: string): Promise<T | undefined> => {
      try {
        const res = await fn()
        notify(
          'success',
          successTitle,
          backendConfig.mode === 'api'
            ? `Synced with ${backendConfig.apiBaseUrl}`
            : successDetail || 'Saved locally & logged API payload'
        )
        return res
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Request failed'
        notify('error', 'Sync failed', message)
        throw err
      }
    },
    [backendConfig.apiBaseUrl, backendConfig.mode, notify]
  )

  const orderStats = useMemo<OrderSummaryStats>(() => {
    const activeOrders = orders.filter((o) => o.status !== 'Cancelled')
    const grossRevenue = activeOrders.reduce((sum, o) => sum + Number(o.total || 0), 0)
    const paidRevenue = activeOrders
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((sum, o) => sum + Number(o.total || 0), 0)
    const pendingCollection = activeOrders
      .filter((o) => o.paymentStatus === 'Pending')
      .reduce((sum, o) => sum + Number(o.total || 0), 0)

    return {
      total: orders.length,
      pending: orders.filter((o) => o.status === 'Pending').length,
      processing: orders.filter((o) => o.status === 'Processing').length,
      shipped: orders.filter((o) => o.status === 'Shipped').length,
      delivered: orders.filter((o) => o.status === 'Delivered').length,
      cancelled: orders.filter((o) => o.status === 'Cancelled').length,
      grossRevenue,
      paidRevenue,
      pendingCollection,
      averageOrderValue: activeOrders.length > 0 ? Math.round(grossRevenue / activeOrders.length) : 0,
    }
  }, [orders])

  const value: AdminContextValue = {
    orders,
    orderStats,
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
    lastSyncedAt,
    syncing,
    refreshData,
    backendConfig,
    apiLogs,
    inspectorOpen,
    setInspectorOpen,
    toasts,
    dismissToast,
    notify,

    updateOrder: async (id, patch) => {
      const next = await runAction(() => adminApi.updateOrder(id, patch, orders), `Order ${id} updated`)
      if (next) setOrders(next)
    },
    createProduct: async (product) => {
      const next = await runAction(() => adminApi.createProduct(product, products), 'Product created')
      if (next) setProducts(next)
    },
    updateProduct: async (id, patch) => {
      const next = await runAction(() => adminApi.updateProduct(id, patch, products), 'Product updated')
      if (next) setProducts(next)
    },
    deleteProduct: async (id) => {
      const next = await runAction(() => adminApi.deleteProduct(id, products), 'Product deleted')
      if (next) setProducts(next)
    },
    saveCategory: async (category, isNew) => {
      const next = await runAction(
        () => adminApi.saveCategory(category, isNew, categories),
        isNew ? 'Category created' : 'Category updated'
      )
      if (next) setCategories(next)
    },
    deleteCategory: async (slug) => {
      const next = await runAction(() => adminApi.deleteCategory(slug, categories), 'Category deleted')
      if (next) setCategories(next)
    },
    saveCollections: async (nextCols) => {
      const next = await runAction(() => adminApi.saveCollections(nextCols), 'Collections saved')
      if (next) setCollections(next)
    },
    saveBanners: async (nextBanners, endpointSuffix) => {
      const next = await runAction(() => adminApi.saveBanners(nextBanners, endpointSuffix), 'Hero banners saved')
      if (next) setBanners(next)
    },
    savePromoBanner: async (nextPromo) => {
      const next = await runAction(() => adminApi.savePromoBanner(nextPromo), 'Promo banner saved')
      if (next) setPromoBanner(next)
    },
    saveTrustFeatures: async (nextFeatures) => {
      const next = await runAction(() => adminApi.saveTrustFeatures(nextFeatures), 'Trust strip saved')
      if (next) setTrustFeatures(next)
    },
    saveTestimonials: async (nextItems) => {
      const next = await runAction(() => adminApi.saveTestimonials(nextItems), 'Testimonials saved')
      if (next) setTestimonials(next)
    },
    saveCoupon: async (coupon, isNew) => {
      const next = await runAction(
        () => adminApi.saveCoupon(coupon, isNew, coupons),
        isNew ? 'Coupon created' : 'Coupon updated'
      )
      if (next) setCoupons(next)
    },
    deleteCoupon: async (id) => {
      const next = await runAction(() => adminApi.deleteCoupon(id, coupons), 'Coupon deleted')
      if (next) setCoupons(next)
    },
    updateReviewStatus: async (id, status) => {
      const next = await runAction(() => adminApi.updateReviewStatus(id, status, reviews), `Review ${status}`)
      if (next) setReviews(next)
    },
    deleteReview: async (id) => {
      const next = await runAction(() => adminApi.deleteReview(id, reviews), 'Review deleted')
      if (next) setReviews(next)
    },
    answerQuestion: async (id, answer) => {
      const next = await runAction(() => adminApi.answerQuestion(id, answer, questions), 'Answer published')
      if (next) setQuestions(next)
    },
    deleteQuestion: async (id) => {
      const next = await runAction(() => adminApi.deleteQuestion(id, questions), 'Question removed')
      if (next) setQuestions(next)
    },
    saveBlog: async (post, isNew) => {
      const next = await runAction(
        () => adminApi.saveBlog(post, isNew, blogs),
        isNew ? 'Blog post published' : 'Blog post updated'
      )
      if (next) setBlogs(next)
    },
    deleteBlog: async (id) => {
      const next = await runAction(() => adminApi.deleteBlog(id, blogs), 'Blog post deleted')
      if (next) setBlogs(next)
    },
    saveFaqs: async (nextFaqs) => {
      const next = await runAction(() => adminApi.saveFaqs(nextFaqs), 'FAQs saved')
      if (next) setFaqs(next)
    },
    savePages: async (nextPages, sectionKey) => {
      const next = await runAction(() => adminApi.savePages(nextPages, sectionKey), 'Page content saved')
      if (next) setPages(next)
    },
    updateCustomerStatus: async (id, status) => {
      const next = await runAction(
        () => adminApi.updateCustomerStatus(id, status, customers),
        `Customer ${status === 'blocked' ? 'suspended' : 'activated'}`
      )
      if (next) setCustomers(next)
    },
    updateMessage: async (id, patch) => {
      const next = await runAction(() => adminApi.updateMessage(id, patch, messages), 'Message updated')
      if (next) setMessages(next)
    },
    deleteMessage: async (id) => {
      const next = await runAction(() => adminApi.deleteMessage(id, messages), 'Message deleted')
      if (next) setMessages(next)
    },
    saveSettings: async (nextSettings) => {
      const next = await runAction(() => adminApi.saveSettings(nextSettings), 'Store settings saved')
      if (next) setSettings(next)
    },
    updateBackendConfig: (config) => {
      const saved = saveBackendConfig(config)
      setBackendConfig(saved)
      notify(
        'info',
        saved.mode === 'api' ? 'Switched to Live Backend API' : 'Switched to Local Demo Sync',
        saved.mode === 'api' ? saved.apiBaseUrl : 'Changes persist locally with API payload logging'
      )
    },
    clearLogs: () => {
      clearStoredApiLogs()
      setApiLogs([])
    },
    resetDemoData: () => {
      localStorage.clear()
      const fresh = bootstrapAllStoreData()
      setOrders(fresh.orders)
      setProducts(fresh.products)
      setCategories(fresh.categories)
      setCollections(fresh.collections)
      setBanners(fresh.banners)
      setPromoBanner(fresh.promoBanner)
      setTrustFeatures(fresh.trustFeatures)
      setTestimonials(fresh.testimonials)
      setCoupons(fresh.coupons)
      setReviews(fresh.reviews)
      setQuestions(fresh.questions)
      setBlogs(fresh.blogs)
      setFaqs(fresh.faqs)
      setPages(fresh.pages)
      setCustomers(fresh.customers)
      setMessages(fresh.messages)
      setSettings(fresh.settings)
      setApiLogs([])
      notify('info', 'Demo data restored', 'All storefront entities reset to defaults.')
    },
  }

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext)
  if (!ctx) {
    throw new Error('useAdmin must be used within AdminProvider')
  }
  return ctx
}
