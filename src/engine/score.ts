import type { MatchFactor, MatchScore } from '@/types/domain'

/** Combine weighted factors into a 0-100 score, keeping the factors visible. */
export function weighted(factors: MatchFactor[]): MatchScore {
  const total = factors.reduce((s, f) => s + f.weight * f.score, 0)
  return { score: Math.round(total * 100), factors }
}

export function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}
