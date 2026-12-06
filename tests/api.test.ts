import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

async function unusedPort() {
  const probe = createServer()
  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', resolve)
  })
  const address = probe.address()
  if (!address || typeof address === 'string') throw new Error('Unable to allocate an API test port')
  await new Promise<void>((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()))
  return address.port
}

async function waitForHealth(url: string, process: ReturnType<typeof spawn>) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (process.exitCode !== null) throw new Error(`API process exited with ${process.exitCode}`)
    try {
      const response = await fetch(`${url}/api/health`)
      if (response.ok) return
    } catch {
      await delay(100)
      continue
    }
    await delay(100)
  }
  throw new Error('API did not start in time')
}

test('authenticated profile, draft, follow-up, and outreach data stays account-scoped', { timeout: 30_000 }, async () => {
  const dataDirectory = await mkdtemp(path.join(tmpdir(), 'founderreach-api-test-'))
  const port = await unusedPort()
  const baseUrl = `http://127.0.0.1:${port}`
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: projectDirectory,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      JWT_SECRET: 'test-only-secret-that-is-never-committed',
      FOUNDERREACH_DATA_DIR: dataDirectory,
    },
    stdio: 'ignore',
  })

  try {
    await waitForHealth(baseUrl, server)
    const unauthenticated = await fetch(`${baseUrl}/api/profiles`)
    assert.equal(unauthenticated.status, 401)

    const publicContactsResponse = await fetch(`${baseUrl}/api/contacts`)
    assert.equal(publicContactsResponse.status, 200)
    const publicContacts = await publicContactsResponse.json() as { count: number; items: {
      contactId: string
      companyId: string
      email: string
      contactType: string
      sourceUrl: string
      publicationStatus: string
      domainStatus: string
      mailboxStatus: string
      founderDirect: boolean
    }[] }
    assert.equal(publicContacts.count, 12)
    assert.equal(publicContacts.items.filter((contact) => contact.founderDirect).length, 1)
    assert.equal(new Set(publicContacts.items.map((contact) => `${contact.companyId}:${contact.email.toLowerCase()}`)).size, 12)
    assert.ok(publicContacts.items.every((contact) =>
      contact.publicationStatus === 'publicly_listed' &&
      contact.domainStatus === 'not_checked' &&
      contact.mailboxStatus === 'mailbox_unverified'))
    const founderContact = publicContacts.items.find((contact) => contact.contactId === 'skyroot-pawan')
    assert.equal(founderContact?.email, 'pawan@skyroot.in')
    assert.equal(founderContact?.sourceUrl.startsWith('https://www.inspace.gov.in/'), true)
    const qureCareers = publicContacts.items.find((contact) => contact.contactId === 'qure-careers')
    assert.equal(qureCareers?.sourceUrl, 'https://www.qure.ai/about-us')
    assert.equal(qureCareers?.founderDirect, false)

    const careerContactsResponse = await fetch(`${baseUrl}/api/contacts?contactType=careers`)
    const careerContacts = await careerContactsResponse.json() as { count: number; items: { founderDirect: boolean }[] }
    assert.equal(careerContacts.count, 5)
    assert.ok(careerContacts.items.every((contact) => !contact.founderDirect))
    const contactTypeCounts: [string, number][] = [
      ['founder_direct', 1],
      ['careers', 5],
      ['partnership', 1],
      ['recruitment_contact', 1],
      ['general', 1],
      ['press', 1],
      ['customer', 1],
      ['vendor', 1],
    ]
    for (const [contactType, count] of contactTypeCounts) {
      const response = await fetch(`${baseUrl}/api/contacts?contactType=${contactType}`)
      const filtered = await response.json() as { count: number }
      assert.equal(filtered.count, count, `unexpected count for ${contactType}`)
    }
    const founderFilterResponse = await fetch(`${baseUrl}/api/contacts?founderDirect=true`)
    const founderFilter = await founderFilterResponse.json() as { count: number; items: { contactId: string }[] }
    assert.deepEqual(founderFilter.items.map((contact) => contact.contactId), ['skyroot-pawan'])
    assert.equal(founderFilter.count, 1)
    const pixxelSearchResponse = await fetch(`${baseUrl}/api/contacts?search=pixxel`)
    const pixxelSearch = await pixxelSearchResponse.json() as { count: number; items: { email: string }[] }
    assert.equal(pixxelSearch.count, 2)
    assert.deepEqual(new Set(pixxelSearch.items.map((contact) => contact.email)), new Set(['join@pixxel.space', 'join@pixxel.co.in']))
    assert.equal((await fetch(`${baseUrl}/api/contacts?contactType=unrecognized`)).status, 400)
    assert.equal((await fetch(`${baseUrl}/api/contacts?founderDirect=yes`)).status, 400)

    const register = async (name: string, email: string) => {
      const response = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password: 'TestPass123!' }),
      })
      assert.equal(response.status, 201)
      return await response.json() as { token: string }
    }
    const accountA = await register('Test One', 'one@example.invalid')
    const headersA = { Authorization: `Bearer ${accountA.token}`, 'Content-Type': 'application/json' }

    const profileResponse = await fetch(`${baseUrl}/api/profiles`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ name: 'Test One', skills: ['Python'] }),
    })
    assert.equal(profileResponse.status, 201)
    const invalidJson = await fetch(`${baseUrl}/api/profiles`, {
      method: 'POST',
      headers: headersA,
      body: '{',
    })
    assert.equal(invalidJson.status, 400)

    const draftResponse = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ startupId: 'skyroot', content: 'Reviewed test draft' }),
    })
    assert.equal(draftResponse.status, 201)
    const founderDraftResponse = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ startupId: 'skyroot', contactId: 'skyroot-pawan', content: 'Founder-specific draft' }),
    })
    assert.equal(founderDraftResponse.status, 201)
    const founderDraft = await founderDraftResponse.json() as { contactId: string }
    assert.equal(founderDraft.contactId, 'skyroot-pawan')
    const careerDraftResponse = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ startupId: 'qure-ai', contactId: 'qure-careers', content: 'Careers draft' }),
    })
    assert.equal(careerDraftResponse.status, 201)
    const partnershipDraftResponse = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ startupId: 'qure-ai', contactId: 'qure-partner', content: 'Partnership draft' }),
    })
    assert.equal(partnershipDraftResponse.status, 201)
    const pressDraftResponse = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ startupId: 'sarvam-ai', contactId: 'sarvam-press', content: 'Should be rejected' }),
    })
    assert.equal(pressDraftResponse.status, 400)
    const recruitmentDraftResponse = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ startupId: 'atlan', contactId: 'atlan-recruitment', content: 'Should be rejected' }),
    })
    assert.equal(recruitmentDraftResponse.status, 400)
    const mismatchedDraftResponse = await fetch(`${baseUrl}/api/drafts`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({ startupId: 'qure-ai', contactId: 'skyroot-pawan', content: 'Should be rejected' }),
    })
    assert.equal(mismatchedDraftResponse.status, 400)
    const accountADrafts = await fetch(`${baseUrl}/api/drafts`, { headers: headersA }).then((response) => response.json()) as {
      items: { startupId: string; contactId?: string; content: string }[]
    }
    assert.equal(accountADrafts.items.length, 4)
    assert.ok(accountADrafts.items.some((draft) => draft.startupId === 'skyroot' && !draft.contactId))
    assert.ok(accountADrafts.items.some((draft) => draft.startupId === 'skyroot' && draft.contactId === 'skyroot-pawan'))

    const followUpResponse = await fetch(`${baseUrl}/api/outreach/skyroot`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({ status: 'Follow-up due', nextFollowUpAt: '2026-12-10' }),
    })
    assert.equal(followUpResponse.status, 200)

    const statusResponse = await fetch(`${baseUrl}/api/outreach/skyroot`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({ status: 'Contacted' }),
    })
    const savedOutreach = await statusResponse.json() as { status: string; nextFollowUpAt: string }
    assert.equal(savedOutreach.status, 'Contacted')
    assert.equal(savedOutreach.nextFollowUpAt, '2026-12-10')

    const invalidDate = await fetch(`${baseUrl}/api/outreach/skyroot`, {
      method: 'PUT',
      headers: headersA,
      body: JSON.stringify({ status: 'Contacted', nextFollowUpAt: '2026-02-31' }),
    })
    assert.equal(invalidDate.status, 400)

    const accountB = await register('Test Two', 'two@example.invalid')
    const headersB = { Authorization: `Bearer ${accountB.token}` }
    const [profileB, draftsB, outreachB] = await Promise.all([
      fetch(`${baseUrl}/api/profiles`, { headers: headersB }).then((response) => response.json()),
      fetch(`${baseUrl}/api/drafts`, { headers: headersB }).then((response) => response.json()),
      fetch(`${baseUrl}/api/outreach`, { headers: headersB }).then((response) => response.json()),
    ])
    assert.equal(profileB.profile, null)
    assert.deepEqual(draftsB.items, [])
    assert.deepEqual(outreachB.items, [])
  } finally {
    server.kill()
    await Promise.race([once(server, 'exit'), delay(3000)])
    await rm(dataDirectory, { recursive: true, force: true })
  }
})
