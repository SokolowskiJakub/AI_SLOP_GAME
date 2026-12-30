import type { POOLS } from '../../data/artifacts';
import type { Ware } from '../../data/shop';

/** Lines of somebody who has something to give or to sell. */
interface Voice {
  /** At the door, when the hero comes back, and when the hero is barely alive. */
  hello: string[]; again: string[]; weak: string[];
  /** From time to time, while the hero is in the room. */
  talk: string[];
}

/** What the Witch, the Cleric and the keeper of the shop say. Jokes, advice and now and then something serious. */
export interface Sayings {
  witch: Voice & {
    /** On another floor, when the hero has already taken something from her. */
    friend: string[];
    /** For a heart, for a curse, and when the last heart would have to go. */
    sold: string[]; cursed: string[]; poor: string[];
    /** About the thing that has just been taken. */
    things: Record<(typeof POOLS.witch)[number], string>;
  };
  cleric: Voice & {
    /** On another floor, when the hero has already taken something from him. */
    friend: string[];
    given: string[];
    /** He has nothing more to give. */
    tired: string[];
    things: Record<(typeof POOLS.cleric)[number], string>;
  };
  shop: Voice & {
    sold: string[]; poor: string[]; needless: string[]; pawned: string[];
    wares: Record<Ware, string>;
    panic: string; gone: string;
  };
}

export const en: Sayings = {
  witch: {
    hello: [
      'Come closer, dear. The cauldron does not bite.',
      'I smelled a fresh victory. Sit, sit.',
      'At last, a guest who is still breathing.',
      'You look tired. I have something for that.',
      'Wipe your boots, dear. You have boss all over them.',
      'So it was you who made all that noise. I do like noise.',
      'I knew you would come. I also said so yesterday, and the day before.',
      'Mind the frogs. Two of them still write home.',
    ],
    friend: ['Back to me, and not to him. You have taste, dear.', 'The old man is sulking behind his gate. Good.', 'My favourite customer. Also the only one.'],
    again: ['Back already? They always come back.', 'Changed your mind? The price has not.', 'Forgot something, dear? I have it in a jar.'],
    weak: ['You are dripping on my circle, dear.', 'Half dead already? Then you will hardly notice the price.'],
    talk: [
      'This needs more newt. Everything needs more newt.',
      'The recipe says to stir until it screams. It is shy today.',
      'Do not tap on the jar. He is sulking.',
      'The cat chose me. Nobody asked me either.',
      'Everybody wants a love potion. Nobody wants what comes to the door afterwards.',
      'I was young when the bell last rang. I am still young. Do not ask how.',
      'The old man behind the white gate prays for me every night. It tickles.',
      'I asked the mirror how many fingers a hand has. It said: yes.',
      'The gentleman in the big coat owes me six coins and a tail.',
      'Gold? Gold is what people offer when they have nothing to give.',
      'A curse is only a promise that keeps itself.',
      'When there is blood on an altar, I smell it from here. And I do like to say thank you.',
      'They burned my sister for telling the truth. I sell it in small bottles, and they pay.',
      'Something below us is counting the years. I would not want to be there when it finishes.',
    ],
    sold: [
      'A pleasure. For me, mostly.',
      'I will take good care of your heart.',
      'So warm, and still beating.',
      'You will not miss it. Not at once.',
      'Third shelf, next to the others.',
      'Lovely. This one still has some hope in it.',
    ],
    cursed: [
      'Oh, that? You will hardly notice it.',
      'No refunds. The ink is already dry.',
      'Everybody nods, and nobody asks what is in the small print.',
      'It suits you. It suited the last one too.',
      'Do not scratch it. It scratches back.',
    ],
    poor: ['Your last heart? Even I have manners.', 'No, dear. That one you still need.', 'I take hearts, not lives. Lives are another department.'],
    things: {
      frog: 'Be good to him. He used to be a prince, and he will not stop mentioning it.',
      doll: 'Any likeness is entirely intended.',
      drinkme: 'One sip, dear. The last one drank it all, and I am still looking for her.',
      needle: 'Small stitches. The dead notice sloppy work.',
      ink: 'It writes best while it is still warm.',
      hour: 'My favourite hour. The other twenty three only wait for it.',
      venom: 'Now you are as bitter as the rest of us.',
      sixth: 'Put it wherever you like. Nobody counts them anyway.',
      moon: 'The more it hurts, the brighter it shines. That is not only about the moon.',
      stone: 'He looked for it all his life. It was propping up my table.',
      abyss: 'Keep the cork in. If it looks back at you, be polite.',
      broom: 'It pulls a little to the left. You will get used to it, or you will not.',
      giantbone: 'And he was the small one of the family.',
      kiss: 'Not from me, dear. From the bottle.',
      straw: 'He listens, he never argues and he takes every blow. I nearly married him.',
      nail: 'From the inside of the lid. Do not think about it.',
      signature: 'Sign twice. The first one was only for luck.',
      apple: 'A classic. Chew slowly.',
      witchfire: 'Water only makes it laugh.',
      borrowed: 'Somebody else will be a little early for their funeral.',
      medal: 'My side is the pretty one. Never mind what he tells you.',
    },
  },
  cleric: {
    hello: [
      'You are alive. Good. I have run out of prayers for the other case.',
      'It has gone quiet out there. Was that you? Thank you.',
      'Take one thing. The rest is for whoever comes after you.',
      'Forgive me for not getting up at once. I was in the middle of a name.',
      'Come in. You may lower the weapon, everybody here has forgiven you already.',
      'A visitor! The last one was a draught.',
      'Peace be with you. It has not been with anybody else for a while.',
    ],
    friend: ['Her cauldron did not tempt you. I noticed.', 'A friend. I had almost forgotten the word.', 'She hums louder when you are with me. That is envy.'],
    again: ['Still thinking? Take your time. I have eternity, roughly.', 'You came back. That is an answer to a prayer, if only a small one.'],
    weak: ['You are hurt. Sit down, the floor is clean. I had a lot of time.', 'That is a lot of blood to carry on the outside.'],
    talk: [
      'There were forty of us. I say all the names every night, slowly, so that it takes longer.',
      'I had one candle for every day. Then I had half of one.',
      'The moths are the only ones who still come to the service.',
      'I do not know whether anybody listens. I do know what happens when nobody speaks.',
      'The wells ran dry, but the font never did. I have decided not to ask.',
      'I used to preach for three hours. That may be why they all went down there.',
      'Everything in this book is true. Except for the parts I made up with great confidence.',
      'Bow your head at an old shrine, or open a cage. I hear about such things.',
      'She means well, the one with the cauldron. No. No, she does not.',
      'Somebody has to remember what the bell was for. It was for supper.',
      'My knees are older than the rest of me.',
      'If you meet my brothers further down, be quick. They would ask you to.',
    ],
    given: [
      'Go with the light. Results may vary.',
      'It is blessed. That is not a warranty.',
      'May it serve you longer than it served the last one.',
      'Go in peace. Or at least go quickly.',
      'I will add your name tonight. On the list of the living, for a change.',
    ],
    tired: [
      'The candle has burned down. Go on, I will finish in the dark.',
      'All I have left is good advice. When something glows, step aside.',
      'One thing for each. Even saints kept accounts.',
      'Go on. I still have some names to say.',
    ],
    things: {
      holywater: 'I blessed it myself. Twice, to be sure.',
      rosary: 'One bead for every day without a scratch. As you can see, it is as good as new.',
      halo: 'It flickers when you lie. Nobody has kept it lit for long.',
      wings: 'They are small because the angel was small. He did his best.',
      gravelight: 'Nobody should lie in the dark. Not even them.',
      bread: 'Baked a hundred years ago. A miracle or a brick, and both will do.',
      whitecandle: 'It is my last one. Do not thank me, or I will change my mind.',
      indulgence: 'It forgives everything. I would not read the small print aloud.',
      serenity: 'Breathe. The arrow is in a hurry. You are not.',
      stillness: 'Nobody has ever been struck in the middle of a good silence.',
      altarbell: 'It used to ring for supper. They still stop when they hear it.',
      alms: 'Show it to the shopkeeper. They were raised well, all seven of them.',
      penance: 'Half of it was my fault. I wrote that down too.',
      exorcism: 'Read it loudly. The accent does not matter, the confidence does.',
      firstword: 'In the beginning was the word. The second one was usually "ouch".',
      prayer: 'Say it quietly. Everybody else down there is shouting.',
      veil: 'They will not see you. It has worked for me for a hundred years.',
      secondchance: 'I wish I had kept one for myself.',
      pilgrim: 'It has walked further than I ever did. Follow it.',
      cloak: 'My mother made it. Nobody has ever hit me twice in it.',
      medal: 'She has the other side. We do not talk about it.',
    },
  },
  shop: {
    hello: [
      'Good day, fellow human!',
      'Welcome! I also have two legs.',
      'Come in, come in. No cats? Good.',
      'One man, one coat, fair prices.',
      'Look who is still alive! We had a bet. I had a bet. With myself.',
      'Wipe your feet. We licked this floor only this morning.',
      'A customer! Everybody act natural. I said that to myself.',
    ],
    again: ['You again. We missed you. Your purse, mostly.', 'Welcome back! The prices remember you well.', 'Did you forget something? We have not eaten it. Yet.'],
    weak: ['Do not die on the goods, please.', 'You look terrible. We sell hearts, if there are any left.'],
    talk: [
      'Are you buying, or only breathing on the goods?',
      'Nice face. Did you fight with it?',
      'You smell like a hero. That was not a compliment.',
      'Touch it, and it is yours. Chew it, and it is ours.',
      'I am one man. Do not count the tails.',
      'My left leg says hello. I mean: my left leg is perfectly normal.',
      'Who is standing on my ear? I was talking to myself.',
      'This coat belonged to a very tall man. He does not need it now.',
      'All my reviews are genuine. I wrote every one of them myself.',
      'Free advice: when a wall has cracks, show it a bomb.',
      'Free advice: a bomb opens an iron chest too, but only half of the things inside enjoy it.',
      'Free advice: the knight with the shield has a back. Everybody forgets about the back.',
      'Free advice: do not step on spikes. You would be surprised how often we have to say that.',
      'We used to live upstairs. Then the wells ran dry, and upstairs got hungry.',
      'When the bell rings, even we stop chewing.',
    ],
    sold: [
      'A fine choice. Squeak. I mean: thank you.',
      'No refunds. No cats either.',
      'We thank you. I. I thank you.',
      'Gold! And it is not even cheese.',
      'Shall I wrap it? No. We have eaten the paper.',
      'Sold! Write that down, somebody. Somebody who can write.',
    ],
    pawned: [
      'Eight coins. Seven for you, and one more for you. We are honest today.',
      'Lovely. It will look very good on my head. On one of them.',
      'We take everything. Except cats.',
      'Was it cursed? No? Pity. We charge extra for that.',
    ],
    poor: [
      'Come back with more coins. Or with cheese.',
      'That is not enough. All of us counted.',
      'Credit is for humans. Other humans.',
      'For that much you can look at the cushion.',
      'Shoo. Come back rich.',
    ],
    needless: ['You do not need that now. I am honest, for a man.', 'What for? You have nowhere to put it.'],
    wares: {
      heart: 'Fresh. Do not ask whose.',
      armor: 'Only slightly chewed.',
      key: 'We found it in a wall. We find everything in a wall.',
      bomb: 'Not in here, please. We mean it. I mean it.',
      charge: 'We licked the pages. It helps, apparently.',
    },
    panic: 'EVERY MAN FOR HIMSELF!',
    gone: 'There is nobody here. Only a coat.',
  },
};
