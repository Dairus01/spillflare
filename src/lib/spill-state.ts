import { stateCodes } from "@/lib/format";
import type { SpillRow } from "@/types/domain";

const stateNameLookup = new Map(
  Object.values(stateCodes).map((name) => [name.toLowerCase(), name]),
);

const resolvedStates = new Map<string, readonly string[]>();

/** Resolve only explicit source state values; never infer state from location text. */
export function spillStateNames(row: SpillRow): readonly string[] {
  const value = row.statesaffected?.trim();
  if (!value) return [];
  let names = resolvedStates.get(value);
  if (!names) {
    names = resolveStates(value);
    resolvedStates.set(value, names);
  }
  return names;
}

function resolveStates(value: string) {
  return [...new Set(value.split(",").flatMap((part) => {
    const token = part.trim();
    if (!token) return [];
    const code = token.toUpperCase() === "FCT" ? "FC" : token.toUpperCase();
    const name = stateCodes[code] ?? stateNameLookup.get(token.toLowerCase());
    return name ? [name] : [];
  }))];
}

export function spillMatchesState(row: SpillRow, stateName: string) {
  return spillStateNames(row).some(
    (name) => name.toLowerCase() === stateName.toLowerCase(),
  );
}
