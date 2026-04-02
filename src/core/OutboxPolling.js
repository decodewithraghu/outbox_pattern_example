const OutboxError = require('../utils/OutboxError');
const OutboxLogger = require('../utils/OutboxLogger');

/**
 * OutboxPolling - Long-running polling service for publishing pending events
 * Designed to run as a background job or separate service
 */
class OutboxPolling {
  constructor(outboxManager, options = {}) {
    if (!outboxManager) {
      throw new OutboxError('OutboxManager is required', 'INITIALIZATION_ERROR');
    }

    this.manager = outboxManager;
    this.logger = options.logger || new OutboxLogger();
    this.options = {
      intervalMs: options.intervalMs || 5000,
      batchSize: options.batchSize || 100,
      maxParallel: options.maxParallel || 1,
      gracefulShutdownTimeoutMs: options.gracefulShutdownTimeoutMs || 30000,
      ...options,
    };

    this.isRunning = false;
    this.pollingInterval = null;
  }

  /**
   * Start polling service
   * @returns {Promise<void>}
   */
  async start() {
    if (this.isRunning) {
      this.logger.warn('Polling already running');
      return;
    }

    this.isRunning = true;
    this.logger.info(
      `Starting outbox polling with interval: ${this.options.intervalMs}ms`
    );

    this.pollingInterval = setInterval(async () => {
      await this._poll();
    }, this.options.intervalMs);

    // Perform initial poll
    await this._poll();
  }

  /**
   * Stop polling service gracefully
   * @returns {Promise<void>}
   */
  async stop() {
    if (!this.isRunning) {
      this.logger.warn('Polling not running');
      return;
    }

    this.logger.info('Stopping outbox polling...');
    this.isRunning = false;

    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }

    // Wait for in-flight requests
    await this._waitForInFlightRequests();
    this.logger.info('Outbox polling stopped');
  }

  /**
   * Poll and process pending events
   * @private
   */
  async _poll() {
    try {
      if (!this.isRunning) return;

      const result = await this.manager.publishPending({
        batchSize: this.options.batchSize,
      });

      if (result.published > 0 || result.failed > 0) {
        this.logger.debug(
          `Poll result: ${result.published} published, ${result.failed} failed`
        );
      }
    } catch (error) {
      this.logger.error(`Polling error: ${error.message}`);
      // Continue polling despite errors
    }
  }

  /**
   * Wait for in-flight requests to complete
   * @private
   */
  async _waitForInFlightRequests() {
    const timeout = this.options.gracefulShutdownTimeoutMs;
    const startTime = Date.now();

    while (this.inFlightRequests > 0) {
      if (Date.now() - startTime > timeout) {
        this.logger.warn(
          `Graceful shutdown timeout reached. ${this.inFlightRequests} requests still in flight`
        );
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  /**
   * Get polling status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      intervalMs: this.options.intervalMs,
      batchSize: this.options.batchSize,
    };
  }

  /**
   * Manual trigger for immediate polling
   */
  async trigger() {
    return await this._poll();
  }
}

OutboxPolling.prototype.inFlightRequests = 0;

module.exports = OutboxPolling;
