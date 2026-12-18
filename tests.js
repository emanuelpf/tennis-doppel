/* Tests for logic.js – run by opening tests.html in a browser. */
(function () {
  'use strict';

  const results = [];

  function test(name, fn) {
    try {
      fn();
      results.push({ name, ok: true });
    } catch (e) {
      results.push({ name, ok: false, error: e.message });
    }
  }

  function assertEqual(actual, expected, message) {
    const a = JSON.stringify(actual), b = JSON.stringify(expected);
    if (a !== b) throw new Error((message ? message + ': ' : '') + 'expected ' + b + ', got ' + a);
  }

  function assert(value, message) {
    if (!value) throw new Error(message || 'expected true');
  }

  // Key for an ordered lineup; order within a pair does not matter.
  function lineupKey(lineup) {
    return lineup.map((p) => [p[0], p[1]].sort((x, y) => x - y).join('+')).join(' | ');
  }

  // ---------- Independent brute-force cross-check ----------
  // All 720 permutations of the 6 players onto slots D1a, D1b, D2a, D2b, D3a, D3b.
  // Order within a pair does not matter → 90 distinct ordered lineups.
  // The rules are deliberately re-implemented here, independent of logic.js.
  function bruteForce() {
    const all = new Set(), allowed = new Set();
    Lineups.permutations([1, 2, 3, 4, 5, 6]).forEach((p) => {
      const lineup = [[p[0], p[1]], [p[2], p[3]], [p[4], p[5]]];
      const key = lineupKey(lineup);
      all.add(key);
      const s = lineup.map((pair) => pair[0] + pair[1]);
      const no1InLast = p[4] === 1 || p[5] === 1;
      if (s[0] <= s[1] && s[1] <= s[2] && !no1InLast) allowed.add(key);
    });
    return { all, allowed };
  }

  test('15 pairings', () => {
    assertEqual(Lineups.pairings().length, 15);
  });

  test('pairings are distinct and contain every player exactly once', () => {
    const seen = new Set();
    Lineups.pairings().forEach((p) => {
      assertEqual(p.flat().sort((a, b) => a - b), [1, 2, 3, 4, 5, 6]);
      const key = p.map((pair) => pair.join('+')).sort().join(' ');
      assert(!seen.has(key), 'duplicate pairing ' + key);
      seen.add(key);
    });
  });

  test('brute force: 90 ordered lineups in total, 22 allowed', () => {
    const { all, allowed } = bruteForce();
    assertEqual(all.size, 90);
    assertEqual(allowed.size, 22);
  });

  test('allowedLineups yields exactly the 22 from the brute force', () => {
    const { allowed } = bruteForce();
    const fromLogic = new Set();
    Lineups.pairings().forEach((p) => {
      Lineups.allowedLineups(p).forEach((l) => fromLogic.add(lineupKey(l)));
    });
    assertEqual(fromLogic.size, 22);
    allowed.forEach((key) => assert(fromLogic.has(key), 'missing: ' + key));
  });

  test('displayed counts add up to 22 and match per pairing', () => {
    const evaluations = Lineups.evaluateAll();
    assertEqual(evaluations.length, 15);
    assertEqual(evaluations.reduce((total, e) => total + e.count, 0), 22);
    evaluations.forEach((e) => {
      assertEqual(e.count, Lineups.allowedLineups(e.pairs).length, 'pairing ' + lineupKey(e.pairs));
    });
  });

  test('displayed order is itself allowed (sums ascending)', () => {
    Lineups.evaluateAll().forEach((e) => {
      assert(Lineups.isAllowed(e.pairs), lineupKey(e.pairs));
      assertEqual(e.sums, e.pairs.map(Lineups.pairSum));
    });
  });

  test('rules: equal sums allowed, larger sum first forbidden, no. 1 not last', () => {
    assert(Lineups.isAllowed([[1, 2], [3, 4], [5, 6]]));
    assert(Lineups.isAllowed([[1, 6], [2, 5], [3, 4]]), '7/7/7');
    assert(!Lineups.isAllowed([[3, 4], [1, 2], [5, 6]]), '7 before 3');
    assert(!Lineups.isAllowed([[1, 2], [5, 6], [3, 4]]), '11 before 7');
    assert(!Lineups.isAllowed([[2, 5], [3, 4], [1, 6]]), 'no. 1 in D3 (7/7/7)');
    assert(!Lineups.isAllowed([[3, 4], [2, 5], [1, 6]]), 'no. 1 in D3 (7/7/7 reversed)');
    assert(Lineups.isAllowed([[2, 5], [1, 6], [3, 4]]), 'no. 1 in D2 (7/7/7)');
  });

  test('no. 1 never plays in the third doubles of an allowed lineup', () => {
    Lineups.pairings().forEach((p) => {
      Lineups.allowedLineups(p).forEach((l) => assert(!l[2].includes(1), lineupKey(l)));
    });
  });

  test('sum rule alone would give 24 (sanity check)', () => {
    let n = 0;
    Lineups.pairings().forEach((p) => {
      Lineups.permutations(p).forEach((l) => {
        const s = l.map(Lineups.pairSum);
        if (s[0] <= s[1] && s[1] <= s[2]) n++;
      });
    });
    assertEqual(n, 24);
  });

  test('ties are detected', () => {
    const ev = Lineups.evaluate;
    assertEqual(ev([[1, 6], [2, 5], [3, 4]]).tieGroups, [[0, 1, 2]]);
    assertEqual(ev([[1, 6], [2, 5], [3, 4]]).count, 4, '7/7/7 without no. 1 in D3');
    assertEqual(ev([[3, 4], [2, 5], [1, 6]]).lockedFromLast, [1]);
    assertEqual(ev([[3, 4], [2, 5], [1, 6]]).pairs[0], [1, 6], 'no. 1 shown first');
    assertEqual(ev([[1, 2], [3, 6], [4, 5]]).tieGroups, [[1, 2]]);
    assertEqual(ev([[1, 2], [3, 6], [4, 5]]).count, 2);
    assertEqual(ev([[1, 4], [2, 3], [5, 6]]).tieGroups, [[0, 1]]);
    assertEqual(ev([[1, 4], [2, 3], [5, 6]]).lockedFromLast, [], 'tie not in D3');
    assertEqual(ev([[1, 2], [3, 4], [5, 6]]).tieGroups, []);
    assertEqual(ev([[1, 2], [3, 4], [5, 6]]).count, 1);
  });

  test('exactly 5 pairings have ties', () => {
    assertEqual(Lineups.evaluateAll().filter((e) => e.tieGroups.length > 0).length, 5);
  });

  // ---------- Fixed pairs ----------
  function withFixedPairs(fixedPairs) {
    return Lineups.evaluateAll().filter((e) => Lineups.containsPairs(e.pairs, fixedPairs));
  }

  test('no fixed pairs: all 15 pairings remain', () => {
    assertEqual(withFixedPairs([]).length, 15);
  });

  test('one fixed pair: exactly 3 pairings remain, for every pair', () => {
    for (let a = 1; a <= 6; a++) {
      for (let b = a + 1; b <= 6; b++) {
        const remaining = withFixedPairs([[a, b]]);
        assertEqual(remaining.length, 3, a + '+' + b);
        remaining.forEach((e) => assert(e.pairs.some((p) => p[0] === a && p[1] === b), a + '+' + b));
      }
    }
  });

  test('two fixed pairs: exactly 1 pairing remains, third pair follows', () => {
    const remaining = withFixedPairs([[1, 4], [2, 6]]);
    assertEqual(remaining.length, 1);
    assertEqual(remaining[0].pairs, [[1, 4], [2, 6], [3, 5]]);
  });

  test('order within a fixed pair does not matter', () => {
    assertEqual(withFixedPairs([[4, 1]]), withFixedPairs([[1, 4]]));
  });

  test('sanitizeFixedPairs keeps valid pairs and drops everything else', () => {
    const clean = Lineups.sanitizeFixedPairs;
    assertEqual(clean([[4, 1], [2, 6]]), [[1, 4], [2, 6]]);
    assertEqual(clean([[1, 2], [2, 3]]), [[1, 2]], 'player used twice');
    assertEqual(clean([[1, 1], [0, 3], [2, 7], ['1', 2], [1], null]), [], 'invalid pairs');
    assertEqual(clean([[1, 2], [3, 4], [5, 6]]), [[1, 2], [3, 4]], 'at most two');
    assertEqual(clean(null), []);
    assertEqual(clean('x'), []);
  });

  // ---------- Output ----------
  const failed = results.filter((r) => !r.ok);
  const status = document.getElementById('status');
  status.textContent = failed.length === 0
    ? 'All ' + results.length + ' tests passed'
    : failed.length + ' of ' + results.length + ' tests failed';
  status.className = failed.length === 0 ? 'ok' : 'failed';
  document.title = (failed.length === 0 ? '✔ ' : '✘ ') + document.title;

  const list = document.getElementById('results');
  results.forEach((r) => {
    const li = document.createElement('li');
    li.className = r.ok ? 'ok' : 'failed';
    li.textContent = (r.ok ? '✔ ' : '✘ ') + r.name + (r.ok ? '' : ' – ' + r.error);
    list.append(li);
  });
})();
