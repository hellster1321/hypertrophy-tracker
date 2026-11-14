// Sessions logged before blocks existed have no blockNumber — treat them as Block 1.
export function blockOf(session) {
  return session.blockNumber ?? 1;
}

export function sessionsInBlock(sessions, blockNumber) {
  return sessions.filter(s => blockOf(s) === blockNumber);
}

/**
 * Chronological order across the whole training history.
 * Session numbers restart at 1 each block, so block has to be compared first.
 */
export function compareChronological(a, b) {
  // A re-entry session shares its number with the counted session that follows
  // it, so within a number re-entry sessions come first, in their own order.
  const re = s => (s.reentry ? (s.reentryIndex ?? 1) : 99);
  return blockOf(a) - blockOf(b)
    || a.sessionNumber - b.sessionNumber
    || re(a) - re(b)
    || String(a.date ?? '').localeCompare(String(b.date ?? ''));
}

export function sortNewestFirst(sessions) {
  return [...sessions].sort((a, b) => compareChronological(b, a));
}

export function blockLabel(block) {
  return block?.name ? `Block ${block.number} — ${block.name}` : `Block ${block?.number ?? 1}`;
}

export function blockDateRange(block, sessions) {
  const dates = sessions.map(s => s.date).filter(Boolean).sort();
  if (!dates.length) return block?.startedAt ?? '';
  if (dates.length === 1) return dates[0];
  return `${dates[0]} → ${dates[dates.length - 1]}`;
}
