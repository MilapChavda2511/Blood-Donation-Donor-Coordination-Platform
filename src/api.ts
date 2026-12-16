import type { BloodGroup } from './data'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/+$/, '')

export type ApiUser = {
  name: string
  email: string
  is_admin: boolean
}

export type AuthResult = {
  user: ApiUser
  token: string
}

export type DonorRecord = {
  id: number
  name: string
  blood_group: BloodGroup
  city: string
  area: string
  available: boolean
  verified: boolean
  created_at: string
  email_reminders?: boolean
  reminder_interval_days?: number
  availability_reviewed_at?: string | null
}

export type CreateDonorInput = {
  name: string
  blood_group: BloodGroup
  city: string
  area: string
  age: number
  phone: string
  available: boolean
  directory_consent: boolean
  email_reminders: boolean
  reminder_interval_days: number
}

export type BloodRequestRecord = {
  id: number
  patient: string
  blood_group: BloodGroup
  hospital: string
  city: string
  units: number
  urgency: 'Urgent' | 'Normal'
  needed_by: string
  status: 'Open' | 'Matched' | 'Fulfilled'
  verification_status: 'Unverified' | 'Hospital details confirmed'
  created_at: string
  fulfilled_at: string | null
  responses_count: number
  offered_units: number
  accepted_units: number
  remaining_units: number
  has_donated?: boolean
  is_owner: boolean
  is_contactable: boolean
  has_responded: boolean
  pending_donor_ids?: number[]
}

export type OwnedBloodRequestRecord = BloodRequestRecord & {
  responses: Array<{
    id: number
    status: 'Pending' | 'Accepted' | 'Declined'
    units_offered: number
    units_accepted: number | null
    created_at: string
    donor_name: string
    donor_phone: string | null
  }>
}

export type MyOfferRecord = {
  id: number
  donor_name: string | null
  status: 'Pending' | 'Accepted' | 'Declined'
  units_offered: number
  units_accepted: number | null
  created_at: string
  request: {
    id: number
    blood_group: BloodGroup
    hospital: string
    city: string
    units: number
    status: 'Open' | 'Matched' | 'Fulfilled'
  }
  requester_email: string | null
}

export type MyDonorRecord = {
  id: number
  name: string
  blood_group: BloodGroup
  city: string
  area: string
  available: boolean
  email_reminders: boolean
  reminder_interval_days: number
  availability_reviewed_at: string | null
}

export type CreateBloodRequestInput = {
  patient: string
  blood_group: BloodGroup
  hospital: string
  city: string
  units: number
  urgency: 'Urgent' | 'Normal'
  needed_by: string
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response

  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new Error(`Could not reach the LifeLink API at ${apiBaseUrl}. Make sure the backend is running.`)
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error(`The LifeLink API returned an invalid response (HTTP ${response.status}).`)
  }

  if (!response.ok) {
    if (typeof payload === 'object' && payload !== null) {
      const body = payload as { message?: unknown; errors?: unknown }
      if (typeof body.errors === 'object' && body.errors !== null) {
        const messages = Object.values(body.errors).flatMap((value) =>
          Array.isArray(value) ? value.filter((message): message is string => typeof message === 'string') : [],
        )
        if (messages.length > 0) {
          throw new Error(messages[0])
        }
      }
      if (typeof body.message === 'string') {
        throw new Error(body.message)
      }
    }

    throw new Error(`The LifeLink API request failed (HTTP ${response.status}).`)
  }

  return payload as T
}

export function registerWithApi(input: {
  name: string
  email: string
  password: string
  password_confirmation: string
}) {
  return request<AuthResult>('/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function loginWithApi(input: { email: string; password: string }) {
  return request<AuthResult>('/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function logoutFromApi(token: string) {
  return request<{ message: string }>('/logout', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function getDonors() {
  return request<DonorRecord[]>('/donors')
}

export function createDonor(input: CreateDonorInput, token: string) {
  return request<DonorRecord>('/donors', {
    method: 'POST',
    body: JSON.stringify(input),
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function getMyDonors(token: string) {
  return request<{ donors: MyDonorRecord[] }>('/me/donors', {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function updateMyDonor(
  donorId: number,
  token: string,
  input: { available: boolean; email_reminders: boolean; reminder_interval_days: number },
) {
  return request<MyDonorRecord>(`/me/donors/${donorId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function getBloodRequests(token?: string) {
  return request<BloodRequestRecord[]>('/blood-requests', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

export function createBloodRequest(input: CreateBloodRequestInput, token: string) {
  return request<BloodRequestRecord>('/blood-requests', {
    method: 'POST',
    body: JSON.stringify(input),
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function respondToBloodRequest(
  id: number,
  token: string,
  input: { donor_id: number; units_offered: number; contact_sharing_consent: boolean },
) {
  return request<{ message: string; created: boolean }>(`/blood-requests/${id}/responses`, {
    method: 'POST',
    body: JSON.stringify(input),
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
}

export function getMyBloodRequests(token: string) {
  return request<OwnedBloodRequestRecord[]>('/my/blood-requests', {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function getMyOffers(token: string) {
  return request<MyOfferRecord[]>('/my/offers', {
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function acceptBloodRequestOffer(id: number, token: string, unitsAccepted: number) {
  return request<{ message: string }>(`/blood-request-responses/${id}/accept`, {
    method: 'POST',
    body: JSON.stringify({ units_accepted: unitsAccepted }),
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function declineBloodRequestOffer(id: number, token: string) {
  return request<{ message: string }>(`/blood-request-responses/${id}/decline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function markBloodRequestFulfilled(id: number, token: string) {
  return request<{ message: string }>(`/blood-requests/${id}/fulfill`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  })
}

export function updateBloodRequestVerification(
  id: number,
  token: string,
  verificationStatus: 'Unverified' | 'Hospital details confirmed',
) {
  return request<{ message: string }>(`/blood-requests/${id}/verification`, {
    method: 'PATCH',
    body: JSON.stringify({ verification_status: verificationStatus }),
    headers: { Authorization: `Bearer ${token}` },
  })
}
