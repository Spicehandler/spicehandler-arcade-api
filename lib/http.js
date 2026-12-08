export async function readJson(c) {
    try {
        return await c.req.json();
    } catch {
        return null;
    }
}