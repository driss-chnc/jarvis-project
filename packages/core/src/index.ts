export type MessageRole = "system" | "user" | "assistant";

export interface Message {
  role: MessageRole;
  content: string;
}

export interface AIProvider {
  generateReply(messages: Message[]): Promise<string>;
}

const DEFAULT_SYSTEM_PROMPT =
  "Tu es JARVIS, un assistant personnel intelligent, calme, précis et fiable. " +
  "Tu réponds en français par défaut. Tu es honnête sur tes limites et tu ne prétends " +
  "jamais avoir effectué une action que tu n'as pas réellement effectuée.";

export class Assistant {
  private readonly history: Message[];

  constructor(
    private readonly aiProvider: AIProvider,
    systemPrompt = DEFAULT_SYSTEM_PROMPT
  ) {
    this.history = [{ role: "system", content: systemPrompt }];
  }

  async replyTo(userInput: string): Promise<string> {
    const input = userInput.trim();

    if (!input) {
      throw new Error("Le message ne peut pas être vide.");
    }

    this.history.push({ role: "user", content: input });

    try {
      const reply = await this.aiProvider.generateReply(this.history);
      const cleanReply = reply.trim();

      if (!cleanReply) {
        throw new Error("Le fournisseur IA a retourné une réponse vide.");
      }

      this.history.push({ role: "assistant", content: cleanReply });
      return cleanReply;
    } catch (error) {
      this.history.pop();
      throw error;
    }
  }
}
