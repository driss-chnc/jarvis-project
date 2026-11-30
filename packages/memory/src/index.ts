import Database from "better-sqlite3";
import type { MemoryStore } from "@jarvis/core";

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
      )
    `);
  }

  getAll(): string[] {
    const rows = this.database
      .prepare("SELECT content FROM memories ORDER BY created_at DESC LIMIT 40")
      .all() as Array<{ content: string }>;
    return rows.map((row) => row.content);
  }

  saveMany(memories: string[]): void {
    const insert = this.database.prepare(`
      INSERT INTO memories (content)
      SELECT ?
      WHERE NOT EXISTS (
        SELECT 1 FROM memories WHERE lower(content) = lower(?)
      )
    `);
    const save = this.database.transaction((items: string[]) => {
      for (const raw of items) {
        const content = raw.trim();
        if (content.length > 0 && content.length <= 240) insert.run(content, content);
      }
    });
    save(memories);
  }

  deleteMatching(query: string): number {
    const term = query.trim().toLocaleLowerCase("fr");
    if (!term) return 0;
    const result = this.database
      .prepare("DELETE FROM memories WHERE lower(content) LIKE ?")
      .run(`%${term.replace(/[%_]/g, "\\$&")}%`);
    return result.changes;
  }

  clear(): number {
    return this.database.prepare("DELETE FROM memories").run().changes;
  }

  close(): void {
    this.database.close();
  }
}
