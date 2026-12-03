import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://ukftvaqzprtukrfktphr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_X1_kIt0TqrqFLGPqDnr5AQ_tnOPYtM2';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);