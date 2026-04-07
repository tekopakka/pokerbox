class Deck {
  constructor() {
    this.suits = ['♠', '♥', '♦', '♣'];
    this.ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    this.cards = [];
    for (let suit of this.suits) {
      for (let rank of this.ranks) {
        this.cards.push(rank + suit);
      }
    }
  }

  shuffle() {
    for (let i = this.cards.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
    }
  }

  deal() {
    return this.cards.pop();
  }
}

class Player {
  constructor(id, name) {
    this.id = id;
    this.name = name;
    this.cards = [];
    this.revealedCards = 0;
    this.chips = 1000;
    this.bet = 0;
    this.folded = false;
    this.allIn = false;
    this.hasActed = false;
    this.activeInHand = false;
  }
}

class Table {
  constructor() {
    this.players = [];
    this.deck = new Deck();
    this.communityCards = [];
    this.pot = 0;
    this.currentBet = 0;
    this.dealer = 0;
    this.currentPlayerIndex = 0;
    this.phase = 'waiting'; // waiting, preflop, flop, turn, river
    this.smallBlind = 10;
    this.bigBlind = 20;
    this.nextHandCountdown = 0;
    this.lastWinner = null;
    this.lastWinningHand = null;
    this.showCards = false;
  }

  addPlayer(player) {
    this.players.push(player);
  }

  startGame() {
    this.players = this.players.filter(p => p.chips > 0);
    if (this.players.length < 2) return;

    this.phase = 'dealing';
    this.deck = new Deck();
    this.deck.shuffle();
    this.communityCards = [];
    this.pot = 0;
    this.currentBet = this.bigBlind;
    this.lastWinner = null;
    this.lastWinningHand = null;
    this.nextHandCountdown = 0;
    this.showCards = false;

    this.dealer = this.dealer % this.players.length;

    for (let player of this.players) {
      player.cards = [this.deck.deal(), this.deck.deal()];
      player.revealedCards = 0;
      player.folded = false;
      player.allIn = false;
      player.hasActed = false;
      player.bet = 0;
      player.activeInHand = true;
    }

    let sbIndex = (this.dealer + 1) % this.players.length;
    let bbIndex = (this.dealer + 2) % this.players.length;
    let smallBlindPaid = Math.min(this.smallBlind, this.players[sbIndex].chips);
    let bigBlindPaid = Math.min(this.bigBlind, this.players[bbIndex].chips);

    this.players[sbIndex].bet = smallBlindPaid;
    this.players[sbIndex].chips -= smallBlindPaid;
    if (this.players[sbIndex].chips === 0) this.players[sbIndex].allIn = true;

    this.players[bbIndex].bet = bigBlindPaid;
    this.players[bbIndex].chips -= bigBlindPaid;
    if (this.players[bbIndex].chips === 0) this.players[bbIndex].allIn = true;

    this.pot = smallBlindPaid + bigBlindPaid;
    this.currentPlayerIndex = (this.dealer + 3) % this.players.length;
    // Ensure currentPlayerIndex is on an active player
    while (this.players[this.currentPlayerIndex].folded || this.players[this.currentPlayerIndex].allIn || !this.players[this.currentPlayerIndex].activeInHand) {
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    }
    this.dealer = (this.dealer + 1) % this.players.length;

    if (this.players.filter(p => !p.folded && !p.allIn && p.activeInHand).length === 0) {
      this.nextPhase();
    }
  }

  restartGame() {
    for (let player of this.players) {
      player.chips = 1000;
      player.cards = [];
      player.revealedCards = 0;
      player.bet = 0;
      player.folded = false;
      player.allIn = false;
      player.hasActed = false;
      player.activeInHand = true;
    }
    this.deck = new Deck();
    this.communityCards = [];
    this.pot = 0;
    this.currentBet = 0;
    this.dealer = 0;
    this.currentPlayerIndex = 0;
    this.phase = 'waiting';
    this.lastWinner = null;
    this.lastWinningHand = null;
    this.nextHandCountdown = 0;
    this.showCards = false;
  }

  getCurrentPlayerId() {
    if (this.phase === 'waiting') return null;
    return this.players[this.currentPlayerIndex]?.id || null;
  }

  getActions(playerId) {
    if (this.phase === 'waiting' || this.phase === 'dealing') return [];
    let player = this.players.find(p => p.id === playerId);
    if (!player || player.folded || player.allIn || !player.activeInHand) return [];
    if (playerId !== this.getCurrentPlayerId()) return [];
    let actions = [];
    if (player.bet < this.currentBet) {
      actions.push('fold');
      actions.push('call');
      if (player.chips >= this.currentBet - player.bet + this.currentBet) {
        actions.push('raise');
      }
    } else {
      actions.push('check');
      if (this.currentBet === 0 && player.chips > 0) {
        actions.push('bet');
      }
      if (this.currentBet > 0 && player.chips >= this.currentBet) {
        actions.push('raise');
      }
    }
    return actions;
  }

  handleAction(playerId, action) {
    let player = this.players.find(p => p.id === playerId);
    if (!player || player.folded || player.allIn) return;

    if (action.action === 'fold') {
      player.folded = true;
    } else if (action.action === 'call') {
      let amount = Math.min(this.currentBet - player.bet, player.chips);
      player.bet += amount;
      player.chips -= amount;
      this.pot += amount;
      if (player.chips === 0) player.allIn = true;
    } else if (action.action === 'raise') {
      let callAmount = Math.max(0, this.currentBet - player.bet);
      let raiseAmount = action.amount || this.currentBet;
      let totalAmount = callAmount + raiseAmount;
      let amount = Math.min(totalAmount, player.chips);
      if (amount > 0) {
        let actualRaise = Math.max(0, amount - callAmount);
        this.currentBet += actualRaise;
        player.bet += amount;
        player.chips -= amount;
        this.pot += amount;
        if (player.chips === 0) player.allIn = true;
      }
    } else if (action.action === 'check') {
      // do nothing
    } else if (action.action === 'bet') {
      let amount = Math.min(action.amount, player.chips);
      if (amount > 0) {
        this.currentBet = amount;
        player.bet = amount;
        player.chips -= amount;
        this.pot += amount;
        if (player.chips === 0) player.allIn = true;
      }
    }

    player.hasActed = true;
    this.nextPlayer();
  }

  nextPlayer() {
    const remainingPlayers = this.players.filter(p => !p.folded);
    if (remainingPlayers.length <= 1) {
      this.concludeHand();
      return;
    }

    const availablePlayers = this.players.filter(p => !p.folded && !p.allIn && p.activeInHand);
    if (availablePlayers.length === 0) {
      this.nextPhase();
      return;
    }

    const activePlayers = availablePlayers;
    const allActed = activePlayers.every(p => p.hasActed);
    const allBetsEqual = activePlayers.every(p => p.bet === this.currentBet);
    if (allActed && allBetsEqual) {
      this.nextPhase();
      return;
    }

    do {
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    } while (this.players[this.currentPlayerIndex].folded || this.players[this.currentPlayerIndex].allIn || !this.players[this.currentPlayerIndex].activeInHand);
  }

  nextPhase() {
    if (this.phase === 'preflop') {
      this.phase = 'flop';
      this.communityCards = [this.deck.deal(), this.deck.deal(), this.deck.deal()];
    } else if (this.phase === 'flop') {
      this.phase = 'turn';
      this.communityCards.push(this.deck.deal());
    } else if (this.phase === 'turn') {
      this.phase = 'river';
      this.communityCards.push(this.deck.deal());
    } else if (this.phase === 'river') {
      this.concludeHand();
      return;
    }

    for (let player of this.players) {
      player.hasActed = false;
      player.bet = 0;
    }
    this.currentBet = 0;
    this.currentPlayerIndex = (this.dealer + 1) % this.players.length;
    // Ensure currentPlayerIndex is on an active player
    while (this.players[this.currentPlayerIndex].folded || this.players[this.currentPlayerIndex].allIn || !this.players[this.currentPlayerIndex].activeInHand) {
      this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    }

    if (this.players.filter(p => !p.folded && !p.allIn && p.activeInHand).length === 0) {
      this.nextPhase();
    }
  }

  concludeHand() {
    this.showCards = true;
    const contenders = this.players.filter(p => !p.folded);
    if (contenders.length === 0) {
      this.phase = 'waiting';
      return;
    }

    // If only one player remains, they win by default
    if (contenders.length === 1) {
      this.showCards = false;
      const winner = contenders[0];
      winner.chips += this.pot;
      this.lastWinner = winner.name;
      this.lastWinningHand = 'Opponents Folded';
      console.log(`${winner.name} wins by fold. Pot: ${this.pot}`);
      this.pot = 0;
      this.currentBet = 0;
      this.phase = 'waiting';
      this.nextHandCountdown = this.players.filter(p => p.chips > 0).length >= 2 ? 10 : 0;

      for (let player of this.players) {
        player.bet = 0;
        player.allIn = false;
        player.hasActed = false;
        if (player === winner) {
          player.revealedCards = 2;
        }
      }

      this.players = this.players.filter(p => p.chips > 0);
      if (this.players.length === 0) {
        this.currentPlayerIndex = 0;
        return;
      }

      this.dealer = this.dealer % this.players.length;
      this.currentPlayerIndex = (this.dealer + 1) % this.players.length;
      return;
    }

    let bestHand = null;
    const handEvals = [];

    for (let player of contenders) {
      const playerBest = this.evaluateBestHand(player.cards.concat(this.communityCards));
      handEvals.push({ player, hand: playerBest });
      console.log(`${player.name}: ${playerBest.name} ${playerBest.tieBreaker}`);
      if (!bestHand || this.compareHands(playerBest, bestHand) > 0) {
        bestHand = playerBest;
      }
    }

    // Calculate side pots
    const allInAmounts = [...new Set(contenders.filter(p => p.allIn).map(p => p.bet))].sort((a, b) => a - b);
    const maxBet = Math.max(...contenders.map(p => p.bet));
    const betLevels = [0, ...allInAmounts, maxBet];
    const pots = [];
    for (let i = 0; i < betLevels.length - 1; i++) {
      const levelAmount = betLevels[i + 1] - betLevels[i];
      const eligible = contenders.filter(p => p.bet >= betLevels[i + 1]);
      const amount = levelAmount * eligible.length;
      pots.push({ amount, eligible });
    }

    console.log(`Pots: ${pots.map(p => p.amount).join(', ')}`);

    // Distribute each pot
    for (let pot of pots) {
      if (pot.eligible.length === 0) continue;
      let potBestHand = null;
      for (let player of pot.eligible) {
        const playerBest = this.evaluateBestHand(player.cards.concat(this.communityCards));
        if (!potBestHand || this.compareHands(playerBest, potBestHand) > 0) {
          potBestHand = playerBest;
        }
      }
      const potWinners = pot.eligible.filter(p => this.compareHands(this.evaluateBestHand(p.cards.concat(this.communityCards)), potBestHand) === 0);
      const split = Math.floor(pot.amount / potWinners.length);
      const remainder = pot.amount % potWinners.length;
      potWinners.forEach((winner, idx) => {
        winner.chips += split + (idx === 0 ? remainder : 0);
      });
      console.log(`Pot ${pot.amount}: ${potWinners.map(w => w.name).join(', ')} with ${potBestHand.name}`);
    }

    const mainPotWinners = pots[pots.length - 1].eligible.filter(p => this.compareHands(this.evaluateBestHand(p.cards.concat(this.communityCards)), bestHand) === 0);
    this.lastWinner = mainPotWinners.length === 1 ? mainPotWinners[0].name : mainPotWinners.map(w => w.name).join(' & ');
    this.lastWinningHand = bestHand.name;
    this.pot = 0;
    this.currentBet = 0;
    this.phase = 'waiting';
    this.nextHandCountdown = this.players.filter(p => p.chips > 0).length >= 2 ? 10 : 0;

    for (let player of this.players) {
      player.bet = 0;
      player.allIn = false;
      player.hasActed = false;
      if (!player.folded) {
        player.revealedCards = 2;
      }
    }

    this.players = this.players.filter(p => p.chips > 0);
    if (this.players.length === 0) {
      this.currentPlayerIndex = 0;
      return;
    }

    this.dealer = this.dealer % this.players.length;
    this.currentPlayerIndex = (this.dealer + 1) % this.players.length;
  }

  evaluateBestHand(cards) {
    const combinations = [];
    for (let i = 0; i < cards.length - 4; i++) {
      for (let j = i + 1; j < cards.length - 3; j++) {
        for (let k = j + 1; k < cards.length - 2; k++) {
          for (let l = k + 1; l < cards.length - 1; l++) {
            for (let m = l + 1; m < cards.length; m++) {
              combinations.push([cards[i], cards[j], cards[k], cards[l], cards[m]]);
            }
          }
        }
      }
    }

    let best = null;
    for (let combo of combinations) {
      const rank = this.evaluateFiveCardHand(combo);
      if (!best || this.compareHands(rank, best) > 0) {
        best = rank;
      }
    }
    return best;
  }

  evaluateFiveCardHand(hand) {
    const values = hand.map(card => this.cardValue(card)).sort((a, b) => b - a);
    const suits = hand.map(card => card.slice(-1));
    const counts = values.reduce((acc, value) => {
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});

    const uniqueValues = [...new Set(values)];
    let isFlush = suits.every(s => s === suits[0]);
    let isStraight = false;
    let straightHigh = 0;

    for (let i = 0; i <= uniqueValues.length - 5; i++) {
      let slice = uniqueValues.slice(i, i + 5);
      if (slice[0] - slice[4] === 4) {
        isStraight = true;
        straightHigh = slice[0];
        break;
      }
    }

    // Ace-low wheel straight
    if (!isStraight && uniqueValues.includes(14)) {
      const wheel = [5, 4, 3, 2, 14];
      if (wheel.every(v => uniqueValues.includes(v))) {
        isStraight = true;
        straightHigh = 5;
      }
    }

    const groups = Object.entries(counts)
      .map(([value, count]) => ({ value: Number(value), count }))
      .sort((a, b) => b.count === a.count ? b.value - a.value : b.count - a.count);

    const rankValues = values.slice();
    let handRank = 1;
    let rankName = 'High Card';
    let tieBreaker = [];

    if (isStraight && isFlush) {
      handRank = 9;
      rankName = 'Straight Flush';
      tieBreaker = [straightHigh];
    } else if (groups[0].count === 4) {
      handRank = 8;
      rankName = 'Four of a Kind';
      const kicker = values.filter(v => v !== groups[0].value)[0];
      tieBreaker = [groups[0].value, kicker];
    } else if (groups[0].count === 3 && groups[1] && groups[1].count === 2) {
      handRank = 7;
      rankName = 'Full House';
      tieBreaker = [groups[0].value, groups[1].value];
    } else if (isFlush) {
      handRank = 6;
      rankName = 'Flush';
      tieBreaker = rankValues;
    } else if (isStraight) {
      handRank = 5;
      rankName = 'Straight';
      tieBreaker = [straightHigh];
    } else if (groups[0].count === 3) {
      handRank = 4;
      rankName = 'Three of a Kind';
      tieBreaker = [groups[0].value, ...values.filter(v => v !== groups[0].value)];
    } else if (groups[0].count === 2 && groups[1] && groups[1].count === 2) {
      handRank = 3;
      rankName = 'Two Pair';
      const pairValues = [groups[0].value, groups[1].value].sort((a, b) => b - a);
      const kicker = values.filter(v => v !== pairValues[0] && v !== pairValues[1])[0];
      tieBreaker = [...pairValues, kicker];
    } else if (groups[0].count === 2) {
      handRank = 2;
      rankName = 'Pair';
      tieBreaker = [groups[0].value, ...values.filter(v => v !== groups[0].value)];
    } else {
      handRank = 1;
      rankName = 'High Card';
      tieBreaker = rankValues;
    }

    return { name: rankName, rank: handRank, tieBreaker };
  }

  compareHands(a, b) {
    if (!b) return 1;
    if (a.rank !== b.rank) return a.rank - b.rank;
    for (let i = 0; i < Math.max(a.tieBreaker.length, b.tieBreaker.length); i++) {
      const aVal = a.tieBreaker[i] || 0;
      const bVal = b.tieBreaker[i] || 0;
      if (aVal !== bVal) return aVal - bVal;
    }
    return 0;
  }

  cardValue(card) {
    const rank = card.slice(0, -1);
    const order = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    return order.indexOf(rank) + 2;
  }

  getState() {
    return {
      players: this.players.map(p => ({
        name: p.name,
        chips: p.chips,
        bet: p.bet,
        folded: p.folded,
        allIn: p.allIn,
        activeInHand: p.activeInHand,
        cards: (this.phase === 'waiting' && this.showCards && !p.folded) ? p.cards : []
      })),
      communityCards: this.communityCards,
      pot: this.pot,
      phase: this.phase,
      currentPlayer: this.players[this.currentPlayerIndex]?.name || null,
      currentPlayerIndex: this.currentPlayerIndex,
      dealerIndex: this.dealer,
      sbIndex: (this.dealer + 1) % this.players.length,
      bbIndex: (this.dealer + 2) % this.players.length,
      lastWinner: this.lastWinner,
      lastWinningHand: this.lastWinningHand,
      nextHandCountdown: this.nextHandCountdown
    };
  }

  getHandDescription(playerId) {
    const player = this.players.find(p => p.id === playerId);
    if (!player || player.cards.length === 0) return null;
    const best = this.evaluateBestHand(player.cards.concat(this.communityCards));
    return best ? best.name : null;
  }
}

module.exports = { Table, Player, Deck };