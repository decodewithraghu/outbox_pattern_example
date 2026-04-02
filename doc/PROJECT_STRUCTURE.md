# Project Structure Overview

## Directory Layout

```
outbox-pattern/
├── src/
│   ├── index.js                          # Main entry point
│   │
│   ├── core/
│   │   ├── OutboxManager.js              # Core event management
│   │   ├── OutboxPublisher.js            # Simple publisher API
│   │   └── OutboxPolling.js              # Background polling service
│   │
│   ├── plugins/
│   │   ├── BasePlugin.js                 # Abstract plugin interface
│   │   ├── PluginRegistry.js             # Plugin management
│   │   └── implementations/
│   │       ├── KafkaPlugin.js            # Kafka broker
│   │       ├── EventHubPlugin.js         # Azure Event Hubs
│   │       └── RedisPlugin.js            # Redis Streams
│   │
│   ├── repositories/
│   │   ├── InMemoryRepository.js         # In-memory storage (testing)
│   │   ├── MongoDBRepository.js          # MongoDB persistence
│   │   └── PostgreSQLRepository.js       # PostgreSQL persistence
│   │
│   └── utils/
│       ├── OutboxError.js                # Custom error class
│       ├── OutboxLogger.js               # Logging utility
│       └── OutboxSerializer.js           # JSON serialization
│
├── examples/
│   ├── basic-example.js                  # Standalone usage
│   ├── express-integration.js            # Express.js integration
│   └── custom-plugin-example.js          # Custom plugin example
│
├── package.json                          # NPM configuration
├── README.md                             # Main documentation
├── GETTING_STARTED.md                    # Quick start guide
├── ARCHITECTURE.md                       # Architecture & design
├── TESTING.md                            # Testing examples
└── PROJECT_STRUCTURE.md                  # This file
```

## Core Components

### OutboxManager
**File:** `src/core/OutboxManager.js`

Central manager for the outbox pattern. Handles:
- Recording events to repository
- Publishing pending events
- Retry logic and error handling
- Event lifecycle management
- Health monitoring

**Key Methods:**
- `recordEvent(event)` - Record single event
- `recordEvents(events)` - Record multiple events
- `publishPending(options)` - Publish queued events
- `getEvent(id)` - Retrieve event by ID
- `retryEvent(eventId)` - Retry failed event
- `archivePublished(olderThanDays)` - Archive old events
- `getHealth()` - Health status

### OutboxPublisher
**File:** `src/core/OutboxPublisher.js`

Simplified interface for applications to publish events:
- Single event publishing
- Batch event publishing
- Manual flush
- Health monitoring

**Key Methods:**
- `publish(aggregateId, eventType, payload, metadata)`
- `publishMultiple(aggregateId, events)`
- `flush()` - Immediate publish
- `getHealth()` - Health check

### OutboxPolling
**File:** `src/core/OutboxPolling.js`

Long-running background service for continuous event publishing:
- Configurable polling interval
- Graceful shutdown
- Manual trigger

**Key Methods:**
- `start()` - Start polling
- `stop()` - Stop gracefully
- `trigger()` - Manual poll
- `getStatus()` - Current status

## Plugin System

### BasePlugin
**File:** `src/plugins/BasePlugin.js`

Abstract base class defining plugin interface:
```javascript
async connect()              // Initialize connection
async disconnect()           // Cleanup
async publish(...)          // Publish message
async healthCheck()         // Health verification
```

### PluginRegistry
**File:** `src/plugins/PluginRegistry.js`

Manages plugin lifecycle and registration:
- Register plugins
- Get plugins by name
- Unregister plugins
- List all registered plugins

### Built-in Plugins

#### KafkaPlugin
**File:** `src/plugins/implementations/KafkaPlugin.js`

Apache Kafka broker implementation:
- Requires: `kafkajs`
- Configuration: brokers, clientId, kafkaConfig, producerConfig
- Features: Partitioning, headers, message key routing

#### EventHubPlugin
**File:** `src/plugins/implementations/EventHubPlugin.js`

Azure Event Hubs implementation:
- Requires: `@azure/event-hubs`
- Configuration: connectionString, eventHubName
- Features: Batching, properties-based metadata

#### RedisPlugin
**File:** `src/plugins/implementations/RedisPlugin.js`

Redis Streams implementation:
- Requires: `redis`
- Configuration: host, port, db, password
- Features: Stream persistence, auto-ID generation

## Repository Pattern

### InMemoryRepository
**File:** `src/repositories/InMemoryRepository.js`

In-memory storage for testing/development:
- No external dependencies
- Fast for prototyping
- Data lost on restart

**Use Cases:** Development, unit testing, demos

### MongoDBRepository
**File:** `src/repositories/MongoDBRepository.js`

MongoDB persistence layer:
- Requires: `mongodb`
- Automatic index creation
- Query methods for events

**Use Cases:** Production with MongoDB

### PostgreSQLRepository
**File:** `src/repositories/PostgreSQLRepository.js`

PostgreSQL persistence layer:
- Requires: `pg`
- JSONB payload storage
- Indexed queries

**Use Cases:** Production with PostgreSQL

## Utilities

### OutboxError
**File:** `src/utils/OutboxError.js`

Custom error class with:
- Error codes for classification
- Original error tracking
- JSON serialization

### OutboxLogger
**File:** `src/utils/OutboxLogger.js`

Logging utility with:
- Configurable log level
- Prefixed messages
- Debug, info, warn, error levels

### OutboxSerializer
**File:** `src/utils/OutboxSerializer.js`

JSON serialization/deserialization:
- Safe JSON operations
- Error handling

## Examples

### basic-example.js
Standalone demonstration:
- Event recording
- Health checks
- Manual publishing
- No external dependencies needed

### express-integration.js
Express.js web server integration:
- REST API endpoints
- Health checks
- Graceful shutdown
- Production-ready patterns

### custom-plugin-example.js
Creating custom plugins:
- Extending BasePlugin
- Implementing required methods
- Integration example

## Documentation Files

### README.md
Comprehensive documentation:
- Feature overview
- Installation instructions
- API reference
- Configuration guide
- Best practices
- Error handling
- Monitoring
- Database migrations

### GETTING_STARTED.md
Quick start guide:
- 5-minute setup
- Repository options
- Broker initialization
- Common patterns
- Troubleshooting
- Performance tuning
- Deployment checklist

### ARCHITECTURE.md
System design documentation:
- Component relationships
- Event lifecycle diagrams
- Plugin architecture
- Deployment scenarios
- Concurrency patterns
- Performance optimization
- Monitoring & observability

### TESTING.md
Testing guide with examples:
- Unit test examples
- Integration tests
- Performance tests
- Error handling tests
- Mock implementations
- Test runner

## Configuration Files

### package.json
NPM package configuration:
- Dependencies: uuid
- Dev dependencies: jest
- Scripts: test, dev
- Metadata: name, version, keywords

## API Constants

```javascript
BROKER_TYPES: {
  KAFKA: 'kafka',
  EVENTHUB: 'eventhub',
  REDIS: 'redis',
}

MESSAGE_STATUS: {
  PENDING: 'pending',
  PUBLISHED: 'published',
  FAILED: 'failed',
  ARCHIVED: 'archived',
}
```

## Module Exports

From `src/index.js`:

```javascript
// Core
OutboxManager
OutboxPublisher
OutboxPolling

// Plugins
PluginRegistry
KafkaPlugin
EventHubPlugin
RedisPlugin

// Utilities
OutboxSerializer
OutboxError
OutboxLogger

// Constants
BROKER_TYPES
MESSAGE_STATUS
```

## Design Patterns Used

1. **Plugin Architecture** - Extensible broker support
2. **Repository Pattern** - Abstracted persistence
3. **Singleton Pattern** - Single plugin registry
4. **Factory Pattern** - Plugin creation
5. **Error Handling** - Custom error classes
6. **Logging** - Centralized logging
7. **Health Check Pattern** - Service monitoring
8. **Graceful Shutdown** - Clean process termination

## Technology Stack

### Core
- **Node.js** - Runtime
- **JavaScript (ES6+)** - Language

### Message Brokers
- **Apache Kafka** - High throughput
- **Azure Event Hubs** - Cloud-native
- **Redis Streams** - Lightweight

### Databases
- **In-Memory** - Testing
- **MongoDB** - Document storage
- **PostgreSQL** - Relational storage

### Testing
- **Jest** - Test framework

### Dependencies
- **uuid** - ID generation
- **kafkajs** - Kafka client
- **@azure/event-hubs** - Event Hubs client
- **redis** - Redis client
- **mongodb** - MongoDB driver
- **pg** - PostgreSQL driver

## Modularity & Reusability

The module is designed for easy integration into any Node.js project:

1. **Standalone** - Can be used independently
2. **Drop-in** - Minimal configuration needed
3. **Extensible** - Custom plugins and repositories
4. **Testable** - Mock implementations provided
5. **Observable** - Health checks and monitoring
6. **Production-ready** - Error handling and retries

## Version Strategy

- **Major** - Breaking API changes
- **Minor** - New features
- **Patch** - Bug fixes

Follows semantic versioning for stability and compatibility.
