const OutboxError = require('./OutboxError');

/**
 * OutboxSerializer - Handles serialization/deserialization of event payloads
 */
class OutboxSerializer {
  /**
   * Serialize object to string
   */
  serialize(data) {
    try {
      return JSON.stringify(data);
    } catch (error) {
      throw new OutboxError(
        `Serialization failed: ${error.message}`,
        'SERIALIZATION_ERROR',
        error
      );
    }
  }

  /**
   * Deserialize string to object
   */
  deserialize(data) {
    try {
      if (typeof data === 'string') {
        return JSON.parse(data);
      }
      return data;
    } catch (error) {
      throw new OutboxError(
        `Deserialization failed: ${error.message}`,
        'DESERIALIZATION_ERROR',
        error
      );
    }
  }
}

module.exports = OutboxSerializer;
