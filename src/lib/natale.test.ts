// Periodo del tema natalizio: npm test
/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inPeriodoNatale } from './natale.ts';

test('il giorno prima e il giorno dopo restano fuori', () => {
  assert.equal(inPeriodoNatale(new Date(2026, 11, 23, 23, 59)), false);
  assert.equal(inPeriodoNatale(new Date(2027, 0, 11, 0, 0)), false);
});

test('primo giorno (vigilia), Natale, Capodanno e ultimo giorno compresi', () => {
  assert.equal(inPeriodoNatale(new Date(2026, 11, 24, 0, 0)), true);
  assert.equal(inPeriodoNatale(new Date(2026, 11, 25, 0, 0)), true);
  assert.equal(inPeriodoNatale(new Date(2026, 11, 31, 12, 0)), true);
  assert.equal(inPeriodoNatale(new Date(2027, 0, 1, 0, 0)), true);
  assert.equal(inPeriodoNatale(new Date(2027, 0, 10, 23, 59)), true);
});

test('non si ripete negli altri anni', () => {
  assert.equal(inPeriodoNatale(new Date(2025, 11, 28)), false);
  assert.equal(inPeriodoNatale(new Date(2027, 11, 28)), false);
});
