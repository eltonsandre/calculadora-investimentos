import test from 'node:test';
import assert from 'node:assert/strict';

import { createIndexedDbInvestmentRepository } from '../../../js/infrastructure/persistence/indexeddb-investment-repository.js';

const indexedDbAvailable = Boolean(globalThis.indexedDB?.open);

test('INFRA-INDEXEDDB-001: creates a portfolio and its initial lots atomically', { skip: !indexedDbAvailable }, async () => {
  const repository = createIndexedDbInvestmentRepository({
    databaseName: 'investlab-test-create-' + Date.now() + '-' + Math.random()
  });
  try {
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
  } finally {
    await repository.close();
  }
});

test('INFRA-INDEXEDDB-002: stores events and updated lots in one transaction', { skip: !indexedDbAvailable }, async () => {
  const repository = createIndexedDbInvestmentRepository({
    databaseName: 'investlab-test-commit-' + Date.now() + '-' + Math.random()
  });
  try {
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
  } finally {
    await repository.close();
  }
});

test('INFRA-INDEXEDDB-003: duplicate event id aborts the transaction without changing lots', { skip: !indexedDbAvailable }, async () => {
  const repository = createIndexedDbInvestmentRepository({
    databaseName: 'investlab-test-idempotency-' + Date.now() + '-' + Math.random()
  });
  try {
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
  } finally {
    await repository.close();
  }
});

test('INFRA-INDEXEDDB-004: rejects duplicate portfolio creation', { skip: !indexedDbAvailable }, async () => {
  const repository = createIndexedDbInvestmentRepository({
    databaseName: 'investlab-test-duplicate-portfolio-' + Date.now() + '-' + Math.random()
  });
  try {
    await repository.createPortfolio({ portfolio: { id: 'same' }, lots: [] });
    await assert.rejects(
      repository.createPortfolio({ portfolio: { id: 'same' }, lots: [] }),
      error => error.code === 'PORTFOLIO_CREATE_FAILED'
    );
  } finally {
    await repository.close();
  }
});
