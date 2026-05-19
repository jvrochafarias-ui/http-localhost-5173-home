import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { dirname, join } from 'path';
import { UserRole } from '../../common/auth/roles.decorator';

export type AuthUserRecord = {
  id: string;
  email: string;
  role: UserRole;
  nome: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
};

export type AuthTokenRecord = {
  id: string;
  email: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  consumedAt?: string;
};

export type AuthSessionRecord = {
  id: string;
  userId: string;
  email: string;
  role: UserRole;
  loginAt: string;
  expiresAt: string;
  revokedAt?: string;
};

type AccessLogRecord = {
  id: string;
  email?: string;
  role?: UserRole;
  event: string;
  ip?: string;
  userAgent?: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
};

type RateLimitRecord = {
  key: string;
  hits: string[];
};

type AuthStoreState = {
  users: AuthUserRecord[];
  tokens: AuthTokenRecord[];
  sessions: AuthSessionRecord[];
  accessLogs: AccessLogRecord[];
  rateLimits: RateLimitRecord[];
};

const defaultState: AuthStoreState = {
  users: [],
  tokens: [],
  sessions: [],
  accessLogs: [],
  rateLimits: [],
};

@Injectable()
export class AuthStoreService {
  private readonly logger = new Logger(AuthStoreService.name);
  private readonly filePath =
    process.env.AUTH_STORE_PATH ??
    join(process.cwd(), '.tmp', 'auth-store.json');
  private queue = Promise.resolve();

  async upsertUser(input: {
    email: string;
    role: UserRole;
    nome: string;
    lastLoginAt?: string;
  }) {
    return this.update((state) => {
      const now = new Date().toISOString();
      const existing = state.users.find((user) => user.email === input.email);

      if (existing) {
        existing.role = input.role;
        existing.nome = input.nome;
        existing.active = true;
        existing.updatedAt = now;
        existing.lastLoginAt = input.lastLoginAt ?? existing.lastLoginAt;
        return existing;
      }

      const user: AuthUserRecord = {
        id: randomUUID(),
        email: input.email,
        role: input.role,
        nome: input.nome,
        active: true,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: input.lastLoginAt,
      };
      state.users.push(user);
      return user;
    });
  }

  async createToken(input: {
    email: string;
    codeHash: string;
    expiresAt: string;
    maxAttempts: number;
  }) {
    return this.update((state) => {
      const now = new Date().toISOString();
      const token: AuthTokenRecord = {
        id: randomUUID(),
        email: input.email,
        codeHash: input.codeHash,
        expiresAt: input.expiresAt,
        attempts: 0,
        maxAttempts: input.maxAttempts,
        createdAt: now,
      };

      state.tokens.push(token);
      this.prune(state);
      return token;
    });
  }

  async getActiveToken(email: string) {
    const state = await this.read();
    const now = Date.now();

    return state.tokens
      .filter(
        (token) =>
          token.email === email &&
          !token.consumedAt &&
          new Date(token.expiresAt).getTime() > now,
      )
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0];
  }

  async registerTokenAttempt(tokenId: string) {
    return this.update((state) => {
      const token = state.tokens.find((item) => item.id === tokenId);

      if (token) {
        token.attempts += 1;
      }

      return token;
    });
  }

  async consumeToken(tokenId: string) {
    return this.update((state) => {
      const token = state.tokens.find((item) => item.id === tokenId);

      if (token) {
        token.consumedAt = new Date().toISOString();
      }

      return token;
    });
  }

  async createSession(input: {
    userId: string;
    email: string;
    role: UserRole;
    expiresAt: string;
  }) {
    return this.update((state) => {
      const session: AuthSessionRecord = {
        id: randomUUID(),
        userId: input.userId,
        email: input.email,
        role: input.role,
        loginAt: new Date().toISOString(),
        expiresAt: input.expiresAt,
      };

      state.sessions.push(session);
      this.prune(state);
      return session;
    });
  }

  async getSession(sessionId: string) {
    const state = await this.read();
    return state.sessions.find((session) => session.id === sessionId);
  }

  async revokeSession(sessionId: string) {
    return this.update((state) => {
      const session = state.sessions.find((item) => item.id === sessionId);

      if (session && !session.revokedAt) {
        session.revokedAt = new Date().toISOString();
      }

      return session;
    });
  }

  async addAccessLog(input: Omit<AccessLogRecord, 'id' | 'createdAt'>) {
    return this.update((state) => {
      state.accessLogs.push({
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        ...input,
      });

      state.accessLogs = state.accessLogs.slice(-1000);
    });
  }

  async hitRateLimit(key: string, maxHits: number, windowMs: number) {
    return this.update((state) => {
      const now = Date.now();
      const windowStart = now - windowMs;
      let record = state.rateLimits.find((item) => item.key === key);

      if (!record) {
        record = { key, hits: [] };
        state.rateLimits.push(record);
      }

      record.hits = record.hits.filter(
        (hit) => new Date(hit).getTime() >= windowStart,
      );
      record.hits.push(new Date(now).toISOString());

      return {
        allowed: record.hits.length <= maxHits,
        remaining: Math.max(maxHits - record.hits.length, 0),
        resetAt: new Date(windowStart + windowMs).toISOString(),
      };
    });
  }

  private async update<T>(mutator: (state: AuthStoreState) => T | Promise<T>) {
    const task = this.queue.then(async () => {
      const state = await this.read();
      const result = await mutator(state);
      await this.write(state);
      return result;
    });

    this.queue = task.then(
      () => undefined,
      () => undefined,
    );

    return task;
  }

  private async read(): Promise<AuthStoreState> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AuthStoreState>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        tokens: Array.isArray(parsed.tokens) ? parsed.tokens : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        accessLogs: Array.isArray(parsed.accessLogs) ? parsed.accessLogs : [],
        rateLimits: Array.isArray(parsed.rateLimits) ? parsed.rateLimits : [],
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn('Nao foi possivel ler o armazenamento local de auth.');
      }

      return {
        users: [],
        tokens: [],
        sessions: [],
        accessLogs: [],
        rateLimits: [],
      };
    }
  }

  private async write(state: AuthStoreState) {
    await fs.mkdir(dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, `${JSON.stringify(state, null, 2)}\n`);
  }

  private prune(state: AuthStoreState) {
    const now = Date.now();
    const tokenRetentionMs = 24 * 60 * 60_000;
    state.tokens = state.tokens.filter(
      (token) => new Date(token.expiresAt).getTime() + tokenRetentionMs > now,
    );
    state.sessions = state.sessions.filter(
      (session) => new Date(session.expiresAt).getTime() > now && !session.revokedAt,
    );
  }
}
