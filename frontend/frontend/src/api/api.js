/**
 * ============================================================================
 *  FunGearBD — Central API Service
 * ============================================================================
 *  All DummyJSON endpoints, response mappers, localStorage caching, and
 *  curated fallback catalog live here so pages load instantly without
 *  repeatedly blocking on network requests.
 * ============================================================================
 */

import { fetchStoreSnapshot, getCachedStoreSnapshot, isBackendEnabled } from './backend'

export const DUMMY_API_BASE = 'https://dummyjson.com'

// limit=0 tells DummyJSON to return ALL available products (not just 30 or 100)
export const PRODUCT_API_URL = `${DUMMY_API_BASE}/products?limit=0`
export const CATEGORIES_API_URL = `${DUMMY_API_BASE}/products/categories`
export const PRODUCT_BY_ID_URL = (id) => `${DUMMY_API_BASE}/products/${encodeURIComponent(id)}`
export const PRODUCT_SEARCH_URL = (query) =>
  `${DUMMY_API_BASE}/products/search?q=${encodeURIComponent(query)}`

const API_CACHE_KEY = 'fg_api_products_cache_v2'
const API_CACHE_TTL_MS = 30 * 60 * 1000 // 30 minutes
const API_TIMEOUT_MS = 5000

/**
 * The 8 approved categories across FunGearBD
 */
export const CANONICAL_CATEGORIES = [
  {
    slug: 'electronics-gadgets',
    name: 'Electronics & Gadgets',
    image: 'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/thumbnail.webp',
  },
  {
    slug: 'baby-item',
    name: 'Baby Item',
    image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=400&auto=format&fit=crop&q=80',
  },
  {
    slug: 'toys',
    name: 'Toys',
    image: 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=400&auto=format&fit=crop&q=80',
  },
  {
    slug: 'watches',
    name: 'Watches',
    image: 'https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/thumbnail.webp',
  },
  {
    slug: 'kitchen-accessories',
    name: 'Kitchen Accessories',
    image: 'https://cdn.dummyjson.com/product-images/kitchen-accessories/bamboo-spatula/thumbnail.webp',
  },
  {
    slug: 'beauty',
    name: 'Beauty',
    image: 'https://cdn.dummyjson.com/product-images/beauty/essence-mascara-lash-princess/thumbnail.webp',
  },
  {
    slug: 'bags',
    name: 'Bags',
    image: 'https://cdn.dummyjson.com/product-images/womens-bags/prada-women-bag/thumbnail.webp',
  },
  {
    slug: 'jewellery',
    name: 'Jewellery',
    image: 'https://cdn.dummyjson.com/product-images/womens-jewellery/green-oval-earring/thumbnail.webp',
  },
]

/**
 * Curated local dummy products (covers categories not natively in DummyJSON
 * like Baby Item & Toys, and guarantees instant 0ms first-render availability).
 */
export const CURATED_DUMMY_PRODUCTS = [
  {
    id: 1001,
    name: 'Soft Organic Baby Cotton Romper Set',
    brand: 'LittleNest',
    price: 1290,
    rawPrice: 10.75,
    oldPrice: 1550,
    rating: 5,
    ratingCount: 24,
    sale: true,
    inStock: true,
    stock: 40,
    sold: 142,
    category: 'baby-item',
    categoryName: 'Baby Item',
    tags: ['Baby Item', 'Genuine', 'Best Seller'],
    highlights: ['100% Soft Organic Cotton', 'Skin-Friendly & Breathable', 'Fast Delivery in Bangladesh'],
    description: 'Ultra-soft organic cotton romper set designed for newborn comfort and everyday wear.',
    specs: { Brand: 'LittleNest', Category: 'Baby Item', SKU: 'BABY-001', Warranty: 'Quality Assured', Shipping: '2-4 business days', Return: '7 Days Replacement' },
    image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=400&auto=format&fit=crop&q=80',
    images: ['https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=400&auto=format&fit=crop&q=80'],
  },
  {
    id: 1002,
    name: 'BPA-Free Baby Feeding Bottle & Warmer Kit',
    brand: 'CareBaby',
    price: 1850,
    rawPrice: 15.4,
    oldPrice: 2200,
    rating: 5,
    ratingCount: 18,
    sale: true,
    inStock: true,
    stock: 28,
    sold: 96,
    category: 'baby-item',
    categoryName: 'Baby Item',
    tags: ['Baby Item', 'New Arrival'],
    highlights: ['100% BPA-Free Food Grade', 'Anti-Colic Nipple Design', 'Easy to Sterilize'],
    description: 'Safe BPA-free baby feeding bottle kit with rapid gentle warming support.',
    specs: { Brand: 'CareBaby', Category: 'Baby Item', SKU: 'BABY-002', Warranty: '6 Months Warranty', Shipping: '2-4 business days', Return: '7 Days Replacement' },
    image: 'https://images.unsplash.com/photo-1519689680058-324335c77eba?w=400&auto=format&fit=crop&q=80',
    images: ['https://images.unsplash.com/photo-1519689680058-324335c77eba?w=400&auto=format&fit=crop&q=80'],
  },
  {
    id: 1003,
    name: 'Mini Quadcopter Drone with HD Camera Toy',
    brand: 'SkyFlyer',
    price: 3490,
    rawPrice: 29,
    oldPrice: 4200,
    rating: 5,
    ratingCount: 31,
    sale: true,
    inStock: true,
    stock: 19,
    sold: 175,
    category: 'toys',
    categoryName: 'Toys',
    tags: ['Toys', 'Best Seller', 'New Arrival'],
    highlights: ['Altitude Hold & One-Key Return', '360° Flip Stunt Mode', 'USB Rechargeable Battery'],
    description: 'Easy-to-fly mini drone toy with built-in HD camera and stable indoor/outdoor hover.',
    specs: { Brand: 'SkyFlyer', Category: 'Toys', SKU: 'TOY-001', Warranty: '7 Days Testing Warranty', Shipping: '2-4 business days', Return: '7 Days Replacement' },
    image: 'https://images.unsplash.com/photo-1508614589041-895b88991e3e?w=400&auto=format&fit=crop&q=80',
    images: ['https://images.unsplash.com/photo-1508614589041-895b88991e3e?w=400&auto=format&fit=crop&q=80'],
  },
  {
    id: 1004,
    name: 'Educational Wooden Building Blocks (100 Pcs)',
    brand: 'PlaySmart',
    price: 1450,
    rawPrice: 12,
    oldPrice: 1750,
    rating: 5,
    ratingCount: 22,
    sale: true,
    inStock: true,
    stock: 35,
    sold: 118,
    category: 'toys',
    categoryName: 'Toys',
    tags: ['Toys', 'Genuine'],
    highlights: ['Non-Toxic Child-Safe Paint', 'Smooth Rounded Edges', 'Boosts Creativity'],
    description: '100-piece colorful wooden building blocks set for kids learning and creative play.',
    specs: { Brand: 'PlaySmart', Category: 'Toys', SKU: 'TOY-002', Warranty: 'Quality Assured', Shipping: '2-4 business days', Return: '7 Days Replacement' },
    image: 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=400&auto=format&fit=crop&q=80',
    images: ['https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=400&auto=format&fit=crop&q=80'],
  },
  {
    id: 1005,
    name: 'High-Speed RC Stunt Racing Car',
    brand: 'TurboKids',
    price: 2150,
    rawPrice: 17.9,
    oldPrice: 2650,
    rating: 4,
    ratingCount: 16,
    sale: true,
    inStock: true,
    stock: 22,
    sold: 104,
    category: 'toys',
    categoryName: 'Toys',
    tags: ['Toys', 'New Arrival'],
    highlights: ['2.4GHz Wireless Remote', 'All-Terrain Shock Tires', 'Rechargeable Battery Included'],
    description: 'Fast off-road remote control stunt racing car with responsive 2.4GHz controller.',
    specs: { Brand: 'TurboKids', Category: 'Toys', SKU: 'TOY-003', Warranty: '7 Days Testing Warranty', Shipping: '2-4 business days', Return: '7 Days Replacement' },
    image: 'https://images.unsplash.com/photo-1594787318286-3d835c1d207f?w=400&auto=format&fit=crop&q=80',
    images: ['https://images.unsplash.com/photo-1594787318286-3d835c1d207f?w=400&auto=format&fit=crop&q=80'],
  },
  {
    id: 1006,
    name: 'Apple MacBook Pro 14 Inch Space Grey',
    brand: 'Apple',
    price: 239990,
    rawPrice: 1999.99,
    oldPrice: 259990,
    rating: 5,
    ratingCount: 41,
    sale: true,
    inStock: true,
    stock: 8,
    sold: 132,
    category: 'electronics-gadgets',
    categoryName: 'Electronics & Gadgets',
    tags: ['Electronics & Gadgets', 'Best Seller'],
    highlights: ['1 Year Official Warranty', 'Liquid Retina XDR Display', 'Fast Delivery in Bangladesh'],
    description: 'High-performance Apple MacBook Pro 14-inch engineered for creators, developers, and professionals.',
    specs: { Brand: 'Apple', Category: 'Electronics & Gadgets', SKU: 'ELEC-MBP-14', Warranty: '1 Year Official Warranty', Shipping: '1-3 business days', Return: '7 Days Replacement' },
    image: 'https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/thumbnail.webp',
    images: ['https://cdn.dummyjson.com/product-images/laptops/apple-macbook-pro-14-inch-space-grey/thumbnail.webp'],
  },
  {
    id: 1007,
    name: 'Apple AirPods Wireless Earbuds',
    brand: 'Apple',
    price: 15590,
    rawPrice: 129.99,
    oldPrice: 17990,
    rating: 5,
    ratingCount: 54,
    sale: true,
    inStock: true,
    stock: 30,
    sold: 210,
    category: 'electronics-gadgets',
    categoryName: 'Electronics & Gadgets',
    tags: ['Electronics & Gadgets', 'Best Seller', 'New Arrival'],
    highlights: ['Crystal Clear Audio', '24+ Hours Charging Case', '100% Genuine'],
    description: 'Effortless wireless audio with rich sound quality and long-lasting charging case.',
    specs: { Brand: 'Apple', Category: 'Electronics & Gadgets', SKU: 'ELEC-AIR-01', Warranty: '1 Year Official Warranty', Shipping: '1-3 business days', Return: '7 Days Replacement' },
    image: 'https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/thumbnail.webp',
    images: ['https://cdn.dummyjson.com/product-images/mobile-accessories/apple-airpods/thumbnail.webp'],
  },
  {
    id: 1008,
    name: 'Rolex Submariner Classic Watch',
    brand: 'Rolex',
    price: 14500,
    rawPrice: 120,
    oldPrice: 17500,
    rating: 5,
    ratingCount: 27,
    sale: true,
    inStock: true,
    stock: 15,
    sold: 164,
    category: 'watches',
    categoryName: 'Watches',
    tags: ['Watches', 'Best Seller'],
    highlights: ['Stainless Steel Strap', 'Water Resistant Design', 'Gift Box Included'],
    description: 'Classic luxury timepiece with precision movement and timeless stainless steel finish.',
    specs: { Brand: 'Rolex', Category: 'Watches', SKU: 'WAT-001', Warranty: '1 Year Service Warranty', Shipping: '2-4 business days', Return: '7 Days Replacement' },
    image: 'https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/thumbnail.webp',
    images: ['https://cdn.dummyjson.com/product-images/mens-watches/rolex-submariner-watch/thumbnail.webp'],
  },
]

/**
 * Maps any raw DummyJSON category string to one of FunGearBD's 8 categories
 */
export const mapToCanonicalCategory = (rawCategory = '') => {
  const c = String(rawCategory || '').toLowerCase().trim()
  if (
    c === 'electronics-gadgets' ||
    c.includes('laptop') ||
    c.includes('mobile') ||
    c.includes('smartphone') ||
    c.includes('tablet') ||
    c.includes('gadget') ||
    c.includes('electronic') ||
    c.includes('vehicle') ||
    c.includes('motorcycle') ||
    c.includes('sports')
  ) {
    return { slug: 'electronics-gadgets', name: 'Electronics & Gadgets' }
  }
  if (c === 'baby-item' || c.includes('baby') || c.includes('infant') || c.includes('toddler')) {
    return { slug: 'baby-item', name: 'Baby Item' }
  }
  if (c === 'toys' || c.includes('toy') || c.includes('game') || c.includes('drone')) {
    return { slug: 'toys', name: 'Toys' }
  }
  if (c === 'watches' || c.includes('watch')) {
    return { slug: 'watches', name: 'Watches' }
  }
  if (
    c === 'kitchen-accessories' ||
    c.includes('kitchen') ||
    c.includes('grocer') ||
    c.includes('cook') ||
    c.includes('food') ||
    c.includes('furniture') ||
    c.includes('home-decoration')
  ) {
    return { slug: 'kitchen-accessories', name: 'Kitchen Accessories' }
  }
  if (c === 'beauty' || c.includes('beauty') || c.includes('skin') || c.includes('fragrance') || c.includes('makeup')) {
    return { slug: 'beauty', name: 'Beauty' }
  }
  if (
    c === 'bags' ||
    c.includes('bag') ||
    c.includes('backpack') ||
    c.includes('purse') ||
    c.includes('luggage') ||
    c.includes('shirt') ||
    c.includes('shoes') ||
    c.includes('dress') ||
    c.includes('tops')
  ) {
    return { slug: 'bags', name: 'Bags' }
  }
  if (
    c === 'jewellery' ||
    c.includes('jewel') ||
    c.includes('earring') ||
    c.includes('necklace') ||
    c.includes('ring') ||
    c.includes('sunglasses')
  ) {
    return { slug: 'jewellery', name: 'Jewellery' }
  }
  return { slug: 'electronics-gadgets', name: 'Electronics & Gadgets' }
}

export const formatCategoryName = (slug = '') => {
  if (!slug) return 'General'
  const match = CANONICAL_CATEGORIES.find((c) => c.slug === slug)
  if (match) return match.name
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Maps an item from DummyJSON API to FunGearBD's product schema.
 * Keeps only lightweight fields needed by the UI (no bloated metadata).
 */
export const mapApiProduct = (item, index = 0) => {
  const bdtRate = 120
  const priceInBDT = Math.round((Number(item.price) || 20) * bdtRate)
  const discount = Number(item.discountPercentage) || 0
  const oldPrice = discount > 5 ? Math.round(priceInBDT / (1 - discount / 100)) : null

  const canonical = mapToCanonicalCategory(item.category)
  const mainImage = item.thumbnail || (item.images && item.images[0]) || ''
  const images = Array.isArray(item.images) && item.images.length > 0 ? item.images : [mainImage].filter(Boolean)

  const highlights = [
    item.warrantyInformation,
    item.shippingInformation,
    item.returnPolicy,
    item.availabilityStatus ? `Status: ${item.availabilityStatus}` : null,
  ].filter(Boolean)

  const compactReviews = Array.isArray(item.reviews)
    ? item.reviews.map((r) => ({
        rating: r.rating,
        comment: r.comment,
        date: r.date,
        reviewerName: r.reviewerName,
      }))
    : undefined

  return {
    id: Number(item.id) || index + 1,
    name: item.title || item.name || 'Tech Product',
    brand: item.brand || 'Original Brand',
    price: priceInBDT,
    rawPrice: Number(item.price) || 0,
    oldPrice,
    rating: Math.min(5, Math.max(1, Math.round(Number(item.rating) || 4))),
    ratingCount: compactReviews ? compactReviews.length : (item.ratingCount || 15),
    sale: discount > 5,
    inStock: item.stock !== undefined ? item.stock > 0 : true,
    stock: item.stock !== undefined ? Number(item.stock) : 25,
    sold: 45 + ((Number(item.id) || index) * 13) % 250,
    category: canonical.slug,
    categoryName: canonical.name,
    tags: Array.isArray(item.tags) && item.tags.length > 0
      ? item.tags
      : [canonical.name, 'Genuine', 'Popular'],
    highlights: highlights.length > 0
      ? highlights
      : ['Genuine Authentic Product', 'Fast Delivery in Bangladesh', 'Warranty Included'],
    description:
      item.description ||
      'High quality tech gear and everyday accessories with official warranty and reliable performance.',
    specs: {
      Brand: item.brand || 'Original',
      Category: canonical.name,
      SKU: item.sku || `SKU-${item.id || index}`,
      Warranty: item.warrantyInformation || '1 Year Official Warranty',
      Shipping: item.shippingInformation || 'Delivery within 2-4 business days',
      Return: item.returnPolicy || '7 Days Replacement Policy',
    },
    image: mainImage,
    images,
    ...(compactReviews ? { raw: { reviews: compactReviews } } : {}),
  }
}

export const getCachedApiProducts = () => {
  try {
    const raw = localStorage.getItem(API_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed?.products) || parsed.products.length === 0) return null
    return parsed
  } catch {
    return null
  }
}

const setCachedApiProducts = (products) => {
  try {
    localStorage.setItem(
      API_CACHE_KEY,
      JSON.stringify({
        updatedAt: Date.now(),
        products,
      })
    )
  } catch {
    // ignore storage quota errors
  }
}

export const getBootstrapProducts = () => {
  const backendCache = getCachedStoreSnapshot()
  if (backendCache?.products?.length > 0) {
    return backendCache.products
  }
  const cached = getCachedApiProducts()
  if (cached?.products?.length > 0) {
    return cached.products
  }
  return CURATED_DUMMY_PRODUCTS
}

const fetchWithTimeout = async (url, timeoutMs = API_TIMEOUT_MS) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Fetch ALL products from DummyJSON API (?limit=0) + merge curated categories.
 * Uses localStorage cache (30 min TTL) so Vercel/browser loads are instant.
 */
export const fetchProductsFromApi = async ({ forceRefresh = false } = {}) => {
  if (isBackendEnabled()) {
    try {
      const snapshot = await fetchStoreSnapshot()
      return {
        success: true,
        fromBackend: true,
        products: snapshot.products || [],
        categories: snapshot.categories || [],
        snapshot,
      }
    } catch (error) {
      const cachedSnapshot = getCachedStoreSnapshot()
      if (cachedSnapshot?.products?.length > 0) {
        return {
          success: true,
          fromBackend: true,
          fromCache: true,
          products: cachedSnapshot.products,
          categories: cachedSnapshot.categories || [],
          snapshot: cachedSnapshot,
        }
      }
      console.warn('Backend unavailable, falling back to catalogue API:', error.message)
    }
  }

  if (!forceRefresh) {
    const cached = getCachedApiProducts()
    if (cached && Date.now() - (cached.updatedAt || 0) < API_CACHE_TTL_MS) {
      return {
        success: true,
        fromCache: true,
        products: cached.products,
        categories: CANONICAL_CATEGORIES,
      }
    }
  }

  try {
    const data = await fetchWithTimeout(PRODUCT_API_URL)
    const rawList = Array.isArray(data)
      ? data
      : Array.isArray(data?.products)
      ? data.products
      : []

    if (!rawList || rawList.length === 0) {
      throw new Error('No products received from API')
    }

    const mappedFromApi = rawList.map((p, idx) => mapApiProduct(p, idx))
    const apiIds = new Set(mappedFromApi.map((p) => Number(p.id)))
    const extras = CURATED_DUMMY_PRODUCTS.filter((p) => !apiIds.has(Number(p.id)))
    const mergedProducts = [...mappedFromApi, ...extras]

    setCachedApiProducts(mergedProducts)

    return {
      success: true,
      fromCache: false,
      products: mergedProducts,
      categories: CANONICAL_CATEGORIES,
    }
  } catch (error) {
    const cached = getCachedApiProducts()
    if (cached?.products?.length > 0) {
      return {
        success: true,
        fromCache: true,
        products: cached.products,
        categories: CANONICAL_CATEGORIES,
      }
    }

    // Async fallback only loaded when API fails & cache is empty
    try {
      const fallbackModule = await import('../data/dummyProducts.json')
      const fallbackProducts = fallbackModule.default?.products || CURATED_DUMMY_PRODUCTS
      return {
        success: true,
        fromFallback: true,
        products: fallbackProducts,
        categories: CANONICAL_CATEGORIES,
      }
    } catch {
      console.warn('Product API fetch warning, using curated fallback:', error.message)
      return {
        success: false,
        error: error.message,
        products: CURATED_DUMMY_PRODUCTS,
        categories: CANONICAL_CATEGORIES,
      }
    }
  }
}

export const fetchProductByIdFromApi = async (id) => {
  try {
    const data = await fetchWithTimeout(PRODUCT_BY_ID_URL(id))
    return mapApiProduct(data)
  } catch {
    return null
  }
}

export const searchProductsFromApi = async (query) => {
  try {
    const data = await fetchWithTimeout(PRODUCT_SEARCH_URL(query))
    const rawList = Array.isArray(data?.products) ? data.products : []
    return rawList.map((p, idx) => mapApiProduct(p, idx))
  } catch {
    return []
  }
}
