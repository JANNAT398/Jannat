import { createSlice, createSelector } from '@reduxjs/toolkit'
import { ensureSeededStorage, readStorage, STORAGE_KEYS, writeStorage } from '../services/storageService'
import { site } from '../config/site'

ensureSeededStorage()

const initialState = {
  coupons: readStorage(STORAGE_KEYS.COUPONS, []),
  reviews: readStorage(STORAGE_KEYS.REVIEWS, []),
  questions: readStorage(STORAGE_KEYS.QUESTIONS, []),
  banners: readStorage(STORAGE_KEYS.BANNERS, []),
  settings: readStorage(STORAGE_KEYS.SETTINGS, {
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
        status: 'approved',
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
  },
})

export const {
  incrementCouponUsage,
  addReview,
  addQuestion,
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
