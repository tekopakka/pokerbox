const socket = io();
let hideCards = false;
let latestPlayerData = null;

const storedPlayerId = localStorage.getItem('pokerPlayerId');
const storedPlayerName = localStorage.getItem('pokerPlayerName');

function generatePlayerId() {
  return 'player-' + Math.random().toString(36).slice(2, 10);
}

function renderCardWithColor(cardString) {
  const suit = cardString.slice(-1);
  const rank = cardString.slice(0, -1);
  const isRed = suit === '♥' || suit === '♦';
  return '<span style="color: ' + (isRed ? '#e74c3c' : '#000') + '">' + rank + suit + '</span>';
}

function showActionPopup(actionText) {
  const popup = document.createElement('div');
  popup.className = 'action-popup';
  popup.textContent = actionText;
  document.body.appendChild(popup);
  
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

const hideCheckbox = document.getElementById('hideCards');
hideCheckbox.addEventListener('change', () => {
  hideCards = hideCheckbox.checked;
  if (latestPlayerData) {
    renderPlayerState(latestPlayerData);
  }
});

document.getElementById('joinBtn').addEventListener('click', () => {
  const code = document.getElementById('code').value.toUpperCase();
  const name = document.getElementById('name').value.trim();
  if (code && name) {
    const playerId = localStorage.getItem('pokerPlayerId') || generatePlayerId();
    localStorage.setItem('pokerPlayerId', playerId);
    localStorage.setItem('pokerPlayerName', name);
    socket.emit('joinPlayer', { code, name, playerId });
  }
});

if (storedPlayerId && storedPlayerName) {
  document.getElementById('name').value = storedPlayerName;
  document.getElementById('code').value = 'ABCD';
  socket.emit('joinPlayer', { code: 'ABCD', name: storedPlayerName, playerId: storedPlayerId });
}

socket.on('joinError', (msg) => {
  document.getElementById('joinError').textContent = msg;
});

socket.on('playerUpdate', (data) => {
  latestPlayerData = data;
  document.getElementById('join').style.display = 'none';
  document.getElementById('game').style.display = 'block';
  renderPlayerState(data);
});

function renderPlayerState(data) {
  const cardsDiv = document.getElementById('cards');
  cardsDiv.innerHTML = '';
  const cardRow = document.createElement('div');
  cardRow.className = 'card-row';

  if (hideCards) {
    cardRow.innerHTML = '<div class="card-back"></div><div class="card-back"></div>';
    document.getElementById('handDescription').textContent = '';
  } else {
    data.cards.forEach(card => {
      const cardEl = document.createElement('div');
      cardEl.className = 'card';
      cardEl.innerHTML = renderCardWithColor(card);
      cardRow.appendChild(cardEl);
    });
    document.getElementById('handDescription').textContent = data.handDescription ? `Hand: ${data.handDescription}` : '';
    const winnerAnnouncement = document.getElementById('winner-announcement');
    if (data.lastWinner === data.playerName) {
      winnerAnnouncement.textContent = 'You won!';
    } else if (data.lastWinner) {
      winnerAnnouncement.textContent = `${data.lastWinner} won with ${data.lastWinningHand}`;
    } else {
      winnerAnnouncement.textContent = '';
    }
  }

  cardsDiv.appendChild(cardRow);

  // Render community cards
  const communityDiv = document.getElementById('community-cards');
  const communitySlots = communityDiv.querySelectorAll('.community-card');
  
  communitySlots.forEach((slot, index) => {
    if (data.communityCards && index < data.communityCards.length && data.phase !== 'preflop') {
      slot.innerHTML = renderCardWithColor(data.communityCards[index]);
      slot.classList.remove('empty-slot');
    } else {
      slot.innerHTML = '';
      slot.classList.add('empty-slot');
    }
  });

  const communitySection = document.getElementById('community-cards-section');
  communitySection.style.display = data.phase !== 'preflop' ? 'block' : 'block';

  document.getElementById('chips').textContent = `Chips: ${data.chips}`;
  const actionsDiv = document.getElementById('actions');
  actionsDiv.innerHTML = '';
  if (!data.isTurn || data.actions.length === 0) {
    let waitingMsg = 'Waiting for your turn...';
    if (!data.activeInHand) {
      waitingMsg = 'Waiting for next hand...';
    }
    const waiting = document.createElement('div');
    waiting.textContent = waitingMsg;
    actionsDiv.appendChild(waiting);
    return;
  }

  data.actions.forEach(action => {
    const btn = document.createElement('button');
    
    if (action === 'call') {
      btn.textContent = `Call [${data.callAmount}]`;
    } else if (action === 'bet') {
      btn.textContent = 'Raise';
    } else {
      btn.textContent = action.charAt(0).toUpperCase() + action.slice(1);
    }

    if (action === 'raise' || action === 'bet') {
      const input = document.createElement('input');
      input.type = 'number';
      input.placeholder = 'Amount';
      input.min = '1';
      actionsDiv.appendChild(input);
      btn.addEventListener('click', () => {
        const amount = parseInt(input.value);
        if (amount > 0) {
          const actionText = action === 'raise' ? `Raise ${amount}` : `Raise ${amount}`;
          showActionPopup(actionText);
          socket.emit('action', { action, amount });
        }
      });
    } else {
      btn.addEventListener('click', () => {
        let actionText = action === 'call' ? `Call [${data.callAmount}]` : action.charAt(0).toUpperCase() + action.slice(1);
        showActionPopup(actionText);
        socket.emit('action', { action });
      });
    }
    actionsDiv.appendChild(btn);
  });

  if (data.isTurn && data.chips > 0) {
    const allInBtn = document.createElement('button');
    allInBtn.textContent = `All-In [${data.chips}]`;
    allInBtn.style.backgroundColor = '#c0392b';
    allInBtn.addEventListener('click', () => {
      showActionPopup(`All-In [${data.chips}]`);
      socket.emit('action', { action: 'raise', amount: data.chips });
    });
    actionsDiv.appendChild(allInBtn);
  }
}
