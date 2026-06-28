const supabase = require('../config/supabase');

// Get all claims submitted BY the current logged-in user
exports.getMyClaims = async (req, res) => {
  try {
    const claimantId = req.user.id;

    const { data: claims, error } = await supabase
      .from('claims')
      .select(`
        id, status, message, created_at,
        items (
          id, title, type, category, location, status, image_url,
          user_id,
          users ( name, email, phone, avatar_url )
        )
      `)
      .eq('claimant_id', claimantId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // For approved claims, reveal the poster's contact info
    const result = (claims || []).map(claim => {
      const item = claim.items;
      const poster = item?.users || {};
      return {
        id: claim.id,
        status: claim.status,
        message: claim.message,
        created_at: claim.created_at,
        item: {
          id: item?.id,
          title: item?.title,
          type: item?.type,
          category: item?.category,
          location: item?.location,
          status: item?.status,
          image_url: item?.image_url,
        },
        // Only reveal poster contact if claim is Approved
        poster: claim.status === 'Approved' ? {
          name: poster.name || 'Unknown',
          email: poster.email || null,
          phone: poster.phone || null,
          avatar_url: poster.avatar_url || null,
        } : {
          name: poster.name || 'Unknown',
          avatar_url: poster.avatar_url || null,
        }
      };
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error('Error fetching user claims:', error.message);
    return res.status(500).json({ error: 'Failed to fetch your claims.' });
  }
};

// Create a claim request
exports.createClaim = async (req, res) => {
  try {
    const { item_id, message } = req.body;
    const claimantId = req.user.id;

    if (!item_id || !message) {
      return res.status(400).json({ error: 'Item ID and message are required.' });
    }

    // 1. Fetch item details
    const { data: item, error: itemError } = await supabase
      .from('items')
      .select('user_id, status')
      .eq('id', item_id)
      .single();

    if (itemError || !item) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    // 2. Validate: Cannot claim own item
    if (item.user_id === claimantId) {
      return res.status(400).json({ error: 'You cannot claim an item you reported.' });
    }

    // 3. Validate: Item status must be open
    if (item.status === 'Returned') {
      return res.status(400).json({ error: 'This item has already been returned and cannot be claimed.' });
    }

    // 4. Validate: Only one pending/existing claim per claimant per item
    const { data: existingClaims, error: claimsError } = await supabase
      .from('claims')
      .select('status')
      .eq('item_id', item_id)
      .eq('claimant_id', claimantId);

    if (claimsError) throw claimsError;

    if (existingClaims && existingClaims.length > 0) {
      const hasPendingOrApproved = existingClaims.some(c => c.status === 'Pending' || c.status === 'Approved');
      if (hasPendingOrApproved) {
        return res.status(400).json({ error: 'You already have a pending or approved claim for this item.' });
      }
    }

    // 5. Insert claim
    const { data: claim, error: insertError } = await supabase
      .from('claims')
      .insert({
        item_id,
        claimant_id: claimantId,
        message,
        status: 'Pending'
      })
      .select()
      .single();

    if (insertError) {
      // Handle db constraints if any raced through
      if (insertError.code === '23505') {
        return res.status(400).json({ error: 'You have already submitted a claim request for this item.' });
      }
      throw insertError;
    }

    return res.status(201).json(claim);
  } catch (error) {
    console.error('Error creating claim:', error.message);
    return res.status(500).json({ error: 'Failed to submit claim request.' });
  }
};

// Approve or reject a claim request
exports.updateClaimStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'Approved' or 'Rejected'
    const ownerId = req.user.id;

    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be Approved or Rejected.' });
    }

    // 1. Fetch claim and parent item details to check ownership
    const { data: claim, error: claimError } = await supabase
      .from('claims')
      .select('*, items(user_id, status)')
      .eq('id', id)
      .single();

    if (claimError || !claim) {
      return res.status(404).json({ error: 'Claim request not found.' });
    }

    const item = claim.items;
    
    // Validate that current user is the owner of the item
    if (item.user_id !== ownerId) {
      return res.status(403).json({ error: 'Unauthorized. Only the owner of the item can manage claims.' });
    }

    if (item.status === 'Returned') {
      return res.status(400).json({ error: 'Cannot approve claims for an item that has already been returned.' });
    }

    // 2. Perform transaction-like steps for approval/rejection
    if (status === 'Approved') {
      // Approve the selected claim
      const { data: updatedClaim, error: approveError } = await supabase
        .from('claims')
        .update({ status: 'Approved' })
        .eq('id', id)
        .select()
        .single();

      if (approveError) throw approveError;

      // Auto-reject all other pending claims for this item
      const { error: rejectOthersError } = await supabase
        .from('claims')
        .update({ status: 'Rejected' })
        .eq('item_id', claim.item_id)
        .neq('id', id)
        .eq('status', 'Pending');

      if (rejectOthersError) {
        console.warn('Failed to auto-reject other claims:', rejectOthersError.message);
      }

      return res.status(200).json({ 
        message: 'Claim request approved successfully.',
        claim: updatedClaim 
      });
    } else {
      // Reject the selected claim
      const { data: updatedClaim, error: rejectError } = await supabase
        .from('claims')
        .update({ status: 'Rejected' })
        .eq('id', id)
        .select()
        .single();

      if (rejectError) throw rejectError;

      return res.status(200).json({ 
        message: 'Claim request rejected.',
        claim: updatedClaim 
      });
    }
  } catch (error) {
    console.error('Error updating claim status:', error.message);
    return res.status(500).json({ error: 'Failed to update claim request.' });
  }
};
