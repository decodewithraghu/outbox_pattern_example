const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  // HTTP Request Log
  const HttpRequest = sequelize.define('HttpRequest', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    method: DataTypes.STRING,
    endpoint: DataTypes.STRING,
    statusCode: DataTypes.INTEGER,
    requestBody: DataTypes.JSON,
    responseBody: DataTypes.JSON,
    errorMessage: DataTypes.TEXT,
    responseTime: DataTypes.INTEGER,
    timestamp: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  });

  // Outbox Event Log
  const OutboxEvent = sequelize.define('OutboxEvent', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    aggregateId: DataTypes.STRING,
    eventType: DataTypes.STRING,
    payload: DataTypes.JSON,
    metadata: DataTypes.JSON,
    status: {
      type: DataTypes.ENUM('pending', 'published', 'failed'),
      defaultValue: 'pending',
    },
    retryCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    maxRetries: {
      type: DataTypes.INTEGER,
      defaultValue: 3,
    },
    lastError: DataTypes.TEXT,
    publishedAt: DataTypes.DATE,
    failedAt: DataTypes.DATE,
    createdAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updatedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    indexes: [
      { fields: ['status'] },
      { fields: ['aggregateId'] },
      { fields: ['eventType'] },
      { fields: ['createdAt'] },
    ],
  });

  // Audit Trail
  const AuditLog = sequelize.define('AuditLog', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    eventId: DataTypes.UUID,
    action: DataTypes.STRING,
    details: DataTypes.JSON,
    timestamp: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    indexes: [
      { fields: ['eventId'] },
      { fields: ['action'] },
      { fields: ['timestamp'] },
    ],
  });

  return { HttpRequest, OutboxEvent, AuditLog };
};
