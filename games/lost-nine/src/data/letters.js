import { CHAPTERS } from './album.js';
import { THINGS } from './things.js';

/** Letters from the Greens Committee. `at` is progress on the hole; `cheque` is scaled by the hole's pay. */
export const LETTERS = {
  1: [
    { at: 0.05, cheque: 15, text: 'We note that someone is mowing. This was not minuted. Please find enclosed a small cheque and continue as if we had asked you to.' },
    { at: 0.3, cheque: 35, text: 'A member claims to have seen the fairway. He has been wrong before. We enclose expenses.' },
    { at: 0.55, cheque: 60, text: 'We noticed a leaf.' },
    { at: 0.8, cheque: 90, text: 'It has been put to us that the hole is "looking lovely". We have asked for this to be struck from the record until it is finished.' },
  ],
  2: [
    { at: 0.05, cheque: 60, text: 'Regarding the bunkers: there are four. We had insured six. Please find four.' },
    { at: 0.35, cheque: 90, text: 'Gerald has submitted a timesheet. It has been eaten, by Gerald, and is therefore approved.' },
    { at: 0.6, cheque: 130, text: 'The brambles were planted in 1979 as a "temporary measure". The Committee regrets nothing.' },
    { at: 0.85, cheque: 160, text: 'Kindly rake the sand in one direction. The Treasurer has opinions about swirls.' },
  ],
  3: [
    { at: 0.05, cheque: 90, text: 'The pond was described in the 1964 brochure as "a mirror". Somebody should apologise to mirrors.' },
    { at: 0.35, cheque: 130, text: 'Any golf balls recovered from the water are the property of the club. So are any carp. So is the bicycle.' },
    { at: 0.6, cheque: 170, text: 'We can confirm that the thing in the pond is not a thing. Please keep it on the lead.' },
    { at: 0.85, cheque: 210, text: 'The Captain wept at the reflection. It was his own, but still.' },
  ],
  4: [
    { at: 0.05, cheque: 120, text: 'The items on this hole belong to nobody, and nobody wants them back. We asked nobody twice.' },
    { at: 0.35, cheque: 160, text: 'The sofa was the Captain\'s. He would like it known that he is not upset. Please hit it again.' },
    { at: 0.6, cheque: 200, text: 'We are informed the gnome was load-bearing for morale.' },
    { at: 0.85, cheque: 240, text: 'The hole may now be used for golf instead of fridges. It is what the founders would have wanted, probably.' },
  ],
  5: [
    { at: 0.05, cheque: 150, text: 'The gopher is a member. He joined in 1986. His fees are up to date, which is more than we can say for some.' },
    { at: 0.35, cheque: 200, text: 'The gopher has lodged a complaint. It is well written.' },
    { at: 0.6, cheque: 240, text: 'Mediation has failed. Please continue with the hammer.' },
    { at: 0.85, cheque: 280, text: 'The gopher has agreed to a corner of the rough and voting rights.' },
  ],
  6: [
    { at: 0.05, cheque: 200, text: 'There is a path. We had a wager. The Secretary owes the Treasurer a sandwich.' },
    { at: 0.35, cheque: 250, text: 'Please do not write your name in the dirt with the washer. We have seen the bridge.' },
    { at: 0.6, cheque: 300, text: 'It turns out the stone is a different colour. All these years.' },
    { at: 0.85, cheque: 340, text: 'Several members have come to watch the washing. They have brought chairs. We cannot get them to leave.' },
  ],
  7: [
    { at: 0.05, cheque: 260, text: 'We noticed a leaf. Then we noticed the rest.' },
    { at: 0.35, cheque: 310, text: 'The trees have been written to.' },
    { at: 0.6, cheque: 360, text: 'The neighbour sends her thanks and asks if there are any more.' },
    { at: 0.85, cheque: 420, text: 'The trees have written back.' },
  ],
  8: [
    { at: 0.05, cheque: 320, text: 'The windmill last turned in 1951. It was a Tuesday. People still talk about it.' },
    { at: 0.35, cheque: 380, text: 'A member has asked whether the grass here is "a jungle". We have asked the member to go and check. He has not come back.' },
    { at: 0.6, cheque: 440, text: 'He came back. He would like a hat.' },
    { at: 0.85, cheque: 500, text: 'One of the sails moved. The Treasurer says it was the wind. The Treasurer is no fun.' },
  ],
  9: [
    { at: 0.05, cheque: 420, text: 'We should mention that we are in the clubhouse. We have been in it since 1987. The door is stuck.' },
    { at: 0.35, cheque: 500, text: 'There are biscuits left, but it is becoming political.' },
    { at: 0.6, cheque: 600, text: 'We can hear the mower. The Captain is standing at the window. He has put on a tie.' },
    { at: 0.85, cheque: 700, text: 'If you could do the hinges while you are here.' },
  ],
  10: [
    { at: 0.05, cheque: 450, text: 'Somebody has written in to say there were always eighteen. We have checked the minutes. There is a page stuck to another page.' },
    { at: 0.35, cheque: 540, text: 'The apples may be kept, except the ones that are looking at you.' },
    { at: 0.6, cheque: 620, text: 'The cider press has started by itself. The Captain has volunteered to supervise it.' },
    { at: 0.85, cheque: 720, text: 'We can smell apples from here. It has improved the meeting enormously.' },
  ],
  11: [
    { at: 0.05, cheque: 520, text: 'Plot four and plot seven have not spoken since 1974. Please mow quietly between them.' },
    { at: 0.35, cheque: 610, text: 'The marrow on plot nine is not a marrow. It is a badly parked marrow.' },
    { at: 0.6, cheque: 700, text: 'A gnome has been moved four inches to the left. Letters have been exchanged.' },
    { at: 0.85, cheque: 800, text: 'First prize for Best Turnip goes to you. There were no turnips. It was a quiet year.' },
  ],
  12: [
    { at: 0.05, cheque: 600, text: 'We ordered a flamingo. One. The invoice is framed in the hall, as a warning.' },
    { at: 0.35, cheque: 700, text: 'They have been counted. There are more than yesterday.' },
    { at: 0.6, cheque: 800, text: 'One of the flamingos blinked. The member who saw it has been given a chair.' },
    { at: 0.85, cheque: 900, text: 'We have written to the flamingo company. They have written back: "enjoy your flamingos".' },
  ],
  13: [
    { at: 0.05, cheque: 700, text: 'If the bus comes while you are out there, please ask it to wait. We have waited for it.' },
    { at: 0.35, cheque: 800, text: 'The timetable has been found. It says "soon".' },
    { at: 0.6, cheque: 900, text: 'A member recalls boarding in 1988. He says the driver has just popped out.' },
    { at: 0.85, cheque: 1050, text: 'The bell on the bus has rung. Twice. That means go.' },
  ],
  14: [
    { at: 0.05, cheque: 800, text: 'Please ignore the rumbling. That is the volcano, or the Treasurer.' },
    { at: 0.35, cheque: 920, text: 'It was built for the crazy golf in 1969. The architect is described in the file as "too good".' },
    { at: 0.6, cheque: 1040, text: 'The smoke is steam. The steam is, we are told, "mostly steam".' },
    { at: 0.85, cheque: 1200, text: 'Ash has fallen on the clubhouse. It is confetti. We do not know who to thank, or to invoice.' },
  ],
  15: [
    { at: 0.05, cheque: 950, text: 'He is a Fernhollosaurus. He is the only one. They were all the only one.' },
    { at: 0.35, cheque: 1080, text: 'He appears to have turned round. He is concrete. Please advise.' },
    { at: 0.6, cheque: 1220, text: 'A crow has moved out of his mouth, citing the noise. It has left a forwarding address.' },
    { at: 0.85, cheque: 1400, text: 'He is smiling. He was not built smiling. We have decided that this is nice.' },
  ],
  16: [
    { at: 0.05, cheque: 1100, text: 'They landed in 1974, asked to see the leader, and were shown to the Membership Secretary.' },
    { at: 0.35, cheque: 1260, text: 'There is a pattern in the long grass. From above it reads "NICE STRIPES".' },
    { at: 0.6, cheque: 1420, text: 'Their parking has been outstanding for fifty years. So, in fairness, was their parking.' },
    { at: 0.85, cheque: 1650, text: 'The lights came on last night. They hummed a tune. It was the one you half know.' },
  ],
  17: [
    { at: 0.05, cheque: 1300, text: 'The band went on a break in 1986 and took the interval very seriously.' },
    { at: 0.35, cheque: 1500, text: 'We have found the drummer. He was asleep in the drum.' },
    { at: 0.6, cheque: 1700, text: 'They are tuning up. It may be a tune. It is difficult to know at this stage.' },
    { at: 0.85, cheque: 1950, text: 'They have played something. Two members danced. It has been minuted.' },
  ],
  18: [
    { at: 0.05, cheque: 1600, text: 'We can see you from the window now. Everybody is being very normal about it.' },
    { at: 0.35, cheque: 1850, text: 'The Captain has rehearsed a speech. It is mostly the word "well".' },
    { at: 0.6, cheque: 2100, text: 'We have put the kettle on. We put it on in 1987 as well, but this time we mean it.' },
    { at: 0.85, cheque: 2500, text: 'If you could do the hinges, once you are finished. No rush. Some rush.' },
  ],
  19: [
    { at: 0.04, cheque: 12, text: 'We can hear something on the lawn. If it is burglars, the good silver is in the shed. If it is a groundskeeper, so is the mower.' },
    { at: 0.18, cheque: 25, text: 'There is a man in the yard. He was there when we closed. We did like to think somebody had told him.' },
    { at: 0.4, cheque: 60, text: 'We have seen daylight through the hedge. Two of us screamed.' },
    { at: 0.75, cheque: 400, text: 'The lawn is looking well. We are told there is also a golf course.' },
  ],
};

/** The letter that arrives when a hole is finished. */
export const FINISHED = {
  1: 'The Committee has inspected the first hole through binoculars and finds it "acceptable". There was a short silence, and then somebody clapped.',
  2: 'Four bunkers, all accounted for. The other two were an insurance matter and we would rather not go into it.',
  3: 'The pond is a mirror again. A heron has applied for membership.',
  4: 'The Tip is a golf hole. The village has been told to buy a shed.',
  5: 'Peace has been declared on the Moor. The gopher signed with a claw.',
  6: 'It was a very nice path. Thank you for finding it.',
  7: 'No leaves. We checked. Then one fell, and we all agreed not to mention it.',
  8: 'It turns. It has not turned since the war. The Secretary has caught a sail in the hat, and is delighted.',
  9: 'That is all nine. Which is wonderful, and slightly awkward, because we have just been told about the other nine.',
  10: 'No apples left on the ground. One on a head, but that is a different sport.',
  11: 'Plots four and seven shook hands over the fence. It was the same hand. We are calling it progress.',
  12: 'Every flamingo is accounted for. All three hundred. Please stop finding flamingos.',
  13: 'The bus has started. It is not going anywhere, but it would like you to know that it could.',
  14: 'The volcano is officially extinct. It has asked for a second opinion.',
  15: 'He has never looked better. He has been made an honorary member, and is behind on his fees already.',
  16: 'They have paid for the parking. In what, we are not sure. It glows.',
  17: 'The band is back. They know one song. It is a good one. It will need to be.',
  18: 'That is all eighteen. We can see every flag from here. We would come out and shake your hand, but the door is stuck. If you could do the hinges.',
  19: 'The lawn is a lawn. The Captain has asked if he may walk on it. He has been told no.',
};

/** Five lost things a hole, in the order they lie from tee to green. Together they say why Fernhollow closed. */
export const FINDS = {
  1: ['A 1921 scorecard. Par is crossed out and replaced with "ambitious".', 'A golf ball with a tooth mark. Goat, by the look of it.', 'A hickory club, bent around a grudge.', 'A sign: "Closed for a fortnight. Back 14 June 1987."', 'A tin of boiled sweets, now one sweet.'],
  2: ['A sand-filled shoe. Just the one.', 'A Committee memo: "Who has the mower key?"', 'A second memo: "I thought you had the mower key."', 'A sandwich in wax paper. Do not.', 'A trophy for Best Kept Bunker, 1986.'],
  3: ['A map marking the pond as "deep, but friendly".', 'A bicycle bell. It still works.', 'Forty golf balls in a sock.', 'A memo: "Has anybody looked in the pond for the key?"', 'A snorkel, monogrammed.'],
  4: ['A receipt for one sofa, 1983, "for the Captain\'s back".', 'A remote control for a television that is no longer with us.', 'A shopping list: milk, bread, mower key.', 'A gnome\'s fishing rod.', 'A photograph of the Committee, all pointing at each other.'],
  5: ['A very small golf club.', 'A very small scorecard. He is good.', 'A memo: "Has anybody asked the gopher about the key?"', 'The gopher\'s reply: "No comment."', 'A deckchair, gopher-sized.'],
  6: ['A stonemason\'s mark, and beneath it, "sorry about the wobble".', 'A lunch bill for eleven stonemasons and one goat.', 'A coin from 1921, for luck.', 'A memo: "Meeting moved to the clubhouse. Shut the door behind you."', 'A door handle. Only the outside half.'],
  7: ['A rake worn down to a stick.', 'A leaf, pressed, labelled "the first one".', 'A resignation letter from a groundskeeper, on a leaf.', 'A second resignation letter, longer leaf.', 'A note: "Mower key is on the hook. In the clubhouse."'],
  8: ['A miller\'s hat, flour still in it.', 'A loaf, 1951. Do not.', 'A weather report: "Wind (some)".', 'A flag from the sixth. No idea.', 'A note pushed under a door: "Could someone let us out?"'],
  9: ['A second note: "No rush."', 'A third note: "Some rush."', 'The gopher\'s membership card. Gold tier.', 'A scorecard with eighteen boxes. Nine have been folded under.', 'A key. It fits a biscuit tin.'],
  10: ['An apple with one bite out of it. The bite is recent.', 'A cider label: "Fernhollow Old Regret, 14%".', 'A ladder with one rung, the top one.', 'A memo: "Mower key now on a string round the Captain\'s neck. Safe as houses."', 'A second memo: "Has anybody seen the Captain?"'],
  11: ['A rosette: "Marrow, Third, Disputed".', 'A tape measure with extra inches drawn on.', 'A rosette: "Marrow, First, Under Appeal".', 'A sachet of seeds marked "do not plant". Empty.', 'A flat cap. Something lives in it. It is happy.'],
  12: ['An order form: "Flamingo, plastic, qty 1". And then a nought. And then another.', 'A flamingo\'s left leg.', 'Mask, flippers, and a memo: "Not in this pond either."', 'A flamingo\'s other left leg.', 'A postcard from Florida: "They want them back."'],
  13: ['A bus ticket, single, to "Further On".', 'A flask. Still warm. How.', 'A lost umbrella, looking for its owner.', 'A driver\'s hat, and a note: "Back in five".', 'A timetable, eaten along the folds. Goat.'],
  14: ['A scale model of a windmill, scorched.', 'A sign: "Hole 4: volcano. Par 3 or evacuation".', 'A fire extinguisher, extinguished.', 'A blueprint. In the corner: "bigger".', 'A very hot golf ball.'],
  15: ['A concrete egg.', 'A receipt: "Dinosaur, 1. Crows, frightened, 0."', 'A trowel, dedicated "to Mother".', 'A second concrete egg. It has a crack in it.', 'A very small concrete footprint.'],
  16: ['A parking ticket, 1974, unpaid, in triplicate.', 'A visitors\' book. Under "home town" somebody has drawn a circle.', 'A biscuit with no known recipe.', 'A tape labelled "greetings". It is forty minutes of humming.', 'A cheque for the parking. It is signed with a smell.'],
  17: ['A trombone, straightened.', 'Sheet music. The last page says "and so on".', 'A triangle. Four sides. That explains the sound.', 'A setlist: "Song. Interval."', 'A request slip: "Not that one."'],
  18: ['A photograph of the Committee going in. They are smiling. It is sunny.', 'The Captain\'s speech. It says "well" eleven times.', 'A tin, once of biscuits. A note: "sorry".', 'A teaspoon. That is all of them.', 'The mower key. It was in the mower the whole time.'],
  19: ['A croquet mallet. Wrong sport. We do not talk about it.', 'A teaspoon. The Committee has been asking.', 'A door hinge. Oh.', 'A guest book. Last entry: "Lovely. Bit quiet."', 'A biscuit, preserved by its own quality.'],
};

export const SMALL_TALK = {
  full: ['Bag full. There is a bin with your name on it.', 'Bag full. It is mostly weeds and ambition.', 'No more room. The floral duvet has limits.'],
  gerald: ['Gerald is on his way.', 'Gerald heard you. He is finishing something.', 'Gerald sighs, and comes.'],
};

/** The gopher and the club have a history. One line each time he turns up, in order, then round again. */
export const GOPHER_SAYS = [
  'The gopher has put up a small flag. It is his flag.', 'The gopher is wearing your other glove.', 'The gopher has left a one-star review.', 'The gopher has hired a lawyer. The lawyer is also a gopher.',
  'The gopher has built a small stand. He is selling your golf balls.', 'The gopher is wearing a tie. This is serious.', 'The gopher has a megaphone. We do not know who gave him a megaphone.', 'The gopher has brought his mother.',
];
/** Things Kevin has done. Shown when he does them. */
export const KEVIN_DID = [
  'Kevin has written his name in the grass.', 'Kevin has ordered forty traffic cones. They have arrived.', 'Kevin has discovered speed.', 'Kevin has mown a very good circle. He was asked for a line.', 'Kevin would like it known that the cones were on offer.', 'Kevin has lost his brakes again. He was not using them.',
];
export const GOLFER_SAYS = ['Fore! Oh. Sorry.', 'Was that mine?', 'I meant to do that.', 'It is in the rough. What rough?', 'Lovely stripes.', 'Is the goat a member?', 'My other shot is worse.', 'That one is going to the clubhouse.', 'I am told there are biscuits.', 'Did Kevin do this one?'];
/** Overheard from the hire carts. */
export const HIRE_SAYS = ['Is this the way to the sea?', 'We only came in for a cup of tea.', 'Slow down, Malcolm.', 'Speed up, Malcolm.', 'I think that goat is staff.', 'It said "scenic". That is a skip.', 'Round again!', 'Which pedal is the good one?', 'We have been overtaken by a robot.', 'I can see the clubhouse. It is waving.', 'Lovely path. Somebody has been at it.', 'Are we meant to be holding the wheel?'];
/** What the Secretary has to say about each new leg, in order. */
export const LEG_SAYS = ['There is tarmac under here. The Treasurer has won five pounds.', 'The pothole on this leg had a name. We have informed the family.', 'You may now drive somewhere. We recommend back.', 'It is wide enough for two carts, or one Captain.', 'A road sign has been found. It says "No".', 'We have had the path resurfaced, in the sense that you found the surface.', 'Several carts are already queueing. Two of them are empty.', 'The snails have been told to use the verge.', 'It goes all the way round. Everybody thought it might.'];

/** Everything that is only said at Fernhollow. Each course has one of these, and the rest of the game reads it from `game.course.words`. */
export const WORDS = {
  flock: 'Geese. They say they booked.', year: '1987', sign: ['Fernhollow Golf Club', 'Closed for a fortnight'], from: 'From the Greens Committee', title: 'Fernhollow', closed: 'Closed for a fortnight. You know how this goes.', letters: LETTERS, finished: FINISHED, finds: FINDS, things: THINGS, chapters: CHAPTERS, legs: LEG_SAYS, gopher: GOPHER_SAYS,
  open: 'Fernhollow is open', end: 'It was a pull door. Eleven people come out, blinking, with one biscuit and thirty-nine years of minutes. The Captain shakes your hand, then Gerald\'s hoof, then each Kevin in turn, which takes a while.',
  thanks: 'The Committee has voted, unanimously and for the first time, to say thank you. It then voted on the weather. The gopher abstained.',
  lure: 'Fernhollow has written to ask if you would come back. It has all grown again. They only went inside for a moment. They shut the door behind them.', mystery: 'The club closed for a fortnight in 1987 and never opened again. Nobody will say why. The things people dropped on the way out might.', lawn: 'The lawn is a lawn',
};
