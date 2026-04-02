/**
 * Outbox Pattern - Generic Module with Plugin Architecture
 * Supports multiple message brokers: Kafka, EventHub, Redis
 */

const OutboxManager = require('./core/OutboxManager');
const OutboxPublisher = require('./core/OutboxPublisher');
const OutboxPolling = require('./core/OutboxPolling');
const PluginRegistry = require('./plugins/PluginRegistry');

// Plugin implementations
const KafkaPlugin = require('./plugins/implementations/KafkaPlugin');
const EventHubPlugin = require('./plugins/implementations/EventHubPlugin');
const RedisPlugin = require('./plugins/implementations/RedisPlugin');

// Utilities
const OutboxSerializer = require('./utils/OutboxSerializer');
const OutboxError = require('./utils/OutboxError');
const OutboxLogger = require('./utils/OutboxLogger');

module.exports = {
  // Core classes
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  
  // Plugin system
  PluginRegistry,
  
  // Built-in plugins
  KafkaPlugin,
  EventHubPlugin,
  RedisPlugin,
  
  // Utilities
  OutboxSerializer,
  OutboxError,
  OutboxLogger,
  
  // Constants
  BROKER_TYPES: {
    KAFKA: 'kafka',
    EVENTHUB: 'eventhub',
    REDIS: 'redis',
  },
  
  MESSAGE_STATUS: {
    PENDING: 'pending',
    PUBLISHED: 'published',
    FAILED: 'failed',
    ARCHIVED: 'archived',
  },
};
