/* UI: enter player names, show allowed lineups. */
(function () {
  'use strict';

  const STORAGE_KEY = 'tennis-doppel:names';
  const RANKS = Lineups.RANKS;
  const EVALUATIONS = Lineups.evaluateAll();

  const inputs = Array.from(document.querySelectorAll('[data-rank]'));
  const summary = document.getElementById('summary');
  const results = document.getElementById('results');

  let names = loadNames();

  // ---------- Storage (convenience only, errors are ignored) ----------

  function loadNames() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (Array.isArray(stored)) {
        return RANKS.map((_, i) => (typeof stored[i] === 'string' ? stored[i] : ''));
      }
    } catch (e) { /* ignore */ }
    return RANKS.map(() => '');
  }

  function saveNames() {
    try {
      if (names.every((n) => n.trim() === '')) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(names));
    } catch (e) { /* ignore */ }
  }

  // ---------- Helpers ----------

  function displayName(rank) {
    return names[rank - 1].trim() || 'Spieler ' + rank;
  }

  /** Small DOM helper; text always goes through text nodes (no innerHTML). */
  function el(tag, className, children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    (children || []).forEach((c) => {
      node.append(typeof c === 'string' || typeof c === 'number' ? String(c) : c);
    });
    return node;
  }

  /** German list: "a", "a und b", "a, b und c". */
  function joinList(parts) {
    return parts.length <= 1 ? parts.join('') : parts.slice(0, -1).join(', ') + ' und ' + parts[parts.length - 1];
  }

  // ---------- Results ----------

  function renderCard(evaluation, number) {
    const { pairs, sums, tieGroups, lockedFromLast, count } = evaluation;
    const tiedPositions = new Set(tieGroups.flat());

    const list = el('ol', 'pair-list', pairs.map((pair, i) => {
      const tied = tiedPositions.has(i);
      const sum = el('span', 'sum', [tied ? '= ' + sums[i] : sums[i]]);
      sum.title = 'Summe der Platzziffern';
      return el('li', tied ? 'pair tie' : 'pair', [
        el('span', 'position', ['D' + (i + 1)]),
        el('span', 'players', [
          el('span', 'player', [el('span', 'rank', [pair[0]]), ' ' + displayName(pair[0])]),
          el('span', 'player', [el('span', 'rank', [pair[1]]), ' ' + displayName(pair[1])]),
        ]),
        sum,
      ]);
    }));

    const header = el('div', 'card-header', [
      el('span', 'card-title', ['Paarung ' + number]),
      el('span', 'count', [count === 1 ? '1 Aufstellung' : count + ' Aufstellungen']),
    ]);

    const lastIndex = pairs.length - 1;
    const notes = tieGroups.map((group) => {
      const positions = group.length > 2
        ? 'D' + (group[0] + 1) + '–D' + (group[group.length - 1] + 1)
        : joinList(group.map((pos) => 'D' + (pos + 1)));
      const locked = group.includes(lastIndex) ? lockedFromLast : [];
      const restriction = locked.length === 0 ? '' :
        ', ' + joinList(locked.map((r) => displayName(r) + ' (' + r + ')')) +
        ' nicht in D' + (lastIndex + 1);
      return el('p', 'note', [positions + ' tauschbar' + restriction]);
    });

    return el('article', 'card', [header, list, ...notes]);
  }

  function render() {
    const lineupCount = EVALUATIONS.reduce((total, e) => total + e.count, 0);
    summary.textContent = EVALUATIONS.length + ' Paarungen · ' + lineupCount + ' Aufstellungen';
    results.replaceChildren(...EVALUATIONS.map((e, i) => renderCard(e, i + 1)));
  }

  // ---------- Events ----------

  inputs.forEach((input, i) => {
    input.value = names[i];
    input.addEventListener('input', () => {
      names[i] = input.value;
      saveNames();
      render();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (inputs[i + 1]) inputs[i + 1].focus();
      else input.blur();
    });
  });

  document.getElementById('clear-names').addEventListener('click', () => {
    if (names.every((n) => n.trim() === '')) return;
    if (!confirm('Alle Namen löschen?')) return;
    names = RANKS.map(() => '');
    inputs.forEach((input) => { input.value = ''; });
    saveNames();
    render();
  });

  render();
})();
