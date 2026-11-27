import type { BattleMapToken, CombatEntry, ReferenceCondition, TokenEffect } from '@/api/types';
import { acharEntradaDoToken } from '@/components/combat/vinculo';
import { normalizar } from '@/utils/texto';

/**
 * Tudo o que está pesando sobre uma peça agora, de três fontes:
 *
 * - a ficha do personagem (buffs, missas, condições aplicadas fora de combate);
 * - a linha dela na ordem do combate — a única fonte para a criatura, que não
 *   tem ficha;
 * - os marcadores que o mestre pendurou à mão no token.
 *
 * O mesmo efeito aparece em mais de uma (o buff em grupo mora na ficha E na
 * ordem): fica o primeiro, por nome, e a ficha vem antes porque traz a
 * duração escrita.
 */
export function efeitosDaPeca(
  token: BattleMapToken,
  entradas: CombatEntry[] | null,
  catalogo: ReferenceCondition[] = []
): TokenEffect[] {
  const vistos = new Set<string>();
  const lista: TokenEffect[] = [];

  const somar = (efeito: TokenEffect) => {
    const chave = normalizar(efeito.name);
    if (!chave || vistos.has(chave)) return;
    vistos.add(chave);
    lista.push(efeito);
  };

  for (const efeito of token.effects ?? []) somar(efeito);

  const entrada = entradas ? acharEntradaDoToken(token, entradas) : null;

  for (const c of entrada?.conditions ?? []) {
    const doLivro = catalogo.find((r) => r.key === c.key);
    somar({
      id: `ordem-${c.id}`,
      name: c.name ?? doLivro?.name ?? c.key,
      description: c.description ?? doLivro?.description ?? null,
      mods: c.mods ?? null,
      duration: c.duration ? `${c.duration} rodada${c.duration > 1 ? 's' : ''}` : null,
    });
  }

  for (const nome of token.conditions ?? []) {
    const doLivro = catalogo.find((r) => r.key === nome || r.name === nome);
    somar({ id: `marcador-${nome}`, name: doLivro?.name ?? nome, description: doLivro?.description ?? null });
  }

  return lista;
}
