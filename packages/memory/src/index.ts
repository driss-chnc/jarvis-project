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
    const insert = this.database.prepare(
      "INSERT OR IGNORE INTO memories (content) VALUES (?)"
    );
    const save = this.database.transaction((items: string[]) => {
      for (const item of items) insert.run(item);
    });
    save(memories);
  }

  close(): void {
    this.database.close();
  }
}
