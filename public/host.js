const socket = io();
let previousCommunityCount = 0;

function renderCardWithColor(cardString) {
  const suit = cardString.slice(-1);
  const rank = cardString.slice(0, -1);
  const isRed = suit === '♥' || suit === '♦';
  return '<span style="color: ' + (isRed ? '#e74c3c' : '#000') + '">' + rank + suit + '</span>';
}

socket.emit('joinHost');

socket.on('tableUpdate', (state) => {
  document.getElementById('pot').textContent = state.pot;
  document.getElementById('currentPlayer').textContent = `Current Player: ${state.currentPlayer || 'None'}`;
  document.getElementById('next-hand-countdown').textContent = state.nextHandCountdown > 0 ? `Next hand in ${state.nextHandCountdown}s` : '';

  const community = document.getElementById('community');
  community.innerHTML = '';
  if (state.communityCards.length === 0) {
    community.textContent = 'None';
  } else {
    state.communityCards.forEach((card) => {
      const cardEl = document.createElement('div');
      cardEl.className = 'card community-card';
      if (state.phase === 'dealing') {
        cardEl.classList.add('back');
      }
      cardEl.innerHTML = renderCardWithColor(card);
      community.appendChild(cardEl);
    });
  }

  const seats = document.getElementById('player-seats');
  seats.innerHTML = '';
  const count = state.players.length;
  const radiusX = 48;
  const radiusY = 42;
  const startAngle = 90 + (count > 0 ? 180 / count : 0);

  state.players.forEach((player, index) => {
    const seat = document.createElement('div');
    seat.className = 'seat';
    const angle = (startAngle + (360 / count) * index) * (Math.PI / 180);
    const x = 50 + Math.cos(angle) * radiusX;
    const y = 50 - Math.sin(angle) * radiusY;
    seat.style.left = `${x}%`;
    seat.style.top = `${y}%`;
    seat.style.transform = 'translate(-50%, -50%)';

    if (state.currentPlayerIndex === index) {
      seat.classList.add('active');
    }

    const name = document.createElement('div');
    name.className = 'seat-name';
    name.textContent = player.name;
    const chips = document.createElement('div');
    chips.className = 'seat-chips';
    chips.textContent = `Chips: ${player.chips}`;
    const bet = document.createElement('div');
    bet.className = 'seat-bet';
    bet.textContent = `Bet: ${player.bet}`;
    const status = document.createElement('div');
    status.className = 'seat-status';
    status.textContent = player.folded ? 'Folded' : player.allIn ? 'All In' : !player.activeInHand ? 'Waiting' : 'In hand';
    if (state.sbIndex === index) {
      const sbFlag = document.createElement('div');
      sbFlag.className = 'seat-status blind-flag';
      sbFlag.textContent = 'Small Blind';
      seat.appendChild(sbFlag);
    } else if (state.bbIndex === index) {
      const bbFlag = document.createElement('div');
      bbFlag.className = 'seat-status blind-flag';
      bbFlag.textContent = 'Big Blind';
      seat.appendChild(bbFlag);
    }
    const cardRow = document.createElement('div');
    cardRow.className = 'seat-cards';
    if (!player.folded) {
      if (state.phase === 'waiting' && player.cards.length === 2) {
        player.cards.forEach(card => {
          const cardEl = document.createElement('div');
          cardEl.className = 'card';
          cardEl.innerHTML = renderCardWithColor(card);
          cardRow.appendChild(cardEl);
        });
      } else if (state.phase !== 'waiting') {
        cardRow.innerHTML = '<div class="card-back"></div><div class="card-back"></div>';
      }
    }
    seat.appendChild(name);
    seat.appendChild(chips);
    seat.appendChild(bet);
    seat.appendChild(status);
    seat.appendChild(cardRow);
    seats.appendChild(seat);
  });

  if (state.communityCards.length > previousCommunityCount) {
    for (let i = previousCommunityCount; i < state.communityCards.length; i++) {
      animateDealToCommunity(i);
    }
  }
  previousCommunityCount = state.communityCards.length;

  document.getElementById('winner-display').textContent = state.lastWinner ? `${state.lastWinner} won with ${state.lastWinningHand}` : '';
});

socket.on('playerAction', (data) => {
  const seats = document.querySelectorAll('.seat');
  seats.forEach((seat, index) => {
    const nameEl = seat.querySelector('.seat-name');
    if (nameEl && nameEl.textContent === data.playerName) {
      // Create popup
      const popup = document.createElement('div');
      popup.className = 'action-popup';
      let actionText = data.action.charAt(0).toUpperCase() + data.action.slice(1);
      if (data.amount) {
        actionText += ` ${data.amount}`;
      }
      popup.textContent = actionText;
      popup.style.opacity = '1';
      seat.appendChild(popup);
      
      // Force a reflow to ensure the element is rendered
      popup.offsetHeight;
      
      // After 2 seconds, start fading
      setTimeout(() => {
        popup.style.opacity = '0';
      }, 2000);
      
      // Remove after fade completes
      setTimeout(() => {
        if (popup.parentNode) {
          popup.parentNode.removeChild(popup);
        }
      }, 2500);
    }
  });
});

socket.on('dealCardMotion', (data) => {
  animateDealToSeat(data.seatIndex);
});

document.getElementById('start').addEventListener('click', () => {
  socket.emit('startGame');
});

document.getElementById('restart').addEventListener('click', () => {
  socket.emit('restartGame');
});

function animateDealToSeat(index) {
  const deck = document.getElementById('deck-stack');
  const seat = document.querySelectorAll('.seat')[index];
  if (!deck || !seat) return;

  const deckRect = deck.getBoundingClientRect();
  const targetRect = seat.getBoundingClientRect();
  const card = document.createElement('div');
  card.className = 'deal-card';
  card.style.left = `${deckRect.left}px`;
  card.style.top = `${deckRect.top}px`;
  document.body.appendChild(card);

  const dx = targetRect.left + targetRect.width / 2 - (deckRect.left + deckRect.width / 2);
  const dy = targetRect.top + targetRect.height / 2 - (deckRect.top + deckRect.height / 2);

  requestAnimationFrame(() => {
    card.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.random() * 20 - 10}deg)`;
  });

  setTimeout(() => {
    card.style.opacity = '0';
  }, 650);
  setTimeout(() => {
    card.remove();
  }, 950);
}

function animateDealToCommunity(index) {
  const deck = document.getElementById('deck-stack');
  const communityCards = document.querySelectorAll('#community .community-card');
  if (!deck || !communityCards[index]) return;

  const target = communityCards[index];
  const deckRect = deck.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const card = document.createElement('div');
  card.className = 'deal-card';
  card.style.left = `${deckRect.left}px`;
  card.style.top = `${deckRect.top}px`;
  document.body.appendChild(card);

  const dx = targetRect.left + targetRect.width / 2 - (deckRect.left + deckRect.width / 2);
  const dy = targetRect.top + targetRect.height / 2 - (deckRect.top + deckRect.height / 2);

  requestAnimationFrame(() => {
    card.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.random() * 20 - 10}deg)`;
  });

  setTimeout(() => {
    target.classList.remove('back');
    target.classList.add('flip');
    card.style.opacity = '0';
  }, 650);
  setTimeout(() => {
    card.remove();
  }, 950);
}
