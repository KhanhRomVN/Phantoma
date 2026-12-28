import { requireString } from '../../validation/validation';

const TICKET_TTL_MS = 30000;

interface TicketEntry {
  clientId: string;
  expiresAt: number;
}

export class TerminalTicketService {
  private readonly tickets = new Map<string, TicketEntry>();

  constructor(
    private readonly newId: () => string,
    private readonly now: () => number = Date.now,
  ) {}

  issue(rawClientId: unknown): { ticket: string; expiresInMs: number } {
    const clientId = requireString(rawClientId, 'clientId');
    this.sweep();
    const ticket = this.newId();
    this.tickets.set(ticket, { clientId, expiresAt: this.now() + TICKET_TTL_MS });
    return { ticket, expiresInMs: TICKET_TTL_MS };
  }

  redeem(ticket: string | null): string | null {
    if (!ticket) return null;
    const entry = this.tickets.get(ticket);
    this.tickets.delete(ticket);
    return entry && entry.expiresAt > this.now() ? entry.clientId : null;
  }

  private sweep(): void {
    const now = this.now();
    for (const [ticket, entry] of this.tickets) {
      if (entry.expiresAt <= now) this.tickets.delete(ticket);
    }
  }
}