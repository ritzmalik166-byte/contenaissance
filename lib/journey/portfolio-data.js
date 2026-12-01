/* =====================================================
   PORTFOLIO PAGE CONTENT (the portfolio WebGL journey)
   Chapter 03 · The Missions — every project is a "mission"
   with a CT code. Media is the studio's own work already in
   /public (videos, previews, posters).

   NOTE: titles and one-line summaries are WORKING COPY,
   written from what each piece shows. Replace them with the
   final client / case-study names when they are cleared.
   Codes are the archive index: CT-01 is the most recent.
===================================================== */

import { getVideoUrl } from '@/lib/user/video-assets';

// the numbered films (01–15, auto) live on Azure, not in /public/videos
const AZURE_KEY = (name) => (name === 'auto' ? 'automotive' : /^\d\d$/.test(name) ? `video${name}` : null);

// posters with a small copy in /posters/sm (the 3D gallery orbiting the hero core uses those)
const SMALL = new Set(['01', '02', '03', '04', '07', '08', '09', '10', '12', '13', '14', '15', '3d-website-experience', 'ai-visual-showcase', 'auto', 'motion-website-reel', 'next-gen-stories', 'webgl-interface']);
const media = (name) => ({
  preview: `/previews/${name}.mp4`,
  full: getVideoUrl(AZURE_KEY(name)) ?? `/videos/${name}.mp4`,
  poster: `/posters/${name}.webp`,
  thumb: SMALL.has(name) ? `/posters/sm/${name}.webp` : `/posters/${name}.webp`,
});
const still = (src) => ({ poster: src, thumb: src });

export const CATEGORIES = [
  { id: 'brand', label: 'AI Brand Films', one: 'AI brand film' },
  { id: 'campaign', label: 'Creative Campaigns', one: 'Creative campaign' },
  { id: 'content', label: 'Digital Content', one: 'Digital content' },
  { id: 'identity', label: 'Visual Identity', one: 'Visual identity' },
  { id: 'experience', label: 'AI Experiences', one: 'AI experience' },
];
const ONE = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.one]));

// size = the tile's height in the archive grid (tall / mid)
const RAW = [
  { title: 'Sky Mansion', cat: 'brand', ...media('commercial'), summary: 'A cinematic launch film for Risland India’s Sky Mansion, Chhatarpur: Delhi’s heritage skyline meets modern luxury living.' },
  { title: 'Festival of Lights', cat: 'campaign', ...media('14'), summary: 'A festive campaign led by animated characters, made to feel handcrafted and travel across every platform.' },
  { title: 'Digital Dhamaal', cat: 'content', ...media('next-gen-stories'), summary: 'AI, 3D and CGI combined into a bold, scroll-stopping series built for social first.' },
  { title: 'Beauty in Detail', cat: 'brand', ...media('01'), size: 'tall', summary: 'Macro beauty storytelling: skin, light and texture rendered with a premium, tactile finish.' },
  { title: 'Golden Hour Shot Study', cat: 'experience', ...media('03'), size: 'mid', summary: 'One character, one look, many lenses: an AI shot-language study across close, mid and wide frames.' },
  { title: 'Temple Flame', cat: 'brand', ...media('10'), size: 'mid', summary: 'A heritage film lit by fire and stone, where tradition meets generative craft.' },
  { title: 'Eye of the Storm', cat: 'content', ...media('12'), size: 'tall', summary: 'Weather as spectacle: a swirling, high-drama visual made for vertical screens.' },
  { title: 'Ancient Roots', cat: 'brand', ...media('04'), size: 'tall', summary: 'An illustrated world of forest temples and old stories, animated with AI.' },
  { title: 'Human × Machine', cat: 'identity', ...still('/images/identity-application.jpg'), size: 'mid', summary: 'An identity world exploring the meeting point of human touch and machine intelligence.' },
  { title: 'The Island Giant', cat: 'content', ...media('15'), size: 'mid', summary: 'A myth-scale creature reveal designed to stop the scroll in the first second.' },
  { title: 'Cosmic Genesis', cat: 'experience', ...media('09'), size: 'tall', summary: 'Particles, light and space: a generative piece about how every idea begins.' },
  { title: 'The Emerald Promise', cat: 'campaign', ...media('02'), size: 'mid', summary: 'A jewellery story told in close-ups, with a quiet, luxurious pace.' },
  { title: 'Every Move Matters', cat: 'experience', ...media('3d-website-experience'), size: 'mid', summary: 'An immersive 3D web hero where each scroll is a move on the board.' },
  { title: 'Noir', cat: 'brand', ...media('08'), size: 'tall', summary: 'A moody, high-contrast fashion film with texture you can almost feel.' },
  { title: 'A Way Ahead', cat: 'campaign', ...media('auto'), size: 'mid', summary: 'A playful brand spot that turns an everyday ride into a statement.' },
  { title: 'Into the Deep', cat: 'campaign', ...still('/images/campaign-variant-a.jpg'), size: 'tall', summary: 'Campaign key visual exploring weightlessness, light and water.' },
  { title: 'Marigold', cat: 'content', ...media('13'), size: 'mid', summary: 'Colour, ritual and celebration, packed into a short-form social cut.' },
  { title: 'Orbit Interface', cat: 'experience', ...media('webgl-interface'), size: 'tall', summary: 'A depth-rich WebGL interface where the brand mark becomes a living orbit.' },
  { title: 'Amber Noir', cat: 'identity', ...still('/images/campaign-variant-c.jpg'), size: 'mid', summary: 'Product imagery with a signature amber-and-gold look, built as a reusable visual system.' },
  { title: 'Night Plot Reveal', cat: 'campaign', ...media('07'), size: 'mid', summary: 'A real-estate launch film that lights up the site, plot by plot, after dark.' },
  { title: 'Desert Rhythm', cat: 'content', ...media('motion-website-reel'), size: 'tall', summary: 'Folk music and animation meet in a warm, rhythmic motion reel.' },
  { title: 'The Blueprint', cat: 'identity', ...media('ai-visual-showcase'), size: 'mid', summary: 'From blueprint to skyline: an architectural visual language for a property brand.' },
];

export const missions = RAW.map((m, i) => ({
  ...m,
  index: i,
  code: `CT-${String(i + 1).padStart(2, '0')}`,
  category: ONE[m.cat],
  size: m.size || 'mid',
}));

export const featured = missions.slice(0, 3);
// the archive is numbered on its own: its first card is CT-01 in both the grid and the orbit
export const archive = missions.slice(3).map((m, i) => ({ ...m, code: `CT-${String(i + 1).padStart(2, '0')}` }));
export const nextCode = `CT-${String(missions.length + 1).padStart(2, '0')}`;

export const hero = {
  kicker: ['Portfolio', 'The Mission Verse'],
  title: 'Our Work.',
  accent: 'Beyond Imagination.',
  sub: 'Explore cinematic stories, AI-powered campaigns, and creative experiences built for tomorrow.',
  // RA / Dec of the Orion Nebula: the archive's "home" in the sky
  coords: 'RA 05h 35m 17s · DEC −05° 23′ 28″',
  stats: [
    { value: missions.length, label: 'Missions launched' },
    { value: CATEGORIES.length, label: 'Creative worlds' },
    { value: 100, suffix: '%', label: 'AI-native craft' },
  ],
};

export const featuredCopy = {
  kicker: '01 / Mission highlights',
  title: 'Featured Missions.',
  body: 'Three worlds we built from a single brief. Each one orbits on its own; fly in to watch it play.',
};

export const archiveCopy = {
  kicker: '02 / Mission archive',
  title: ['Navigate the', 'Mission Archive.'],
  body: 'Filter by world. Every mission is plotted with its own code and coordinates.',
};

export const finale = {
  kicker: `Mission ${nextCode} · Awaiting launch`,
  title: ['Your Brand Could Be', 'Our Next Great Mission.'],
  button: 'Let’s collaborate',
  href: '/contact',
};
