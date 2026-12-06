import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const screenshotDirectory = path.join(projectDirectory, 'public', 'screenshots')

async function unusedPort() {
  const probe = createServer()
  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', resolve)
  })
  const address = probe.address()
  if (!address || typeof address === 'string') throw new Error('Unable to allocate a browser test port')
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
  throw new Error('Application did not start in time')
}

async function writeResumePdf(filePath: string) {
  const stream = [
    'BT',
    '/F1 12 Tf',
    '72 740 Td',
    '(Asha Rao) Tj',
    '0 -18 Td',
    '(asha@example.invalid) Tj',
    '0 -18 Td',
    '(+91 9876543210) Tj',
    '0 -18 Td',
    '(Skills) Tj',
    '0 -18 Td',
    '(space, Python) Tj',
    '0 -18 Td',
    '(Projects) Tj',
    '0 -18 Td',
    '(Satellite visualisation dashboard) Tj',
    '0 -18 Td',
    '(Interests) Tj',
    '0 -18 Td',
    '(Space technology) Tj',
    '0 -18 Td',
    '(Preferred roles: Space Engineer) Tj',
    'ET',
    '',
  ].join('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf))
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  }
  const xrefOffset = Buffer.byteLength(pdf)
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  await writeFile(filePath, pdf, 'ascii')
}

async function main() {
  const dataDirectory = await mkdtemp(path.join(tmpdir(), 'founderreach-browser-test-'))
  const resumePath = path.join(dataDirectory, 'sample-resume.pdf')
  const port = await unusedPort()
  const baseUrl = `http://127.0.0.1:${port}`
  const backendLogs: string[] = []
  const server = spawn(process.execPath, ['server/index.js'], {
    cwd: projectDirectory,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      JWT_SECRET: 'browser-test-only-secret',
      FOUNDERREACH_DATA_DIR: dataDirectory,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  server.stdout?.on('data', (chunk: Buffer) => backendLogs.push(chunk.toString()))
  server.stderr?.on('data', (chunk: Buffer) => backendLogs.push(chunk.toString()))

  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined
  const browserErrors: string[] = []
  try {
    await waitForHealth(baseUrl, server)
    await mkdir(screenshotDirectory, { recursive: true })
    await writeResumePdf(resumePath)
    browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseUrl })
    const page = await context.newPage()
    page.on('pageerror', (error) => browserErrors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') browserErrors.push(message.text())
    })

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.locator('.auth-tabs').getByRole('button', { name: 'Create account' }).click()
    await page.getByLabel('Full name').fill('Asha Rao')
    await page.getByLabel('Email address').fill('asha@example.invalid')
    await page.getByLabel('Password').fill('TestPass123!')
    await page.locator('.auth-form').getByRole('button', { name: 'Create account' }).click()
    await page.getByRole('heading', { name: 'Welcome, Asha' }).waitFor()
    await page.screenshot({ path: path.join(screenshotDirectory, 'dashboard.png'), fullPage: true })

    await page.getByRole('button', { name: 'Profile', exact: true }).click()
    await page.locator('input[type="file"]').setInputFiles(resumePath)
    await page.getByText('Read 1 page. Review every suggested value before saving.').waitFor()
    const skillsField = page.getByRole('textbox', { name: /Technical skills/ })
    assert.match(await skillsField.inputValue(), /space/)
    await page.getByRole('button', { name: 'Save changes' }).click()
    await page.getByText('Profile saved to your authenticated account.').waitFor()

    await page.getByRole('button', { name: 'Email Discovery', exact: true }).click()
    await page.getByRole('heading', { name: 'Publicly listed contacts' }).waitFor()
    assert.equal(await page.locator('.contact-card').count(), 12)
    const contactFilterOptions = await page.getByLabel('Filter contacts by type').locator('option').allTextContents()
    for (const label of ['Founder direct', 'Careers', 'Partnership', 'General', 'Press', 'Customer', 'Vendor']) {
      assert.ok(contactFilterOptions.includes(label), `missing contact filter ${label}`)
    }
    await page.screenshot({ path: path.join(screenshotDirectory, 'email-discovery.png'), fullPage: true })
    await page.getByLabel('Filter contacts by type').selectOption({ label: 'Careers' })
    assert.equal(await page.locator('.contact-card').count(), 5)
    const qureCareersCard = page.locator('.contact-card').filter({ hasText: 'careers@qure.ai' })
    await qureCareersCard.waitFor()
    assert.match(await qureCareersCard.innerText(), /Company department/)
    assert.doesNotMatch(await qureCareersCard.innerText(), /Founder direct/)
    await qureCareersCard.getByRole('button', { name: 'Copy email careers@qure.ai' }).click()
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'careers@qure.ai')
    const careerDraftSaved = page.waitForResponse((response) =>
      response.url().endsWith('/api/drafts') && response.request().method() === 'POST' && response.ok())
    await qureCareersCard.getByRole('button', { name: 'Draft job application' }).click()
    await page.getByRole('heading', { name: 'Review and edit draft' }).waitFor()
    const routedDraftField = page.getByRole('textbox', { name: 'Editable email draft' })
    assert.match(await routedDraftField.inputValue(), /Career opportunities at Qure\.ai/)
    assert.match(await routedDraftField.inputValue(), /Qure\.ai hiring team/)
    assert.doesNotMatch(await routedDraftField.inputValue(), /Pawan Kumar Chandana/)
    await page.getByRole('button', { name: 'Save draft' }).click()
    assert.equal((await careerDraftSaved).status(), 201)
    await page.getByText('Draft saved to your authenticated account.').waitFor()

    await page.getByRole('button', { name: 'Email Discovery', exact: true }).click()
    await page.getByLabel('Filter contacts by type').selectOption({ label: 'Partnership' })
    assert.equal(await page.locator('.contact-card').count(), 1)
    const qurePartnershipCard = page.locator('.contact-card').filter({ hasText: 'partner@qure.ai' })
    await qurePartnershipCard.getByRole('button', { name: 'Draft partnership email' }).click()
    await page.getByRole('heading', { name: 'Review and edit draft' }).waitFor()
    assert.match(await page.getByRole('textbox', { name: 'Editable email draft' }).inputValue(), /Partnership inquiry for Qure\.ai/)

    await page.getByRole('button', { name: 'Email Discovery', exact: true }).click()
    await page.getByLabel('Filter contacts by type').selectOption({ label: 'Founder direct' })
    assert.equal(await page.locator('.contact-card').count(), 1)
    const skyrootContactCard = page.locator('.contact-card').filter({ hasText: 'pawan@skyroot.in' })
    assert.match(await skyrootContactCard.innerText(), /Founder direct/)
    assert.match(await skyrootContactCard.innerText(), /mailbox unverified/)
    assert.equal(await skyrootContactCard.getByRole('link', { name: /Open source/ }).getAttribute('href'),
      'https://www.inspace.gov.in/sys_attachment.do?sys_id=9edfb79487451250d66165350cbb3529&sysparm_viewer_id=792313e387e1b550de76a8660cbb357e&sysparm_viewer_table=kb_knowledge')
    const founderDraftSaved = page.waitForResponse((response) =>
      response.url().endsWith('/api/drafts') && response.request().method() === 'POST' && response.ok())
    await skyrootContactCard.getByRole('button', { name: 'Draft founder outreach' }).click()
    await page.getByRole('heading', { name: 'Review and edit draft' }).waitFor()
    assert.match(await page.getByRole('textbox', { name: 'Editable email draft' }).inputValue(), /Dear Pawan Kumar Chandana/)
    await page.getByRole('button', { name: 'Save draft' }).click()
    assert.equal((await founderDraftSaved).status(), 201)
    await page.getByText('Draft saved to your authenticated account.').waitFor()

    await page.getByRole('button', { name: 'Email Discovery', exact: true }).click()
    await page.getByLabel('Filter contacts by type').selectOption({ label: 'Press' })
    const pressContactCard = page.locator('.contact-card').filter({ hasText: 'press@sarvam.ai' })
    await pressContactCard.waitFor()
    assert.equal(await pressContactCard.getByRole('button', { name: /Draft/ }).count(), 0)
    await page.getByLabel('Filter contacts by type').selectOption({ label: 'Recruitment contact' })
    const atlanContactCard = page.locator('.contact-card').filter({ hasText: 'careers@atlan.com' })
    await atlanContactCard.waitFor()
    assert.match(await atlanContactCard.innerText(), /not confirmed as an application inbox/i)
    assert.equal(await atlanContactCard.getByRole('link', { name: 'Visit Atlan careers' }).getAttribute('href'), 'https://atlan.com/careers/')
    assert.equal(await atlanContactCard.getByRole('button', { name: /Draft/ }).count(), 0)
    await page.getByLabel('Filter contacts by type').selectOption({ label: 'Careers' })
    await page.getByPlaceholder('Search companies, contacts or email').fill('Pixxel')
    assert.equal(await page.locator('.contact-card').count(), 2)
    const pixxelSpaceCard = page.locator('.contact-card').filter({ has: page.getByText('join@pixxel.space', { exact: true }) })
    const pixxelCoInCard = page.locator('.contact-card').filter({ has: page.getByText('join@pixxel.co.in', { exact: true }) })
    assert.notEqual(
      await pixxelSpaceCard.getByRole('link', { name: /Open source/ }).getAttribute('href'),
      await pixxelCoInCard.getByRole('link', { name: /Open source/ }).getAttribute('href'),
    )

    await page.getByRole('button', { name: /^Discover\s+\d+$/ }).click()
    await page.getByRole('heading', { name: 'Explore opportunities' }).waitFor()
    await page.screenshot({ path: path.join(screenshotDirectory, 'startup-discovery.png'), fullPage: true })
    const discoveryCount = await page.locator('.company-card').count()
    assert.equal(discoveryCount, 6)

    await page.getByPlaceholder('Search companies').fill('Skyroot')
    await page.getByLabel('Filter by industry').selectOption({ label: 'Space Tech' })
    await page.getByLabel('Filter by location').selectOption({ label: 'Hyderabad' })
    const skyrootCard = page.locator('.company-card').filter({ hasText: 'Skyroot Aerospace' })
    await skyrootCard.waitFor()
    assert.equal(await page.locator('.company-card').count(), 1)
    await page.screenshot({ path: path.join(screenshotDirectory, 'match-results.png'), fullPage: true })
    await skyrootCard.screenshot({ path: path.join(screenshotDirectory, 'founder-profile-card.png') })
    assert.match(await skyrootCard.innerText(), /Pawan Kumar Chandana/)
    assert.match(await skyrootCard.innerText(), /Founder source/)
    assert.match(await skyrootCard.innerText(), /\d+% overlap/)

    await page.getByPlaceholder('Search companies').fill('')
    await page.getByLabel('Filter by industry').selectOption({ label: 'All industries' })
    await page.getByLabel('Filter by location').selectOption({ label: 'All locations' })
    await page.getByLabel('Filter by stage').selectOption({ label: 'Series A reported (2020)' })
    await page.getByRole('heading', { name: 'Qure.ai' }).waitFor()
    assert.equal(await page.locator('.company-card').count(), 1)
    await page.getByLabel('Filter by stage').selectOption({ label: 'All stages' })
    await page.getByPlaceholder('Search companies').fill('Skyroot')
    await page.getByLabel('Filter by industry').selectOption({ label: 'Space Tech' })
    await page.getByLabel('Filter by location').selectOption({ label: 'Hyderabad' })
    await skyrootCard.waitFor()
    const csvDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export CSV' }).click()
    assert.equal((await csvDownload).suggestedFilename(), 'founderreach-startups.csv')
    await skyrootCard.getByRole('button', { name: 'Save startup' }).click()

    await skyrootCard.getByRole('button', { name: 'View & draft email' }).click()
    await page.getByRole('heading', { name: 'Review and edit draft' }).waitFor()
    await page.getByLabel('Tone').selectOption({ label: 'Warm' })
    await page.getByRole('button', { name: 'Generate founder outreach' }).click()
    const draftField = page.getByRole('textbox', { name: 'Editable email draft' })
    assert.match(await draftField.inputValue(), /Hi Pawan Kumar Chandana,/)
    await draftField.fill(`${await draftField.inputValue()}\n\nBrowser QA edit.`)
    await page.getByRole('button', { name: 'Copy draft' }).click()
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Browser QA edit/)
    await page.getByRole('button', { name: 'Save draft' }).click()
    await page.getByText('Draft saved to your authenticated account.').waitFor()
    await page.screenshot({ path: path.join(screenshotDirectory, 'email-editor.png'), fullPage: true })

    await page.getByRole('button', { name: 'Outreach', exact: true }).click()
    await page.getByRole('heading', { name: 'Track your conversations' }).waitFor()
    const skyrootRow = page.locator('tr').filter({ hasText: 'Skyroot Aerospace' })
    await skyrootRow.waitFor()
    const statusUpdate = page.waitForResponse((response) =>
      response.url().includes('/api/outreach/skyroot') && response.request().method() === 'PUT')
    await skyrootRow.getByRole('combobox').selectOption({ label: 'Contacted' })
    await statusUpdate
    const localNow = new Date()
    const dueDate = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`
    const dateUpdate = page.waitForResponse((response) =>
      response.url().includes('/api/outreach/skyroot') && response.request().method() === 'PUT')
    await skyrootRow.getByLabel('Next follow-up for Skyroot Aerospace').fill(dueDate)
    await dateUpdate
    await page.getByRole('button', { name: 'Notifications' }).click()
    await page.getByText(`Skyroot Aerospace · due ${dueDate}`).waitFor()
    await page.screenshot({ path: path.join(screenshotDirectory, 'outreach-tracker.png'), fullPage: true })

    await page.reload({ waitUntil: 'networkidle' })
    await page.getByRole('heading', { name: 'Welcome, Asha' }).waitFor()
    await page.getByRole('button', { name: 'Outreach', exact: true }).click()
    const persistedRow = page.locator('tr').filter({ hasText: 'Skyroot Aerospace' })
    await persistedRow.waitFor()
    assert.equal(await persistedRow.getByRole('combobox').inputValue(), 'Contacted')
    assert.equal(await persistedRow.getByLabel('Next follow-up for Skyroot Aerospace').inputValue(), dueDate)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.getByRole('button', { name: 'Analytics' }).click()
    await page.getByRole('heading', { name: 'Analytics overview' }).waitFor()
    assert.equal(await page.locator('.sidebar').evaluate((element) => element.classList.contains('open')), false)
    await page.waitForTimeout(250)
    const mobileDimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      overflow: Array.from(document.body.querySelectorAll('*'))
        .map((element) => {
          const box = element.getBoundingClientRect()
          return { tag: element.tagName, className: typeof element.className === 'string' ? element.className : '', right: Math.round(box.right) }
        })
        .filter((element) => element.right > window.innerWidth + 1)
        .slice(0, 12),
    }))
    assert.ok(mobileDimensions.scrollWidth <= mobileDimensions.viewportWidth, JSON.stringify(mobileDimensions))
    await page.screenshot({ path: path.join(screenshotDirectory, 'mobile-analytics.png'), fullPage: true })

    const secondContext = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const secondPage = await secondContext.newPage()
    secondPage.on('pageerror', (error) => browserErrors.push(error.message))
    await secondPage.goto(baseUrl, { waitUntil: 'networkidle' })
    await secondPage.locator('.auth-tabs').getByRole('button', { name: 'Create account' }).click()
    await secondPage.getByLabel('Full name').fill('Test Account Two')
    await secondPage.getByLabel('Email address').fill('two@example.invalid')
    await secondPage.getByLabel('Password').fill('TestPass123!')
    await secondPage.locator('.auth-form').getByRole('button', { name: 'Create account' }).click()
    await secondPage.getByRole('heading', { name: 'Welcome, Test' }).waitFor()
    await secondPage.getByRole('button', { name: 'Outreach', exact: true }).click()
    await secondPage.getByText('Save a startup or save a draft to start tracking outreach.').waitFor()
    assert.equal(await secondPage.locator('tbody tr').count(), 0)
    await secondPage.getByRole('button', { name: 'Profile', exact: true }).click()
    await secondPage.getByRole('textbox', { name: /Full name/ }).fill('Test Account Two')
    await secondPage.getByLabel('Account email').fill('two.updated@example.invalid')
    const emailChange = secondPage.waitForResponse((response) =>
      response.url().endsWith('/api/auth/email') && response.request().method() === 'PATCH' && response.ok())
    const profileSave = secondPage.waitForResponse((response) =>
      response.url().endsWith('/api/profiles') && response.request().method() === 'POST' && response.ok())
    await secondPage.getByRole('button', { name: 'Save changes' }).click()
    await Promise.all([emailChange, profileSave])
    await secondPage.getByRole('button', { name: 'Settings', exact: true }).click()
    await secondPage.getByRole('button', { name: 'Log out' }).click()
    await secondPage.getByLabel('Email address').fill('two.updated@example.invalid')
    await secondPage.getByLabel('Password').fill('TestPass123!')
    const loginResponsePromise = secondPage.waitForResponse((response) =>
      response.url().endsWith('/api/auth/login') && response.request().method() === 'POST')
    await secondPage.locator('.auth-form').getByRole('button', { name: 'Log in' }).click()
    const loginResponse = await loginResponsePromise
    assert.equal(loginResponse.status(), 200, await loginResponse.text())
    await secondPage.getByRole('button', { name: 'Dashboard', exact: true }).click()
    await secondPage.getByRole('heading', { name: 'Welcome, Test' }).waitFor()
    await secondPage.getByRole('button', { name: 'Outreach', exact: true }).click()
    await secondPage.getByText('Save a startup or save a draft to start tracking outreach.').waitFor()
    await secondContext.close()

    await page.getByRole('button', { name: 'Open menu' }).click()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    const matchPreference = page.getByRole('button', { name: 'Match updates preference' })
    await matchPreference.click()
    assert.equal(await matchPreference.getAttribute('aria-pressed'), 'false')
    assert.equal(await page.evaluate(() => localStorage.getItem('fr_setting_Match updates')), 'false')

    assert.deepEqual(browserErrors, [])
    const capturedBackendLogs = backendLogs.join('')
    assert.doesNotMatch(capturedBackendLogs, /ReferenceError|TypeError|SyntaxError|Unhandled/i)
    console.log(JSON.stringify({
      passed: [
        'registration', 'PDF upload/extraction/review/save', 'startup search and filters',
        'public contacts, filters, source links, copy action, and safe email routing',
        'matching explanation', 'founder source links', 'CSV export', 'save startup',
        'email generation/edit/copy/save', 'outreach status and follow-up date',
        'refresh persistence', 'second-account isolation', 'email change and login',
        'mobile overflow check',
      ],
      browserErrors,
      backendLogs: capturedBackendLogs.trim(),
      mobileDimensions,
      screenshots: [
        'dashboard.png', 'startup-discovery.png', 'email-discovery.png', 'match-results.png',
        'founder-profile-card.png', 'email-editor.png', 'outreach-tracker.png', 'mobile-analytics.png',
      ],
    }, null, 2))
    await context.close()
  } finally {
    if (browser) await browser.close()
    server.kill()
    await Promise.race([once(server, 'exit'), delay(3000)])
    await rm(dataDirectory, { recursive: true, force: true })
  }
}

main().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
