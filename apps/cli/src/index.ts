import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { Assistant } from "@jarvis/core";
import { OpenAIProvider } from "@jarvis/ai";

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL ?? "gpt-6.2-sol";

if (!apiKey) {
  console.error("Configuration manquante : ajoute OPENAI_API_KEY dans le fichier .env.");
  process.exit(1);
}

const assistant = new Assistant(new OpenAIProvider({ apiKey, model }));
const terminal = createInterface({ input: stdin, output: stdout });

console.log("\nJARVIS — Assistant en ligne");
console.log(`Modèle : ${model}`);
console.log("Écris un message. Tape /exit pour quitter.\n");

try {
  while (true) {
    const input = (await terminal.question("Toi > ")).trim();

    if (input.toLowerCase() === "/exit") {
      console.log("\nJARVIS > À bientôt.");
      break;
    }

    if (!input) continue;

    try {
      const reply = await assistant.replyTo(input);
      console.log(`\nJARVIS > ${reply}\n`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`\nErreur OpenAI : ${message}\n`);
    }
  }
} finally {
  terminal.close();
}
