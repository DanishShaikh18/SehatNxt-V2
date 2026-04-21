import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

/** AsyncStorage is required on React Native so PKCE (Google OAuth) can complete code exchange. */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    // Avoid repeated noisy retry loops when network blocks Supabase host on some Wi-Fi/ISP paths.
    autoRefreshToken: false,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
