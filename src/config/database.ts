import { createClient } from '@supabase/supabase-js';

import { Database } from '../types/supabase'; // Adjust the path as needed

const supabaseUrl = process.env['SUPABASE_URL']!;
const supabaseServiceKey = process.env['SUPABASE_SERVICE_ROLE_KEY']!;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase configuration. Please check your environment variables.');
}

// Client Supabase avec clé service (pour les opérations backend)
export const supabaseAdmin = createClient<Database>(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Client Supabase avec clé publique (pour les opérations utilisateur)
export const supabase = createClient<Database>(supabaseUrl, process.env['SUPABASE_ANON_KEY']!, {
  auth: {
    autoRefreshToken: true,
    persistSession: true
  }
});

// Types de base de données exportés
export type { Database } from '../types/supabase';
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update'];
export type Enums<T extends keyof Database['public']['Enums']> = Database['public']['Enums'][T];

// Types spécifiques pour les entités principales
export type Profile = Tables<'profiles'>;
export type Product = Tables<'products'>;

export type CreditTransaction = Tables<'credit_transactions'>;


// Test de connexion à la base de données
export async function testDatabaseConnection(): Promise<boolean> {
  try {
    const { data, error } = await supabaseAdmin.from('profiles').select('id').limit(1);
    
    if (error) {
      console.error('Database connection test failed:', error);
      return false;
    }
    
    console.log('✅ Database connection successful');
    return true;
  } catch (error) {
    console.error('Database connection test error:', error);
    return false;
  }
}

// Fonction utilitaire pour gérer les erreurs Supabase
export function handleSupabaseError(error: any, context: string = 'Database operation') {
  console.error(`${context} failed:`, {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint
  });
  
  // Mappage des erreurs communes
  const errorMessages: Record<string, string> = {
    '23505': 'Cette valeur existe déjà dans la base de données',
    '23503': 'Référence invalide - l\'élément référencé n\'existe pas',
    '42501': 'Permissions insuffisantes pour cette opération',
    'PGRST116': 'Aucun résultat trouvé',
    'PGRST301': 'Violation de politique de sécurité'
  };
  
  return errorMessages[error.code] || error.message || 'Erreur de base de données inconnue';
}