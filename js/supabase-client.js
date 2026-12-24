// Shared Supabase client — loaded on every page after the supabase-js CDN script.
const SUPABASE_URL = 'https://kzvheplmtzjmzcxjkxub.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ohcQ5SUnO_lH_HYGgOtxnQ_umqwx027';
// What a sign-in that has just come back to this page says in the address:
// 'ok', 'error' (cancelled or refused), or '' when none has. Read before
// createClient(): supabase-js takes the token out again in its own time.
// (A client set to flowType 'pkce' would find ?code= there instead.)
// js/auth.js uses it to take people back to where they signed in from.
const SIGN_IN_ANSWER = /[?#&]error(_code|_description)?=/.test(location.search + location.hash) ? 'error'
  : /[?#&]access_token=/.test(location.search + location.hash) ? 'ok' : '';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
