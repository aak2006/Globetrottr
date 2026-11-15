/*
 * Every photo on the marketing pages (Landing, About, Contact) is set here.
 * Remote links work straight away, but they can break. For the final demo, download the
 * pictures into frontend/public/images/ and use paths like '/images/hero.jpg' instead.
 * Leave '' to show an empty placeholder.
 */
export const siteImages = {
  hero: '../src/assets/hero.jpg',
  relaxed: 'https://i.pinimg.com/1200x/18/0c/b0/180cb01b967d9eedfb771d25535d88dd.jpg',
  balanced: 'https://i.pinimg.com/736x/ce/47/5f/ce475f235a927714a2092653dc141660.jpg',
  adventure: 'https://i.pinimg.com/1200x/51/69/f2/5169f2c83c3b4bec3921981f57029a12.jpg',
  band: '../src/assets/sunset.jpg',
  statement: '../src/assets/final.jpg',
  features: { ai: '../src/assets/itinerary.jpg', approval: '../src/assets/company.jpg', match: '../src/assets/community.jpg', motion: './src/assets/sick.jpg', offline: './src/assets/offline.jpg', divergence: './src/assets/divergence.jpg' } as Record<string, string>,
  team: {
    harshita: '/images/team/harshita.jpg',
    mokshitha: '/images/team/mokshitha.jpg',
    aakanksha: '/images/team/aakanksha.jpeg',
    akshitha: '/images/team/akshitha.jpg',
    sidra: '/images/team/sidra.jpg',
    sharanya: '/images/team/sharanya.jpg',
    hasini: '/images/team/hasini.jpg',
    sahithi: '/images/team/sahithi.jpg',
  } as Record<string, string>,
}