const express = require('express');
const router = express.Router();
const itemController = require('../controllers/itemController');
const { authMiddleware, optionalAuth } = require('../middleware/auth');
const multer = require('multer');

// Configure multer memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// Protected custom queries (Must be defined before dynamic parameterized routes)
router.get('/my/posts', authMiddleware, itemController.getMyPosts);

// Public listings and lookup
router.get('/', itemController.getItems);
router.get('/:id', optionalAuth, itemController.getItemById);

// Protected mutations
router.post('/', authMiddleware, upload.single('image'), itemController.createItem);
router.put('/:id', authMiddleware, upload.single('image'), itemController.updateItem);
router.delete('/:id', authMiddleware, itemController.deleteItem);
router.put('/:id/returned', authMiddleware, itemController.markAsReturned);

module.exports = router;
