import { getProductById } from '../data/products'

const FALLBACK = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><rect width="300" height="300" fill="%23f3f4f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="16" fill="%239ca3af">Product Image</text></svg>'

/** Resolve the best available image for a product (cart/wishlist items included). */
export function resolveProductImage(product) {
  if (!product) return FALLBACK
  if (typeof product.image === 'string' && product.image.length > 0) {
    return product.image
  }
  const fresh = getProductById(product.id)
  return fresh?.image || FALLBACK
}
