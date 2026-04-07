const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const { Table, Player } = require('./game');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

let table = new Table();
let hostSocket = null;
let playerSockets = {};
let socketToPlayerId = {};
let countdownInterval = null;

function generatePlayerId() {
  return 'player-' + Math.random().toString(36).slice(2, 10);
}

function broadcastTableState() {
  if (hostSocket) hostSocket.emit('tableUpdate', table.getState());
}

function emitPlayerUpdate(id) {
  let player = table.players.find(p => p.id === id);
  if (!player || !playerSockets[id]) return;
  const callAmount = Math.max(0, (table.currentBet || 0) - (player.bet || 0));
  playerSockets[id].emit('playerUpdate', {
    cards: player.cards.slice(0, player.revealedCards),
    actions: table.getActions(id),
    chips: player.chips,
    isTurn: table.getCurrentPlayerId() === id,
    handDescription: table.getHandDescription(id),
    callAmount: callAmount,
    lastWinner: table.lastWinner,
    lastWinningHand: table.lastWinningHand,
    playerName: player.name,
    activeInHand: player.activeInHand,
    communityCards: table.communityCards,
    phase: table.phase
  });
}

function emitAllPlayerUpdates() {
  for (let id in playerSockets) {
    emitPlayerUpdate(id);
  }
}

function clearCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  table.nextHandCountdown = 0;
}

function startNextHandCountdown() {
  clearCountdown();
  if (table.players.filter(p => p.chips > 0).length < 2) {
    broadcastTableState();
    return;
  }
  table.nextHandCountdown = 10;
  broadcastTableState();
  countdownInterval = setInterval(() => {
    table.nextHandCountdown -= 1;
    if (table.nextHandCountdown <= 0) {
      clearCountdown();
      table.startGame();
      broadcastTableState();
      scheduleDealSequence();
    } else {
      broadcastTableState();
    }
  }, 1000);
}

function scheduleDealSequence() {
  const players = table.players;
  if (players.length === 0) return;
  const order = [];
  const startIndex = (table.dealer + 1) % players.length;
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < players.length; i++) {
      const index = (startIndex + i) % players.length;
      order.push(index);
    }
  }

  let delay = 0;
  order.forEach((playerIndex, idx) => {
    delay += 600;
    setTimeout(() => {
      const player = players[playerIndex];
      if (!player) return;
      player.revealedCards = Math.min(player.revealedCards + 1, player.cards.length);
      emitPlayerUpdate(player.id);
      if (hostSocket) {
        hostSocket.emit('dealCardMotion', { seatIndex: playerIndex });
      }
      if (idx === order.length - 1) {
        table.phase = 'preflop';
        broadcastTableState();
        emitAllPlayerUpdates();
      }
    }, delay);
  });
}

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('joinHost', () => {
    hostSocket = socket;
    socket.emit('tableUpdate', table.getState());
  });

  socket.on('joinPlayer', (data) => {
    const playerId = data.playerId || generatePlayerId();
    const name = data.name || 'Player';
    const existingPlayer = table.players.find(p => p.id === playerId);

    if (existingPlayer) {
      existingPlayer.name = name;
      const oldSocket = playerSockets[playerId];
      if (oldSocket && oldSocket.id && oldSocket.id !== socket.id) {
        delete socketToPlayerId[oldSocket.id];
      }
      playerSockets[playerId] = socket;
      socketToPlayerId[socket.id] = playerId;
      emitPlayerUpdate(playerId);
      broadcastTableState();
      return;
    }

    if (data.code === 'ABCD' && table.players.length < 8) {
      let player = new Player(playerId, name);
      player.activeInHand = table.phase === 'waiting';
      table.addPlayer(player);
      playerSockets[playerId] = socket;
      socketToPlayerId[socket.id] = playerId;
      emitPlayerUpdate(playerId);
      broadcastTableState();
    } else {
      socket.emit('joinError', 'Invalid code or table full');
    }
  });

  socket.on('action', (data) => {
    const playerId = socketToPlayerId[socket.id];
    if (playerId) {
      table.handleAction(playerId, data);
      // Emit action to host for popup
      if (hostSocket) {
        const player = table.players.find(p => p.id === playerId);
        if (player) {
          hostSocket.emit('playerAction', { playerId, action: data.action, amount: data.amount, playerName: player.name });
        }
      }
    }
    emitAllPlayerUpdates();
    broadcastTableState();

    if (table.phase === 'waiting' && table.nextHandCountdown > 0) {
      startNextHandCountdown();
    }
  });

  socket.on('startGame', () => {
    if (socket === hostSocket && table.players.length >= 2) {
      clearCountdown();
      table.startGame();
      broadcastTableState();
      emitAllPlayerUpdates();
      scheduleDealSequence();
    }
  });

  socket.on('restartGame', () => {
    if (socket === hostSocket) {
      clearCountdown();
      table.restartGame();
      broadcastTableState();
      emitAllPlayerUpdates();
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    const playerId = socketToPlayerId[socket.id];
    if (playerId) {
      delete playerSockets[playerId];
      delete socketToPlayerId[socket.id];
    }
    if (hostSocket) hostSocket.emit('tableUpdate', table.getState());
  });
});

app.use(express.static('public'));

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});