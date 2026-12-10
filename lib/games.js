import { db } from '../db.js';
import { ObjectId } from 'mongodb';
import { createRandomBoard } from '@spicehandler/arcade-core';

export async function findGame(id) {
    if (!ObjectId.isValid(id)) {
        return null;
    }
    const formattedId = new ObjectId(id);
    const game = await db.collection('games').findOne({_id: formattedId});
    if (!game) {
        return null;
    }
    return game;
}



function hideShips(board) {
    return board.map((row) => row.map((cell) => ({
        ship: cell.shot ? cell.ship : null,
        shot: cell.shot,
    })));

      }
export function createGame(creatorId){
    return {
        players: [creatorId],
        boards: [createRandomBoard(), createRandomBoard()],
        status: 'waiting',
        turn: 0,
        winner: null,
        createdAt: new Date(),
    };
}
export function isPlayer(game, user) {
    return user !== null && (game.players.some((playerId)=>playerId.equals(user._id)));
    
}

export function playerIndex(game, user) {
    return user._id.equals(game.players[0]) ? 0 : 1;
}

export function playerView(game, user) {
    const myIndex = playerIndex(game, user);
    const opponentIndex = 1 - myIndex;
    return {
        id: game._id,
        status: game.status,
        yourTurn: game.turn === myIndex,
        winner: game.winner,
        myBoard: game.boards[myIndex],
        opponentBoard: game.status === 'finished' ? game.boards[opponentIndex] : hideShips(game.boards[opponentIndex]),
    }
}

export function gameSummary(game) {
    return {
        id: game._id,
        status: game.status,
        playerCount: game.players.length,
    };
}
