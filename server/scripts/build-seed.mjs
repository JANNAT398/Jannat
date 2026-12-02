// Generates server/data/seed.json from the existing dashboard seed data and
// storefront catalogue so the backend starts with the same records both apps use.
import { build } from 'esbuild'
import { writeFileSync, readFileSync, mkdtempSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const entry = `
export * from ${JSON.stringify(join(root, 'dashboard/src/services/seedData.ts'))}
export { CURATED_DUMMY_PRODUCTS, CANONICAL_CATEGORIES } from ${JSON.stringify(join(root, 'frontend/frontend/src/api/api.js'))}
export { FAQ_BN, TESTIMONIALS_BN } from ${JSON.stringify(join(root, 'frontend/frontend/src/data/siteTranslationsBn.js'))}
`
const outDir = mkdtempSync(join(tmpdir(), 'fg-seed-'))
const outfile = join(outDir, 'seed.mjs')
await build({
  stdin: { contents: entry, resolveDir: root, loader: 'ts' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile,
  define: { 'import.meta.env': '{}' },
  external: ['*.json'],
  logLevel: 'error',
})
const m = await import(pathToFileURL(outfile).href)
const fallback = JSON.parse(readFileSync(join(root, 'frontend/frontend/src/data/dummyProducts.json'), 'utf8'))
const seen = new Set()
const products = [...m.CURATED_DUMMY_PRODUCTS, ...fallback.products]
  .filter((p) => (seen.has(Number(p.id)) ? false : seen.add(Number(p.id))))
  .map(({ raw, ...p }) => p)

// Carry the catalogue's existing customer reviews over as approved reviews.
const importedReviews = fallback.products.flatMap((p) =>
  (p.raw?.reviews || []).map((r, i) => ({
    id: `rev-import-${p.id}-${i}`,
    productId: Number(p.id),
    productName: p.name,
    customerName: r.reviewerName || 'Verified Buyer',
    customerEmail: '',
    rating: Math.min(5, Math.max(1, Number(r.rating) || 5)),
    title: r.comment || 'Verified purchase',
    body: r.comment || '',
    status: 'approved',
    createdAt: r.date || new Date().toISOString(),
  }))
)

const seed = {
  products,
  categories: m.DEFAULT_CATEGORIES,
  collections: m.DEFAULT_COLLECTIONS,
  banners: m.DEFAULT_BANNERS,
  promoBanner: m.DEFAULT_PROMO_BANNER,
  trustFeatures: m.DEFAULT_TRUST_FEATURES,
  testimonials: m.DEFAULT_TESTIMONIALS.map((t) => ({
    ...t,
    textBn: t.textBn || m.TESTIMONIALS_BN.find((bn) => bn.initials === t.initials)?.text,
  })),
  coupons: m.DEFAULT_COUPONS,
  reviews: [...m.DEFAULT_REVIEWS, ...importedReviews],
  questions: m.DEFAULT_QUESTIONS,
  blogs: m.DEFAULT_BLOGS,
  faqs: m.DEFAULT_FAQS.map((f, i) => ({
    ...f,
    questionBn: f.questionBn || m.FAQ_BN[i]?.question,
    answerBn: f.answerBn || m.FAQ_BN[i]?.answer,
  })),
  pages: m.DEFAULT_PAGES,
  customers: m.DEFAULT_CUSTOMERS,
  orders: m.DEFAULT_ORDERS,
  settings: m.DEFAULT_SETTINGS,
  messages: [],
}
writeFileSync(join(root, 'server/data/seed.json'), JSON.stringify(seed, null, 2))
console.log(`seed.json written: ${products.length} products, ${seed.orders.length} orders`)
