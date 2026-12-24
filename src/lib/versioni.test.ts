// Confronto delle versioni per l'avviso di aggiornamento: npm test
/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggiornamentoDisponibile, confrontaVersioni } from './versioni.ts';

test('confronta le parti come numeri, non come testo', () => {
  assert.ok(confrontaVersioni('1.3.10', '1.3.9') > 0);
  assert.ok(confrontaVersioni('1.10.0', '1.9.9') > 0);
  assert.ok(confrontaVersioni('2.0', '1.99.99') > 0);
  assert.equal(confrontaVersioni('1.4', '1.4.0'), 0);
});

test('avvisa solo se lo store ha una versione più nuova', () => {
  assert.equal(aggiornamentoDisponibile('1.3.6', '1.3.7'), true);
  assert.equal(aggiornamentoDisponibile('1.3.6', '1.3.6'), false);
  // installata più nuova dello store (build in revisione o di prova): niente avviso
  assert.equal(aggiornamentoDisponibile('1.4.0', '1.3.6'), false);
});

test('versioni non leggibili: niente avviso', () => {
  assert.equal(aggiornamentoDisponibile('', '1.3.7'), false);
  assert.equal(aggiornamentoDisponibile('1.3.6', 'beta'), false);
});
