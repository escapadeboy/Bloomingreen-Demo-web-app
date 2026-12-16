/**
 * SAMPLE details, written by us to show the card layout. None of this comes from the organisers:
 * the cards say "Sample details" until they send the real level, kit list and speakers.
 * How long a session runs is real: it comes from the programme times.
 */
export type Level = 'Beginners welcome' | 'All levels' | 'Some experience helps'
export type SessionDetails = { level: Level; bring?: string }
export type TalkDetails = { question: string; speaker: string; bio: string }

export const SESSION: Record<string, SessionDetails> = {
  'Rock Balancing': { level: 'Beginners welcome' },
  'Intuitive Musical Exploration': { level: 'Beginners welcome' },
  'Salsa Dance': { level: 'Beginners welcome', bring: 'Shoes you can turn in' },
  'Connected Breathwork': { level: 'All levels', bring: 'A mat or blanket' },
  'Contact Improv': { level: 'Some experience helps', bring: 'Comfortable clothes' },
  'Yin Yang Yoga': { level: 'All levels', bring: 'A yoga mat' },
  'Ice Bath': { level: 'Some experience helps', bring: 'A towel and dry clothes' },
  'Jiu Jitsu': { level: 'Beginners welcome', bring: 'A T-shirt you can sweat in' },
  'Tote Bags from T-shirts': { level: 'Beginners welcome', bring: 'An old T-shirt' },
  'Eco Printing': { level: 'Beginners welcome', bring: 'A plain cotton cloth' },
  'Japanese Kintsugi': { level: 'Beginners welcome' },
  'Ecstatic Dance': { level: 'All levels', bring: 'A water bottle' },
  'Tai Chi & Qi Gong': { level: 'All levels' },
  'Meditative Photography': { level: 'All levels', bring: 'Your phone, charged' },
  'Forest Sound Journey': { level: 'All levels', bring: 'Something to lie on' },
  'Shamanic Journey': { level: 'All levels', bring: 'A blanket' },
  'Cacao Ceremony + Playback Theatre': { level: 'All levels', bring: 'Your own cup' },
}

export const TALKS: Record<string, TalkDetails> = {
  'AI and Technology': {
    question: 'Will the tools we build make us more human, or less?',
    speaker: 'Kabir Menon',
    bio: 'Builds creative AI tools and teaches design in Bengaluru.',
  },
  'Mental Health': {
    question: 'How do we look after our minds, at a festival and after it?',
    speaker: 'Dr. Ananya Rao',
    bio: 'Clinical psychologist who runs peer-support circles.',
  },
  Relationships: {
    question: 'What does commitment look like when everything is swipeable?',
    speaker: 'Ira & Sameer',
    bio: 'Couple who host conversations on modern love.',
  },
  'Gender and Sexuality': {
    question: 'Who gets to feel safe being themselves, and how do we widen that?',
    speaker: 'Noor Shaikh',
    bio: 'Writer and organiser working on queer inclusion in nightlife.',
  },
  Sustainability: {
    question: 'Can a festival leave a forest better than it found it?',
    speaker: 'Meera Pillai',
    bio: 'Ecologist restoring native forest in the Western Ghats.',
  },
}
