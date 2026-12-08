import { Hono } from 'hono';
import { db } from '../db.js';
import { getCurrentUser } from '../lib/auth.js';
import { updateBoard, isValidShot, isGameComplete } from '@spicehandler/arcade-core';
import { findGame, isPlayer, playerView, createGame, gameSummary, playerIndex } from '../lib/games.js';
import { readJson } from '../lib/http.js';

const app = new Hono();

app.post('/', async function (c) {

    const user = await getCurrentUser(c);
    if (!user) {
        return c.json({ error: 'Not logged in' }, 401);
    }
    const result = await db.collection('games').insertOne(createGame(user._id));
    return c.json({ id: result.insertedId }, 201);
});

app.get('/:id', async function (c) {
    const id = c.req.param('id');
    const game = await findGame(id);
    if (!game) {
        return c.json({error: 'No game found'}, 404);
    }
    const user = await getCurrentUser(c);
    const isPlayerInGame = isPlayer(game, user);
    if (game.status !== 'finished') {
        if (!user) {
            return c.json({error: 'Not logged in'}, 401);
        }
        if (!isPlayerInGame) {
            return c.json({error: 'Not your game'}, 403);
        }
    }
    if (!isPlayerInGame) {
        return c.json({
            id:game._id,
            status: game.status,
            winner: game.winner,
            boards: game.boards,
        }, 200);

    }
    return c.json(playerView(game, user), 200);
});

app.get('/', async function(c) {
    const user = await getCurrentUser(c)
    if (!user) {
        return c.json({ error: "Not logged in"}, 401)
    }
    const openGames = await db.collection('games').find
        ({ status : 'waiting', players: { $ne: user._id}}).toArray();
    const myGames = await db.collection('games').find
        ({ players: user._id }).toArray();
    const openSummaries = openGames.map(gameSummary);
    const mySummaries = myGames.map(gameSummary);
    return c.json({ openGames: openSummaries, myGames: mySummaries }, 200);
});

app.post('/:id/players', async function(c) {
    const id = c.req.param('id');
    const game = await findGame(id);
    const user = await getCurrentUser(c);
    if (!game) {
        return c.json({ error: 'No game found' }, 404);
    }
    if (!user) {
        return c.json({ error: 'Not logged in' }, 401);
    }
    const isPlayerInGame = isPlayer(game, user);
    if (game.status !== 'waiting') {
        return c.json({ error: 'Game is not available to join' }, 409);
        }
    if (isPlayerInGame) {
        return c.json({ error: 'You are already in this game' }, 409);
    }
    await db.collection('games').updateOne(
        { _id: game._id },
        { $push: { players: user._id}, $set: {status: 'active' } }
    );
    const updatedGame = await findGame(game._id.toString());
    return c.json(playerView(updatedGame, user), 201);    
});

app.post('/:id/shots', async function(c) {
    const id = c.req.param('id');
    const game = await findGame(id);
    const user = await getCurrentUser(c);
    if (!game) {
        return c.json({ error: 'No game found' }, 404);
    }
    if (!user) {
        return c.json({ error: 'Not logged in' }, 401);
    }
    const isPlayerInGame = isPlayer(game, user);
    if (!isPlayerInGame) {
        return c.json({ error: 'You cannot play in this game' }, 403);
    }
    if (game.status !== 'active') {
        return c.json({ error: 'This game is not active' }, 409);
        }
    const myIndex = playerIndex(game, user);
    const opponentIndex = 1 - myIndex;
    if (game.turn !== myIndex) {
        return c.json({ error: 'Not your turn'}, 409);
    }
    const body = await readJson(c);
    if (!body) return c.json({ error: 'Request body must be valid JSON' }, 400);
    const { x, y } = body;
    if(!isValidShot(game.boards[opponentIndex], x, y)) {
        return c.json({ error: 'This is not a valid shot' }, 400 );
    }
    const newBoard = updateBoard(game.boards[opponentIndex], x, y);
    const update = {[`boards.${opponentIndex}`] : newBoard};
    if (isGameComplete(newBoard)) {
        update.status = 'finished';
        update.winner = user._id;
    } else {
        update.turn = opponentIndex;
    }

    await db.collection('games').updateOne({ _id: game._id}, {$set: update});
    const updatedGame = await findGame(game._id.toString());
    return c.json(playerView(updatedGame, user), 201);
});

export default app;
