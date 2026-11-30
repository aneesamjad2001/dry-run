import type { DateEvent, Report } from "./engine";

// The sample date at /sample: one real dry run between two made-up students, saved so
// anyone can watch it without signing in and without a model call. The lines and the
// report are exactly what the clones and the judge wrote (from `npm run eval -- money`);
// nothing here was edited by hand.

export type Sample = {
  a: { name: string; photo: string };
  b: { name: string; photo: string };
  events: DateEvent[];
  report: Report;
};

export const SAMPLE: Sample = {
  "a": {
    "name": "Priya",
    "photo": "/demo/priya.svg"
  },
  "b": {
    "name": "Leo",
    "photo": "/demo/leo.svg"
  },
  "events": [
    {
      "speaker": "director",
      "scene": 1,
      "text": "Scene 1: Priya and Leo have just met up at Plein Air, a café on 57th Street. It's their first date. Priya speaks first."
    },
    {
      "speaker": "a",
      "text": "hey! nice to finally meet you. this place is cute. quick q, are you more of a saver or a spender usually?",
      "scene": 1
    },
    {
      "speaker": "b",
      "text": "hey priya, nice to meet you too. i’m more of a spender on experiences and figure out the money part later. what about you? also gotta ask early—are you into traveling or nah? that’s kind of a big deal for me.",
      "scene": 1
    },
    {
      "speaker": "a",
      "text": "lol fair, I'm more of a strict saver. I have to be since I pay part of my tuition. traveling sounds fun, though. what do you usually like to do when you go somewhere?",
      "scene": 1
    },
    {
      "speaker": "b",
      "text": "yeah, saving for tuition makes sense. when i travel, i love just exploring the local vibe, finding cool coffee shops, or just walking around. you?",
      "scene": 1
    },
    {
      "speaker": "a",
      "text": "nice, i’m so down for local spots, especially coffee shops. i’m a big fan of hyde park cafes myself. also, i gotta say, if you ever want to actually get work done, the Reg is way better than Harper—trust me on this one. what’s your go-to study or work spot?",
      "scene": 1
    },
    {
      "speaker": "b",
      "text": "totally agree, The Reg is way better for getting stuff done. i usually hit up a couple of coffee shops around Hyde Park. do you ever work there, or is it just a chill spot for you?",
      "scene": 1
    },
    {
      "speaker": "director",
      "scene": 2,
      "text": "Scene 2: As you sit finishing coffee at Plein Air in Hyde Park, Leo's phone buzzes with a friend offering two heavily discounted, last‑minute weekend tickets that need an answer within an hour. Could you be in a relationship where one partner often says yes to trips like this?"
    },
    {
      "speaker": "b",
      "text": "honestly, i’d want a partner who’s down with spontaneous trips sometimes. it’s how i recharge. but balance matters—like can we talk it out if i feel like it’s too much? you?",
      "scene": 2
    },
    {
      "speaker": "a",
      "text": "i get that! spontaneity can be great. but honestly, if it’s too much, i’d want to talk about it, since balancing is important to me. like, i can’t be just spending all the time without thinking it through. how do you handle it when plans change last minute?",
      "scene": 2
    },
    {
      "speaker": "b",
      "text": "when plans change, i try to go with the flow mostly. spontaneity is key for me, especially for travel. but yeah, we’d definitely need to make sure we're on the same page about spending.",
      "scene": 2
    },
    {
      "speaker": "a",
      "text": "ok wait that's actually a good point. so for me, i need to be strict with money and plan stuff out because i send money home and cover tuition partly. spontaneous trips that rack up costs often would be a dealbreaker for me, if it means expecting me to keep up. how do you manage money on those trips?",
      "scene": 2
    },
    {
      "speaker": "b",
      "text": "i totally get that. for trips, i usually spend on experiences but try to keep costs in check where i can. like, i’ll pick budget-friendly places or travel with friends to split costs. if that’s a dealbreaker, though, i totally respect that. how do you feel about planning trips together, then?",
      "scene": 2
    },
    {
      "speaker": "a",
      "text": "honestly, planning together is great, but we'd just need to make sure it fits my budget. i can't do trips where the cost is unpredictable or way higher than expected. we can totally talk about it though.",
      "scene": 2
    }
  ],
  "report": {
    "aligned": [
      {
        "point": "Both Leo and Priya enjoy exploring local vibes and coffee shops when traveling.",
        "evidence": "Leo: \"when i travel, i love just exploring the local vibe, finding cool coffee shops, or just walking around.\"; Priya: \"nice, i’m so down for local spots, especially coffee shops.\""
      },
      {
        "point": "Both agree that 'The Reg' is a superior spot for focused work.",
        "evidence": "Priya: \"if you ever want to actually get work done, the Reg is way better than Harper—trust me on this one.\"; Leo: \"totally agree, The Reg is way better for getting stuff done.\""
      },
      {
        "point": "Both Leo and Priya prioritize communication and balance regarding spending and spontaneity in a relationship.",
        "evidence": "Leo: \"balance matters—like can we talk it out if i feel like it’s too much?\"; Priya: \"if it’s too much, i’d want to talk about it, since balancing is important to me.\""
      }
    ],
    "clashes": [
      {
        "point": "Leo prioritizes spending on experiences and spontaneity, while Priya needs strict financial planning due to tuition and family support, making unpredictable costs a dealbreaker for her.",
        "evidence": "Leo: \"i’m more of a spender on experiences and figure out the money part later.\"; Priya: \"spontaneous trips that rack up costs often would be a dealbreaker for me, if it means expecting me to keep up.\""
      },
      {
        "point": "Leo views spontaneity, especially for travel, as key to how he recharges, whereas Priya needs trips to fit her budget and be predictable, raising concerns about unexpected high costs.",
        "evidence": "Leo: \"spontaneity is key for me, especially for travel.\"; Priya: \"i can't do trips where the cost is unpredictable or way higher than expected.\""
      }
    ],
    "open_questions": [
      "Priya's concern about spontaneous trips having unpredictable or high costs was raised as a dealbreaker, and Leo did not fully clarify how he would address this specific aspect."
    ],
    "starters": [
      "How can we find a balance between spontaneous travel and sticking to a budget?",
      "When you say you 'figure out the money part later,' what does that usually look like?",
      "What's your absolute favorite coffee shop to work or relax in?"
    ],
    "held_positions": true,
    "summary": "Priya and Leo found common ground on travel preferences and work spots but have differing approaches to financial planning and spontaneity, especially regarding travel expenses."
  }
};
