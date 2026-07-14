const express = require('express');
const ticketController = require('../controller/ticketController');
const { authenticate, authorizeRoles } = require('../middleware/authMiddleware');
const { validateTicket, validateAssign } = require('../middleware/validationMiddleware');

const router = express.Router();

// Apply authentication to all ticket endpoints
router.use(authenticate);

// Ticket history (Customer only, but we allow admin too just in case)
router.get('/history', authorizeRoles('user', 'admin'), ticketController.getUserHistory);
router.get('/history/user', authorizeRoles('user', 'admin'), ticketController.getUserHistory); // Alias for compatibility

// General CRUD
router.post('/', authorizeRoles('user'), validateTicket, ticketController.createTicket);
router.get('/', ticketController.getTickets); // Handler performs role-based filtering internally
router.get('/:id', ticketController.getTicketById);
router.put('/:id', authorizeRoles('user', 'admin'), ticketController.updateTicket);
router.delete('/:id', authorizeRoles('admin'), ticketController.deleteTicket);

// State transitions
router.post('/:id/assign', authorizeRoles('admin'), validateAssign, ticketController.assignTicket);
router.post('/:id/complete', authorizeRoles('employee'), ticketController.completeTicket);

module.exports = router;
