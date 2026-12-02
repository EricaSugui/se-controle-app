import { SeletorDeLista } from '@/src/components/ui/SeletorDeLista';

type Props = {
  pessoas: { id: number; nome: string }[];
  valor: number | null;
  onChange: (pessoaId: number | null) => void;
  titulo: string;
  rotulo?: string;
  /** Acrescenta uma opção sem pessoa (id null), ex.: "Nenhuma" ou "Todas". */
  opcaoSemPessoa?: string;
};

/** Escolha de pessoa em lista suspensa. */
export function SeletorDePessoa({ pessoas, valor, onChange, titulo, rotulo, opcaoSemPessoa }: Props) {
  return (
    <SeletorDeLista
      opcoes={[...(opcaoSemPessoa ? [{ id: null, rotulo: opcaoSemPessoa }] : []), ...pessoas.map((p) => ({ id: p.id, rotulo: p.nome }))]}
      valor={valor}
      onChange={onChange}
      titulo={titulo}
      rotulo={rotulo}
      placeholder="Escolher"
    />
  );
}
