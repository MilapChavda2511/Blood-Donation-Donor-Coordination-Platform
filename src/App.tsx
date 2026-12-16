import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Clock3,
  Droplet,
  Eye,
  EyeOff,
  Heart,
  HeartHandshake,
  HeartPulse,
  Home,
  Info,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Siren,
  Sparkles,
  UserRound,
  UserRoundPlus,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { type BloodGroup, type BloodRequest, type Donor } from './data'
import {
  createBloodRequest,
  createDonor,
  acceptBloodRequestOffer,
  declineBloodRequestOffer,
  getBloodRequests,
  getDonors,
  getMyBloodRequests,
  getMyDonors,
  getMyOffers,
  loginWithApi,
  logoutFromApi,
  markBloodRequestFulfilled,
  registerWithApi,
  respondToBloodRequest,
  updateBloodRequestVerification,
  updateMyDonor,
  type ApiUser,
  type BloodRequestRecord,
  type CreateBloodRequestInput,
  type CreateDonorInput,
  type DonorRecord,
  type MyDonorRecord,
  type MyOfferRecord,
  type OwnedBloodRequestRecord,
} from './api'
import './App.css'

const bloodGroups: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const donorDraftStorageKey = 'lifelink_donor_draft'
const locationOptions = [
  'Mumbai, India',
  'Pune, India',
  'Ahmedabad, India',
  'New Delhi, India',
  'Bengaluru, India',
  'Hyderabad, India',
  'Chennai, India',
  'Kolkata, India',
]
const todayLabel = new Intl.DateTimeFormat('en', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}).format(new Date()).toUpperCase()

const donorCompatibility: Record<BloodGroup, BloodGroup[]> = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': bloodGroups,
  'AB-': ['A-', 'B-', 'AB-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-'],
}

type NavItem = {
  label: string
  to: string
  icon: LucideIcon
}

const navigation: NavItem[] = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'About us', to: '/about', icon: Info },
  { label: 'Donor directory', to: '/donors', icon: Search },
  { label: 'Blood requests', to: '/requests', icon: ClipboardList },
  { label: 'My coordination', to: '/coordination', icon: UsersRound },
  { label: 'Become a donor', to: '/become-a-donor', icon: HeartHandshake },
  { label: 'Donor settings', to: '/donor-settings', icon: ShieldCheck },
]

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

const donorTones = ['tone-blue', 'tone-rose', 'tone-green', 'tone-violet', 'tone-gold', 'tone-coral']

function toDonor(record: DonorRecord): Donor {
  return {
    id: record.id,
    name: record.name,
    initials: initials(record.name),
    bloodGroup: record.blood_group,
    city: record.city,
    area: record.area,
    distance: 'Community',
    lastDonation: 'Donation history not provided',
    verified: record.verified,
    available: record.available,
    tone: donorTones[record.id % donorTones.length],
  }
}

function timeAgo(value: string) {
  const elapsedSeconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000)
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 60) return 'Just now'
  if (elapsedSeconds < 3600) return `${Math.floor(elapsedSeconds / 60)} min ago`
  if (elapsedSeconds < 86400) return `${Math.floor(elapsedSeconds / 3600)} hr ago`
  return `${Math.floor(elapsedSeconds / 86400)} days ago`
}

function toBloodRequest(record: BloodRequestRecord): BloodRequest {
  return {
    id: record.id,
    patient: record.patient,
    initials: initials(record.patient),
    bloodGroup: record.blood_group,
    hospital: record.hospital,
    city: record.city,
    units: record.units,
    urgency: record.urgency,
    neededBy: record.needed_by,
    createdAt: timeAgo(record.created_at),
    status: record.status,
    verificationStatus: record.verification_status,
    responseCount: record.responses_count ?? 0,
    hasResponded: record.has_responded ?? false,
    pendingDonorIds: record.pending_donor_ids ?? [],
    hasDonated: record.has_donated ?? false,
    offeredUnits: record.offered_units ?? 0,
    acceptedUnits: record.accepted_units ?? 0,
    remainingUnits: record.remaining_units ?? record.units,
    isOwner: record.is_owner ?? false,
    isContactable: record.is_contactable ?? false,
  }
}

function savedApiToken() {
  return localStorage.getItem('lifelink_token') || sessionStorage.getItem('lifelink_token') || undefined
}

function App() {
  return (
    <BrowserRouter>
      <Platform />
    </BrowserRouter>
  )
}

function Platform() {
  const [donors, setDonors] = useState<Donor[]>([])
  const [requests, setRequests] = useState<BloodRequest[]>([])
  const [ownedRequests, setOwnedRequests] = useState<OwnedBloodRequestRecord[]>([])
  const [myOffers, setMyOffers] = useState<MyOfferRecord[]>([])
  const [myDonors, setMyDonors] = useState<MyDonorRecord[]>([])
  const [toast, setToast] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('lifelink_read_notifications') || '[]') as string[]
    } catch {
      return []
    }
  })
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem('lifelink_location') || 'Mumbai, India')
  const [locationDraft, setLocationDraft] = useState(selectedLocation)
  const [locationMenuOpen, setLocationMenuOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState('')
  const [currentUser, setCurrentUser] = useState<ApiUser | null>(() => {
    const savedUser = localStorage.getItem('lifelink_current_user') || sessionStorage.getItem('lifelink_current_user')
    const token = localStorage.getItem('lifelink_token') || sessionStorage.getItem('lifelink_token')
    if (!token) return null
    try {
      return savedUser ? JSON.parse(savedUser) as ApiUser : null
    } catch {
      return null
    }
  })
  const location = useLocation()
  const navigate = useNavigate()
  const pageTitles: Record<string, string> = {
    '/': 'Home',
    '/about': 'About us',
    '/donors': 'Donor directory',
    '/requests': 'Blood requests',
    '/coordination': 'My coordination',
    '/become-a-donor': 'Become a donor',
    '/donor-settings': 'Donor settings',
  }
  const pageTitle = pageTitles[location.pathname] ?? 'Overview'

  const notifications = useMemo(() => {
    const items: Array<{
      id: string
      title: string
      description: string
      tone: 'urgent' | 'offer' | 'status' | 'reminder'
    }> = []

    ownedRequests.forEach((request) => {
      const pendingCount = request.responses.filter((response) => response.status === 'Pending').length
      if (pendingCount > 0) {
        items.push({
          id: `request-offers-${request.id}`,
          title: `${pendingCount} new donor ${pendingCount === 1 ? 'offer' : 'offers'}`,
          description: `${request.blood_group} request at ${request.hospital}`,
          tone: 'offer',
        })
      }
      if (request.status === 'Fulfilled') {
        items.push({
          id: `request-fulfilled-${request.id}`,
          title: 'Blood request fulfilled',
          description: `${request.blood_group} units at ${request.hospital}`,
          tone: 'status',
        })
      }
    })

    myOffers.forEach((offer) => {
      if (offer.status === 'Accepted') {
        items.push({
          id: `offer-accepted-${offer.id}`,
          title: 'Your donor offer was accepted',
          description: `${offer.units_accepted ?? offer.units_offered} unit(s) for ${offer.request.hospital}, ${offer.request.city}`,
          tone: 'status',
        })
      } else if (offer.status === 'Declined') {
        items.push({
          id: `offer-declined-${offer.id}`,
          title: 'Your donor offer was declined',
          description: `${offer.request.blood_group} request at ${offer.request.hospital}`,
          tone: 'status',
        })
      }
    })

    requests
      .filter((request) => request.urgency === 'Urgent' && request.status === 'Open')
      .slice(0, 3)
      .forEach((request) => {
        items.push({
          id: `urgent-request-${request.id}`,
          title: 'Urgent blood request',
          description: `${request.bloodGroup} needed at ${request.hospital}, ${request.city}`,
          tone: 'urgent',
        })
      })

    const reminderDonors = myDonors.filter((donor) => donor.email_reminders)
    if (reminderDonors.length > 0) {
      items.push({
        id: 'availability-reminder',
        title: 'Availability reminders are active',
        description: `Reminders are enabled for ${reminderDonors.length} donor profile(s)`,
        tone: 'reminder',
      })
    }

    return items
  }, [ownedRequests, myOffers, requests, myDonors])

  const unreadNotifications = notifications.filter((item) => !readNotificationIds.includes(item.id)).length

  function notify(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 3200)
  }

  async function loadPrivateData(token: string) {
    const [donorResult, ownedRequestRecords, offers] = await Promise.all([
      getMyDonors(token),
      getMyBloodRequests(token),
      getMyOffers(token),
    ])
    return {
      donors: donorResult.donors,
      requests: ownedRequestRecords,
      offers,
    }
  }

  function applyPrivateData(data: Awaited<ReturnType<typeof loadPrivateData>>) {
    setMyDonors(data.donors)
    setOwnedRequests(data.requests)
    setMyOffers(data.offers)
  }

  async function refreshPrivateData(token: string) {
    applyPrivateData(await loadPrivateData(token))
  }

  async function refreshPublicRequests(token?: string) {
    const records = await getBloodRequests(token)
    setRequests(records.map(toBloodRequest))
  }

  function refreshAll(token: string) {
    refreshPublicRequests(token).catch((error: unknown) => notify(error instanceof Error ? `Could not refresh requests: ${error.message}` : 'Could not refresh requests.'))
    refreshPrivateData(token).catch((error: unknown) => notify(error instanceof Error ? `Could not refresh your coordination details: ${error.message}` : 'Could not refresh your coordination details.'))
  }

  useEffect(() => {
    let active = true
    const token = savedApiToken()

    getDonors()
      .then((records) => {
        if (active) setDonors(records.map(toDonor))
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? `Could not load donors: ${error.message}` : 'Could not load donors.')
      })

    getBloodRequests(token)
      .then((records) => {
        if (active) setRequests(records.map(toBloodRequest))
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? `Could not load blood requests: ${error.message}` : 'Could not load blood requests.')
      })

    if (token) {
      loadPrivateData(token).then((data) => {
        if (active) applyPrivateData(data)
      }).catch((error: unknown) => {
        if (active) notify(error instanceof Error ? `Could not load your coordination details: ${error.message}` : 'Could not load your coordination details.')
      })
    }

    return () => {
      active = false
    }
  }, [])

  function login(user: ApiUser, token: string, remember: boolean) {
    setCurrentUser(user)
    const storage = remember ? localStorage : sessionStorage
    const otherStorage = remember ? sessionStorage : localStorage
    storage.setItem('lifelink_current_user', JSON.stringify(user))
    storage.setItem('lifelink_token', token)
    otherStorage.removeItem('lifelink_current_user')
    otherStorage.removeItem('lifelink_token')
    getBloodRequests(token)
      .then((records) => setRequests(records.map(toBloodRequest)))
      .catch((error: unknown) => notify(error instanceof Error ? `Could not refresh blood requests: ${error.message}` : 'Could not refresh blood requests.'))
    refreshPrivateData(token)
      .catch((error: unknown) => notify(error instanceof Error ? `Could not load your coordination details: ${error.message}` : 'Could not load your coordination details.'))
  }

  async function offerHelp(bloodRequest: BloodRequest, offer: { donorId: number; units: number }) {
    const token = savedApiToken()
    if (!token) {
      notify('Sign in to offer help with this request.')
      navigate('/login')
      return
    }

    try {
      const result = await respondToBloodRequest(bloodRequest.id, token, {
        donor_id: offer.donorId,
        units_offered: offer.units,
        contact_sharing_consent: true,
      })
      notify(result.message)
      refreshAll(token)
    } catch (error) {
      notify(error instanceof Error ? `Could not record your offer: ${error.message}` : 'Could not record your offer.')
    }
  }

  async function logout() {
    const token = savedApiToken()
    setCurrentUser(null)
    setRequests([])
    setOwnedRequests([])
    setMyOffers([])
    setMyDonors([])
    localStorage.removeItem('lifelink_current_user')
    localStorage.removeItem('lifelink_token')
    sessionStorage.removeItem('lifelink_current_user')
    sessionStorage.removeItem('lifelink_token')
    navigate('/login')

    if (!token) {
      notify('You have been signed out.')
      return
    }

    try {
      await logoutFromApi(token)
    } catch (error) {
      notify(error instanceof Error
        ? `Signed out on this device, but the API could not revoke your token: ${error.message}`
        : 'Signed out on this device, but the API could not revoke your token.')
      return
    }

    notify('You have been signed out.')
    getBloodRequests()
      .then((records) => setRequests(records.map(toBloodRequest)))
      .catch((error: unknown) => notify(error instanceof Error ? `Could not refresh blood requests: ${error.message}` : 'Could not refresh blood requests.'))
  }

  if (location.pathname === '/login' || location.pathname === '/register') {
    if (currentUser) {
      return <Navigate replace to={sessionStorage.getItem(donorDraftStorageKey) ? '/become-a-donor' : '/'} />
    }
    return (
      <>
        <AuthPage
          key={location.pathname}
          mode={location.pathname === '/register' ? 'register' : 'login'}
          onLogin={login}
          onNotify={notify}
          onClose={() => navigate('/login')}
        />
        {toast && (
          <div className="toast" role="status">
            <CheckCircle2 size={18} />
            <span>{toast}</span>
            <button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={15} /></button>
          </div>
        )}
      </>
    )
  }

  if (!currentUser && location.pathname !== '/become-a-donor') {
    return <Navigate replace to="/login" />
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="LifeLink home">
          <span className="brand-mark"><Droplet size={21} fill="currentColor" /></span>
          <span className="brand-name">life<span>link</span></span>
        </NavLink>

        <div className="sidebar-section-label">MENU</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {to === '/requests' && <span className="nav-count">{requests.length}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-promo">
          <div className="promo-icon"><Heart size={17} fill="currentColor" /></div>
          <p className="promo-title">Your kindness can save a life.</p>
          <p className="promo-copy">A small act can make a world of difference.</p>
          <NavLink to="/become-a-donor" className="promo-link">
            Join as a donor <ArrowRight size={14} />
          </NavLink>
          <div className="promo-decoration" aria-hidden="true"><Droplet size={78} /></div>
        </div>

        <div className="sidebar-bottom">
          <button className="nav-link help-link" onClick={() => notify('Help center will be available soon.')}>
            <CircleHelp size={18} strokeWidth={1.8} />
            <span>Help center</span>
          </button>
          <button className="profile-mini" onClick={() => currentUser ? notify(`Signed in as ${currentUser.name}`) : navigate('/login')}>
            <div className="avatar avatar-plum">{initials(currentUser?.name || 'Aisha Sharma')}</div>
            <div className="profile-copy">
              <strong>{currentUser?.name || 'Aisha Sharma'}</strong>
              <span>{currentUser ? 'Community member' : 'Sign in or register'}</span>
            </div>
            <ChevronDown size={16} className="profile-chevron" />
          </button>
          {currentUser && (
            <button className="logout-button" onClick={logout}>Sign out</button>
          )}
          <p className="sidebar-note">Made with care, for every heartbeat <Heart size={11} fill="currentColor" /></p>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-mark"><Droplet size={19} fill="currentColor" /></span>
            <span className="brand-name">life<span>link</span></span>
          </div>
          <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-actions">
            <form
              className="topbar-search"
              onSubmit={(event) => {
                event.preventDefault()
                navigate('/donors', { state: { query: globalSearch.trim() } })
              }}
            >
              <Search size={15} />
              <input
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
                placeholder="Search donors..."
                aria-label="Search donors"
              />
            </form>
            <div className="location-picker">
              <button
                type="button"
                className="location-chip"
                onClick={() => {
                  setLocationDraft(selectedLocation)
                  setLocationMenuOpen((open) => !open)
                }}
                aria-expanded={locationMenuOpen}
              >
                <MapPin size={15} /><span>{selectedLocation}</span><ChevronDown size={14} />
              </button>
              {locationMenuOpen && (
                <div className="location-menu">
                  <label>
                    <span>Your location</span>
                    <select
                      value={locationDraft}
                      onChange={(event) => setLocationDraft(event.target.value)}
                    >
                      {!locationOptions.includes(locationDraft) && <option value={locationDraft}>{locationDraft} (custom)</option>}
                      {locationOptions.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => {
                      const locationName = locationDraft.trim()
                      if (!locationName) return
                      setSelectedLocation(locationName)
                      localStorage.setItem('lifelink_location', locationName)
                      setLocationMenuOpen(false)
                      notify(`Location changed to ${locationName}.`)
                    }}
                  >
                    Apply location
                  </button>
                </div>
              )}
            </div>
            <div className="notification-wrap">
              <button
                className="icon-button notification-button"
                aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
              >
                <Bell size={18} />
                {unreadNotifications > 0 && <span className="notification-dot" />}
              </button>
              {notificationsOpen && (
                <div className="notification-panel">
                  <div className="notification-header">
                    <div>
                      <strong>Notifications</strong>
                      <span>{notifications.length === 0 ? 'You’re all caught up' : `${notifications.length} update${notifications.length === 1 ? '' : 's'}`}</span>
                    </div>
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const ids = notifications.map((item) => item.id)
                          setReadNotificationIds(ids)
                          localStorage.setItem('lifelink_read_notifications', JSON.stringify(ids))
                        }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="notification-list">
                    {notifications.length === 0 ? (
                      <div className="notification-empty">
                        <CheckCircle2 size={22} />
                        <strong>No new notifications</strong>
                        <span>New request and coordination updates will appear here.</span>
                      </div>
                    ) : notifications.map((item) => (
                      <button
                        type="button"
                        className={`notification-item notification-${item.tone}${readNotificationIds.includes(item.id) ? ' is-read' : ''}`}
                        key={item.id}
                        onClick={() => {
                          if (!readNotificationIds.includes(item.id)) {
                            const ids = [...readNotificationIds, item.id]
                            setReadNotificationIds(ids)
                            localStorage.setItem('lifelink_read_notifications', JSON.stringify(ids))
                          }
                          if (item.id.startsWith('urgent-request-') || item.id.startsWith('request-')) {
                            navigate('/requests')
                          } else if (item.id.startsWith('offer-')) {
                            navigate('/coordination')
                          } else if (item.id === 'availability-reminder') {
                            navigate('/donor-settings')
                          }
                          setNotificationsOpen(false)
                        }}
                      >
                        <span className="notification-icon">
                          {item.tone === 'urgent' ? <Siren size={16} /> : item.tone === 'offer' ? <HeartHandshake size={16} /> : item.tone === 'reminder' ? <Bell size={16} /> : <CheckCircle2 size={16} />}
                        </span>
                        <span className="notification-copy">
                          <strong>{item.title}</strong>
                          <span>{item.description}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <button
              className="topbar-avatar"
              aria-label={currentUser ? `Account: ${currentUser.name}` : 'Sign in'}
              onClick={() => currentUser ? notify(`Signed in as ${currentUser.name}`) : navigate('/login')}
            >
              {initials(currentUser?.name || 'Aisha Sharma')}
            </button>
          </div>
        </header>

        <div className="page-content">
          <Routes>
            <Route
              path="/"
              element={
                <Overview
                  donors={donors}
                  requests={requests}
                  userName={currentUser?.name ?? null}
                  hasDonated={myOffers.some((offer) => offer.status === 'Accepted')}
                  hasDonorProfile={myDonors.length > 0}
                  onNotify={notify}
                />
              }
            />
            <Route path="/about" element={<AboutPage />} />
            <Route
              path="/donors"
              element={<DonorsPage key={`${location.key}:${selectedLocation}`} donors={donors} location={selectedLocation} onNotify={notify} />}
            />
            <Route
              path="/requests"
              element={
                <RequestsPage
                  requests={requests}
                  location={selectedLocation}
                  isSignedIn={currentUser !== null}
                  isAdmin={currentUser?.is_admin === true}
                  availableDonors={myDonors.filter((donor) => donor.available)}
                  hasDonorProfile={myDonors.length > 0}
                  onCreate={async (input) => {
                    const token = savedApiToken()
                    if (!token) {
                      notify('Sign in before posting a request.')
                      navigate('/login')
                      return false
                    }
                    try {
                      await createBloodRequest(input, token)
                      await refreshPublicRequests(token)
                      await refreshPrivateData(token)
                      notify('Your request has been posted. Patient details are only shown to you.')
                      return true
                    } catch (error) {
                      notify(error instanceof Error ? `Could not post request: ${error.message}` : 'Could not post request.')
                      return false
                    }
                  }}
                  onOffer={offerHelp}
                  onVerify={async (request, verificationStatus) => {
                    const token = savedApiToken()
                    if (!token) return
                    try {
                      await updateBloodRequestVerification(request.id, token, verificationStatus)
                      notify('Request verification status updated.')
                      refreshAll(token)
                    } catch (error) {
                      notify(error instanceof Error ? `Could not update verification: ${error.message}` : 'Could not update verification.')
                    }
                  }}
                  onFulfill={async (request) => {
                    const token = savedApiToken()
                    if (!token) return
                    try {
                      await markBloodRequestFulfilled(request.id, token)
                      notify('Request marked as fulfilled.')
                      refreshAll(token)
                    } catch (error) {
                      notify(error instanceof Error ? `Could not update request: ${error.message}` : 'Could not update request.')
                    }
                  }}
                />
              }
            />
            <Route
              path="/coordination"
              element={
                <CoordinationPage
                  requests={ownedRequests}
                  offers={myOffers}
                  isSignedIn={currentUser !== null}
                  onAccept={async (id, units) => {
                    const token = savedApiToken()
                    if (!token) return
                    try {
                      await acceptBloodRequestOffer(id, token, units)
                      notify('Offer accepted; consented contact details are now shared between you.')
                      refreshAll(token)
                    } catch (error) {
                      notify(error instanceof Error ? `Could not accept offer: ${error.message}` : 'Could not accept offer.')
                    }
                  }}
                  onDecline={async (id) => {
                    const token = savedApiToken()
                    if (!token) return
                    try {
                      await declineBloodRequestOffer(id, token)
                      notify('Offer declined.')
                      refreshAll(token)
                    } catch (error) {
                      notify(error instanceof Error ? `Could not decline offer: ${error.message}` : 'Could not decline offer.')
                    }
                  }}
                  onFulfill={async (id) => {
                    const token = savedApiToken()
                    if (!token) return
                    try {
                      await markBloodRequestFulfilled(id, token)
                      notify('Request marked as fulfilled.')
                      refreshAll(token)
                    } catch (error) {
                      notify(error instanceof Error ? `Could not update request: ${error.message}` : 'Could not update request.')
                    }
                  }}
                />
              }
            />
            <Route
              path="/become-a-donor"
              element={
                <BecomeDonorPage
                  isSignedIn={currentUser !== null}
                  onRegister={async (input) => {
                    const token = savedApiToken()
                    if (!token) {
                      notify('Sign in before registering a donor profile.')
                      navigate('/login')
                      return false
                    }
                    try {
                      const record = await createDonor(input, token)
                      setDonors((current) => [toDonor(record), ...current])
                      await refreshPrivateData(token)
                      await refreshPublicRequests(token)
                      notify('Your donor profile is ready. Thank you for joining!')
                      return true
                    } catch (error) {
                      notify(error instanceof Error ? `Could not register donor: ${error.message}` : 'Could not register donor.')
                      return false
                    }
                  }}
                  onNotify={notify}
                />
              }
            />
            <Route
              path="/donor-settings"
              element={
                <DonorSettingsPage
                  donors={myDonors}
                  isSignedIn={currentUser !== null}
                  onSave={async (settings) => {
                    const token = savedApiToken()
                    if (!token) {
                      notify('Sign in to manage your donor availability.')
                      navigate('/login')
                      return
                    }
                    try {
                      await updateMyDonor(settings.donorId, token, settings)
                      const donorRecords = await getDonors()
                      setDonors(donorRecords.map(toDonor))
                      await refreshPrivateData(token)
                      await refreshPublicRequests(token)
                      notify('Your donor availability and reminder settings were updated.')
                    } catch (error) {
                      notify(error instanceof Error ? `Could not update donor settings: ${error.message}` : 'Could not update donor settings.')
                    }
                  }}
                />
              }
            />
            <Route path="*" element={
              <Overview
                donors={donors}
                requests={requests}
                userName={currentUser?.name ?? null}
                hasDonated={myOffers.some((offer) => offer.status === 'Accepted')}
                hasDonorProfile={myDonors.length > 0}
                onNotify={notify}
              />
            } />
          </Routes>
          <footer className="page-footer">
            <span>© 2025 LifeLink Community</span>
            <span><ShieldCheck size={13} /> Your information is handled with care</span>
          </footer>
        </div>
      </main>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          <span>{toast}</span>
          <button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={15} /></button>
        </div>
      )}
    </div>
  )
}

function PageIntro({ eyebrow, title, description, children }: {
  eyebrow: string
  title: ReactNode
  description: string
  children?: ReactNode
}) {
  return (
    <div className="page-intro">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="intro-actions">{children}</div>}
    </div>
  )
}

function Overview({ donors, requests, userName, hasDonated, hasDonorProfile, onNotify }: {
  donors: Donor[]
  requests: BloodRequest[]
  userName: string | null
  hasDonated: boolean
  hasDonorProfile: boolean
  onNotify: (message: string) => void
}) {
  const navigate = useNavigate()
  const urgentRequests = requests.filter((request) => request.status === 'Open' && request.urgency === 'Urgent').slice(0, 2)
  const availableDonors = donors.filter((donor) => donor.available).slice(0, 3)

  return (
    <>
      <PageIntro
        eyebrow={`TODAY · ${todayLabel}`}
        title={<>{userName ? `Good morning, ${userName}` : 'Good morning'} <span className="wave">✦</span></>}
        description="Here’s what’s happening in your community today."
      >
        <button className="button button-outline" onClick={() => navigate('/requests')}>
          <Plus size={17} /> Create a request
        </button>
      </PageIntro>

      {userName && !hasDonorProfile && (
        <div className="donor-invitation">
          <span>Interested in donating?</span>
          <button type="button" className="text-button" onClick={() => navigate('/become-a-donor')}>
            View donor form <ArrowRight size={14} />
          </button>
        </div>
      )}

      <section className="welcome-banner">
        <div className="welcome-copy">
          <div className="banner-tag"><Sparkles size={13} /> COMMUNITY IMPACT</div>
          <h2>One donation can<br />save <em>up to three lives.</em></h2>
          <p>Be someone’s reason to hope. Find a nearby donor or offer to help today.</p>
          <div className="banner-actions">
            <button className="button button-primary" onClick={() => navigate('/donors')}>
              Find a donor <ArrowRight size={16} />
            </button>
            {hasDonated && <button className="text-button banner-text-button" onClick={() => navigate('/requests')}>Donate again</button>}
          </div>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="blood-drop-rain">
            <span className="falling-blood-drop drop-rain-one" />
            <span className="falling-blood-drop drop-rain-two" />
            <span className="falling-blood-drop drop-rain-three" />
            <span className="falling-blood-drop drop-rain-four" />
          </div>
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-sparkle sparkle-one">✦</div>
          <div className="art-sparkle sparkle-two">✧</div>
          <div className="art-heart"><HeartPulse size={57} strokeWidth={1.3} /></div>
          <div className="art-drop drop-one"><Droplet size={24} fill="currentColor" /></div>
          <div className="art-drop drop-two"><Droplet size={16} fill="currentColor" /></div>
          <div className="art-note"><span className="note-dot" /> Every drop matters</div>
        </div>
      </section>

      <section className="stats-grid" aria-label="Community statistics">
        <StatCard
          icon={UsersRound}
          label="Donors in directory"
          value={`${donors.length}`}
          change="View all donor records"
          tone="red"
          onClick={() => navigate('/donors', { state: { showAllDonors: true } })}
        />
        <StatCard icon={Activity} label="Open requests" value={`${requests.filter((request) => request.status === 'Open').length}`} change="Across the community" tone="orange" />
        <StatCard icon={HeartHandshake} label="Lives helped" value="—" change="Outcome tracking coming soon" tone="green" />
        <StatCard icon={MapPin} label="Available donors" value={`${donors.filter((donor) => donor.available).length}`} change="In the directory" tone="purple" />
      </section>

      <div className="dashboard-grid">
        <section className="panel urgent-panel">
          <div className="panel-heading">
            <div>
              <div className="section-kicker"><span className="live-dot" /> NEEDS ATTENTION</div>
              <h2>Urgent blood requests</h2>
            </div>
            <button className="text-button" onClick={() => navigate('/requests')}>View all <ArrowRight size={15} /></button>
          </div>
          <div className="request-list">
            {urgentRequests.length > 0 ? urgentRequests.map((request) => (
              <RequestRow key={request.id} request={request} onRespond={() => navigate('/requests')} />
            )) : <EmptyState title="No urgent requests right now" copy="Check back soon or explore nearby donors." />}
          </div>
        </section>

        <section className="panel impact-panel">
          <div className="panel-heading">
            <div>
              <div className="section-kicker">YOUR IMPACT</div>
              <h2>Every action counts</h2>
            </div>
            <div className="impact-icon"><Heart size={18} fill="currentColor" /></div>
          </div>
          <div className="impact-number">—<span> tracked</span></div>
          <p className="muted-copy">Completed donations and patient outcomes are not tracked in LifeLink yet.</p>
          <div className="progress-caption"><span>Impact reporting</span><strong>Coming soon</strong></div>
          <div className="impact-quote">
            <span className="quote-mark">“</span>
            <p>There is no substitute for human blood. A single act of kindness can mean everything.</p>
          </div>
        </section>
      </div>

      <section className="panel donors-panel">
        <div className="panel-heading">
          <div>
            <div className="section-kicker">READY TO HELP</div>
            <h2>Available donors in the community</h2>
          </div>
          <button className="text-button" onClick={() => navigate('/donors')}>See all donors <ArrowRight size={15} /></button>
        </div>
        <div className="donor-preview-grid">
          {availableDonors.map((donor) => <DonorCard key={donor.id} donor={donor} onNotify={onNotify} />)}
        </div>
      </section>
    </>
  )
}

function AboutPage() {
  const navigate = useNavigate()

  return (
    <>
      <PageIntro
        eyebrow="ABOUT LIFELINK"
        title="Every donation connects us."
        description="A community platform helping people find donors and coordinate blood donation support."
      />

      <section className="panel about-story">
        <div className="about-story-icon"><HeartHandshake size={25} /></div>
        <div>
          <div className="section-kicker">OUR MISSION</div>
          <h2>Make it easier to find help when it matters.</h2>
          <p>
            LifeLink brings donors and people seeking blood together. People can discover nearby donors,
            share blood requests, and coordinate support with their community. We make connections;
            donation eligibility and care decisions belong with qualified healthcare professionals.
          </p>
        </div>
      </section>

      <section className="about-values" aria-label="LifeLink values">
        <article className="about-value-card">
          <div className="about-value-icon value-community"><UsersRound size={20} /></div>
          <h2>Community first</h2>
          <p>Connect people who are ready to help with those searching for a donor.</p>
        </article>
        <article className="about-value-card">
          <div className="about-value-icon value-care"><Heart size={20} /></div>
          <h2>Care with purpose</h2>
          <p>Make it easier to share requests and respond with compassion.</p>
        </article>
        <article className="about-value-card">
          <div className="about-value-icon value-trust"><ShieldCheck size={20} /></div>
          <h2>Safety matters</h2>
          <p>Keep coordination respectful and leave medical decisions to professionals.</p>
        </article>
      </section>

      <section className="panel about-cta">
        <div>
          <div className="section-kicker">BE PART OF THE COMMUNITY</div>
          <h2>One connection can make a difference.</h2>
        </div>
        <div className="about-cta-actions">
          <button className="button button-outline" onClick={() => navigate('/donors')}>
            Browse donors <ArrowRight size={15} />
          </button>
          <button className="button button-primary" onClick={() => navigate('/register')}>
            Join LifeLink <ArrowRight size={15} />
          </button>
        </div>
      </section>
    </>
  )
}

function StatCard({ icon: Icon, label, value, change, tone, onClick }: {
  icon: LucideIcon
  label: string
  value: string
  change: string
  tone: string
  onClick?: () => void
}) {
  const content = (
    <>
      <div className={`stat-icon ${tone}`}><Icon size={18} strokeWidth={1.8} /></div>
      <div className="stat-label">{label}</div>
      <div className="stat-bottom"><strong>{value}</strong><span>{change}</span></div>
    </>
  )

  return onClick ? (
    <button className="stat-card stat-card-button" type="button" onClick={onClick}>
      {content}
    </button>
  ) : (
    <article className="stat-card">{content}</article>
  )
}

function RequestRow({ request, onRespond }: { request: BloodRequest; onRespond: () => void }) {
  return (
    <article className="request-row">
      <div className="request-avatar">{request.initials}</div>
      <div className="request-main">
        <div className="request-name-line"><strong>{request.patient}</strong><span className="urgency-pill"><span /> Urgent</span></div>
        <div className="request-meta"><MapPin size={13} /> {request.hospital}, {request.city}</div>
        <div className="request-time"><UsersRound size={12} /> {request.responseCount} offers · needed {request.neededBy.toLowerCase()}</div>
      </div>
      <div className="request-type"><strong>{request.bloodGroup}</strong><span>{request.units} {request.units === 1 ? 'unit' : 'units'}</span></div>
      <button className="button button-soft" onClick={onRespond} disabled={request.hasResponded}>
        {request.hasResponded ? 'Offer sent' : request.hasDonated ? 'Donate again' : 'I can help'} <ArrowRight size={14} />
      </button>
    </article>
  )
}

function DonorsPage({ donors, location, onNotify }: { donors: Donor[]; location: string; onNotify: (message: string) => void }) {
  const routeLocation = useLocation()
  const routeState = routeLocation.state as { query?: string; showAllDonors?: boolean } | null
  const [bloodGroup, setBloodGroup] = useState('')
  const [city, setCity] = useState(routeState?.showAllDonors ? '' : location.split(',')[0].trim())
  const [searchTerm, setSearchTerm] = useState(routeState?.query ?? '')
  const [availableOnly, setAvailableOnly] = useState(!routeState?.showAllDonors)

  const filteredDonors = useMemo(() => donors.filter((donor) => {
    const matchesBlood = !bloodGroup || donorCompatibility[bloodGroup as BloodGroup].includes(donor.bloodGroup)
    const matchesCity = !city || `${donor.city} ${donor.area}`.toLowerCase().includes(city.toLowerCase())
    const matchesSearch = !searchTerm || `${donor.name} ${donor.city} ${donor.area} ${donor.bloodGroup}`.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesBlood && matchesCity && matchesSearch && (!availableOnly || donor.available)
  }), [availableOnly, bloodGroup, city, searchTerm, donors])

  return (
    <>
      <PageIntro
        eyebrow="DONOR DIRECTORY"
        title="Find your helping hand"
        description="Connect with willing donors in your community. Your next step could make all the difference."
      >
        <div className="privacy-badge"><ShieldCheck size={15} /> Privacy first</div>
      </PageIntro>

      <section className="search-panel">
        <div className="search-panel-title"><div className="search-panel-icon"><Search size={19} /></div><div><h2>Find a donor</h2><p>Search by recipient blood type and location</p></div></div>
        <div className="search-controls">
          <label className="field-control city-search">
            <span>Donor or location</span>
            <span className="input-wrap"><Search size={15} /><input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Name, city, area, or blood group" /></span>
          </label>
          <label className="field-control">
            <span>Recipient blood type</span>
            <span className="select-wrap"><Droplet size={15} /><select value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value)}><option value="">All blood groups</option>{bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}</select><ChevronDown size={15} /></span>
          </label>
          <label className="field-control city-search">
            <span>City or neighborhood</span>
            <span className="input-wrap"><MapPin size={15} /><input value={city} onChange={(event) => setCity(event.target.value)} placeholder="e.g. Bandra, Mumbai" /></span>
          </label>
          <label className="availability-toggle"><input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} /><span className="toggle-track"><span /></span><span>Available now</span></label>
        </div>
        <p className="compatibility-note"><ShieldCheck size={14} /> Blood group suggestions are informational only. A medical professional must confirm compatibility.</p>
      </section>

      <div className="results-heading">
        <div><h2>Community donors <span className="result-count">{filteredDonors.length}</span></h2><p>Recently joined donors in the community</p></div>
        <button className="sort-button" onClick={() => onNotify('Donors are ordered by most recently joined.')}>Recently joined <ChevronDown size={15} /></button>
      </div>
      {filteredDonors.length > 0 ? (
        <div className="donor-results-grid">
          {filteredDonors.map((donor) => <DonorCard key={donor.id} donor={donor} onNotify={onNotify} />)}
        </div>
      ) : donors.length === 0
        ? <EmptyState title="No donors registered yet" copy="Be the first to join the donor directory." />
        : <EmptyState title="No donors match those filters" copy="Try a different blood group or search another area." />}
    </>
  )
}

function DonorCard({ donor, onNotify }: { donor: Donor; onNotify: (message: string) => void }) {
  return (
    <article className="donor-card">
      <div className="donor-card-top">
        <div className={`donor-avatar ${donor.tone}`}>{donor.initials}</div>
        <div className={`donor-verified${donor.verified ? '' : ' pending'}`}>
          {donor.verified ? <><ShieldCheck size={13} /> Verified</> : <><Clock3 size={12} /> Pending review</>}
        </div>
        <button className="donor-more" aria-label={`More options for ${donor.name}`} onClick={() => onNotify('More donor options will be available soon.')}><span>···</span></button>
      </div>
      <div className="donor-name">{donor.name}</div>
      <div className="donor-location"><MapPin size={13} /> {donor.area}, {donor.city}</div>
      <div className="donor-details">
        <div className="blood-type-chip"><Droplet size={14} fill="currentColor" /> {donor.bloodGroup}</div>
        <span className="donor-distance">{donor.distance === 'Nearby' ? 'Near you' : donor.distance === 'Community' ? 'In community' : `${donor.distance} away`}</span>
      </div>
      <div className="donor-status-row">
        <span className={`availability-status${donor.available ? '' : ' unavailable'}`}><span /> {donor.available ? 'Available to donate' : 'Not available now'}</span>
        <span className="last-donation">{donor.lastDonation}</span>
      </div>
      <button
        className="button button-contact"
        onClick={() => onNotify('Donor contact details are private and are not shared by the public directory.')}
      >
        <Phone size={15} /> Contact donor
      </button>
    </article>
  )
}

function RequestsPage({ requests, location, isSignedIn, isAdmin, availableDonors, hasDonorProfile, onCreate, onOffer, onVerify, onFulfill }: {
  requests: BloodRequest[]
  location: string
  isSignedIn: boolean
  isAdmin: boolean
  availableDonors: MyDonorRecord[]
  hasDonorProfile: boolean
  onCreate: (request: CreateBloodRequestInput) => Promise<boolean>
  onOffer: (request: BloodRequest, offer: { donorId: number; units: number }) => void
  onVerify: (request: BloodRequest, status: 'Unverified' | 'Hospital details confirmed') => void
  onFulfill: (request: BloodRequest) => void
}) {
  const navigate = useNavigate()
  const [showForm, setShowForm] = useState(false)
  const [offerTarget, setOfferTarget] = useState<BloodRequest | null>(null)
  const [filter, setFilter] = useState('All requests')
  const [searchTerm, setSearchTerm] = useState('')
  const filteredRequests = requests.filter((request) => {
    const matchesFilter = filter === 'All requests' || request.urgency === filter
    const matchesLocation = !location || `${request.city} ${request.hospital}`.toLowerCase().includes(location.split(',')[0].trim().toLowerCase())
    const matchesSearch = !searchTerm || `${request.patient} ${request.hospital} ${request.city} ${request.bloodGroup}`.toLowerCase().includes(searchTerm.toLowerCase())
    return matchesFilter && matchesLocation && matchesSearch
  })

  async function createRequest(request: CreateBloodRequestInput) {
    const created = await onCreate(request)
    if (created) setShowForm(false)
    return created
  }

  return (
    <>
      <PageIntro
        eyebrow="COMMUNITY BOARD"
        title="Blood requests"
        description="Every request is a chance to show up for someone. See who needs help nearby."
      >
        <button className="button button-primary" onClick={() => isSignedIn ? setShowForm(true) : navigate('/login')}><Plus size={17} /> Post a request</button>
      </PageIntro>

      <div className="request-summary">
        <div className="summary-icon"><Siren size={20} /></div>
        <div><strong>{requests.filter((request) => request.status === 'Open' && request.urgency === 'Urgent').length} requests need urgent attention</strong><span>Donors like you make this community stronger.</span></div>
        <div className="summary-count">{requests.length}<span> total</span></div>
      </div>

      <div className="results-heading request-results-heading">
        <div><h2>Recent requests <span className="result-count">{filteredRequests.length}</span></h2><p>Review details and offer to help</p></div>
        <div className="request-search-actions">
          <label className="request-search">
            <Search size={15} />
            <input
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search requests"
              aria-label="Search blood requests"
            />
          </label>
          <label className="sort-button filter-select"><select value={filter} onChange={(event) => setFilter(event.target.value)}><option>All requests</option><option>Urgent</option><option>Normal</option></select><ChevronDown size={15} /></label>
        </div>
      </div>

      <section className="request-cards">
        {filteredRequests.map((request) => (
          <RequestCard
            key={request.id}
            request={request}
            isSignedIn={isSignedIn}
            canOffer={availableDonors.some((donor) => !request.pendingDonorIds.includes(donor.id))}
            isAdmin={isAdmin}
            onVerify={onVerify}
            onFulfill={onFulfill}
            onRespond={() => {
              if (!isSignedIn) navigate('/login')
              else if (availableDonors.length === 0) navigate(hasDonorProfile ? '/donor-settings' : '/become-a-donor')
              else if (availableDonors.every((donor) => request.pendingDonorIds.includes(donor.id))) return
              else setOfferTarget(request)
            }}
          />
        ))}
        {filteredRequests.length === 0 && (
        <EmptyState
          title={requests.length === 0 ? 'No blood requests posted yet' : 'No requests in this category'}
          copy={requests.length === 0 ? 'Post the first request to let the community know help is needed.' : 'Choose another filter to see more requests.'}
        />
        )}
      </section>

      {showForm && <RequestModal onClose={() => setShowForm(false)} onSubmit={createRequest} />}
      {offerTarget && (
        <OfferModal
          request={offerTarget}
          donors={availableDonors.filter((donor) => !offerTarget.pendingDonorIds.includes(donor.id))}
          onClose={() => setOfferTarget(null)}
          onSubmit={(offer) => {
            onOffer(offerTarget, offer)
            setOfferTarget(null)
          }}
        />
      )}
    </>
  )
}

function RequestCard({ request, isSignedIn, canOffer, isAdmin, onVerify, onFulfill, onRespond }: {
  request: BloodRequest
  isSignedIn: boolean
  canOffer: boolean
  isAdmin: boolean
  onVerify: (request: BloodRequest, status: 'Unverified' | 'Hospital details confirmed') => void
  onFulfill: (request: BloodRequest) => void
  onRespond: () => void
}) {
  return (
    <article className="request-card">
      <div className="request-card-top">
        <div className="request-avatar large">{request.initials}</div>
        <div className="request-card-person"><strong>{request.patient}</strong><span>Posted {request.createdAt}</span></div>
        <span className={`request-status ${request.urgency === 'Urgent' ? 'urgent' : 'normal'}`}><span /> {request.status === 'Fulfilled' ? 'Fulfilled' : request.urgency}</span>
      </div>
      <div className="request-card-info">
        <div className="request-blood"><span className="blood-circle"><Droplet size={18} fill="currentColor" /></span><div><span>Blood group</span><strong>{request.bloodGroup}</strong></div></div>
        <div className="request-info-item"><MapPin size={15} /><div><span>Hospital</span><strong>{request.hospital}</strong><small>{request.city}</small></div></div>
        <div className="request-info-item"><Activity size={15} /><div><span>Units</span><strong>{request.acceptedUnits}/{request.units} accepted</strong><small>{request.remainingUnits} remaining</small></div></div>
        <div className="request-info-item"><CalendarDays size={15} /><div><span>Needed by</span><strong>{request.neededBy}</strong></div></div>
      </div>
      <div className="request-card-bottom">
        <span><ShieldCheck size={14} /> {request.verificationStatus} · {request.responseCount} offers ({request.offeredUnits} units offered)</span>
        <div className="request-actions">
          {(isAdmin || request.isOwner) && request.status !== 'Fulfilled' && (
            <button className="button button-outline" onClick={() => onFulfill(request)}>Mark fulfilled</button>
          )}
          {isAdmin && request.status !== 'Fulfilled' && (
            <button
              className="button button-outline"
              onClick={() => onVerify(request, request.verificationStatus === 'Unverified' ? 'Hospital details confirmed' : 'Unverified')}
            >
              {request.verificationStatus === 'Unverified' ? 'Confirm hospital' : 'Remove confirmation'}
            </button>
          )}
          {!request.isOwner && request.isContactable && request.status === 'Open' && request.remainingUnits > 0 && (
            <button className="button button-soft" onClick={onRespond} disabled={isSignedIn && !canOffer}>
              {!isSignedIn
                ? <>Sign in to offer <ArrowRight size={14} /></>
                : canOffer
                  ? <>{request.hasResponded ? 'Offer with another profile' : 'Offer help'} <ArrowRight size={14} /></>
                  : <>{request.hasResponded ? 'All profiles offered' : 'Set up donor profile'} <ArrowRight size={14} /></>}
            </button>
          )}
          {!request.isContactable && <span className="muted-copy">Private coordination unavailable for older request</span>}
        </div>
      </div>
    </article>
  )
}

function OfferModal({ request, donors, onClose, onSubmit }: {
  request: BloodRequest
  donors: MyDonorRecord[]
  onClose: () => void
  onSubmit: (offer: { donorId: number; units: number }) => void
}) {
  const [donorId, setDonorId] = useState(String(donors[0]?.id ?? ''))
  const [units, setUnits] = useState('1')
  const [consent, setConsent] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!consent) return
    onSubmit({ donorId: Number(donorId), units: Number(units) })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="offer-modal-title">
        <div className="modal-heading">
          <div><div className="eyebrow">PRIVATE OFFER</div><h2 id="offer-modal-title">Offer help</h2><p>{request.remainingUnits} unit(s) still needed at {request.hospital}.</p></div>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        </div>
        <form className="form-grid" onSubmit={submit}>
          <label className="form-field full-field"><span>Donor profile</span><select value={donorId} onChange={(event) => setDonorId(event.target.value)} required>{donors.map((donor) => <option key={donor.id} value={donor.id}>{donor.name} · {donor.blood_group}</option>)}</select></label>
          <label className="form-field"><span>Units you can offer</span><select value={units} onChange={(event) => setUnits(event.target.value)}>{Array.from({ length: Math.min(4, request.remainingUnits) }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count} {count === 1 ? 'unit' : 'units'}</option>)}</select></label>
          <label className="availability-check full-field">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required />
            <span className="check-box">{consent && <Check size={13} />}</span>
            <span><strong>Share my contact if the requester accepts</strong><small>Your donor phone number will be shared only after acceptance. The requester’s account email will then be shared with you.</small></span>
          </label>
          <div className="form-disclaimer full-field"><ShieldCheck size={15} /> Blood compatibility and donation eligibility must be confirmed by healthcare professionals.</div>
          <div className="modal-actions full-field"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={!consent}>Send offer</button></div>
        </form>
      </section>
    </div>
  )
}

function CoordinationPage({ requests, offers, isSignedIn, onAccept, onDecline, onFulfill }: {
  requests: OwnedBloodRequestRecord[]
  offers: MyOfferRecord[]
  isSignedIn: boolean
  onAccept: (id: number, units: number) => void
  onDecline: (id: number) => void
  onFulfill: (id: number) => void
}) {
  const navigate = useNavigate()

  if (!isSignedIn) {
    return (
      <>
        <PageIntro eyebrow="PRIVATE COORDINATION" title="Your coordination" description="Sign in to manage your requests, offers, and consent-based contacts." />
        <section className="panel"><button className="button button-primary" onClick={() => navigate('/login')}>Sign in to continue</button></section>
      </>
    )
  }

  return (
    <>
      <PageIntro eyebrow="PRIVATE COORDINATION" title="Your coordination" description="Manage donor offers privately. Contact details appear only after you accept an offer." />
      <section className="panel">
        <div className="panel-heading"><div><div className="section-kicker">REQUESTS YOU POSTED</div><h2>Manage offers</h2></div></div>
        {requests.length === 0 && <EmptyState title="No requests yet" copy="Post a request to receive private offers from available donors." />}
        <div className="coordination-list">
          {requests.map((request) => (
            <article className="coordination-card" key={request.id}>
              <div className="panel-heading">
                <div>
                  <h3>{request.patient} · {request.blood_group}</h3>
                  <p>{request.hospital}, {request.city} · {request.accepted_units}/{request.units} units accepted · {request.remaining_units} remaining</p>
                </div>
                <span className="request-status">{request.status}</span>
              </div>
              <p className="muted-copy">{request.verification_status}</p>
              {request.status !== 'Fulfilled' && (
                <button className="button button-outline" onClick={() => onFulfill(request.id)}>Mark request fulfilled</button>
              )}
              {request.responses.length === 0
                ? <p className="muted-copy">No donor offers yet.</p>
                : request.responses.map((response) => (
                  <div className="coordination-offer" key={response.id}>
                    <div>
                      <strong>{response.donor_name}</strong>
                      <span>{response.status} · offered {response.units_offered} unit(s){response.units_accepted ? ` · accepted ${response.units_accepted}` : ''}</span>
                      {response.status === 'Accepted' && response.donor_phone && (
                        <span className="private-contact"><Phone size={13} /> Donor phone shared with consent: {response.donor_phone}</span>
                      )}
                    </div>
                    {response.status === 'Pending' && request.status === 'Open' && (
                      <AcceptOfferForm responseId={response.id} offered={response.units_offered} remaining={request.remaining_units} onAccept={onAccept} onDecline={onDecline} />
                    )}
                  </div>
                ))}
            </article>
          ))}
          <article className="coordination-card demo-coordination-card">
            <div className="demo-label"><Sparkles size={13} /> DEMO PREVIEW · NOT A REAL REQUEST</div>
            <div className="panel-heading">
                <div>
                  <h3>Sample recipient · O+</h3>
                  <p>Example City Hospital, Mumbai · 1/2 units accepted · 1 remaining</p>
                </div>
                <span className="request-status">Open · example</span>
            </div>
            <p className="muted-copy">This example shows how donor offers appear. It is not saved to your account.</p>
            <div className="coordination-offer demo-offer">
                <div><strong>Community donor · example</strong><span>Pending · offered 1 unit · no contact details shown</span></div>
                <span className="demo-state">Example only</span>
            </div>
            <div className="coordination-offer demo-offer">
                <div><strong>Accepted donor · example</strong><span>Accepted · 1 unit · sample contact is not displayed</span></div>
                <span className="demo-state">Example only</span>
            </div>
          </article>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading"><div><div className="section-kicker">OFFERS YOU SENT</div><h2>Follow your offers</h2></div></div>
        {offers.length === 0 && <EmptyState title="No offers sent yet" copy="Offer help on an open request when you are marked available as a donor." />}
        <div className="coordination-list">
          {offers.map((offer) => (
            <article className="coordination-offer" key={offer.id}>
              <div>
                <strong>{offer.donor_name ?? 'Your donor profile'} · Request #{offer.request.id} · {offer.request.blood_group}</strong>
                <span>{offer.request.hospital}, {offer.request.city} · {offer.status} · offered {offer.units_offered} unit(s)</span>
                {offer.status === 'Accepted' && offer.requester_email && (
                  <span className="private-contact"><Mail size={13} /> Requester email shared with consent: {offer.requester_email}</span>
                )}
              </div>
            </article>
          ))}
          <article className="coordination-card demo-coordination-card">
            <div className="demo-label"><Sparkles size={13} /> DEMO PREVIEW · NOT A REAL OFFER</div>
            <div className="demo-offer-copy">
              <strong>Sample donor profile · Request #DEMO-01 · A+</strong>
              <span>Example City Hospital, Mumbai · Accepted · 1 unit offered</span>
              <span className="private-contact"><ShieldCheck size={13} /> Contact details appear here only after a real offer is accepted.</span>
            </div>
            <span className="demo-state">Example only</span>
          </article>
        </div>
      </section>
    </>
  )
}

function AcceptOfferForm({ responseId, offered, remaining, onAccept, onDecline }: {
  responseId: number
  offered: number
  remaining: number
  onAccept: (id: number, units: number) => void
  onDecline: (id: number) => void
}) {
  const [units, setUnits] = useState(String(Math.max(1, Math.min(offered, remaining))))
  const maxUnits = Math.max(0, Math.min(offered, remaining))

  return (
    <div className="coordination-actions">
      {maxUnits > 0 && (
        <>
          <label className="form-field"><span>Accept units</span><select value={units} onChange={(event) => setUnits(event.target.value)}>{Array.from({ length: maxUnits }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
          <button className="button button-primary" onClick={() => onAccept(responseId, Number(units))}>Accept & share contacts</button>
        </>
      )}
      <button className="button button-outline" onClick={() => onDecline(responseId)}>Decline</button>
      <small>Accepting confirms consent: your account email will be shared with this donor; their phone will be shared with you.</small>
    </div>
  )
}

function DonorSettingsPage({ donors, isSignedIn, onSave }: {
  donors: MyDonorRecord[]
  isSignedIn: boolean
  onSave: (settings: { donorId: number; available: boolean; email_reminders: boolean; reminder_interval_days: number }) => void
}) {
  const navigate = useNavigate()

  return (
    <>
      <PageIntro eyebrow="DONOR READINESS" title="Your availability" description="Keep your donor profile current. LifeLink does not determine medical eligibility." />
      {!isSignedIn ? (
        <section className="panel"><p>Sign in to manage your donor availability.</p><button className="button button-primary" onClick={() => navigate('/login')}>Sign in</button></section>
      ) : donors.length === 0 ? (
        <section className="panel"><p>You don’t have a donor profile yet.</p><button className="button button-primary" onClick={() => navigate('/become-a-donor')}>Create donor profile</button></section>
      ) : (
        <>
          <div className="donor-settings-actions">
            <p className="muted-copy">Manage availability and reminders separately for each donor profile on your account.</p>
            <button className="button button-primary" onClick={() => navigate('/become-a-donor')}><Plus size={16} /> Add another donor</button>
          </div>
          <div className="donor-settings-list">
            {donors.map((donor) => <DonorReadinessForm key={donor.id} donor={donor} onSave={onSave} />)}
          </div>
        </>
      )}
    </>
  )
}

function DonorReadinessForm({ donor, onSave }: {
  donor: MyDonorRecord
  onSave: (settings: { donorId: number; available: boolean; email_reminders: boolean; reminder_interval_days: number }) => void
}) {
  const [available, setAvailable] = useState(donor.available)
  const [emailReminders, setEmailReminders] = useState(donor.email_reminders)
  const [interval, setInterval] = useState(String(donor.reminder_interval_days))

  return (
    <section className="panel readiness-panel">
      <div className="panel-heading"><div><div className="section-kicker">PROFILE: {donor.name}</div><h2>Readiness settings</h2></div></div>
      <label className="availability-check full-field"><input type="checkbox" checked={available} onChange={(event) => setAvailable(event.target.checked)} /><span className="check-box">{available && <Check size={13} />}</span><span><strong>I’m currently available</strong><small>Update this whenever your availability changes. This is not a medical eligibility assessment.</small></span></label>
      <label className="availability-check full-field"><input type="checkbox" checked={emailReminders} onChange={(event) => setEmailReminders(event.target.checked)} /><span className="check-box">{emailReminders && <Check size={13} />}</span><span><strong>Email me a reminder to review availability</strong><small>Optional. Sent only to your registered account email.</small></span></label>
      {emailReminders && (
        <label className="form-field reminder-interval"><span>Reminder frequency</span><select value={interval} onChange={(event) => setInterval(event.target.value)}><option value="30">Every 30 days</option><option value="60">Every 60 days</option><option value="90">Every 90 days</option></select></label>
      )}
      <p className="muted-copy">Last reviewed: {donor.availability_reviewed_at ? new Date(donor.availability_reviewed_at).toLocaleDateString() : 'Not reviewed yet'}. Email reminders require SMTP to be configured by the administrator.</p>
      <button className="button button-primary" onClick={() => onSave({
        donorId: donor.id,
        available,
        email_reminders: emailReminders,
        reminder_interval_days: Number(interval),
      })}>Save readiness settings</button>
    </section>
  )
}

function RequestModal({ onClose, onSubmit }: {
  onClose: () => void
  onSubmit: (request: CreateBloodRequestInput) => Promise<boolean>
}) {
  const [patient, setPatient] = useState('')
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('A+')
  const [hospital, setHospital] = useState('')
  const [city, setCity] = useState('Mumbai')
  const [units, setUnits] = useState('1')
  const [urgency, setUrgency] = useState<'Urgent' | 'Normal'>('Urgent')
  const [neededBy, setNeededBy] = useState('Today')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)
    try {
      await onSubmit({
        patient: patient.trim(),
        blood_group: bloodGroup,
        hospital: hospital.trim(),
        city: city.trim(),
        units: Number(units),
        urgency,
        needed_by: neededBy,
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="request-modal-title">
        <div className="modal-heading"><div><div className="eyebrow">COMMUNITY REQUEST</div><h2 id="request-modal-title">Post a blood request</h2><p>Only your account can see the patient name. Donors see a community request label.</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>
        <form className="form-grid" onSubmit={submit}>
          <label className="form-field"><span>Patient or contact name</span><input required maxLength={70} value={patient} onChange={(event) => setPatient(event.target.value)} placeholder="e.g. Priya Shah" /></label>
          <label className="form-field"><span>Recipient blood group</span><select value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value as BloodGroup)}>{bloodGroups.map((group) => <option key={group}>{group}</option>)}</select></label>
          <label className="form-field full-field"><span>Hospital or medical center</span><input required maxLength={100} value={hospital} onChange={(event) => setHospital(event.target.value)} placeholder="e.g. City Care Hospital" /></label>
          <label className="form-field"><span>City</span><input required maxLength={60} value={city} onChange={(event) => setCity(event.target.value)} /></label>
          <label className="form-field"><span>Units needed</span><select value={units} onChange={(event) => setUnits(event.target.value)}><option value="1">1 unit</option><option value="2">2 units</option><option value="3">3 units</option><option value="4">4 units</option></select></label>
          <label className="form-field"><span>Urgency</span><select value={urgency} onChange={(event) => setUrgency(event.target.value as 'Urgent' | 'Normal')}><option>Urgent</option><option>Normal</option></select></label>
          <label className="form-field"><span>Needed by</span><select value={neededBy} onChange={(event) => setNeededBy(event.target.value)}><option>Today</option><option>Tomorrow</option><option>Within 3 days</option><option>This week</option></select></label>
          <div className="form-disclaimer full-field"><ShieldCheck size={15} /> Accepting a donor offer shares your account email with that donor. Do not include private medical records or sensitive personal information.</div>
          <div className="modal-actions full-field"><button type="button" className="button button-outline" onClick={onClose} disabled={isSubmitting}>Cancel</button><button type="submit" className="button button-primary" disabled={isSubmitting}>{isSubmitting ? 'Publishing…' : <><Plus size={16} /> Publish request</>}</button></div>
        </form>
      </section>
    </div>
  )
}

function AuthPage({ mode, onLogin, onNotify, onClose }: {
  mode: 'login' | 'register'
  onLogin: (user: ApiUser, token: string, remember: boolean) => void
  onNotify: (message: string) => void
  onClose: () => void
}) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedEmail = email.trim().toLowerCase()

    setIsSubmitting(true)
    if (mode === 'register') {
      if (password.length < 8) {
        onNotify('Password must be at least 8 characters.')
        setIsSubmitting(false)
        return
      }
      if (password !== confirmPassword) {
        onNotify('Passwords do not match.')
        setIsSubmitting(false)
        return
      }
    }

    try {
      const result = mode === 'register'
        ? await registerWithApi({
            name: name.trim(),
            email: normalizedEmail,
            password,
            password_confirmation: confirmPassword,
          })
        : await loginWithApi({ email: normalizedEmail, password })

      onLogin(result.user, result.token, mode === 'register' || remember)
      onNotify(mode === 'register' ? 'Your LifeLink account has been created.' : `Welcome back, ${result.user.name.split(' ')[0]}!`)
      navigate('/')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Unable to sign in. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-visual" aria-label="LifeLink community">
        <button className="auth-brand" onClick={onClose} aria-label="Return to LifeLink home">
          <span className="brand-mark"><Droplet size={21} fill="currentColor" /></span>
          <span className="brand-name">life<span>link</span></span>
        </button>
        <div className="auth-blood-scene" aria-hidden="true">
          <svg className="auth-blood-bag" viewBox="0 0 240 360" fill="none">
            <defs>
              <linearGradient id="bag-glass" x1="54" y1="66" x2="183" y2="264" gradientUnits="userSpaceOnUse">
                <stop stopColor="#BFFFFB" stopOpacity=".42" />
                <stop offset=".48" stopColor="#9CEDE9" stopOpacity=".17" />
                <stop offset="1" stopColor="#25BFC1" stopOpacity=".24" />
              </linearGradient>
              <linearGradient id="bag-blood" x1="67" y1="145" x2="179" y2="260" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FF7881" />
                <stop offset=".33" stopColor="#D52242" />
                <stop offset="1" stopColor="#741329" />
              </linearGradient>
              <clipPath id="bag-clip">
                <path d="M72 68H168L181 245Q183 263 166 265H74Q57 263 59 245L72 68Z" />
              </clipPath>
            </defs>
            <g className="auth-bag-float">
              <path d="M112 30V17H128V30M120 17V8C120 2 128 2 132 7L139 15" stroke="#FFE8EA" strokeOpacity=".72" strokeWidth="3" strokeLinecap="round" />
              <path d="M82 34H158L168 60H72L82 34Z" fill="#AFFFF8" fillOpacity=".18" stroke="#BFFFFB" strokeOpacity=".88" strokeWidth="2" />
              <path d="M72 68H168L181 245Q183 263 166 265H74Q57 263 59 245L72 68Z" fill="url(#bag-glass)" stroke="#BFFFFB" strokeOpacity=".95" strokeWidth="2.5" />
              <g clipPath="url(#bag-clip)">
                <path className="auth-bag-fluid" d="M55 150C78 143 96 157 119 151C142 145 158 151 185 144V270H55V150Z" fill="url(#bag-blood)" />
                <path className="auth-bag-wave" d="M55 151C78 144 96 158 119 152C142 146 158 152 185 145" stroke="#FFC0C4" strokeOpacity=".72" strokeWidth="2" />
                <circle className="auth-bag-bubble bubble-one" cx="91" cy="199" r="5" fill="#FFD4D6" fillOpacity=".64" />
                <circle className="auth-bag-bubble bubble-two" cx="145" cy="222" r="3.5" fill="#FFD4D6" fillOpacity=".56" />
                <circle className="auth-bag-bubble bubble-three" cx="116" cy="241" r="2.5" fill="#FFD4D6" fillOpacity=".58" />
                <path d="M75 186C91 181 105 183 119 187M127 188C139 185 150 185 164 189M75 218C87 215 96 216 106 219" stroke="#FFB5BA" strokeOpacity=".26" strokeWidth="1.5" />
              </g>
              <path d="M83 78L72 238Q71 247 77 250" stroke="#C9FFFC" strokeOpacity=".65" strokeWidth="4" strokeLinecap="round" />
              <path d="M157 92L166 235" stroke="#AFFFF8" strokeOpacity=".35" strokeWidth="2" strokeLinecap="round" />
              <path d="M72 116H89M70 128H83M69 140H89M67 152H83M65 164H89" stroke="#BFFFFB" strokeOpacity=".86" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M119 265V283C119 290 113 294 113 302V322" stroke="#BFFFFB" strokeOpacity=".88" strokeWidth="4" strokeLinecap="round" />
              <path d="M119 270V295" stroke="#D93F55" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M113 306C113 302 119 302 119 306V316C119 320 113 320 113 316V306Z" fill="#D6FFFC" fillOpacity=".28" stroke="#BFFFFB" strokeOpacity=".88" strokeWidth="1.5" />
              <circle className="auth-tube-drop" cx="116" cy="308" r="2.4" fill="#FF8790" />
              <path d="M116 321V338" stroke="#BFFFFB" strokeOpacity=".88" strokeWidth="3" strokeLinecap="round" />
              <path d="M106 339H126" stroke="#BFFFFB" strokeOpacity=".88" strokeWidth="3" strokeLinecap="round" />
            </g>
          </svg>
        </div>
        <div className="auth-visual-copy">
          <div className="auth-visual-icon"><HeartPulse size={54} strokeWidth={1.35} /></div>
          <div className="eyebrow">A COMMUNITY THAT CARES</div>
          <h1>Every heartbeat<br /><em>matters.</em></h1>
          <p>Join donors and families working together to make sure no one faces a blood emergency alone.</p>
        </div>
        <div className="auth-visual-foot"><ShieldCheck size={15} /> Safe, private, and community focused</div>
      </section>

      <section className="auth-panel">
        <button className="auth-close" type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <span className="brand-mark"><Droplet size={19} fill="currentColor" /></span>
            <span className="brand-name">life<span>link</span></span>
          </div>
          <div className="auth-heading-icon">{mode === 'login' ? <LockKeyhole size={20} /> : <UserRound size={20} />}</div>
          <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p>{mode === 'login' ? 'Sign in to continue helping your community.' : 'Join LifeLink and become part of the community.'}</p>

          <form className="auth-form" onSubmit={submit}>
            {mode === 'register' && (
              <label className="auth-field">
                <span>Full name</span>
                <div className="auth-input"><UserRound size={16} /><input required maxLength={70} value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your full name" /></div>
              </label>
              )}
              <label className="auth-field">
                <span>Email address</span>
                <div className="auth-input"><Mail size={16} /><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div>
              </label>
              <label className="auth-field">
                <span>Password</span>
                <div className="auth-input">
                  <LockKeyhole size={16} />
                  <input required minLength={mode === 'register' ? 8 : 1} type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} />
                  <button type="button" className="password-toggle" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
              {mode === 'register' && (
                <label className="auth-field">
                  <span>Confirm password</span>
                  <div className="auth-input"><LockKeyhole size={16} /><input required type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" /></div>
                </label>
              )}

              {mode === 'login' ? (
                <label className="auth-check"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /><span /> Remember me</label>
              ) : (
                <label className="auth-check"><input type="checkbox" required /><span /> I agree to the community guidelines</label>
            )}

            <button type="submit" className="button auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>

          <div className="auth-switch">
            {mode === 'login' ? 'New to LifeLink?' : 'Already have an account?'}
            <button type="button" onClick={() => navigate(mode === 'login' ? '/register' : '/login')}>{mode === 'login' ? 'Create account' : 'Sign in'}</button>
          </div>
        </div>
      </section>
    </main>
  )
}

function BecomeDonorPage({ onRegister, onNotify, isSignedIn }: {
  onRegister: (donor: CreateDonorInput) => Promise<boolean>
  onNotify: (message: string) => void
  isSignedIn: boolean
}) {
  const navigate = useNavigate()
  const [donorDraft] = useState<Partial<CreateDonorInput> | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(donorDraftStorageKey) || 'null') as Partial<CreateDonorInput> | null
    } catch {
      return null
    }
  })
  const [name, setName] = useState(donorDraft?.name ?? '')
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(donorDraft?.blood_group ?? 'O+')
  const [city, setCity] = useState(donorDraft?.city ?? 'Mumbai')
  const [area, setArea] = useState(donorDraft?.area ?? '')
  const [phone, setPhone] = useState(donorDraft?.phone ?? '')
  const [age, setAge] = useState(donorDraft?.age?.toString() ?? '')
  const [available, setAvailable] = useState(donorDraft?.available ?? true)
  const [directoryConsent, setDirectoryConsent] = useState(donorDraft?.directory_consent ?? false)
  const [emailReminders, setEmailReminders] = useState(donorDraft?.email_reminders ?? false)
  const [reminderInterval, setReminderInterval] = useState(donorDraft?.reminder_interval_days?.toString() ?? '30')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (Number(age) < 18) {
      onNotify('You must be at least 18 to register as a donor.')
      return
    }
    const donorInput: CreateDonorInput = {
      name: name.trim(),
      blood_group: bloodGroup,
      city: city.trim(),
      area: area.trim(),
      age: Number(age),
      phone: phone.trim(),
      available,
      directory_consent: directoryConsent,
      email_reminders: emailReminders,
      reminder_interval_days: Number(reminderInterval),
    }
    if (!isSignedIn) {
      sessionStorage.setItem(donorDraftStorageKey, JSON.stringify(donorInput))
      onNotify('Create an account or sign in to save your donor profile.')
      navigate('/register')
      return
    }
    setIsSubmitting(true)
    try {
      const registered = await onRegister(donorInput)
      if (registered) {
        sessionStorage.removeItem(donorDraftStorageKey)
        navigate('/donors')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <PageIntro
        eyebrow="MAKE A DIFFERENCE"
        title="Be someone’s lifeline"
        description="Join a caring community of donors. It starts with a few details and a generous heart."
      />
      <div className="donor-signup-layout">
        <section className="signup-card">
          <div className="signup-heading"><div className="signup-icon"><UserRoundPlus size={20} /></div><div><h2>Your donor profile</h2><p>Fields marked with <span>*</span> are required.</p></div></div>
          <form className="form-grid" onSubmit={submit}>
            <label className="form-field full-field"><span>Full name *</span><input required maxLength={70} value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your full name" /></label>
            <label className="form-field"><span>Blood group *</span><select value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value as BloodGroup)}>{bloodGroups.map((group) => <option key={group}>{group}</option>)}</select></label>
            <label className="form-field"><span>Age *</span><input required type="number" min="18" max="100" value={age} onChange={(event) => setAge(event.target.value)} placeholder="18 or above" /></label>
            <label className="form-field"><span>City *</span><input required maxLength={60} value={city} onChange={(event) => setCity(event.target.value)} placeholder="Your city" /></label>
            <label className="form-field"><span>Area or neighborhood *</span><input required maxLength={80} value={area} onChange={(event) => setArea(event.target.value)} placeholder="e.g. Andheri West" /></label>
            <label className="form-field full-field"><span>Phone number *</span><input required type="tel" maxLength={20} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+91 98765 43210" /></label>
            <label className="availability-check full-field"><input type="checkbox" checked={available} onChange={(event) => setAvailable(event.target.checked)} /><span className="check-box">{available && <Check size={13} />}</span><span><strong>I’m available to donate</strong><small>Your availability is shown in the public directory.</small></span></label>
            <label className="availability-check full-field"><input type="checkbox" required checked={directoryConsent} onChange={(event) => setDirectoryConsent(event.target.checked)} /><span className="check-box">{directoryConsent && <Check size={13} />}</span><span><strong>I agree to be listed in the donor directory</strong><small>My name, blood group, city, area, and availability may be shown publicly.</small></span></label>
            <label className="availability-check full-field"><input type="checkbox" checked={emailReminders} onChange={(event) => setEmailReminders(event.target.checked)} /><span className="check-box">{emailReminders && <Check size={13} />}</span><span><strong>Email me optional availability reminders</strong><small>Only sent to your account email. You can turn them off later in donor settings.</small></span></label>
            {emailReminders && <label className="form-field full-field"><span>Reminder frequency</span><select value={reminderInterval} onChange={(event) => setReminderInterval(event.target.value)}><option value="30">Every 30 days</option><option value="60">Every 60 days</option><option value="90">Every 90 days</option></select></label>}
            <div className="form-disclaimer full-field"><ShieldCheck size={15} /> Your contact details are only for donation coordination. Always confirm eligibility with a healthcare professional.</div>
            <div className="modal-actions full-field"><button type="button" className="button button-outline" onClick={() => navigate('/')} disabled={isSubmitting}>Cancel</button><button type="submit" className="button button-primary" disabled={isSubmitting}>{isSubmitting ? 'Joining…' : <><Heart size={16} /> Join as a donor</>}</button></div>
          </form>
        </section>
        <aside className="signup-aside">
          <div className="aside-heart"><HeartPulse size={31} /></div>
          <div className="eyebrow">WHY DONATE?</div>
          <h2>Be the reason<br />someone smiles<br />again.</h2>
          <p>Blood cannot be manufactured. It can only come from generous people like you.</p>
          <div className="aside-facts">
            <div><span className="fact-number">01</span><span>One donation can help save up to three lives.</span></div>
            <div><span className="fact-number">02</span><span>Donating blood takes about 10 minutes.</span></div>
            <div><span className="fact-number">03</span><span>Your local community needs you.</span></div>
          </div>
          <div className="aside-footnote"><ShieldCheck size={14} /> Donation eligibility is determined by medical professionals.</div>
        </aside>
      </div>
    </>
  )
}

function EmptyState({ title, copy }: { title: string; copy: string }) {
  return <div className="empty-state"><div className="empty-icon"><Search size={20} /></div><strong>{title}</strong><p>{copy}</p></div>
}

export default App
