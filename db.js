import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();

export const db = client.db('arcade');
await db.collection('users').createIndex({ email: 1 }, { unique: true}, {});