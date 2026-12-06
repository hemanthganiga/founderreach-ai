import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateMatch, matchReasons } from '../src/matching'

test('scores profile overlap and explains every matching signal type', () => {
  const startup = {
    industry: 'Healthtech AI',
    description: 'Medical imaging tools built with Python for clinical teams.',
  }
  const profile = {
    skills: ['Python', 'Excel'],
    interests: ['medical imaging'],
    preferredRoles: ['Data Engineer'],
  }

  assert.equal(calculateMatch(startup, profile), 50)
  assert.deepEqual(matchReasons(startup, profile), [
    "Your listed skills relate to this company's focus: Python.",
    "Your stated interests overlap with Healthtech AI: medical imaging.",
  ])
})

test('returns no score when the candidate has no matching signals to evaluate', () => {
  assert.equal(calculateMatch(
    { industry: 'Space Tech', description: 'Launch vehicles' },
    { skills: [], interests: [], preferredRoles: [] },
  ), 0)
})
