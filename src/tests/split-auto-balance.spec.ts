import { describe, expect, test } from 'vitest';
import {
  autoBalanceExactValues,
  autoBalancePercentValues,
  updateExactValueWithAutoBalance,
  updatePercentValueWithAutoBalance,
} from '../mobile/utils/splitAutoBalance';

describe('split auto-balance helpers', () => {
  test('auto-balances unspecified exact amounts across remaining participants with cent-accurate remainders', () => {
    const ids = ['alex', 'sam', 'maya'];
    const step1 = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ids,
      values: { alex: '33.34', sam: '33.33', maya: '33.33' },
      pinnedIds: new Set(),
      editedParticipantId: 'alex',
      rawValue: '40',
    });

    expect(step1.values).toEqual({ alex: '40', sam: '30.00', maya: '30.00' });
    expect([...step1.pinnedIds]).toEqual(['alex']);

    const step2 = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ids,
      values: step1.values,
      pinnedIds: step1.pinnedIds,
      editedParticipantId: 'sam',
      rawValue: '10.01',
    });

    expect(step2.values).toEqual({ alex: '40', sam: '10.01', maya: '49.99' });
    expect([...step2.pinnedIds]).toEqual(['alex', 'sam']);
  });

  test('distributes odd remainder cents deterministically among unspecified exact participants', () => {
    const result = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ['alex', 'sam', 'maya', 'lee'],
      values: {},
      pinnedIds: new Set(),
      editedParticipantId: 'alex',
      rawValue: '10',
    });

    // Remaining 90.00 across 3 = 30.00 each; now test 100.00 - 0.01 = 99.99 across 2 -> 50.00 & 49.99
    expect(result.values).toEqual({ alex: '10', sam: '30.00', maya: '30.00', lee: '30.00' });

    const oddRemainder = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ['alex', 'sam', 'maya'],
      values: {},
      pinnedIds: new Set(),
      editedParticipantId: 'alex',
      rawValue: '0.01',
    });
    expect(oddRemainder.values).toEqual({ alex: '0.01', sam: '50.00', maya: '49.99' });
  });

  test('clamps unspecified exact amounts to 0.00 when pinned amounts exceed total and preserves raw input while typing', () => {
    const overTotal = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ['alex', 'sam', 'maya'],
      values: {},
      pinnedIds: new Set(),
      editedParticipantId: 'alex',
      rawValue: '120',
    });
    expect(overTotal.values).toEqual({ alex: '120', sam: '0.00', maya: '0.00' });

    const clearingInput = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ['alex', 'sam'],
      values: { alex: '40', sam: '60.00' },
      pinnedIds: new Set(['alex']),
      editedParticipantId: 'alex',
      rawValue: '',
    });
    expect(clearingInput.values).toEqual({ alex: '', sam: '100.00' });

    const partialDecimal = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ['alex', 'sam'],
      values: { alex: '', sam: '100.00' },
      pinnedIds: new Set(['alex']),
      editedParticipantId: 'alex',
      rawValue: '25.',
    });
    expect(partialDecimal.values).toEqual({ alex: '25.', sam: '75.00' });
  });

  test('does not overwrite explicitly specified values once all participants are pinned', () => {
    const allPinned = updateExactValueWithAutoBalance({
      totalMinor: 10000,
      participantIds: ['alex', 'sam'],
      values: { alex: '70.00', sam: '30.00' },
      pinnedIds: new Set(['alex']),
      editedParticipantId: 'sam',
      rawValue: '25.00',
    });
    expect(allPinned.values).toEqual({ alex: '70.00', sam: '25.00' });
  });

  test('auto-balances unspecified percentages across remaining participants to 100%', () => {
    const ids = ['alex', 'sam', 'maya'];
    const step1 = updatePercentValueWithAutoBalance({
      participantIds: ids,
      values: { alex: '33.34', sam: '33.33', maya: '33.33' },
      pinnedIds: new Set(),
      editedParticipantId: 'alex',
      rawValue: '50',
    });
    expect(step1.values).toEqual({ alex: '50', sam: '25', maya: '25' });

    const step2 = updatePercentValueWithAutoBalance({
      participantIds: ids,
      values: step1.values,
      pinnedIds: step1.pinnedIds,
      editedParticipantId: 'sam',
      rawValue: '15',
    });
    expect(step2.values).toEqual({ alex: '50', sam: '15', maya: '35' });
  });

  test('handles non-divisible percentage remainders and over-100% clamping', () => {
    const thirds = autoBalancePercentValues({
      participantIds: ['alex', 'sam', 'maya'],
      values: {},
      pinnedIds: new Set(),
    });
    expect(thirds).toEqual({ alex: '33.34', sam: '33.33', maya: '33.33' });

    const overHundred = updatePercentValueWithAutoBalance({
      participantIds: ['alex', 'sam', 'maya'],
      values: {},
      pinnedIds: new Set(),
      editedParticipantId: 'alex',
      rawValue: '110',
    });
    expect(overHundred.values).toEqual({ alex: '110', sam: '0', maya: '0' });
  });

  test('rebalances remaining unspecified participants when a participant is removed', () => {
    const rebalanced = autoBalanceExactValues({
      totalMinor: 10000,
      participantIds: ['alex', 'sam'],
      values: { alex: '40', sam: '30.00', maya: '0.00' },
      pinnedIds: new Set(['alex']),
    });
    expect(rebalanced).toEqual({ alex: '40', sam: '60.00', maya: '0.00' });
  });
});
