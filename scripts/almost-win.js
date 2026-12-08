import { db } from '../db.js';
import { ObjectId } from 'mongodb';

const [gameId, boardIndex] = process.argv.slice(2);
const game = await db.collection('games').findOne({ _id: new ObjectId(gameId) });
const board = game.boards[boardIndex];

let last = null;
for (let y = 0; y < board.length; y++) {
    for (let x = 0; x < board[y].length; x++) {
        if (board[y][x].ship) {
            board[y][x].shot = true;
            last = { x, y };
        }
    }
}
board[last.y][last.x].shot = false;   // leave one ship cell unshot

await db.collection('games').updateOne(
    { _id: game._id },
    { $set: { [`boards.${boardIndex}`]: board } }
);
console.log('Fire at:', last);
process.exit(0);