const InMemoryRepository = require('../../src/repositories/InMemoryRepository');

describe('InMemoryRepository', () => {
  let repository;

  beforeEach(() => {
    repository = new InMemoryRepository();
  });

  describe('save', () => {
    it('should save event', async () => {
      const event = {
        id: 'event-1',
        aggregateId: 'user-1',
        eventType: 'UserCreated',
        payload: '{}',
        status: 'pending',
      };

      const saved = await repository.save(event);

      expect(saved.id).toBe('event-1');
      expect(saved.aggregateId).toBe('user-1');
    });

    it('should index events by aggregate', async () => {
      const event = {
        id: 'event-1',
        aggregateId: 'user-1',
        eventType: 'UserCreated',
        payload: '{}',
      };

      await repository.save(event);

      const events = await repository.findByAggregateId('user-1');
      expect(events).toHaveLength(1);
      expect(events[0].id).toBe('event-1');
    });
  });

  describe('saveMany', () => {
    it('should save multiple events', async () => {
      const events = [
        { id: 'event-1', aggregateId: 'user-1', eventType: 'Event1', payload: '{}' },
        { id: 'event-2', aggregateId: 'user-1', eventType: 'Event2', payload: '{}' },
      ];

      const saved = await repository.saveMany(events);

      expect(saved).toHaveLength(2);
    });
  });

  describe('findById', () => {
    it('should retrieve event by ID', async () => {
      const event = {
        id: 'event-1',
        aggregateId: 'user-1',
        eventType: 'Event1',
        payload: '{}',
      };

      await repository.save(event);

      const found = await repository.findById('event-1');
      expect(found).toBeDefined();
      expect(found.id).toBe('event-1');
    });

    it('should return null if not found', async () => {
      const found = await repository.findById('non-existent');
      expect(found).toBeNull();
    });
  });

  describe('findPending', () => {
    it('should find pending events', async () => {
      await repository.save({
        id: 'event-1',
        status: 'pending',
        createdAt: new Date(),
      });
      await repository.save({
        id: 'event-2',
        status: 'pending',
        createdAt: new Date(),
      });
      await repository.save({
        id: 'event-3',
        status: 'published',
        createdAt: new Date(),
      });

      const pending = await repository.findPending();

      expect(pending).toHaveLength(2);
      pending.forEach((event) => {
        expect(event.status).toBe('pending');
      });
    });

    it('should respect limit', async () => {
      for (let i = 0; i < 5; i++) {
        await repository.save({
          id: `event-${i}`,
          status: 'pending',
          createdAt: new Date(),
        });
      }

      const pending = await repository.findPending(2);

      expect(pending).toHaveLength(2);
    });
  });

  describe('findFailed', () => {
    it('should find failed events', async () => {
      await repository.save({
        id: 'event-1',
        status: 'failed',
      });
      await repository.save({
        id: 'event-2',
        status: 'pending',
      });

      const failed = await repository.findFailed();

      expect(failed).toHaveLength(1);
      expect(failed[0].status).toBe('failed');
    });
  });

  describe('countPending', () => {
    it('should count pending events', async () => {
      for (let i = 0; i < 3; i++) {
        await repository.save({
          id: `event-${i}`,
          status: 'pending',
        });
      }

      const count = await repository.countPending();

      expect(count).toBe(3);
    });
  });

  describe('countFailed', () => {
    it('should count failed events', async () => {
      await repository.save({ id: 'event-1', status: 'failed' });
      await repository.save({ id: 'event-2', status: 'failed' });
      await repository.save({ id: 'event-3', status: 'pending' });

      const count = await repository.countFailed();

      expect(count).toBe(2);
    });
  });

  describe('update', () => {
    it('should update event', async () => {
      const event = { id: 'event-1', status: 'pending', retries: 0 };
      await repository.save(event);

      const updated = await repository.update('event-1', {
        status: 'published',
        retries: 1,
      });

      expect(updated.status).toBe('published');
      expect(updated.retries).toBe(1);
    });

    it('should return null if not found', async () => {
      const result = await repository.update('non-existent', { status: 'published' });

      expect(result).toBeNull();
    });
  });

  describe('updateMany', () => {
    it('should update multiple events', async () => {
      await repository.save({ id: 'event-1', status: 'pending' });
      await repository.save({ id: 'event-2', status: 'pending' });
      await repository.save({ id: 'event-3', status: 'published' });

      const count = await repository.updateMany(
        { status: 'pending' },
        { status: 'archived' }
      );

      expect(count).toBe(2);

      const archived = await repository.findById('event-1');
      expect(archived.status).toBe('archived');
    });
  });
});
