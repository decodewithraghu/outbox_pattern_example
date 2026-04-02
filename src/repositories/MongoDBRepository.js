/**
 * MongoDB Repository - MongoDB persistence implementation
 * Requires: npm install mongodb
 */
class MongoDBRepository {
  constructor(mongoClient, dbName = 'outbox', collectionName = 'outbox_events') {
    this.client = mongoClient;
    this.dbName = dbName;
    this.collectionName = collectionName;
    this.db = null;
    this.collection = null;
  }

  async initialize() {
    this.db = this.client.db(this.dbName);
    this.collection = this.db.collection(this.collectionName);

    // Create indexes
    await this.collection.createIndex({ status: 1, createdAt: 1 });
    await this.collection.createIndex({ aggregateId: 1 });
    await this.collection.createIndex({ id: 1 }, { unique: true });
  }

  async save(event) {
    const result = await this.collection.insertOne(event);
    return { ...event, _id: result.insertedId };
  }

  async saveMany(events) {
    const result = await this.collection.insertMany(events);
    return events.map((e, i) => ({
      ...e,
      _id: result.insertedIds[i],
    }));
  }

  async findById(id) {
    return await this.collection.findOne({ id });
  }

  async findByAggregateId(aggregateId) {
    return await this.collection
      .find({ aggregateId })
      .sort({ createdAt: 1 })
      .toArray();
  }

  async findPending(limit = 100) {
    return await this.collection
      .find({ status: 'pending' })
      .sort({ createdAt: 1 })
      .limit(limit)
      .toArray();
  }

  async findFailed(limit = 100) {
    return await this.collection
      .find({ status: 'failed' })
      .limit(limit)
      .toArray();
  }

  async countPending() {
    return await this.collection.countDocuments({ status: 'pending' });
  }

  async countFailed() {
    return await this.collection.countDocuments({ status: 'failed' });
  }

  async update(id, updates) {
    const result = await this.collection.findOneAndUpdate(
      { id },
      { $set: updates },
      { returnDocument: 'after' }
    );
    return result.value;
  }

  async updateMany(query, updates) {
    const result = await this.collection.updateMany(
      query,
      { $set: updates }
    );
    return result.modifiedCount;
  }
}

module.exports = MongoDBRepository;
