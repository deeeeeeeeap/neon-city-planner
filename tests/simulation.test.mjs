import test from 'node:test';
import assert from 'node:assert/strict';
import { start, place, settle, spatial } from '../public/model/simulation.mjs';
test('只有连到西站的路才能为沿线建筑提供接入，拆断后随即失效', () => {
    const city = start('station');
    const orphan = place(city, { at: 0, type: 'road' });
    assert.equal(spatial(orphan.board).network.has(0), false);
    const branch = place(city, { at: 36, type: 'road' });
    assert.equal(spatial(branch.board).network.has(36), true);
    const cut = place(branch, { at: 36, type: 'clear' });
    assert.equal(spatial(cut.board).network.has(36), false);
    assert.equal(settle(city).round, 2);
});
