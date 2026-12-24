import { ui } from '../../assets/manifest';
import type { Alert, BeastHud } from '../../generated/types';

type Face = keyof typeof ui.portrait.tags;

/** The face for the most important thing about the beast. */
export function faceOf(beast: BeastHud, alerts: readonly Alert[]): Face {
  const { motion } = beast;
  if (motion === 'bristling' || motion === 'shaking') return 'angry';
  if (motion === 'exhausted' || motion === 'dead') return 'sleep';
  const has = (code: Alert['code']) => alerts.some((alert) => alert.code === code);
  if (has('beast_angry')) return 'angry';
  if (has('beast_hurt')) return 'hurt';
  if (has('beast_hungry')) return 'hungry';
  if (has('beast_tired')) return 'tired';
  if (motion === 'resting') return 'sleep';
  return beast.mood >= 750 ? 'happy' : 'calm';
}

/** Which of the five words for the mood fits, 0 the worst. */
export const moodWord = (mood: number): number => Math.min(4, Math.floor(mood / 200));
