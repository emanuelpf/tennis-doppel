/*
 * Pure logic, no DOM. Used by app.js and tests.js.
 *
 * Terms:
 * - rank:    a player's position in the team registration (1–6), identifies the player
 * - pair:    two players playing one doubles match, [a, b] with a < b
 * - pairing: a split of all players into pairs, without order
 * - lineup:  an ordered pairing (first, second, third doubles)
 */
(function (global) {
  'use strict';

  const RANKS = [1, 2, 3, 4, 5, 6];
  /** Per the rules, the no. 1 player must not play in the last (third) doubles. */
  const NOT_IN_LAST_PAIR = [1];

  function pairSum(pair) {
    return pair[0] + pair[1];
  }

  function normalizePair(pair) {
    return pair[0] < pair[1] ? [pair[0], pair[1]] : [pair[1], pair[0]];
  }

  /** All ways to split the players into pairs, without order. 15 for 6 players. */
  function pairings(players = RANKS) {
    if (players.length === 0) return [[]];
    const [first, ...rest] = players;
    const result = [];
    rest.forEach((partner) => {
      const remaining = rest.filter((p) => p !== partner);
      pairings(remaining).forEach((r) => {
        result.push([normalizePair([first, partner]), ...r]);
      });
    });
    return result;
  }

  /**
   * Rules:
   * 1. Each pair's rank sum ≤ the next pair's rank sum.
   * 2. Players in NOT_IN_LAST_PAIR (the no. 1) must not be in the last pair.
   */
  function isAllowed(lineup) {
    for (let i = 0; i + 1 < lineup.length; i++) {
      if (pairSum(lineup[i]) > pairSum(lineup[i + 1])) return false;
    }
    const last = lineup[lineup.length - 1];
    return !last.some((p) => NOT_IN_LAST_PAIR.includes(p));
  }

  function permutations(list) {
    if (list.length <= 1) return [list.slice()];
    const result = [];
    list.forEach((item, i) => {
      const rest = list.slice(0, i).concat(list.slice(i + 1));
      permutations(rest).forEach((p) => result.push([item, ...p]));
    });
    return result;
  }

  /** All allowed orders of a pairing's pairs. */
  function allowedLineups(pairing) {
    return permutations(pairing).filter(isAllowed);
  }

  function comparePairs(a, b) {
    return pairSum(a) - pairSum(b) || a[0] - b[0];
  }

  /**
   * Prepares a pairing for display:
   * - pairs: sorted by sum, ties by lowest rank
   *   (always an allowed order, since the no. 1 never ends up behind a tie)
   * - sums: rank sum per pair
   * - tieGroups: groups of positions (0-based) with equal sums, only groups of size ≥ 2
   * - lockedFromLast: players that rule 2 keeps from being swapped into the last position
   * - count: number of allowed lineups
   */
  function evaluate(pairing) {
    const pairs = pairing.map(normalizePair).sort(comparePairs);
    const sums = pairs.map(pairSum);
    const tieGroups = [];
    let start = 0;
    for (let i = 1; i <= sums.length; i++) {
      if (i === sums.length || sums[i] !== sums[start]) {
        if (i - start > 1) {
          tieGroups.push(Array.from({ length: i - start }, (_, k) => start + k));
        }
        start = i;
      }
    }
    const lastIndex = pairs.length - 1;
    const lockedFromLast = tieGroups
      .filter((g) => g.includes(lastIndex))
      .flatMap((g) => g.flatMap((pos) => pairs[pos]))
      .filter((p) => NOT_IN_LAST_PAIR.includes(p));
    const count = allowedLineups(pairs).length;
    return { pairs, sums, tieGroups, lockedFromLast, count };
  }

  function compareEvaluations(a, b) {
    for (let i = 0; i < a.pairs.length; i++) {
      const d = comparePairs(a.pairs[i], b.pairs[i]) || a.pairs[i][1] - b.pairs[i][1];
      if (d !== 0) return d;
    }
    return 0;
  }

  /** All 15 pairings, evaluated and sorted (by sum of first pair, then second, …). */
  function evaluateAll(players = RANKS) {
    return pairings(players).map(evaluate).sort(compareEvaluations);
  }

  /** With this many fixed pairs the remaining pair follows automatically. */
  const MAX_FIXED_PAIRS = RANKS.length / 2 - 1;

  /** Does the pairing contain every one of the given pairs? */
  function containsPairs(pairing, fixedPairs) {
    return fixedPairs.every(([a, b]) =>
      pairing.some((pair) => pair.includes(a) && pair.includes(b)));
  }

  /** Keeps only usable pairs from untrusted input: known ranks, each used once. */
  function sanitizeFixedPairs(value) {
    if (!Array.isArray(value)) return [];
    const used = new Set();
    const result = [];
    value.forEach((pair) => {
      if (result.length === MAX_FIXED_PAIRS) return;
      if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]) return;
      if (!pair.every((rank) => RANKS.includes(rank) && !used.has(rank))) return;
      pair.forEach((rank) => used.add(rank));
      result.push(normalizePair(pair));
    });
    return result;
  }

  global.Lineups = {
    RANKS,
    NOT_IN_LAST_PAIR,
    MAX_FIXED_PAIRS,
    normalizePair,
    pairSum,
    pairings,
    isAllowed,
    permutations,
    allowedLineups,
    evaluate,
    evaluateAll,
    containsPairs,
    sanitizeFixedPairs,
  };
})(typeof window !== 'undefined' ? window : globalThis);
