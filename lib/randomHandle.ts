// Reddit-style starter usernames: two words and a number, never a real
// name. Always 3-20 chars of [a-z0-9_], the same rule signUpAction enforces.
const ADJECTIVES = [
  "velvet", "neon", "quiet", "lucky", "cosmic", "frosty", "golden", "rapid",
  "silent", "bold", "hazy", "mellow", "rogue", "sunny", "stormy", "crimson",
  "lunar", "wild", "gentle", "swift", "misty", "royal", "rusty", "brave",
  "sleepy", "shadow", "witty", "amber", "jade", "silver", "ivory", "spicy",
];
const ANIMALS = [
  "falcon", "otter", "panther", "fox", "heron", "lynx", "koala", "raven",
  "gecko", "bison", "orca", "owl", "tiger", "moose", "badger", "cobra",
  "dolphin", "ferret", "jaguar", "lemur", "mantis", "puffin", "quokka", "rhino",
  "salmon", "toucan", "viper", "walrus", "yak", "zebra", "hawk", "panda",
];

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function randomHandle(): string {
  const n = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
  return `${pick(ADJECTIVES)}_${pick(ANIMALS)}_${n}`.slice(0, 20);
}
