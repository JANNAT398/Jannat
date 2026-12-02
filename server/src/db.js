import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

const here = dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.DATA_DIR || join(here, '..', 'data')
const DB_FILE = join(DATA_DIR, 'db.json')
const SEED_FILE = join(here, '..', 'data', 'seed.json')
const DEMO_CUSTOMER_PASSWORD = 'Customer@123'

export const hashPassword = (password) => {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(String(password), salt, 64).toString('hex')}`
}

export const verifyPassword = (password, stored = '') => {
  const [salt, hash] = String(stored).split(':')
  if (!salt || !hash) return false
  const candidate = scryptSync(String(password), salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return expected.length === candidate.length && timingSafeEqual(candidate, expected)
}

const buildInitialDb = () => {
  const seed = JSON.parse(readFileSync(SEED_FILE, 'utf8'))
  const credentials = {}
  ;(seed.customers || []).forEach((c) => {
    if (c.email) credentials[c.email.toLowerCase()] = hashPassword(DEMO_CUSTOMER_PASSWORD)
  })
  return { ...seed, messages: seed.messages || [], credentials }
}

let db = null

export const loadDb = ({ reset = false } = {}) => {
  mkdirSync(DATA_DIR, { recursive: true })
  if (reset || !existsSync(DB_FILE)) {
    db = buildInitialDb()
    saveDb()
  } else {
    db = JSON.parse(readFileSync(DB_FILE, 'utf8'))
    const seed = buildInitialDb()
    Object.keys(seed).forEach((key) => {
      if (db[key] === undefined) db[key] = seed[key]
    })
  }
  return db
}

export const getDb = () => db || loadDb()

export const saveDb = () => {
  const tmp = `${DB_FILE}.tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_FILE)
}
