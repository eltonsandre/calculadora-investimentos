import test from 'node:test';
import assert from 'node:assert/strict';

import { createIndexedDbInvestmentRepository } from '../../../js/infrastructure/persistence/indexeddb-investment-repository.js';
import { createFakeIndexedDB } from '../../fixtures/fake-indexeddb.js';

function createRepository() {
  return createIndexedDbInvestmentRepository({
    indexedDB: createFakeIndexedDB(),
    databaseName: 'investlab-persistence-test'
  });
}

test('INFRA-INDEXEDDB-001: creates a portfolio and its initial lots atomically', async () => {
  const repository = createRepository();
  const created = await repository.createPortfolio({
    portfolio: { id: 'portfolio-1', name: 'Teste' },
    lots: [
      { id: 'lot-a', productId: 'CDB', principal: 1000 },
      { id: 'lot-b', productId: 'CDB', principal: 2000 }
    ]
  });
  assert.equal(created.lotCount, 2);
  assert.equal((await repository.getPortfolio('portfolio-1')).name, 'Teste');
  assert.equal((await repository.getPortfolioLots('portfolio-1')).length, 2);
  await repository.close();
});

test('INFRA-INDEXEDDB-002: stores events and updated lots in one transaction', async () => {
  const repository = createRepository();
  await repository.createPortfolio({
    portfolio: { id: 'portfolio-2', name: 'Carteira' },
    lots: [{ id: 'lot-a', productId: 'CDB', principal: 1000 }]
  });

  const committed = await repository.commitRedemption({
    portfolioId: 'portfolio-2',
    events: [{
      eventId: 'event-1',
      eventType: 'REDEMPTION',
      lotId: 'lot-a',
      eventDate: '2026-01-09',
      grossRedemptionAmount: 100
    }],
    updatedLots: [{ id: 'lot-a', productId: 'CDB', principal: 900 }]
  });

  assert.equal(committed.insertedEventCount, 1);
  assert.equal((await repository.getPortfolioLots('portfolio-2'))[0].principal, 900);
  assert.equal((await repository.listRedemptionEvents('portfolio-2')).length, 1);
  await repository.close();
});

test('INFRA-INDEXEDDB-003: duplicate event id aborts the transaction without changing lots', async () => {
  const repository = createRepository();
  await repository.createPortfolio({
    portfolio: { id: 'portfolio-3' },
    lots: [{ id: 'lot-a', productId: 'CDB', principal: 1000 }]
  });

  const event = {
    eventId: 'event-duplicate',
    eventType: 'REDEMPTION',
    lotId: 'lot-a',
    eventDate: '2026-01-09'
  };
  await repository.commitRedemption({
    portfolioId: 'portfolio-3',
    events: [event],
    updatedLots: [{ id: 'lot-a', productId: 'CDB', principal: 900 }]
  });

  await assert.rejects(
    repository.commitRedemption({
      portfolioId: 'portfolio-3',
      events: [event],
      updatedLots: [{ id: 'lot-a', productId: 'CDB', principal: 800 }]
    }),
    error => error.code === 'REDEMPTION_COMMIT_FAILED'
  );

  assert.equal((await repository.getPortfolioLots('portfolio-3'))[0].principal, 900);
  assert.equal((await repository.listRedemptionEvents('portfolio-3')).length, 1);
  await repository.close();
});

test('INFRA-INDEXEDDB-004: rejects duplicate portfolio creation atomically', async () => {
  const repository = createRepository();
  await repository.createPortfolio({ portfolio: { id: 'same' }, lots: [] });
  await assert.rejects(
    repository.createPortfolio({ portfolio: { id: 'same' }, lots: [] }),
    error => error.code === 'PORTFOLIO_CREATE_FAILED'
  );
  assert.equal(await repository.getPortfolioLots('same').then(lots => lots.length), 0);
  await repository.close();
});

test('INFRA-INDEXEDDB-005: rejects a redemption for a portfolio that does not exist', async () => {
  const repository = createRepository();
  await assert.rejects(
    repository.commitRedemption({
      portfolioId: 'missing-portfolio',
      events: [{ eventId: 'event-x', lotId: 'lot-x', eventDate: '2026-01-09' }],
      updatedLots: [{ id: 'lot-x', principal: 500 }]
    }),
    error => error.code === 'PORTFOLIO_NOT_FOUND'
  );
  await repository.close();
});

test('INFRA-INDEXEDDB-006: rejects events whose lots are absent from the update set', async () => {
  const repository = createRepository();
  await repository.createPortfolio({
    portfolio: { id: 'portfolio-event-lot' },
    lots: [{ id: 'lot-a', principal: 1000 }]
  });
  await assert.rejects(
    repository.commitRedemption({
      portfolioId: 'portfolio-event-lot',
      events: [{ eventId: 'event-x', lotId: 'lot-b', eventDate: '2026-01-09' }],
      updatedLots: [{ id: 'lot-a', principal: 900 }]
    }),
    error => error.code === 'EVENT_LOT_NOT_UPDATED'
  );
  assert.equal((await repository.getPortfolioLots('portfolio-event-lot'))[0].principal, 1000);
  await repository.close();
});

test('INFRA-INDEXEDDB-007: lists persisted portfolios', async () => {
  const repository = createRepository();
  await repository.createPortfolio({
    portfolio: { id: 'portfolio-b', name: 'Carteira B', createdAt: '2026-01-02T00:00:00.000Z' },
    lots: []
  });
  await repository.createPortfolio({
    portfolio: { id: 'portfolio-a', name: 'Carteira A', createdAt: '2026-01-01T00:00:00.000Z' },
    lots: []
  });

  const portfolios = await repository.listPortfolios();
  assert.deepEqual(portfolios.map(portfolio => portfolio.id), ['portfolio-a', 'portfolio-b']);
  await repository.close();
});
