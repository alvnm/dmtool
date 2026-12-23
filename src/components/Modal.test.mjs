import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const modalSource = readFileSync(new URL('./Modal.tsx', import.meta.url), 'utf8');

const MIGRATED_COMPONENTS = [
  './homebrew/HomebrewManager.tsx',
  './party/PartyManager.tsx',
  './npcs/NpcManager.tsx',
  './inventory/InventoryTracker.tsx',
  './dashboard/QuickNotes.tsx',
  './spells/Spellbook.tsx',
  './monsters/MonsterCompendium.tsx',
  './initiative/InitiativeTracker.tsx',
];

test('Modal implements dialog semantics, Escape close, and focus trap', () => {
  assert.match(modalSource, /role="dialog"/);
  assert.match(modalSource, /aria-modal="true"/);
  assert.match(modalSource, /e\.key === 'Escape'/);
  assert.match(modalSource, /e\.key === 'Tab'/);
  assert.match(modalSource, /previousFocus\.focus/);
});

test('tool components use shared Modal instead of raw modal-overlay divs', () => {
  for (const rel of MIGRATED_COMPONENTS) {
    const source = readFileSync(new URL(rel, import.meta.url), 'utf8');
    assert.match(source, /from ['"]@\/components\/Modal['"]/, `${rel} must import Modal`);
    assert.doesNotMatch(source, /className="modal-overlay/, `${rel} must not use raw modal-overlay`);
  }
});
