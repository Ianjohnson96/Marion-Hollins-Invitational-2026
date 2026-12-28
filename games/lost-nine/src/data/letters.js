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
    { at: 0.04, cheque: 12, text: 'We can hear something on the lawn. If it is burglars, the good silver is in the shed. If it is a groundskeeper, so is the mower.' },
    { at: 0.18, cheque: 25, text: 'There is an oak on the lawn. It is very wise, and it does upgrades. We do not know how else to put this.' },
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
  9: 'That is all nine. We can see every flag from here. We would come out and shake your hand, but the door is stuck. If you could do the hinges.',
  10: 'The lawn is a lawn. The Captain has asked if he may walk on it. He has been told no.',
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
  9: ['A second note: "No rush."', 'A third note: "Some rush."', 'The gopher\'s membership card. Gold tier.', 'A menu for tonight: biscuits.', 'The mower key. It was here the whole time.'],
  10: ['A croquet mallet. Wrong sport. We do not talk about it.', 'A teaspoon. The Committee has been asking.', 'A door hinge. Oh.', 'A guest book. Last entry: "Lovely. Bit quiet."', 'A biscuit, preserved by its own quality.'],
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
