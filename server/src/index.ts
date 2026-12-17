import { createServer } from './server';

const port = Number(process.env.PORT ?? 2567);
await createServer().listen(port);
console.log(`Brigade en service sur http://localhost:${port}`);
