export type EmailCandidate = {
  name: string
  skills: string[]
  projects: string[]
  experience: string
  preferredRoles: string[]
}

export type EmailCompany = {
  name: string
  industry: string
  founders: { name: string }[]
}

export type EmailTone = 'Professional' | 'Warm' | 'Concise'

export function createSelfTestMailtoUrl(accountEmail: string, draft: string) {
  const [subjectLine, ...bodyLines] = draft.split(/\r?\n/)
  const subject = subjectLine.replace(/^subject:\s*/i, '')
  const body = bodyLines.join('\n').trim()
  return `mailto:${encodeURIComponent(accountEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export function generateEmail(startup: EmailCompany, profile: EmailCandidate, tone: EmailTone) {
  const founderNames = startup.founders.map((founder) => founder.name).filter(Boolean)
  const recipient = founderNames.length ? founderNames.join(' and ') : `${startup.name} team`
  const greeting = tone === 'Warm' ? `Hi ${recipient}` : tone === 'Professional' ? `Dear ${recipient}` : `Hello ${recipient}`
  const industryContext = startup.industry
    ? `I’m interested in ${startup.name}'s work in ${startup.industry}.`
    : `I’m interested in learning more about ${startup.name}.`
  const roleContext = profile.preferredRoles.length
    ? `I’m exploring roles such as ${profile.preferredRoles.join(', ')}.`
    : ''
  const evidence = [
    profile.skills.length ? `Skills I can bring include ${profile.skills.join(', ')}.` : '',
    profile.projects.length ? `Projects I can discuss include ${profile.projects.join('; ')}.` : '',
    profile.experience.trim() ? `My experience includes: ${profile.experience.trim()}` : '',
  ].filter(Boolean)

  const opening = tone === 'Warm'
    ? `${industryContext} I’d be glad to learn whether there may be a way to contribute.`
    : tone === 'Concise'
      ? `${industryContext} I’m reaching out to ask about a suitable application route.`
      : `${industryContext} I’m writing to ask whether there may be an opportunity to contribute.`
  const body = tone === 'Concise'
    ? [opening, ...evidence, roleContext, 'Thank you for your time.'].filter(Boolean).join('\n\n')
    : [opening, ...evidence, roleContext, 'Thank you for your time. I would appreciate any guidance on the appropriate next step.'].filter(Boolean).join('\n\n')

  return `Subject: Exploring opportunities with ${startup.name}\n\n${greeting},\n\n${body}\n\nRegards,\n${profile.name || '[Your name]'}`
}
