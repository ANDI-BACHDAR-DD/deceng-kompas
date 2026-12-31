import { describe, expect, it } from "vitest";
import { advice, between, calm, headingOf } from "@/lib/compass";
import { declination, field } from "@/lib/magnetic";
import { compose, NOBODY, parts, phoneNumber, smsLink, type Report } from "@/lib/message";
import { DOT, isOn, roundLength, SOS, SOS_LENGTH, untilChange } from "@/lib/morse";

describe("the magnetic field", () => {
  // The test values that NOAA publishes with the model: year, km, latitude, longitude, north, east, down, declination.
  it.each([
    [2025, 0, 80, 0, 6521.6, 145.9, 54791.5, 1.28], [2025, 0, 0, 120, 39677.8, -109.6, -10580.2, -0.16], [2025, 0, -80, 240, 6117.5, 15751.9, -52022.5, 68.78],
    [2025, 100, 80, 0, 6216, 92.4, 52598.8, 0.85], [2025, 100, 0, 120, 37688.6, -96.2, -10152.1, -0.15], [2025, 100, -80, 240, 5907.6, 14780.3, -49540.7, 68.21],
    [2027.5, 0, 80, 0, 6500.8, 294.5, 54869.4, 2.59], [2027.5, 0, 0, 120, 39701.6, -167.4, -10381.8, -0.24], [2027.5, 0, -80, 240, 6200.7, 15730.3, -51783.7, 68.49],
    [2027.5, 100, 80, 0, 6196.7, 233.8, 52670.5, 2.16], [2027.5, 100, 0, 120, 37711.5, -148.7, -9969.8, -0.23], [2027.5, 100, -80, 240, 5984, 14760.1, -49317.7, 67.93],
  ])("agrees with NOAA in %f at %f km, %f, %f", (year, km, lat, lon, north, east, down, angle) => {
    const here = field({ lat, lon }, km, year);
    expect(Math.abs(here.north - north)).toBeLessThan(0.06);
    expect(Math.abs(here.east - east)).toBeLessThan(0.06);
    expect(Math.abs(here.down - down)).toBeLessThan(0.06);
    expect(Math.abs((Math.atan2(here.east, here.north) * 180) / Math.PI - angle)).toBeLessThan(0.006);
  });
  it("knows that a needle on Merapi points less than one degree east", () => expect(declination({ lat: -7.54, lon: 110.4464 }, 2_900, Date.UTC(2026, 11, 31))).toBeCloseTo(0.78, 1));
});

describe("the compass", () => {
  it("reads a phone that lies flat", () => {
    for (const heading of [0, 45, 90, 200, 315]) expect(between(headingOf(360 - heading, 0, 0)!, heading)).toBeCloseTo(0, 6);
  });
  it("reads the same heading while the phone is raised", () => {
    for (const beta of [0, 20, 45, 70, 90]) expect(between(headingOf(360 - 130, beta, 0)!, 130)).toBeCloseTo(0, 6);
  });
  it("hardly moves when the hand tips sideways a little", () => expect(Math.abs(between(headingOf(270, 30, 8)!, 90))).toBeLessThan(9));
  it("says nothing when the phone points into the sky", () => expect(headingOf(10, 135, 0)).toBeNull());
  it("calms a shaking needle and takes the short way over north", () => {
    expect(calm(null, 350, 0)).toBe(350);
    const step = calm(350, 10, 0.02);
    expect(step).toBeGreaterThan(350);
    expect(step).toBeLessThan(355);
    let heading = 350;
    for (let i = 0; i < 60; i++) heading = calm(heading, 10, 0.02);
    expect(Math.abs(between(heading, 10))).toBeLessThan(0.1);
    expect(calm(350, 100, 5)).toBe(100);
  });
  it("tells which way to turn", () => {
    expect(advice(between(350, 20))).toBe("30° to the right");
    expect(advice(between(20, 350))).toBe("30° to the left");
    expect(advice(between(10, 13))).toBe("Straight ahead");
    expect(advice(between(0, 178))).toBe("Behind you");
  });
});

describe("SOS in Morse", () => {
  it("is three short, three long, three short, with one dot of silence between them", () => {
    expect(SOS.map(({ from, to }) => Math.round((to - from) / DOT))).toEqual([1, 1, 1, 3, 3, 3, 1, 1, 1]);
    SOS.slice(1).forEach(({ from }, i) => expect(from - SOS[i]!.to).toBeCloseTo(DOT, 9));
    expect(SOS_LENGTH).toBeCloseTo(23 * DOT, 9);
  });
  it("flashes less than three times in any second", () => {
    for (let start = 0; start < roundLength("steady") * 2; start += 0.01) {
      let flashes = 0;
      for (let t = start; t < start + 1; t += 0.005) if (isOn(t, "steady") && !isOn(t - 0.005, "steady")) flashes++;
      expect(flashes).toBeLessThanOrEqual(3);
    }
    expect(1 / (2 * DOT)).toBeLessThan(3);
  });
  it("knows when the signal changes next", () => {
    for (const pace of ["steady", "listen"] as const) {
      let t = 0;
      for (let i = 0; i < 40; i++) {
        const next = t + untilChange(t, pace);
        expect(next).toBeGreaterThan(t);
        // The signal is the same all the way there, and another one right after it.
        expect(isOn((t + next) / 2, pace)).toBe(isOn(t + 0.002, pace));
        expect(isOn(next + 0.002, pace)).not.toBe(isOn(next - 0.002, pace));
        t = next;
      }
    }
  });
  it("repeats, and leaves time to listen", () => {
    expect(isOn(0.1, "steady")).toBe(true);
    expect(isOn(DOT + 0.1, "steady")).toBe(false);
    expect(isOn(roundLength("steady") + 0.1, "steady")).toBe(true);
    expect(isOn(roundLength("steady") + 0.1, "listen")).toBe(false);
    expect(isOn(30.1, "listen")).toBe(true);
    expect(isOn(-1, "steady")).toBe(false);
  });
});

describe("the message", () => {
  const report: Report = { place: { lat: -7.54, lon: 110.4464, accuracy: 6.4, at: Date.UTC(2026, 11, 31, 10, 5), height: 2_484.4 }, trail: { name: "Merapi, New Selo", along: 1_880, start: "New Selo" }, person: { ...NOBODY, name: "Sari", blood: "O+" }, people: 3, practice: false, offset: 420 };
  it("says what, where, when and who, in Indonesian", () => {
    expect(compose(report, "id")).toBe(`SOS. Butuh bantuan SAR. Tolong telepon 115.\nPosisi 31/12 17:05 WIB, akurasi 6 m:\n7 32'24.0"S 110 26'47.0"E\nUTM 49M 438926 9166516\nTinggi 2484 m\nJalur Merapi, New Selo, 1.88 km dari New Selo\nSari, 3 orang, Gol. darah O+\nhttps://maps.google.com/?q=-7.54000,110.44640`);
  });
  it("says when it is only the last known place", () => expect(compose({ ...report, place: { ...report.place!, accuracy: null } }, "id")).toContain("Posisi terakhir 31/12 17:05 WIB:"));
  it("fits into two messages", () => { expect(parts(compose(report, "id"))).toBe(2); expect(parts(compose(report, "en"))).toBe(2); });
  it("can't be mistaken for an emergency when it is practice", () => {
    const text = compose({ ...report, practice: true }, "id");
    expect(text.startsWith("LATIHAN, BUKAN DARURAT.")).toBe(true);
    expect(text).not.toMatch(/SOS|115/);
  });
  it("works without a position", () => expect(compose({ ...report, place: null, trail: { ...report.trail, along: null } }, "en")).toContain("No GPS position yet."));
  it("counts what the network counts", () => {
    expect(parts("a".repeat(160))).toBe(1);
    expect(parts("a".repeat(161))).toBe(2);
    expect(parts("°".repeat(71))).toBe(2);
    expect(parts(`${"a".repeat(159)}€`)).toBe(2);
  });
  it("builds the link and cleans numbers", () => {
    expect(smsLink("+62812", "a b&c\n1")).toBe("sms:+62812?&body=a%20b%26c%0A1");
    expect(["0812-3456-7890", "+62 812 3456 7890", "62 81234567890", "81234567890", "0062 81234567890"].map(phoneNumber)).toEqual(Array(5).fill("+6281234567890"));
    expect(["", "12", "abc", "0812", "+1"].map(phoneNumber)).toEqual(Array(5).fill(null));
  });
});
