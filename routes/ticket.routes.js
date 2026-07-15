const express = require('express');
const {
  getTickets,
  getTicket,
  createTicket,
  updateTicket,
  assignTicket,
  changeStatus,
  addComment,
  getStats,
  deleteTicket
} = require('../controllers/ticketController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

router.get('/stats', authorize('admin'), getStats);
router.route('/').get(getTickets).post(createTicket);
router.route('/:id').get(getTicket).put(updateTicket).delete(authorize('admin'), deleteTicket);
router.put('/:id/assign', assignTicket);
router.put('/:id/status', changeStatus);
router.post('/:id/comments', addComment);

module.exports = router;
