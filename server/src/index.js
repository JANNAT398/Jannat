import express from 'express'
import cors from 'cors'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { getDb, hashPassword, loadDb, saveDb, verifyPassword } from './db.js'

const here = dirname(fileURLToPath(import.meta.url))
const UPLOAD_DIR = process.env.UPLOAD_DIR || join(here, '..', 'uploads')
const PORT = Number(process.env.PORT) || 5000
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || ''

loadDb({ reset: process.argv.includes('--reset') })
if (process.argv.includes('--reset') && !process.argv.includes('--serve')) {
  console.log('Database reset from seed.json')
  process.exit(0)
}

const app = express()
app.use(cors())
app.use(express.json({ limit: '15mb' }))
mkdirSync(UPLOAD_DIR, { recursive: true })
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d' }))

const todayLabel = () =>
  new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
const uid = (prefix) => `${prefix}-${Date.now()}-${randomBytes(3).toString('hex')}`
const lower = (v) => String(v || '').trim().toLowerCase()
const publicUser = (u) => u && { ...u, role: u.role || 'customer' }
const fail = (res, status, error, errorKey) => res.status(status).json({ error, errorKey })

const upsertBy = (list, key, item) => {
  const idx = list.findIndex((x) => String(x[key]) === String(item[key]))
  if (idx >= 0) list[idx] = { ...list[idx], ...item }
  else list.unshift(item)
  return list
}

/* ------------------------------- Public API ------------------------------- */

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }))

app.get('/api/store', (_req, res) => {
  const db = getDb()
  res.json({
    products: db.products,
    categories: [...db.categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    collections: db.collections,
    banners: db.banners,
    promoBanner: db.promoBanner,
    trustFeatures: db.trustFeatures,
    testimonials: db.testimonials,
    blogs: db.blogs.filter((b) => b.published !== false),
    faqs: db.faqs,
    pages: db.pages,
    settings: db.settings,
    coupons: db.coupons,
    reviews: db.reviews.filter((r) => r.status === 'approved'),
    questions: db.questions,
  })
})

app.post('/api/orders', (req, res) => {
  const db = getDb()
  const body = req.body || {}
  if (!Array.isArray(body.items) || body.items.length === 0) return fail(res, 400, 'Order has no items.')

  const items = body.items.map((item) => {
    const product = db.products.find((p) => Number(p.id) === Number(item.id))
    return { ...item, price: product ? Number(product.price) : Number(item.price) || 0, qty: Math.max(1, Number(item.qty) || 1) }
  })
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0)
  const settings = db.settings || {}
  const freeThreshold = Number(settings.freeShippingThreshold ?? 3000)
  const city = String(body.shipping?.city || '')
  const outsideRate = Number(settings.outsideDhakaRate || 0)
  const baseRate = city && !/dhaka/i.test(city) && outsideRate > 0 ? outsideRate : Number(settings.flatShippingRate ?? 80)
  const shippingFee = subtotal >= freeThreshold ? 0 : baseRate

  let discount = 0
  const coupon = body.couponCode ? db.coupons.find((c) => c.code === String(body.couponCode).toUpperCase()) : null
  if (coupon && coupon.active && subtotal >= (coupon.minOrder || 0) && (!coupon.maxUses || (coupon.usedCount || 0) < coupon.maxUses)) {
    discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : Math.min(subtotal, coupon.value)
    coupon.usedCount = (coupon.usedCount || 0) + 1
  }

  items.forEach((item) => {
    const product = db.products.find((p) => Number(p.id) === Number(item.id))
    if (!product) return
    product.stock = Math.max(0, Number(product.stock || 0) - item.qty)
    product.inStock = product.stock > 0
    product.sold = Number(product.sold || 0) + item.qty
  })

  const id = body.id || `FG-${Date.now().toString().slice(-8)}`
  const payment = body.payment || 'cod'
  const status = 'Pending'
  const order = {
    ...body,
    id,
    items,
    subtotal,
    discount,
    couponCode: coupon && discount > 0 ? coupon.code : '',
    shippingFee,
    total: Math.max(0, subtotal - discount + shippingFee),
    status,
    payment,
    paymentStatus: body.paymentStatus || (payment === 'cod' ? 'Pending' : 'Paid'),
    createdAt: body.createdAt || new Date().toISOString(),
    date: body.date || todayLabel(),
    trackingNumber: body.trackingNumber || `SF-BD-${String(id).slice(-6)}`,
    customerEmail: lower(body.customerEmail || body.shipping?.email),
    customerName:
      body.customerName || `${body.shipping?.firstName || ''} ${body.shipping?.lastName || ''}`.trim() || 'Customer',
    timeline: [{ status, date: todayLabel(), note: 'Order received by FunGearBD.' }],
  }
  db.orders.unshift(order)
  saveDb()
  res.status(201).json(order)
})

app.get('/api/orders', (req, res) => {
  const db = getDb()
  const userId = req.query.userId
  const email = lower(req.query.email)
  if (!userId && !email) return res.json([])
  res.json(
    db.orders.filter(
      (o) => (userId && o.userId === userId) || (email && (lower(o.customerEmail) === email || lower(o.shipping?.email) === email))
    )
  )
})

app.patch('/api/orders/:id/cancel', (req, res) => {
  const db = getDb()
  const order = db.orders.find((o) => o.id === req.params.id)
  if (!order) return fail(res, 404, 'Order not found.')
  const { userId, email } = req.body || {}
  const owns = (userId && order.userId === userId) || (email && lower(order.customerEmail) === lower(email))
  if (!owns) return fail(res, 403, 'You cannot cancel this order.')
  if (!['Pending', 'Processing'].includes(order.status)) return fail(res, 400, 'This order can no longer be cancelled.')
  order.status = 'Cancelled'
  if (order.paymentStatus === 'Paid') order.paymentStatus = 'Refunded'
  order.timeline = [...(order.timeline || []), { status: 'Cancelled', date: todayLabel(), note: 'Cancelled by customer.' }]
  order.items.forEach((item) => {
    const product = db.products.find((p) => Number(p.id) === Number(item.id))
    if (!product) return
    product.stock = Number(product.stock || 0) + Number(item.qty || 0)
    product.inStock = product.stock > 0
    product.sold = Math.max(0, Number(product.sold || 0) - Number(item.qty || 0))
  })
  saveDb()
  res.json(order)
})

app.post('/api/contact', (req, res) => {
  const { name, email, subject, message, phone } = req.body || {}
  if (!String(name || '').trim() || !String(email || '').trim() || String(message || '').trim().length < 10) {
    return fail(res, 400, 'Name, email and a message of at least 10 characters are required.')
  }
  const db = getDb()
  const entry = {
    id: uid('msg'),
    name: String(name).trim(),
    email: lower(email),
    phone: String(phone || '').trim(),
    subject: String(subject || '').trim(),
    message: String(message).trim(),
    status: 'new',
    createdAt: new Date().toISOString(),
  }
  db.messages.unshift(entry)
  saveDb()
  res.status(201).json(entry)
})

app.post('/api/reviews', (req, res) => {
  const body = req.body || {}
  if (!body.productId || !String(body.body || '').trim()) return fail(res, 400, 'Review text is required.')
  const db = getDb()
  const review = {
    id: uid('rev'),
    productId: Number(body.productId),
    productName: body.productName || '',
    customerName: body.customerName || 'Customer',
    customerEmail: lower(body.customerEmail),
    rating: Math.min(5, Math.max(1, Number(body.rating) || 5)),
    title: String(body.title || '').trim(),
    body: String(body.body).trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  }
  db.reviews.unshift(review)
  saveDb()
  res.status(201).json(review)
})

app.post('/api/questions', (req, res) => {
  const body = req.body || {}
  if (!body.productId || !String(body.question || '').trim()) return fail(res, 400, 'Question is required.')
  const db = getDb()
  const question = {
    id: uid('qna'),
    productId: Number(body.productId),
    productName: body.productName || '',
    customerName: body.customerName || 'Guest',
    customerEmail: lower(body.customerEmail),
    question: String(body.question).trim(),
    answer: '',
    createdAt: new Date().toISOString(),
  }
  db.questions.unshift(question)
  saveDb()
  res.status(201).json(question)
})

/* ------------------------------ Customer auth ----------------------------- */

const issueToken = (user) => `fg_${user.id}_${randomBytes(12).toString('hex')}`

app.post('/api/auth/register', (req, res) => {
  const db = getDb()
  const { name, email, password, phone } = req.body || {}
  const cleanEmail = lower(email)
  if (!cleanEmail || String(password || '').length < 6) return fail(res, 400, 'Valid email and password are required.')
  if (db.customers.some((c) => lower(c.email) === cleanEmail)) {
    return fail(res, 409, 'An account with this email already exists.', 'authEmailExists')
  }
  const user = {
    id: uid('usr'),
    name: String(name || '').trim() || cleanEmail.split('@')[0],
    email: cleanEmail,
    phone: String(phone || '').trim(),
    role: 'customer',
    status: 'active',
    bio: '',
    joinedAt: new Date().toISOString(),
    addresses: [],
  }
  db.customers.unshift(user)
  db.credentials[cleanEmail] = hashPassword(password)
  saveDb()
  res.status(201).json({ user: publicUser(user), token: issueToken(user) })
})

app.post('/api/auth/login', (req, res) => {
  const db = getDb()
  const cleanEmail = lower(req.body?.email)
  const user = db.customers.find((c) => lower(c.email) === cleanEmail)
  if (!user || !verifyPassword(req.body?.password, db.credentials[cleanEmail])) {
    return fail(res, 401, 'Invalid email or password.', 'authInvalidCredentials')
  }
  if (user.status === 'blocked') {
    return fail(res, 403, 'This account has been suspended. Contact support.', 'authAccountSuspended')
  }
  res.json({ user: publicUser(user), token: issueToken(user) })
})

app.post('/api/auth/change-password', (req, res) => {
  const db = getDb()
  const { userId, email, currentPassword, newPassword } = req.body || {}
  const user = db.customers.find((c) => c.id === userId || lower(c.email) === lower(email))
  if (!user) return fail(res, 404, 'User account not found.', 'authUserNotFound')
  const key = lower(user.email)
  if (!verifyPassword(currentPassword, db.credentials[key])) {
    return fail(res, 400, 'Current password is incorrect.', 'authCurrentPassWrong')
  }
  if (String(newPassword || '').length < 6) {
    return fail(res, 400, 'New password must be at least 6 characters.', 'newPasswordMin6')
  }
  db.credentials[key] = hashPassword(newPassword)
  saveDb()
  res.json({ success: true })
})

app.put('/api/account/profile', (req, res) => {
  const db = getDb()
  const { previousEmail, ...profile } = req.body || {}
  const user = db.customers.find((c) => c.id === profile.id || lower(c.email) === lower(previousEmail || profile.email))
  if (!user) return fail(res, 404, 'User account not found.', 'authUserNotFound')
  const prevKey = lower(user.email)
  const nextKey = lower(profile.email || user.email)
  if (prevKey !== nextKey) {
    if (db.customers.some((c) => c !== user && lower(c.email) === nextKey)) {
      return fail(res, 409, 'An account with this email already exists.', 'authEmailExists')
    }
    db.credentials[nextKey] = db.credentials[prevKey]
    delete db.credentials[prevKey]
  }
  const allowed = ['name', 'email', 'phone', 'bio', 'addresses', 'avatar', 'gender', 'dob']
  allowed.forEach((field) => {
    if (profile[field] !== undefined) user[field] = field === 'email' ? nextKey : profile[field]
  })
  saveDb()
  res.json({ user: publicUser(user) })
})

/* -------------------------------- Admin API ------------------------------- */

const admin = express.Router()
admin.use((req, res, next) => {
  if (!ADMIN_TOKEN) return next()
  const header = req.get('authorization') || ''
  if (header === `Bearer ${ADMIN_TOKEN}`) return next()
  return fail(res, 401, 'Admin token required.')
})

admin.get('/bootstrap', (_req, res) => {
  const { credentials, ...rest } = getDb()
  res.json(rest)
})

admin.patch('/orders/:id', (req, res) => {
  const db = getDb()
  const order = db.orders.find((o) => o.id === req.params.id)
  if (!order) return fail(res, 404, 'Order not found.')
  const { status, paymentStatus, trackingNumber, note } = req.body || {}
  if (status && status !== order.status) {
    order.timeline = [...(order.timeline || []), { status, date: todayLabel(), note: note?.trim() || `Order status updated to ${status}.` }]
    if (status === 'Cancelled') {
      order.items.forEach((item) => {
        const product = db.products.find((p) => Number(p.id) === Number(item.id))
        if (!product) return
        product.stock = Number(product.stock || 0) + Number(item.qty || 0)
        product.inStock = product.stock > 0
      })
    }
    order.status = status
  } else if (note?.trim()) {
    order.timeline = [...(order.timeline || []), { status: order.status, date: todayLabel(), note: note.trim() }]
  }
  if (paymentStatus) order.paymentStatus = paymentStatus
  if (trackingNumber !== undefined) order.trackingNumber = trackingNumber
  saveDb()
  res.json(order)
})

admin.post('/products', (req, res) => {
  const db = getDb()
  const product = { ...req.body }
  if (!product.id || db.products.some((p) => Number(p.id) === Number(product.id))) {
    product.id = Math.max(2000, ...db.products.map((p) => Number(p.id) || 0)) + 1
  }
  db.products.unshift(product)
  saveDb()
  res.status(201).json(product)
})
admin.patch('/products/:id', (req, res) => {
  const db = getDb()
  const product = db.products.find((p) => Number(p.id) === Number(req.params.id))
  if (!product) return fail(res, 404, 'Product not found.')
  Object.assign(product, req.body, { id: product.id })
  saveDb()
  res.json(product)
})
admin.delete('/products/:id', (req, res) => {
  const db = getDb()
  db.products = db.products.filter((p) => Number(p.id) !== Number(req.params.id))
  saveDb()
  res.json({ success: true })
})

admin.post('/categories', (req, res) => {
  const db = getDb()
  if (db.categories.some((c) => c.slug === req.body?.slug)) return fail(res, 409, 'Category slug already exists.')
  db.categories.push(req.body)
  saveDb()
  res.status(201).json(req.body)
})
admin.put('/categories/:slug', (req, res) => {
  const db = getDb()
  const idx = db.categories.findIndex((c) => c.slug === req.params.slug)
  if (idx < 0) db.categories.push(req.body)
  else db.categories[idx] = { ...db.categories[idx], ...req.body }
  db.products.forEach((p) => {
    if (p.category === req.params.slug && req.body?.name) p.categoryName = req.body.name
  })
  saveDb()
  res.json(req.body)
})
admin.delete('/categories/:slug', (req, res) => {
  const db = getDb()
  db.categories = db.categories.filter((c) => c.slug !== req.params.slug)
  saveDb()
  res.json({ success: true })
})

const replaceList = (path, dbKey, bodyKey) => {
  admin.put(path, (req, res) => {
    const db = getDb()
    const value = bodyKey ? req.body?.[bodyKey] : req.body
    if (bodyKey && !Array.isArray(value)) return fail(res, 400, `Expected "${bodyKey}" array.`)
    db[dbKey] = value
    saveDb()
    res.json(value)
  })
}
replaceList('/collections', 'collections', 'collections')
replaceList('/banners', 'banners', 'banners')
replaceList('/banners/reorder', 'banners', 'banners')
replaceList('/promo-banner', 'promoBanner')
replaceList('/trust-features', 'trustFeatures', 'features')
replaceList('/testimonials', 'testimonials', 'testimonials')
replaceList('/faqs', 'faqs', 'faqs')
replaceList('/settings', 'settings')

admin.put('/pages/:key', (req, res) => {
  const db = getDb()
  db.pages = { ...db.pages, [req.params.key]: req.body }
  saveDb()
  res.json(db.pages)
})

const crud = (path, dbKey, idKey = 'id') => {
  admin.post(path, (req, res) => {
    const db = getDb()
    upsertBy(db[dbKey], idKey, req.body)
    saveDb()
    res.status(201).json(req.body)
  })
  const update = (req, res) => {
    const db = getDb()
    const item = db[dbKey].find((x) => String(x[idKey]) === req.params.id)
    if (!item) return fail(res, 404, 'Not found.')
    Object.assign(item, req.body, { [idKey]: item[idKey] })
    if (dbKey === 'questions' && req.body?.answer !== undefined) item.answeredAt = new Date().toISOString()
    saveDb()
    res.json(item)
  }
  admin.patch(`${path}/:id`, update)
  admin.put(`${path}/:id`, update)
  admin.delete(`${path}/:id`, (req, res) => {
    const db = getDb()
    db[dbKey] = db[dbKey].filter((x) => String(x[idKey]) !== req.params.id)
    saveDb()
    res.json({ success: true })
  })
}
crud('/coupons', 'coupons')
crud('/reviews', 'reviews')
crud('/questions', 'questions')
crud('/blogs', 'blogs')
crud('/messages', 'messages')

admin.patch('/customers/:id/status', (req, res) => {
  const db = getDb()
  const customer = db.customers.find((c) => c.id === req.params.id)
  if (!customer) return fail(res, 404, 'Customer not found.')
  customer.status = req.body?.status === 'blocked' ? 'blocked' : 'active'
  saveDb()
  res.json(customer)
})

admin.post('/uploads', (req, res) => {
  const match = /^data:(image\/(png|jpe?g|webp|gif|avif|svg\+xml));base64,(.+)$/.exec(req.body?.dataUrl || '')
  if (!match) return fail(res, 400, 'Upload a PNG, JPG, WEBP, GIF, AVIF or SVG image.')
  const ext = match[2].replace('jpeg', 'jpg').replace('svg+xml', 'svg')
  const filename = `${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`
  writeFileSync(join(UPLOAD_DIR, filename), Buffer.from(match[3], 'base64'))
  const base = `${req.protocol}://${req.get('host')}`
  res.status(201).json({ url: `${base}/uploads/${filename}` })
})

app.use('/api/admin', admin)

app.use((err, _req, res, _next) => {
  console.error(err)
  fail(res, 500, err.message || 'Server error')
})

app.listen(PORT, () => {
  console.log(`FunGearBD API listening on http://localhost:${PORT}/api${ADMIN_TOKEN ? ' (admin token required)' : ''}`)
})
