const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function main() {
  const { data: claims, error: err } = await supabase
    .from('claims')
    .select('*, items(user_id, status)');
    
  if (err) {
    console.error('QUERY ERROR:', err);
    return;
  }
  
  console.log('CLAIMS:', JSON.stringify(claims, null, 2));
}

main();
