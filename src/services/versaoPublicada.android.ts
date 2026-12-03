import { fetchAndActivate, getRemoteConfig, getString } from '@react-native-firebase/remote-config';
import { PARAMETRO_VERSAO, lerVersaoDoParametro, type VersaoPublicada } from '@/src/utils/versaoApp';

const AMBIENTE = process.env.EXPO_PUBLIC_APP_ENV;
// quanto tempo o valor buscado vale antes de o app perguntar de novo
const INTERVALO_MS = AMBIENTE === 'desenvolvimento' ? 0 : 60 * 60 * 1000;

export async function lerVersaoPublicada(): Promise<VersaoPublicada | null> {
  // o TCC é congelado e não usa Remote Config
  if (AMBIENTE === 'tcc') return null;
  const config = getRemoteConfig();
  config.settings = { minimumFetchIntervalMillis: INTERVALO_MS, fetchTimeoutMillis: 10_000 };
  try {
    await fetchAndActivate(config);
  } catch (erro) {
    // sem internet: vale o que foi buscado antes, se houver
    if (AMBIENTE === 'desenvolvimento') console.log(`remote config falhou: ${erro}`);
  }
  const texto = getString(config, PARAMETRO_VERSAO);
  if (AMBIENTE === 'desenvolvimento') console.log(`remote config ${PARAMETRO_VERSAO}: ${texto || '(vazio)'}`);
  return lerVersaoDoParametro(texto);
}
