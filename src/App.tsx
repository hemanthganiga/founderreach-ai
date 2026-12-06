import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3, Bell, BriefcaseBusiness, Building2, Check, ChevronDown,
  CircleUserRound, ClipboardCheck, Copy, Download, ExternalLink, FileText, LayoutDashboard,
  Mail, Menu, MoreHorizontal, Plus, Search, Settings, Sparkles, Upload,
  Users, X,
} from 'lucide-react'
import { contactTypeLabel, filterContacts, getContactDraftPurpose, type ContactTypeFilter, type PublicContact } from './contactDirectory'
import { createSelfTestMailtoUrl, generateContactEmail, generateEmail as buildEmailDraft, type EmailTone } from './emailGenerator'
import { calculateMatch, matchReasons } from './matching'
import './App.css'

type View = 'Dashboard' | 'Discover' | 'Email Discovery' | 'Profile' | 'Email' | 'Outreach' | 'Analytics' | 'Settings'

type AuthUser = { id: string; name: string; email: string }
type AuthSession = { token: string; user: AuthUser }
type Founder = { name: string; role: string; linkedinUrl: string }
type Provenance = Record<string, 'resume' | 'manual'>
type CandidateProfile = {
  name: string
  contactEmail: string
  phone: string
  education: string
  college: string
  graduationYear: string
  experience: string
  previousCompanies: string[]
  jobTitles: string[]
  skills: string[]
  projects: string[]
  interests: string[]
  preferredRoles: string[]
  locations: string[]
  provenance: Provenance
}

type Startup = {
  id: string
  name: string
  industry: string
  location: string
  stage: string
  description: string
  website: string
  careersPage: string
  founder: string
  role: string
  founders: Founder[]
  sourceUrl: string
  founderSourceUrl: string
  publicBusinessEmail: string
  contactStatus: string
  emailVerificationStatus: string
  emailSourceUrl: string
  lastCheckedDate: string
  demoData: boolean
  score?: number
}

const emptyProfile = (name = '', provenance: Provenance = {}): CandidateProfile => ({
  name,
  contactEmail: '',
  phone: '',
  education: '',
  college: '',
  graduationYear: '',
  experience: '',
  previousCompanies: [],
  jobTitles: [],
  skills: [],
  projects: [],
  interests: [],
  preferredRoles: [],
  locations: [],
  provenance,
})

async function apiRequest<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${token}`)
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(path, {
    ...options,
    headers,
  })
  if (response.status === 204) return undefined as T
  const data = await response.json() as { error?: string } & T
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`)
  return data
}

const navItems: { label: View; icon: typeof LayoutDashboard }[] = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Discover', icon: Search },
  { label: 'Email Discovery', icon: Mail },
  { label: 'Profile', icon: CircleUserRound },
  { label: 'Email', icon: Mail },
  { label: 'Outreach', icon: ClipboardCheck },
  { label: 'Analytics', icon: BarChart3 },
]

function draftKey(startupId: string, contactId = '') {
  return contactId ? `${startupId}::${contactId}` : startupId
}

function readSaved<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) as T : fallback
  } catch {
    return fallback
  }
}

function App() {
  const [auth, setAuth] = useState<AuthSession | null>(() => readSaved<AuthSession | null>('fr_auth', null))
  const [view, setView] = useState<View>('Dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [privateLoading, setPrivateLoading] = useState(Boolean(auth))
  const [startups, setStartups] = useState<Startup[]>([])
  const [contacts, setContacts] = useState<PublicContact[]>([])
  const [contactLoading, setContactLoading] = useState(true)
  const [contactError, setContactError] = useState('')
  const [selectedStartupId, setSelectedStartupId] = useState('')
  const [selectedContactId, setSelectedContactId] = useState('')
  const [startupError, setStartupError] = useState('')
  const [apiError, setApiError] = useState('')
  const [profile, setProfile] = useState<CandidateProfile>(() => emptyProfile(auth?.user.name || ''))
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [outreachStatus, setOutreachStatus] = useState<Record<string, string>>({})
  const [outreachFollowups, setOutreachFollowups] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [industry, setIndustry] = useState('All industries')
  const [location, setLocation] = useState('All locations')
  const [stage, setStage] = useState('All stages')
  const [startupLoading, setStartupLoading] = useState(true)
  const [today] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  })

  const selectedStartup = startups.find((startup) => startup.id === selectedStartupId) || startups[0] || null
  const selectedContact = contacts.find((contact) => contact.contactId === selectedContactId) || null
  const savedIds = useMemo(() => Object.entries(outreachStatus)
    .filter(([, status]) => status === 'Saved')
    .map(([id]) => id), [outreachStatus])
  const avatarInitials = profile.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'
  const rankedStartups = useMemo(() => startups.map((startup) => ({
    ...startup,
    score: calculateMatch(startup, profile),
  })).sort((left, right) => (right.score || 0) - (left.score || 0)), [startups, profile])
  const filteredStartups = useMemo(() => rankedStartups.filter((startup) => {
    const matchesSearch = `${startup.name} ${startup.description} ${startup.industry} ${startup.founders.map((founder) => founder.name).join(' ')}`.toLowerCase().includes(search.toLowerCase())
    const matchesIndustry = industry === 'All industries' || startup.industry === industry
    const matchesLocation = location === 'All locations' || startup.location === location
    const matchesStage = stage === 'All stages' || startup.stage === stage
    return matchesSearch && matchesIndustry && matchesLocation && matchesStage
  }), [rankedStartups, search, industry, location, stage])
  const dueFollowups = startups.filter((startup) => {
    const date = outreachFollowups[startup.id]
    return Boolean(date && date <= today && !['Archived', 'Replied'].includes(outreachStatus[startup.id]))
  })

  useEffect(() => {
    let active = true
    const loadStartups = async () => {
      try {
        const response = await fetch('/api/startups')
        const data = await response.json() as { items?: Startup[]; error?: string }
        if (!response.ok) throw new Error(data.error || `Unable to load startups (${response.status})`)
        if (!Array.isArray(data.items)) throw new Error('The startup API returned an invalid response')
        if (!active) return
        setStartups(data.items)
        setSelectedStartupId((current) => data.items?.some((startup) => startup.id === current)
          ? current
          : data.items?.[0]?.id || '')
      } catch (error) {
        if (active) setStartupError(error instanceof Error ? error.message : 'Unable to load startups')
      } finally {
        if (active) setStartupLoading(false)
      }
    }
    void loadStartups()
    return () => { active = false }
  }, [])

  useEffect(() => {
    let active = true
    const loadContacts = async () => {
      try {
        const response = await fetch('/api/contacts')
        const data = await response.json() as { items?: PublicContact[]; error?: string }
        if (!response.ok) throw new Error(data.error || `Unable to load public contacts (${response.status})`)
        if (!Array.isArray(data.items)) throw new Error('The contact API returned an invalid response')
        if (active) setContacts(data.items)
      } catch (error) {
        if (active) setContactError(error instanceof Error ? error.message : 'Unable to load public contacts')
      } finally {
        if (active) setContactLoading(false)
      }
    }
    void loadContacts()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!auth) return
    let active = true
    const loadPrivateData = async () => {
      try {
        const [profileData, draftData, outreachData] = await Promise.all([
          apiRequest<{ profile: CandidateProfile | null }>('/api/profiles', auth.token),
          apiRequest<{ items: { startupId: string; contactId?: string; content: string }[] }>('/api/drafts', auth.token),
          apiRequest<{ items: { startupId: string; status: string; nextFollowUpAt?: string }[] }>('/api/outreach', auth.token),
        ])
        if (!active) return
        setProfile(profileData.profile
          ? { ...emptyProfile(auth.user.name), ...profileData.profile }
          : emptyProfile(auth.user.name))
        setDrafts(Object.fromEntries(draftData.items.map((draft) => [draftKey(draft.startupId, draft.contactId || ''), draft.content])))
        setOutreachStatus(Object.fromEntries(outreachData.items.map((record) => [record.startupId, record.status])))
        setOutreachFollowups(Object.fromEntries(outreachData.items
          .filter((record) => record.nextFollowUpAt)
          .map((record) => [record.startupId, record.nextFollowUpAt || ''])))
        setApiError('')
      } catch (error) {
        if (active) setApiError(error instanceof Error ? error.message : 'Unable to load your account data')
      } finally {
        if (active) setPrivateLoading(false)
      }
    }
    void loadPrivateData()
    return () => { active = false }
  }, [auth])

  const exportCsv = () => {
    const header = 'name,website,industry,headquarters,stage,founders,founder_source_url,company_source_url,public_business_email,contact_status,email_verification_status,last_checked_date\n'
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
    const rows = startups.map((item) => [
      item.name, item.website, item.industry, item.location, item.stage,
      item.founders.map((founder) => `${founder.name} (${founder.role})`).join('; '),
      item.founderSourceUrl, item.sourceUrl, item.publicBusinessEmail, item.contactStatus,
      item.emailVerificationStatus, item.lastCheckedDate,
    ].map(escape).join(',')).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([header + rows], { type: 'text/csv' }))
    link.download = 'founderreach-startups.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const saveSession = (session: AuthSession) => {
    setPrivateLoading(true)
    setAuth(session)
    setProfile(emptyProfile(session.user.name))
    setDrafts({})
    setOutreachStatus({})
    setOutreachFollowups({})
    setApiError('')
    localStorage.setItem('fr_auth', JSON.stringify(session))
  }

  const logout = () => {
    setAuth(null)
    setProfile(emptyProfile())
    setDrafts({})
    setOutreachStatus({})
    setOutreachFollowups({})
    localStorage.removeItem('fr_auth')
  }

  const toggleSaved = async (id: string) => {
    if (!auth) return
    try {
      if (outreachStatus[id] === 'Saved') {
        await apiRequest<void>(`/api/outreach/${encodeURIComponent(id)}`, auth.token, { method: 'DELETE' })
        setOutreachStatus((current) => {
          const next = { ...current }
          delete next[id]
          return next
        })
      } else {
        await apiRequest(`/api/outreach/${encodeURIComponent(id)}`, auth.token, {
          method: 'PUT',
          body: JSON.stringify({ status: 'Saved' }),
        })
        setOutreachStatus((current) => ({ ...current, [id]: 'Saved' }))
      }
      setApiError('')
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Unable to save startup')
    }
  }

  const updateStatus = async (id: string, status: string, nextFollowUpAt?: string) => {
    if (!auth) return
    try {
      await apiRequest(`/api/outreach/${encodeURIComponent(id)}`, auth.token, {
        method: 'PUT',
        body: JSON.stringify({ status, ...(nextFollowUpAt !== undefined ? { nextFollowUpAt } : {}) }),
      })
      setOutreachStatus((current) => ({ ...current, [id]: status }))
      if (nextFollowUpAt !== undefined) setOutreachFollowups((current) => ({ ...current, [id]: nextFollowUpAt }))
      setApiError('')
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Unable to update outreach status')
    }
  }

  const saveDraft = async (startup: Startup, content: string, contactId = '') => {
    if (!auth) return
    try {
      await apiRequest('/api/drafts', auth.token, {
        method: 'POST',
        body: JSON.stringify({ startupId: startup.id, content, ...(contactId ? { contactId } : {}) }),
      })
      setDrafts((current) => ({ ...current, [draftKey(startup.id, contactId)]: content }))
      setOutreachStatus((current) => ({ ...current, [startup.id]: 'Draft' }))
      setApiError('')
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Unable to save draft')
      throw error
    }
  }

  const openStartupDraft = (startup: Startup) => {
    const directContact = contacts.find((contact) =>
      contact.companyId === startup.id && contact.contactType === 'founder_direct' && contact.founderDirect)
    setSelectedStartupId(startup.id)
    setSelectedContactId(directContact?.contactId || '')
    setView('Email')
  }

  const openContactDraft = (contact: PublicContact) => {
    setSelectedStartupId(contact.companyId)
    setSelectedContactId(contact.contactId)
    setView('Email')
  }

  const saveProfile = async (updatedProfile: CandidateProfile, accountEmail: string) => {
    if (!auth) throw new Error('Login required')
    let session = auth
    if (accountEmail.trim().toLowerCase() !== auth.user.email) {
      session = await apiRequest<AuthSession>('/api/auth/email', auth.token, {
        method: 'PATCH',
        body: JSON.stringify({ email: accountEmail }),
      })
      setAuth(session)
      localStorage.setItem('fr_auth', JSON.stringify(session))
    }
    await apiRequest('/api/profiles', session.token, {
      method: 'POST',
      body: JSON.stringify(updatedProfile),
    })
    setProfile(updatedProfile)
  }

  if (!auth) {
    return <AuthScreen onAuthenticated={saveSession} />
  }

  if (privateLoading) return <main className="loading-page">Loading your private workspace…</main>
  if (startupLoading) return <main className="loading-page">Loading sourced startup records…</main>
  if (startupError && startups.length === 0) {
    return <main className="loading-page"><p role="alert">{startupError}</p><button className="primary-button" onClick={() => window.location.reload()}>Retry</button><button className="secondary-button" onClick={logout}>Log out</button></main>
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Sparkles size={19} /></div>
          <span>FounderReach <strong>AI</strong></span>
          <button className="sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav>
          <p className="nav-label">Workspace</p>
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${view === label ? 'active' : ''}`} onClick={() => {
              if (label === 'Email') setSelectedContactId('')
              setView(label)
              setMobileOpen(false)
            }}>
              <Icon size={18} /><span>{label}</span>
              {label === 'Discover' && <span className="nav-count">{startups.length}</span>}
            </button>
          ))}
          <p className="nav-label nav-label-second">Account</p>
          <button className={`nav-item ${view === 'Settings' ? 'active' : ''}`} onClick={() => { setView('Settings'); setMobileOpen(false) }}><Settings size={18} /><span>Settings</span></button>
        </nav>
        <div className="sidebar-footer">
          <div className="mini-avatar">{avatarInitials}</div>
          <div><strong>{profile.name || auth.user.name}</strong><span>Free plan</span></div>
          <MoreHorizontal size={18} />
        </div>
      </aside>

      {mobileOpen && <button className="overlay" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="global-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search startups, founders or skills" /></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notifications" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={18} />{dueFollowups.length > 0 && <span className="notification-dot" />}</button>
            {notificationsOpen && <div className="notification-popover" role="status"><strong>Follow-up reminders</strong>{dueFollowups.length ? dueFollowups.map((startup) => <button key={startup.id} onClick={() => { setView('Outreach'); setNotificationsOpen(false) }}>{startup.name} · due {outreachFollowups[startup.id]}</button>) : <p>No follow-ups are due. Set a date in Outreach to get a reminder here.</p>}</div>}
            <button className="top-profile" onClick={() => setView('Profile')}><div className="mini-avatar">{avatarInitials}</div><span>{profile.name || auth.user.name}</span><ChevronDown size={15} /></button>
          </div>
        </header>

        <div className="content">
          {(apiError || startupError) && <p className="workspace-error" role="alert">{apiError || startupError}</p>}
          {view === 'Dashboard' && (
            <Dashboard
              profile={profile}
              startups={rankedStartups}
              savedIds={savedIds}
              outreachStatus={outreachStatus}
              followupDueCount={dueFollowups.length}
              draftCount={Object.keys(drafts).length}
              outreachCount={Object.keys(outreachStatus).length}
              setView={setView}
              setSelectedStartupId={setSelectedStartupId}
            />
          )}
          {view === 'Discover' && (
            <Discover
              startups={filteredStartups}
              search={search}
              setSearch={setSearch}
              industry={industry}
              setIndustry={setIndustry}
              location={location}
              setLocation={setLocation}
              stage={stage}
              setStage={setStage}
              allStartups={rankedStartups}
              savedIds={savedIds}
              toggleSaved={toggleSaved}
              profile={profile}
              onDraft={openStartupDraft}
              exportCsv={exportCsv}
            />
          )}
          {view === 'Email Discovery' && (
            <EmailDiscovery
              contacts={contacts}
              loading={contactLoading}
              error={contactError}
              onDraft={openContactDraft}
            />
          )}
          {view === 'Profile' && (
            <Profile
              profile={profile}
              auth={auth}
              onSave={saveProfile}
              onProfileChange={setProfile}
            />
          )}
          {view === 'Email' && selectedStartup && (
            <EmailStudio
              key={draftKey(selectedStartup.id, selectedContact?.contactId || '')}
              startup={selectedStartup}
              contact={selectedContact || undefined}
              savedDraft={drafts[draftKey(selectedStartup.id, selectedContact?.contactId || '')] || ''}
              accountEmail={auth.user.email}
              profile={profile}
              saveDraft={saveDraft}
              generateEmail={(startup, tone, contact) => contact
                ? generateContactEmail(contact, startup, profile, tone)
                : buildEmailDraft(startup, profile, tone)}
            />
          )}
          {view === 'Outreach' && (
            <Outreach
              startups={startups}
              outreachStatus={outreachStatus}
              updateStatus={updateStatus}
              outreachFollowups={outreachFollowups}
              setView={setView}
              setSelectedStartupId={setSelectedStartupId}
            />
          )}
          {view === 'Analytics' && <Analytics startups={startups} outreachStatus={outreachStatus} draftCount={Object.keys(drafts).length} savedCount={savedIds.length} />}
          {view === 'Settings' && <SettingsPage onLogout={logout} />}
        </div>
      </main>
    </div>
  )
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (session: AuthSession) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'login' ? { email, password } : { name, email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to continue')
      onAuthenticated(data)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to continue')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="brand auth-brand"><div className="brand-mark"><Sparkles size={19} /></div><span>FounderReach <strong>AI</strong></span></div>
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Log in</button>
          <button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Create account</button>
        </div>
        <form onSubmit={submit} className="auth-form">
          {mode === 'signup' && <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Aarav Sharma" required /></label>}
          <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} required /></label>
          {error && <p className="auth-error">{error}</p>}
          <button className="primary-button full" disabled={loading}>{loading ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        </form>
      </section>
    </main>
  )
}

function PageHeading({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1></div>{action}</div>
}

function Dashboard({ profile, startups, savedIds, outreachStatus, followupDueCount, draftCount, outreachCount, setView, setSelectedStartupId }: {
  profile: CandidateProfile
  startups: Startup[]
  savedIds: string[]
  outreachStatus: Record<string, string>
  followupDueCount: number
  draftCount: number
  outreachCount: number
  setView: (view: View) => void
  setSelectedStartupId: (id: string) => void
}) {
  const firstName = profile.name.trim().split(/\s+/)[0] || 'there'
  const matchCount = startups.filter((startup) => (startup.score || 0) > 0).length
  const statusCount = (status: string) => Object.values(outreachStatus).filter((value) => value === status).length
  return (
    <>
      <PageHeading eyebrow="Candidate workspace" title={`Welcome, ${firstName}`} action={<button className="primary-button" onClick={() => setView('Discover')}><Plus size={17} />Find startups</button>} />
      <section className="metrics-grid">
        <Metric icon={<Building2 />} label="Sourced startups" value={String(startups.length)} change="Source links shown on every record" color="blue" />
        <Metric icon={<Sparkles />} label="Rule-based matches" value={String(matchCount)} change="Based on profile overlap, not an AI model" color="purple" />
        <Metric icon={<FileText />} label="Saved drafts" value={String(draftCount)} change="Stored with your account" color="amber" />
        <Metric icon={<Mail />} label="Outreach tracked" value={String(outreachCount)} change={`${followupDueCount} follow-ups due`} color="green" />
      </section>
      <section className="dashboard-grid">
        <div className="panel match-panel">
          <div className="panel-heading"><div><h2>Relevant startups</h2><p>Transparent overlap with profile details you provided</p></div><button className="text-button" onClick={() => setView('Discover')}>View all</button></div>
          <div className="startup-list">
            {startups.slice(0, 4).map((startup) => (
              <button key={startup.id} className="startup-row" onClick={() => { setSelectedStartupId(startup.id); setView('Discover') }}>
                <div className="startup-logo">{startup.name[0]}{startup.name[1]}</div>
                <div className="startup-row-main"><strong>{startup.name}</strong><span>{startup.industry}{startup.location ? ` · ${startup.location}` : ''}</span></div>
                <div className="match-score"><strong>{startup.score ? `${startup.score}%` : '—'}</strong><span>{startup.score ? 'overlap' : 'add skills'}</span></div>
                <ChevronDown size={17} className="row-chevron" />
              </button>
            ))}
            {startups.length === 0 && <p className="empty-note">No sourced startup records are available.</p>}
          </div>
        </div>
        <div className="panel activity-panel">
          <div className="panel-heading"><div><h2>Outreach activity</h2><p>Your recent progress</p></div></div>
          <div className="donut-wrap">
            <div className="donut"><div><strong>{outreachCount}</strong><span>total</span></div></div>
            <div className="legend"><div><i className="legend-draft" />Draft <strong>{statusCount('Draft')}</strong></div><div><i className="legend-saved" />Saved <strong>{savedIds.length}</strong></div><div><i className="legend-replied" />Replied <strong>{statusCount('Replied')}</strong></div></div>
          </div>
        </div>
      </section>
      <section className="panel next-panel">
        <div className="next-icon"><Sparkles size={21} /></div>
        <div><p className="eyebrow">Recommended next step</p><h3>Complete your candidate profile</h3><span>Add your skills, projects and role preferences to improve transparent relevance scores.</span></div>
        <button className="secondary-button" onClick={() => setView('Profile')}>Complete profile</button>
      </section>
    </>
  )
}

function Metric({ icon, label, value, change, color }: { icon: React.ReactNode; label: string; value: string; change: string; color: string }) {
  return <div className="metric-card"><div className={`metric-icon ${color}`}>{icon}</div><div><span>{label}</span><strong>{value}</strong><small>{change}</small></div></div>
}

function Discover({ startups: items, allStartups, search, setSearch, industry, setIndustry, location, setLocation, stage, setStage, savedIds, toggleSaved, profile, onDraft, exportCsv }: {
  startups: Startup[]
  allStartups: Startup[]
  search: string
  setSearch: (value: string) => void
  industry: string
  setIndustry: (value: string) => void
  location: string
  setLocation: (value: string) => void
  stage: string
  setStage: (value: string) => void
  savedIds: string[]
  toggleSaved: (id: string) => void
  profile: CandidateProfile
  onDraft: (startup: Startup) => void
  exportCsv: () => void
}) {
  return (
    <>
      <PageHeading eyebrow="Startup discovery" title="Explore opportunities" action={<button className="secondary-button" onClick={exportCsv}><Download size={16} />Export CSV</button>} />
      <div className="filters-bar">
        <div className="filter-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search companies" /></div>
        <select aria-label="Filter by industry" value={industry} onChange={(event) => setIndustry(event.target.value)}><option>All industries</option>{Array.from(new Set(allStartups.map((item) => item.industry))).sort().map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Filter by location" value={location} onChange={(event) => setLocation(event.target.value)}><option>All locations</option>{Array.from(new Set(allStartups.map((item) => item.location).filter(Boolean))).sort().map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Filter by stage" value={stage} onChange={(event) => setStage(event.target.value)}><option>All stages</option>{Array.from(new Set(allStartups.map((item) => item.stage).filter(Boolean))).sort().map((item) => <option key={item}>{item}</option>)}</select>
        <span className="result-count">{items.length} sourced records</span>
      </div>
      <div className="discover-grid">
        {items.map((startup) => (
          <article className="company-card" key={startup.id}>
            <div className="company-card-top"><div className="startup-logo large">{startup.name[0]}{startup.name[1]}</div><button className={`save-button ${savedIds.includes(startup.id) ? 'saved' : ''}`} onClick={() => toggleSaved(startup.id)} aria-label="Save startup"><Check size={16} /></button></div>
            <div className="company-name"><div><h3>{startup.name}</h3><a href={startup.website} target="_blank" rel="noreferrer">{new URL(startup.website).hostname}</a></div><div className="match-pill">{startup.score ? `${startup.score}% overlap` : 'Add profile details'}</div></div>
            <p className="company-description">{startup.description}</p>
            <div className="founder-list">
              <strong>Founder information</strong>
              {startup.founders.length
                ? startup.founders.map((founder) => <p key={`${startup.id}-${founder.name}`}>{founder.linkedinUrl ? <a href={founder.linkedinUrl} target="_blank" rel="noreferrer">{founder.name}</a> : founder.name}{founder.role ? ` · ${founder.role}` : ''}</p>)
                : <p>Founder not confirmed in the linked public source.</p>}
            </div>
            <div className="company-meta"><span><Building2 size={14} />{startup.location || 'Headquarters not listed'}</span><span><BriefcaseBusiness size={14} />{startup.stage || 'Stage not verified'}</span></div>
            <div className="source-links"><a href={startup.sourceUrl} target="_blank" rel="noreferrer">Company source</a>{startup.founderSourceUrl && <a href={startup.founderSourceUrl} target="_blank" rel="noreferrer">Founder source</a>}</div>
            <p className="contact-status">{startup.publicBusinessEmail || contactStatusLabel(startup)}</p>
            {matchReasons(startup, profile).map((reason) => <p className="match-reason" key={reason}>{reason}</p>)}
            <button className="card-action" onClick={() => onDraft(startup)}>View & draft email <ChevronDown size={15} /></button>
          </article>
        ))}
      </div>
      {items.length === 0 && <p className="empty-note">No sourced records match this search.</p>}
    </>
  )
}

function contactStatusLabel(startup: Startup) {
  if (startup.contactStatus === 'unavailable') return 'Public contact unavailable'
  if (startup.contactStatus === 'public_unverified') return 'Public contact found; not verified'
  if (startup.contactStatus === 'publicly_listed') return 'Public contacts listed; see Email Discovery'
  if (startup.contactStatus === 'not_checked') return 'Public contact research not completed'
  if (startup.emailVerificationStatus === 'publicly_confirmed') return 'Publicly confirmed business email'
  return 'Email address not listed'
}

function EmailDiscovery({ contacts, loading, error, onDraft }: {
  contacts: PublicContact[]
  loading: boolean
  error: string
  onDraft: (contact: PublicContact) => void
}) {
  const [typeFilter, setTypeFilter] = useState<ContactTypeFilter>('all')
  const [search, setSearch] = useState('')
  const [feedback, setFeedback] = useState('')
  const filtered = useMemo(() => filterContacts(contacts, typeFilter, search), [contacts, typeFilter, search])

  const copyEmail = async (contact: PublicContact) => {
    try {
      await navigator.clipboard.writeText(contact.email)
      setFeedback(`${contact.email} copied.`)
    } catch {
      setFeedback('Clipboard access was denied by this browser.')
    }
  }

  const filters: ContactTypeFilter[] = [
    'all', 'founder_direct', 'careers', 'recruitment_contact', 'partnership',
    'general', 'press', 'customer', 'vendor',
  ]

  return (
    <>
      <PageHeading eyebrow="Founder Email Discovery" title="Publicly listed contacts" />
      <p className="contact-discovery-note">Founder-direct emails are separated from company department addresses. Public listing does not confirm that a mailbox is active.</p>
      <div className="filters-bar contact-filters">
        <div className="filter-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search companies, contacts or email" /></div>
        <select aria-label="Filter contacts by type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as ContactTypeFilter)}>
          {filters.map((filter) => <option key={filter} value={filter}>{filter === 'all' ? 'All contact types' : contactTypeLabel(filter)}</option>)}
        </select>
        <span className="result-count">{filtered.length} public contacts</span>
      </div>
      {error && <p className="profile-error" role="alert">{error}</p>}
      {feedback && <p className="profile-message" role="status">{feedback}</p>}
      {loading ? <p className="empty-note">Loading public contacts…</p> : (
        <div className="discover-grid contact-grid">
          {filtered.map((contact) => {
            const purpose = getContactDraftPurpose(contact)
            const draftLabel = purpose === 'founder_outreach'
              ? 'Draft founder outreach'
              : purpose === 'job_application'
                ? 'Draft job application'
                : purpose === 'partnership'
                  ? 'Draft partnership email'
                  : ''
            return (
              <article className="contact-card" key={contact.contactId}>
                <div className="contact-card-heading">
                  <div>
                    <p className="eyebrow">{contact.companyName}</p>
                    <h2>{contact.contactName || contact.companyName}</h2>
                  </div>
                  <span className={`contact-kind ${contact.founderDirect ? 'founder' : 'department'}`}>
                    {contact.founderDirect ? 'Founder direct' : 'Company department'}
                  </span>
                </div>
                <p className="contact-address">{contact.email}</p>
                <div className="contact-detail"><span>Contact type</span><strong>{contactTypeLabel(contact.contactType)}</strong></div>
                <div className="contact-detail"><span>Public listing</span><strong>{contact.publicationStatus.replaceAll('_', ' ')}</strong></div>
                <div className="contact-detail"><span>Syntax</span><strong>{contact.syntaxStatus.replaceAll('_', ' ')}</strong></div>
                <div className="contact-detail"><span>Domain / MX</span><strong>{contact.domainStatus.replaceAll('_', ' ')}</strong></div>
                <div className="contact-detail"><span>Mailbox</span><strong>{contact.mailboxStatus.replaceAll('_', ' ')}</strong></div>
                <p className="contact-source-description">{contact.sourceDescription}</p>
                <p className="contact-notes">{contact.notes}</p>
                {contact.contactType === 'recruitment_contact' && contact.careersPage && (
                  <p className="contact-warning">This is not confirmed as an application inbox. <a href={contact.careersPage} target="_blank" rel="noreferrer">Visit Atlan careers</a>.</p>
                )}
                <div className="contact-source-row">
                  <span>Last checked {contact.lastCheckedDate}</span>
                  <a href={contact.sourceUrl} target="_blank" rel="noreferrer">Open source <ExternalLink size={13} /></a>
                </div>
                <div className="contact-actions">
                  <button className="secondary-button" onClick={() => void copyEmail(contact)} aria-label={`Copy email ${contact.email}`}>
                    <Copy size={14} />Copy email
                  </button>
                  {draftLabel && <button className="primary-button" onClick={() => onDraft(contact)}>{draftLabel}</button>}
                </div>
              </article>
            )
          })}
          {filtered.length === 0 && <p className="empty-note">No public contacts match this filter.</p>}
        </div>
      )}
    </>
  )
}

function emailToneFrom(value: string): EmailTone {
  if (value === 'Warm' || value === 'Concise') return value
  return 'Professional'
}

function Profile({ profile, auth, onSave, onProfileChange }: {
  profile: CandidateProfile
  auth: AuthSession
  onSave: (profile: CandidateProfile, accountEmail: string) => Promise<void>
  onProfileChange: (profile: CandidateProfile) => void
}) {
  const [draftProfile, setDraftProfile] = useState(profile)
  const [accountEmail, setAccountEmail] = useState(auth.user.email)
  const [resumeName, setResumeName] = useState('')
  const [resumePreview, setResumePreview] = useState('')
  const [resumeError, setResumeError] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const updateText = (field: 'name' | 'contactEmail' | 'phone' | 'education' | 'college' | 'graduationYear' | 'experience', value: string) => {
    const updated = { ...draftProfile, [field]: value, provenance: { ...draftProfile.provenance, [field]: 'manual' as const } }
    setDraftProfile(updated)
    onProfileChange(updated)
  }

  const updateList = (field: 'previousCompanies' | 'jobTitles' | 'skills' | 'projects' | 'interests' | 'preferredRoles' | 'locations', value: string) => {
    const updated = {
      ...draftProfile,
      [field]: value.split(/\r?\n|,/).map((item) => item.trim()).filter(Boolean),
      provenance: { ...draftProfile.provenance, [field]: 'manual' as const },
    }
    setDraftProfile(updated)
    onProfileChange(updated)
  }

  const handleResume = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setResumeError('')
    setResumePreview('')
    setResumeName(file.name)
    try {
      const { extractResume } = await import('./resumeParser')
      const result = await extractResume(file)
      const extracted = result.suggestions
      const updated: CandidateProfile = {
        ...draftProfile,
        ...(extracted.fullName ? { name: extracted.fullName } : {}),
        ...(extracted.contactEmail ? { contactEmail: extracted.contactEmail } : {}),
        ...(extracted.phone ? { phone: extracted.phone } : {}),
        ...(extracted.education ? { education: extracted.education } : {}),
        ...(extracted.college ? { college: extracted.college } : {}),
        ...(extracted.graduationYear ? { graduationYear: extracted.graduationYear } : {}),
        ...(extracted.experience ? { experience: extracted.experience } : {}),
        ...(extracted.previousCompanies ? { previousCompanies: extracted.previousCompanies } : {}),
        ...(extracted.jobTitles ? { jobTitles: extracted.jobTitles } : {}),
        ...(extracted.skills ? { skills: extracted.skills } : {}),
        ...(extracted.projects ? { projects: extracted.projects } : {}),
        ...(extracted.interests ? { interests: extracted.interests } : {}),
        ...(extracted.preferredRoles ? { preferredRoles: extracted.preferredRoles } : {}),
        ...(extracted.locations ? { locations: extracted.locations } : {}),
        provenance: {
          ...draftProfile.provenance,
          ...Object.fromEntries(Object.keys(extracted).map((key) => [key === 'fullName' ? 'name' : key === 'contactEmail' ? 'contactEmail' : key, 'resume'])),
        },
      }
      setDraftProfile(updated)
      onProfileChange(updated)
      setResumePreview(result.text)
      setMessage(`Read ${result.pageCount} page${result.pageCount === 1 ? '' : 's'}. Review every suggested value before saving.`)
    } catch (error) {
      setResumeError(error instanceof Error ? error.message : 'Unable to read this PDF')
      setResumeName('')
    } finally {
      event.target.value = ''
    }
  }

  const saveChanges = async () => {
    setSaving(true)
    setMessage('')
    try {
      await onSave(draftProfile, accountEmail)
      setMessage('Profile saved to your authenticated account.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save profile')
    } finally {
      setSaving(false)
    }
  }

  const sourceLabel = (field: string) => draftProfile.provenance[field] === 'resume' ? 'Suggested from resume — review' : draftProfile.provenance[field] === 'manual' ? 'Manually entered' : 'Not specified'
  const completionFields = [draftProfile.name, draftProfile.college, draftProfile.graduationYear, draftProfile.skills.length, draftProfile.projects.length, draftProfile.preferredRoles.length]
  const completion = Math.round(completionFields.filter(Boolean).length / completionFields.length * 100)
  const initials = draftProfile.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'

  return (
    <>
      <PageHeading eyebrow="Candidate profile" title="My profile" action={<button className="primary-button" onClick={saveChanges} disabled={saving}><Check size={16} />{saving ? 'Saving...' : 'Save changes'}</button>} />
      <div className="profile-grid">
        <aside className="profile-side panel">
          <div className="profile-avatar">{initials}</div><h2>{draftProfile.name || 'Your profile'}</h2><p>Candidate profile</p>
          <div className="completion"><div><span>Profile completion</span><strong>{completion}%</strong></div><div className="progress"><i style={{ width: `${completion}%` }} /></div></div>
          <label className="upload-box"><Upload size={20} /><strong>{resumeName || 'Upload resume'}</strong><span>PDF up to 10 MB · parsed in this browser</span><input type="file" accept="application/pdf,.pdf" onChange={handleResume} /></label>
          {resumeError && <p className="profile-error" role="alert">{resumeError}</p>}
          {resumePreview && <details className="resume-preview"><summary>Review extracted text</summary><pre>{resumePreview.slice(0, 12000)}</pre></details>}
        </aside>
        <div className="profile-form panel">
          <p className="privacy-note">PDFs are parsed in your browser and are not uploaded. Only the profile fields you save are sent to the app server.</p>
          <h2>Account and contact</h2>
          <div className="form-grid">
            <label>Full name <small>{sourceLabel('name')}</small><input value={draftProfile.name} onChange={(event) => updateText('name', event.target.value)} /></label>
            <label>Account email <input type="email" value={accountEmail} onChange={(event) => setAccountEmail(event.target.value)} /><small>Email changes are immediate; this demo does not send a verification link.</small></label>
            <label>Resume contact email <small>{sourceLabel('contactEmail')}</small><input type="email" value={draftProfile.contactEmail} onChange={(event) => updateText('contactEmail', event.target.value)} /></label>
            <label>Phone <small>{sourceLabel('phone')}</small><input value={draftProfile.phone} onChange={(event) => updateText('phone', event.target.value)} /></label>
            <label>College <small>{sourceLabel('college')}</small><input value={draftProfile.college} onChange={(event) => updateText('college', event.target.value)} /></label>
            <label>Graduation year <small>{sourceLabel('graduationYear')}</small><input inputMode="numeric" value={draftProfile.graduationYear} onChange={(event) => updateText('graduationYear', event.target.value)} /></label>
          </div>
          <h2>Education and experience</h2>
          <label className="profile-wide-field">Education <small>{sourceLabel('education')}</small><textarea rows={3} value={draftProfile.education} onChange={(event) => updateText('education', event.target.value)} /></label>
          <label className="profile-wide-field">Experience <small>{sourceLabel('experience')}</small><textarea rows={4} value={draftProfile.experience} onChange={(event) => updateText('experience', event.target.value)} /></label>
          <div className="form-grid">
            <label>Previous companies <small>{sourceLabel('previousCompanies')}</small><textarea rows={3} value={draftProfile.previousCompanies.join('\n')} onChange={(event) => updateList('previousCompanies', event.target.value)} /></label>
            <label>Job titles <small>{sourceLabel('jobTitles')}</small><textarea rows={3} value={draftProfile.jobTitles.join('\n')} onChange={(event) => updateList('jobTitles', event.target.value)} /></label>
          </div>
          <h2>Skills and projects</h2>
          <div className="form-grid">
            <label>Technical skills <small>{sourceLabel('skills')}</small><textarea rows={4} value={draftProfile.skills.join('\n')} onChange={(event) => updateList('skills', event.target.value)} /></label>
            <label>Projects <small>{sourceLabel('projects')}</small><textarea rows={4} value={draftProfile.projects.join('\n')} onChange={(event) => updateList('projects', event.target.value)} /></label>
            <label>Interests <small>{sourceLabel('interests')}</small><textarea rows={3} value={draftProfile.interests.join('\n')} onChange={(event) => updateList('interests', event.target.value)} /></label>
            <label>Preferred roles <small>{sourceLabel('preferredRoles')}</small><textarea rows={3} value={draftProfile.preferredRoles.join('\n')} onChange={(event) => updateList('preferredRoles', event.target.value)} /></label>
            <label>Preferred locations <small>{sourceLabel('locations')}</small><textarea rows={3} value={draftProfile.locations.join('\n')} onChange={(event) => updateList('locations', event.target.value)} /></label>
          </div>
          {message && <p className="profile-message" role="status">{message}</p>}
        </div>
      </div>
    </>
  )
}

function EmailStudio({ startup, contact, savedDraft, accountEmail, profile, saveDraft, generateEmail }: {
  startup: Startup
  contact?: PublicContact
  savedDraft: string
  accountEmail: string
  profile: CandidateProfile
  saveDraft: (startup: Startup, content: string, contactId?: string) => Promise<void>
  generateEmail: (startup: Startup, tone: EmailTone, contact?: PublicContact) => string
}) {
  const [tone, setTone] = useState<EmailTone>('Professional')
  const [draftContent, setDraftContent] = useState(savedDraft)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const emailText = draftContent || generateEmail(startup, tone, contact)
  const contactPurpose = contact ? getContactDraftPurpose(contact) : null
  const generateLabel = contactPurpose === 'founder_outreach'
    ? 'Generate founder outreach'
    : contactPurpose === 'job_application'
      ? 'Generate job application'
      : contactPurpose === 'partnership'
        ? 'Generate partnership email'
        : 'Generate draft'

  const save = async () => {
    setError('')
    try {
      await saveDraft(startup, emailText, contact?.contactId)
      setDraftContent(emailText)
      setMessage('Draft saved to your authenticated account.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save draft')
    }
  }

  const openTestEmail = () => {
    if (!accountEmail) {
      setError('Add an account email before opening a test email.')
      return
    }
    window.location.href = createSelfTestMailtoUrl(accountEmail, emailText)
    setMessage(`Your mail app will open with ${accountEmail} as the only recipient. Review and send it yourself.`)
  }

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(emailText)
      setMessage('Draft copied to clipboard.')
      setError('')
    } catch {
      setError('Clipboard access was denied by this browser.')
    }
  }
  const reasons = matchReasons(startup, profile)

  return (
    <>
      <PageHeading eyebrow={contact ? `${contactTypeLabel(contact.contactType)} · ${contact.email}` : 'Company outreach draft'} title="Review and edit draft" />
      <div className="email-layout">
        <aside className="email-context panel"><h2>Email context</h2><div className="context-company"><div className="startup-logo large">{startup.name[0]}{startup.name[1]}</div><div><strong>{startup.name}</strong><span>{startup.industry}</span></div></div>
          <div className="contact-research">
            <strong>{contact ? (contact.founderDirect ? 'Founder-direct recipient' : 'Company department recipient') : 'Contact selection'}</strong>
            {contact
              ? <><p>{contact.contactName || startup.name}</p><p>{contact.email}</p><p>{contactTypeLabel(contact.contactType)}</p><p>{contact.mailboxStatus.replaceAll('_', ' ')}</p><a href={contact.sourceUrl} target="_blank" rel="noreferrer">Contact source</a></>
              : <p>Not addressed to a company contact. Select a founder, careers, or partnership contact from Email Discovery to create a routed draft.</p>}
            {startup.careersPage && <a href={startup.careersPage} target="_blank" rel="noreferrer">Company careers page</a>}
            {startup.sourceUrl && <a href={startup.sourceUrl} target="_blank" rel="noreferrer">Company source</a>}
          </div>
          <label>Tone<select value={tone} onChange={(event) => setTone(emailToneFrom(event.target.value))}><option>Professional</option><option>Warm</option><option>Concise</option></select></label>
          <div className="evidence-box"><h3>Why this is relevant</h3>{reasons.length ? reasons.map((reason) => <p key={reason}><Check size={14} />{reason}</p>) : <p>Add profile skills, interests, or preferred roles to see evidence-based relevance.</p>}</div>
          <button className="primary-button full" onClick={() => { setDraftContent(generateEmail(startup, tone, contact)); setMessage('Draft generated for the selected contact type. Review it before use.') }}><Sparkles size={16} />{generateLabel}</button>
        </aside>
        <section className="email-editor panel"><div className="editor-heading"><h2>Draft email</h2><div><button className="icon-button" onClick={copyDraft} title="Copy draft" aria-label="Copy draft"><Copy size={16} /></button><button className="secondary-button" onClick={save}>Save draft</button></div></div>
          <textarea className="email-textarea" value={emailText} onChange={(event) => { setDraftContent(event.target.value); setMessage(''); setError('') }} aria-label="Editable email draft" />
          <div className="test-send-note">Test email opens your mail app addressed only to your account email. It is never addressed to a founder.</div>
          <div className="editor-footer"><span>Template uses only saved profile and sourced company fields.</span><div><button className="secondary-button" onClick={openTestEmail}>Open test email to myself</button><button className="primary-button" onClick={save}>Save & review</button></div></div>
          {message && <p className="profile-message" role="status">{message}</p>}
          {error && <p className="profile-error" role="alert">{error}</p>}
        </section>
      </div>
    </>
  )
}

function Outreach({ startups, outreachStatus, updateStatus, outreachFollowups, setView, setSelectedStartupId }: {
  startups: Startup[]
  outreachStatus: Record<string, string>
  updateStatus: (id: string, status: string, nextFollowUpAt?: string) => void
  outreachFollowups: Record<string, string>
  setView: (view: View) => void
  setSelectedStartupId: (id: string) => void
}) {
  const [filter, setFilter] = useState('All')
  const records = Object.entries(outreachStatus)
    .map(([id, status]) => ({ startup: startups.find((item) => item.id === id), status }))
    .filter((record): record is { startup: Startup; status: string } => Boolean(record.startup))
  const visibleRecords = filter === 'All' ? records : records.filter((record) => record.status === filter)
  const count = (status: string) => records.filter((record) => record.status === status).length
  const filters = ['All', 'Saved', 'Draft', 'Contacted', 'Follow-up due', 'Replied']

  return (
    <>
      <PageHeading eyebrow="Outreach tracker" title="Track your conversations" action={<button className="primary-button" onClick={() => setView('Discover')}><Plus size={16} />Find startups</button>} />
      <div className="status-tabs">{filters.map((status) => <button key={status} className={filter === status ? 'active' : ''} onClick={() => setFilter(status)}>{status} <span>{status === 'All' ? records.length : count(status)}</span></button>)}</div>
      <div className="table-panel panel">
        <table><thead><tr><th>Startup</th><th>Founder</th><th>Email</th><th>Status</th><th>Next follow-up</th><th /></tr></thead><tbody>
          {visibleRecords.map(({ startup, status }) => <tr key={startup.id}>
            <td><div className="table-company"><div className="startup-logo">{startup.name.slice(0, 2)}</div><strong>{startup.name}</strong></div></td>
            <td>{startup.founders.map((founder) => founder.name).join(', ') || 'Not listed'}</td>
            <td><span className="email-placeholder">{startup.publicBusinessEmail || contactStatusLabel(startup)}</span></td>
            <td><select className={`status-select status-${status.toLowerCase().replace(/\s+/g, '-')}`} value={status} onChange={(event) => updateStatus(startup.id, event.target.value)}>
              <option>Saved</option><option>Draft</option><option>Test sent</option><option>Contacted</option><option>Follow-up due</option><option>Replied</option><option>Rejected</option><option>Archived</option>
            </select></td>
            <td><input aria-label={`Next follow-up for ${startup.name}`} type="date" value={outreachFollowups[startup.id] || ''} onChange={(event) => updateStatus(startup.id, status, event.target.value)} /></td>
            <td><button className="icon-button" aria-label={`Draft an email for ${startup.name}`} onClick={() => { setSelectedStartupId(startup.id); setView('Email') }}><MoreHorizontal size={17} /></button></td>
          </tr>)}
        </tbody></table>
      </div>
      {visibleRecords.length === 0 && <p className="empty-note">{records.length ? 'No outreach records in this status.' : 'Save a startup or save a draft to start tracking outreach.'}</p>}
    </>
  )
}

function Analytics({ startups, outreachStatus, draftCount, savedCount }: {
  startups: Startup[]
  outreachStatus: Record<string, string>
  draftCount: number
  savedCount: number
}) {
  const foundersCount = startups.reduce((sum, startup) => sum + startup.founders.length, 0)
  const verifiedEmailCount = startups.filter((startup) => startup.emailVerificationStatus === 'publicly_confirmed' && startup.publicBusinessEmail).length
  const statuses = ['Saved', 'Draft', 'Test sent', 'Contacted', 'Follow-up due', 'Replied', 'Rejected', 'Archived']
  const statusCounts = statuses.map((status) => ({ status, count: Object.values(outreachStatus).filter((value) => value === status).length }))
  const maxCount = Math.max(1, ...statusCounts.map((item) => item.count))

  return (
    <>
      <PageHeading eyebrow="Insights" title="Analytics overview" />
      <section className="metrics-grid">
        <Metric icon={<Building2 />} label="Sourced startups" value={String(startups.length)} change="Company source shown per record" color="blue" />
        <Metric icon={<Users />} label="Founder profiles listed" value={String(foundersCount)} change="Personal links only when sourced" color="purple" />
        <Metric icon={<Mail />} label="Publicly confirmed emails" value={String(verifiedEmailCount)} change="No unverified addresses labelled verified" color="amber" />
        <Metric icon={<Check />} label="Saved startups" value={String(savedCount)} change={`${draftCount} saved drafts`} color="green" />
      </section>
      <section className="analytics-grid"><div className="panel chart-panel"><div className="panel-heading"><div><h2>Outreach status distribution</h2><p>Live totals from your account tracker</p></div></div><div className="bar-chart">{statusCounts.map(({ status, count }) => <div key={status}><div className="bar-track"><i style={{ height: `${Math.max(count ? 8 : 0, count / maxCount * 100)}%` }} /></div><span>{status.slice(0, 3)}</span></div>)}</div></div>
      <div className="panel funnel-panel"><div className="panel-heading"><div><h2>Outreach pipeline</h2><p>Counts derived from saved records</p></div></div><div className="funnel">{statusCounts.filter(({ status }) => status !== 'Archived').map(({ status, count }) => <div key={status}><span>{status}</span><strong>{count}</strong><i style={{ width: `${Math.max(0, count / maxCount * 100)}%` }} /></div>)}</div></div></section>
    </>
  )
}

function SettingsPage({ onLogout }: { onLogout: () => void }) {
  return (
    <>
      <PageHeading eyebrow="Account" title="Settings" />
      <div className="settings-grid"><section className="panel settings-panel"><h2>Notification preferences</h2><p className="settings-note">These are saved in this browser only. The prototype does not send push notifications or weekly emails.</p><SettingRow title="Match updates" detail="Show match reminders in this workspace" /><SettingRow title="Follow-up reminders" detail="Show due follow-up dates in this workspace" /><SettingRow title="Weekly summary" detail="Preference only; no email is sent" /></section><section className="panel settings-panel"><h2>Privacy & outreach</h2><p className="settings-note">FounderReach does not send emails automatically. A test email opens your mail app addressed only to your account email; you review and send it yourself. PDFs are parsed in your browser. This prototype stores records in a JSON file; the free Render filesystem is temporary. Do not store sensitive or real personal information.</p><button className="secondary-button" onClick={onLogout}>Log out</button></section></div>
    </>
  )
}

function SettingRow({ title, detail }: { title: string; detail: string }) {
  const key = `fr_setting_${title}`
  const [on, setOn] = useState(() => readSaved(key, true))
  const toggle = () => {
    setOn((current) => {
      const next = !current
      localStorage.setItem(key, JSON.stringify(next))
      return next
    })
  }
  return <div className="setting-row"><div><strong>{title}</strong><span>{detail}</span></div><button className={`toggle ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${title} preference`} onClick={toggle}><i /></button></div>
}

export default App
