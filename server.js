const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const itemRoutes = require('./backend/routes/itemRoutes');
const claimRoutes = require('./backend/routes/claimRoutes');
const userRoutes = require('./backend/routes/userRoutes');

const ensureStorageBucket = require('./backend/services/storageInitializer');

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for frontend flexibility
app.use(cors());

// Parse JSON and form-urlencoded requests
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets from the public directory (caching disabled for development)
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, filepath) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  }
}));

// Expose Supabase public credentials for frontend client initialization
app.get('/api/config', (req, res) => {
  res.json({
    supabaseUrl: process.env.SUPABASE_URL,
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY
  });
});

// API Route Mountpoints
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/users', userRoutes);

// SPA Client-side Route Catch-All (Express 5 compatible)
app.get('*splat', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Express Server locally (bypassed in Netlify serverless environment)
if (process.env.NETLIFY !== 'true' && !process.env.LAMBDA_TASK_ROOT) {
  app.listen(PORT, async () => {
    console.log(`========================================`);
    console.log(` FoundIt Server running on port ${PORT}`);
    console.log(` Local: http://localhost:${PORT}`);
    console.log(`========================================`);
    
    // Verify/create the item-images bucket in Supabase automatically
    await ensureStorageBucket();
  });
}

module.exports = app;
