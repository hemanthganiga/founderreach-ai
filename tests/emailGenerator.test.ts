import assert from 'node:assert/strict'
import test from 'node:test'
import { createSelfTestMailtoUrl, generateContactEmail, generateEmail } from '../src/emailGenerator'
import { getContactDraftPurpose, type PublicContact } from '../src/contactDirectory'

const startup = {
  name: 'Example Health',
  industry: 'Healthtech AI',
  founders: [{ name: 'A Founder' }],
}

const profile = {
  name: 'Asha Rao',
  skills: ['Python'],
  projects: ['Medical image classifier'],
  experience: '',
  preferredRoles: ['Software Engineer'],
}

const makeContact = (overrides: Partial<PublicContact> = {}): PublicContact => ({
  contactId: 'contact',
  companyId: 'skyroot',
  companyName: 'Skyroot Aerospace',
  companyWebsite: 'https://www.skyroot.in',
  careersPage: '',
  contactName: '',
  email: 'contact@example.invalid',
  contactType: 'careers',
  sourceUrl: 'https://example.com/source',
  sourceDescription: 'Public listing',
  discoveryDate: '2026-12-06',
  lastCheckedDate: '2026-12-06',
  publicationStatus: 'publicly_listed',
  syntaxStatus: 'syntax_checked',
  domainStatus: 'not_checked',
  mailboxStatus: 'mailbox_unverified',
  founderDirect: false,
  notes: '',
  ...overrides,
})

test('personalizes a draft only with supplied company and profile facts', () => {
  const draft = generateEmail(startup, profile, 'Professional')

  assert.match(draft, /Dear Example Health team/)
  assert.match(draft, /Healthtech AI/)
  assert.match(draft, /Python/)
  assert.match(draft, /Medical image classifier/)
  assert.doesNotMatch(draft, /open role|referral|we spoke/i)
})

test('tone variations change wording while unknown founders remain unclaimed', () => {
  const warm = generateEmail(startup, profile, 'Warm')
  const concise = generateEmail({ ...startup, founders: [] }, profile, 'Concise')

  assert.match(warm, /Hi Example Health team/)
  assert.match(concise, /Hello Example Health team/)
  assert.doesNotMatch(concise, /A Founder/)
})

test('routes founder, careers, and partnership contacts to only their appropriate draft templates', () => {
  const company = { name: 'Skyroot Aerospace', industry: 'Space Tech' }
  const founder = generateContactEmail(makeContact({
    contactName: 'Pawan Kumar Chandana',
    contactType: 'founder_direct',
    founderDirect: true,
    email: 'pawan@skyroot.in',
  }), company, profile, 'Professional')
  const careers = generateContactEmail(makeContact({ companyId: 'qure-ai', companyName: 'Qure.ai', email: 'careers@qure.ai' }), {
    name: 'Qure.ai',
    industry: 'Healthtech AI',
  }, profile, 'Warm')
  const partnership = generateContactEmail(makeContact({
    contactType: 'partnership',
    email: 'partner@qure.ai',
  }), { name: 'Qure.ai', industry: 'Healthtech AI' }, profile, 'Concise')

  assert.match(founder, /Dear Pawan Kumar Chandana/)
  assert.match(founder, /Exploring opportunities with Skyroot Aerospace/)
  assert.match(careers, /Career opportunities at Qure\.ai/)
  assert.match(careers, /Qure\.ai hiring team/)
  assert.doesNotMatch(careers, /Pawan Kumar Chandana/)
  assert.match(partnership, /Partnership inquiry for Qure\.ai/)
  assert.doesNotMatch(partnership, /application process/i)
})

test('does not route recruitment, general, press, customer, or vendor contacts to draft templates', () => {
  const restrictedTypes: PublicContact['contactType'][] = ['recruitment_contact', 'general', 'press', 'customer', 'vendor']
  for (const contactType of restrictedTypes) {
    const restrictedContact = makeContact({
      contactType,
      founderDirect: false,
    })
    assert.equal(getContactDraftPurpose(restrictedContact), null)
    assert.throws(
      () => generateContactEmail(restrictedContact, { name: 'Example Health', industry: 'Healthtech AI' }, profile, 'Professional'),
      /not eligible for an email draft/,
      contactType,
    )
  }
})

test('test-email URL can only address the supplied account email', () => {
  const url = createSelfTestMailtoUrl('candidate@example.invalid', 'Subject: Test\n\nHello Founder')

  assert.ok(url.startsWith('mailto:candidate%40example.invalid?'))
  assert.doesNotMatch(url, /founder@example/)
  assert.match(url, /body=Hello%20Founder/)
})
