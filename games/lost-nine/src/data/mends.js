/** What is broken on each hole, besides the grass: how many of each. Every hole also needs a cup and a flag, last of all. */
export const BROKEN = {
  1: { fence: 1, bench: 1 }, 2: { sprinkler: 2, turf: 1 }, 3: { bridge: 1, fence: 1 }, 4: { fence: 2, sprinkler: 1 }, 5: { sprinkler: 2, turf: 2 }, 6: { bench: 2, fence: 1 },
  7: { turf: 2, sprinkler: 2 }, 8: { fence: 2, bench: 1 }, 9: { bridge: 1, sprinkler: 3, turf: 2 }, 10: { fence: 2, bench: 1 }, 11: { sprinkler: 2, turf: 1, bench: 1 }, 12: { bridge: 1, bench: 2 },
  13: { bench: 2, turf: 2 }, 14: { turf: 4, sprinkler: 1 }, 15: { fence: 2, sprinkler: 1 }, 16: { turf: 5 }, 17: { bench: 3, sprinkler: 2 }, 18: { bridge: 1, sprinkler: 3, fence: 1, turf: 2 },
};

/** Things said when something is put right. */
export const MENDED = {
  sprinkler: ['It works. It has been saving that up for decades.', 'Fixed. You are now the second wettest thing on the hole.', 'It hisses, it turns, it waters. It bears no grudge.', 'The grass has asked us to pass on its thanks.'],
  fence: ['It keeps nothing in and nothing out, beautifully.', 'Good as new. Gerald has already leaned on it.', 'A fence. You can lean on it and look at things now.'],
  bench: ['Two people could sit there now and disagree about a putt.', 'Sat on. Tested. Still a bench.', 'There is a small plaque. It says "Mind the wet paint", from 1974.'],
  bridge: ['You can cross the pond without getting to know it.', 'It holds. Please do not ask what the last one was held with.', 'A bridge! The ducks have been using it as a roof.'],
};
/** Said the first few times a sprinkler goes off in your face. */
export const SOAKED = ['It was not as broken as it looked.', 'Refreshing.', 'That water was older than you.', 'It saw you coming.', 'Your other sleeve was dry anyway.'];
export const THWACK = ['Mind the planks!', 'I was standing there!', 'You did that on purpose.', 'Oof.', 'Every time. Every single time.', 'That is a plank. In my ear.'];
