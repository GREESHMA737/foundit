const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function main() {
  // 1. Log in
  console.log('Logging in as saigreeshma737@gmail.com...');
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: 'saigreeshma737@gmail.com',
    password: 'TestPassword123!'
  });
  
  if (authError) {
    console.error('Auth error:', authError);
    return;
  }
  
  const token = authData.session.access_token;
  console.log('Logged in successfully. Access token length:', token.length);
  
  // 2. Make PUT request to approve claim
  const claimId = '61409e11-565c-4314-98f1-5dd82ce889a7';
  console.log(`Approving claim ${claimId} via local server...`);
  
  const res = await fetch(`http://localhost:5000/api/claims/${claimId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ status: 'Approved' })
  });
  
  console.log('Server response status:', res.status);
  const json = await res.json();
  console.log('Server response body:', JSON.stringify(json, null, 2));
}

main();
