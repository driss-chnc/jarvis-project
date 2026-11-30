import OpenAI from "openai";
import type { AIProvider, Message } from "@jarvis/core";

export interface OpenAIProviderOptions {
  apiKey: string;
  model?: string;
}

export class OpenAIProvider implements AIProvider {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(options: OpenAIProviderOptions) {
    if (!options.apiKey.trim()) {
      throw new Error("OPENAI_API_KEY est manquante.");
    }

    this.client = new OpenAI({ apiKey: options.apiKey });
    this.model = options.model ?? "gpt-6.2-luna";
  }

  async generateReply(messages: Message[]): Promise<string> {
    const response = await this.client.responses.create({
      model: this.model,
      input: messages.map((message) => ({
        role: message.role,
        content: message.content
      }))
    });

    const reply = response.output_text.trim();

    if (!reply) {
      throw new Error("OpenAI n'a retourné aucun texte.");
    }

    return reply;
  }
}
