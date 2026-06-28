// FoundIt Supabase Client Initializer

async function initSupabase() {
  try {
    // Dynamically retrieve public Supabase credentials from Express backend
    const res = await fetch('/api/config');
    if (!res.ok) {
      throw new Error('Failed to retrieve config from server');
    }
    
    const config = await res.json();
    
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      console.error('SUPABASE_URL or SUPABASE_ANON_KEY is not defined in the backend environment.');
      return null;
    }
    
    // createClient is loaded via the Supabase CDN in index.html
    if (typeof supabase !== 'undefined' && supabase.createClient) {
      window.supabaseClient = supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
      return window.supabaseClient;
    } else if (window.supabase && window.supabase.createClient) {
      window.supabaseClient = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
      return window.supabaseClient;
    }
    
    console.error('Supabase SDK client library not loaded correctly.');
    return null;
  } catch (err) {
    console.error('Error during Supabase frontend initialization:', err.message);
    return null;
  }
}
