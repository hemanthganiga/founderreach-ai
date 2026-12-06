import assert from 'node:assert/strict'
import test from 'node:test'
import { assertValidContactRows } from '../server/contactDirectory.js'

const contact = {
  contact_id: 'skyroot-pawan',
  company_id: 'skyroot',
  contact_name: 'Pawan Kumar Chandana',
  email: 'pawan@skyroot.in',
  contact_type: 'founder_direct',
  source_url: 'https://example.com/source',
  source_description: 'Public company profile',
  discovery_date: '2026-12-06',
  last_checked_date: '2026-12-06',
  publication_status: 'publicly_listed',
  syntax_status: 'syntax_checked',
  domain_status: 'not_checked',
  mailbox_status: 'mailbox_unverified',
  founder_direct: 'true',
  notes: '',
}

test('accepts a source-backed contact and rejects duplicate email aliases for the same company', () => {
  assert.equal(assertValidContactRows([contact], new Set(['skyroot'])).length, 1)

  const duplicate = { ...contact, contact_id: 'another-id', email: 'PAWAN@SKYROOT.IN' }
  assert.throws(
    () => assertValidContactRows([contact, duplicate], new Set(['skyroot'])),
    /Duplicate email for skyroot/,
  )
})

test('rejects a department contact marked as founder-direct', () => {
  assert.throws(
    () => assertValidContactRows([{ ...contact, contact_type: 'careers' }], new Set(['skyroot'])),
    /inconsistent founder contact details/,
  )
})
