/* =====================================================================
   THE DAYS of Latency Inc. Each day = one real inference problem.
   The shift starts with a setup that FAILS; one new control (marked
   NEW) is the fix the player discovers. Text is kept deliberately short.
   ===================================================================== */
import { BASE_CFG, type Cfg, type CrowdSpec, type Rules } from "./sim";

/* ---------------- controls the player can touch ---------------- */
type Opt = [string | number | boolean, string, string?];
export type CtlDef =
  | { key: keyof Cfg; kind: "seg"; label: string; help: string; opts: Opt[] }
  | { key: keyof Cfg; kind: "toggle"; label: string; help: string }
  | { key: keyof Cfg; kind: "range"; label: string; help: string; min: number; max: number; step: number; unit?: string };

export const CONTROLS: Record<string, CtlDef> = {
  split: { key: "split", kind: "seg", label: "Cut text into…", help: "How customer text is chopped before the model sees it.",
    opts: [["letters", "Letters", "c·a·t"], ["words", "Whole words", "cat"], ["pieces", "Word pieces", "play·ing"]] },
  card: { key: "card", kind: "seg", label: "Rent a GPU", help: "Bigger memory costs more rent per second.",
    opts: [["s24", "24 GB", "$0.05/s"], ["m48", "48 GB", "$0.10/s"], ["l80", "80 GB", "$0.40/s"]] },
  upgrade: { key: "upgrade", kind: "seg", label: "One free upgrade", help: "You can afford only one.",
    opts: [["none", "None"], ["math", "2× faster math"], ["mem", "2× faster memory"]] },
  kv: { key: "kv", kind: "toggle", label: "Keep notes on the past (KV cache)", help: "Remember the work done for earlier words instead of redoing it." },
  batch: { key: "batch", kind: "range", label: "Seats per trip (batch size)", help: "How many customers share one pass of the model.", min: 1, max: 64, step: 1 },
  continuous: { key: "continuous", kind: "toggle", label: "Let new customers sit as soon as a seat frees up", help: "Off = everyone waits for the whole group to finish." },
  paged: { key: "paged", kind: "toggle", label: "Give memory page by page", help: "Off = every seat reserves room for the longest possible answer." },
  bits: { key: "bits", kind: "seg", label: "Bits per number", help: "Fewer bits = smaller model, faster, slightly less precise.",
    opts: [[16, "16-bit", "full"], [8, "8-bit", "½ size"], [4, "4-bit", "¼ size"]] },
  gqa: { key: "gqa", kind: "toggle", label: "Share notes between heads (GQA)", help: "Groups of attention heads share one set of keys and values." },
  prefix: { key: "prefix", kind: "toggle", label: "Reuse the shared opening (prefix cache)", help: "Read the company handbook once, not once per customer." },
  spec: { key: "spec", kind: "toggle", label: "Hire a fast guesser (speculative decoding)", help: "A tiny model guesses ahead; the big one checks all guesses in one pass." },
  specK: { key: "specK", kind: "range", label: "Words guessed ahead", help: "More guesses = more gained when they're right, more wasted when wrong.", min: 1, max: 8, step: 1 },
  flash: { key: "flash", kind: "toggle", label: "Work in small tiles (FlashAttention)", help: "Never build the giant attention table in main memory." },
  gpus: { key: "gpus", kind: "seg", label: "GPUs working together", help: "Split every layer across the GPUs.",
    opts: [[1, "1"], [2, "2"], [4, "4"], [8, "8"]] },
  temp: { key: "temp", kind: "range", label: "Temperature (creativity)", help: "Low = always the likeliest word. High = wilder picks.", min: 0.1, max: 2, step: 0.1 },
  topP: { key: "topP", kind: "range", label: "Top-p (cut the long tail)", help: "Only pick from the likeliest words that add up to this share.", min: 0.5, max: 1, step: 0.05 }
};

export type Goal = { k: "happyPct" | "profit" | "ttft" | "speed"; op: ">=" | "<="; v: number; label: string };
export type Day = {
  id: string; n: number; title: string; concept: string; emoji: string;
  boss: string;                       // the problem, in one or two short sentences
  cfg: Cfg; controls: string[]; isNew: string[];
  crowd: CrowdSpec; rules: Rules; goals: Goal[]; sampling?: boolean;
  hints: [string, string, string];
  learn: { name: string; plain: string; analogy: string; fact: string; cite: string; terms: string[]; deep: string };
};

const cfg = (o: Partial<Cfg>): Cfg => ({ ...BASE_CFG, ...o });
const happy = (v: number): Goal => ({ k: "happyPct", op: ">=", v, label: `${Math.round(v * 100)}% customers happy` });
const profit = (v: number): Goal => ({ k: "profit", op: ">=", v, label: `Profit at least $${v}` });

export const DAYS: Day[] = [
  { id: "d1", n: 1, title: "Opening day", concept: "Tokens", emoji: "🔤",
    boss: "Our AI writes answers too slowly, and some customers get gibberish. Check how we cut text up.",
    cfg: cfg({ split: "letters", batch: 8 }), controls: ["split"], isNew: ["split"],
    crowd: { n: 14, rate: 0.9, seed: 11, prompt: [20, 60], out: [60, 140], rare: 0.25 },
    rules: { patience: 20, ttftMax: 3, speedMin: 50, pay: 3 }, goals: [happy(0.9)],
    hints: ["The model writes one piece per step. Fewer pieces per word = faster answers.",
      "Whole words fail on rare words the model never saw (names, typos).",
      "Try “Word pieces”: common words stay whole, rare ones split into a few parts."],
    learn: { name: "Tokens", plain: "Models read and write text as tokens: common words stay whole, rare words are split into a few pieces.",
      analogy: "Like LEGO: a few hundred standard bricks can build any shape, and big pre-made parts save time.",
      fact: "One token is roughly ¾ of an English word. Each token costs one full pass of the model.",
      cite: "Subword tokens: Sennrich et al., 2016 (byte-pair encoding).", terms: ["token", "tokenizer"], deep: "c1p1" } },

  { id: "d2", n: 2, title: "A smarter model", concept: "Memory", emoji: "🧠",
    boss: "We bought a 13-billion-parameter model. It won't start! Rent a GPU it fits on, without wasting money.",
    cfg: cfg({ model: "13B", card: "s24", batch: 8 }), controls: ["card"], isNew: ["card"],
    crowd: { n: 20, rate: 1, seed: 22, prompt: [20, 60], out: [60, 140] },
    rules: { patience: 20, ttftMax: 3, speedMin: 20, pay: 3 }, goals: [happy(0.9), profit(54)],
    hints: ["Every parameter is a number. In 16-bit, each number takes 2 bytes.",
      "13 billion × 2 bytes = 26 GB. That must fit in GPU memory, with room to spare.",
      "24 GB is too small. 80 GB fits but the rent eats your profit. Try 48 GB."],
    learn: { name: "Model memory", plain: "Before answering anything, all of the model's numbers (its weights) must sit in GPU memory.",
      analogy: "Like a recipe book that has to fit on the kitchen counter before you can cook.",
      fact: "Weights = parameters × bytes per number. 13B × 2 bytes = 26 GB.", cite: "Standard arithmetic; 16-bit numbers take 2 bytes.",
      terms: ["weights", "parameter", "byte", "gpu"], deep: "c2p1" } },

  { id: "d3", n: 3, title: "Speed it up", concept: "Prefill & decode", emoji: "⚡",
    boss: "Our customers are code bots that read very fast. Answers must stream quicker. You can afford one upgrade.",
    cfg: cfg({ card: "m48", batch: 4 }), controls: ["upgrade"], isNew: ["upgrade"],
    crowd: { n: 12, rate: 0.5, seed: 33, prompt: [20, 60], out: [100, 200] },
    rules: { patience: 20, ttftMax: 3, speedMin: 80, pay: 3 }, goals: [happy(0.9)],
    hints: ["Reading the question happens all at once. Writing the answer happens one token at a time.",
      "For every new token, the GPU must read ALL the model's weights from memory once.",
      "The math is tiny per token; moving 14 GB is the slow part. Upgrade memory speed."],
    learn: { name: "Prefill and decode", plain: "Reading the prompt (prefill) is one big burst of math. Writing (decode) is one token per pass, and every pass re-reads all the weights.",
      analogy: "Reading a menu takes one glance; writing the order means walking to the pantry for every single word.",
      fact: "Writing speed ≈ memory speed ÷ model size. 1,000 GB/s ÷ 14 GB ≈ 70 tokens/s.", cite: "Roofline model: Williams, Waterman & Patterson, 2009.",
      terms: ["prefill", "decode", "memory-bound", "bandwidth"], deep: "c3p1" } },

  { id: "d4", n: 4, title: "Long chats", concept: "KV cache", emoji: "📒",
    boss: "Customers with long conversations say answers crawl, and get slower the longer they get.",
    cfg: cfg({ kv: false, batch: 4 }), controls: ["kv"], isNew: ["kv"],
    crowd: { n: 10, rate: 0.3, seed: 44, prompt: [600, 900], out: [100, 200] },
    rules: { patience: 30, ttftMax: 4, speedMin: 40, pay: 3 }, goals: [happy(0.9)],
    hints: ["Each new word needs to look back at every earlier word.",
      "Without notes, the model redoes the work for the whole conversation, every single word.",
      "Turn on the KV cache: keep each word's keys and values so they're computed only once."],
    learn: { name: "KV cache", plain: "For each word, the model computes a key and a value once and keeps them. New words just look them up.",
      analogy: "Taking notes in class instead of re-reading the whole textbook before every sentence you write.",
      fact: "It costs memory: about 0.5 MB per token for a 7B model. Speed now, memory later.", cite: "Standard practice in Transformer decoding (Transformer: Vaswani et al., 2017).",
      terms: ["kv-cache", "attention", "why-cache"], deep: "c4p1" } },

  { id: "d5", n: 5, title: "Rush hour", concept: "Batching", emoji: "🚌",
    boss: "Word got out! Eight customers arrive every second and the line is out the door.",
    cfg: cfg({ batch: 1 }), controls: ["batch"], isNew: ["batch"],
    crowd: { n: 80, rate: 8, seed: 55, prompt: [20, 80], out: [80, 200] },
    rules: { patience: 8, ttftMax: 6, speedMin: 20, pay: 3 }, goals: [happy(0.9)],
    hints: ["Each pass reads all 14 GB of weights, whether it serves 1 customer or 30.",
      "So seat more customers per pass: one trip to memory, many tokens written.",
      "Raise the batch size to 16 or more and watch the line melt."],
    learn: { name: "Batching", plain: "Serve many customers in the same pass. The weights are read once and used for everyone.",
      analogy: "A bus instead of a taxi: the trip costs about the same, but 40 people ride.",
      fact: "Batch 32 costs only a little more time per pass than batch 1, but writes 32× the tokens.", cite: "Memory-bound decode is why batching helps (see Roofline, 2009).",
      terms: ["batch", "throughput", "utilization"], deep: "c5p1" } },

  { id: "d6", n: 6, title: "The slowest passenger", concept: "Continuous batching", emoji: "🔄",
    boss: "Some answers are long, some short. Customers complain they wait even though seats look empty.",
    cfg: cfg({ batch: 16, continuous: false }), controls: ["batch", "continuous"], isNew: ["continuous"],
    crowd: { n: 70, rate: 6, seed: 66, prompt: [20, 80], out: [20, 500] },
    rules: { patience: 10, ttftMax: 3, speedMin: 20, pay: 3 }, goals: [happy(0.9)],
    hints: ["Watch the seats: short answers finish early and their seats sit empty.",
      "With the old rule, nobody new can sit down until the longest answer is done.",
      "Turn on “sit as soon as a seat frees up”. The group changes every single pass."],
    learn: { name: "Continuous batching", plain: "Rebuild the batch on every pass: finished customers leave, waiting ones join immediately.",
      analogy: "A restaurant seating people whenever a table frees up, not waiting for the whole room to finish.",
      fact: "Also called iteration-level scheduling. It is the default in modern serving systems.", cite: "Orca: Yu et al., OSDI 2022.",
      terms: ["continuous-batching", "static-batching"], deep: "c5p2" } },

  { id: "d7", n: 7, title: "Out of room", concept: "Paged memory", emoji: "🧩",
    boss: "We moved to a cheaper 40 GB GPU. Seats sit empty while the line grows. Memory says it's full. Is it really?",
    cfg: cfg({ card: "l40", batch: 64, paged: false }), controls: ["paged"], isNew: ["paged"],
    crowd: { n: 140, rate: 18, seed: 77, prompt: [200, 400], out: [150, 350] },
    rules: { patience: 8, ttftMax: 6, speedMin: 15, pay: 3 }, goals: [happy(0.9)],
    hints: ["Look at the memory bar: the striped part is reserved but empty.",
      "Each seat reserves notes for 2,048 tokens, just in case. Most answers use far less.",
      "Turn on paging: hand out memory in small 16-token pages, only when needed."],
    learn: { name: "Paged memory (PagedAttention)", plain: "Store each customer's notes in small pages placed anywhere, added only when needed. No more reserving for the worst case.",
      analogy: "Paying for a parking space by the hour instead of renting a whole garage just in case.",
      fact: "Reserving for the worst case wasted most of the memory; pages waste at most one partly filled page per customer.", cite: "PagedAttention / vLLM: Kwon et al., SOSP 2023.",
      terms: ["paging", "fragmentation", "block-table"], deep: "c6p1" } },

  { id: "d8", n: 8, title: "Budget hardware", concept: "Quantization", emoji: "🗜️",
    boss: "The board wants the 13B model on a small 24 GB GPU. It doesn't fit. Make it fit, and keep customers happy.",
    cfg: cfg({ model: "13B", card: "s24", batch: 16 }), controls: ["bits"], isNew: ["bits"],
    crowd: { n: 30, rate: 2, seed: 88, prompt: [20, 80], out: [80, 200], picky: 0.08 },
    rules: { patience: 10, ttftMax: 4, speedMin: 40, pay: 3 }, goals: [happy(0.85)],
    hints: ["The weights take 13 billion × 2 bytes = 26 GB at 16 bits.",
      "Store each number in fewer bits: 8 bits = 1 byte, 4 bits = half a byte.",
      "8-bit fits and is faster too. 4-bit is even faster, but a few picky customers notice."],
    learn: { name: "Quantization", plain: "Store each weight with fewer bits. The model shrinks, and since decode is memory-bound, it also gets faster.",
      analogy: "Saving a photo as a smaller JPEG: much lighter, looks almost the same.",
      fact: "16 → 8 bits halves the size; 4 bits quarters it, with a small quality cost.", cite: "LLM.int8(): Dettmers et al., 2022; GPTQ: Frantar et al., 2022.",
      terms: ["quantization", "int8", "int4", "quality"], deep: "c7p1" } },

  { id: "d9", n: 9, title: "Endless conversations", concept: "Sharing KV heads", emoji: "👥",
    boss: "Customers paste whole chat histories. Every seat's notes are huge, so few customers fit.",
    cfg: cfg({ card: "l40", batch: 64 }), controls: ["gqa"], isNew: ["gqa"],
    crowd: { n: 60, rate: 6, seed: 99, prompt: [2000, 3000], out: [80, 160] },
    rules: { patience: 8, ttftMax: 6, speedMin: 15, pay: 3 }, goals: [happy(0.9)],
    hints: ["Each token keeps keys and values for each of the 32 attention heads.",
      "Do all heads really need their own copy? Groups of heads can share one.",
      "Use the GQA version of the model: 8 shared groups means 4× smaller notes."],
    learn: { name: "Grouped-query attention (GQA)", plain: "Let groups of attention heads share one set of keys and values, so each token's notes are much smaller.",
      analogy: "Four students sharing one set of class notes instead of each writing their own.",
      fact: "32 heads → 8 groups makes the KV cache 4× smaller. The model must be trained (or adapted) this way.", cite: "MQA: Shazeer, 2019; GQA: Ainslie et al., 2023.",
      terms: ["gqa", "mqa", "head"], deep: "c8p1" } },

  { id: "d10", n: 10, title: "The handbook", concept: "Prefix caching", emoji: "📘",
    boss: "Every request starts with our 1,500-word company handbook. First words take forever to appear.",
    cfg: cfg({ batch: 64 }), controls: ["prefix"], isNew: ["prefix"],
    crowd: { n: 80, rate: 12, seed: 101, prompt: [1520, 1560], out: [30, 80], shared: 1500 },
    rules: { patience: 8, ttftMax: 1, speedMin: 15, pay: 3 }, goals: [happy(0.9)],
    hints: ["Before writing, the model reads the whole prompt, handbook included.",
      "The handbook is identical for everyone, so its notes (keys and values) are identical too.",
      "Turn on the prefix cache: read the handbook once, reuse its notes for everyone."],
    learn: { name: "Prefix caching", plain: "When many prompts start with the same text, compute its KV notes once and reuse them.",
      analogy: "Photocopying the shared intro instead of hand-copying it for every letter.",
      fact: "Only the new part of each prompt needs reading, so the first word arrives much sooner.", cite: "RadixAttention / SGLang: Zheng et al., 2023.",
      terms: ["prefix", "prefix-cache", "ttft"], deep: "c9p1" } },

  { id: "d11", n: 11, title: "Need for speed", concept: "Speculative decoding", emoji: "🎯",
    boss: "A premium client wants answers faster than our GPU can write, even with an empty shop.",
    cfg: cfg({ batch: 4 }), controls: ["spec", "specK"], isNew: ["spec"],
    crowd: { n: 10, rate: 0.3, seed: 111, prompt: [20, 60], out: [150, 300] },
    rules: { patience: 20, ttftMax: 3, speedMin: 160, pay: 3 }, goals: [happy(0.9)],
    hints: ["Each pass reads 14 GB, but checking 5 tokens costs about the same as writing 1.",
      "A tiny model can guess the next few words cheaply. The big model checks them all in one pass.",
      "Turn on the guesser. Try guessing 2 to 4 words ahead."],
    learn: { name: "Speculative decoding", plain: "A small draft model guesses several tokens; the big model verifies them in one pass and keeps the correct ones.",
      analogy: "An assistant drafts your sentences; you just approve or fix them, much faster than writing yourself.",
      fact: "Expected tokens per pass = (1 − α^(k+1)) / (1 − α), α = chance a guess is right. Output is unchanged.", cite: "Leviathan et al., 2022; Chen et al., 2023.",
      terms: ["speculative", "draft", "acceptance"], deep: "c10p1" } },

  { id: "d12", n: 12, title: "Big documents", concept: "Memory hierarchy", emoji: "📄",
    boss: "Lawyers upload huge documents. Some crash with “out of memory”, the rest are slow.",
    cfg: cfg({ card: "l40", batch: 16, flash: false }), controls: ["flash"], isNew: ["flash"],
    crowd: { n: 20, rate: 0.5, seed: 121, prompt: [20, 60], out: [80, 150], doc: { frac: 0.6, words: [8000, 18000] } },
    rules: { patience: 15, ttftMax: 6, speedMin: 15, pay: 3 }, goals: [happy(0.9)],
    hints: ["Attention compares every token with every other token: an n × n table.",
      "20,000 tokens → 400 million scores per head. That table won't fit in memory.",
      "Turn on tiles: compute attention in small chunks in the chip's tiny fast memory."],
    learn: { name: "FlashAttention", plain: "Compute attention in small tiles inside the chip's fast on-chip memory, so the huge table never goes to main memory.",
      analogy: "Doing a big sum on a notepad in small pieces instead of printing a giant spreadsheet.",
      fact: "Same answer, exactly. Much less data moved, and memory grows with n instead of n².", cite: "FlashAttention: Dao et al., 2022.",
      terms: ["flashattention", "sram", "tiling"], deep: "c11p1" } },

  { id: "d13", n: 13, title: "The giant", concept: "Parallelism", emoji: "🏗️",
    boss: "Customers want our smartest 70B model. It's 140 GB. Our biggest GPU holds 80.",
    cfg: cfg({ model: "70B", gqa: true, batch: 16, gpus: 1 }), controls: ["gpus"], isNew: ["gpus"],
    crowd: { n: 30, rate: 1.5, seed: 131, prompt: [20, 80], out: [80, 200] },
    rules: { patience: 15, ttftMax: 4, speedMin: 35, pay: 4 }, goals: [happy(0.9), profit(60)],
    hints: ["70 billion × 2 bytes = 140 GB. One 80 GB GPU can't hold it.",
      "Split every layer across several GPUs. Each holds a slice and they add up results.",
      "2 GPUs fit but are slow; 8 are fast but expensive. Find the sweet spot."],
    learn: { name: "Tensor parallelism", plain: "Split each layer's weights across several GPUs. Each reads only its slice, then they combine results.",
      analogy: "Four cooks each making a quarter of every dish at the same time.",
      fact: "4 GPUs = 4× the memory and memory speed, minus some time spent talking to each other.", cite: "Megatron-LM: Shoeybi et al., 2019.",
      terms: ["tensor-parallel", "all-reduce"], deep: "c12p1" } },

  { id: "d14", n: 14, title: "Mood control", concept: "Sampling", emoji: "🎲",
    boss: "Fact-checkers say we make things up. Writers say our stories are boring. Tune how words get picked.",
    cfg: cfg({ batch: 16, temp: 1.8, topP: 1 }), controls: ["temp", "topP"], isNew: ["temp", "topP"], sampling: true,
    crowd: { n: 24, rate: 1.5, seed: 141, prompt: [20, 60], out: [60, 120], story: 0.5, fact: 0.5 },
    rules: { patience: 15, ttftMax: 3, speedMin: 20, pay: 3 }, goals: [happy(0.9)],
    hints: ["The model gives every possible next word a probability. Then we pick one.",
      "High temperature flattens the odds: silly words get picked. Very low makes it repetitive.",
      "Lower the temperature to around 0.8, or cut the tail with top-p ≈ 0.8. Watch both customer types."],
    learn: { name: "Sampling", plain: "Temperature reshapes the word probabilities; top-p cuts off the long tail of unlikely words before picking.",
      analogy: "A DJ choosing the next song: always the #1 hit gets boring, a random song from the whole library gets weird.",
      fact: "Top-p keeps the smallest set of words whose probabilities add up to p.", cite: "Nucleus (top-p) sampling: Holtzman et al., 2019.",
      terms: ["temperature", "top-p", "logits"], deep: "c13p1" } },

  { id: "fin", n: 15, title: "Launch day", concept: "Everything", emoji: "🚀",
    boss: "Big launch with the 70B model. Lots of traffic, a shared handbook, long chats. Every tool is unlocked. Make it work and make money.",
    cfg: cfg({ model: "70B", gqa: true, gpus: 2, bits: 16, batch: 4, continuous: false, paged: false, prefix: false, spec: false }),
    controls: ["gpus", "bits", "batch", "continuous", "paged", "prefix", "spec", "specK"], isNew: [],
    crowd: { n: 120, rate: 6, seed: 151, prompt: [420, 600], out: [60, 250], shared: 400 },
    rules: { patience: 10, ttftMax: 3, speedMin: 25, pay: 4 }, goals: [happy(0.9), profit(440)],
    hints: ["First: does the model fit, and is there room left for notes?",
      "Batching, continuous seating and paging let many customers share each pass.",
      "Everyone shares the handbook. And 8-bit might let fewer GPUs do the job."],
    learn: { name: "A real inference stack", plain: "Real AI services combine all of these: fitting the model, batching, paging, caching, compression and parallelism.",
      analogy: "Like running a restaurant: kitchen size, seating, prep work and staff all have to work together.",
      fact: "There's no single right answer. Engineers trade off speed, cost and quality.", cite: "Systems like vLLM and SGLang combine these ideas.",
      terms: ["latency", "throughput", "cost"], deep: "fin1" } }
];
