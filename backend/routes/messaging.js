const express = require('express');
const router = express.Router();

// Placeholder for future REST messaging endpoints
router.get('/', (req, res) => {
  res.json({ message: 'Messaging is handled via Socket.io' });
});

module.exports = router;
