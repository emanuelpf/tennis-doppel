/* UI: enter player names, show allowed lineups. */
(function () {
  'use strict';

  const NAMES_KEY = 'tennis-doppel:names';
  const FIXED_PAIRS_KEY = 'tennis-doppel:fixed-pairs';
  const SIDES_KEY = 'tennis-doppel:sides';
  const REVEALED_KEY = 'tennis-doppel:revealed';
  const SIDE_OPTIONS = [
    { side: Lineups.FOREHAND, short: 'VH', label: 'Vorhand' },
    { side: Lineups.BACKHAND, short: 'RH', label: 'Rückhand' },
  ];
  const EXAMPLE_NAMES = ['Anna', 'Ben', 'Carla', 'David', 'Eva', 'Finn'];
  const RANKS = Lineups.RANKS;
  const EVALUATIONS = Lineups.evaluateAll();

  const inputs = Array.from(document.querySelectorAll('[data-rank]'));
  const namesMissing = document.getElementById('names-missing');
  const namesMissingHint = document.getElementById('names-missing-hint');
  const lineups = document.getElementById('lineups');
  const fixedPairsHint = document.getElementById('fixed-pairs-hint');
  const fixedPairsList = document.getElementById('fixed-pairs');
  const pairChoices = document.getElementById('pair-choices');
  const summary = document.getElementById('summary');
  const results = document.getElementById('results');
  const fillExamples = document.getElementById('fill-examples');

  let names = loadNames();
  let fixedPairs = Lineups.sanitizeFixedPairs(load(FIXED_PAIRS_KEY));
  let sides = Lineups.sanitizeSides(load(SIDES_KEY));
  // Once shown, the lineups stay visible while names are edited, until everything is cleared.
  let revealed = load(REVEALED_KEY) === true || missingNames() === 0 || fixedPairs.length > 0;
  let pickedNumber = null; // number of the randomly picked pairing
  let selectedRank = null; // first player of a pair that is being picked

  // ---------- Storage (convenience only, errors are ignored) ----------

  function load(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  }

  function save(key, value, isEmpty) {
    try {
      if (isEmpty) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* ignore */ }
  }

  function loadNames() {
    const stored = load(NAMES_KEY);
    return RANKS.map((_, i) => (Array.isArray(stored) && typeof stored[i] === 'string' ? stored[i] : ''));
  }

  function missingNames() {
    return names.filter((n) => n.trim() === '').length;
  }

  function hasNames() {
    return missingNames() < names.length;
  }

  function hasSides() {
    return sides.some((side) => side !== null);
  }

  function saveAll() {
    save(NAMES_KEY, names, !hasNames());
    save(FIXED_PAIRS_KEY, fixedPairs, fixedPairs.length === 0);
    save(SIDES_KEY, sides, !hasSides());
    save(REVEALED_KEY, true, !revealed);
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

  function playerLabel(rank) {
    return el('span', 'player', [el('span', 'rank', [rank]), el('span', 'player-name', [displayName(rank)])]);
  }

  function sideLabel(side) {
    return SIDE_OPTIONS.find((option) => option.side === side).label;
  }

  // ---------- Sides ----------

  const sideButtons = inputs.flatMap((input, i) => {
    const buttons = SIDE_OPTIONS.map(({ side, short, label }) => {
      const button = el('button', 'side', [short]);
      button.type = 'button';
      button.title = label;
      button.addEventListener('click', () => {
        sides[i] = sides[i] === side ? null : side;
        saveAll();
        render();
      });
      return { button, index: i, side, label };
    });
    const group = el('div', 'sides', buttons.map(({ button }) => button));
    input.after(group);
    return buttons;
  });

  function renderSides() {
    sideButtons.forEach(({ button, index, side, label }) => {
      button.setAttribute('aria-pressed', String(sides[index] === side));
      button.setAttribute('aria-label', displayName(RANKS[index]) + ': ' + label);
    });
  }

  // ---------- Reordering ----------

  const playersList = document.getElementById('players');
  const playersHint = document.getElementById('players-hint');
  const reorderToggle = document.getElementById('reorder');
  const rows = inputs.map((input) => input.closest('li'));
  let reordering = false;
  let drag = null; // { from, to, startY, rowHeight, pointerId } while a player is dragged

  const handles = rows.map((row, i) => {
    const handle = el('button', 'handle', ['≡']);
    handle.type = 'button';
    handle.addEventListener('pointerdown', (e) => startDrag(e, i));
    handle.addEventListener('keydown', (e) => {
      const to = i + ({ ArrowUp: -1, ArrowDown: 1 }[e.key] || 0);
      if (to === i || !rows[to]) return;
      e.preventDefault();
      movePlayer(i, to);
    });
    row.append(handle);
    return handle;
  });

  /** Moves a player to another position (0-based); side and fixed pair move along. */
  function movePlayer(from, to) {
    names = Lineups.moveItem(names, from, to);
    sides = Lineups.moveItem(sides, from, to);
    fixedPairs = fixedPairs.map((pair) =>
      Lineups.normalizePair(pair.map((rank) => Lineups.rankAfterMove(rank, from + 1, to + 1))));
    selectedRank = null;
    pickedNumber = null;
    inputs.forEach((input, i) => { input.value = names[i]; });
    saveAll();
    render();
    handles[to].focus({ preventScroll: true });
  }

  function startDrag(e, index) {
    if (drag || !e.isPrimary || e.button !== 0) return;
    drag = {
      from: index,
      to: index,
      startY: e.clientY,
      rowHeight: rows[1].offsetTop - rows[0].offsetTop,
      pointerId: e.pointerId,
    };
    playersList.classList.add('sorting');
    rows[index].classList.add('dragging');
  }

  function moveDrag(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { from, rowHeight } = drag;
    const offset = Math.min(Math.max(e.clientY - drag.startY, -from * rowHeight), (rows.length - 1 - from) * rowHeight);
    const to = from + Math.round(offset / rowHeight);
    drag.to = to;
    rows.forEach((row, i) => {
      const shift = i === from ? offset : (Lineups.rankAfterMove(i, from, to) - i) * rowHeight;
      row.style.transform = shift ? 'translateY(' + shift + 'px)' : '';
    });
  }

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { from, to } = drag;
    drag = null;
    playersList.classList.remove('sorting');
    rows.forEach((row) => {
      row.classList.remove('dragging');
      row.style.transform = '';
    });
    if (e.type === 'pointerup' && to !== from) movePlayer(from, to);
  }

  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  reorderToggle.addEventListener('click', () => {
    reordering = !reordering;
    render();
  });

  function renderReordering() {
    playersList.classList.toggle('reordering', reordering);
    inputs.forEach((input) => { input.readOnly = reordering; });
    handles.forEach((handle, i) => handle.setAttribute('aria-label', displayName(RANKS[i]) + ' verschieben'));
    reorderToggle.hidden = !hasNames() && !reordering;
    reorderToggle.textContent = reordering ? 'Fertig' : 'Reihenfolge ändern';
    reorderToggle.setAttribute('aria-pressed', String(reordering));
    playersHint.textContent = reordering
      ? 'Spieler am Griff ≡ an die neue Stelle ziehen.'
      : '6 Spieler in Meldereihenfolge eintragen.';
  }

  // ---------- Fixed pairs ----------

  const choiceButtons = RANKS.map((rank) => {
    const button = el('button', 'choice');
    button.type = 'button';
    button.addEventListener('click', () => choosePlayer(rank));
    pairChoices.append(button);
    return button;
  });

  function choosePlayer(rank) {
    if (selectedRank === null) {
      selectedRank = rank;
    } else if (selectedRank === rank) {
      selectedRank = null;
    } else {
      fixedPairs = [...fixedPairs, Lineups.normalizePair([selectedRank, rank])];
      selectedRank = null;
      saveAll();
    }
    render();
    // The tapped button disappears once the pair is complete: keep keyboard focus nearby.
    if (choiceButtons[rank - 1].hidden || pairChoices.hidden) fixedPairsList.lastChild.querySelector('button').focus();
  }

  function removeFixedPair(pair) {
    fixedPairs = fixedPairs.filter((p) => p !== pair);
    saveAll();
    render();
    choiceButtons[pair[0] - 1].focus();
  }

  function fixedPairsHintText() {
    if (selectedRank !== null) return 'Partner für ' + displayName(selectedRank) + ' wählen.';
    if (fixedPairs.length === Lineups.MAX_FIXED_PAIRS) {
      const rest = RANKS.filter((rank) => !fixedPairs.flat().includes(rank));
      return 'Damit spielen auch ' + joinList(rest.map(displayName)) + ' zusammen.';
    }
    return fixedPairs.length === 0 ? 'Zwei Spieler antippen, die unbedingt zusammen spielen sollen.' : '';
  }

  function renderFixedPairs() {
    fixedPairsHint.textContent = fixedPairsHintText();

    fixedPairsList.replaceChildren(...fixedPairs.map((pair) => {
      const remove = el('button', 'remove', ['✕']);
      remove.type = 'button';
      remove.setAttribute('aria-label', joinList(pair.map(displayName)) + ' lösen');
      remove.addEventListener('click', () => removeFixedPair(pair));
      const shared = Lineups.sharedSide(pair, sides);
      return el('li', 'fixed-pair', [
        el('span', 'players', [
          playerLabel(pair[0]), '+', playerLabel(pair[1]),
          ...(shared ? [el('span', 'shared-side', ['beide ' + sideLabel(shared)])] : []),
        ]),
        remove,
      ]);
    }));

    pairChoices.hidden = fixedPairs.length === Lineups.MAX_FIXED_PAIRS;
    choiceButtons.forEach((button, i) => {
      const rank = RANKS[i];
      button.hidden = fixedPairs.flat().includes(rank);
      button.setAttribute('aria-pressed', String(selectedRank === rank));
      button.replaceChildren(playerLabel(rank));
    });
  }

  // ---------- Results ----------

  /** Which doubles may swap places, e.g. "D1 und D2 tauschbar"; empty if the order is fixed. */
  function swapText({ pairs, tieGroups, lockedFromLast }) {
    const lastIndex = pairs.length - 1;
    return tieGroups.map((group) => {
      const positions = group.length > 2
        ? 'D' + (group[0] + 1) + '–D' + (group[group.length - 1] + 1)
        : joinList(group.map((pos) => 'D' + (pos + 1)));
      const locked = group.includes(lastIndex) ? lockedFromLast : [];
      const restriction = locked.length === 0 ? '' :
        ', ' + joinList(locked.map((r) => displayName(r) + ' (' + r + ')')) +
        ' nicht in D' + (lastIndex + 1);
      return positions + ' tauschbar' + restriction;
    }).join(', ');
  }

  function renderCard(evaluation, number) {
    const { pairs, sums, tieGroups, count } = evaluation;
    const tiedPositions = new Set(tieGroups.flat());

    const list = el('ol', 'pair-list', pairs.map((pair, i) => {
      const tied = tiedPositions.has(i);
      const sum = el('span', 'sum', [tied ? '= ' + sums[i] : sums[i]]);
      sum.title = 'Summe der Platzziffern';
      return el('li', tied ? 'pair tie' : 'pair', [
        el('span', 'position', ['D' + (i + 1)]),
        el('span', 'players', [
          playerLabel(pair[0]),
          playerLabel(pair[1]),
        ]),
        sum,
      ]);
    }));

    const shareButton = el('button', 'share', [
      document.getElementById('share-icon').content.firstElementChild.cloneNode(true),
    ]);
    shareButton.type = 'button';
    shareButton.setAttribute('aria-label', 'Paarung ' + number + ' teilen');
    shareButton.addEventListener('click', () => share(shareText(evaluation)));

    const card = el('article', 'card pairing', [
      el('div', 'card-side', [el('span', 'card-number', [number]), shareButton]),
      el('div', 'card-body', [
        list,
        ...(count > 1 ? [el('p', 'note', [count + ' Möglichkeiten: ' + swapText(evaluation)])] : []),
      ]),
    ]);
    card.setAttribute('aria-label', 'Paarung ' + number);
    return card;
  }

  // ---------- Sharing ----------

  const toast = document.getElementById('toast');
  let toastTimer;

  function showToast(message) {
    toast.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.textContent = ''; }, 2500);
  }

  function shareText(evaluation) {
    const lines = evaluation.pairs.map((pair, i) => 'D' + (i + 1) + ': ' + pair.map(displayName).join(' + '));
    const swap = swapText(evaluation);
    return ['Doppelaufstellung', ...lines, ...(swap ? ['(' + swap + ')'] : [])].join('\n');
  }

  /** Opens the share menu of the device, or copies the text where there is none. */
  async function share(text) {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return; // closed by the user
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Aufstellung kopiert');
    } catch (e) {
      showToast('Teilen ist hier nicht möglich');
    }
  }

  function lineupCountText(count) {
    return count === 1 ? '1 Aufstellung' : count + ' Aufstellungen';
  }

  /** Explains why no pairing fits the sides and what to change. */
  function conflictText({ side, players, free }) {
    const label = sideLabel(side);
    if (free.length === 2) {
      return joinList(players.map(displayName)) + ' spielen beide ' + label +
        '. Nimm bei einem die Seite heraus oder löse ein festes Paar.';
    }
    const pairCount = free.length / 2;
    const excess = players.length - pairCount;
    const who = free.length === RANKS.length
      ? players.length + ' Spieler spielen ' + label + ', es gibt aber nur '
      : players.length + ' der übrigen ' + free.length + ' Spieler spielen ' + label + ', für sie gibt es aber nur ';
    const remedy = excess === 1
      ? 'einem die Seite heraus oder lege zwei von ihnen als festes Paar fest.'
      : ['zwei', 'drei'][excess - 2] + ' die Seite heraus.';
    return who + pairCount + ' Doppel. Nimm bei mindestens ' + remedy;
  }

  /** Pairings that fit the fixed pairs and sides. */
  function visiblePairings() {
    // Cards keep their number from the full list, so a pairing is always called the same.
    return EVALUATIONS
      .map((evaluation, i) => ({ evaluation, number: i + 1 }))
      .filter(({ evaluation: { pairs } }) =>
        Lineups.containsPairs(pairs, fixedPairs) && Lineups.sidesFit(pairs, sides, fixedPairs));
  }

  function renderResults() {
    const conflict = Lineups.findSideConflict(sides, fixedPairs);
    if (conflict) {
      summary.textContent = 'Keine passende Paarung';
      results.replaceChildren(el('p', 'card conflict', [conflictText(conflict)]));
      return;
    }

    const visible = visiblePairings();
    const lineupCount = visible.reduce((total, { evaluation }) => total + evaluation.count, 0);
    const filtered = visible.length < EVALUATIONS.length;
    summary.textContent = (filtered ? visible.length + ' von ' : '') + EVALUATIONS.length +
      ' Paarungen · ' + lineupCountText(lineupCount);
    results.replaceChildren(...visible.map(({ evaluation, number }) => renderCard(evaluation, number)));
  }

  // ---------- Random pick ----------

  const randomPick = document.getElementById('random-pick');
  const randomHide = document.getElementById('random-hide');

  function pickRandom() {
    // Never the same pairing twice in a row, otherwise a new pick looks broken.
    const candidates = visiblePairings().filter(({ number }) => number !== pickedNumber);
    pickedNumber = candidates[Math.floor(Math.random() * candidates.length)].number;
    renderRandom();
  }

  function renderRandom() {
    const visible = visiblePairings();
    const picked = visible.find(({ number }) => number === pickedNumber);
    if (!picked) pickedNumber = null; // no longer fits the input
    document.getElementById('random').hidden = visible.length < 2;
    document.getElementById('random-answer').textContent =
      picked ? 'Der Zufallsgenerator sagt: Nehmt Paarung ' + picked.number + '!' : '';
    document.getElementById('random-card').replaceChildren(
      ...(picked ? [renderCard(picked.evaluation, picked.number)] : []));
    randomHide.hidden = !picked;
    randomPick.textContent = picked ? 'Nochmal fragen' : 'Zufallsgenerator fragen';
  }

  randomPick.addEventListener('click', pickRandom);

  randomHide.addEventListener('click', () => {
    pickedNumber = null;
    renderRandom();
    randomPick.focus({ preventScroll: true }); // the tapped button disappears
  });

  function renderNamesMissing() {
    namesMissing.hidden = revealed;
    lineups.hidden = !revealed;
    namesMissingHint.textContent = 'Noch ' + missingNames() + ' Namen eintragen, dann erscheinen die Aufstellungen.';
  }

  function render() {
    fillExamples.hidden = hasNames(); // never overwrite entered names
    renderNamesMissing();
    renderSides();
    renderReordering();
    renderFixedPairs();
    renderResults();
    renderRandom();
  }

  // ---------- Events ----------

  inputs.forEach((input, i) => {
    input.value = names[i];
    input.addEventListener('input', () => {
      names[i] = input.value;
      if (missingNames() === 0) revealed = true;
      saveAll();
      render();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (inputs[i + 1]) inputs[i + 1].focus();
      else input.blur();
    });
  });

  const help = document.getElementById('help');
  const helpToggle = document.getElementById('help-toggle');

  function showHelp(visible) {
    help.hidden = !visible;
    helpToggle.setAttribute('aria-expanded', String(visible));
  }

  helpToggle.addEventListener('click', () => showHelp(help.hidden));

  fillExamples.addEventListener('click', () => {
    names = EXAMPLE_NAMES.slice();
    revealed = true;
    inputs.forEach((input, i) => { input.value = names[i]; });
    saveAll();
    render();
    showHelp(false);
    helpToggle.focus(); // the tapped button disappears
  });

  document.getElementById('skip-names').addEventListener('click', () => {
    revealed = true;
    saveAll();
    render();
    // The tapped button disappears: move focus to what has just appeared.
    document.getElementById('fixed-pairs-title').focus({ preventScroll: true });
  });

  document.getElementById('clear-all').addEventListener('click', () => {
    const hasInput = hasNames() || hasSides() || fixedPairs.length > 0;
    if (hasInput && !confirm('Alle Namen, Seiten und festen Paare löschen?')) return;
    names = RANKS.map(() => '');
    sides = RANKS.map(() => null);
    fixedPairs = [];
    selectedRank = null;
    pickedNumber = null;
    reordering = false;
    revealed = false;
    inputs.forEach((input) => { input.value = ''; });
    saveAll();
    render();
  });

  render();
})();
