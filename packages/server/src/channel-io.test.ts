/**
 * La façade du canal natif (serveur Node et Durable Object) : le battement de
 * cœur côté serveur. Un client qui battait et se tait est fermé, et son siège
 * passe absent ; un ancien client, muet par nature, ne l'est jamais.
 */

import { describe, expect, it, vi } from 'vitest';

import { SERVER_SILENCE_MS, encodeFrame, type Timers } from '@motustom/engine';

import { ChannelIO } from './channel-io.js';

function clocked() {
  let now = 0;
  const jobs: { at: number; run: () => void; dead: boolean }[] = [];
  const timers: Timers = {
    set: (run, delay) => {
      const job = { at: now + delay, run, dead: false };
      jobs.push(job);
      return job;
    },
    clear: (handle) => {
      if (handle) (handle as { dead: boolean }).dead = true;
    },
  };
  const advance = (ms: number): void => {
    const end = now + ms;
    for (;;) {
      const next = jobs.filter((job) => !job.dead && job.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      next.dead = true;
      now = next.at;
      next.run();
    }
    now = end;
  };
  return { timers, advance, now: () => now };
}

function setup() {
  const clock = clocked();
  const io = new ChannelIO({ now: clock.now, timers: clock.timers });
  const gone = vi.fn();
  io.on('connection', (socket) => {
    socket.on('ping', ((_payload: unknown, ack: (r: unknown) => void) => ack({ ok: true, data: null })) as never);
    socket.on('disconnect', (() => gone(socket.id)) as never);
  });
  const connect = () => {
    const transport = { sent: [] as string[], closed: false, send(data: string) { transport.sent.push(data); }, close() { transport.closed = true; } };
    const session = io.attach(transport, '127.0.0.1');
    return { transport, session };
  };
  let id = 0;
  const ping = (session: { receive: (raw: unknown) => void }) => {
    id += 1;
    session.receive(encodeFrame({ t: 'req', id, e: 'ping', d: {} }));
  };
  return { io, clock, gone, connect, ping };
}

describe('ChannelIO — battement de cœur', () => {
  it('répond au ping', () => {
    const { connect, ping } = setup();
    const { transport, session } = connect();
    ping(session);
    expect(JSON.parse(transport.sent[0] ?? '{}')).toMatchObject({ t: 'ack', r: { ok: true } });
  });

  it('ferme un client qui battait puis se tait, et le câblage le voit partir', () => {
    const { clock, gone, connect, ping } = setup();
    const { transport, session } = connect();
    ping(session);
    clock.advance(SERVER_SILENCE_MS);
    expect(gone).not.toHaveBeenCalled();
    clock.advance(2_100);
    expect(gone).toHaveBeenCalledWith(session.id);
    expect(transport.closed).toBe(true);
  });

  it('garde un client qui bat régulièrement', () => {
    const { clock, gone, connect, ping } = setup();
    const { session } = connect();
    for (let i = 0; i < 20; i += 1) {
      ping(session);
      clock.advance(3_000);
    }
    expect(gone).not.toHaveBeenCalled();
  });

  it('ne ferme jamais un ancien client qui ne bat pas', () => {
    const { clock, gone, connect, ping, io } = setup();
    const old = connect();
    const fresh = connect();
    ping(fresh.session);
    clock.advance(60_000);
    expect(gone).toHaveBeenCalledTimes(1);
    expect(gone).toHaveBeenCalledWith(fresh.session.id);
    expect(old.transport.closed).toBe(false);
    expect(io.clientsCount).toBe(1);
  });
});
