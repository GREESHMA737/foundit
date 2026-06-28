const supabase = require('../config/supabase');
const path = require('path');

// Get all items with optional filters: category, type, search, status
exports.getItems = async (req, res) => {
  try {
    const { category, type, search, status } = req.query;

    let query = supabase
      .from('items')
      .select('*, users(name, avatar_url)');

    if (category) {
      query = query.eq('category', category);
    }
    if (type) {
      query = query.eq('type', type);
    }
    if (status) {
      query = query.eq('status', status);
    }
    if (search) {
      // Direct text searching
      query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%,location.ilike.%${search}%`);
    }

    // Sort by newest first
    const { data: items, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json(items);
  } catch (error) {
    console.error('Error fetching items:', error.message);
    return res.status(500).json({ error: 'Failed to retrieve items.' });
  }
};

// Get single item details with contact reveal authorization checks
exports.getItemById = async (req, res) => {
  try {
    const { id } = req.params;
    const requesterId = req.user?.id; // Optional requester ID if authenticated

    // 1. Fetch item with owner details
    const { data: item, error: itemError } = await supabase
      .from('items')
      .select('*, owner:users(*)')
      .eq('id', id)
      .single();

    if (itemError || !item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    // 2. Fetch claims associated with this item
    const { data: claims, error: claimsError } = await supabase
      .from('claims')
      .select('*, claimant:users(*)')
      .eq('item_id', id);

    if (claimsError) throw claimsError;

    // Find if there is an approved claim
    const approvedClaim = claims.find(c => c.status === 'Approved');
    
    // Check if requester is owner or approved claimant
    const isOwner = requesterId === item.user_id;
    const isApprovedClaimant = approvedClaim && requesterId === approvedClaim.claimant_id;

    // Build the clean response
    const responseData = {
      id: item.id,
      title: item.title,
      description: item.description,
      category: item.category,
      type: item.type,
      location: item.location,
      image_url: item.image_url,
      status: item.status,
      created_at: item.created_at,
      user_id: item.user_id,
      // Minimal public owner info
      owner: {
        name: item.owner.name,
        avatar_url: item.owner.avatar_url,
        // Suppress email/phone unless approved
        email: isOwner || isApprovedClaimant ? item.owner.email : null,
        phone: isOwner || isApprovedClaimant ? item.owner.phone : null
      },
      // Check if the current user has a pending claim on this item
      myPendingClaim: requesterId 
        ? claims.find(c => c.claimant_id === requesterId && c.status === 'Pending')
        : null
    };

    // If there is an approved claim, include the claimant contact info for the owner
    if (approvedClaim && (isOwner || isApprovedClaimant)) {
      responseData.approvedClaim = {
        id: approvedClaim.id,
        claimant_id: approvedClaim.claimant_id,
        message: approvedClaim.message,
        status: approvedClaim.status,
        created_at: approvedClaim.created_at,
        claimant: {
          name: approvedClaim.claimant.name,
          email: approvedClaim.claimant.email,
          phone: approvedClaim.claimant.phone,
          avatar_url: approvedClaim.claimant.avatar_url
        }
      };
    }

    return res.status(200).json(responseData);
  } catch (error) {
    console.error('Error fetching item details:', error.message);
    return res.status(500).json({ error: 'Failed to retrieve item details.' });
  }
};

// Create a new item (requires image upload handling)
exports.createItem = async (req, res) => {
  try {
    const { title, description, category, type, location } = req.body;
    const userId = req.user.id;

    // Validation
    if (!title || !description || !category || !type || !location) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    if (!['Lost', 'Found'].includes(type)) {
      return res.status(400).json({ error: 'Type must be Lost or Found.' });
    }

    let imageUrl = null;

    // Handle image upload to Supabase Storage if file is attached
    if (req.file) {
      const file = req.file;
      const fileExt = path.extname(file.originalname);
      // Create a unique filepath
      const fileName = `${userId}-${Date.now()}${fileExt}`;
      const filePath = `items/${fileName}`;

      const { data, error: uploadError } = await supabase.storage
        .from('item-images')
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: true
        });

      if (uploadError) {
        console.error('Supabase upload error:', uploadError);
        return res.status(500).json({ error: 'Failed to upload image to Supabase.' });
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('item-images')
        .getPublicUrl(filePath);

      imageUrl = urlData.publicUrl;
    }

    // Insert item into Database
    const { data: item, error: dbError } = await supabase
      .from('items')
      .insert({
        user_id: userId,
        title,
        description,
        category,
        type,
        location,
        image_url: imageUrl,
        status: 'Open'
      })
      .select()
      .single();

    if (dbError) throw dbError;

    return res.status(201).json(item);
  } catch (error) {
    console.error('Error reporting item:', error.message);
    return res.status(500).json({ error: 'Failed to report item.' });
  }
};

// Update existing item details
exports.updateItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, category, type, location } = req.body;
    const userId = req.user.id;

    // Fetch existing item to check ownership
    const { data: item, error: fetchError } = await supabase
      .from('items')
      .select('user_id, image_url')
      .eq('id', id)
      .single();

    if (fetchError || !item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (item.user_id !== userId) {
      return res.status(403).json({ error: 'Unauthorized to update this item.' });
    }

    let imageUrl = item.image_url;

    // Upload new image if file exists
    if (req.file) {
      const file = req.file;
      const fileExt = path.extname(file.originalname);
      const fileName = `${userId}-${Date.now()}${fileExt}`;
      const filePath = `items/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('item-images')
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: true
        });

      if (uploadError) {
        console.error('Supabase upload error:', uploadError);
        return res.status(500).json({ error: 'Failed to upload new image.' });
      }

      const { data: urlData } = supabase.storage
        .from('item-images')
        .getPublicUrl(filePath);

      imageUrl = urlData.publicUrl;
    }

    // Perform updates
    const { data: updatedItem, error: updateError } = await supabase
      .from('items')
      .update({
        title,
        description,
        category,
        type,
        location,
        image_url: imageUrl
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) throw updateError;

    return res.status(200).json(updatedItem);
  } catch (error) {
    console.error('Error updating item:', error.message);
    return res.status(500).json({ error: 'Failed to update item.' });
  }
};

// Delete item
exports.deleteItem = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check ownership
    const { data: item, error: fetchError } = await supabase
      .from('items')
      .select('user_id, image_url')
      .eq('id', id)
      .single();

    if (fetchError || !item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (item.user_id !== userId) {
      return res.status(403).json({ error: 'Unauthorized to delete this item.' });
    }

    // Delete item record (claims will cascade delete automatically)
    const { error: deleteError } = await supabase
      .from('items')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

    // Optional: Delete photo from storage if it exists
    if (item.image_url) {
      try {
        const urlPath = item.image_url.split('/storage/v1/object/public/item-images/')[1];
        if (urlPath) {
          await supabase.storage.from('item-images').remove([urlPath]);
        }
      } catch (err) {
        console.warn('Failed to delete image from Storage bucket:', err.message);
      }
    }

    return res.status(200).json({ message: 'Item successfully deleted.' });
  } catch (error) {
    console.error('Error deleting item:', error.message);
    return res.status(500).json({ error: 'Failed to delete item.' });
  }
};

// Mark item as returned
exports.markAsReturned = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Check ownership
    const { data: item, error: fetchError } = await supabase
      .from('items')
      .select('user_id')
      .eq('id', id)
      .single();

    if (fetchError || !item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    if (item.user_id !== userId) {
      return res.status(403).json({ error: 'Unauthorized to modify status.' });
    }

    // Update status
    const { data: updatedItem, error: updateError } = await supabase
      .from('items')
      .update({ status: 'Returned' })
      .eq('id', id)
      .select()
      .single();

    if (updateError) throw updateError;

    return res.status(200).json(updatedItem);
  } catch (error) {
    console.error('Error marking item as returned:', error.message);
    return res.status(500).json({ error: 'Failed to update item status.' });
  }
};

// Get items posted by the logged-in user
exports.getMyPosts = async (req, res) => {
  try {
    const userId = req.user.id;

    // Fetch user items
    const { data: items, error: fetchError } = await supabase
      .from('items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (fetchError) throw fetchError;

    // For each item, fetch any claims requests
    const itemsWithClaims = await Promise.all(
      items.map(async (item) => {
        const { data: claims, error: claimsError } = await supabase
          .from('claims')
          .select('*, claimant:users(*)')
          .eq('item_id', item.id);

        if (claimsError) throw claimsError;

        return {
          ...item,
          claims: claims || []
        };
      })
    );

    return res.status(200).json(itemsWithClaims);
  } catch (error) {
    console.error('Error fetching my posts:', error.message);
    return res.status(500).json({ error: 'Failed to retrieve your posts.' });
  }
};
