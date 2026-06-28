const supabase = require('../config/supabase');

async function ensureStorageBucket() {
  try {
    const { data: buckets, error: listError } = await supabase.storage.listBuckets();
    if (listError) {
      console.warn('Warning: Could not fetch list of storage buckets.', listError.message);
      return;
    }

    const bucketExists = buckets.some(b => b.name === 'item-images');
    if (bucketExists) {
      console.log('◇ Storage: Bucket "item-images" is verified.');
      return;
    }

    console.log('◇ Storage: Creating bucket "item-images" in Supabase...');
    const { error: createError } = await supabase.storage.createBucket('item-images', {
      public: true,
      allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'],
      fileSizeLimit: 5 * 1024 * 1024 // 5MB
    });

    if (createError) {
      console.error('Failed to create bucket "item-images":', createError.message);
    } else {
      console.log('◇ Storage: Bucket "item-images" created successfully and set to Public.');
    }
  } catch (err) {
    console.error('Unexpected error verifying storage bucket:', err.message);
  }
}

module.exports = ensureStorageBucket;
