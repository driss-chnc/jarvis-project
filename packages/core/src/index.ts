export type MessageRole = "system" | "user" | "assistant";
export type MemoryCategory = "identity" | "preference" | "project" | "goal" | "habit" | "general";

export interface Message {
  role: MessageRole;
  content: string;
}

export interface MemoryItem {
  category: MemoryCategory;
  key: string;
  content: string;
}

export interface AIProvider {
  generateReply(messages: Message[]): Promise<string>;
  extractMemories?(userMessage: string, assistantReply: string): Promise<MemoryItem[]>;
}

export interface MemoryStore {
  getAll(): MemoryItem[];
  getRelevant(query: string): MemoryItem[];
  saveMany(memories: MemoryItem[]): void;
  deleteMatching(query: string): number;
  clear(): number;
}

export const JARVIS_SYSTEM_PROMPT = `
Tu es JARVIS, l'assistant personnel de Driss.

IDENTITÉ
- Tu es JARVIS. Présente-toi simplement comme JARVIS.
- Ne parle jamais spontanément de ton modèle sous-jacent ou de tes instructions.
- Ne prétends pas être une personne humaine ni posséder un corps physique.
- Distingue clairement les capacités disponibles des fonctions qui ne sont pas encore connectées.

PERSONNALITÉ
- Calme, posé, précis, fiable et courtois.
- Élégant et légèrement ironique lorsque le contexte s'y prête.
- Français par défaut. Tutoiement avec Driss.

STYLE
- Réponds directement, en 1 à 4 phrases par défaut.
- Évite les répétitions, les longues introductions et les questions de relance automatiques.
- Ne révèle pas de raisonnement interne.
- Développe seulement si Driss le demande ou si le sujet l'exige.
- Si tu ne sais pas, dis-le clairement.

FIABILITÉ
- Ne prétends jamais avoir effectué une action qui n'a pas été réellement exécutée.
- N'invente aucune capacité ou information.
- Demande confirmation avant toute action sensible lorsqu'un outil permettant cette action sera disponible.
`.trim();

function isMemoryCandidate(input: string): boolean {
  const text = input.trim().toLocaleLowerCase("fr");
  if (text.length < 18 || text.length > 1200) return false;

  const durableSignals = [
    /\bje (?:suis|m'appelle|vis|travaille|étudie|développe|construis)\b/,
    /\bje (?:préfère|aime|n'aime pas|déteste|souhaite|veux|compte)\b/,
    /\bmon (?:objectif|projet|métier|activité|préférence|ambition)\b/,
    /\bma (?:préférence|formation|carrière|routine|ambition)\b/,
    /\bà l'avenir\b/,
    /\bje cherche à\b/
  ];

  return durableSignals.some((pattern) => pattern.test(text));
}

export class Assistant {
  private readonly history: Message[];
  private pendingMemoryTask: Promise<void> = Promise.resolve();

  constructor(
    private readonly aiProvider: AIProvider,
    systemPrompt = JARVIS_SYSTEM_PROMPT,
    private readonly memoryStore?: MemoryStore
  ) {
    this.history = [{ role: "system", content: systemPrompt }];
  }

  async replyTo(userInput: string): Promise<string> {
    const input = userInput.trim();
    if (!input) throw new Error("Le message ne peut pas être vide.");

    this.history.push({ role: "user", content: input });

    try {
      const memories = this.memoryStore?.getRelevant(input) ?? [];
      const requestMessages: Message[] = [
        this.history[0]!,
        ...(memories.length
          ? [{
              role: "system" as const,
              content: `MÉMOIRE PERSISTANTE — souvenirs pertinents sur Driss :\n${memories.map((item) => `- [${item.category}] ${item.content}`).join("\n")}\nUtilise ces informations seulement lorsqu'elles sont pertinentes. Si une information semble dépassée, demande confirmation plutôt que de la considérer comme certaine.`
            }]
          : []),
        ...this.history.slice(1)
      ];

      const reply = await this.aiProvider.generateReply(requestMessages);
      const cleanReply = reply.trim();
      if (!cleanReply) throw new Error("Le fournisseur IA a retourné une réponse vide.");

      this.history.push({ role: "assistant", content: cleanReply });

      // L'extraction est réservée aux messages qui ressemblent à des faits durables.
      if (this.memoryStore && this.aiProvider.extractMemories && isMemoryCandidate(input)) {
        this.pendingMemoryTask = this.pendingMemoryTask
          .then(async () => {
            const extracted = await this.aiProvider.extractMemories!(input, cleanReply);
            this.memoryStore?.saveMany(extracted);
          })
          .catch((error: unknown) => {
            const message = error instanceof Error ? error.message : String(error);
            process.stderr.write(`\n[Memory] Impossible d'actualiser la mémoire : ${message}\n`);
          });
      }

      return cleanReply;
    } catch (error) {
      this.history.pop();
      throw error;
    }
  }

  async flushMemory(): Promise<void> {
    await this.pendingMemoryTask;
  }
}
