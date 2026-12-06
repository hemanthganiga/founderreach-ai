export type CandidateSignals = {
  skills: string[]
  interests: string[]
  preferredRoles: string[]
}

export type StartupSignals = {
  industry: string
  description: string
}

export function matchReasons(startup: StartupSignals, profile: CandidateSignals) {
  const companyText = `${startup.industry} ${startup.description}`.toLowerCase()
  const matches = (value: string) => value.trim().length > 2 && companyText.includes(value.trim().toLowerCase())
  const matchedSkills = profile.skills.filter(matches)
  const matchedInterests = profile.interests.filter(matches)
  const matchedRoles = profile.preferredRoles.filter(matches)
  return [
    ...(matchedSkills.length ? [`Your listed skills relate to this company's focus: ${matchedSkills.join(', ')}.`] : []),
    ...(matchedInterests.length ? [`Your stated interests overlap with ${startup.industry}: ${matchedInterests.join(', ')}.`] : []),
    ...(matchedRoles.length ? [`Your preferred roles appear in the company's focus: ${matchedRoles.join(', ')}.`] : []),
  ]
}

export function calculateMatch(startup: StartupSignals, profile: CandidateSignals) {
  const companyText = `${startup.industry} ${startup.description}`.toLowerCase()
  const signals = [...profile.skills, ...profile.interests, ...profile.preferredRoles]
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean)
  if (!signals.length) return 0

  const matchedCount = signals.filter((signal) => signal.length > 2 && companyText.includes(signal)).length
  return Math.round((matchedCount / signals.length) * 100)
}
