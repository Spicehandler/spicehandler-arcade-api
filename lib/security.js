import bcrypt from 'bcrypt';

export async function reallyReallySecureHash(password) {
    return bcrypt.hash(password, 10)
}