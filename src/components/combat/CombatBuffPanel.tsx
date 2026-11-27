import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { combatApi, type CombatBuffInput } from '@/api';
import type { CombatCondition, CombatModifierKey, ReferenceCondition } from '@/api/types';
import { Button, Card, Chip, Icon, Input, Loading, Sheet, Text } from '@/components/ui';
import { useReference } from '@/hooks/useReference';
import { campaignKeys, useCampaignCharacters } from '@/hooks/useCampaigns';
import { combatKeys, useCombat } from '@/hooks/useCombat';
import { radius, spacing, useTheme } from '@/theme';
import { contemTermo, normalizar } from '@/utils/texto';

type TargetGroup = 'players' | 'enemies' | 'chosen';

type ModifierKey = CombatModifierKey;

const MODIFIER_LABELS: Record<ModifierKey, string> = {
  attack: 'Ataque',
  damage: 'Dano',
  defense: 'Defesa',
  fortitude: 'Fortitude',
  reflex: 'Reflexos',
  will: 'Vontade',
  skills: 'Perícias',
  initiative: 'Iniciativa',
};

/** "+1 Ataque, −2 Defesa" — o resumo que cabe numa linha. */
export function resumirModificadores(mods: CombatCondition['mods']): string {
  return (Object.keys(MODIFIER_LABELS) as ModifierKey[])
    .filter((k) => mods?.[k])
    .map((k) => `${(mods?.[k] ?? 0) > 0 ? '+' : '−'}${Math.abs(mods?.[k] ?? 0)} ${MODIFIER_LABELS[k]}`)
    .join(', ');
}

/**
 * Painel para aplicar buffs e condições coletivamente durante combate.
 *
 * O mestre aplica em "Jogadores", em "Inimigos" ou em quem escolher na ordem,
 * com condição do livro ou efeito inventado. Os modificadores entram nas
 * contas das fichas (Defesa, ataques, perícias) e, nos NPCs, ficam no
 * marcador para a ficha da criatura mostrar. A duração em rodadas expira
 * sozinha no turno de quem aplicou. Os efeitos ativos e a remoção ficam em
 * `GroupEffectsList`, sempre à vista abaixo da ordem.
 *
 * Fora de combate não há ordem nem inimigos: os alvos são as fichas da
 * campanha, todas ou só as que o mestre tocar — a Bênção antes de abrir a
 * porta raramente pega o grupo inteiro.
 */
export function CombatBuffPanel({ campaignId }: { campaignId: number }) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const combat = useCombat(campaignId);
  const reference = useReference();
  const emCombate = combat.data?.active ?? false;
  const personagens = useCampaignCharacters(emCombate ? null : campaignId);

  const [escolha, setTarget] = useState<TargetGroup>('players');
  // Fora de combate não há inimigos: o que sobrou de lá volta a ser o grupo.
  const target: TargetGroup = !emCombate && escolha === 'enemies' ? 'players' : escolha;
  // Em combate, os ids das linhas da ordem (texto); fora dele, das fichas.
  const [escolhidos, setEscolhidos] = useState<(string | number)[]>([]);
  // O combate pode começar ou acabar com o painel aberto: a escolha de um
  // lado não vale no outro.
  useEffect(() => setEscolhidos([]), [emCombate]);
  const [mode, setMode] = useState<'condition' | 'custom'>('custom');
  const [conditionSheetOpen, setConditionSheetOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Efeito customizado
  const [customName, setCustomName] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const [durationNote, setDurationNote] = useState('');
  const [rodadas, setRodadas] = useState(0);
  const [modifiers, setModifiers] = useState<Partial<Record<ModifierKey, number>>>({});

  // Condição do sistema selecionada
  const [selectedCondition, setSelectedCondition] = useState<ReferenceCondition | null>(null);

  const conditions = reference.data?.conditions ?? [];

  const filteredConditions = useMemo(() => {
    const term = normalizar(searchTerm.trim());
    return term ? conditions.filter((c) => contemTermo(c.name, term)) : conditions;
  }, [conditions, searchTerm]);

  const entries = combat.data?.entries ?? [];

  const atualizar = () => {
    queryClient.invalidateQueries({ queryKey: ['characters'] });
    // O efeito também mora na ordem do combate, que é o que a fila, a ficha
    // do NPC e o mapa mostram.
    queryClient.invalidateQueries({ queryKey: combatKeys.state(campaignId) });
  };

  const applyBuff = useMutation({
    mutationFn: (input: CombatBuffInput) => combatApi.applyBuff(campaignId, input),
    onSuccess: () => {
      setCustomName('');
      setCustomDescription('');
      setDurationNote('');
      setRodadas(0);
      setModifiers({});
      setSelectedCondition(null);
      atualizar();
      queryClient.invalidateQueries({ queryKey: campaignKeys.dashboard(campaignId) });
    },
  });

  const handleApply = () => {
    const input: CombatBuffInput = {
      targets: target === 'chosen' ? escolhidos : target,
      duration_note: durationNote || undefined,
      duration: rodadas > 0 ? rodadas : undefined,
    };

    if (mode === 'condition' && selectedCondition) {
      input.condition_id = selectedCondition.id;
    } else if (mode === 'custom' && customName.trim()) {
      input.custom_name = customName.trim();
      input.custom_description = customDescription.trim() || undefined;
      input.is_buff = !Object.values(modifiers).some((v) => (v ?? 0) < 0);
    }

    // Valem nos dois modos: a condição do livro também pode levar números
    // (o −2 do Abalado, por exemplo), que é o que entra nas contas da ficha.
    for (const key of Object.keys(MODIFIER_LABELS) as ModifierKey[]) {
      if (modifiers[key]) input[`mod_${key}`] = modifiers[key];
    }

    applyBuff.mutate(input);
  };

  const temAlvo = target !== 'chosen' || escolhidos.length > 0;
  const canApply =
    temAlvo && (mode === 'condition' ? selectedCondition !== null : customName.trim() !== '');

  const fichas = personagens.data ?? [];
  const playerCount = emCombate ? entries.filter((e) => !e.is_npc).length : fichas.length;
  const enemyCount = entries.filter((e) => e.is_npc).length;

  const alternarEscolhido = (id: string | number) =>
    setEscolhidos((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]));

  if (!combat.data) {
    return null;
  }

  const rotuloAplicar =
    target === 'chosen'
      ? `Aplicar em ${escolhidos.length} personage${escolhidos.length === 1 ? 'm' : 'ns'}`
      : `Aplicar em ${target === 'players' ? (emCombate ? 'jogadores' : 'todos') : 'inimigos'}`;

  return (
    <Card title="Aplicar Efeito" subtitle="Buff ou debuff em grupo">
      <View style={{ gap: spacing.md }}>
        {/* Seletor de alvo */}
        <View style={{ gap: spacing.sm }}>
          <Text variant="caption" tone="secondary" uppercase>
            Alvo
          </Text>
          {emCombate ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <TargetButton
                  label={`Jogadores (${playerCount})`}
                  selected={target === 'players'}
                  onPress={() => setTarget('players')}
                  disabled={playerCount === 0}
                />
                <TargetButton
                  label={`Inimigos (${enemyCount})`}
                  selected={target === 'enemies'}
                  onPress={() => setTarget('enemies')}
                  disabled={enemyCount === 0}
                />
                <TargetButton
                  label="Escolher"
                  selected={target === 'chosen'}
                  onPress={() => setTarget('chosen')}
                />
              </View>

              {target === 'chosen' ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  {entries.map((entry) => {
                    const marcado = escolhidos.includes(entry.id);

                    return (
                      <Pressable
                        key={entry.id}
                        onPress={() => alternarEscolhido(entry.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: marcado }}
                        accessibilityLabel={entry.name}
                        style={({ pressed }) => ({
                          paddingVertical: spacing.xxs,
                          paddingHorizontal: spacing.sm,
                          borderRadius: radius.sm,
                          borderWidth: 1,
                          borderColor: marcado ? colors.accent : colors.border,
                          backgroundColor: marcado
                            ? colors.accentFill
                            : pressed
                              ? colors.surfaceHover
                              : colors.surface,
                        })}
                      >
                        <Text variant="small" tone={marcado ? 'gold' : entry.is_npc ? 'danger' : 'secondary'}>
                          {marcado ? '✓ ' : ''}
                          {entry.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </>
          ) : personagens.isLoading ? (
            <Loading inline label="Carregando personagens…" />
          ) : (
            <>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <TargetButton
                  label={`Todos (${playerCount})`}
                  selected={target === 'players'}
                  onPress={() => setTarget('players')}
                  disabled={playerCount === 0}
                />
                <TargetButton
                  label="Escolher"
                  selected={target === 'chosen'}
                  onPress={() => setTarget('chosen')}
                  disabled={playerCount === 0}
                />
              </View>
              {target === 'chosen' ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {fichas.map((ficha) => (
                    <Chip
                      key={ficha.id}
                      label={ficha.name}
                      tone="gold"
                      selected={escolhidos.includes(ficha.id)}
                      onPress={() => alternarEscolhido(ficha.id)}
                    />
                  ))}
                </View>
              ) : null}
            </>
          )}
        </View>

        {/* Seletor de modo */}
        <View style={{ gap: spacing.sm }}>
          <Text variant="caption" tone="secondary" uppercase>
            Tipo de efeito
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <TargetButton
              label="Efeito customizado"
              selected={mode === 'custom'}
              onPress={() => setMode('custom')}
            />
            <TargetButton
              label="Condição do livro"
              selected={mode === 'condition'}
              onPress={() => setMode('condition')}
            />
          </View>
        </View>

        {mode === 'custom' ? (
          <>
            <View style={{ gap: spacing.xs }}>
              <Text variant="caption" tone="secondary">
                Nome do efeito
              </Text>
              <Input
                placeholder="Ex: Bênção, Inspiração Bárdica"
                value={customName}
                onChangeText={setCustomName}
              />
            </View>

            <View style={{ gap: spacing.xs }}>
              <Text variant="caption" tone="secondary">
                Descrição (opcional)
              </Text>
              <Input
                placeholder="O que o efeito faz"
                value={customDescription}
                onChangeText={setCustomDescription}
                multiline
              />
            </View>
          </>
        ) : (
          <Pressable
            onPress={() => setConditionSheetOpen(true)}
            style={({ pressed }) => ({
              padding: spacing.md,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: pressed ? colors.surfaceHover : colors.surface,
            })}
          >
            {selectedCondition ? (
              <View style={{ gap: spacing.xs }}>
                <Text variant="bodyStrong">{selectedCondition.name}</Text>
                <Text variant="small" tone="muted" numberOfLines={2}>
                  {selectedCondition.description}
                </Text>
              </View>
            ) : (
              <Text tone="muted">Toque para selecionar uma condição</Text>
            )}
          </Pressable>
        )}

        {/* Modificadores */}
        <View style={{ gap: spacing.sm }}>
          <Text variant="caption" tone="secondary" uppercase>
            Modificadores
          </Text>
          <Text variant="small" tone="muted">
            Entram nas contas das fichas. Perícias vale em todas, inclusive resistências e Iniciativa.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {(Object.keys(MODIFIER_LABELS) as ModifierKey[]).map((key) => (
              <ModifierInput
                key={key}
                label={MODIFIER_LABELS[key]}
                value={modifiers[key]}
                onChange={(v) => setModifiers((prev) => ({ ...prev, [key]: v === 0 ? undefined : v }))}
              />
            ))}
          </View>
        </View>

        {/* Duração */}
        <View style={{ gap: spacing.xs }}>
          <Text variant="caption" tone="secondary">
            Duração
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <ModifierInput
              label="Rodadas"
              value={rodadas || undefined}
              onChange={(v) => setRodadas(Math.max(0, Math.min(999, v)))}
              semSinal
            />
            <Text variant="small" tone="muted" style={{ flex: 1 }}>
              {rodadas > 0
                ? `Sai sozinho depois de ${rodadas} rodada(s), no turno de quem está agindo agora.`
                : 'Sem contagem: fica até ser removido.'}
            </Text>
          </View>
          <Input
            placeholder="Observação (ex: até o fim da cena)"
            value={durationNote}
            onChangeText={setDurationNote}
          />
        </View>

        <Button
          label={rotuloAplicar}
          disabled={!canApply}
          loading={applyBuff.isPending}
          onPress={handleApply}
          fullWidth
        />

        {applyBuff.isError ? (
          <Text variant="small" tone="danger">
            Erro ao aplicar: {(applyBuff.error as Error).message}
          </Text>
        ) : null}

        {applyBuff.isSuccess ? (
          <Text variant="small" tone="success">
            {applyBuff.data.message}
          </Text>
        ) : null}

      </View>

      {/* Sheet de seleção de condição */}
      <Sheet
        visible={conditionSheetOpen}
        onClose={() => setConditionSheetOpen(false)}
        title="Selecionar condição"
        subtitle="As 35 condições do livro"
      >
        <Input
          placeholder="Buscar condição..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          autoCorrect={false}
        />

        {reference.isLoading ? (
          <Loading inline label="Carregando condições..." />
        ) : (
          <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
            {filteredConditions.map((condition) => (
              <Pressable
                key={condition.id}
                onPress={() => {
                  setSelectedCondition(condition);
                  setConditionSheetOpen(false);
                  setSearchTerm('');
                }}
                style={({ pressed }) => ({
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: pressed ? colors.surfaceHover : 'transparent',
                  gap: 2,
                })}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <Text variant="bodyStrong" style={{ flex: 1 }}>
                    {condition.name}
                  </Text>
                  {condition.effect_type !== 'nenhum' ? (
                    <Chip label={condition.effect_type_label} compact />
                  ) : null}
                </View>
                <Text variant="small" tone="muted" numberOfLines={2}>
                  {condition.description}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </Sheet>
    </Card>
  );
}

function TargetButton({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexBasis: 96,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: selected ? colors.accent : colors.border,
        backgroundColor: selected
          ? colors.accentFill
          : pressed
          ? colors.surfaceHover
          : colors.surface,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Text
        variant="small"
        tone={selected ? 'gold' : 'secondary'}
        style={{ textAlign: 'center' }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ModifierInput({
  label,
  value,
  onChange,
  semSinal = false,
}: {
  label: string;
  value: number | undefined;
  onChange: (v: number) => void;
  /** Contagem (rodadas), e não bônus: sem "+" e sem cor de bom/ruim. */
  semSinal?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <View style={{ width: 80, gap: 2 }}>
      <Text variant="caption" tone="muted" style={{ textAlign: 'center' }}>
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
        <Pressable
          onPress={() => onChange((value ?? 0) - 1)}
          style={{
            width: 24,
            height: 24,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.sm,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          <Icon name="menos" size={12} color={colors.textSubtle} />
        </Pressable>
        <Text
          variant="numeric"
          style={{ flex: 1, textAlign: 'center' }}
          tone={value ? (semSinal ? 'primary' : value > 0 ? 'success' : 'danger') : 'muted'}
        >
          {value !== undefined && value !== 0 ? (semSinal ? value : value > 0 ? `+${value}` : value) : '—'}
        </Text>
        <Pressable
          onPress={() => onChange((value ?? 0) + 1)}
          style={{
            width: 24,
            height: 24,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.sm,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          <Icon name="mais" size={12} color={colors.textSubtle} />
        </Pressable>
      </View>
    </View>
  );
}
