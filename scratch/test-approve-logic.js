const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function main() {
  const claimId = '61409e11-565c-4314-98f1-5dd82ce889a7';
  const ownerId = '50391a1b-29e1-465b-a679-0e334e68df00'; // saigreeshma737@gmail.com ID
  
  console.log('1. Fetching claim & items...');
  const { data: claim, error: claimError } = await supabase
    .from('claims')
    .select('*, items(user_id, status)')
    .eq('id', claimId)
    .single();
    
  if (claimError) {
    console.error('Fetch error:', claimError);
    return;
  }
  
  console.log('Claim object:', JSON.stringify(claim, null, 2));
  
  const item = claim.items;
  console.log('Item:', item);
  
  if (item.user_id !== ownerId) {
    console.log('Ownership check failed!');
    return;
  }
  console.log('Ownership check passed!');
  
  // Try update
  console.log('2. Updating claim status to Approved...');
  const { data: updatedClaim, error: approveError } = await supabase
    .from('claims')
    .update({ status: 'Approved' })
    .eq('id', claimId)
    .select()
    .single();
    
  if (approveError) {
    console.error('Approve error:', approveError);
    return;
  }
  
  console.log('Updated claim:', updatedClaim);
}

main();
