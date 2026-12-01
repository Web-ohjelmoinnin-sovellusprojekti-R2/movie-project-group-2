// Esimerkkiryhmiä, jotta haun ja liittymisen voi kokeilla ilman backendiä.
export const initialGroups = [
  {
    id: 1,
    name: 'Perjantain leffakerho',
    description: 'Katsomme yhdessä elokuvan joka perjantai-ilta.',
    open_join: true,
    member_count: 4,
    is_member: false,
    is_owner: false,
    messages: [
      { id: 1, author: 'Pertti', own: false, text: 'Moro! Mikä elokuva tänä perjantaina?' },
      { id: 2, author: 'Pertti', own: false, text: 'Ehdotan jotain kevyttä :)' },
    ],
  },
  {
    id: 2,
    name: 'Kauhuelokuvien ystävät',
    description: 'Ryhmä kaikille, jotka tykkäävät pelätä.',
    open_join: false,
    member_count: 12,
    is_member: false,
    is_owner: false,
    messages: [],
  },
  {
    id: 3,
    name: 'Sci-fi-ilta',
    description: 'Avaruutta, robotteja ja aikamatkoja.',
    open_join: true,
    member_count: 7,
    is_member: false,
    is_owner: false,
    messages: [],
  },
]
