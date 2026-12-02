import { SeletorDeLista } from '@/src/components/ui/SeletorDeLista';
import { nomeCasa, ordenarCasas } from '@/src/utils/casas';
import type { CasaDashboard } from '@/src/types';

type Props = {
  casas: CasaDashboard[];
  valor: number | null;
  onChange: (casaId: number) => void;
  titulo?: string;
  rotulo?: string;
};

/** Escolha de casa em lista suspensa (o espaço pessoal aparece como "Pessoal"). */
export function SeletorDeCasa({ casas, valor, onChange, titulo = 'Escolher a casa', rotulo }: Props) {
  return (
    <SeletorDeLista
      opcoes={ordenarCasas(casas).map((c) => ({ id: c.id, rotulo: nomeCasa(c) }))}
      valor={valor}
      onChange={(id) => id != null && onChange(id)}
      titulo={titulo}
      rotulo={rotulo}
    />
  );
}
