import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { combatApi } from '@/api';
import type { CombatCondition, CombatEntry } from '@/api/types';
import { Button, Card, Text } from '@/components/ui';
import { useReference } from '@/hooks/useReference';
import { combatKeys } from '@/hooks/useCombat';
import { radius, spacing, useTheme } from '@/theme';
import { resumirModificadores } from './CombatBuffPanel';
import { useConditionCatalog } from './ConditionBadges';

/** Um efeito em grupo ativo, juntando as linhas da ordem que o carregam. */
type EfeitoAtivo = {
  key: string;
  name: string;
  mods: CombatCondition['mods'];
  duration: number | null;
  /** Condição do catálogo se remove pela chave; o efeito inventado, pelo nome. */
  doCatalogo: boolean;
  alvos: Array<{ entryId: string; nome: string }>;
};

type Remocao = { efeito: EfeitoAtivo; entryIds: string[] };

/**
 * Os efeitos em grupo em vigor, sempre à vista abaixo da ordem.
 *
 * Fica fora do formulário de aplicar porque tirar um efeito é o que se faz no
 * meio da rodada ("o goblin saiu da área da Bênção"), e não dá para abrir e
 * rolar um formulário inteiro para isso. Cada alvo é uma etiqueta com ×, que
 * tira o efeito só dele; "Remover de todos" tira do grupo; e o botão do topo
 * limpa tudo, com um segundo toque para confirmar. Cabe na coluna de 400px do
 * painel do notebook.
 */
export function GroupEffectsList({ campaignId, entries }: { campaignId: number; entries: CombatEntry[] }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const reference = useReference();
  const catalogo = useConditionCatalog(reference.data?.conditions);
  const [confirmarTudo, setConfirmarTudo] = useState(false);

  // O segundo toque vale por alguns segundos; depois o botão volta ao normal.
  useEffect(() => {
    if (!confirmarTudo) return;
    const t = setTimeout(() => setConfirmarTudo(false), 4000);
    return () => clearTimeout(t);
  }, [confirmarTudo]);

  const ativos = useMemo<EfeitoAtivo[]>(() => {
    const porChave = new Map<string, EfeitoAtivo>();

    for (const entry of entries) {
      for (const c of entry.conditions ?? []) {
        if (!c.group) continue;

        const atual = porChave.get(c.key) ?? {
          key: c.key,
          name: catalogo.get(c.key)?.name ?? c.name ?? c.key,
          mods: c.mods,
          duration: c.duration,
          doCatalogo: catalogo.has(c.key),
          alvos: [],
        };

        atual.alvos.push({ entryId: entry.id, nome: entry.name });
        porChave.set(c.key, atual);
      }
    }

    return [...porChave.values()];
  }, [entries, catalogo]);

  const remover = (r: Remocao) =>
    combatApi.removeBuff(
      campaignId,
      r.entryIds,
      r.efeito.doCatalogo ? { condition_key: r.efeito.key } : { custom_name: r.efeito.name }
    );

  const atualizar = () => {
    queryClient.invalidateQueries({ queryKey: ['characters'] });
    queryClient.invalidateQueries({ queryKey: combatKeys.state(campaignId) });
  };

  const removerUm = useMutation({ mutationFn: remover, onSettled: atualizar });

  const removerTudo = useMutation({
    // Um pedido por efeito: cada um tem a sua chave, e o servidor remove por chave.
    mutationFn: () =>
      Promise.all(ativos.map((efeito) => remover({ efeito, entryIds: efeito.alvos.map((a) => a.entryId) }))),
    onSettled: () => {
      setConfirmarTudo(false);
      atualizar();
    },
  });

  if (ativos.length === 0) return null;

  const emRemocao = (key: string, entryId?: string) =>
    removerUm.isPending &&
    removerUm.variables?.efeito.key === key &&
    (entryId === undefined ? removerUm.variables.entryIds.length > 1 : removerUm.variables.entryIds[0] === entryId);

  const erro = (removerUm.error ?? removerTudo.error) as Error | null;

  return (
    <Card
      title="Efeitos em grupo"
      subtitle={`${ativos.length} ativo(s)`}
      right={
        <Button
          label={confirmarTudo ? 'Confirmar: remover tudo' : 'Remover todos os efeitos'}
          variant={confirmarTudo ? 'danger' : 'ghost'}
          size="sm"
          loading={removerTudo.isPending}
          onPress={() => (confirmarTudo ? removerTudo.mutate() : setConfirmarTudo(true))}
        />
      }
    >
      <View style={{ gap: spacing.sm }}>
        {ativos.map((efeito) => (
          <View
            key={efeito.key}
            style={{
              gap: spacing.xs,
              padding: spacing.sm,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="smallStrong">
                  {efeito.name}
                  {efeito.duration ? ` · ${efeito.duration} rodada(s)` : ''}
                </Text>
                {efeito.mods ? (
                  <Text variant="small" tone="gold">
                    {resumirModificadores(efeito.mods)}
                  </Text>
                ) : null}
              </View>
              {efeito.alvos.length > 1 ? (
                <Button
                  label="Remover de todos"
                  variant="ghost"
                  size="sm"
                  loading={emRemocao(efeito.key)}
                  onPress={() => removerUm.mutate({ efeito, entryIds: efeito.alvos.map((a) => a.entryId) })}
                />
              ) : null}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {efeito.alvos.map((alvo) => (
                <Pressable
                  key={alvo.entryId}
                  onPress={() => removerUm.mutate({ efeito, entryIds: [alvo.entryId] })}
                  disabled={removerUm.isPending || removerTudo.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={`Tirar ${efeito.name} de ${alvo.nome}`}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.xxs,
                    paddingVertical: spacing.xxs,
                    paddingHorizontal: spacing.sm,
                    borderRadius: radius.sm,
                    borderWidth: 1,
                    borderColor: hovered ? colors.danger : colors.border,
                    backgroundColor: pressed ? colors.surfaceHover : colors.surface,
                    opacity: emRemocao(efeito.key, alvo.entryId) ? 0.5 : 1,
                  })}
                >
                  <Text variant="small">{alvo.nome}</Text>
                  <Text variant="small" tone="danger">
                    ×
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}

        {erro ? (
          <Text variant="small" tone="danger">
            Erro ao remover: {erro.message}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
