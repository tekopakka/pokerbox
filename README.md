# Texas Hold'em Web App

This is a web app for playing Texas Hold'em poker. The host runs on a desktop device showing the table view, while players use mobile devices to see their cards and available actions.

## Features

- Support for up to 8 players per table
- Real-time multiplayer using WebSockets
- Host device displays table state (players, pot, community cards)
- Mobile player devices show personal cards and action buttons
- Players join by entering a 4-character code and nickname

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Start the server:
   ```
   npm start
   ```

3. On the host desktop device, open a browser and go to:
   ```
   http://localhost:3000/host.html
   ```

4. On each player's mobile device, open a browser and go to:
   ```
   http://localhost:3000/player.html
   ```

5. Players enter the join code "ABCD" (displayed on host) and their nickname to join.

6. Host clicks "Start Game" to begin.

## Game Rules

- Basic Texas Hold'em implementation with preflop, flop, turn, and river phases
- Small blind: 10 chips, Big blind: 20 chips
- Each player starts with 1000 chips
- Game ends after river phase (showdown not fully implemented - winner is not determined)

## Project Structure

- `src/`: Source code
  - `server.js`: Main server file
  - `game.js`: Game logic (Deck, Player, Table classes)
- `public/`: Static web files
  - `host.html`: Host interface
  - `player.html`: Player interface
  - `style.css`: Styles
  - `host.js`: Host client script
  - `player.js`: Player client script
- `assets/`: Static assets (empty for now)
- `tests/`: Test files
  - `game.test.js`: Unit tests for game logic

## Running Tests

```
npm test
```