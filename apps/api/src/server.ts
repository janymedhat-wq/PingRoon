import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import Fastify from 'fastify';
import { AccessToken } from 'livekit-server-sdk';

const app = Fastify({ logger: true });
app.get('/health', async () => ({ status: 'ok' }));

app.post<{ Params: { groupId: string } }>('/api/calls/:groupId', async (req, reply) => {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET)
    return reply.code(503).send({ error: 'Fill in apps/api/.env and restart' });

  const auth = req.headers.authorization ?? '';
  const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await db.auth.getUser(auth.replace('Bearer ', ''));
  if (!user) return reply.code(401).send({ error: 'Log in again' });

  // only members of the group get a token for its room
  const { data: member } = await db.from('group_members').select('user_id').eq('group_id', req.params.groupId).eq('user_id', user.id).maybeSingle();
  if (!member) return reply.code(403).send({ error: 'You are not in this group' });

  const { data: profile } = await db.from('profiles').select('username, avatar_url').eq('id', user.id).single();
  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, { identity: user.id, name: profile?.username, metadata: profile?.avatar_url ?? undefined, ttl: '10m' });
  token.addGrant({ roomJoin: true, room: req.params.groupId });
  return { token: await token.toJwt(), url: LIVEKIT_URL };
});

// online, this server also serves the built website
const web = fileURLToPath(new URL('../../web/dist', import.meta.url));
if (existsSync(web)) await app.register(fastifyStatic, { root: web });

await app.listen({ port: Number(process.env.PORT ?? 4000), host: process.env.HOST ?? '127.0.0.1' });
