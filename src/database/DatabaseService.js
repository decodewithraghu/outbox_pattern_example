const { Sequelize } = require('sequelize');
const path = require('path');
const models = require('./models');

class DatabaseService {
  constructor(dbPath = ':memory:') {
    this.sequelize = new Sequelize({
      dialect: 'sqlite',
      storage: dbPath === ':memory:' ? ':memory:' : path.join(process.cwd(), dbPath),
      logging: false,
    });

    this.models = models(this.sequelize);
  }

  async initialize() {
    await this.sequelize.authenticate();
    await this.sequelize.sync();
    console.log('✓ Database initialized');
  }

  async close() {
    await this.sequelize.close();
  }

  // === HTTP Request Methods ===
  async logRequest(method, endpoint, requestBody, statusCode, responseBody, errorMessage, responseTime) {
    return this.models.HttpRequest.create({
      method,
      endpoint,
      requestBody,
      statusCode,
      responseBody,
      errorMessage,
      responseTime,
    });
  }

  async getRequestHistory(limit = 100) {
    return this.models.HttpRequest.findAll({
      order: [['timestamp', 'DESC']],
      limit,
    });
  }

  // === Outbox Event Methods ===
  async recordEvent(aggregateId, eventType, payload, metadata = {}, maxRetries = 3) {
    const event = await this.models.OutboxEvent.create({
      aggregateId,
      eventType,
      payload,
      metadata,
      maxRetries,
      status: 'pending',
    });

    await this.models.AuditLog.create({
      eventId: event.id,
      action: 'RECORDED',
      details: { aggregateId, eventType },
    });

    return event;
  }

  async getEvent(eventId) {
    return this.models.OutboxEvent.findByPk(eventId);
  }

  async getPendingEvents(limit = 100) {
    return this.models.OutboxEvent.findAll({
      where: { status: 'pending' },
      order: [['createdAt', 'ASC']],
      limit,
    });
  }

  async getFailedEvents(limit = 100) {
    return this.models.OutboxEvent.findAll({
      where: { status: 'failed' },
      order: [['failedAt', 'DESC']],
      limit,
    });
  }

  async updateEventStatus(eventId, status, details = {}) {
    const event = await this.models.OutboxEvent.findByPk(eventId);
    if (!event) throw new Error(`Event ${eventId} not found`);

    const updateData = { status };
    if (status === 'published') {
      updateData.publishedAt = new Date();
    } else if (status === 'failed') {
      updateData.failedAt = new Date();
      updateData.lastError = details.error || '';
    }

    await event.update(updateData);

    const actionMap = {
      published: 'PUBLISHED',
      failed: 'FAILED',
      pending: 'RETRIED',
    };

    await this.models.AuditLog.create({
      eventId,
      action: actionMap[status] || 'UPDATED',
      details,
    });

    return event;
  }

  async incrementRetryCount(eventId) {
    const event = await this.models.OutboxEvent.findByPk(eventId);
    if (!event) throw new Error(`Event ${eventId} not found`);

    await event.increment('retryCount');
    return event.reload();
  }

  async getAuditTrail(eventId) {
    return this.models.AuditLog.findAll({
      where: { eventId },
      order: [['timestamp', 'ASC']],
    });
  }

  async getEventsByAggregateId(aggregateId, limit = 100) {
    return this.models.OutboxEvent.findAll({
      where: { aggregateId },
      order: [['createdAt', 'DESC']],
      limit,
    });
  }

  async getEventsByType(eventType, limit = 100) {
    return this.models.OutboxEvent.findAll({
      where: { eventType },
      order: [['createdAt', 'DESC']],
      limit,
    });
  }

  async getEventStats() {
    const [total, pending, published, failed] = await Promise.all([
      this.models.OutboxEvent.count(),
      this.models.OutboxEvent.count({ where: { status: 'pending' } }),
      this.models.OutboxEvent.count({ where: { status: 'published' } }),
      this.models.OutboxEvent.count({ where: { status: 'failed' } }),
    ]);

    return { total, pending, published, failed };
  }

  async resubmitEvent(eventId) {
    const event = await this.models.OutboxEvent.findByPk(eventId);
    if (!event) throw new Error(`Event ${eventId} not found`);

    await event.update({
      status: 'pending',
      retryCount: 0,
      lastError: null,
    });

    await this.models.AuditLog.create({
      eventId,
      action: 'RESUBMITTED',
      details: { reason: 'manual_resubmission' },
    });

    return event;
  }

  async deleteEvent(eventId) {
    const deleted = await this.models.OutboxEvent.destroy({
      where: { id: eventId },
    });

    if (deleted) {
      await this.models.AuditLog.create({
        eventId,
        action: 'DELETED',
      });
    }

    return deleted > 0;
  }
}

module.exports = DatabaseService;
