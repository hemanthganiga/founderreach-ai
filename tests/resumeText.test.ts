import assert from 'node:assert/strict'
import test from 'node:test'
import { parseResumeText } from '../src/resumeText'

test('extracts explicitly stated resume details and section contents', () => {
  const result = parseResumeText(`Asha Rao
asha@example.com
+91 9876543210
Education
B.Tech Computer Science, 2026
Pune Institute of Technology
Experience
Job Title: Software Intern
Company: Example Labs
Skills
TypeScript, React, Python
Projects
FounderReach: Built a matching prototype
Interests
Developer tools, AI
Preferred roles: Full-stack Engineer
Preferred locations: Bengaluru, Remote`)

  assert.equal(result.fullName, 'Asha Rao')
  assert.equal(result.contactEmail, 'asha@example.com')
  assert.equal(result.phone, '+91 9876543210')
  assert.equal(result.college, 'Pune Institute of Technology')
  assert.equal(result.graduationYear, '2026')
  assert.deepEqual(result.skills, ['TypeScript', 'React', 'Python'])
  assert.deepEqual(result.previousCompanies, ['Example Labs'])
  assert.deepEqual(result.jobTitles, ['Software Intern'])
  assert.deepEqual(result.preferredRoles, ['Full-stack Engineer'])
  assert.deepEqual(result.locations, ['Bengaluru', 'Remote'])
})

test('leaves absent details absent rather than inferring them', () => {
  const result = parseResumeText(`Asha Rao
Skills
TypeScript`)

  assert.deepEqual(result, { fullName: 'Asha Rao', skills: ['TypeScript'] })
})

test('does not treat a section heading as a candidate name', () => {
  const result = parseResumeText(`Summary
Experienced engineer
Skills
TypeScript`)

  assert.equal(result.fullName, undefined)
})
