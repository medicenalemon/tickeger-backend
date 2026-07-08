const Ticket = require('../models/Ticket');
const Notification = require('../models/Notification');

const createNotification = async (userId, ticketId, message, type) => {
  if (!userId) return;
  try {
    await Notification.create({
      user: userId,
      ticket: ticketId,
      message,
      type
    });
  } catch (error) {
    console.error('Error creating notification:', error);
  }
};

// @desc    Get all tickets (with filters)
// @route   GET /api/tickets
// @access  Private
const getTickets = async (req, res) => {
  try {
    const { status, priority, category, assignedTo, search, page = 1, limit = 20 } = req.query;
    
    let query = {};

    // If user is not admin, only show their own tickets or tickets assigned to them
    if (req.user.role !== 'admin') {
      query.$or = [
        { createdBy: req.user._id },
        { assignedTo: req.user._id }
      ];
    }

    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (category) query.category = category;
    if (assignedTo) query.assignedTo = assignedTo;
    if (search) {
      const searchQuery = { $regex: search, $options: 'i' };
      if (query.$or) {
        // Combine with existing $or for non-admin users
        query.$and = [
          { $or: query.$or },
          { $or: [{ title: searchQuery }, { description: searchQuery }, { ticketNumber: searchQuery }] }
        ];
        delete query.$or;
      } else {
        query.$or = [{ title: searchQuery }, { description: searchQuery }, { ticketNumber: searchQuery }];
      }
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [tickets, total] = await Promise.all([
      Ticket.find(query)
        .populate('createdBy', 'name email')
        .populate('assignedTo', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Ticket.countDocuments(query)
    ]);

    res.json({
      tickets,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener tickets', error: error.message });
  }
};

// @desc    Get single ticket
// @route   GET /api/tickets/:id
// @access  Private
const getTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('comments.user', 'name email role');

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket no encontrado' });
    }

    // Non-admin users can only view their own tickets or tickets assigned to them
    if (req.user.role !== 'admin' && 
        ticket.createdBy._id.toString() !== req.user._id.toString() &&
        (!ticket.assignedTo || ticket.assignedTo._id.toString() !== req.user._id.toString())) {
      return res.status(403).json({ message: 'No tienes permisos para ver este ticket' });
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener ticket', error: error.message });
  }
};

// @desc    Create a ticket
// @route   POST /api/tickets
// @access  Private
const createTicket = async (req, res) => {
  try {
    const { title, description, priority, category } = req.body;

    const ticket = await Ticket.create({
      title,
      description,
      priority,
      category,
      createdBy: req.user._id
    });

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email');

    res.status(201).json(populatedTicket);
  } catch (error) {
    res.status(500).json({ message: 'Error al crear ticket', error: error.message });
  }
};

// @desc    Update a ticket
// @route   PUT /api/tickets/:id
// @access  Private (Admin or Creator)
const updateTicket = async (req, res) => {
  try {
    let ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket no encontrado' });
    }

    // Only admin or creator can update
    if (req.user.role !== 'admin' && ticket.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'No tienes permisos para actualizar este ticket' });
    }

    const { title, description, priority, category, status } = req.body;
    
    const oldStatus = ticket.status;

    const updateData = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (priority) updateData.priority = priority;
    if (category) updateData.category = category;
    if (status) updateData.status = status;

    // Set closedAt when status changes to closed/resolved
    if (status && ['cerrado', 'resuelto'].includes(status)) {
      updateData.closedAt = new Date();
    } else if (status) {
      updateData.closedAt = null;
    }

    ticket = await Ticket.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true })
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email');

    if (status && status !== oldStatus) {
      if (ticket.createdBy && ticket.createdBy._id.toString() !== req.user._id.toString()) {
        await createNotification(ticket.createdBy._id, ticket._id, `El estado del ticket "${ticket.title}" cambió a ${status}`, 'status_change');
      }
      if (ticket.assignedTo && ticket.assignedTo._id.toString() !== req.user._id.toString()) {
        await createNotification(ticket.assignedTo._id, ticket._id, `El estado del ticket "${ticket.title}" cambió a ${status}`, 'status_change');
      }
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Error al actualizar ticket', error: error.message });
  }
};

// @desc    Assign ticket to user
// @route   PUT /api/tickets/:id/assign
// @access  Private (Admin only)
const assignTicket = async (req, res) => {
  try {
    const { assignedTo } = req.body;

    let ticket = await Ticket.findById(req.params.id).populate('assignedTo', 'name');

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket no encontrado' });
    }

    // Only admin or creator can assign
    if (req.user.role !== 'admin' && ticket.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'No tienes permisos para asignar este ticket' });
    }

    const oldAssignedId = ticket.assignedTo ? ticket.assignedTo._id.toString() : null;
    const oldAssignedName = ticket.assignedTo ? ticket.assignedTo.name : 'Sin asignar';

    ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { 
        assignedTo: assignedTo || null,
        status: assignedTo ? 'en_progreso' : 'abierto'
      },
      { new: true, runValidators: true }
    )
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email');

    const newAssignedName = ticket.assignedTo ? ticket.assignedTo.name : 'Sin asignar';

    // Handle notifications
    if (assignedTo !== oldAssignedId) {
      const message = oldAssignedId 
        ? `Responsable cambiado de ${oldAssignedName} a ${newAssignedName} en el ticket "${ticket.title}"`
        : `Se te ha asignado el ticket "${ticket.title}"`;

      // Notify new assignee if changed to someone else
      if (assignedTo && assignedTo !== req.user._id.toString()) {
        await createNotification(assignedTo, ticket._id, message, 'assignment');
      }

      // If it was changed from someone else, notify the old assignee and the creator
      if (oldAssignedId) {
        if (oldAssignedId !== req.user._id.toString()) {
          await createNotification(oldAssignedId, ticket._id, message, 'assignment');
        }
        
        // Notify creator if they didn't make the change and they aren't the new/old assignee
        const creatorId = ticket.createdBy._id.toString();
        if (creatorId !== req.user._id.toString() && creatorId !== oldAssignedId && creatorId !== assignedTo) {
          await createNotification(creatorId, ticket._id, message, 'assignment');
        }
      } else {
        // If it was just assigned (no old assignee), notify the creator if they didn't do it
        const creatorId = ticket.createdBy._id.toString();
        if (creatorId !== req.user._id.toString() && creatorId !== assignedTo) {
          await createNotification(creatorId, ticket._id, `El ticket "${ticket.title}" ha sido asignado a ${newAssignedName}`, 'assignment');
        }
      }
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Error al asignar ticket', error: error.message });
  }
};

// @desc    Change ticket status
// @route   PUT /api/tickets/:id/status
// @access  Private (Admin or Assigned user)
const changeStatus = async (req, res) => {
  try {
    const { status } = req.body;

    let ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket no encontrado' });
    }

    // Only admin or assigned user can change status
    if (req.user.role !== 'admin' && 
        (!ticket.assignedTo || ticket.assignedTo.toString() !== req.user._id.toString()) &&
        ticket.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'No tienes permisos para cambiar el estado' });
    }

    const oldStatus = ticket.status;
    const updateData = { status };
    if (['cerrado', 'resuelto'].includes(status)) {
      updateData.closedAt = new Date();
    } else {
      updateData.closedAt = null;
    }

    ticket = await Ticket.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true })
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email');

    if (status && status !== oldStatus) {
      if (ticket.createdBy && ticket.createdBy._id.toString() !== req.user._id.toString()) {
        await createNotification(ticket.createdBy._id, ticket._id, `El estado del ticket "${ticket.title}" cambió a ${status}`, 'status_change');
      }
      if (ticket.assignedTo && ticket.assignedTo._id.toString() !== req.user._id.toString()) {
        await createNotification(ticket.assignedTo._id, ticket._id, `El estado del ticket "${ticket.title}" cambió a ${status}`, 'status_change');
      }
    }

    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: 'Error al cambiar estado', error: error.message });
  }
};

// @desc    Add comment to ticket
// @route   POST /api/tickets/:id/comments
// @access  Private
const addComment = async (req, res) => {
  try {
    const { text } = req.body;

    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket no encontrado' });
    }

    ticket.comments.push({ user: req.user._id, text });
    await ticket.save();

    const updatedTicket = await Ticket.findById(req.params.id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role')
      .populate('comments.user', 'name email role');

    // Notify assignee and creator
    if (updatedTicket.assignedTo && updatedTicket.assignedTo._id.toString() !== req.user._id.toString()) {
      await createNotification(updatedTicket.assignedTo._id, updatedTicket._id, `Nuevo comentario en el ticket "${updatedTicket.title}"`, 'new_comment');
    }
    if (updatedTicket.createdBy && updatedTicket.createdBy._id.toString() !== req.user._id.toString()) {
      await createNotification(updatedTicket.createdBy._id, updatedTicket._id, `Nuevo comentario en el ticket "${updatedTicket.title}"`, 'new_comment');
    }

    res.status(201).json(updatedTicket);
  } catch (error) {
    res.status(500).json({ message: 'Error al agregar comentario', error: error.message });
  }
};

// @desc    Get ticket statistics
// @route   GET /api/tickets/stats
// @access  Private (Admin)
const getStats = async (req, res) => {
  try {
    const [statusStats, priorityStats, categoryStats, totalTickets, recentTickets] = await Promise.all([
      Ticket.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ]),
      Ticket.aggregate([
        { $group: { _id: '$priority', count: { $sum: 1 } } }
      ]),
      Ticket.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } }
      ]),
      Ticket.countDocuments(),
      Ticket.find()
        .populate('createdBy', 'name')
        .populate('assignedTo', 'name')
        .sort({ createdAt: -1 })
        .limit(5)
    ]);

    // Monthly trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    const monthlyTrend = await Ticket.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    res.json({
      total: totalTickets,
      byStatus: statusStats,
      byPriority: priorityStats,
      byCategory: categoryStats,
      monthlyTrend,
      recentTickets
    });
  } catch (error) {
    res.status(500).json({ message: 'Error al obtener estadísticas', error: error.message });
  }
};

module.exports = {
  getTickets,
  getTicket,
  createTicket,
  updateTicket,
  assignTicket,
  changeStatus,
  addComment,
  getStats
};
