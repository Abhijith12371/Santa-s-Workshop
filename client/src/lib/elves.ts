import type { ElfId } from "../types";

export interface ElfProfile {
  id: ElfId;
  name: string;
  title: string;
  tagline: string;
  color: string; // accent
  bubble: string; // bubble background
  ring: string;
  voice: { pitch: number; rate: number };
  values: string[];
}

export const ELVES: Record<ElfId, ElfProfile> = {
  practical: {
    id: "practical",
    name: "Professor Pip",
    title: "The Practical Elf",
    tagline: "Useful. Durable. Within budget. Next.",
    color: "#2f7a4e",
    bubble: "#eef5e6",
    ring: "ring-holly-light",
    voice: { pitch: 1.05, rate: 1.05 },
    values: ["Usefulness", "Quality", "Durability", "Value"],
  },
  sentimental: {
    id: "sentimental",
    name: "Holly Heart",
    title: "The Sentimental Elf",
    tagline: "If it doesn't make them cry, is it even a gift?",
    color: "#d94a6a",
    bubble: "#fdecef",
    ring: "ring-pink-400",
    voice: { pitch: 1.45, rate: 0.98 },
    values: ["Meaning", "Memories", "Personal touch", "Connection"],
  },
  chaotic: {
    id: "chaotic",
    name: "Jingle Zap",
    title: "The Chaotic Elf",
    tagline: "Boring gifts are illegal at the North Pole.",
    color: "#7b4bd1",
    bubble: "#f1ebfd",
    ring: "ring-violet-400",
    voice: { pitch: 1.85, rate: 1.22 },
    values: ["Surprise", "Creativity", "Fun", "Chaos"],
  },
};

export const ELF_ORDER: ElfId[] = ["practical", "sentimental", "chaotic"];

export const ROUND_INFO: Record<1 | 2 | 3, { title: string; subtitle: string }> = {
  1: { title: "Round 1", subtitle: "The Gift Pitch" },
  2: { title: "Round 2", subtitle: "The Great Argument" },
  3: { title: "Round 3", subtitle: "Final Defense" },
};
