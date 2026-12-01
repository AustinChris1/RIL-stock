import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export class JsonFile<T> {
  constructor(
    readonly filePath: string,
    private readonly defaultValue: T,
  ) {}

  async exists(): Promise<boolean> {
    try {
      await fs.access(this.filePath);
      return true;
    } catch {
      return false;
    }
  }

  async read(): Promise<T> {
    let raw: string;
    try {
      raw = await fs.readFile(this.filePath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return structuredClone(this.defaultValue);
      throw error;
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new Error(`Data file is not valid JSON: ${this.filePath}`);
    }
  }

  /** Write to a temp file then rename, so a crash can never leave a half-written file. */
  async write(data: T): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.${randomBytes(6).toString('hex')}.tmp`;
    await fs.writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    try {
      await fs.rename(tempPath, this.filePath);
    } catch (error) {
      await fs.rm(tempPath, { force: true });
      throw error;
    }
  }
}
