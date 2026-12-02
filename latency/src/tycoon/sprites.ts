/* Sprites: Kenney "Mini Characters" and "Emotes" packs, both CC0 (public domain).
   License files sit next to the images in ./sprites. Vite inlines them into the build. */
const people = import.meta.glob("./sprites/people/*.png", { eager: true, import: "default" }) as Record<string, string>;
const emotes = import.meta.glob("./sprites/emotes/*.png", { eager: true, import: "default" }) as Record<string, string>;

export const PEOPLE: string[] = Object.entries(people).filter(([k]) => !k.endsWith("worker.png") && !k.endsWith("robot.png")).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
export const BOSS: string = people["./sprites/people/robot.png"];
export type EmoteName = "faceAngry" | "faceHappy" | "faceSad" | "cash" | "dots3" | "heart" | "exclamation" | "question" | "sleeps" | "idea";
export const emote = (n: EmoteName): string => emotes[`./sprites/emotes/${n}.png`];
/** each customer keeps the same look for the whole shift */
export const look = (id: number, seed: number) => PEOPLE[(id * 7 + seed) % PEOPLE.length];
