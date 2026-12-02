/**
 * FunGearBD — central site configuration.
 * Everything that a business owner may need to change lives here (or in a .env
 * file). Values fall back to safe demo defaults so the site works out of the box.
 */

const env = import.meta.env || {}

export const site = {
  name: 'FunGearBD',
  legalName: 'FunGearBD Ltd.',
  tagline: 'Gadgets, Gaming Gear & Everyday Tech',
  shortDescription:
    'FunGearBD is Bangladesh’s trusted online store for headphones, smart watches, gaming gear and everyday tech accessories — with genuine products, fast delivery and easy returns.',
  url: env.VITE_SITE_URL || 'https://fungearbd.com',
  logoText: 'FunGear',
  logoTextAccent: 'BD',

  // --- Contact -------------------------------------------------------------
  contact: {
    phone: env.VITE_CONTACT_PHONE || '01607084793',
    phoneHref: 'tel:+8801607084793',
    email: env.VITE_CONTACT_EMAIL || 'fungearbd@gmail.com',
    address: 'KA-195/1 Amtola mur, Khilkhet, Dhaka',
    hours: 'Saturday – Thursday, 10:00 AM – 8:00 PM',
  },

  // --- WhatsApp ------------------------------------------------------------
  whatsapp: {
    // international format, digits only (no "+", spaces or dashes)
    number: env.VITE_WHATSAPP_NUMBER || '8801607084793',
    defaultMessage: 'Hello FunGearBD! I would like to know more about a product.',
  },

  // --- Social links --------------------------------------------------------
  social: {
    facebook: env.VITE_SOCIAL_FACEBOOK || 'https://www.facebook.com/fungearbd.official',
    instagram: env.VITE_SOCIAL_INSTAGRAM || 'https://instagram.com/fungearbd',
    youtube: env.VITE_SOCIAL_YOUTUBE || 'https://youtube.com/@fungearbd',
    tiktok: env.VITE_SOCIAL_TIKTOK || 'https://tiktok.com/@fungearbd',
  },

  // --- Commerce ------------------------------------------------------------
  shipping: {
    freeThreshold: 3000, // BDT — free shipping above this subtotal
    flatRate: 80, // BDT — flat shipping fee
  },
  taxRate: 0,

  paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Visa', 'Mastercard', 'Cash on Delivery'],
}

/**
 * Applies admin-managed store settings (from the dashboard / backend) on top of the
 * defaults above so every component that reads `site` shows the latest values.
 */
export const applySiteSettings = (settings) => {
  if (!settings || typeof settings !== 'object') return
  const pick = (value, fallback) => (value !== undefined && value !== null && value !== '' ? value : fallback)
  site.name = pick(settings.name, site.name)
  site.legalName = pick(settings.legalName, site.legalName)
  site.tagline = pick(settings.tagline, site.tagline)
  site.shortDescription = pick(settings.shortDescription, site.shortDescription)
  site.url = pick(settings.siteUrl, site.url)
  site.logoText = pick(settings.logoText, site.logoText)
  site.logoTextAccent = pick(settings.logoTextAccent, site.logoTextAccent)
  site.contact.phone = pick(settings.contactPhone, site.contact.phone)
  site.contact.phoneHref = `tel:${String(site.contact.phone).replace(/[^+\d]/g, '')}`
  site.contact.email = pick(settings.contactEmail, site.contact.email)
  site.contact.address = pick(settings.contactAddress, site.contact.address)
  site.contact.hours = pick(settings.contactHours, site.contact.hours)
  site.whatsapp.number = String(pick(settings.whatsappNumber, site.whatsapp.number)).replace(/\D/g, '')
  site.whatsapp.defaultMessage = pick(settings.whatsappDefaultMessage, site.whatsapp.defaultMessage)
  site.social.facebook = pick(settings.facebook, site.social.facebook)
  site.social.instagram = pick(settings.instagram, site.social.instagram)
  site.social.youtube = pick(settings.youtube, site.social.youtube)
  site.social.tiktok = pick(settings.tiktok, site.social.tiktok)
  site.shipping.freeThreshold = Number(pick(settings.freeShippingThreshold, site.shipping.freeThreshold))
  site.shipping.flatRate = Number(pick(settings.flatShippingRate, site.shipping.flatRate))
  site.shipping.outsideDhakaRate = Number(pick(settings.outsideDhakaRate, site.shipping.outsideDhakaRate || 0))
  site.taxRate = Number(pick(settings.taxRate, site.taxRate))
  site.mapEmbedUrl = pick(settings.mapEmbedUrl, site.mapEmbedUrl)
}

/** Shipping fee for a subtotal and delivery city, using the admin-managed rates. */
export const calculateShippingFee = (subtotal, city = '', settings = {}) => {
  const freeThreshold = Number(settings?.freeShippingThreshold ?? site.shipping.freeThreshold)
  if (Number(subtotal) >= freeThreshold) return 0
  const flatRate = Number(settings?.flatShippingRate ?? site.shipping.flatRate)
  const outsideRate = Number(settings?.outsideDhakaRate ?? site.shipping.outsideDhakaRate ?? 0)
  return city && !/dhaka/i.test(city) && outsideRate > 0 ? outsideRate : flatRate
}

/** Build a wa.me link with an optional custom message. */
export const whatsappLink = (message) => {
  const text = encodeURIComponent(message || site.whatsapp.defaultMessage)
  return `https://wa.me/${site.whatsapp.number}?text=${text}`
}

/** Google Maps embed URL (placeholder, configurable via env). */
export const defaultMapEmbedUrl =
  env.VITE_MAP_EMBED_URL ||
  'https://www.google.com/maps/embed?pb=!1m17!1m12!1m3!1d767.243243677438!2d90.42749523637293!3d23.83123744226286!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m2!1m1!2zMjPCsDQ5JzUyLjkiTiA5MMKwMjUnMzguNiJF!5e0!3m2!1sen!2sbd!4v1796057912325!5m2!1sen!2sbd'

site.mapEmbedUrl = defaultMapEmbedUrl

/** @deprecated use site.mapEmbedUrl so admin changes apply */
export const mapEmbedUrl = defaultMapEmbedUrl

export default site
