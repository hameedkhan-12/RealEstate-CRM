import { createHash, randomBytes } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';

import { CONFIG, type Config } from '../config/config.js';
import { Db } from '../db/db.js';
import { errors } from '../errors.js';
import { TWENTY, type Member, type Twenty } from '../twenty/types.js';

const WINDOW_MS = 15 * 60_000;
const MAX_PER_ACCOUNT = 5;
const MAX_PER_IP = 30;
const MEMBER_CHECK_MS = 5 * 60_000;

const hash = (token: string) => createHash('sha256').update(token).digest();

@Injectable()
export class AuthService {
  // Twenty throttles sign-ins per client IP, but it only ever sees ours, so
  // the BFF counts failures itself.
  private readonly failures = new Map<string, number[]>();
  private readonly memberCheckedAt = new Map<string, number>();

  constructor(
    @Inject(CONFIG) private readonly config: Config,
    @Inject(Db) private readonly db: Db,
    @Inject(TWENTY) private readonly twenty: Twenty,
  ) {}

  async login(email: string, password: string, ip: string, code?: string): Promise<{ token: string; member: Member }> {
    const account = `${ip}|${email.toLowerCase()}`;
    if (this.recent(account).length >= MAX_PER_ACCOUNT || this.recent(ip).length >= MAX_PER_IP) {
      throw errors.tooManyLogins();
    }
    let member: Member;
    try {
      member = await this.twenty.login(email, password, code);
    } catch (error) {
      if ((error as { getStatus?: () => number }).getStatus?.() === 401) {
        for (const key of [account, ip]) this.failures.set(key, [...this.recent(key), Date.now()]);
      }
      throw error;
    }
    this.failures.delete(account);

    const token = randomBytes(32).toString('base64url');
    await this.db.pool.query('DELETE FROM session WHERE expires_at <= now()');
    await this.db.pool.query(
      `INSERT INTO session (token_hash, member_id, member_name, role, expires_at)
       VALUES ($1, $2, $3, $4, now() + $5 * interval '1 hour')`,
      [hash(token), member.id, member.name, member.role, this.config.SESSION_HOURS],
    );
    this.memberCheckedAt.set(member.id, Date.now());
    return { token, member };
  }

  async memberFor(token: string | undefined): Promise<Member> {
    if (!token) throw errors.signedOut();
    const { rows } = await this.db.pool.query<Member>(
      `SELECT member_id AS id, member_name AS name, role FROM session
       WHERE token_hash = $1 AND expires_at > now()`,
      [hash(token)],
    );
    const member = rows[0];
    if (!member) throw errors.signedOut();

    // People removed from the workspace lose access within minutes.
    if (Date.now() - (this.memberCheckedAt.get(member.id) ?? 0) > MEMBER_CHECK_MS) {
      if (!(await this.twenty.memberExists(member.id))) {
        await this.db.pool.query('DELETE FROM session WHERE member_id = $1', [member.id]);
        await this.db.pool.query('DELETE FROM push_subscription WHERE member_id = $1', [member.id]);
        throw errors.signedOut();
      }
      this.memberCheckedAt.set(member.id, Date.now());
    }
    return member;
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) await this.db.pool.query('DELETE FROM session WHERE token_hash = $1', [hash(token)]);
  }

  private recent(key: string): number[] {
    const kept = (this.failures.get(key) ?? []).filter((at) => Date.now() - at < WINDOW_MS);
    if (kept.length) this.failures.set(key, kept);
    else this.failures.delete(key);
    return kept;
  }
}
