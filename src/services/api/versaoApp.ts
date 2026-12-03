import { api } from './client';
import type { VersaoPublicada } from '../../utils/versaoApp';

export function getVersaoAndroid(): Promise<{ publicada: VersaoPublicada | null }> {
  return api.get<{ publicada: VersaoPublicada | null }>('/app/android');
}
