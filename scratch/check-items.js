const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);

async function main() {
  const { data, error } = await supabase.from('items').select('id, title, user_id');
  if (error) {
    console.error(error);
    return;
  }
  console.log('ITEMS in database:', data);
}
main();
