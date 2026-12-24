import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const configured = Boolean(url && key);
export const recovering = location.hash.includes('type=recovery');
export const db = createClient(url || 'http://localhost', key || 'missing');
export type Profile = { id: string; username: string; avatar_url: string | null; bio: string | null; presence: 'online' | 'idle' | 'offline'; last_seen: string | null };
export type Group = { id: string; name: string; owner: string; picture?: string | null };
export type Message = { id: number; body: string; created_at: string; file_path: string | null; file_name: string | null; profiles: Profile };
