import { Select } from '@/components/ui';

/** Tormenta 20 vai do 1º ao 20º nível. */
const NIVEIS = Array.from({ length: 20 }, (_, i) => i + 1);

/**
 * O rótulo curto do nível em que o poder ou a magia entrou na ficha.
 *
 * Acima do nível atual é plano, não conquista: o jogador está montando a
 * progressão ("no 5º pego Bola de Fogo") e a ficha precisa deixar isso claro,
 * para ninguém achar que ele já pode usar.
 */
export function rotuloDoNivel(nivel: number | null | undefined, nivelAtual: number): string | null {
  if (!nivel) return null;

  return nivel > nivelAtual ? `Planejado p/ ${nivel}º nível` : `${nivel}º nível`;
}

export function nivelEhPlanejado(nivel: number | null | undefined, nivelAtual: number): boolean {
  return !!nivel && nivel > nivelAtual;
}

/**
 * Escolher em que nível o personagem pegou — ou vai pegar — algo.
 *
 * Do 1º ao nível atual é o que ele já tem; acima disso, o que está
 * planejando. Pode ficar em branco: nem toda mesa anota isso.
 */
export function NivelAdquiridoSelect({
  value,
  onChange,
  nivelAtual,
  label = 'Em que nível pegou?',
  hint,
}: {
  value: number | null;
  onChange: (nivel: number | null) => void;
  nivelAtual: number;
  label?: string;
  hint?: string;
}) {
  return (
    <Select
      label={label}
      value={value}
      onChange={onChange}
      searchable={false}
      clearable
      placeholder="Não informado"
      hint={hint ?? 'Um nível acima do atual fica marcado como planejado.'}
      options={NIVEIS.map((n) => ({
        value: n,
        label: `${n}º nível`,
        description:
          n === nivelAtual ? 'Nível atual' : n > nivelAtual ? 'Planejado — ainda vai pegar' : 'Já pegou',
      }))}
    />
  );
}
