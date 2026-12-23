// Demo fixture only. Replace with API data in later phases.
export const members = [
  { name: 'Medhat', color: '#a855f7', status: 'Online', dot: '#22c55e' },
  { name: 'AeroDev', color: '#3b9dff', status: 'Online', dot: '#22c55e' },
  { name: 'PixelRogue', color: '#34d36f', status: 'Playing Minecraft', dot: '#22c55e' },
  { name: 'Zephyr', color: '#3b9dff', status: 'Idle', dot: '#eab308' },
  { name: 'Nova', color: '#3b9dff', status: 'Online', dot: '#22c55e' },
  { name: 'Quantum', color: '#a5a5b5', status: 'Do Not Disturb', dot: '#ef4444' },
  { name: 'Raven', color: '#77778a', status: 'Offline', dot: '#6b7280' },
];
export type Message = { id: number; author: string; time: string; text?: string; card?: 'voice' | 'video' };
export const seed: Message[] = [
  { id: 1, author: 'Medhat', time: '8:45 PM', text: 'PingRoom is looking insane bro! 🚀' },
  { id: 2, author: 'AeroDev', time: '8:46 PM', text: 'fr, finally a clean platform for calls + chat' },
  { id: 3, author: 'PixelRogue', time: '8:47 PM', text: 'yo anyone down for a voice call?' },
  { id: 4, author: 'Medhat', time: '8:48 PM', text: 'yeah sure, join the General voice 👇', card: 'voice' },
  { id: 5, author: 'AeroDev', time: '8:50 PM', card: 'video' },
  { id: 6, author: 'PixelRogue', time: '8:52 PM', text: 'let’s goooo 🚀' },
];
