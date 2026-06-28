export type TrainEntry = {
  trainNumber: string;
  hour: number;
  minute: number;
  destination: string;
  isPeak: boolean;
};

export type ScheduleEntry = {
  trainNumber: string;
  hour: number;
  minute: number;
  origin: string;
  isPeak: boolean;
};

export const departures: TrainEntry[] = [
  { trainNumber: "701", hour: 0, minute: 15, destination: "Penn Station", isPeak: false },
  { trainNumber: "703", hour: 1, minute: 4, destination: "Penn Station", isPeak: false },
  { trainNumber: "705", hour: 2, minute: 3, destination: "Penn Station", isPeak: false },
  { trainNumber: "707", hour: 3, minute: 43, destination: "Penn Station", isPeak: false },
  { trainNumber: "709", hour: 4, minute: 56, destination: "Penn Station", isPeak: false },
  { trainNumber: "711", hour: 5, minute: 19, destination: "Penn Station", isPeak: false },
  { trainNumber: "713", hour: 5, minute: 49, destination: "Penn Station", isPeak: false },
  { trainNumber: "717", hour: 6, minute: 21, destination: "Penn Station", isPeak: false },
  { trainNumber: "719", hour: 6, minute: 36, destination: "Penn Station", isPeak: true },
  { trainNumber: "721", hour: 7, minute: 4, destination: "Penn Station", isPeak: true },
  { trainNumber: "723", hour: 7, minute: 31, destination: "Penn Station", isPeak: true },
  { trainNumber: "725", hour: 7, minute: 47, destination: "Penn Station", isPeak: true },
  { trainNumber: "727", hour: 8, minute: 32, destination: "Penn Station", isPeak: true },
  { trainNumber: "729", hour: 8, minute: 45, destination: "Penn Station", isPeak: false },
  { trainNumber: "731", hour: 9, minute: 7, destination: "Penn Station", isPeak: false },
  { trainNumber: "737", hour: 10, minute: 7, destination: "Penn Station", isPeak: false },
  { trainNumber: "739", hour: 11, minute: 7, destination: "Penn Station", isPeak: false },
  { trainNumber: "751", hour: 12, minute: 7, destination: "Penn Station", isPeak: false },
  { trainNumber: "753", hour: 13, minute: 7, destination: "Penn Station", isPeak: false },
  { trainNumber: "755", hour: 14, minute: 4, destination: "Penn Station", isPeak: false },
  { trainNumber: "799", hour: 14, minute: 58, destination: "Penn Station", isPeak: false },
  { trainNumber: "757", hour: 15, minute: 56, destination: "Penn Station", isPeak: false },
  { trainNumber: "761", hour: 17, minute: 0, destination: "Penn Station", isPeak: false },
  { trainNumber: "763", hour: 18, minute: 3, destination: "Penn Station", isPeak: false },
  { trainNumber: "767", hour: 19, minute: 9, destination: "Penn Station", isPeak: false },
  { trainNumber: "769", hour: 19, minute: 52, destination: "Penn Station", isPeak: false },
  { trainNumber: "771", hour: 20, minute: 48, destination: "Penn Station", isPeak: false },
  { trainNumber: "773", hour: 21, minute: 59, destination: "Penn Station", isPeak: false },
  { trainNumber: "775", hour: 22, minute: 55, destination: "Penn Station", isPeak: false },
];

export const arrivals: ScheduleEntry[] = [
  { trainNumber: "788", hour: 0, minute: 49, origin: "Penn Station", isPeak: false },
  { trainNumber: "702", hour: 1, minute: 45, origin: "Penn Station", isPeak: false },
  { trainNumber: "704", hour: 2, minute: 28, origin: "Penn Station", isPeak: false },
  { trainNumber: "706", hour: 3, minute: 29, origin: "Penn Station", isPeak: false },
  { trainNumber: "710", hour: 6, minute: 17, origin: "Penn Station", isPeak: false },
  { trainNumber: "712", hour: 7, minute: 26, origin: "Penn Station", isPeak: false },
  { trainNumber: "714", hour: 8, minute: 30, origin: "Penn Station", isPeak: false },
  { trainNumber: "716", hour: 9, minute: 28, origin: "Penn Station", isPeak: false },
  { trainNumber: "718", hour: 10, minute: 49, origin: "Penn Station", isPeak: false },
  { trainNumber: "722", hour: 11, minute: 49, origin: "Penn Station", isPeak: false },
  { trainNumber: "724", hour: 12, minute: 49, origin: "Penn Station", isPeak: false },
  { trainNumber: "750", hour: 13, minute: 49, origin: "Penn Station", isPeak: false },
  { trainNumber: "752", hour: 14, minute: 49, origin: "Penn Station", isPeak: false },
  { trainNumber: "754", hour: 15, minute: 34, origin: "Penn Station", isPeak: false },
  { trainNumber: "756", hour: 16, minute: 29, origin: "Penn Station", isPeak: true },
  { trainNumber: "758", hour: 16, minute: 56, origin: "Penn Station", isPeak: true },
  { trainNumber: "760", hour: 17, minute: 27, origin: "Penn Station", isPeak: true },
  { trainNumber: "762", hour: 17, minute: 52, origin: "Penn Station", isPeak: true },
  { trainNumber: "766", hour: 18, minute: 27, origin: "Penn Station", isPeak: true },
  { trainNumber: "768", hour: 18, minute: 41, origin: "Penn Station", isPeak: true },
  { trainNumber: "770", hour: 18, minute: 55, origin: "Penn Station", isPeak: true },
  { trainNumber: "772", hour: 19, minute: 31, origin: "Penn Station", isPeak: false },
  { trainNumber: "774", hour: 19, minute: 43, origin: "Penn Station", isPeak: false },
  { trainNumber: "778", hour: 20, minute: 11, origin: "Penn Station", isPeak: false },
  { trainNumber: "780", hour: 20, minute: 45, origin: "Penn Station", isPeak: false },
  { trainNumber: "782", hour: 21, minute: 38, origin: "Penn Station", isPeak: false },
  { trainNumber: "784", hour: 22, minute: 38, origin: "Penn Station", isPeak: false },
  { trainNumber: "786", hour: 23, minute: 48, origin: "Penn Station", isPeak: false },
];
