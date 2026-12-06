import { createDraftServer } from './app';

const port = Number(process.env.PORT) || 3001;
const origins = (process.env.CLIENT_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter((o) => o && o !== '*'); // empty or "*" → accept any origin

const { http } = createDraftServer({ origins });
http.listen(port, () => {
  console.log(`Draft server listening on :${port} (CORS: ${origins.length ? origins.join(', ') : 'any origin'})`);
});
