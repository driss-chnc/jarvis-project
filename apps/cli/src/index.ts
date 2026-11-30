import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { Assistant } from "@jarvis/core";
import { OllamaProvider, OpenAIProvider } from "@jarvis/ai";

const providerName = process.env.AI_PROVIDER ?? "ollama";
const terminal = createInterface({ input: stdin, output: stdout });

let assistant: Assistant;
let modelName: string;

if (providerName === "openai") {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.error("Configuration manquante : ajoute OPENAI_API_KEY dans le fichier .env.");
    process.exit(1);
  }

  modelName = process.env.OPENAI_MODEL ?? "gpt-6.2-sol";
  assistant = new Assistant(new OpenAIProvider({ apiKey, model: modelName }));
} else if (providerName === "ollama") {
  modelName = process.env.OLLAMA_MODEL ?? "qwen3.5:9b";
  assistant = new Assistant(new OllamaProvider({
    baseUrl: process.env.OLLAMA_BASE_URL,
    model: modelName
  }));
} else {
  console.error(`Fournisseur inconnu : ${providerName}. Utilise "ollama" ou "openai".`);
  process.exit(1);
}

console.log("\nJARVIS — À votre service, Driss.");
console.log(`Moteur : ${providerName} / ${modelName}`);
console.log("Écris un message. Tape /exit pour quitter.\n");

try {
  while (true) {
    const input = (await terminal.question("Driss > ")).trim();

    if (input.toLowerCase() === "/exit") {
      console.log("\nJARVIS > À votre service.");
      break;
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
  terminal.close();
}
