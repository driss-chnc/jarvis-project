import "dotenv/config";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { Assistant, type AIProvider } from "@jarvis/core";
import { OllamaProvider, OpenAIProvider } from "@jarvis/ai";
import { SQLiteMemoryStore } from "@jarvis/memory";

const providerName = process.env.AI_PROVIDER ?? "ollama";
const terminal = createInterface({ input: stdin, output: stdout });

let provider: AIProvider;
let modelName: string;

if (providerName === "openai") {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("Configuration manquante : ajoute OPENAI_API_KEY dans le fichier .env.");
    process.exit(1);
  }
  modelName = process.env.OPENAI_MODEL ?? "gpt-6.2-sol";
  provider = new OpenAIProvider({ apiKey, model: modelName });
} else if (providerName === "ollama") {
  modelName = process.env.OLLAMA_MODEL ?? "qwen3.5:9b";
  provider = new OllamaProvider({
    baseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
    model: modelName
  });
} else {
  console.error(`Fournisseur inconnu : ${providerName}. Utilise "ollama" ou "openai".`);
  process.exit(1);
}

const dataDirectory = resolve(process.cwd(), "data");
mkdirSync(dataDirectory, { recursive: true });
const memoryStore = new SQLiteMemoryStore(resolve(dataDirectory, "jarvis.sqlite"));
const assistant = new Assistant(provider, undefined, memoryStore);

console.log("\nJARVIS — À votre service, Driss.");
console.log(`Moteur : ${providerName} / ${modelName}`);
console.log(`Mémoire persistante : active (${memoryStore.getAll().length} souvenirs)`);
console.log("Commandes : /memory, /forget <mot>, /memory-clear CONFIRMER, /exit\n");

try {
  while (true) {
    const input = (await terminal.question("Driss > ")).trim();
    const lowerInput = input.toLocaleLowerCase("fr");

    if (lowerInput === "/exit") {
      await assistant.flushMemory();
      console.log("\nJARVIS > À votre service.");
      break;
    }

    if (lowerInput === "/memory") {
      await assistant.flushMemory();
      const memories = memoryStore.getAll();
      if (memories.length === 0) {
        console.log("\nJARVIS > Aucune information mémorisée pour le moment.\n");
      } else {
        console.log("\nJARVIS > Voici les informations que j'ai mémorisées :");
        memories.forEach((memory, index) =>
          console.log(`  ${index + 1}. [${memory.category}] ${memory.content}`)
        );
        console.log("");
      }
      continue;
    }

    if (lowerInput.startsWith("/forget ")) {
      await assistant.flushMemory();
      const query = input.slice("/forget ".length).trim();
      const deleted = memoryStore.deleteMatching(query);
      console.log(`\nJARVIS > ${deleted} souvenir(s) supprimé(s).\n`);
      continue;
    }

    if (lowerInput === "/memory-clear") {
      console.log("\nJARVIS > Pour confirmer la suppression de toute ma mémoire, tape /memory-clear CONFIRMER.\n");
      continue;
    }

    if (lowerInput === "/memory-clear confirmer") {
      await assistant.flushMemory();
      const deleted = memoryStore.clear();
      console.log(`\nJARVIS > Mémoire effacée : ${deleted} souvenir(s) supprimé(s).\n`);
      continue;
    }

    if (!input) continue;

    try {
      const reply = await assistant.replyTo(input);
      console.log(`\nJARVIS > ${reply}\n`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`\nErreur ${providerName} : ${message}\n`);
    }
  }
} finally {
  await assistant.flushMemory();
  memoryStore.close();
  terminal.close();
}
