import { Hono} from "hono";

const app = new Hono();

function randomNumberGenerator() {
    return Math.ceil(Math.random() * 10000);
}
const inMemoryDatabase = [
    randomNumberGenerator(),
    randomNumberGenerator(),
    randomNumberGenerator()
]
app.get('/', function (c) {
    let filter = c.req.query('filter');

    if (filter !== 'odd' && filter !== 'even') {
        return c.json(inMemoryDatabase);
    }

    const filterFunction = filter === 'even' ?
        function(value) {
            return value % 2 ===0
        
        }:
        function(value) {
            return value %2 !== 0
        }

        const filteredData = inMemoryDatabase.filter(function(value) {
            return filterFunction(value);
        })

        return c.json(filteredData)

});

app.delete('/:index', async function(c) {
    const indexToDelete = c.req.param('index');
    inMemoryDatabase.splice(indexToDelete, 1);
    // throw new Error();


    return c.text("Completed")
})

app.post('/', async function(c) {
    const body = await c.req.json();

    console.log(typeof body, body);
    const newNumber = body.newNumber;
    inMemoryDatabase.push(newNumber);
    return c.text("Done");
})
export default app;