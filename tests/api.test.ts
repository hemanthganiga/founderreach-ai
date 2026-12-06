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
