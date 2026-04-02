/**
 * PostgreSQL Repository - PostgreSQL persistence implementation
 * Requires: npm install pg
 */
class PostgreSQLRepository {
  constructor(pool, tableName = 'outbox_events') {
    this.pool = pool;
    this.tableName = tableName;
  }

  async initialize() {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS ${this.tableName} (
        id VARCHAR(36) PRIMARY KEY,
        aggregate_id VARCHAR(255) NOT NULL,
        event_type VARCHAR(255) NOT NULL,
        payload JSONB NOT NULL,
        metadata JSONB,
        status VARCHAR(50) NOT NULL DEFAULT 'pending',
        retries INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        published_at TIMESTAMP,
        error TEXT,
        INDEX idx_status_created (status, created_at),
        INDEX idx_aggregate_id (aggregate_id)
      );
    `;

    try {
      await this.pool.query(createTableSQL);
    } catch (error) {
      // Table might already exist
      console.log('Table initialization:', error.message);
    }
  }

  async save(event) {
    const query = `
      INSERT INTO ${this.tableName} 
      (id, aggregate_id, event_type, payload, metadata, status, retries, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const result = await this.pool.query(query, [
      event.id,
      event.aggregateId,
      event.eventType,
      event.payload,
      JSON.stringify(event.metadata || {}),
      event.status,
      event.retries,
      event.createdAt,
    ]);

    return result.rows[0];
  }

  async saveMany(events) {
    return Promise.all(events.map((e) => this.save(e)));
  }

  async findById(id) {
    const query = `SELECT * FROM ${this.tableName} WHERE id = $1`;
    const result = await this.pool.query(query, [id]);
    return result.rows[0] || null;
  }

  async findByAggregateId(aggregateId) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE aggregate_id = $1 
      ORDER BY created_at ASC
    `;
    const result = await this.pool.query(query, [aggregateId]);
    return result.rows;
  }

  async findPending(limit = 100) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE status = 'pending' 
      ORDER BY created_at ASC 
      LIMIT $1
    `;
    const result = await this.pool.query(query, [limit]);
    return result.rows;
  }

  async findFailed(limit = 100) {
    const query = `
      SELECT * FROM ${this.tableName} 
      WHERE status = 'failed' 
      LIMIT $1
    `;
    const result = await this.pool.query(query, [limit]);
    return result.rows;
  }

  async countPending() {
    const query = `SELECT COUNT(*) FROM ${this.tableName} WHERE status = 'pending'`;
    const result = await this.pool.query(query);
    return parseInt(result.rows[0].count, 10);
  }

  async countFailed() {
    const query = `SELECT COUNT(*) FROM ${this.tableName} WHERE status = 'failed'`;
    const result = await this.pool.query(query);
    return parseInt(result.rows[0].count, 10);
  }

  async update(id, updates) {
    const fields = Object.keys(updates)
      .map((key, i) => `${this._camelToSnake(key)} = $${i + 2}`)
      .join(', ');

    const values = Object.values(updates);

    const query = `
      UPDATE ${this.tableName} 
      SET ${fields}
      WHERE id = $1
      RETURNING *
    `;

    const result = await this.pool.query(query, [id, ...values]);
    return result.rows[0];
  }

  async updateMany(query, updates) {
    const whereClause = Object.keys(query)
      .map((key, i) => `${this._camelToSnake(key)} = $${i + 1}`)
      .join(' AND ');

    const updateFields = Object.keys(updates)
      .map((key, i) => `${this._camelToSnake(key)} = $${Object.keys(query).length + i + 1}`)
      .join(', ');

    const sql = `
      UPDATE ${this.tableName}
      SET ${updateFields}
      WHERE ${whereClause}
    `;

    const result = await this.pool.query(sql, [
      ...Object.values(query),
      ...Object.values(updates),
    ]);

    return result.rowCount;
  }

  _camelToSnake(str) {
    return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
  }
}

module.exports = PostgreSQLRepository;
