// Periodo del tema natalizio: npm test
/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNatale } from './natale.ts';

test('fuori dal periodo: niente decorazioni', () => {
  assert.equal(isNatale(new Date(2026, 11, 24, 23, 59, 59)), false);
  assert.equal(isNatale(new Date(2027, 0, 11, 0, 0, 0)), false);
  assert.equal(isNatale(new Date(2027, 11, 28)), false);
});

test('primo e ultimo giorno compresi', () => {
  assert.equal(isNatale(new Date(2026, 11, 25, 0, 0, 0)), true);
  assert.equal(isNatale(new Date(2026, 11, 31, 12)), true);
  assert.equal(isNatale(new Date(2027, 0, 10, 23, 59, 59)), true);
});

test('interruttore spento: rollback immediato', () => {
  assert.equal(isNatale(new Date(2026, 11, 25, 10), false), false);
});
