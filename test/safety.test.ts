import { encode } from "uqr";
import { describe, expect, it } from "vitest";
import { BAG_IDS } from "@/data/bag";
import { TOPICS } from "@/data/first-aid";
import { CRATER, LABELS, SHELTERS, ZONES } from "@/data/merapi";
import { PACKS } from "@/data/packs";
import { cardRows, cardText } from "@/lib/card";
import { distance, move } from "@/lib/geo";
import { NOBODY } from "@/lib/message";
import { inFallout, SAFE_SHELTERS, shapes, sheltersFrom, zoneAt } from "@/lib/zones";
import { wrap } from "@/lib/picture";
import { restoreBag } from "@/stores/bag";
import { restore } from "@/stores/help";

describe("hazard zones of Merapi", () => {
  it("knows places that everybody knows", () => {
    expect(zoneAt(CRATER)).toBe(3);
    // The trail from Selo starts in the second zone and enters the third one below the first post.
    expect(zoneAt(PACKS.merapi.track.points[0]!, 0)).toBe(2);
    expect(zoneAt(PACKS.merapi.track.points[60]!, 0)).toBe(3);
    // The palace of Yogyakarta and the airport lie outside.
    expect(zoneAt({ lat: -7.8053, lon: 110.3642 })).toBe(0);
    // Kinahrejo, the village that was destroyed in 2010.
    expect(zoneAt({ lat: -7.5945, lon: 110.4475 })).toBe(3);
  });
  it("agrees with the disaster agency about each of the 52 shelters", () => {
    expect(SHELTERS).toHaveLength(52);
    for (const shelter of SHELTERS) expect([shelter.name, zoneAt(shelter, 0)]).toEqual([shelter.name, shelter.zone]);
  });
  it("counts the edge of a zone as inside", () => {
    const line = Array.from({ length: 400 }, (_, i) => move({ lat: -7.68, lon: 110.43 }, 90, i * 10));
    const first = (margin: number) => line.findIndex((p) => zoneAt(p, margin) > 0);
    expect(first(100)).toBeGreaterThan(0);
    expect((first(0) - first(100)) * 10).toBeGreaterThanOrEqual(80);
  });
  it("draws the circle of falling stones", () => {
    expect(inFallout(move(CRATER, 0, 9_900))).toBe(true);
    expect(inFallout(move(CRATER, 0, 10_100))).toBe(false);
  });
});

describe("the way to a shelter", () => {
  it("offers only shelters outside every zone", () => {
    expect(SAFE_SHELTERS.length).toBeGreaterThan(35);
    expect(SAFE_SHELTERS.some((shelter) => /Gayam|Glagaharjo|Kepuharjo|Umbulharjo/.test(shelter.name))).toBe(false);
  });
  it("leads away from the crater from every side", () => {
    for (let heading = 0; heading < 360; heading += 15) {
      for (const km of [2, 5, 9, 14, 22, 30]) {
        const from = move(CRATER, heading, km * 1_000);
        for (const way of sheltersFrom(from)) {
          for (let t = 0; t <= 1; t += 0.02) {
            const at = { lat: from.lat + (way.lat - from.lat) * t, lon: from.lon + (way.lon - from.lon) * t };
            expect(distance(at, CRATER)).toBeGreaterThan((km <= 12 ? km : Math.max(12, km - 2)) * 1_000 - 150);
          }
        }
      }
    }
  });
  it("sends nobody from Selo across the volcano", () => expect(sheltersFrom(PACKS.merapi.track.points[0]!)).toEqual([]));
  it("sends nobody from the city back towards the volcano", () => expect(sheltersFrom({ lat: -7.7828, lon: 110.3671 })).toEqual([]));
  it("finds the nearest ones from Kaliurang", () => {
    const ways = sheltersFrom({ lat: -7.5975, lon: 110.4262 });
    expect(ways).toHaveLength(4);
    expect(ways[0]!.metres).toBeLessThan(9_000);
    expect(ways.every((way) => zoneAt(way) === 0)).toBe(true);
  });
});

describe("the medical card", () => {
  const person = { ...NOBODY, name: "Sari Dewi", born: "12 May 1994", blood: "O+", allergies: "Penicillin", medicines: "Salbutamol", conditions: "Asthma" };
  const contacts = [{ id: "1", name: "Budi", number: "+6281234567890" }, { id: "2", name: "Ibu", number: "+6281200000000" }, { id: "3", name: "Third", number: "+6281100000000" }];
  it("holds what was filled in, the urgent first, and two people to call", () => {
    expect(cardText(cardRows(person, contacts))).toBe("KARTU DARURAT / ICE\nNama: Sari Dewi\nLahir: 12 May 1994\nGol. darah: O+\nAlergi: Penicillin\nPenyakit: Asthma\nObat rutin: Salbutamol\nHubungi: Budi +6281234567890\nHubungi: Ibu +6281200000000");
    expect(cardRows(NOBODY, [])).toEqual([]);
  });
  it("still fits into a code that a phone can read when every field is full", () => {
    const full = { name: "N".repeat(40), born: "B".repeat(20), blood: "AB+", allergies: "A".repeat(80), conditions: "C".repeat(80), medicines: "M".repeat(80), note: "O".repeat(80) };
    expect(encode(cardText(cardRows(full, contacts)), { ecc: "M" }).version).toBeLessThanOrEqual(18);
  });
  it("reads a card of an earlier release, and throws away what is broken", () => {
    expect(restore({ person: { name: "Sari", blood: "O+", note: "x" }, people: 2 }).person).toEqual({ ...NOBODY, name: "Sari", blood: "O+", note: "x" });
    expect(restore({ person: { name: 7, blood: "Z", allergies: "a".repeat(500) }, contacts: [{ number: "javascript:alert(1)" }, null] })).toMatchObject({ person: { name: "", blood: "", allergies: "a".repeat(80) }, contacts: [], people: 1 });
  });
});

describe("the guides", () => {
  it("have steps, warnings and a source for each topic", () => {
    expect(new Set(TOPICS.map((topic) => topic.id)).size).toBe(TOPICS.length);
    for (const topic of TOPICS) {
      expect(topic.steps.length).toBeGreaterThan(3);
      expect(topic.never.length).toBeGreaterThan(0);
      for (const { url } of topic.sources) expect(url).toMatch(/^https:\/\//);
      expect(topic.sources.length).toBeGreaterThan(0);
    }
  });
  it("have no two things in the bag with one name", () => expect(new Set(BAG_IDS).size).toBe(BAG_IDS.length));
});

describe("the picture for the lock screen", () => {
  const fits = (part: string) => part.length <= 10;
  it("breaks lines at words, and long words anywhere", () => {
    expect(wrap("Salbutamol 2 puffs", fits)).toEqual(["Salbutamol", "2 puffs"]);
    expect(wrap("ab Hippopotamuses", fits)).toEqual(["ab", "Hippopotam", "uses"]);
    expect(wrap("", fits)).toEqual([]);
  });
});

describe("the emergency bag", () => {
  it("reads back only what is still on the list", () => {
    expect(restoreBag({ packed: ["water", "gone", 3], people: 4, at: 7 })).toEqual({ packed: ["water"], people: 4, at: 7 });
    expect(restoreBag({ packed: "all", people: -2, at: "x" })).toEqual({ packed: [], people: 1, at: null });
    expect(restoreBag(null)).toEqual({ packed: [], people: 1, at: null });
  });
});

describe("shapes for the map", () => {
  it("writes the name of a zone inside that zone", () => {
    // The letters are about 3 km wide on the map.
    const ends = (at: { lat: number; lon: number }) => [at, { lat: at.lat, lon: at.lon + 0.03 }].map((p) => zoneAt(p, 0));
    expect(ends(LABELS[0]!)).toEqual([3, 3]);
    expect(ends(LABELS[1]!)).toEqual([2, 2]);
    expect(Math.max(...ends(LABELS[2]!))).toBeLessThan(2);
  });
  it("puts a hole behind its outline", () => {
    expect(shapes(ZONES[1]).map((shape) => shape.length)).toEqual([2, 1, 1, 1, 1, 1, 1]);
    expect(shapes(ZONES[3])).toHaveLength(1);
  });
});
