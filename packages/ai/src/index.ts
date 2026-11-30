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
    if (!options.apiKey.trim()) throw new Error("OPENAI_API_KEY est manquante.");
    this.client = new OpenAI({ apiKey: options.apiKey });
    this.model = options.model ?? "gpt-6.2-sol";
  }

  async generateReply(messages: Message[]): Promise<string> {
    const response = await this.client.responses.create({
      model: this.model,
      input: messages.map((message) => ({ role: message.role, content: message.content }))
    });
    const reply = response.output_text.trim();
    if (!reply) throw new Error("OpenAI n'a retourné aucun texte.");
    return reply;
  }
}

export interface OllamaProviderOptions {
  baseUrl?: string;
  model?: string;
}

interface OllamaChatResponse {
  message?: { content?: string };
  error?: string;
}

export class OllamaProvider implements AIProvider {
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(options: OllamaProviderOptions = {}) {
    this.baseUrl = (options.baseUrl ?? "http://localhost:11434").replace(/\/$/, "");
    this.model = options.model ?? "qwen3.5:9b";
  }

  private async chat(messages: Message[], format?: "json"): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages,
        stream: false,
        think: false,
        ...(format ? { format } : {}),
        options: { temperature: 0.3, num_predict: format ? 180 : 300 }
      })
    });

    const data = (await response.json()) as OllamaChatResponse;
    if (!response.ok) {
      throw new Error(data.error ?? `Ollama a répondu avec le statut HTTP ${response.status}.`);
    }
    const content = data.message?.content?.trim();
    if (!content) throw new Error("Ollama n'a retourné aucun texte.");
    return content;
  }

  async generateReply(messages: Message[]): Promise<string> {
    return this.chat(messages);
  }

  async extractMemories(userMessage: string, assistantReply: string): Promise<string[]> {
    const prompt = [
      "Analyse le message de l'utilisateur et la réponse de l'assistant.",
      "Extrais uniquement les faits durables, utiles et explicitement établis sur l'utilisateur : préférences, projets, objectifs, compétences ou habitudes stables.",
      "N'infère rien. N'enregistre pas les questions, hypothèses, faits temporaires, informations sur des tiers, mots de passe, clés, données financières, médicales, intimes ou autres données sensibles.",
      "Si aucun fait ne mérite d'être mémorisé, retourne un tableau vide.",
      "Réponds uniquement en JSON sous la forme : {\"memories\":[\"fait court\"]}. Maximum 3 faits, formulations brèves, sans doublons.",
      "",
      `Message utilisateur : ${userMessage}`,
      `Réponse assistant : ${assistantReply}`
    ].join("\n");

    try {
      const content = await this.chat([
        { role: "system", content: "Tu es un extracteur de mémoire prudent. Tu retournes uniquement du JSON valide." },
        { role: "user", content: prompt }
      ], "json");
      const parsed = JSON.parse(content) as { memories?: unknown };
      if (!Array.isArray(parsed.memories)) return [];
      return parsed.memories
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && item.length <= 240)
        .slice(0, 3);
    } catch {
      return [];
    }
  }
}
