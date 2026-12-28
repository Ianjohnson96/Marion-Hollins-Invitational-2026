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
    { at: 0.05, cheque: 320, text: 'The course is closed due to snow. Please open it.' },
    { at: 0.35, cheque: 380, text: 'The snowmen were not authorised. Two of them have been attending meetings.' },
    { at: 0.6, cheque: 440, text: 'Kevin has been fitted with a small scarf. The invoice is attached. It was not small.' },
    { at: 0.85, cheque: 500, text: 'We can see grass. We had forgotten which colour it was.' },
  ],
  9: [
    { at: 0.05, cheque: 420, text: 'You are nearly at the clubhouse. We should mention that we are in it. We have been in it since 1987. The door is stuck.' },
    { at: 0.35, cheque: 500, text: 'There are biscuits left, but it is becoming political.' },
    { at: 0.6, cheque: 600, text: 'We can hear the mower. The Captain is standing at the window. He has put on a tie.' },
    { at: 0.85, cheque: 700, text: 'If you could do the hinges while you are here.' },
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
  8: 'Spring has been moved forward. This is not usually in our power.',
  9: 'The door is open. All nine are open. It is quite bright out here. Would you like a biscuit?',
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
  8: ['A mitten, for a goat.', 'A thermos. Warm. Unsettling.', 'A weather report: "Fine."', 'A ski pole, putter grip.', 'A note pushed under a door: "Could someone let us out?"'],
  9: ['A second note: "No rush."', 'A third note: "Some rush."', 'The gopher\'s membership card. Gold tier.', 'A menu for tonight: biscuits.', 'The mower key. It was here the whole time.'],
};

export const SMALL_TALK = {
  full: ['Bag full. The trailer is waiting.', 'Bag full. It is mostly weeds and ambition.', 'No more room. The floral duvet has limits.'],
  gerald: ['Gerald is on his way.', 'Gerald heard you. He is finishing something.', 'Gerald sighs, and comes.'],
};
