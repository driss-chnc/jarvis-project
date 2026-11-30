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
    this.model = options.model ?? "gpt-6.2-sol";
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

export interface OllamaProviderOptions {
  baseUrl?: string;
  model?: string;
}

interface OllamaChatResponse {
  message?: {
    content?: string;
  };
  error?: string;
}

export class OllamaProvider implements AIProvider {
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(options: OllamaProviderOptions = {}) {
    this.baseUrl = (options.baseUrl ?? "http://localhost:11434").replace(/\/$/, "");
    this.model = options.model ?? "qwen3.5:9b";
  }

  async generateReply(messages: Message[]): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
        think: false,
        options: {
          temperature: 0.6,
          num_predict: 300
        }
      })
    });

    const data = (await response.json()) as OllamaChatResponse;

    if (!response.ok) {
      throw new Error(data.error ?? `Ollama a répondu avec le statut HTTP ${response.status}.`);
    }

    const reply = data.message?.content?.trim();

    if (!reply) {
      throw new Error("Ollama n'a retourné aucun texte.");
    }

    return reply;
  }
}
