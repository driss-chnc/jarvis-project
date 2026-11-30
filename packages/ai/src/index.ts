import OpenAI from "openai";
import type { AIProvider, MemoryCategory, MemoryItem, Message } from "@jarvis/core";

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

const MEMORY_CATEGORIES = new Set<MemoryCategory>([
  "identity", "preference", "project", "goal", "habit", "general"
]);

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
        options: { temperature: 0.3, num_predict: format ? 220 : 300 }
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

  async extractMemories(userMessage: string, assistantReply: string): Promise<MemoryItem[]> {
    const prompt = [
      "Extrais uniquement les faits durables, utiles et explicitement établis sur l'utilisateur.",
      "Catégories autorisées : identity, preference, project, goal, habit, general.",
      "Chaque souvenir doit avoir une clé stable et réutilisable : par exemple communication-style, jarvis-assistant, career-goal.",
      "Réutilise la même clé pour mettre à jour un fait existant sur le même sujet. Ne crée pas une nouvelle clé à chaque reformulation.",
      "N'infère rien. N'enregistre pas les questions, hypothèses, faits temporaires, informations sur des tiers, mots de passe, clés, données financières, médicales, intimes ou autres données sensibles.",
      "Si aucun fait ne mérite d'être mémorisé, retourne un tableau vide.",
      "Réponds uniquement en JSON : {\"memories\":[{\"category\":\"preference\",\"key\":\"communication-style\",\"content\":\"Préfère les réponses courtes et directes.\"}]}. Maximum 3 souvenirs.",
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
        .filter((item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null
        )
        .filter((item) =>
          typeof item.category === "string" &&
          MEMORY_CATEGORIES.has(item.category as MemoryCategory) &&
          typeof item.key === "string" &&
          typeof item.content === "string"
        )
        .map((item) => ({
          category: item.category as MemoryCategory,
          key: (item.key as string).trim(),
          content: (item.content as string).trim()
        }))
        .filter((item) => item.key.length > 0 && item.content.length > 0 && item.content.length <= 240)
        .slice(0, 3);
    } catch {
      return [];
    }
  }
}
