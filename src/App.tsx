import { useMemo, useState } from 'react'
import {
  BarChart3, Bell, BriefcaseBusiness, Building2, Check, ChevronDown,
  CircleUserRound, ClipboardCheck, Copy, Download, FileText, LayoutDashboard,
  Mail, Menu, MoreHorizontal, Plus, Search, Settings, Sparkles, Upload,
  Users, X,
} from 'lucide-react'
import './App.css'

type View = 'Dashboard' | 'Discover' | 'Profile' | 'Email' | 'Outreach' | 'Analytics' | 'Settings'

type AuthUser = { id: string; name: string; email: string }
type AuthSession = { token: string; user: AuthUser }

type Startup = {
  id: number
  name: string
  industry: string
  location: string
  stage: string
  description: string
  website: string
  founder: string
  role: string
  linkedin: string
  score: number
  skills: string[]
  hiring: boolean
}

const startups: Startup[] = [
  { id: 1, name: 'Sarvam AI', industry: 'Generative AI', location: 'Bengaluru', stage: 'Series A', description: 'Building sovereign generative AI models and language technology for India.', website: 'https://www.sarvam.ai', founder: 'Pratyush Kumar', role: 'Co-founder', linkedin: 'https://www.linkedin.com/company/sarvam-ai/', score: 96, skills: ['Python', 'LLMs', 'PyTorch'], hiring: true },
  { id: 2, name: 'Razorpay', industry: 'Fintech', location: 'Bengaluru', stage: 'Series H', description: 'Payment gateway, banking and financial services platform for Indian businesses.', website: 'https://razorpay.com', founder: 'Harshil Mathur', role: 'CEO & Co-founder', linkedin: 'https://www.linkedin.com/company/razorpay/', score: 91, skills: ['React', 'Node.js', 'APIs'], hiring: true },
  { id: 3, name: 'Groww', industry: 'Fintech', location: 'Bengaluru', stage: 'Series E', description: 'Online investment platform focused on stocks, mutual funds and wealth products.', website: 'https://groww.in', founder: 'Lalit Keshre', role: 'CEO & Co-founder', linkedin: 'https://www.linkedin.com/company/groww/', score: 88, skills: ['React', 'TypeScript', 'Data'], hiring: true },
  { id: 4, name: 'Swiggy', industry: 'Consumer Tech', location: 'Bengaluru', stage: 'Public', description: 'Online food delivery and quick commerce platform serving Indian cities.', website: 'https://www.swiggy.com', founder: 'Sriharsha Majety', role: 'MD & CEO', linkedin: 'https://www.linkedin.com/company/swiggy/', score: 84, skills: ['Java', 'React', 'Systems'], hiring: true },
  { id: 5, name: 'Fractal', industry: 'Enterprise AI', location: 'Mumbai', stage: 'Private', description: 'Enterprise artificial intelligence and analytics company focused on decision intelligence.', website: 'https://fractal.ai', founder: 'Srikanth Velamakanni', role: 'Co-founder & CEO', linkedin: 'https://www.linkedin.com/company/fractal-analytics/', score: 82, skills: ['Python', 'ML', 'Analytics'], hiring: true },
  { id: 6, name: 'Zerodha', industry: 'Fintech', location: 'Bengaluru', stage: 'Bootstrapped', description: 'Technology-led brokerage platform for stocks, mutual funds and derivatives.', website: 'https://zerodha.com', founder: 'Nithin Kamath', role: 'CEO & Founder', linkedin: 'https://www.linkedin.com/company/zerodha/', score: 79, skills: ['Go', 'React', 'Systems'], hiring: false },
]

const navItems: { label: View; icon: typeof LayoutDashboard }[] = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Discover', icon: Search },
  { label: 'Profile', icon: CircleUserRound },
  { label: 'Email', icon: Mail },
  { label: 'Outreach', icon: ClipboardCheck },
  { label: 'Analytics', icon: BarChart3 },
]

function readSaved<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) as T : fallback
  } catch {
    return fallback
  }
}

function userStorageKey(userId: string | undefined, key: string) {
  return `fr_${userId || 'guest'}_${key}`
}

function App() {
  const [auth, setAuth] = useState<AuthSession | null>(() => readSaved<AuthSession | null>('fr_auth', null))
  const [view, setView] = useState<View>('Dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [savedIds, setSavedIds] = useState<number[]>(() => readSaved(userStorageKey(auth?.user.id, 'saved'), []))
  const [selectedStartup, setSelectedStartup] = useState<Startup>(startups[0])
  const [search, setSearch] = useState('')
  const [industry, setIndustry] = useState('All industries')
  const [profileName, setProfileName] = useState(() => auth?.user.name || readSaved(userStorageKey(auth?.user.id, 'name'), 'Aarav Sharma'))
  const [profileEmail, setProfileEmail] = useState(() => auth?.user.email || readSaved(userStorageKey(auth?.user.id, 'email'), ''))
  const [draft, setDraft] = useState(() => readSaved(userStorageKey(auth?.user.id, 'draft'), ''))
  const [outreachStatus, setOutreachStatus] = useState(() => readSaved<Record<number, string>>(userStorageKey(auth?.user.id, 'status'), {}))

  const filteredStartups = useMemo(() => startups.filter((startup) => {
    const matchesSearch = `${startup.name} ${startup.description} ${startup.skills.join(' ')}`.toLowerCase().includes(search.toLowerCase())
    const matchesIndustry = industry === 'All industries' || startup.industry === industry
    return matchesSearch && matchesIndustry
  }), [search, industry])

  const toggleSaved = (id: number) => {
    setSavedIds((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      localStorage.setItem(userStorageKey(auth?.user.id, 'saved'), JSON.stringify(next))
      return next
    })
  }

  const generateEmail = (startup = selectedStartup, tone = 'Professional') => {
    const prefix = tone === 'Warm' ? 'Hi' : 'Dear'
    const text = `Subject: Interest in contributing to ${startup.name}\n\n${prefix} ${startup.founder},\n\nI came across ${startup.name} and was particularly interested in your work in ${startup.industry.toLowerCase()}.\n\nI am an AI and machine learning graduate with practical experience in Python, machine learning and applied projects. I believe this experience could be relevant to the work ${startup.name} is doing.\n\nI would appreciate an opportunity to discuss any suitable entry-level opportunities.\n\nThank you for your time.\n\nRegards,\n${profileName}`
    setDraft(text)
    localStorage.setItem(userStorageKey(auth?.user.id, 'draft'), JSON.stringify(text))
  }

  const updateStatus = (id: number, status: string) => {
    setOutreachStatus((current) => {
      const next = { ...current, [id]: status }
      localStorage.setItem(userStorageKey(auth?.user.id, 'status'), JSON.stringify(next))
      return next
    })
  }

  const exportCsv = () => {
    const header = 'name,website,industry,location,stage,founder,founder_role,linkedin,source_url,email_status\n'
    const rows = startups.map((item) => `${item.name},${item.website},${item.industry},${item.location},${item.stage},${item.founder},${item.role},${item.linkedin},${item.website},not_provided`).join('\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([header + rows], { type: 'text/csv' }))
    link.download = 'founderreach-startups.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  const saveSession = (session: AuthSession) => {
    setAuth(session)
    setProfileName(session.user.name)
    setProfileEmail(session.user.email)
    setSavedIds(readSaved(userStorageKey(session.user.id, 'saved'), []))
    setDraft(readSaved(userStorageKey(session.user.id, 'draft'), ''))
    setOutreachStatus(readSaved(userStorageKey(session.user.id, 'status'), {}))
    localStorage.setItem('fr_auth', JSON.stringify(session))
  }

  const logout = () => {
    setAuth(null)
    localStorage.removeItem('fr_auth')
  }

  if (!auth) {
    return <AuthScreen onAuthenticated={saveSession} />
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
            <button key={label} className={`nav-item ${view === label ? 'active' : ''}`} onClick={() => { setView(label); setMobileOpen(false) }}>
              <Icon size={18} /><span>{label}</span>
              {label === 'Discover' && <span className="nav-count">6</span>}
            </button>
          ))}
          <p className="nav-label nav-label-second">Account</p>
          <button className={`nav-item ${view === 'Settings' ? 'active' : ''}`} onClick={() => { setView('Settings'); setMobileOpen(false) }}><Settings size={18} /><span>Settings</span></button>
        </nav>
        <div className="sidebar-footer">
          <div className="mini-avatar">AS</div>
          <div><strong>{profileName}</strong><span>Free plan</span></div>
          <MoreHorizontal size={18} />
        </div>
      </aside>

      {mobileOpen && <button className="overlay" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="global-search"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search startups, founders or skills" /></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notifications"><Bell size={18} /><span className="notification-dot" /></button>
            <button className="top-profile" onClick={() => setView('Profile')}><div className="mini-avatar">AS</div><span>{profileName}</span><ChevronDown size={15} /></button>
          </div>
        </header>

        <div className="content">
          {view === 'Dashboard' && (
            <Dashboard
              name={profileName}
              savedIds={savedIds}
              setView={setView}
              setSelectedStartup={setSelectedStartup}
            />
          )}
          {view === 'Discover' && (
            <Discover
              startups={filteredStartups}
              search={search}
              setSearch={setSearch}
              industry={industry}
              setIndustry={setIndustry}
              savedIds={savedIds}
              toggleSaved={toggleSaved}
              setSelectedStartup={setSelectedStartup}
              setView={setView}
              exportCsv={exportCsv}
            />
          )}
          {view === 'Profile' && (
            <Profile
              profileName={profileName}
              profileEmail={profileEmail}
              setProfileName={(name) => { setProfileName(name); localStorage.setItem(userStorageKey(auth.user.id, 'name'), JSON.stringify(name)) }}
              auth={auth}
              onEmailChanged={(session) => {
                saveSession(session)
                setProfileEmail(session.user.email)
              }}
            />
          )}
          {view === 'Email' && (
            <EmailStudio startup={selectedStartup} draft={draft} setDraft={(value) => { setDraft(value); localStorage.setItem(userStorageKey(auth.user.id, 'draft'), JSON.stringify(value)) }} generateEmail={generateEmail} profileName={profileName} />
          )}
          {view === 'Outreach' && (
            <Outreach savedIds={savedIds} outreachStatus={outreachStatus} updateStatus={updateStatus} setView={setView} setSelectedStartup={setSelectedStartup} />
          )}
          {view === 'Analytics' && <Analytics savedCount={savedIds.length} />}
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

function Dashboard({ name, savedIds, setView, setSelectedStartup }: {
  name: string
  savedIds: number[]
  setView: (view: View) => void
  setSelectedStartup: (startup: Startup) => void
}) {
  return (
    <>
      <PageHeading eyebrow="Monday, 7 December" title={`Good morning, ${name.split(' ')[0]} 👋`} action={<button className="primary-button" onClick={() => setView('Discover')}><Plus size={17} />Find startups</button>} />
      <section className="metrics-grid">
        <Metric icon={<Building2 />} label="Startups discovered" value="6" change="+2 this week" color="blue" />
        <Metric icon={<Sparkles />} label="AI matches" value="12" change="4 strong matches" color="purple" />
        <Metric icon={<FileText />} label="Emails drafted" value="3" change="2 ready to review" color="amber" />
        <Metric icon={<Mail />} label="Outreach tracked" value="5" change="1 follow-up due" color="green" />
      </section>
      <section className="dashboard-grid">
        <div className="panel match-panel">
          <div className="panel-heading"><div><h2>Top startup matches</h2><p>Based on your profile and preferences</p></div><button className="text-button" onClick={() => setView('Discover')}>View all</button></div>
          <div className="startup-list">
            {startups.slice(0, 4).map((startup) => (
              <button key={startup.id} className="startup-row" onClick={() => { setSelectedStartup(startup); setView('Discover') }}>
                <div className="startup-logo">{startup.name[0]}{startup.name[1]}</div>
                <div className="startup-row-main"><strong>{startup.name}</strong><span>{startup.industry} · {startup.location}</span></div>
                <div className="match-score"><strong>{startup.score}%</strong><span>match</span></div>
                <ChevronDown size={17} className="row-chevron" />
              </button>
            ))}
          </div>
        </div>
        <div className="panel activity-panel">
          <div className="panel-heading"><div><h2>Outreach activity</h2><p>Your recent progress</p></div></div>
          <div className="donut-wrap">
            <div className="donut"><div><strong>5</strong><span>total</span></div></div>
            <div className="legend"><div><i className="legend-draft" />Draft <strong>2</strong></div><div><i className="legend-saved" />Saved <strong>{savedIds.length}</strong></div><div><i className="legend-replied" />Replied <strong>1</strong></div></div>
          </div>
        </div>
      </section>
      <section className="panel next-panel">
        <div className="next-icon"><Sparkles size={21} /></div>
        <div><p className="eyebrow">Recommended next step</p><h3>Complete your candidate profile</h3><span>Add projects and preferred roles to improve your startup matches.</span></div>
        <button className="secondary-button" onClick={() => setView('Profile')}>Complete profile</button>
      </section>
    </>
  )
}

function Metric({ icon, label, value, change, color }: { icon: React.ReactNode; label: string; value: string; change: string; color: string }) {
  return <div className="metric-card"><div className={`metric-icon ${color}`}>{icon}</div><div><span>{label}</span><strong>{value}</strong><small>{change}</small></div></div>
}

function Discover({ startups: items, search, setSearch, industry, setIndustry, savedIds, toggleSaved, setSelectedStartup, setView, exportCsv }: {
  startups: Startup[]
  search: string
  setSearch: (value: string) => void
  industry: string
  setIndustry: (value: string) => void
  savedIds: number[]
  toggleSaved: (id: number) => void
  setSelectedStartup: (startup: Startup) => void
  setView: (view: View) => void
  exportCsv: () => void
}) {
  return (
    <>
      <PageHeading eyebrow="Startup discovery" title="Explore opportunities" action={<button className="secondary-button" onClick={exportCsv}><Download size={16} />Export CSV</button>} />
      <div className="filters-bar">
        <div className="filter-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search companies" /></div>
        <select value={industry} onChange={(event) => setIndustry(event.target.value)}><option>All industries</option>{Array.from(new Set(startups.map((item) => item.industry))).map((item) => <option key={item}>{item}</option>)}</select>
        <button className="filter-button">Location <ChevronDown size={14} /></button>
        <button className="filter-button">Stage <ChevronDown size={14} /></button>
        <span className="result-count">{items.length} results</span>
      </div>
      <div className="discover-grid">
        {items.map((startup) => (
          <article className="company-card" key={startup.id}>
            <div className="company-card-top"><div className="startup-logo large">{startup.name[0]}{startup.name[1]}</div><button className={`save-button ${savedIds.includes(startup.id) ? 'saved' : ''}`} onClick={() => toggleSaved(startup.id)} aria-label="Save startup"><Check size={16} /></button></div>
            <div className="company-name"><div><h3>{startup.name}</h3><a href={startup.website} target="_blank" rel="noreferrer">{new URL(startup.website).hostname}</a></div><div className="match-pill">{startup.score}% match</div></div>
            <p className="company-description">{startup.description}</p>
            <div className="tag-row">{startup.skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
            <div className="company-meta"><span><Building2 size={14} />{startup.location}</span><span><BriefcaseBusiness size={14} />{startup.stage}</span></div>
            <button className="card-action" onClick={() => { setSelectedStartup(startup); setView('Email') }}>View & draft email <ChevronDown size={15} /></button>
          </article>
        ))}
      </div>
    </>
  )
}

function Profile({ profileName, profileEmail, setProfileName, auth, onEmailChanged }: {
  profileName: string
  profileEmail: string
  setProfileName: (name: string) => void
  auth: AuthSession
  onEmailChanged: (session: AuthSession) => void
}) {
  const [skills, setSkills] = useState(['Python', 'Machine Learning', 'React', 'SQL'])
  const [resumeName, setResumeName] = useState('')
  const [email, setEmail] = useState(profileEmail)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const saveChanges = async () => {
    setSaving(true)
    setMessage('')
    try {
      const emailResponse = await fetch('/api/auth/email', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
        body: JSON.stringify({ email }),
      })
      const emailData = await emailResponse.json()
      if (!emailResponse.ok) throw new Error(emailData.error || 'Unable to change email')

      await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${emailData.token}` },
        body: JSON.stringify({ name: profileName, email: emailData.user.email, skills }),
      })
      onEmailChanged(emailData)
      localStorage.setItem(userStorageKey(auth.user.id, 'email'), JSON.stringify(emailData.user.email))
      setMessage('Changes saved securely.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save changes')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeading eyebrow="Candidate profile" title="My profile" action={<button className="primary-button" onClick={saveChanges} disabled={saving}><Check size={16} />{saving ? 'Saving...' : 'Save changes'}</button>} />
      <div className="profile-grid">
        <aside className="profile-side panel">
          <div className="profile-avatar">AS</div><h2>{profileName}</h2><p>AI / ML Graduate</p>
          <div className="completion"><div><span>Profile completion</span><strong>72%</strong></div><div className="progress"><i style={{ width: '72%' }} /></div></div>
          <button className="upload-box" onClick={() => setResumeName('aarav-sharma-resume.pdf')}><Upload size={20} /><strong>{resumeName || 'Upload resume'}</strong><span>PDF up to 10 MB</span></button>
        </aside>
        <div className="profile-form panel">
          <h2>Personal information</h2>
          <div className="form-grid">
            <label>Full name<input value={profileName} onChange={(event) => setProfileName(event.target.value)} /></label>
            <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>College<input defaultValue="Pune Institute of Technology" /></label>
            <label>Graduation year<input defaultValue="2026" /></label>
          </div>
          <h2>Skills</h2>
          <div className="editable-tags">{skills.map((skill) => <button key={skill} onClick={() => setSkills(skills.filter((item) => item !== skill))}>{skill}<X size={12} /></button>)}</div>
          <button className="add-tag" onClick={() => setSkills([...skills, 'New skill'])}><Plus size={14} />Add skill</button>
          <h2>Projects</h2>
          <div className="project-row"><div className="project-icon"><Sparkles size={18} /></div><div><strong>AI Resume Screener</strong><span>Python, NLP, Streamlit</span></div><button><MoreHorizontal size={17} /></button></div>
          <h2>Preferences</h2>
          <div className="form-grid"><label>Preferred role<select><option>AI / ML Engineer</option><option>Full-stack Developer</option></select></label><label>Work preference<select><option>Hybrid</option><option>Remote</option><option>Office</option></select></label></div>
          {message && <p className="profile-message">{message}</p>}
        </div>
      </div>
    </>
  )
}

function EmailStudio({ startup, draft, setDraft, generateEmail, profileName }: {
  startup: Startup
  draft: string
  setDraft: (value: string) => void
  generateEmail: (startup: Startup, tone: string) => void
  profileName: string
}) {
  const [tone, setTone] = useState('Professional')
  const initialDraft = `Subject: Interest in contributing to ${startup.name}\n\nDear ${startup.founder},\n\nI came across ${startup.name} and was particularly interested in your work in ${startup.industry.toLowerCase()}.\n\nI am an AI and machine learning graduate with practical experience in Python, machine learning and applied projects. I believe this experience could be relevant to the work ${startup.name} is doing.\n\nI would appreciate an opportunity to discuss any suitable entry-level opportunities.\n\nThank you for your time.\n\nRegards,\n${profileName}`
  const emailText = draft || initialDraft
  return (
    <>
      <PageHeading eyebrow="AI email generator" title="Personalised outreach" />
      <div className="email-layout">
        <aside className="email-context panel"><h2>Email context</h2><div className="context-company"><div className="startup-logo large">{startup.name[0]}{startup.name[1]}</div><div><strong>{startup.name}</strong><span>{startup.industry}</span></div></div>
          <label>Founder<textarea defaultValue={`${startup.founder} — ${startup.role}`} /></label>
          <label>Tone<select value={tone} onChange={(event) => setTone(event.target.value)}><option>Professional</option><option>Warm</option><option>Concise</option></select></label>
          <div className="evidence-box"><h3>Why this matches</h3><p><Check size={14} />Python and ML experience is relevant</p><p><Check size={14} />Project work aligns with {startup.industry}</p><p><Check size={14} />Candidate location preference matches</p></div>
          <button className="primary-button full" onClick={() => generateEmail(startup, tone)}><Sparkles size={16} />Regenerate</button>
        </aside>
        <section className="email-editor panel"><div className="editor-heading"><h2>Draft email</h2><div><button className="icon-button" onClick={async () => { await navigator.clipboard.writeText(emailText) }} title="Copy"><Copy size={16} /></button><button className="secondary-button" onClick={() => setDraft(emailText)}>Save draft</button></div></div><textarea className="email-textarea" value={emailText} onChange={(event) => setDraft(event.target.value)} /><div className="editor-footer"><span>Personalised from verified profile fields</span><button className="primary-button" onClick={() => setDraft(emailText)}>Save & review</button></div></section>
      </div>
    </>
  )
}

function Outreach({ savedIds, outreachStatus, updateStatus, setView, setSelectedStartup }: {
  savedIds: number[]
  outreachStatus: Record<number, string>
  updateStatus: (id: number, status: string) => void
  setView: (view: View) => void
  setSelectedStartup: (startup: Startup) => void
}) {
  return (
    <>
      <PageHeading eyebrow="Outreach tracker" title="Track your conversations" action={<button className="primary-button" onClick={() => setView('Discover')}><Plus size={16} />Add outreach</button>} />
      <div className="status-tabs"><button className="active">All <span>5</span></button><button>Draft <span>2</span></button><button>Contacted <span>1</span></button><button>Replied <span>1</span></button></div>
      <div className="table-panel panel">
        <table><thead><tr><th>Startup</th><th>Founder</th><th>Email</th><th>Status</th><th>Next follow-up</th><th /></tr></thead><tbody>
          {startups.slice(0, 5).map((startup, index) => <tr key={startup.id}><td><div className="table-company"><div className="startup-logo">{startup.name[0]}{startup.name[1]}</div><strong>{startup.name}</strong></div></td><td>{startup.founder}</td><td><span className="email-placeholder">{startup.id % 2 ? 'Not provided' : 'Public contact not found'}</span></td><td><select className={`status-select status-${(outreachStatus[startup.id] || (index === 0 ? 'Draft' : 'Saved')).toLowerCase()}`} value={outreachStatus[startup.id] || (index === 0 ? 'Draft' : 'Saved')} onChange={(event) => updateStatus(startup.id, event.target.value)}><option>Recommended</option><option>Saved</option><option>Draft</option><option>Test sent</option><option>Contacted</option><option>Follow-up due</option><option>Replied</option><option>Rejected</option><option>Archived</option></select></td><td>{index === 1 ? '12 Dec' : '—'}</td><td><button className="icon-button" onClick={() => { setSelectedStartup(startup); setView('Email') }}><MoreHorizontal size={17} /></button></td></tr>)}
        </tbody></table>
      </div>
      {savedIds.length === 0 && <p className="empty-note">No saved startups yet.</p>}
    </>
  )
}

function Analytics({ savedCount }: { savedCount: number }) {
  return (
    <>
      <PageHeading eyebrow="Insights" title="Analytics overview" />
      <section className="metrics-grid">
        <Metric icon={<Building2 />} label="Startups in database" value="6" change="Demo dataset" color="blue" />
        <Metric icon={<Users />} label="Founders discovered" value="6" change="Names sourced" color="purple" />
        <Metric icon={<Mail />} label="Verified emails" value="0" change="No emails fabricated" color="amber" />
        <Metric icon={<Check />} label="Saved startups" value={String(savedCount)} change="In local workspace" color="green" />
      </section>
      <section className="analytics-grid"><div className="panel chart-panel"><div className="panel-heading"><div><h2>Match distribution</h2><p>Startups by match score</p></div></div><div className="bar-chart">{[96, 91, 88, 84, 82, 79].map((value, index) => <div key={value}><div className="bar-track"><i style={{ height: `${value}%` }} /></div><span>{index + 1}</span></div>)}</div></div>
      <div className="panel funnel-panel"><div className="panel-heading"><div><h2>Outreach funnel</h2><p>Current pipeline</p></div></div><div className="funnel"><div><span>Recommended</span><strong>6</strong><i style={{ width: '100%' }} /></div><div><span>Saved</span><strong>{savedCount}</strong><i style={{ width: `${Math.max(20, savedCount * 30)}%` }} /></div><div><span>Draft</span><strong>2</strong><i style={{ width: '34%' }} /></div><div><span>Replied</span><strong>1</strong><i style={{ width: '17%' }} /></div></div></div></section>
    </>
  )
}

function SettingsPage({ onLogout }: { onLogout: () => void }) {
  return (
    <>
      <PageHeading eyebrow="Account" title="Settings" />
      <div className="settings-grid"><section className="panel settings-panel"><h2>Notifications</h2><SettingRow title="Match updates" detail="Notify me when strong matches are found" /><SettingRow title="Follow-up reminders" detail="Remind me before the next outreach follow-up" /><SettingRow title="Weekly summary" detail="Receive a weekly progress report" /></section><section className="panel settings-panel"><h2>Privacy & outreach</h2><p className="settings-note">FounderReach never automatically sends email to real addresses. Test sending is intentionally disabled. Your profile and drafts are tied to your authenticated account.</p><button className="secondary-button" onClick={onLogout}>Log out</button></section></div>
    </>
  )
}

function SettingRow({ title, detail }: { title: string; detail: string }) {
  const [on, setOn] = useState(true)
  return <div className="setting-row"><div><strong>{title}</strong><span>{detail}</span></div><button className={`toggle ${on ? 'on' : ''}`} onClick={() => setOn(!on)}><i /></button></div>
}

export default App
