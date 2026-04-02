#!/bin/bash

# Outbox Pattern Module - Quick Reference Guide
# For complete documentation, see README.md, GETTING_STARTED.md, and ARCHITECTURE.md

# ============================================================================
# INSTALLATION
# ============================================================================

# Install module
npm install outbox-pattern

# Install broker dependency
npm install kafkajs          # For Kafka
npm install @azure/event-hubs  # For Event Hubs
npm install redis            # For Redis

# Install database dependency
npm install mongodb          # For MongoDB
npm install pg              # For PostgreSQL

# ============================================================================
# BASIC USAGE (Node.js)
# ============================================================================

# const {
#   OutboxManager,
#   OutboxPublisher,
#   OutboxPolling,
#   KafkaPlugin,
# } = require('outbox-pattern');
#
# const InMemoryRepository = require('outbox-pattern/src/repositories/InMemoryRepository');
#
# // 1. Initialize
# const repository = new InMemoryRepository();
# const plugin = new KafkaPlugin({ brokers: ['localhost:9092'] });
# await plugin.connect();
#
# // 2. Create manager
# const manager = new OutboxManager(repository, plugin);
#
# // 3. Create publisher
# const publisher = new OutboxPublisher(manager);
#
# // 4. Publish events
# await publisher.publish('user-123', 'UserCreated', {
#   name: 'John Doe',
# });
#
# // 5. Start polling
# const poller = new OutboxPolling(manager);
# await poller.start();

# ============================================================================
# CORE COMPONENTS
# ============================================================================

# OutboxManager
#   - recordEvent(event)              Record single event
#   - recordEvents(events)            Record multiple events
#   - publishPending(options)         Publish queued events
#   - getEvent(id)                    Get event by ID
#   - retryEvent(eventId)             Retry failed event
#   - archivePublished(days)          Archive old events
#   - getHealth()                     Health status

# OutboxPublisher
#   - publish(id, type, payload)      Publish single event
#   - publishMultiple(id, events)     Publish multiple events
#   - flush()                         Immediate publish
#   - getHealth()                     Health check

# OutboxPolling
#   - start()                         Start polling
#   - stop()                          Stop polling
#   - trigger()                       Manual poll
#   - getStatus()                     Get status

# ============================================================================
# BROKERS AVAILABLE
# ============================================================================

# Kafka
# const plugin = new KafkaPlugin({
#   brokers: ['localhost:9092'],
#   clientId: 'my-app',
# });

# Azure Event Hubs
# const plugin = new EventHubPlugin({
#   connectionString: process.env.EVENTHUB_CONNECTION_STRING,
#   eventHubName: 'my-hub',
# });

# Redis Streams
# const plugin = new RedisPlugin({
#   host: 'localhost',
#   port: 6379,
# });

# ============================================================================
# REPOSITORIES AVAILABLE
# ============================================================================

# In-Memory (Testing)
# const repo = new InMemoryRepository();

# MongoDB (Production)
# const mongoClient = new MongoClient('mongodb://localhost:27017');
# const repo = new MongoDBRepository(mongoClient);
# await repo.initialize();

# PostgreSQL (Production)
# const pool = new Pool({ connectionString: '...' });
# const repo = new PostgreSQLRepository(pool);
# await repo.initialize();

# ============================================================================
# EVENT STATUSES
# ============================================================================

# PENDING    - Waiting to be published
# PUBLISHED  - Successfully published to broker
# FAILED     - Failed after max retries
# ARCHIVED   - Old published events cleaned up

# ============================================================================
# CONFIGURATION OPTIONS
# ============================================================================

# OutboxManager
# {
#   maxRetries: 3,              // Max retry attempts
#   retryDelayMs: 5000,         // Delay between retries
#   batchSize: 100,             // Events per batch
#   serializer: custom,         // Custom serializer
#   logger: custom,             // Custom logger
# }

# OutboxPolling
# {
#   intervalMs: 5000,                  // Poll interval
#   batchSize: 100,                    // Events per poll
#   gracefulShutdownTimeoutMs: 30000, // Shutdown timeout
# }

# ============================================================================
# DEPLOYMENT PATTERNS
# ============================================================================

# EMBEDDED (Single Process)
# - Application and polling in same process
# - Simple but polling competes with business logic
# - Good for: Small applications, development

# SEPARATE SERVICE (Recommended)
# - Application and polling in separate processes
# - Better resource isolation
# - Good for: Medium to large applications

# KUBERNETES
# - Application pods (multiple replicas)
# - Dedicated worker pod for polling
# - Shared database for events
# - Good for: Large-scale, cloud-native applications

# ============================================================================
# COMMON PATTERNS
# ============================================================================

# Pattern: Single Event Publishing
# const event = await publisher.publish('user-123', 'UserCreated', {
#   name: 'John',
#   email: 'john@example.com',
# });

# Pattern: Batch Event Publishing
# await publisher.publishMultiple('user-123', [
#   { eventType: 'UserCreated', payload: {...} },
#   { eventType: 'WelcomeEmailSent', payload: {...} },
# ]);

# Pattern: Domain Events
# class UserAggregate {
#   recordEvent(eventType, payload) {
#     this.uncommittedEvents.push({ eventType, payload });
#   }
#   async commit(publisher) {
#     for (const event of this.uncommittedEvents) {
#       await publisher.publish(this.id, event.eventType, event.payload);
#     }
#   }
# }

# ============================================================================
# ERROR HANDLING
# ============================================================================

# try {
#   await publisher.publish(...);
# } catch (error) {
#   if (error instanceof OutboxError) {
#     console.error(error.code);           // OUTBOX_ERROR, etc.
#     console.error(error.message);        // Error message
#     console.error(error.originalError);  // Original cause
#   }
# }

# Automatic Retry Logic:
# - Failed events are retried up to maxRetries times
# - Exponential backoff with retryDelayMs
# - Failed events move to 'failed' status after max retries
# - Manual retry: await manager.retryEvent(eventId)

# ============================================================================
# MONITORING & HEALTH
# ============================================================================

# Check outbox health
# const health = await publisher.getHealth();
# // {
# //   status: 'healthy',
# //   pendingCount: 5,
# //   failedCount: 0,
# //   brokerPlugin: 'kafka'
# // }

# Check broker health
# const brokerHealth = await plugin.healthCheck();
# // broker-specific health information

# Get polling status
# const status = poller.getStatus();
# // { isRunning: true, intervalMs: 5000, batchSize: 50 }

# ============================================================================
# TROUBLESHOOTING
# ============================================================================

# Events not publishing?
# 1. Check if poller is running: poller.getStatus().isRunning
# 2. Check health: publisher.getHealth()
# 3. Check broker: plugin.healthCheck()
# 4. Manually trigger: poller.trigger()

# High memory usage?
# 1. Reduce batch size
# 2. Archive old events: manager.archivePublished(30)
# 3. Check for stuck events: manager.getFailedEvents()

# Broker connection issues?
# 1. Reconnect: await plugin.disconnect(); await plugin.connect();
# 2. Check broker health: plugin.healthCheck()
# 3. Check network connectivity

# ============================================================================
# GRACEFUL SHUTDOWN
# ============================================================================

# process.on('SIGTERM', async () => {
#   console.log('Shutting down...');
#   
#   // Stop polling gracefully
#   if (poller) await poller.stop();
#   
#   // Close connections
#   if (plugin) await plugin.disconnect();
#   if (repository.close) await repository.close();
#   
#   process.exit(0);
# });

# ============================================================================
# PERFORMANCE TUNING
# ============================================================================

# For High Throughput:
# const manager = new OutboxManager(repo, plugin, {
#   batchSize: 500,
#   maxRetries: 1,
# });
# const poller = new OutboxPolling(manager, {
#   intervalMs: 1000,
#   batchSize: 500,
# });

# For High Reliability:
# const manager = new OutboxManager(repo, plugin, {
#   batchSize: 10,
#   maxRetries: 5,
#   retryDelayMs: 10000,
# });
# const poller = new OutboxPolling(manager, {
#   intervalMs: 5000,
#   batchSize: 10,
# });

# ============================================================================
# DATABASE SETUP
# ============================================================================

# MongoDB:
# db.outbox_events.createIndex({ status: 1, createdAt: 1 });
# db.outbox_events.createIndex({ aggregateId: 1 });

# PostgreSQL:
# CREATE TABLE outbox_events (
#   id VARCHAR(36) PRIMARY KEY,
#   aggregate_id VARCHAR(255) NOT NULL,
#   event_type VARCHAR(255) NOT NULL,
#   payload JSONB NOT NULL,
#   metadata JSONB,
#   status VARCHAR(50) DEFAULT 'pending',
#   retries INTEGER DEFAULT 0,
#   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
#   published_at TIMESTAMP,
#   error TEXT
# );
# CREATE INDEX idx_status_created ON outbox_events(status, created_at);
# CREATE INDEX idx_aggregate_id ON outbox_events(aggregate_id);

# ============================================================================
# DOCUMENTATION
# ============================================================================

# README.md              - Full API reference
# GETTING_STARTED.md     - Quick start guide
# ARCHITECTURE.md        - System design & patterns
# TESTING.md             - Testing examples
# PROJECT_STRUCTURE.md   - File organization

# ============================================================================
# ENVIRONMENT VARIABLES
# ============================================================================

# KAFKA_BROKERS="localhost:9092,kafka2:9092"
# EVENTHUB_CONNECTION_STRING="Endpoint=..."
# EVENTHUB_NAME="my-hub"
# REDIS_HOST="localhost"
# REDIS_PORT="6379"
# BROKER_TYPE="kafka"  # kafka|eventhub|redis
# PORT="3000"

# ============================================================================
# QUICK START COMMANDS
# ============================================================================

# npm install outbox-pattern
# npm install kafkajs
# node examples/basic-example.js
# PORT=3000 node examples/express-integration.js

# ============================================================================
# SUPPORT & EXAMPLES
# ============================================================================

# Basic Example
# node examples/basic-example.js

# Express.js Integration
# PORT=3000 BROKER_TYPE=kafka node examples/express-integration.js

# Custom Plugin
# node examples/custom-plugin-example.js

# Run Tests
# npm test

# ============================================================================
