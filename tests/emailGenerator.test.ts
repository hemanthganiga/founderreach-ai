import assert from 'node:assert/strict'
import test from 'node:test'
import { createSelfTestMailtoUrl, generateEmail } from '../src/emailGenerator'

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

test('personalizes a draft only with supplied company and profile facts', () => {
  const draft = generateEmail(startup, profile, 'Professional')

  assert.match(draft, /Dear A Founder/)
  assert.match(draft, /Healthtech AI/)
  assert.match(draft, /Python/)
  assert.match(draft, /Medical image classifier/)
  assert.doesNotMatch(draft, /open role|referral|we spoke/i)
})

test('tone variations change wording while unknown founders remain unclaimed', () => {
  const warm = generateEmail(startup, profile, 'Warm')
  const concise = generateEmail({ ...startup, founders: [] }, profile, 'Concise')

  assert.match(warm, /Hi A Founder/)
  assert.match(concise, /Hello Example Health team/)
  assert.doesNotMatch(concise, /Dear A Founder/)
})

test('test-email URL can only address the supplied account email', () => {
  const url = createSelfTestMailtoUrl('candidate@example.invalid', 'Subject: Test\n\nHello Founder')

  assert.ok(url.startsWith('mailto:candidate%40example.invalid?'))
  assert.doesNotMatch(url, /founder@example/)
  assert.match(url, /body=Hello%20Founder/)
})
