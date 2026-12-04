import type { VersaoPublicada } from '@/src/utils/versaoApp';

// Na web (e no iPhone) não há o que avisar: a página se atualiza sozinha. O
// app Android usa versaoPublicada.android.ts.
export async function lerVersaoPublicada(): Promise<VersaoPublicada | null> {
  return null;
}
