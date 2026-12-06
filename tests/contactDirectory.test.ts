import assert from 'node:assert/strict'
import test from 'node:test'
import { contactTypeLabel, filterContacts, getContactDraftPurpose, type PublicContact } from '../src/contactDirectory'

const contact = (overrides: Partial<PublicContact> = {}): PublicContact => ({
  contactId: 'contact-1',
  companyId: 'skyroot',
  companyName: 'Skyroot Aerospace',
  companyWebsite: 'https://www.skyroot.in',
  careersPage: '',
  contactName: 'Pawan Kumar Chandana',
  email: 'pawan@skyroot.in',
  contactType: 'founder_direct',
  sourceUrl: 'https://example.com/source',
  sourceDescription: 'Public company profile',
  discoveryDate: '2026-12-06',
  lastCheckedDate: '2026-12-06',
  publicationStatus: 'publicly_listed',
  syntaxStatus: 'syntax_checked',
  domainStatus: 'not_checked',
  mailboxStatus: 'mailbox_unverified',
  founderDirect: true,
  notes: '',
  ...overrides,
})

test('classifies founder-direct and company department contacts separately', () => {
  const founder = contact()
  const careers = contact({
    contactType: 'careers',
    contactName: '',
    email: 'careers@qure.ai',
    founderDirect: false,
  })

  assert.equal(contactTypeLabel(founder.contactType), 'Founder direct')
  assert.equal(getContactDraftPurpose(founder), 'founder_outreach')
  assert.equal(getContactDraftPurpose(careers), 'job_application')
  assert.equal(getContactDraftPurpose({ contactType: 'press', founderDirect: false }), null)
  assert.equal(getContactDraftPurpose({ contactType: 'founder_direct', founderDirect: false }), null)
})

test('filters contacts by type and case-insensitive company, contact, or email text', () => {
  const contacts = [
    contact(),
    contact({
      contactId: 'qure-careers',
      companyId: 'qure-ai',
      companyName: 'Qure.ai',
      contactName: '',
      email: 'careers@qure.ai',
      contactType: 'careers',
      founderDirect: false,
    }),
    contact({
      contactId: 'qure-partner',
      companyId: 'qure-ai',
      companyName: 'Qure.ai',
      contactName: '',
      email: 'partner@qure.ai',
      contactType: 'partnership',
      founderDirect: false,
    }),
  ]

  assert.deepEqual(filterContacts(contacts, 'careers', ''), [contacts[1]])
  assert.deepEqual(filterContacts(contacts, 'all', 'PARTNER@QURE'), [contacts[2]])
  assert.deepEqual(filterContacts(contacts, 'founder_direct', 'qure'), [])
})
