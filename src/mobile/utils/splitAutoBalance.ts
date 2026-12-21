export function parseNonNegativeScaledInt(raw: string | undefined, scale = 100): number {
  if (!raw) {
    return 0;
  }
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) {
    return 0;
  }
  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 0;
  }
  return Math.round(parsed * scale);
}

export function formatExactMinor(minor: number): string {
  return (Math.max(0, Math.round(minor)) / 100).toFixed(2);
}

export function formatPercentBps(bps: number): string {
  return `${Math.max(0, Math.round(bps)) / 100}`;
}

export function autoBalanceExactValues(input: {
  totalMinor: number;
  participantIds: string[];
  values: Record<string, string>;
  pinnedIds: ReadonlySet<string>;
}): Record<string, string> {
  const next: Record<string, string> = { ...input.values };
  const pinnedIds = input.participantIds.filter((id) => input.pinnedIds.has(id));
  const unspecifiedIds = input.participantIds.filter((id) => !input.pinnedIds.has(id));

  if (unspecifiedIds.length === 0) {
    return next;
  }

  const totalMinor = Math.max(0, Math.round(input.totalMinor));
  const pinnedSumMinor = pinnedIds.reduce((sum, id) => sum + parseNonNegativeScaledInt(next[id], 100), 0);
  const remainingMinor = Math.max(0, totalMinor - pinnedSumMinor);
  const baseMinor = Math.floor(remainingMinor / unspecifiedIds.length);
  const remainderMinor = remainingMinor - baseMinor * unspecifiedIds.length;

  unspecifiedIds.forEach((id, index) => {
    next[id] = formatExactMinor(baseMinor + (index < remainderMinor ? 1 : 0));
  });

  return next;
}

export function autoBalancePercentValues(input: {
  participantIds: string[];
  values: Record<string, string>;
  pinnedIds: ReadonlySet<string>;
}): Record<string, string> {
  const next: Record<string, string> = { ...input.values };
  const pinnedIds = input.participantIds.filter((id) => input.pinnedIds.has(id));
  const unspecifiedIds = input.participantIds.filter((id) => !input.pinnedIds.has(id));

  if (unspecifiedIds.length === 0) {
    return next;
  }

  const pinnedSumBps = pinnedIds.reduce((sum, id) => sum + parseNonNegativeScaledInt(next[id], 100), 0);
  const remainingBps = Math.max(0, 10000 - pinnedSumBps);
  const baseBps = Math.floor(remainingBps / unspecifiedIds.length);
  const remainderBps = remainingBps - baseBps * unspecifiedIds.length;

  unspecifiedIds.forEach((id, index) => {
    next[id] = formatPercentBps(baseBps + (index < remainderBps ? 1 : 0));
  });

  return next;
}

export function updateExactValueWithAutoBalance(input: {
  totalMinor: number;
  participantIds: string[];
  values: Record<string, string>;
  pinnedIds: ReadonlySet<string>;
  editedParticipantId: string;
  rawValue: string;
}): { values: Record<string, string>; pinnedIds: Set<string> } {
  const nextPinnedIds = new Set(input.pinnedIds);
  nextPinnedIds.add(input.editedParticipantId);
  const nextValues = autoBalanceExactValues({
    totalMinor: input.totalMinor,
    participantIds: input.participantIds,
    values: { ...input.values, [input.editedParticipantId]: input.rawValue },
    pinnedIds: nextPinnedIds,
  });
  return { values: nextValues, pinnedIds: nextPinnedIds };
}

export function updatePercentValueWithAutoBalance(input: {
  participantIds: string[];
  values: Record<string, string>;
  pinnedIds: ReadonlySet<string>;
  editedParticipantId: string;
  rawValue: string;
}): { values: Record<string, string>; pinnedIds: Set<string> } {
  const nextPinnedIds = new Set(input.pinnedIds);
  nextPinnedIds.add(input.editedParticipantId);
  const nextValues = autoBalancePercentValues({
    participantIds: input.participantIds,
    values: { ...input.values, [input.editedParticipantId]: input.rawValue },
    pinnedIds: nextPinnedIds,
  });
  return { values: nextValues, pinnedIds: nextPinnedIds };
}
