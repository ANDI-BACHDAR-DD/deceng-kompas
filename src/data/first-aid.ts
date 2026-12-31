export type Topic = {
  id: string;
  title: string;
  /** How to recognise it. */
  signs: string;
  steps: readonly string[];
  never: readonly string[];
  urgent: string;
  sources: readonly { label: string; url: string }[];
};

/** Short on purpose: it is read with cold hands. Every topic follows the guideline that it names. */
export const TOPICS: readonly Topic[] = [
  {
    id: "cpr",
    title: "Not breathing",
    signs: "Does not answer, and does not breathe normally. Single gasps are not breathing.",
    steps: ["Call 115 or 119, or send somebody. Put the phone on speaker.", "Lay the person flat on the back, on hard ground.", "Put one hand on the other in the middle of the chest, arms straight.", "Press 5 to 6 cm deep, 100 to 120 times a minute. Let the chest come up fully each time.", "If you have learned it: after 30 presses give 2 breaths. If not, keep pressing without breaths.", "Change over every 2 minutes if somebody can help."],
    never: ["Don't stop to look for a pulse, except when the person is very cold: then check breathing and pulse for a full minute first."],
    urgent: "Go on until the person moves, help takes over, or you can't any more.",
    sources: [{ label: "Resuscitation Council UK, 2025", url: "https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-basic-life-support-guidelines" }],
  },
  {
    id: "bleeding",
    title: "Heavy bleeding",
    signs: "Blood that spurts, pools on the ground, or soaks through a cloth.",
    steps: ["Press hard on the wound with a clean cloth, straight away. Press where it bleeds most.", "Pack a deep wound with cloth, and keep pressing.", "When it slows, wrap a tight bandage over the cloth.", "If an arm or leg goes on bleeding: a tourniquet 5 to 7 cm above the wound, not over a joint. Tighten it until the bleeding stops.", "Write the time on the tourniquet or on the skin.", "Lay the person flat and keep them warm."],
    never: ["Don't loosen a tourniquet again. Only a medical worker does that.", "Don't pull out something that is stuck in the wound. Press beside it."],
    urgent: "Always an emergency.",
    sources: [{ label: "Resuscitation Council UK, 2025", url: "https://www.resus.org.uk/library/2025-resuscitation-guidelines/first-aid-guidelines" }],
  },
  {
    id: "cold",
    title: "Hypothermia",
    signs: "Shivering and clumsy hands at first. Later confusion, slurred speech, and the shivering stops. That is worse, not better.",
    steps: ["Get out of the wind and rain. Put a mat, a rope or a rucksack between the person and the ground.", "Wrap them up: something windproof outside, dry layers inside, head and neck too.", "Leave wet clothes on, under the wrapping, until you are in a warm place.", "Put warm bottles or heat packs on chest, armpits and back, with cloth between them and the skin.", "Awake, alert and shivering: warm sweet drinks and food. Rest for 30 minutes before walking.", "Confused, or no longer shivering: keep them lying flat, handle them very gently, and call for rescue."],
    never: ["No food or drink for somebody who is confused or sleepy.", "Don't let a confused person walk, and don't rub arms and legs."],
    urgent: "An emergency as soon as shivering stops, or if there is no improvement in 30 minutes.",
    sources: [{ label: "Wilderness Medical Society, through American Family Physician", url: "https://www.aafp.org/pubs/afp/issues/2020/1101/p571.html" }],
  },
  {
    id: "fracture",
    title: "Broken bone",
    signs: "Strong pain, swelling, a strange angle, or no weight can be put on it.",
    steps: ["Keep the person still. Support the limb in the position in which you found it.", "Take off rings and watches before it swells.", "Cover an open wound with a clean cloth. Press around a bone that sticks out, not on it.", "If you have to move: pad a trekking pole or stick, and tie it above and below the break. A leg can be tied to the other one.", "Check fingers or toes every few minutes. If they turn cold, pale or numb, loosen the ties."],
    never: ["Don't straighten it and don't push a bone back.", "After a fall on head, neck or back: don't move the person, unless the place itself is dangerous."],
    urgent: "An emergency with an open wound, a thigh, a hip, the back or the neck.",
    sources: [{ label: "St John Ambulance", url: "https://www.sja.org.uk/first-aid-advice/fractures-and-broken-bones/" }, { label: "MedlinePlus", url: "https://medlineplus.gov/ency/article/000040.htm" }],
  },
  {
    id: "snake",
    title: "Snakebite",
    signs: "One or two small holes, pain, swelling. Sometimes heavy eyelids or trouble breathing, even hours later.",
    steps: ["Go a few steps away from the snake. Remember its colour, or take a photo from a distance.", "Take off rings, bracelets and tight shoes near the bite.", "Lay the person down. Splint the whole limb like a broken bone, so that it does not move.", "Carry them to a hospital as fast as is safe. Walking spreads the venom.", "If they vomit, turn them on the left side. Watch the breathing.", "Paracetamol may be given for pain."],
    never: ["No tight band around the limb, no cutting, no sucking, no herbs, no black stone.", "Don't wait for signs. Antivenom works best early."],
    urgent: "Every snakebite goes to a hospital.",
    sources: [{ label: "World Health Organization", url: "https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment" }],
  },
  {
    id: "burn",
    title: "Burns",
    signs: "Red skin, blisters, or skin that is white, brown or numb. From fire, a stove, hot ash or steam.",
    steps: ["Get away from the heat.", "Pour cool water over the burn for 20 minutes. It still helps up to 3 hours later.", "Take off rings and clothes near it, unless they stick to the skin.", "Lay cling film or a clean plastic bag loosely over it.", "Keep the rest of the body warm."],
    never: ["No ice, toothpaste, butter, oil or cream.", "Don't open blisters."],
    urgent: "An emergency if it is larger than the person's hand, on face, hands or joints, or if hot gas was breathed in.",
    sources: [{ label: "NHS", url: "https://www.nhs.uk/conditions/burns-and-scalds/" }],
  },
  {
    id: "altitude",
    title: "Altitude sickness",
    signs: "Headache, nausea and tiredness above about 2,500 m, as on the ridge of Rinjani or Merbabu.",
    steps: ["Stop climbing. Rest, and drink as usual.", "Go on only when all signs are gone.", "If it gets worse while resting, go down.", "Confused, or walks as if drunk: go down at once, also at night, and never alone.", "Out of breath while sitting still, or coughs up foam: go down at once and keep them warm."],
    never: ["Never sleep higher with a headache from altitude.", "Don't leave the person alone."],
    urgent: "Confusion, staggering, or no breath at rest can kill within hours. Going down is the treatment.",
    sources: [{ label: "CDC Yellow Book, 2026", url: "https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/high-altitude-travel-and-altitude-illness.html" }],
  },
  {
    id: "ash",
    title: "Volcanic ash",
    signs: "Grey dust in the air, burning eyes, coughing.",
    steps: ["Go inside. Close doors and windows, and switch off fans.", "Outside: an N95 mask, long sleeves and goggles. Without an N95 mask, a cloth is better than nothing.", "Take out contact lenses.", "Stay out of river valleys. Rain turns fresh ash into lahars.", "Sweep ash off the roof if you can do it safely, because it is heavy."],
    never: ["Don't drive in thick ash, unless you have to get away.", "A mask does not stop gas. If it smells or stings, leave."],
    urgent: "Get help for trouble breathing, above all with asthma.",
    sources: [{ label: "CDC", url: "https://www.cdc.gov/volcanoes/safety/protecting-yourself-during-a-volcanic-eruption-safety.html" }],
  },
  {
    id: "quake",
    title: "Earthquake",
    signs: "The ground shakes. More shocks can follow for days.",
    steps: ["Inside: get under a strong table and protect your head. When it stops, walk out by the stairs.", "Outside: go to open ground, away from walls, poles and trees.", "On a mountain: get away from cliffs, gullies and steep slopes. Protect your head from stones.", "After the shaking, expect more of it. Stay out of cracked buildings.", "At the coast: a long or strong quake means go uphill at once, without waiting for a siren."],
    never: ["No lifts.", "Don't run while things are falling."],
    urgent: "Call 115 for somebody who is trapped.",
    sources: [{ label: "BNPB", url: "https://luk.tsipil.ugm.ac.id/artikel/2017BNPB-BukuSakuTanggapTangkasTangguhBencana.pdf" }],
  },
];
