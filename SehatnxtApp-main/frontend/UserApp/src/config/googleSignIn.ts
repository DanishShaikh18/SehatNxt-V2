/**
 * Google OAuth client IDs (Google Cloud Console). Use the same Web client in
 * Supabase → Authentication → Providers → Google.
 *
 * Sign-in still goes through Supabase (`signInWithOAuth`); these values are kept
 * in one place for parity with Console / future native Google Sign-In.
 */
export const googleSignInClientConfig = {
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
} as const;
