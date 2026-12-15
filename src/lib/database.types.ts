// Database types for Pickleball Club Manager
// Mirrors the Supabase PostgreSQL schema defined in the design document

// ============ Custom Enum Types ============

export type AppRole = 'MEMBER' | 'ADMIN'
export type MatchMode = 'SINGLES' | 'DOUBLES'
export type MatchStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type TeamEnum = 'TEAM_A' | 'TEAM_B'
export type TxType = 'INCOME' | 'EXPENSE'
export type MembershipStatus = 'ACTIVE' | 'PENDING' | 'INVITED'
export type MembershipRole = 'MEMBER' | 'ADMIN'

// ============ Club & Membership Interfaces ============

export interface Club {
  id: string
  name: string
  created_by: string
  created_at: string
}

export interface Membership {
  id: string
  club_id: string
  user_id: string
  role: MembershipRole
  status: MembershipStatus
  elo_rating: number
  joined_at: string
}

// ============ Database Schema ============

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          email: string
          role: AppRole
          elo_rating: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          email: string
          role?: AppRole
          elo_rating?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          email?: string
          role?: AppRole
          elo_rating?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      clubs: {
        Row: {
          id: string
          name: string
          created_by: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          created_by: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          created_by?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'clubs_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      memberships: {
        Row: {
          id: string
          club_id: string
          user_id: string
          role: MembershipRole
          status: MembershipStatus
          elo_rating: number
          joined_at: string
        }
        Insert: {
          id?: string
          club_id: string
          user_id: string
          role?: MembershipRole
          status?: MembershipStatus
          elo_rating?: number
          joined_at?: string
        }
        Update: {
          id?: string
          club_id?: string
          user_id?: string
          role?: MembershipRole
          status?: MembershipStatus
          elo_rating?: number
          joined_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'memberships_club_id_fkey'
            columns: ['club_id']
            isOneToOne: false
            referencedRelation: 'clubs'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'memberships_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      matches: {
        Row: {
          id: string
          played_at: string
          mode: MatchMode
          status: MatchStatus
          court: string | null
          created_by: string | null
          approved_by: string | null
          approved_at: string | null
          created_at: string
          club_id: string
          youtube_url: string | null
        }
        Insert: {
          id?: string
          played_at: string
          mode: MatchMode
          status?: MatchStatus
          court?: string | null
          created_by?: string | null
          approved_by?: string | null
          approved_at?: string | null
          created_at?: string
          club_id: string
          youtube_url?: string | null
        }
        Update: {
          id?: string
          played_at?: string
          mode?: MatchMode
          status?: MatchStatus
          court?: string | null
          created_by?: string | null
          approved_by?: string | null
          approved_at?: string | null
          created_at?: string
          club_id?: string
          youtube_url?: string | null
        }
        Relationships: []
      }
      match_sets: {
        Row: {
          id: string
          match_id: string
          set_number: number
          team_a_score: number
          team_b_score: number
        }
        Insert: {
          id?: string
          match_id: string
          set_number: number
          team_a_score: number
          team_b_score: number
        }
        Update: {
          id?: string
          match_id?: string
          set_number?: number
          team_a_score?: number
          team_b_score?: number
        }
        Relationships: [
          {
            foreignKeyName: 'match_sets_match_id_fkey'
            columns: ['match_id']
            isOneToOne: false
            referencedRelation: 'matches'
            referencedColumns: ['id']
          },
        ]
      }
      match_players: {
        Row: {
          id: string
          match_id: string
          user_id: string
          team: TeamEnum
          is_winner: boolean
          elo_before: number
          elo_after: number
          elo_change: number
        }
        Insert: {
          id?: string
          match_id: string
          user_id: string
          team: TeamEnum
          is_winner: boolean
          elo_before: number
          elo_after: number
          elo_change: number
        }
        Update: {
          id?: string
          match_id?: string
          user_id?: string
          team?: TeamEnum
          is_winner?: boolean
          elo_before?: number
          elo_after?: number
          elo_change?: number
        }
        Relationships: [
          {
            foreignKeyName: 'match_players_match_id_fkey'
            columns: ['match_id']
            isOneToOne: false
            referencedRelation: 'matches'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'match_players_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      transactions: {
        Row: {
          id: string
          description: string
          amount: number
          type: TxType
          category: string | null
          transaction_date: string
          created_by: string
          paid_by: string | null
          receipt_url: string | null
          created_at: string
          club_id: string
        }
        Insert: {
          id?: string
          description: string
          amount: number
          type: TxType
          category?: string | null
          transaction_date: string
          created_by: string
          paid_by?: string | null
          receipt_url?: string | null
          created_at?: string
          club_id: string
        }
        Update: {
          id?: string
          description?: string
          amount?: number
          type?: TxType
          category?: string | null
          transaction_date?: string
          created_by?: string
          paid_by?: string | null
          receipt_url?: string | null
          created_at?: string
          club_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'transactions_paid_by_fkey'
            columns: ['paid_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      monthly_dues: {
        Row: {
          id: string
          user_id: string
          month: string
          status: DuesStatus
          transaction_id: string | null
          transaction_type: TxType
          transaction_category: string
          updated_by: string | null
          updated_at: string
          club_id: string
        }
        Insert: {
          id?: string
          user_id: string
          month: string
          status?: DuesStatus
          transaction_id?: string | null
          updated_by?: string | null
          updated_at?: string
          club_id: string
        }
        Update: {
          id?: string
          user_id?: string
          month?: string
          status?: DuesStatus
          transaction_id?: string | null
          updated_by?: string | null
          updated_at?: string
          club_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'monthly_dues_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'monthly_dues_updated_by_fkey'
            columns: ['updated_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'monthly_dues_transaction_scope_fkey'
            columns: ['club_id', 'transaction_id', 'user_id', 'transaction_type', 'transaction_category']
            isOneToOne: false
            referencedRelation: 'transactions'
            referencedColumns: ['club_id', 'id', 'paid_by', 'type', 'category']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      save_monthly_due: {
        Args: {
          p_club_id: string
          p_user_id: string
          p_month: string
          p_status: DuesStatus
          p_expected_status: DuesStatus
          p_expected_transaction_id?: string | null
          p_transaction_id?: string | null
          p_amount?: number | null
          p_transaction_date?: string | null
          p_delete_transaction?: boolean
        }
        Returns: Database['public']['Tables']['monthly_dues']['Row']
      }
      calculate_elo: {
        Args: {
          rating_a: number
          rating_b: number
          a_wins: boolean
          k_factor?: number
        }
        Returns: {
          new_rating_a: number
          new_rating_b: number
          change_a: number
          change_b: number
        }[]
      }
      record_match: {
        Args: {
          p_club_id: string
          p_mode: MatchMode
          p_team_a_ids: string[]
          p_team_b_ids: string[]
          p_winner_team: TeamEnum
          p_played_at?: string
          p_court?: string | null
          p_sets?: unknown
        }
        Returns: {
          match_id: string
          status: MatchStatus
          elo_changes: {
            user_id: string
            old_elo: number
            new_elo: number
            change: number
          }[]
        }
      }
      approve_match: {
        Args: {
          p_match_id: string
        }
        Returns: {
          match_id: string
          elo_changes: {
            user_id: string
            old_elo: number
            new_elo: number
            change: number
          }[]
        }
      }
      reject_match: {
        Args: {
          p_match_id: string
        }
        Returns: {
          match_id: string
          status: string
        }
      }
      get_financial_summary: {
        Args: {
          p_club_id: string
          p_from_date?: string | null
          p_to_date?: string | null
        }
        Returns: {
          total_income: number
          total_expense: number
          balance: number
          transaction_count: number
        }
      }
      get_club_member_counts: {
        Args: Record<string, never>
        Returns: {
          club_id: string
          member_count: number
        }[]
      }
      delete_club: {
        Args: {
          p_club_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: AppRole
      match_mode: MatchMode
      match_status: MatchStatus
      team_enum: TeamEnum
      tx_type: TxType
      membership_status: MembershipStatus
      membership_role: MembershipRole
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

// ============ Monthly Dues Status ============

export type DuesStatus = 'paid' | 'unpaid' | 'exempt'

// ============ Convenience Type Helpers ============

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type InsertTables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert']

export type UpdateTables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update']

export type Profile = Tables<'profiles'>
export type Match = Tables<'matches'>
export type MatchPlayer = Tables<'match_players'>
export type MatchSet = Tables<'match_sets'>
export type Transaction = Tables<'transactions'>

export interface MonthlyDue {
  id: string
  user_id: string
  month: string
  status: DuesStatus
  transaction_id: string | null
  updated_by: string | null
  updated_at: string
}
