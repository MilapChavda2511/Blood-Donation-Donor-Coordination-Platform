export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-'

export interface Donor {
  id: number
  name: string
  initials: string
  bloodGroup: BloodGroup
  city: string
  area: string
  distance: string
  lastDonation: string
  verified: boolean
  available: boolean
  tone: string
}

export interface BloodRequest {
  id: number
  patient: string
  initials: string
  bloodGroup: BloodGroup
  hospital: string
  city: string
  units: number
  urgency: 'Urgent' | 'Normal'
  neededBy: string
  createdAt: string
  status: 'Open' | 'Matched' | 'Fulfilled'
  verificationStatus: 'Unverified' | 'Hospital details confirmed'
  responseCount: number
  hasResponded: boolean
  pendingDonorIds: number[]
  hasDonated: boolean
  offeredUnits: number
  acceptedUnits: number
  remainingUnits: number
  isOwner: boolean
  isContactable: boolean
}

