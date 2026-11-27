import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { missasApi } from '@/api';
import type { Character } from '@/api/types';
import { Button, Sheet, Text } from '@/components/ui';
import { useCampaignCharacters } from '@/hooks/useCampaigns';
import { radius, spacing, useTheme } from '@/theme';
import { normalizar } from '@/utils/texto';

/** As missas do livro, com o efeito que o servidor aplica (sem Mestre Celebrante). */
export const MISSAS = [
  { key: 'missa-bencao-da-vida', nome: 'Bênção da Vida', efeito: 'PV temporários = nível + Sabedoria do celebrante' },
  { key: 'missa-chamado-as-armas', nome: 'Chamado às Armas', efeito: '+1 em ataque e dano' },
  { key: 'missa-elevacao-do-espirito', nome: 'Elevação do Espírito', efeito: 'PM temporários = Sabedoria do celebrante' },
  { key: 'missa-escudo-divino', nome: 'Escudo Divino', efeito: '+1 na Defesa e nas resistências' },
  { key: 'missa-superar-as-limitacoes', nome: 'Superar as Limitações', efeito: '+1d6 num teste à escolha' },
] as const;

const temPoder = (character: Character, nome: string) =>
  character.powers.some((p) => normalizar(p.name ?? '') === normalizar(nome));

export function missasDoPersonagem(character: Character) {
  return MISSAS.filter((m) => temPoder(character, `Missa: ${m.nome}`));
}

/**
 * Celebrar uma missa: escolher quais missas do clérigo entram na celebração e
 * quem participa. O servidor aplica um efeito de um dia na ficha de cada um.
 */
export function MissaSheet({ character, visible, onClose }: { character: Character; visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const campaignId = character.campaign?.id ?? null;
  const fichas = useCampaignCharacters(campaignId);

  const disponiveis = useMemo(() => missasDoPersonagem(character), [character]);
  const mestre = temPoder(character, 'Mestre Celebrante');
  const sab = character.attributes.find((a) => a.key === 'sab')?.total ?? 0;
  const limite = Math.max(1, 1 + sab) * (mestre ? 10 : 1);

  const [missas, setMissas] = useState<string[]>([]);
  const [participantes, setParticipantes] = useState<number[]>([character.id]);
  const [resultado, setResultado] = useState<string | null>(null);

  const celebrar = useMutation({
    mutationFn: () =>
      missasApi.celebrar(campaignId as number, { celebrant_id: character.id, missas, participant_ids: participantes }),
    onSuccess: (r) => {
      setResultado(`${r.missas.join(', ')} para ${r.participants.join(', ')}. Custo: T$ ${r.cost}.`);
      setMissas([]);
      void queryClient.invalidateQueries({ queryKey: ['character'] });
      void queryClient.invalidateQueries({ queryKey: ['characters'] });
      void queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });

  const alternar = <T,>(lista: T[], item: T) => (lista.includes(item) ? lista.filter((x) => x !== item) : [...lista, item]);

  const Opcao = ({ marcado, titulo, detalhe, onPress, desabilitado }: { marcado: boolean; titulo: string; detalhe?: string; onPress: () => void; desabilitado?: boolean }) => (
    <Pressable
      onPress={onPress}
      disabled={desabilitado}
      style={{
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: marcado ? 2 : 1,
        borderColor: marcado ? colors.primary : colors.border,
        backgroundColor: colors.surface,
        opacity: desabilitado ? 0.5 : 1,
      }}
    >
      <Text variant="bodyStrong">{titulo}</Text>
      {detalhe ? <Text variant="small" tone="muted">{detalhe}</Text> : null}
    </Pressable>
  );

  return (
    <Sheet visible={visible} onClose={onClose} title="Celebrar missa" subtitle={mestre ? 'Mestre Celebrante: benefícios dobrados' : undefined}>
      <View style={{ gap: spacing.md }}>
        {campaignId === null ? (
          <Text tone="muted">A ficha precisa estar numa campanha para celebrar missa.</Text>
        ) : (
          <>
            <Text variant="caption" tone="secondary" uppercase>Missas (T$ 25 cada)</Text>
            {disponiveis.map((m) => (
              <Opcao key={m.key} marcado={missas.includes(m.key)} titulo={m.nome} detalhe={m.efeito} onPress={() => setMissas((l) => alternar(l, m.key))} />
            ))}

            <Text variant="caption" tone="secondary" uppercase>
              Participantes ({participantes.length}/{limite})
            </Text>
            {(fichas.data ?? []).map((f) => {
              const marcado = participantes.includes(f.id);
              return (
                <Opcao
                  key={f.id}
                  marcado={marcado}
                  titulo={f.name}
                  detalhe={f.class_label}
                  desabilitado={!marcado && participantes.length >= limite}
                  onPress={() => setParticipantes((l) => alternar(l, f.id))}
                />
              );
            })}

            <Button
              label="Celebrar"
              fullWidth
              disabled={missas.length === 0 || participantes.length === 0}
              loading={celebrar.isPending}
              onPress={() => celebrar.mutate()}
            />
            {resultado ? <Text variant="small" tone="success">{resultado}</Text> : null}
            {celebrar.isError ? <Text variant="small" tone="danger">{(celebrar.error as Error).message}</Text> : null}
            <Text variant="small" tone="muted">Os efeitos duram um dia e aparecem nas condições de cada ficha; remova-os por lá.</Text>
          </>
        )}
      </View>
    </Sheet>
  );
}
