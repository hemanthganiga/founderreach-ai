export type ResumeSuggestions = {
  fullName?: string
  contactEmail?: string
  phone?: string
  education?: string
  college?: string
  graduationYear?: string
  experience?: string
  previousCompanies?: string[]
  jobTitles?: string[]
  skills?: string[]
  projects?: string[]
  interests?: string[]
  preferredRoles?: string[]
  locations?: string[]
}

const sectionHeadings: Record<string, RegExp> = {
  education: /^(education|academic background|academic qualifications?)$/i,
  experience: /^(work experience|professional experience|experience|employment history)$/i,
  skills: /^(technical skills|skills|technologies|technical expertise)$/i,
  projects: /^(projects|selected projects|academic projects|personal projects)$/i,
  interests: /^(interests|areas of interest|professional interests)$/i,
}

function cleanLine(line: string) {
  return line.replace(/^[\s•●▪*-]+/, '').trim()
}

function sectionLines(lines: string[], sectionName: keyof typeof sectionHeadings) {
  const start = lines.findIndex((line) => sectionHeadings[sectionName].test(cleanLine(line)))
  if (start < 0) return []

  const end = lines.findIndex((line, index) => index > start &&
    Object.values(sectionHeadings).some((heading) => heading.test(cleanLine(line))))
  return lines.slice(start + 1, end < 0 ? lines.length : end).map(cleanLine).filter(Boolean)
}

function labeledValues(text: string, label: RegExp) {
  return Array.from(text.matchAll(label), (match) => cleanLine(match[1] || '')).filter(Boolean)
}

function listValues(lines: string[]) {
  return lines.flatMap((line) => line.split(/[,;|•]/)).map(cleanLine).filter(Boolean)
}

export function parseResumeText(text: string): ResumeSuggestions {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const allText = lines.join('\n')
  const suggestions: ResumeSuggestions = {}
  const labeledName = allText.match(/^(?:full name|name)\s*[:-]\s*(.+)$/im)?.[1]?.trim()
  const firstLine = cleanLine(lines[0] || '')
  const looksLikeName = /^[\p{Lu}][\p{L}'’.-]+(?:\s+[\p{Lu}][\p{L}'’.-]+){1,3}$/u.test(firstLine)
  if (labeledName) {
    suggestions.fullName = labeledName
  } else if (looksLikeName && firstLine.length <= 80) {
    suggestions.fullName = firstLine
  }

  const email = allText.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i)?.[0]
  if (email) suggestions.contactEmail = email

  const phone = allText.match(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/)?.[0]
  if (phone) suggestions.phone = phone.trim()

  const educationLines = sectionLines(lines, 'education')
  if (educationLines.length) {
    suggestions.education = educationLines.join('\n')
    const college = educationLines.find((line) => /\b(university|college|institute|iit|iim|nit|iiit)\b/i.test(line))
    if (college) suggestions.college = college
    const year = educationLines.join(' ').match(/\b(?:19|20)\d{2}\b/)
    if (year) suggestions.graduationYear = year[0]
  }

  const experienceLines = sectionLines(lines, 'experience')
  if (experienceLines.length) suggestions.experience = experienceLines.join('\n')
  const previousCompanies = labeledValues(allText, /^(?:company|employer)\s*[:-]\s*(.+)$/gim)
  if (previousCompanies.length) suggestions.previousCompanies = previousCompanies
  const jobTitles = labeledValues(allText, /^(?:job title|position|role)\s*[:-]\s*(.+)$/gim)
  if (jobTitles.length) suggestions.jobTitles = jobTitles

  const skills = listValues(sectionLines(lines, 'skills'))
  if (skills.length) suggestions.skills = skills
  const projects = sectionLines(lines, 'projects')
  if (projects.length) suggestions.projects = projects
  const interests = listValues(sectionLines(lines, 'interests'))
  if (interests.length) suggestions.interests = interests

  const preferredRoles = labeledValues(allText, /^(?:preferred roles?|target roles?)\s*[:-]\s*(.+)$/gim)
  if (preferredRoles.length) suggestions.preferredRoles = listValues(preferredRoles)
  const locations = labeledValues(allText, /^(?:preferred locations?|location preference)\s*[:-]\s*(.+)$/gim)
  if (locations.length) suggestions.locations = listValues(locations)

  return suggestions
}
