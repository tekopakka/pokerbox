const { Deck, Player, Table } = require('../src/game');

test('deck has 52 cards', () => {
  const deck = new Deck();
  expect(deck.cards.length).toBe(52);
});

test('deck shuffles', () => {
  const deck = new Deck();
  const original = [...deck.cards];
  deck.shuffle();
  expect(deck.cards).not.toEqual(original);
});

test('deck deals card', () => {
  const deck = new Deck();
  const card = deck.deal();
  expect(card).toBeDefined();
  expect(deck.cards.length).toBe(51);
});

test('player initialization', () => {
  const player = new Player('id1', 'Alice');
  expect(player.name).toBe('Alice');
  expect(player.chips).toBe(1000);
  expect(player.folded).toBe(false);
  expect(player.activeInHand).toBe(true); // default
});

test('table adds player', () => {
  const table = new Table();
  const player = new Player('id1', 'Alice');
  table.addPlayer(player);
  expect(table.players.length).toBe(1);
  expect(table.players[0].name).toBe('Alice');
});

test('table startGame sets activeInHand', () => {
  const table = new Table();
  const player1 = new Player('id1', 'Alice');
  const player2 = new Player('id2', 'Bob');
  table.addPlayer(player1);
  table.addPlayer(player2);
  table.startGame();
  expect(player1.activeInHand).toBe(true);
  expect(player2.activeInHand).toBe(true);
});

test('table addPlayer mid-hand sets inactive', () => {
  const table = new Table();
  const player1 = new Player('id1', 'Alice');
  table.addPlayer(player1);
  table.startGame();
  const player2 = new Player('id2', 'Bob');
  player2.activeInHand = false; // mid-hand
  table.addPlayer(player2);
  expect(player1.activeInHand).toBe(true);
  expect(player2.activeInHand).toBe(false);
});