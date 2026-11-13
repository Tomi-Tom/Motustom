/**
 * Le canal natif, sans réseau : fausse horloge, faux socket.
 *
 * Ce qui compte ici est le battement de cœur. Une coupure sans fermeture TCP
 * doit se voir en quelques secondes, et l'ancien Worker, qui ne connaît pas
 * `ping`, ne doit jamais faire tomber la table.
 */

import { describe, expect, it, vi } from 'vitest';

import { Channel, HEARTBEAT_MS, HEARTBEAT_TIMEOUT_MS, type SocketLike, type Timers } from './channel.js';
import { encodeFrame } from './transport.js';

interface FakeSocket extends SocketLike {
  sent: { id: number; e: string }[];
  closed: boolean;
  deliver: (raw: string) => void;
}

function fakeSocket(): FakeSocket {
  const socket: FakeSocket = {
    sent: [],
    closed: false,
    send(data) {
      socket.sent.push(JSON.parse(data) as { id: number; e: string });
    },
    close() {
      socket.closed = true;
    },
    onopen: null,
    onclose: null,
    onmessage: null,
    onerror: null,
    deliver(raw) {
      socket.onmessage?.({ data: raw });
    },
  };
  return socket;
}

function fakeTimers(): Timers & { advance: (ms: number) => void } {
  let now = 0;
  const jobs: { at: number; run: () => void; dead: boolean }[] = [];
  return {
    set(run, delay) {
      const job = { at: now + delay, run, dead: false };
      jobs.push(job);
      return job;
    },
    clear(handle) {
      if (handle) (handle as { dead: boolean }).dead = true;
    },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const next = jobs.filter((job) => !job.dead && job.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        next.dead = true;
        now = next.at;
        next.run();
      }
      now = end;
    },
  };
}

function opened(heartbeat = true) {
  const timers = fakeTimers();
  const sockets: FakeSocket[] = [];
  const channel = new Channel(
    () => {
      const socket = fakeSocket();
      sockets.push(socket);
      return socket;
    },
    timers,
    { heartbeat },
  );
  sockets[0]?.onopen?.();
  const pings = (index = sockets.length - 1) => sockets[index]?.sent.filter((frame) => frame.e === 'ping') ?? [];
  const answer = (ok: boolean) => {
    const socket = sockets.at(-1);
    const ping = pings().at(-1);
    if (!socket || !ping) throw new Error('pas de ping à accuser');
    socket.deliver(
      encodeFrame({ t: 'ack', id: ping.id, r: ok ? { ok: true, data: null } : { ok: false, error: 'Demande inconnue' } }),
    );
  };
  return { channel, timers, sockets, pings, answer };
}

describe('channel — battement de cœur', () => {
  it('envoie un ping toutes les 3 s tant que le serveur répond', () => {
    const { channel, timers, pings, answer } = opened();
    for (let beat = 1; beat <= 5; beat += 1) {
      timers.advance(HEARTBEAT_MS);
      expect(pings()).toHaveLength(beat);
      answer(true);
    }
    expect(channel.connected).toBe(true);
  });

  it('un ping resté sans réponse vaut coupure, et le canal se rouvre', () => {
    const { channel, timers, sockets } = opened();
    const lost = vi.fn();
    channel.on('disconnect', lost);
    timers.advance(HEARTBEAT_MS);
    // Le réseau est tombé sans fermeture : rien ne revient, rien ne se ferme.
    timers.advance(HEARTBEAT_TIMEOUT_MS - 1);
    expect(lost).not.toHaveBeenCalled();
    timers.advance(1);
    expect(lost).toHaveBeenCalledTimes(1);
    expect(channel.connected).toBe(false);
    expect(sockets[0]?.closed).toBe(true);
    timers.advance(600);
    expect(sockets).toHaveLength(2);
    // Le vieux socket qui se réveille ne dit plus rien au canal.
    sockets[0]?.onclose?.();
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it('le refus « Demande inconnue » de l’ancien Worker compte comme une réponse', () => {
    const { channel, timers, pings, answer } = opened();
    const lost = vi.fn();
    channel.on('disconnect', lost);
    for (let beat = 0; beat < 10; beat += 1) {
      timers.advance(HEARTBEAT_MS);
      answer(false);
    }
    expect(pings()).toHaveLength(10);
    expect(lost).not.toHaveBeenCalled();
    expect(channel.connected).toBe(true);
  });

  it('ne bat pas quand on l’éteint', () => {
    const { timers, pings } = opened(false);
    timers.advance(30_000);
    expect(pings()).toHaveLength(0);
  });

  it('se tait après une déconnexion volontaire', () => {
    const { channel, timers, sockets } = opened();
    channel.disconnect();
    timers.advance(30_000);
    expect(sockets).toHaveLength(1);
    expect(sockets[0]?.sent).toHaveLength(0);
  });
});
