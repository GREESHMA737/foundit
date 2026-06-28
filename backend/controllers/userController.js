const supabase = require('../config/supabase');

// Get profile details with total posts count
exports.getProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    // 1. Fetch user metadata from public.users table
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (userError || !user) {
      return res.status(404).json({ error: 'User profile not found.' });
    }

    // 2. Fetch total items reported by this user
    const { count, error: countError } = await supabase
      .from('items')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    if (countError) throw countError;

    return res.status(200).json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      avatar_url: user.avatar_url,
      totalPosts: count || 0
    });
  } catch (error) {
    console.error('Error fetching user profile:', error.message);
    return res.status(500).json({ error: 'Failed to retrieve profile.' });
  }
};

// Update profile details
exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, phone, avatar_url } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Name is required.' });
    }

    // Update public.users record
    const { data: updatedUser, error } = await supabase
      .from('users')
      .update({
        name,
        phone: phone || null,
        avatar_url: avatar_url || null
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json(updatedUser);
  } catch (error) {
    console.error('Error updating user profile:', error.message);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
};
