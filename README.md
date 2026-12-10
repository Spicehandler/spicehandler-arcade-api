# spicehandler-arcade-api

The backend for the Arcade's Battleship game: a Hono API running on Node, backed by MongoDB Atlas. It handles accounts and sessions, and it is the source of truth for every game: ship placement, turns, hits and misses, and who won.

Game rules come from the shared package [`@spicehandler/arcade-core`](https://www.npmjs.com/package/@spicehandler/arcade-core) (`createRandomBoard`, `isValidShot`, `updateBoard`, `isGameComplete`).

## Running locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file in the project root (it is gitignored):
   ```
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/
   ```
3. Start the dev server (reloads on save, and loads `.env`):
   ```bash
   npm run dev
   ```
   The API listens on `http://localhost:3000`, or on `PORT` if it is set.

In production (Render), `npm start` runs `node server.js`, with `MONGODB_URI` set in Render's environment settings.

## Authentication

Log in to receive a session token, then send it on every authenticated request:

```
Authorization: Bearer <token>
```

Sessions are stored in the `sessions` collection. Logging out deletes the session, so the token stops working immediately. Passwords are hashed with bcrypt before they are stored.

## Conventions

- Request and response bodies are JSON.
- Errors always have the shape `{ "error": "message" }`.
- A body that is not valid JSON returns `400`.
- Any unexpected server error returns `500` with `{ "error": "Something went wrong" }`.

## Boards

Boards are 10×10 and indexed row first: `board[y][x]`, where `x` is the column and `y` is the row (both 0–9). Each cell looks like:

```json
{ "ship": "cruiser", "shot": false }
```

- `ship` is the ship's name, or `null` for water.
- A shot cell with a ship is a **hit**; a shot cell without one is a **miss**.

Each board holds five ships: carrier (5), battleship (4), cruiser (3), submarine (3), and destroyer (2).

## Endpoints

### Auth

#### `POST /api/auth/signup`
Create an account.

Body: `{ "email": "a@example.com", "password": "password123" }`

| Status | Meaning |
|---|---|
| 201 | Created. Returns `{ id, email }` |
| 400 | Invalid JSON, invalid email, or password shorter than 8 characters |
| 409 | An account with that email already exists |

Emails are trimmed and lowercased, and are unique at the database level.

#### `POST /api/auth/login`
Log in and start a session.

Body: `{ "email": "a@example.com", "password": "password123" }`

| Status | Meaning |
|---|---|
| 200 | Returns `{ token, user: { id, email } }` |
| 400 | Invalid JSON, invalid email, or missing password |
| 401 | Invalid email or password (the same message for both, so the endpoint doesn't reveal which emails exist) |

#### `GET /api/auth/me`
Return the logged-in user. Requires a token.

| Status | Meaning |
|---|---|
| 200 | Returns `{ id, email }` |
| 401 | No token, or the token doesn't match a session |

#### `POST /api/auth/logout`
End the current session. Requires a token.

| Status | Meaning |
|---|---|
| 200 | Returns `{ message: "Logged out" }` |
| 401 | No token |

### Games

#### `GET /api/games`
List games waiting for a second player (excluding your own) and the games you are playing in. Requires a token.

| Status | Meaning |
|---|---|
| 200 | Returns `{ openGames, myGames }` |
| 401 | Not logged in |

Each entry is a summary with no boards: `{ id, status, playerCount }`.

#### `POST /api/games`
Create a game. The server places both fleets randomly, and the creator becomes player 1. Requires a token.

| Status | Meaning |
|---|---|
| 201 | Returns `{ id }` |
| 401 | Not logged in |

#### `GET /api/games/:id`
Return one game.

- **For a player in the game**, the response is their view, with the opponent's ships hidden:
  ```json
  { "id", "status", "yourTurn", "winner", "myBoard", "opponentBoard" }
  ```
  In `opponentBoard`, `ship` is `null` on every cell that hasn't been shot, so the opponent's fleet never reaches the browser. Once the game is finished, the full opponent board is revealed.
- **For anyone else viewing a finished game** (including logged-out visitors), the response is a public view with both boards: `{ id, status, winner, boards }`.

| Status | Meaning |
|---|---|
| 200 | The game, in one of the views above |
| 401 | Game not finished, and no one is logged in |
| 403 | Game not finished, and you aren't a player in it |
| 404 | No game with that id |

#### `POST /api/games/:id/players`
Join a waiting game as the second player. Requires a token.

| Status | Meaning |
|---|---|
| 201 | Joined. Returns your player view; the game is now `active` |
| 401 | Not logged in |
| 404 | No game with that id |
| 409 | The game isn't waiting for a player, or you are already in it |

`201` is used because joining adds a new player to the game.

#### `POST /api/games/:id/shots`
Fire at a square on the opponent's board. Requires a token.

Body: `{ "x": 3, "y": 7 }` (integers 0–9; `x` is the column, `y` is the row)

| Status | Meaning |
|---|---|
| 201 | Shot recorded. Returns your updated player view |
| 400 | Invalid JSON, a square off the board, or a square already fired at |
| 401 | Not logged in |
| 403 | You aren't a player in this game |
| 404 | No game with that id |
| 409 | The game isn't active, or it isn't your turn |

After a shot, the server checks whether the opponent's fleet is fully sunk. If it is, the game becomes `finished` and the shooter is recorded as the `winner`; otherwise, the turn passes to the opponent. `201` is used because each shot creates a new record on the board.

## Game lifecycle

| Status | Meaning |
|---|---|
| `waiting` | Created, waiting for a second player |
| `active` | Two players; `turn` tracks whose turn it is |
| `finished` | One fleet has been sunk; `winner` holds the winner's user id |

## Data

| Collection | Contents |
|---|---|
| `users` | `email` (unique index) and `passwordHash` |
| `sessions` | `_id` (the token), `userId`, `createdAt` |
| `games` | `players`, `boards`, `status`, `turn`, `winner`, `createdAt` |

## Project structure

```
server.js          app setup, request logging, error handler, server start
db.js              MongoDB connection
routes/auth.js     signup, login, me, logout
routes/games.js    game endpoints
lib/auth.js        reading the token and current user
lib/games.js       game helpers: finding games, player views, hiding ships
lib/http.js        safe JSON body parsing
lib/security.js    password hashing helpers
scripts/           test utilities (not used by the app)
```
