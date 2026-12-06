import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

dotenv.config()

const app = express()
const port = Number(process.env.PORT || 4174)
const dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(dirname, '../data')
const databaseFile = path.join(dataDir, 'founderreach.json')
const jwtSecret = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'development-only-change-me')

if (!jwtSecret) {
  throw new Error('JWT_SECRET must be set in production')
}

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173']
app.use(cors({ origin: allowedOrigins }))
app.use(express.json({ limit: '2mb' }))
app.use((_request, response, next) => {
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('X-Frame-Options', 'DENY')
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  next()
})

const loginAttempts = new Map()

function loginRateLimit(request, response, next) {
  const key = `${request.ip}:${typeof request.body.email === 'string' ? request.body.email.toLowerCase() : 'unknown'}`
  const now = Date.now()
  const recent = (loginAttempts.get(key) || []).filter((time) => now - time < 15 * 60 * 1000)
  if (recent.length >= 10) return response.status(429).json({ error: 'Too many login attempts. Try again later.' })
  recent.push(now)
  loginAttempts.set(key, recent)
  next()
}

const startupSeed = [
  { id: 1, name: 'Sarvam AI', industry: 'Generative AI', location: 'Bengaluru', stage: 'Series A', website: 'https://www.sarvam.ai', founder: 'Pratyush Kumar', founderRole: 'Co-founder', sourceUrl: 'https://www.sarvam.ai', emailStatus: 'not_provided' },
  { id: 2, name: 'Razorpay', industry: 'Fintech', location: 'Bengaluru', stage: 'Series H', website: 'https://razorpay.com', founder: 'Harshil Mathur', founderRole: 'CEO & Co-founder', sourceUrl: 'https://razorpay.com', emailStatus: 'not_provided' },
  { id: 3, name: 'Groww', industry: 'Fintech', location: 'Bengaluru', stage: 'Series E', website: 'https://groww.in', founder: 'Lalit Keshre', founderRole: 'CEO & Co-founder', sourceUrl: 'https://groww.in', emailStatus: 'not_provided' },
  { id: 4, name: 'Swiggy', industry: 'Consumer Tech', location: 'Bengaluru', stage: 'Public', website: 'https://www.swiggy.com', founder: 'Sriharsha Majety', founderRole: 'MD & CEO', sourceUrl: 'https://www.swiggy.com', emailStatus: 'not_provided' },
  { id: 5, name: 'Fractal', industry: 'Enterprise AI', location: 'Mumbai', stage: 'Private', website: 'https://fractal.ai', founder: 'Srikanth Velamakanni', founderRole: 'Co-founder & CEO', sourceUrl: 'https://fractal.ai', emailStatus: 'not_provided' },
  { id: 6, name: 'Zerodha', industry: 'Fintech', location: 'Bengaluru', stage: 'Bootstrapped', website: 'https://zerodha.com', founder: 'Nithin Kamath', founderRole: 'CEO & Founder', sourceUrl: 'https://zerodha.com', emailStatus: 'not_provided' },
]

function readDatabase() {
  if (!fs.existsSync(databaseFile)) return { startups: startupSeed, profiles: [], drafts: [], outreach: [] }
  return JSON.parse(fs.readFileSync(databaseFile, 'utf8'))
}

function writeDatabase(database) {
  fs.mkdirSync(dataDir, { recursive: true })
  fs.writeFileSync(databaseFile, JSON.stringify(database, null, 2))
}

function getDatabase() {
  const database = readDatabase()
  database.users = database.users || []
  return database
}

function authMiddleware(request, response, next) {
  const authorization = request.headers.authorization || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token) return response.status(401).json({ error: 'Login required' })

  try {
    request.user = jwt.verify(token, jwtSecret)
    next()
  } catch {
    response.status(401).json({ error: 'Invalid or expired session' })
  }
}

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', dataSource: 'local demo dataset' })
})

app.post('/api/auth/register', async (request, response) => {
  const name = typeof request.body.name === 'string' ? request.body.name.trim() : ''
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''

  if (!name) return response.status(400).json({ error: 'Name is required' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response.status(400).json({ error: 'Enter a valid email address' })
  if (password.length < 8) return response.status(400).json({ error: 'Password must be at least 8 characters' })

  const database = getDatabase()
  if (database.users.some((user) => user.email === email)) {
    return response.status(409).json({ error: 'An account with this email already exists' })
  }

  const user = { id: String(Date.now()), name, email, passwordHash: await bcrypt.hash(password, 12), createdAt: new Date().toISOString() }
  database.users.push(user)
  writeDatabase(database)

  const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, jwtSecret, { expiresIn: '7d' })
  response.status(201).json({ token, user: { id: user.id, name: user.name, email: user.email } })
})

app.post('/api/auth/login', loginRateLimit, async (request, response) => {
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  const password = typeof request.body.password === 'string' ? request.body.password : ''
  const database = getDatabase()
  const user = database.users.find((item) => item.email === email)

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return response.status(401).json({ error: 'Invalid email or password' })
  }

  const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, jwtSecret, { expiresIn: '7d' })
  response.json({ token, user: { id: user.id, name: user.name, email: user.email } })
})

app.patch('/api/auth/email', authMiddleware, (request, response) => {
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response.status(400).json({ error: 'Enter a valid email address' })

  const database = getDatabase()
  if (database.users.some((user) => user.email === email && user.id !== request.user.id)) {
    return response.status(409).json({ error: 'This email is already registered' })
  }

  const user = database.users.find((item) => item.id === request.user.id)
  if (!user) return response.status(404).json({ error: 'Account not found' })

  user.email = email
  writeDatabase(database)
  const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, jwtSecret, { expiresIn: '7d' })
  response.json({ token, user: { id: user.id, name: user.name, email: user.email } })
})

app.get('/api/startups', (request, response) => {
  const database = readDatabase()
  const industry = typeof request.query.industry === 'string' ? request.query.industry.toLowerCase() : ''
  const search = typeof request.query.search === 'string' ? request.query.search.toLowerCase() : ''
  const startups = database.startups.filter((startup) =>
    (!industry || startup.industry.toLowerCase().includes(industry)) &&
    (!search || `${startup.name} ${startup.industry} ${startup.location}`.toLowerCase().includes(search)),
  )
  response.json({ items: startups, count: startups.length })
})

app.post('/api/profiles', authMiddleware, (request, response) => {
  const { name, email, skills } = request.body
  if (!name || typeof name !== 'string') return response.status(400).json({ error: 'name is required' })
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response.status(400).json({ error: 'invalid email' })
  const database = readDatabase()
  database.profiles = database.profiles || []
  const profile = { id: String(Date.now()), userId: request.user.id, name: name.trim(), email: email || '', skills: Array.isArray(skills) ? skills : [] }
  database.profiles = database.profiles.filter((item) => item.userId !== request.user.id)
  database.profiles.push(profile)
  writeDatabase(database)
  response.status(201).json(profile)
})

app.get('/api/drafts', authMiddleware, (request, response) => {
  const database = readDatabase()
  response.json({ items: (database.drafts || []).filter((draft) => draft.userId === request.user.id) })
})

app.post('/api/drafts', authMiddleware, (request, response) => {
  const { startupId, content } = request.body
  if (!Number.isInteger(startupId) || typeof content !== 'string') return response.status(400).json({ error: 'startupId and content are required' })
  const database = readDatabase()
  database.drafts = database.drafts || []
  const draft = { id: String(Date.now()), userId: request.user.id, startupId, content, status: 'Draft', updatedAt: new Date().toISOString() }
  database.drafts.push(draft)
  writeDatabase(database)
  response.status(201).json(draft)
})

const distDir = path.resolve(dirname, '../dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get('/{*path}', (_request, response) => response.sendFile(path.join(distDir, 'index.html')))
}

app.listen(port, () => {
  console.log(`FounderReach API listening on http://localhost:${port}`)
})
