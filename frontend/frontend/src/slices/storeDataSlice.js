import { createAsyncThunk, createSlice, createSelector } from '@reduxjs/toolkit'
import { ensureSeededStorage, readStorage, STORAGE_KEYS, writeStorage } from '../services/storageService'
import { applySiteSettings, site } from '../config/site'
import { backendRequest, getCachedStoreSnapshot, isBackendEnabled } from '../api/backend'
import { fetchProducts } from './productSlice'

ensureSeededStorage()

// Admin-managed storefront content. Without a backend these are read from the keys the
// dashboard writes in Local Demo mode; `null` means "use the built-in storefront copy".
const CMS_KEYS = {
  collections: 'fg_collections',
  promoBanner: 'fg_promo_banner',
  trustFeatures: 'fg_trust_features',
  testimonials: 'fg_testimonials',
  blogs: 'fg_blogs',
  faqs: 'fg_faqs',
  pages: 'fg_pages',
}

const backendSnapshot = getCachedStoreSnapshot()

const fromSnapshotOr = (key, fallback) =>
  backendSnapshot && backendSnapshot[key] !== undefined ? backendSnapshot[key] : fallback

const initialState = {
  coupons: fromSnapshotOr('coupons', readStorage(STORAGE_KEYS.COUPONS, [])),
  reviews: fromSnapshotOr('reviews', readStorage(STORAGE_KEYS.REVIEWS, [])),
  questions: fromSnapshotOr('questions', readStorage(STORAGE_KEYS.QUESTIONS, [])),
  banners: fromSnapshotOr('banners', readStorage(STORAGE_KEYS.BANNERS, [])),
  collections: fromSnapshotOr('collections', readStorage(CMS_KEYS.collections, null)),
  promoBanner: fromSnapshotOr('promoBanner', readStorage(CMS_KEYS.promoBanner, null)),
  trustFeatures: fromSnapshotOr('trustFeatures', readStorage(CMS_KEYS.trustFeatures, null)),
  testimonials: fromSnapshotOr('testimonials', readStorage(CMS_KEYS.testimonials, null)),
  blogs: fromSnapshotOr('blogs', readStorage(CMS_KEYS.blogs, null)),
  faqs: fromSnapshotOr('faqs', readStorage(CMS_KEYS.faqs, null)),
  pages: fromSnapshotOr('pages', readStorage(CMS_KEYS.pages, null)),
  settings: fromSnapshotOr('settings', null) || readStorage(STORAGE_KEYS.SETTINGS, {
    name: site.name,
    legalName: site.legalName,
    tagline: site.tagline,
    shortDescription: site.shortDescription,
    contactPhone: site.contact.phone,
    contactEmail: site.contact.email,
    contactAddress: site.contact.address,
    contactHours: site.contact.hours,
    whatsappNumber: site.whatsapp.number,
    freeShippingThreshold: site.shipping.freeThreshold,
    flatShippingRate: site.shipping.flatRate,
    facebook: site.social.facebook,
    instagram: site.social.instagram,
    youtube: site.social.youtube,
    tiktok: site.social.tiktok,
    announcementBar: 'Free delivery across Bangladesh on orders over ৳3,000!',
    maintenanceMode: false,
  }),
}

applySiteSettings(initialState.settings)

const HYDRATE_KEYS = [
  'coupons', 'reviews', 'questions', 'banners', 'settings',
  'collections', 'promoBanner', 'trustFeatures', 'testimonials', 'blogs', 'faqs', 'pages',
]

const applySnapshot = (state, snapshot) => {
  if (!snapshot) return
  HYDRATE_KEYS.forEach((key) => {
    if (snapshot[key] !== undefined && snapshot[key] !== null) state[key] = snapshot[key]
  })
  applySiteSettings(state.settings)
}

export const submitReview = createAsyncThunk('storeData/submitReview', async (payload, { rejectWithValue }) => {
  if (!isBackendEnabled()) return null
  try {
    return await backendRequest('/reviews', { method: 'POST', body: payload })
  } catch (err) {
    return rejectWithValue(err.message)
  }
})

export const submitQuestion = createAsyncThunk('storeData/submitQuestion', async (payload, { rejectWithValue }) => {
  if (!isBackendEnabled()) return null
  try {
    return await backendRequest('/questions', { method: 'POST', body: payload })
  } catch (err) {
    return rejectWithValue(err.message)
  }
})

const CONTACT_MESSAGES_KEY = 'fg_contact_messages'

/** Saves a Contact page message to the backend (or locally for the dashboard demo mode). */
export const sendContactMessage = async (form) => {
  const payload = {
    name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    phone: (form.phone || '').trim(),
    subject: form.subject.trim(),
    message: form.message.trim(),
  }
  if (isBackendEnabled()) {
    return backendRequest('/contact', { method: 'POST', body: payload })
  }
  const entry = { id: `msg-${Date.now()}`, ...payload, status: 'new', createdAt: new Date().toISOString() }
  writeStorage(CONTACT_MESSAGES_KEY, [entry, ...readStorage(CONTACT_MESSAGES_KEY, [])])
  return entry
}

const storeDataSlice = createSlice({
  name: 'storeData',
  initialState,
  reducers: {
    // --- Coupons ---
    incrementCouponUsage: (state, action) => {
      const code = String(action.payload || '').trim().toUpperCase()
      const c = state.coupons.find((item) => item.code === code)
      if (!c) return
      c.usedCount = (c.usedCount || 0) + 1
      writeStorage(STORAGE_KEYS.COUPONS, state.coupons)
    },

    // --- Reviews ---
    addReview: (state, action) => {
      const review = {
        id: `rev-${Date.now()}`,
        status: 'pending',
        createdAt: new Date().toISOString(),
        ...action.payload,
        rating: Math.min(5, Math.max(1, Number(action.payload.rating) || 5)),
      }
      state.reviews.unshift(review)
      writeStorage(STORAGE_KEYS.REVIEWS, state.reviews)
    },

    // --- Product Questions ---
    addQuestion: (state, action) => {
      const question = {
        id: `qna-${Date.now()}`,
        createdAt: new Date().toISOString(),
        answer: '',
        ...action.payload,
      }
      state.questions.unshift(question)
      writeStorage(STORAGE_KEYS.QUESTIONS, state.questions)
    },
    hydrateStoreData: (state, action) => {
      applySnapshot(state, action.payload)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.fulfilled, (state, action) => {
        if (action.payload?.fromBackend) applySnapshot(state, action.payload.snapshot)
      })
      .addCase(submitQuestion.fulfilled, (state, action) => {
        const saved = action.payload
        if (!saved) return
        const pending = state.questions.find((q) => !q.serverId && q.question === saved.question && Number(q.productId) === Number(saved.productId))
        if (pending) Object.assign(pending, saved, { serverId: saved.id })
      })
  },
})

export const {
  incrementCouponUsage,
  addReview,
  addQuestion,
  hydrateStoreData,
} = storeDataSlice.actions

export const selectCoupons = (state) => state.storeData.coupons
export const selectReviews = (state) => state.storeData.reviews
export const selectQuestions = (state) => state.storeData.questions
export const selectApprovedReviewsByProduct = (productId) => (state) =>
  state.storeData.reviews.filter(
    (r) => Number(r.productId) === Number(productId) && r.status === 'approved'
  )
export const selectBanners = (state) => state.storeData.banners
export const selectActiveHeroBanners = createSelector(
  (state) => state.storeData.banners,
  (banners) => banners.filter((b) => b.active && b.placement === 'hero')
)
export const selectSiteSettings = (state) => state.storeData.settings
export const selectCollections = (state) => state.storeData.collections
export const selectPromoBanner = (state) => state.storeData.promoBanner
export const selectTrustFeatures = (state) => state.storeData.trustFeatures
export const selectTestimonials = (state) => state.storeData.testimonials
export const selectBlogs = (state) => state.storeData.blogs
export const selectFaqs = (state) => state.storeData.faqs
export const selectStaticPages = (state) => state.storeData.pages

/** Checkout payment options the admin has enabled (null = use storefront defaults). */
export const selectEnabledPaymentMethods = createSelector(
  (state) => state.storeData.settings?.paymentMethods,
  (methods) => (Array.isArray(methods) && methods.length > 0 ? methods.filter((m) => m.enabled !== false) : null)
)

export const validateCouponCode = (code, subtotal, coupons = []) => {
  const clean = String(code || '').trim().toUpperCase()
  if (!clean) return { valid: false, errorKey: 'couponEnterCode', message: 'Enter a coupon code.' }
  const found = coupons.find((c) => c.code === clean)
  if (!found) return { valid: false, errorKey: 'couponNotFound', message: 'Coupon code not found.' }
  if (!found.active) return { valid: false, errorKey: 'couponInactive', message: 'This coupon is currently inactive.' }
  if (found.expiresAt && new Date(found.expiresAt) < new Date(new Date().toDateString())) {
    return { valid: false, errorKey: 'couponExpired', message: 'This coupon has expired.' }
  }
  if (found.maxUses && (found.usedCount || 0) >= found.maxUses) {
    return { valid: false, errorKey: 'couponLimitReached', message: 'This coupon usage limit has been reached.' }
  }
  if (subtotal < (found.minOrder || 0)) {
    return { valid: false, errorKey: 'couponMinOrderErr', minOrder: found.minOrder, message: `Minimum order of ৳${found.minOrder} required.` }
  }
  const discount =
    found.type === 'percent'
      ? Math.round((subtotal * found.value) / 100)
      : Math.min(subtotal, found.value)
  return { valid: true, coupon: found, discount }
}

export default storeDataSlice.reducer
