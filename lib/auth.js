import { db } from '../db.js'

export function getToken(c) {
    const authHeader = c.req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null
    }
    return authHeader.slice(7);
}

export async function getCurrentUser(c) {
    const token = getToken(c);
    if (!token) {
        return null;
    }
    const session = await db.collection('sessions').findOne({_id: token});
    if (!session) {
        return null;
    }
    const user = await db.collection('users').findOne({_id: session.userId});
    if (!user ) {
        return null;
    }
    return user;

}