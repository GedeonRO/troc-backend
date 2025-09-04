// Types Supabase générés automatiquement
// Exécuter: npm run db:generate-types pour mettre à jour

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string | null
          avatar_url: string | null
          phone: string | null
          location: string | null
          bio: string | null
          credits: number
          rating: number
          total_exchanges: number
          is_verified: boolean
          timezone: string
          last_seen: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name?: string | null
          avatar_url?: string | null
          phone?: string | null
          location?: string | null
          bio?: string | null
          credits?: number
          rating?: number
          total_exchanges?: number
          is_verified?: boolean
          timezone?: string
          last_seen?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
         
          full_name?: string | null
          avatar_url?: string | null
          phone?: string | null
          location?: string | null
          bio?: string | null
          credits?: number
          rating?: number
          total_exchanges?: number
          is_verified?: boolean
          
          timezone?: string
          last_seen?: string
          updated_at?: string
        }
      }
      products: {
        Row: {
          id: string
          user_id: string
          title: string
          description: string
          category: string
          estimated_value: number | null
          condition: string
          status: string
          location: string | null
          desired_product: string | null
          images: string[]
          tags: string[]
          views_count: number
          favorites_count: number
          is_featured: boolean
          featured_until: string | null
          coordinates: any | null
          published_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          description: string
          category: string
          estimated_value?: number | null
          condition: string
          status?: string
          location?: string | null
          desired_product?: string | null
          images?: string[]
          tags?: string[]
          views_count?: number
          favorites_count?: number
          is_featured?: boolean
          featured_until?: string | null
          coordinates?: any | null
          published_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          title?: string
          description?: string
          category?: string
          estimated_value?: number | null
          condition?: string
          status?: string
          location?: string | null
          desired_product?: string | null
          images?: string[]
          tags?: string[]
          is_featured?: boolean
          featured_until?: string | null
          updated_at?: string
        }
      }
      // Autres tables...
      credit_transactions: {
        Row: {
          id: string
          user_id: string
          amount: number
          type: string
          description: string | null
          exchange_id: string | null
          payment_transaction_id: string | null
          payment_method: string | null
          balance_after: number
          metadata: any | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          amount: number
          type: string
          description?: string | null
          exchange_id?: string | null
          payment_transaction_id?: string | null
          payment_method?: string | null
          balance_after: number
          metadata?: any | null
          created_at?: string
        }
        Update: {
          amount?: number
          type?: string
          description?: string | null
          balance_after?: number
          metadata?: any | null
        }
      }
    }
    Enums: {
      product_status: 'draft' | 'available' | 'negotiating' | 'exchanged' | 'withdrawn'
      product_condition: 'new' | 'very_good' | 'good' | 'acceptable'
      product_category: 'electronics' | 'clothing' | 'home_garden' | 'sports_leisure' | 'books_media' | 'vehicles' | 'services' | 'other'
      credit_transaction_type: 'purchase' | 'spend' | 'refund' | 'bonus' | 'penalty'
    }
  }
}