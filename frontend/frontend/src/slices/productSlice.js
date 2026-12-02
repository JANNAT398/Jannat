import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import { fetchProductsFromApi } from '../api/api'
import { products as initialProducts, categories as initialCategories, setProductsCache } from '../data/products'
import { readStorage, STORAGE_KEYS, writeStorage } from '../services/storageService'
import { getCachedStoreSnapshot } from '../api/backend'

const loadProductOverrides = () =>
  readStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, { added: [], updated: {}, deletedIds: [] })

const loadCategoryOverrides = () =>
  readStorage(STORAGE_KEYS.CATEGORY_OVERRIDES, { added: [], updated: {}, deletedSlugs: [] })

const applyProductOverrides = (baseItems = []) => {
  const overrides = loadProductOverrides()
  const deletedSet = new Set((overrides.deletedIds || []).map(Number))
  const updatedMap = overrides.updated || {}

  const mergedBase = baseItems
    .filter((p) => !deletedSet.has(Number(p.id)))
    .map((p) => (updatedMap[p.id] ? { ...p, ...updatedMap[p.id] } : p))

  const existingIds = new Set(mergedBase.map((p) => Number(p.id)))
  const added = (overrides.added || []).filter((p) => !deletedSet.has(Number(p.id)) && !existingIds.has(Number(p.id)))
  return [...added, ...mergedBase]
}

const CANONICAL_SLUGS = new Set([
  'electronics-gadgets',
  'baby-item',
  'toys',
  'watches',
  'kitchen-accessories',
  'beauty',
  'bags',
  'jewellery',
])

/** Only categories the admin marked active, in the admin-defined order. */
const visibleCategories = (cats = []) =>
  cats
    .filter((c) => c && c.slug && c.active !== false)
    .map((c, idx) => ({ ...c, order: c.order ?? idx }))
    .sort((a, b) => a.order - b.order)

const applyCategoryOverrides = (baseCats = []) => {
  const overrides = loadCategoryOverrides()
  const deletedSet = new Set(overrides.deletedSlugs || [])
  const updatedMap = overrides.updated || {}

  const source = (baseCats && baseCats.length > 0 ? baseCats : initialCategories)
    .filter((c) => CANONICAL_SLUGS.has(c.slug))

  const merged = source
    .filter((c) => !deletedSet.has(c.slug))
    .map((c) => (updatedMap[c.slug] ? { ...c, ...updatedMap[c.slug] } : c))

  initialCategories.forEach((cat) => {
    if (!deletedSet.has(cat.slug) && !merged.some((c) => c.slug === cat.slug)) {
      merged.push(cat)
    }
  })

  // Categories created from the admin dashboard
  Object.values(updatedMap).forEach((cat) => {
    if (cat?.slug && !deletedSet.has(cat.slug) && !merged.some((c) => c.slug === cat.slug)) {
      merged.push(cat)
    }
  })

  return visibleCategories(merged)
}

export const fetchProducts = createAsyncThunk(
  'products/fetchProducts',
  async (_, { rejectWithValue }) => {
    const result = await fetchProductsFromApi()
    if (result.success && result.fromBackend) {
      const backendProducts = result.products.map((p) => ({ ...p, inStock: Boolean(p.inStock) && Number(p.stock ?? 1) > 0 }))
      const backendCategories = visibleCategories(result.categories)
      setProductsCache(backendProducts, backendCategories)
      return { ...result, products: backendProducts, categories: backendCategories }
    }
    if (result.success && result.products?.length > 0) {
      const mergedProducts = applyProductOverrides(result.products)
      const mergedCategories = applyCategoryOverrides(result.categories)
      setProductsCache(mergedProducts, mergedCategories)
      return { ...result, products: mergedProducts, categories: mergedCategories }
    }
    return rejectWithValue(result.error || 'Failed to fetch products')
  }
)

const backendSnapshot = getCachedStoreSnapshot()
const bootstrappedProducts = backendSnapshot?.products?.length ? initialProducts : applyProductOverrides(initialProducts)
const bootstrappedCategories = backendSnapshot?.categories?.length
  ? visibleCategories(backendSnapshot.categories)
  : applyCategoryOverrides(initialCategories)
setProductsCache(bootstrappedProducts, bootstrappedCategories)

const productSlice = createSlice({
  name: 'products',
  initialState: {
    items: bootstrappedProducts,
    categories: bootstrappedCategories,
    status: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
    error: null,
  },
  reducers: {
    setProducts: (state, action) => {
      state.items = action.payload
      setProductsCache(action.payload, state.categories)
    },
    decrementStockAfterOrder: (state, action) => {
      const orderedItems = action.payload || []
      const overrides = loadProductOverrides()
      orderedItems.forEach((item) => {
        const targetId = Number(item.id)
        const idx = state.items.findIndex((p) => Number(p.id) === targetId)
        if (idx === -1) return
        const currentStock = Number(state.items[idx].stock ?? 0)
        const qty = Number(item.qty || 1)
        const nextStock = Math.max(0, currentStock - qty)
        const nextSold = Number(state.items[idx].sold || 0) + qty
        const merged = {
          ...state.items[idx],
          stock: nextStock,
          inStock: nextStock > 0,
          sold: nextSold,
        }
        state.items[idx] = merged
        const addedIdx = (overrides.added || []).findIndex((p) => Number(p.id) === targetId)
        if (addedIdx >= 0) {
          overrides.added[addedIdx] = merged
        } else {
          overrides.updated = { ...(overrides.updated || {}), [targetId]: merged }
        }
      })
      writeStorage(STORAGE_KEYS.PRODUCT_OVERRIDES, overrides)
      setProductsCache(state.items, state.categories)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state) => {
        state.status = 'loading'
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.status = 'succeeded'
        if (action.payload.products?.length > 0 || action.payload.fromBackend) {
          state.items = action.payload.products
        }
        if (action.payload.categories?.length > 0) {
          state.categories = action.payload.categories
        }
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || action.error.message
      })
  },
})

export const {
  setProducts,
  decrementStockAfterOrder,
} = productSlice.actions

export const selectAllProducts = (state) => state.products.items
export const selectProductCategories = (state) => state.products.categories
export const selectProductStatus = (state) => state.products.status
export const selectProductError = (state) => state.products.error
export const selectProductById = (id) => (state) =>
  state.products.items.find((p) => Number(p.id) === Number(id))

export default productSlice.reducer
