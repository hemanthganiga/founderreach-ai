export const contactTypes = new Set([
  'founder_direct',
  'careers',
  'partnership',
  'recruitment_contact',
  'general',
  'press',
  'customer',
  'vendor',
])

const publicationStatuses = new Set(['publicly_listed', 'unavailable'])
const syntaxStatuses = new Set(['not_checked', 'syntax_checked'])
const domainStatuses = new Set(['not_checked', 'domain_mx_checked'])
const mailboxStatuses = new Set(['mailbox_unverified', 'mailbox_verified', 'unavailable'])
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function assertValidContactRows(rows, startupIds) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('FOUNDER_CONTACTS.csv must contain contact records')

  const ids = new Set()
  const companyEmails = new Set()
  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2
    const requiredFields = [
      'contact_id',
      'company_id',
      'email',
      'contact_type',
      'source_url',
      'source_description',
      'discovery_date',
      'last_checked_date',
      'publication_status',
      'syntax_status',
      'domain_status',
      'mailbox_status',
      'founder_direct',
    ]
    for (const field of requiredFields) {
      if (typeof row[field] !== 'string' || !row[field].trim()) {
        throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} is missing ${field}`)
      }
    }

    if (!startupIds.has(row.company_id)) throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} references an unknown company`)
    if (ids.has(row.contact_id)) throw new Error(`Duplicate contact_id in FOUNDER_CONTACTS.csv: ${row.contact_id}`)
    ids.add(row.contact_id)

    const emailKey = `${row.company_id}:${row.email.toLowerCase()}`
    if (companyEmails.has(emailKey)) throw new Error(`Duplicate email for ${row.company_id}: ${row.email}`)
    companyEmails.add(emailKey)

    if (!contactTypes.has(row.contact_type)) throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} has an invalid contact_type`)
    if (!emailPattern.test(row.email)) throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} has invalid email syntax`)
    if (row.syntax_status === 'syntax_checked' && !emailPattern.test(row.email)) {
      throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} claims invalid email syntax was checked`)
    }
    if (!publicationStatuses.has(row.publication_status) ||
      !syntaxStatuses.has(row.syntax_status) ||
      !domainStatuses.has(row.domain_status) ||
      !mailboxStatuses.has(row.mailbox_status)) {
      throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} has an unsupported verification status`)
    }
    if (!['true', 'false'].includes(row.founder_direct)) {
      throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} has an invalid founder_direct value`)
    }
    if (row.founder_direct === 'true' && (row.contact_type !== 'founder_direct' || !row.contact_name?.trim())) {
      throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} has inconsistent founder contact details`)
    }
    if (row.contact_type === 'founder_direct' && row.founder_direct !== 'true') {
      throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} must identify direct founder contacts`)
    }
    if (!['http:', 'https:'].includes(new URL(row.source_url).protocol)) {
      throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} must have an HTTP source URL`)
    }
    if (!isCalendarDate(row.discovery_date) || !isCalendarDate(row.last_checked_date)) {
      throw new Error(`FOUNDER_CONTACTS.csv row ${rowNumber} has an invalid discovery or last-checked date`)
    }
  }
  return rows
}

export function isDraftableContact(row) {
  if (row.founder_direct === 'true') return row.contact_type === 'founder_direct'
  return row.contact_type === 'careers' || row.contact_type === 'partnership'
}
