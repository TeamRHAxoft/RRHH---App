import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Si se entra desde el mail de "olvidé mi contraseña", lo anotamos antes de que
// Supabase limpie la dirección, para pedir la contraseña nueva.
export const vieneDeRecuperacion =
  typeof window !== 'undefined' && /type=recovery/.test(window.location.hash + window.location.search)

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
