export interface ShiftTeamMember {
  posisiId: string;
  pegawaiId: string;
  nama: string;
}

/** Resolves which employee should be attributed for an action tied to a position in the active shift. */
export function resolvePositionAttribution(
  activeTeam: ShiftTeamMember[],
  targetPosisiId: string,
):
  | { mode: 'AUTO'; pegawaiId: string; nama: string }
  | { mode: 'CHOOSE_FROM_POSITION'; candidates: ShiftTeamMember[] }
  | { mode: 'FALLBACK_ALL_TEAM'; candidates: ShiftTeamMember[] } {
  const positionMembers = activeTeam.filter((m) => m.posisiId === targetPosisiId);
  if (positionMembers.length === 1) {
    return { mode: 'AUTO', pegawaiId: positionMembers[0].pegawaiId, nama: positionMembers[0].nama };
  }
  if (positionMembers.length > 1) {
    return { mode: 'CHOOSE_FROM_POSITION', candidates: positionMembers };
  }
  const uniqueAll = Array.from(
    new Map(activeTeam.map((m) => [m.pegawaiId, m])).values(),
  );
  return { mode: 'FALLBACK_ALL_TEAM', candidates: uniqueAll };
}
