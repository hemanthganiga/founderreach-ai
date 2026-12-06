import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { assertValidContactRows, contactTypes, isDraftableContact } from './contactDirectory.js'

dotenv.config()

const app = express()
const port = Number(process.env.PORT || 4174)
const dirname = path.dirname(fileURLToPath(import.meta.url))
const projectDir = path.resolve(dirname, '..')
const dataDir = path.resolve(process.env.FOUNDERREACH_DATA_DIR || path.resolve(dirname, '../data'))
const databaseFile = path.join(dataDir, 'founderreach.json')
const startupsFile = path.join(projectDir, 'STARTUPS.csv')
const contactsFile = path.join(projectDir, 'FOUNDER_CONTACTS.csv')
const jwtSecret = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'development-only-change-me')

if (!jwtSecret) {
  throw new Error('JWT_SECRET must be set in production')
}

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173']
app.use(cors({ origin: allowedOrigins }))
app.use(express.json({ limit: '2mb' }))
app.use((request, response, next) => {
  if (request.path.startsWith('/api/') &&
    ['POST', 'PUT', 'PATCH'].includes(request.method) &&
    (!request.is('application/json') || !request.body || typeof request.body !== 'object' || Array.isArray(request.body))) {
    return response.status(400).json({ error: 'A JSON object body is required' })
  }
  next()
})
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1)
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
  if (loginAttempts.size > 10000) {
    for (const [attemptKey, timestamps] of loginAttempts) {
      if (!timestamps.some((time) => now - time < 15 * 60 * 1000)) loginAttempts.delete(attemptKey)
    }
  }
  next()
}

function parseCsv(text, sourceName) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
      } else {
        field += character
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true
    } else if (character === ',') {
      row.push(field.trim())
      field = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      row.push(field.trim())
      if (row.some(Boolean)) rows.push(row)
      row = []
      field = ''
    } else {
      field += character
    }
  }

  if (quoted) throw new Error(`${sourceName} contains an unterminated quoted field`)
  if (field.length || row.length) {
    row.push(field.trim())
    if (row.some(Boolean)) rows.push(row)
  }
  if (rows.length < 2) throw new Error(`${sourceName} must contain a header and at least one record`)

  const [headers, ...records] = rows
  return records.map((values, rowIndex) => {
    if (values.length !== headers.length) throw new Error(`${sourceName} row ${rowIndex + 2} has an invalid number of columns`)
    return Object.fromEntries(headers.map((header, index) => [header, values[index]]))
  })
}

function readStartupCsv() {
  const rows = parseCsv(fs.readFileSync(startupsFile, 'utf8'), 'STARTUPS.csv')
  const ids = new Set()
  return rows.map((row) => {
    if (!row.startup_id || !row.startup_name || !row.website || !row.industry || !row.source_url) {
      throw new Error(`Startup record "${row.startup_id || 'unknown'}" is missing required source fields`)
    }
    if (ids.has(row.startup_id)) throw new Error(`Duplicate startup_id in STARTUPS.csv: ${row.startup_id}`)
    ids.add(row.startup_id)

    const founders = (row.founder_name || '').split(';').map((name) => name.trim()).filter(Boolean)
    const roles = (row.founder_role || '').split(';').map((role) => role.trim())
    const linkedinUrls = (row.founder_linkedin_url || '').split(';').map((url) => url.trim())
    return {
      id: row.startup_id,
      name: row.startup_name,
      website: row.website,
      industry: row.industry,
      location: row.headquarters,
      foundedYear: row.founded_year,
      stage: row.company_stage,
      description: row.description,
      careersPage: row.careers_page,
      founders: founders.map((name, index) => ({
        name,
        role: roles[index] || '',
        linkedinUrl: linkedinUrls[index] || '',
      })),
      founder: founders[0] || '',
      founderRole: roles[0] || '',
      sourceUrl: row.source_url,
      founderSourceUrl: row.founder_source_url,
      founderLinkedinUrl: linkedinUrls[0] || '',
      publicBusinessEmail: row.public_business_email,
      contactStatus: row.contact_status || 'not_checked',
      emailVerificationStatus: row.email_verification_status || 'unknown',
      emailSourceUrl: row.email_source_url,
      lastCheckedDate: row.last_checked_date,
      demoData: row.demo_data === 'true',
    }
  })
}

function readRawContactRows() {
  const rows = parseCsv(fs.readFileSync(contactsFile, 'utf8'), 'FOUNDER_CONTACTS.csv')
  const startups = new Map(readStartupCsv().map((startup) => [startup.id, startup]))
  assertValidContactRows(rows, new Set(startups.keys()))
  return rows
}

function readContactRows() {
  const rows = readRawContactRows()
  const startups = new Map(readStartupCsv().map((startup) => [startup.id, startup]))
  return rows.map((row) => {
    const startup = startups.get(row.company_id)
    if (!startup) throw new Error(`FOUNDER_CONTACTS.csv references unknown company: ${row.company_id}`)
    return {
      contactId: row.contact_id,
      companyId: row.company_id,
      companyName: startup.name,
      companyWebsite: startup.website,
      careersPage: startup.careersPage,
      contactName: row.contact_name,
      email: row.email,
      contactType: row.contact_type,
      sourceUrl: row.source_url,
      sourceDescription: row.source_description,
      discoveryDate: row.discovery_date,
      lastCheckedDate: row.last_checked_date,
      publicationStatus: row.publication_status,
      syntaxStatus: row.syntax_status,
      domainStatus: row.domain_status,
      mailboxStatus: row.mailbox_status,
      founderDirect: row.founder_direct === 'true',
      notes: row.notes,
    }
  })
}

function readDatabase() {
  if (!fs.existsSync(databaseFile)) return { profiles: [], drafts: [], outreach: [], users: [] }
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
  response.json({ status: 'ok', dataSource: 'STARTUPS.csv', startupCount: readStartupCsv().length })
})

app.post('/api/auth/register', loginRateLimit, async (request, response) => {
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
  const industry = typeof request.query.industry === 'string' ? request.query.industry.toLowerCase() : ''
  const search = typeof request.query.search === 'string' ? request.query.search.toLowerCase() : ''
  const startups = readStartupCsv().filter((startup) =>
    (!industry || startup.industry.toLowerCase().includes(industry)) &&
    (!search || `${startup.name} ${startup.industry} ${startup.location} ${startup.description} ${startup.founders.map((founder) => founder.name).join(' ')}`.toLowerCase().includes(search)),
  )
  response.json({ items: startups, count: startups.length })
})

app.get('/api/contacts', (request, response) => {
  const contactType = typeof request.query.contactType === 'string' ? request.query.contactType : ''
  const founderDirect = typeof request.query.founderDirect === 'string' ? request.query.founderDirect : ''
  const search = typeof request.query.search === 'string' ? request.query.search.toLowerCase() : ''
  if (contactType && !contactTypes.has(contactType)) return response.status(400).json({ error: 'Invalid contactType filter' })
  if (founderDirect && !['true', 'false'].includes(founderDirect)) {
    return response.status(400).json({ error: 'founderDirect must be true or false' })
  }

  const items = readContactRows().filter((contact) =>
    (!contactType || contact.contactType === contactType) &&
    (!founderDirect || contact.founderDirect === (founderDirect === 'true')) &&
    (!search || `${contact.companyName} ${contact.contactName} ${contact.email} ${contact.contactType}`.toLowerCase().includes(search)),
  )
  response.json({ items, count: items.length })
})

app.get('/api/profiles', authMiddleware, (request, response) => {
  const database = readDatabase()
  database.profiles = database.profiles || []
  const profile = database.profiles.find((item) => item.userId === request.user.id) || null
  response.json({ profile })
})

app.post('/api/profiles', authMiddleware, (request, response) => {
  const fields = ['name', 'contactEmail', 'phone', 'education', 'college', 'graduationYear', 'experience']
  for (const field of fields) {
    if (request.body[field] !== undefined && typeof request.body[field] !== 'string') {
      return response.status(400).json({ error: `${field} must be a string` })
    }
    if (typeof request.body[field] === 'string' && request.body[field].length > 5000) {
      return response.status(400).json({ error: `${field} is too long` })
    }
  }
  if (!request.body.name?.trim()) return response.status(400).json({ error: 'name is required' })
  if (request.body.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.body.contactEmail)) {
    return response.status(400).json({ error: 'contactEmail is invalid' })
  }

  const listFields = ['previousCompanies', 'jobTitles', 'skills', 'projects', 'interests', 'preferredRoles', 'locations']
  for (const field of listFields) {
    if (request.body[field] !== undefined &&
      (!Array.isArray(request.body[field]) || request.body[field].some((item) => typeof item !== 'string' || item.length > 500))) {
      return response.status(400).json({ error: `${field} must be a list of strings` })
    }
  }
  if (request.body.provenance !== undefined &&
    (!request.body.provenance || typeof request.body.provenance !== 'object' || Array.isArray(request.body.provenance))) {
    return response.status(400).json({ error: 'provenance must be an object' })
  }

  const database = readDatabase()
  database.profiles = database.profiles || []
  const previous = database.profiles.find((item) => item.userId === request.user.id)
  const profile = {
    ...Object.fromEntries(fields.map((field) => [field, typeof request.body[field] === 'string' ? request.body[field].trim() : ''])),
    ...Object.fromEntries(listFields.map((field) => [field, Array.isArray(request.body[field]) ? request.body[field].map((item) => item.trim()).filter(Boolean) : []])),
    provenance: request.body.provenance || {},
    id: previous?.id || String(Date.now()),
    userId: request.user.id,
    updatedAt: new Date().toISOString(),
  }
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
  const contactId = request.body.contactId === undefined ? '' : request.body.contactId
  if (typeof startupId !== 'string' || typeof content !== 'string' || !content.trim() || typeof contactId !== 'string') {
    return response.status(400).json({ error: 'startupId and non-empty content are required' })
  }
  if (content.length > 10000) return response.status(400).json({ error: 'Draft content is too long' })
  if (!readStartupCsv().some((startup) => startup.id === startupId)) return response.status(404).json({ error: 'Startup not found' })
  if (contactId) {
    const contact = readRawContactRows().find((item) => item.contact_id === contactId)
    if (!contact) return response.status(404).json({ error: 'Contact not found' })
    if (contact.company_id !== startupId) return response.status(400).json({ error: 'Contact does not belong to this startup' })
    if (!isDraftableContact(contact)) return response.status(400).json({ error: 'This contact type cannot be used for a draft' })
  }

  const database = readDatabase()
  database.drafts = database.drafts || []
  const previous = database.drafts.find((item) =>
    item.userId === request.user.id && item.startupId === startupId && (item.contactId || '') === contactId)
  const draft = { id: previous?.id || String(Date.now()), userId: request.user.id, startupId, contactId, content: content.trim(), status: 'Draft', updatedAt: new Date().toISOString() }
  database.drafts = database.drafts.filter((item) =>
    !(item.userId === request.user.id && item.startupId === startupId && (item.contactId || '') === contactId))
  database.drafts.push(draft)

  database.outreach = database.outreach || []
  const record = database.outreach.find((item) => item.userId === request.user.id && item.startupId === startupId)
  if (record) {
    if (record.status === 'Saved' || record.status === 'Recommended') record.status = 'Draft'
    record.updatedAt = new Date().toISOString()
  } else {
    database.outreach.push({ id: String(Date.now()), userId: request.user.id, startupId, status: 'Draft', nextFollowUpAt: '', updatedAt: new Date().toISOString() })
  }
  writeDatabase(database)
  response.status(201).json(draft)
})

const outreachStatuses = new Set(['Recommended', 'Saved', 'Draft', 'Test sent', 'Contacted', 'Follow-up due', 'Replied', 'Rejected', 'Archived'])

function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

app.get('/api/outreach', authMiddleware, (request, response) => {
  const database = readDatabase()
  const startups = new Map(readStartupCsv().map((startup) => [startup.id, startup]))
  const items = (database.outreach || [])
    .filter((record) => record.userId === request.user.id && startups.has(record.startupId))
    .map((record) => ({ ...record, startup: startups.get(record.startupId) }))
  response.json({ items })
})

app.put('/api/outreach/:startupId', authMiddleware, (request, response) => {
  const { startupId } = request.params
  const { status } = request.body
  if (!readStartupCsv().some((startup) => startup.id === startupId)) return response.status(404).json({ error: 'Startup not found' })
  if (typeof status !== 'string' || !outreachStatuses.has(status)) return response.status(400).json({ error: 'Invalid outreach status' })
  const hasFollowUpDate = Object.hasOwn(request.body, 'nextFollowUpAt')
  const requestedFollowUpDate = request.body.nextFollowUpAt
  if (hasFollowUpDate && requestedFollowUpDate !== '' && requestedFollowUpDate !== null && !isCalendarDate(requestedFollowUpDate)) {
    return response.status(400).json({ error: 'nextFollowUpAt must be a valid YYYY-MM-DD date or empty' })
  }

  const database = readDatabase()
  database.outreach = database.outreach || []
  const previous = database.outreach.find((item) => item.userId === request.user.id && item.startupId === startupId)
  const nextFollowUpAt = hasFollowUpDate
    ? requestedFollowUpDate || ''
    : previous?.nextFollowUpAt || ''
  const record = { id: previous?.id || String(Date.now()), userId: request.user.id, startupId, status, nextFollowUpAt, updatedAt: new Date().toISOString() }
  database.outreach = database.outreach.filter((item) => !(item.userId === request.user.id && item.startupId === startupId))
  database.outreach.push(record)
  writeDatabase(database)
  response.json(record)
})

app.delete('/api/outreach/:startupId', authMiddleware, (request, response) => {
  const database = readDatabase()
  database.outreach = database.outreach || []
  database.outreach = database.outreach.filter((item) => !(item.userId === request.user.id && item.startupId === request.params.startupId))
  writeDatabase(database)
  response.status(204).end()
})

const distDir = path.resolve(dirname, '../dist')
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get('/{*path}', (_request, response) => response.sendFile(path.join(distDir, 'index.html')))
}

app.use((error, _request, response, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ error: 'Invalid JSON body' })
  }
  next(error)
})

app.listen(port, () => {
  console.log(`FounderReach API listening on http://localhost:${port}`)
})
