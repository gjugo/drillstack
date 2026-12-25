import type { Random } from "./random";

const moods = [
  "Brave", "Bouncy", "Caffeinated", "Cheerful", "Clumsy", "Cosmic", "Curious", "Dizzy", "Fearless", "Fluffy",
  "Fuzzy", "Giggly", "Grumpy", "Hungry", "Jolly", "Lazy", "Mighty", "Nervous", "Polite", "Sleepy",
  "Sneaky", "Sparkly", "Stubborn", "Turbo", "Wobbly", "Zesty",
];
const things = [
  "Backlog", "Bracket", "Buffer", "Bytecode", "Cache", "Compiler", "Container", "Cursor", "Daemon", "Deadlock",
  "Firewall", "Hashmap", "Iterator", "Kernel", "Lambda", "Monolith", "Mutex", "Pipeline", "Pointer", "Proxy",
  "Queue", "Router", "Semaphore", "Socket", "Stacktrace", "Thread", "Token", "Webhook",
];

/** A name such as "Sleepy Semaphore 42". Two guests may get the same one: nothing is looked up by it. */
export function guestName(random: Random = Math.random) {
  const pick = (words: string[]) => words[Math.floor(random() * words.length)];
  return `${pick(moods)} ${pick(things)} ${10 + Math.floor(random() * 90)}`;
}
