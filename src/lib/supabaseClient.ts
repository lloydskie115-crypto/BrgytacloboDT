// src/lib/supabaseClient.ts
// Frontend ES Module Syntax matching named imports
import { createClient } from '@supabase/supabase-js';

// Vite environments use import.meta.env, standard CRA uses process.env
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || (process.env.REACT_APP_SUPABASE_URL as string);
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || (process.env.REACT_APP_SUPABASE_ANON_KEY as string);

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("⚠️ Frontend warning: Missing Supabase environment keys configuration.");
}

// FIXED: Exporting as a named constant so import { supabase } from '...' works everywhere safely
export const supabase = createClient(supabaseUrl, supabaseAnonKey);