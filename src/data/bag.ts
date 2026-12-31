export type BagItem = { id: string; name: string; detail?: string };
/** What a person drinks and cooks with in three days, by the Sphere standards for emergencies: up to 3 litres a day. */
export const LITRES = 9;
export type BagGroup = { title: string; items: readonly BagItem[] };

/** What the disaster agency BNPB asks every family to have ready for three days, and what a mountain adds. */
export const BAG: readonly BagGroup[] = [
  {
    title: "To live on",
    items: [
      { id: "water", name: "Drinking water" },
      { id: "food", name: "Food that keeps", detail: "Biscuits, abon, chocolate, tins, instant noodles" },
      { id: "first-aid", name: "First aid kit", detail: "Bandages, plasters, antiseptic, cling film, a pressure bandage" },
      { id: "medicine", name: "Your own medicines", detail: "For three days, with the dose written on them" },
      { id: "hygiene", name: "Soap, wet wipes, toothbrush" },
    ],
  },
  {
    title: "To be found and to see",
    items: [
      { id: "torch", name: "Torch and spare batteries" },
      { id: "whistle", name: "Whistle", detail: "One for each person" },
      { id: "phone", name: "Phone, charger and power bank" },
      { id: "radio", name: "Small radio and batteries", detail: "For news when the network is down" },
    ],
  },
  {
    title: "To wear",
    items: [
      { id: "clothes", name: "Clothes for three days", detail: "Long sleeves and long trousers against ash" },
      { id: "warm", name: "Jacket, blanket, raincoat" },
      { id: "shoes", name: "Closed shoes" },
      { id: "mask", name: "N95 masks and goggles", detail: "Ash hurts lungs and eyes. No contact lenses" },
      { id: "head", name: "Something hard for the head, and gloves" },
    ],
  },
  {
    title: "Papers and money",
    items: [
      { id: "papers", name: "Papers in a waterproof folder", detail: "KTP, KK, BPJS, birth certificates, land and insurance papers" },
      { id: "cash", name: "Cash in small notes" },
      { id: "photo", name: "A photo of each family member" },
    ],
  },
  {
    title: "Only for a mountain",
    items: [
      { id: "foil", name: "Rescue blanket or bivvy bag" },
      { id: "dry", name: "Dry clothes in a sealed bag", detail: "Not to be worn while walking" },
      { id: "map", name: "Paper map and a compass" },
      { id: "repair", name: "Tape, cord and a knife" },
    ],
  },
];
export const BAG_SOURCE = { label: "BNPB, Buku Saku Tanggap Tangkas Tangguh Menghadapi Bencana", url: "https://luk.tsipil.ugm.ac.id/artikel/2017BNPB-BukuSakuTanggapTangkasTangguhBencana.pdf" };
export const BAG_IDS: readonly string[] = BAG.flatMap((group) => group.items.map((item) => item.id));
