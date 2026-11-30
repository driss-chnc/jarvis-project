export type MessageRole = "system" | "user" | "assistant";

export interface Message {
  role: MessageRole;
  content: string;
}

export interface AIProvider {
  generateReply(messages: Message[]): Promise<string>;
}

export class Assistant {
  constructor(private readonly aiProvider: AIProvider) {}

  async replyTo(userInput: string): Promise<string> {
    const input = userInput.trim();

    if (input.length === 0) {
      throw new Error("Le message ne peut pas être vide.");
    }

    return this.aiProvider.generateReply([
      { role: "user", content: input }
    ]);
  }
}
