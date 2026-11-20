import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { GcdDatabaseState } from '../types/domain.ts';
import { createInitialDemoState } from '../../../database/seed/demoData.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'gcd_store.json');
export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  const demoUploadDir = path.join(UPLOAD_DIR, 'demo');
  if (!fs.existsSync(demoUploadDir)) {
    fs.mkdirSync(demoUploadDir, { recursive: true });
  }
  // Ensure demo PDF files exist on disk so downloads work cleanly
  const demoFiles = [
    'demo-cv-salma.pdf',
    'demo-diplome-salma.pdf',
    'demo-diplome-amina.pdf',
    'demo-rapport-youssef.pdf',
  ];
  for (const fname of demoFiles) {
    const fpath = path.join(demoUploadDir, fname);
    if (!fs.existsSync(fpath)) {
      const minimalPdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 96 >> stream
BT /F1 14 Tf 50 760 Td (GCD USMBA - Document de demonstration : ${fname}) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000387 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
455
%%EOF`;
      fs.writeFileSync(fpath, minimalPdf, 'utf-8');
    }
  }
}

function loadState(): GcdDatabaseState {
  ensureDirectories();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialDemoState();
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  const raw = fs.readFileSync(STORE_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as GcdDatabaseState;
  const hasHashedUsers =
    Array.isArray(parsed.utilisateurs) &&
    parsed.utilisateurs.some((u) => typeof u.passwordHash === 'string' && u.passwordHash.startsWith('$2'));

  if (!hasHashedUsers) {
    const fresh = createInitialDemoState();
    saveState(fresh);
    return fresh;
  }
  return parsed;
}

function saveState(state: GcdDatabaseState) {
  ensureDirectories();
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

let writeQueue = Promise.resolve();

export class LocalPersistentStore {
  read(): GcdDatabaseState {
    return loadState();
  }

  /**
   * Executes a state mutation inside a serialized atomic transaction.
   * Mirrors Prisma $transaction semantics for multi-entity updates.
   */
  async transaction<T>(fn: (draft: GcdDatabaseState) => Promise<T> | T): Promise<T> {
    let result!: T;
    const next = writeQueue.then(async () => {
      const current = loadState();
      const draft: GcdDatabaseState = structuredClone(current);
      result = await fn(draft);
      saveState(draft);
    });
    writeQueue = next.catch(() => {});
    await next;
    return result;
  }

  async resetToDemo(): Promise<GcdDatabaseState> {
    return this.transaction((draft) => {
      const fresh = createInitialDemoState();
      Object.assign(draft, fresh);
      return fresh;
    });
  }
}

export const dbStore = new LocalPersistentStore();

export function newId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}
