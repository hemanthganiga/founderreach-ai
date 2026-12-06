export type ContactType =
  | 'founder_direct'
  | 'careers'
  | 'partnership'
  | 'recruitment_contact'
  | 'general'
  | 'press'
  | 'customer'
  | 'vendor'

export type ContactDraftPurpose = 'founder_outreach' | 'job_application' | 'partnership'
export type ContactTypeFilter = 'all' | ContactType

export type PublicContact = {
  contactId: string
  companyId: string
  companyName: string
  companyWebsite: string
  careersPage: string
  contactName: string
  email: string
  contactType: ContactType
  sourceUrl: string
  sourceDescription: string
  discoveryDate: string
  lastCheckedDate: string
  publicationStatus: string
  syntaxStatus: string
  domainStatus: string
  mailboxStatus: string
  founderDirect: boolean
  notes: string
}

const typeLabels: Record<ContactType, string> = {
  founder_direct: 'Founder direct',
  careers: 'Careers',
  partnership: 'Partnership',
  recruitment_contact: 'Recruitment contact',
  general: 'General',
  press: 'Press',
  customer: 'Customer',
  vendor: 'Vendor',
}

export function contactTypeLabel(type: ContactType) {
  return typeLabels[type]
}

export function getContactDraftPurpose(contact: Pick<PublicContact, 'contactType' | 'founderDirect'>): ContactDraftPurpose | null {
  if (contact.contactType === 'founder_direct' && contact.founderDirect) return 'founder_outreach'
  if (!contact.founderDirect && contact.contactType === 'careers') return 'job_application'
  if (!contact.founderDirect && contact.contactType === 'partnership') return 'partnership'
  return null
}

export function filterContacts(contacts: PublicContact[], filter: ContactTypeFilter, search: string) {
  const query = search.trim().toLowerCase()
  return contacts.filter((contact) => {
    const matchesType = filter === 'all' || contact.contactType === filter
    const matchesQuery = !query || [
      contact.companyName,
      contact.contactName,
      contact.email,
      contactTypeLabel(contact.contactType),
    ].some((value) => value.toLowerCase().includes(query))
    return matchesType && matchesQuery
  })
}
