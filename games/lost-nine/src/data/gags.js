/**
 * Silly things that go past while you work. None of them needs anything from you.
 * v: speed in metres a second. size: how tall, for where the words go. say: [how far through, words].
 */
export const GAGS = {
  ducks: { v: 1.5, size: 0.8, touch: 'The ducks have tipped you. In bread.', say: [
    [[0.12, 'Mind your backs. Ducks coming through.'], [0.62, 'One of us is not a duck.']],
    [[0.12, 'Keep up at the rear.'], [0.62, 'Who is that at the back?']],
  ] },
  hat: { v: 3.3, size: 2.05, touch: 'You nearly had the hat. They paid you for nearly.', say: [
    [[0.12, 'My hat!'], [0.45, 'It is getting away!'], [0.8, 'I never liked it!']],
    [[0.12, 'Come back! You are a rental!'], [0.6, 'It has gone over the hill!']],
  ] },
  loo: { v: 4, size: 2.6, touch: 'A hand came out with some change in it.', say: [
    [[0.12, 'Occupied!'], [0.5, 'STILL occupied!'], [0.85, 'Who took the brake off?']],
    [[0.12, 'Is this thing moving?'], [0.55, 'It is moving!'], [0.85, 'Lovely breeze, though.']],
  ] },
  goat: { v: 3.6, size: 2.1, touch: 'Gerald\'s cousin has paid you for the fuel.', say: [
    [[0.15, 'Meh.'], [0.6, 'Meeeeeh!']], [[0.15, 'Meh?'], [0.5, 'MEH.']],
  ] },
  thief: { v: 3.1, size: 2, touch: 'He dropped some of what he stole. It was yours.', say: [
    [[0.12, 'It is a souvenir!'], [0.6, 'It is for my mother!']], [[0.12, 'I found it!'], [0.6, 'It was in the ground! That is my office!']],
  ] },
  bath: { v: 4.4, size: 1.9, touch: 'They threw you a rubber duck, and some money.', say: [
    [[0.12, 'Out of the way! We cannot steer!'], [0.55, 'Try the taps!'], [0.85, 'That was the hot one!']],
    [[0.12, 'Is this the regatta?'], [0.55, 'We are winning!'], [0.85, 'There is no water, Malcolm.']],
  ] },
  balloon: { v: 2, size: 2.1, up: 8.5, touch: '', say: [
    [[0.1, 'DO NOT MIND US. JUST INSPECTING.'], [0.42, 'VERY GOOD. HAVE A BISCUIT.'], [0.72, 'HOW DO WE GET DOWN?']],
    [[0.1, 'THE COMMITTEE CAN SEE EVERYTHING FROM HERE.'], [0.42, 'EXCEPT THE WAY DOWN.'], [0.72, 'IS THAT THE SEA?']],
  ] },
  spin: { v: 0, size: 2.05, life: 9, touch: 'You helped by watching.', say: [
    [[0.05, 'Stand back. I have had a lesson.'], [0.4, 'Oh no.'], [0.62, 'Oh no no no no no'], [0.88, 'Did it go in?']],
    [[0.05, 'All in the hips, they said.'], [0.4, 'Too much hips!'], [0.88, 'Send a rope. And my ball.']],
  ] },
  gnome: { v: 0, size: 0.95, life: 75, touch: 'The gnome has given you a button. It is a good button.', say: [[]] },
};
/** The gnome never speaks. This is what the Committee has to say about him. */
export const GNOME_NEWS = ['There is a gnome behind you. We do not own a gnome.', 'The gnome is closer than he was. Nobody has seen him walk.', 'The gnome would like it known that he was here first.', 'We have counted the gnomes. There is one more than there was.'];
