const ticketService = require('../service/ticketService');

/**
 * Create a new ticket (Customer only)
 */
const createTicket = async (req, res, next) => {
  try {
    const { title, description } = req.body;
    const ticket = await ticketService.createTicket({
      title,
      description,
      createdById: req.user.id
    });
    
    res.status(201).json({
      message: 'Ticket created successfully',
      ticket
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all tickets (filtered by user permissions)
 * - Admin: Sees all
 * - Employee: Sees assigned to them
 * - User: Sees created by them
 */
const getTickets = async (req, res, next) => {
  try {
    const tickets = await ticketService.getTickets(req.user);
    res.status(200).json({ tickets });
  } catch (error) {
    next(error);
  }
};

/**
 * Get ticket details by ID (with access controls)
 */
const getTicketById = async (req, res, next) => {
  try {
    const ticket = await ticketService.getTicketById(req.params.id, req.user);
    res.status(200).json({ ticket });
  } catch (error) {
    const code = error.message.includes('Unauthorized') ? 403 : 404;
    error.statusCode = code;
    next(error);
  }
};

/**
 * Update ticket details
 * - Customer: Can only update if status is pending
 * - Admin: Can update anytime
 */
const updateTicket = async (req, res, next) => {
  try {
    const ticket = await ticketService.updateTicket(req.params.id, req.body, req.user);
    res.status(200).json({
      message: 'Ticket updated successfully',
      ticket
    });
  } catch (error) {
    const code = error.message.includes('Unauthorized') ? 403 : 400;
    error.statusCode = code;
    next(error);
  }
};

/**
 * Delete a ticket (Admin only)
 */
const deleteTicket = async (req, res, next) => {
  try {
    await ticketService.deleteTicket(req.params.id);
    res.status(200).json({
      message: 'Ticket deleted successfully'
    });
  } catch (error) {
    error.statusCode = 404;
    next(error);
  }
};

/**
 * Manually assign a ticket to an employee (Admin only)
 */
const assignTicket = async (req, res, next) => {
  try {
    const { employeeId } = req.body;
    const ticket = await ticketService.assignTicket(req.params.id, employeeId);
    
    res.status(200).json({
      message: 'Ticket successfully assigned to employee',
      ticket
    });
  } catch (error) {
    error.statusCode = 400;
    next(error);
  }
};

/**
 * Mark a ticket as completed (Employee only)
 */
const completeTicket = async (req, res, next) => {
  try {
    const ticket = await ticketService.completeTicket(req.params.id, req.user.id);
    res.status(200).json({
      message: 'Ticket successfully marked as completed',
      ticket
    });
  } catch (error) {
    const code = error.message.includes('Unauthorized') ? 403 : 400;
    error.statusCode = code;
    next(error);
  }
};

/**
 * Retrieve ticket history for the logged-in customer
 */
const getUserHistory = async (req, res, next) => {
  try {
    const tickets = await ticketService.getUserTicketHistory(req.user.id);
    res.status(200).json({ tickets });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  assignTicket,
  completeTicket,
  getUserHistory
};
