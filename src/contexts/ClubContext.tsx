import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { getUserMemberships } from '../services/memberships'
import type { ClubWithMembership } from '../services/memberships'

const ACTIVE_CLUB_KEY = 'activeClubId'

export interface ClubContextType {
  clubs: ClubWithMembership[]
  activeClub: ClubWithMembership | null
  loading: boolean
  setActiveClub: (clubId: string) => void
  refreshClubs: () => Promise<void>
  isAdmin: boolean
}

const ClubContext = createContext<ClubContextType | undefined>(undefined)

export function ClubProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [clubs, setClubs] = useState<ClubWithMembership[]>([])
  const [activeClub, setActiveClubState] = useState<ClubWithMembership | null>(null)
  const [loading, setLoading] = useState(true)

  const setActiveClub = useCallback(
    (clubId: string) => {
      const found = clubs.find((c) => c.club.id === clubId) ?? null
      setActiveClubState(found)
      if (found) {
        localStorage.setItem(ACTIVE_CLUB_KEY, clubId)
      }
    },
    [clubs]
  )

  const refreshClubs = useCallback(async () => {
    if (!user) {
      setClubs([])
      setActiveClubState(null)
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const memberships = await getUserMemberships(user.id)
      setClubs(memberships)

      if (memberships.length === 0) {
        setActiveClubState(null)
        localStorage.removeItem(ACTIVE_CLUB_KEY)
      } else {
        const savedId = localStorage.getItem(ACTIVE_CLUB_KEY)
        const saved = savedId
          ? memberships.find((c) => c.club.id === savedId) ?? null
          : null

        if (saved) {
          setActiveClubState(saved)
        } else {
          // First login or saved club no longer valid — use first club
          setActiveClubState(memberships[0])
          localStorage.setItem(ACTIVE_CLUB_KEY, memberships[0].club.id)
        }
      }
    } catch (error) {
      console.error('Error fetching club memberships:', error)
      setClubs([])
      setActiveClubState(null)
    } finally {
      setLoading(false)
    }
  }, [user])

  // Fetch memberships when user changes (login/logout)
  useEffect(() => {
    refreshClubs()
  }, [refreshClubs])

  const isAdmin = activeClub?.membership.role === 'ADMIN'

  const value: ClubContextType = {
    clubs,
    activeClub,
    loading,
    setActiveClub,
    refreshClubs,
    isAdmin,
  }

  return <ClubContext.Provider value={value}>{children}</ClubContext.Provider>
}

export function useClub(): ClubContextType {
  const context = useContext(ClubContext)
  if (context === undefined) {
    throw new Error('useClub must be used within a ClubProvider')
  }
  return context
}
