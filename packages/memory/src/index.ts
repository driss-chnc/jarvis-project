import Database from "better-sqlite3";
import type { MemoryItem, MemoryStore } from "@jarvis/core";

const STOP_WORDS = new Set([
  "avec", "dans", "pour", "mais", "donc", "alors", "quoi", "comment",
  "quel", "quelle", "quels", "quelles", "est", "suis", "sont", "être",
  "avoir", "faire", "cela", "ceci", "cette", "mon", "ma", "mes", "ton",
  "ta", "tes", "les", "des", "une", "uns", "sur", "par", "qui", "que",
  "quoi", "aux", "leur", "leurs", "plus", "moins", "très", "bien"
]);

function tokenize(value: string): string[] {
  return value
    .toLocaleLowerCase("fr")
    .match(/[a-zà-ÿ0-9]+/gi)
    ?.filter((word) => word.length > 2 && !STOP_WORDS.has(word)) ?? [];
}

export class SQLiteMemoryStore implements MemoryStore {
  private readonly database: Database.Database;

  constructor(databasePath: string) {
    this.database = new Database(databasePath);
    this.database.pragma("journal_mode = WAL");
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS memories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        content TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS memory_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category TEXT NOT NULL,
        memory_key TEXT NOT NULL,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(category, memory_key)
      );

      INSERT OR IGNORE INTO memory_entries (category, memory_key, content)
      SELECT 'general', 'legacy-' || id, content
      FROM memories;
    `);
  }

  getAll(): MemoryItem[] {
    return this.database
      .prepare(`
        SELECT category, memory_key AS key, content
        FROM memory_entries
        ORDER BY updated_at DESC
        LIMIT 100
      `)
      .all() as MemoryItem[];
  }

  getRelevant(query: string): MemoryItem[] {
    const memories = this.getAll();
    const queryWords = [...new Set(tokenize(query))];
    if (queryWords.length === 0) return memories.slice(0, 5);

    return memories
      .map((memory) => {
        const searchable = new Set(tokenize(
          `${memory.category} ${memory.key.replace(/[-_]/g, " ")} ${memory.content}`
        ));
        const score = queryWords.reduce(
          (total, word) => total + (searchable.has(word) ? 1 : 0),
          0
        );
        return { memory, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((entry) => entry.memory);
  }

  saveMany(memories: MemoryItem[]): void {
    const upsert = this.database.prepare(`
      INSERT INTO memory_entries (category, memory_key, content)
      VALUES (?, ?, ?)
      ON CONFLICT(category, memory_key)
      DO UPDATE SET content = excluded.content, updated_at = CURRENT_TIMESTAMP
    `);

    const save = this.database.transaction((items: MemoryItem[]) => {
      for (const item of items) {
        const category = item.category;
        const key = item.key.trim().toLocaleLowerCase("fr").replace(/[^a-z0-9_-]+/g, "-");
        const content = item.content.trim();
        if (!key || !content || content.length > 240) continue;
        upsert.run(category, key, content);
      }
    });
    save(memories);
  }

  deleteMatching(query: string): number {
    const term = query.trim();
    if (!term) return 0;
    return this.database
      .prepare("DELETE FROM memory_entries WHERE instr(lower(content), lower(?)) > 0 OR instr(lower(category), lower(?)) > 0")
      .run(term, term).changes;
  }

  clear(): number {
    return this.database.prepare("DELETE FROM memory_entries").run().changes;
  }

  close(): void {
    this.database.close();
  }
}
