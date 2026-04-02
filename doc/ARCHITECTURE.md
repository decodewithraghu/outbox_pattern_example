# Architecture Guide

## System Design

```
┌─────────────────────────────────────────────────────────────┐
│                    Application Layer                        │
│                                                              │
│  ┌──────────────────┐      ┌──────────────────┐             │
│  │  Express Server  │      │  Domain Logic    │             │
│  └────────┬─────────┘      └────────┬─────────┘             │
│           │                         │                       │
│           └────────────┬────────────┘                       │
│                        │                                    │
└────────────────────────┼────────────────────────────────────┘
                         │
┌────────────────────────┼────────────────────────────────────┐
│              Outbox Pattern Layer                           │
│                                                             │
│  ┌────────────────────────────────────────────────────────┐│
│  │              OutboxPublisher                           ││
│  │  (Simple API for publishing events)                   ││
│  └──────────────────┬─────────────────────────────────────┘│
│                     │                                      │
│  ┌──────────────────┴─────────────────────────────────────┐│
│  │              OutboxManager                            ││
│  │  (Core event lifecycle management)                    ││
│  │                                                       ││
│  │  - Record events                                     ││
│  │  - Manage status                                     ││
│  │  - Retry logic                                       ││
│  │  - Health monitoring                                 ││
│  └──────────────┬──────────────────────────────────────┬─┘│
│                 │                                      │    │
│  ┌──────────────┴────────┐              ┌─────────────┴──┐ │
│  │   OutboxPolling       │              │  PluginRegistry│ │
│  │   (Background         │              │                │ │
│  │    publishing job)    │              │  - KafkaPlugin │ │
│  └───────────────────────┘              │  - EventHub    │ │
│                                         │  - Redis       │ │
│                                         │  - Custom      │ │
│                                         └────────────────┘ │
│                                                             │
└──────────────────┬────────────────────────────┬────────────┘
                   │                            │
┌──────────────────┴────────────────────────────┴────────────┐
│              Persistence & Message Broker                  │
│                                                             │
│  ┌───────────────────────┐    ┌──────────────────────────┐│
│  │   Repository Layer    │    │   Message Broker        ││
│  │                       │    │                         ││
│  │ - InMemory           │    │ - Kafka                 ││
│  │ - MongoDB            │    │ - EventHub              ││
│  │ - PostgreSQL         │    │ - Redis Streams         ││
│  │ - Custom             │    │ - Custom                ││
│  └───────────────────────┘    └──────────────────────────┘│
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## Event Lifecycle

```
┌─────────────┐
│   Created   │ - Event recorded in outbox
└──────┬──────┘   - Status: "pending"
       │          - Stored in repository
       │
       ▼
┌─────────────────────────────────────────┐
│  Pending                                │
│  (Waiting to be published)              │
│                                         │
│  Publishing Attempt:                    │
│  - OutboxPolling calls publishPending()│
│  - Each event passed to plugin.publish()│
└──────┬──────────────────────────────────┘
       │
       ├─────────────────────┬──────────────────────┐
       │                     │                      │
       ▼                     ▼                      ▼
┌────────────┐        ┌──────────┐         ┌──────────┐
│ Published  │        │ Retrying │         │ Failed   │
│            │        │          │         │          │
│ Event sent │        │ Retry    │         │ Max      │
│ to broker  │        │ attempt  │         │ retries  │
│            │        │ N < max  │         │ reached  │
└──────┬─────┘        └────┬─────┘         └──────────┘
       │                   │
       │ (max retries ok)  │
       │                   │
       │            ┌──────▼──────┐
       │            │   Failed    │
       │            │   Permanent │
       │            │   Status:   │
       │            │   "failed"  │
       │            └─────────────┘
       │
       ▼
┌──────────────────┐
│ Archived         │
│                  │
│ Old published    │
│ events cleaned   │
│ up              │
│ Status:         │
│ "archived"      │
└──────────────────┘
```

## Plugin Architecture

### BasePlugin Interface

All plugins extend `BasePlugin` and must implement:

```javascript
class MyPlugin extends BasePlugin {
  async connect()          // Initialize broker connection
  async disconnect()       // Cleanup
  async publish(...)       // Publish message
  async healthCheck()      // Verify broker health
}
```

### Plugin Integration

```
┌──────────────────────────────────────┐
│      Application Code                │
│  Doesn't care about broker type      │
└────────────────┬─────────────────────┘
                 │
         ┌───────┴────────┐
         │                │
         ▼                ▼
    ┌─────────┐      ┌─────────┐
    │  Plugin │      │ Plugin  │
    │ Registry│      │ Instance│
    └────┬────┘      └────┬────┘
         │                │
         ▼                ▼
    ┌──────────────────────────────────┐
    │    OutboxManager                 │
    │  Uses plugin abstraction         │
    └──────────────────────────────────┘
         │
         ▼
    ┌──────────────────────────────────┐
    │      Actual Plugin               │
    │  (Kafka/Redis/EventHub/Custom)   │
    └────┬─────────────────────────────┘
         │
         ▼
    ┌──────────────────────────────────┐
    │    Message Broker                │
    │  (Kafka/Redis/EventHub/Custom)   │
    └──────────────────────────────────┘
```

## Deployment Scenarios

### Scenario 1: Embedded (Single Process)

```
┌──────────────────────────────┐
│   Application Process        │
│  ┌────────────────────────┐ │
│  │  Business Logic        │ │
│  └──────────┬─────────────┘ │
│             │                │
│  ┌──────────▼─────────────┐ │
│  │  Outbox Publisher      │ │
│  └──────────┬─────────────┘ │
│             │                │
│  ┌──────────▼─────────────┐ │
│  │  OutboxPolling         │ │
│  │  (Background Thread)   │ │
│  └──────────┬─────────────┘ │
│             │                │
│  ┌──────────▼─────────────┐ │
│  │  Database              │ │
│  │  Message Broker        │ │
│  └────────────────────────┘ │
└──────────────────────────────┘
```

**Pros:** Simple, no extra infrastructure  
**Cons:** Polling competes with business logic

### Scenario 2: Separate Polling Service

```
┌──────────────────────┐
│  Application Server  │
│  ┌────────────────┐  │
│  │ Business Logic │  │
│  └────────┬───────┘  │
│           │           │
│  ┌────────▼────────┐ │
│  │ Outbox Publisher│ │
│  └────────┬────────┘ │
│           │           │
│  ┌────────▼────────┐ │
│  │ Database        │ │
│  └─────────────────┘ │
└──────────────────────┘
         ▲
         │ Shared DB
         │
┌────────┴──────────────────┐
│   Outbox Polling Service   │
│  ┌─────────────────────┐   │
│  │  OutboxPolling      │   │
│  │  (Long-running)     │   │
│  └──────────┬──────────┘   │
│             │               │
│  ┌──────────▼──────────┐   │
│  │ Message Broker      │   │
│  └─────────────────────┘   │
└────────────────────────────┘
```

**Pros:** Better isolation, dedicated resource  
**Cons:** Extra service to manage

### Scenario 3: Kubernetes Deployment

```
┌──────────────────────────────────────┐
│         Kubernetes Cluster           │
│                                      │
│  ┌─────────────────────────────────┐│
│  │  Application Pod (3 replicas)   ││
│  │  ┌───────────────────────────┐  ││
│  │  │ Outbox Publisher API      │  ││
│  │  │ (No polling)              │  ││
│  │  └───────────────────────────┘  ││
│  │  ┌───────────────────────────┐  ││
│  │  │ PostgreSQL (shared)       │  ││
│  │  └───────────────────────────┘  ││
│  └─────────────────────────────────┘│
│                                      │
│  ┌─────────────────────────────────┐│
│  │  Outbox Worker Pod (1 replica)  ││
│  │  ┌───────────────────────────┐  ││
│  │  │ OutboxPolling             │  ││
│  │  │ (Dedicated)               │  ││
│  │  └───────────────────────────┘  ││
│  │  ┌───────────────────────────┐  ││
│  │  │ Kafka/EventHub Client     │  ││
│  │  └───────────────────────────┘  ││
│  └─────────────────────────────────┘│
│                                      │
│  ┌─────────────────────────────────┐│
│  │  Message Broker (external)      ││
│  │  (Kafka/EventHub/Redis managed) ││
│  └─────────────────────────────────┘│
└──────────────────────────────────────┘
```

## Error Handling Flow

```
┌──────────────────────────────────────┐
│  Publish Event                       │
└──────────────┬───────────────────────┘
               │
               ▼
┌──────────────────────────────────────┐
│  Send to Message Broker              │
└──────────────┬───────────────────────┘
               │
         ┌─────┴──────────┐
         │                │
         ▼                ▼
    ┌────────┐        ┌────────┐
    │Success │        │ Error  │
    └────┬───┘        └───┬────┘
         │                │
         ▼                ▼
    ┌────────────┐   ┌──────────────┐
    │Status:     │   │Retries < Max?│
    │Published   │   └───┬───────┬──┘
    └────────────┘       │       │
                    Yes  │       │ No
                         ▼       ▼
                    ┌─────────┐┌──────────┐
                    │Increment││Status:   │
                    │Retries  ││Failed    │
                    │Re-queue ││Log Error │
                    └─────────┘└──────────┘
```

## State Management

Events transition through well-defined states:

```
pending ──► published ─► archived
  ▲            │
  │            ▼
  └──────── failed
```

### State Transition Rules

- **pending → published**: Successful publication
- **pending → pending**: Retry on failure (if retries < max)
- **pending → failed**: Max retries exceeded
- **published → archived**: Age > retention period
- **failed** → **pending**: Manual retry via retryEvent()

## Concurrency Patterns

### Single Polling Instance

```
┌─────────────────────────────────┐
│  OutboxPolling Service          │
│  (Single instance)              │
│                                 │
│  Every 5 seconds:               │
│  1. SELECT pending events       │
│  2. Publish to broker (parallel)│
│  3. Update status               │
└─────────────────────────────────┘
```

### Multiple Consumers (Transactional)

```
┌────────────────────────────────────────┐
│  Message Broker                        │
│  (Kafka with consumer groups)          │
│                                        │
│  Service A ─┐                          │
│  Service B ─┼─► Consumer Group         │
│  Service C ─┘   (Partition assignment) │
│                 (Auto commit)           │
└────────────────────────────────────────┘
```

## Security Considerations

1. **Event Payloads**: Serialize/deserialize carefully
2. **Broker Credentials**: Use environment variables
3. **Database Access**: Use connection pooling
4. **Monitoring**: Log all publish failures
5. **Encryption**: Encrypt sensitive event data
6. **Authentication**: Implement broker authentication in plugins

## Performance Optimization

1. **Batch Publishing**: Configure batchSize appropriately
2. **Connection Pooling**: Reuse broker connections
3. **Index Strategy**: 
   - Index on `status` and `createdAt`
   - Index on `aggregateId` for queries
4. **Archival**: Regularly archive published events
5. **Monitoring**: Track pending/failed event counts

## Monitoring & Observability

```
┌─────────────────────────────────┐
│  Metrics to Track               │
│                                 │
│  - Pending event count          │
│  - Failed event count           │
│  - Publish latency              │
│  - Retry rate                   │
│  - Broker connection health     │
│  - Database query performance   │
└─────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────┐
│  Alerting Rules                 │
│                                 │
│  - Failed count > threshold     │
│  - Broker disconnected          │
│  - High publish latency         │
│  - Database issues              │
└─────────────────────────────────┘
```
