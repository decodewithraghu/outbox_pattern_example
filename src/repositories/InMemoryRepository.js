/**
 * In-Memory Repository - Example repository implementation
 * For production, implement with MongoDB, PostgreSQL, or other persistence layer
 */
class InMemoryRepository {
  constructor() {
    this.events = new Map();
    this.eventsByAggregate = new Map();
  }

  async save(event) {
    this.events.set(event.id, event);

    if (!this.eventsByAggregate.has(event.aggregateId)) {
      this.eventsByAggregate.set(event.aggregateId, []);
    }
    this.eventsByAggregate.get(event.aggregateId).push(event.id);

    return event;
  }

  async saveMany(events) {
    return Promise.all(events.map((e) => this.save(e)));
  }

  async findById(id) {
    return this.events.get(id) || null;
  }

  async findByAggregateId(aggregateId) {
    const eventIds = this.eventsByAggregate.get(aggregateId) || [];
    return eventIds.map((id) => this.events.get(id));
  }

  async findPending(limit = 100) {
    const pending = Array.from(this.events.values())
      .filter((e) => e.status === 'pending')
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, limit);
    return pending;
  }

  async findFailed(limit = 100) {
    return Array.from(this.events.values())
      .filter((e) => e.status === 'failed')
      .slice(0, limit);
  }

  async countPending() {
    return Array.from(this.events.values()).filter(
      (e) => e.status === 'pending'
    ).length;
  }

  async countFailed() {
    return Array.from(this.events.values()).filter(
      (e) => e.status === 'failed'
    ).length;
  }

  async update(id, updates) {
    const event = this.events.get(id);
    if (!event) return null;

    const updated = { ...event, ...updates };
    this.events.set(id, updated);
    return updated;
  }

  async updateMany(query, updates) {
    let count = 0;
    for (const [id, event] of this.events.entries()) {
      if (this._matchesQuery(event, query)) {
        this.events.set(id, { ...event, ...updates });
        count++;
      }
    }
    return count;
  }

  _matchesQuery(event, query) {
    for (const [key, value] of Object.entries(query)) {
      if (event[key] !== value) return false;
    }
    return true;
  }
}

module.exports = InMemoryRepository;
