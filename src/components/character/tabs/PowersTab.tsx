import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { charactersApi } from '@/api';
import type { Character, CharacterPower, CharacterPowerEffect } from '@/api/types';
import { Button, Card, Chip, Input, SegmentedControl, Select, Sheet, Text, Toast } from '@/components/ui';
import { PowerCatalogSheet } from '../PowerCatalogSheet';
import { MissaSheet, missasDoPersonagem } from '../MissaSheet';
import { NivelAdquiridoSelect, nivelEhPlanejado, rotuloDoNivel } from '../NivelAdquirido';
import { ShowcaseButton } from '@/components/showcase';
import { powerEffectCounts } from '@/rules';
import { radius, spacing, useTheme } from '@/theme';

/**
 * Aba Poderes (briefing §11).
 *
 * O livro separa poderes de classe, gerais, concedidos por divindades, da
 * Tormenta, além das habilidades de raça e origem — por isso o filtro por tipo.
 */
const POWER_TYPES = [
  { value: 'classe', label: 'Classe' },
  { value: 'geral', label: 'Geral' },
  { value: 'racial', label: 'Raça' },
  { value: 'origem', label: 'Origem' },
  { value: 'concedido', label: 'Concedido' },
  { value: 'tormenta', label: 'Tormenta' },
  { value: 'outro', label: 'Outro' },
] as const;


export function PowersContent({ characterId, character }: { characterId: number; character: Character }) {
  const { colors } = useTheme();

  const queryClient = useQueryClient();
  const canEdit = character.permissions.can_update;

  const [filter, setFilter] = useState<string>('todos');
  const [formOpen, setFormOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [editing, setEditing] = useState<CharacterPower | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [missaOpen, setMissaOpen] = useState(false);
  const celebraMissa = canEdit && missasDoPersonagem(character).length > 0;

  // O detalhe sai da lista, e não de uma cópia no estado: assim, ligar um
  // efeito atualiza o painel aberto sem o jogador precisar fechar e abrir.
  const detail = useMemo(
    () => character.powers.find((power) => power.id === detailId) ?? null,
    [character.powers, detailId]
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['character', characterId] });
  };

  const removePower = useMutation({
    mutationFn: (id: number) => charactersApi.removePower(characterId, id),
    onSuccess: invalidate,
  });

  const toggleEffect = useMutation({
    mutationFn: ({ powerId, index, active }: { powerId: number; index: number; active: boolean }) =>
      charactersApi.togglePowerEffect(characterId, powerId, index, active),
    onSuccess: invalidate,
  });

  const setEffectValue = useMutation({
    mutationFn: ({ powerId, index, value }: { powerId: number; index: number; value: number | null }) =>
      charactersApi.setPowerEffectValue(characterId, powerId, index, value),
    onSuccess: invalidate,
  });

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const power of character.powers) {
      map[power.type] = (map[power.type] ?? 0) + 1;
    }

    return map;
  }, [character.powers]);

  const powers = useMemo(
    () => (filter === 'todos' ? character.powers : character.powers.filter((power) => power.type === filter)),
    [character.powers, filter]
  );

  return (
    <View style={{ gap: spacing.md }}>
      <SegmentedControl
        scrollable
        value={filter}
        onChange={setFilter}
        segments={[
          { value: 'todos', label: 'Todos', badge: character.powers.length },
          ...POWER_TYPES.filter((type) => counts[type.value]).map((type) => ({
            value: type.value,
            label: type.label,
            badge: counts[type.value],
          })),
        ]}
      />

      {canEdit ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {/* Escolher da biblioteca é o caminho normal; criar do zero fica ao
              lado, para os poderes de classe e os que a mesa inventou. */}
          <Button label="Buscar na biblioteca" onPress={() => setCatalogOpen(true)} style={{ flex: 1 }} />
          <Button
            label="Criar do zero"
            variant="secondary"
            onPress={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {celebraMissa ? (
        <>
          <Button label="Celebrar missa" variant="secondary" onPress={() => setMissaOpen(true)} />
          <MissaSheet character={character} visible={missaOpen} onClose={() => setMissaOpen(false)} />
        </>
      ) : null}

      {powers.length === 0 ? (
        <Text variant="small" tone="muted">
          Nenhum poder cadastrado.
        </Text>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {powers.map((power) => (
            <Pressable
              key={power.id}
              onPress={() => setDetailId(power.id)}
              style={({ pressed }) => ({
                backgroundColor: pressed ? colors.surfaceHover : colors.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.border,
                padding: spacing.lg,
                gap: spacing.xs,
              })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                  {power.name}
                </Text>
                {power.level_acquired ? (
                  <Chip
                    label={rotuloDoNivel(power.level_acquired, character.level) ?? ''}
                    compact
                    tone={nivelEhPlanejado(power.level_acquired, character.level) ? 'gold' : 'neutral'}
                  />
                ) : null}
                <Chip label={power.type_label} compact tone="arcane" />
                {power.mp_cost ? <Chip label={power.mp_cost} compact tone="primary" /> : null}
              </View>

              {power.source ? (
                <Text variant="caption" tone="muted">
                  {power.source}
                </Text>
              ) : null}

              {/* O que este poder está somando agora — o jogador vê na lista
                  que a Defesa dele já conta com a Esquiva. */}
              {power.effects.some(powerEffectCounts) ? (
                <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                  {power.effects.filter(powerEffectCounts).map((efeito) => (
                    <Chip key={efeito.index} label={efeito.text ?? ''} compact tone="success" />
                  ))}
                </View>
              ) : null}

              {power.description ? (
                <Text variant="small" tone="secondary" numberOfLines={2}>
                  {power.description}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}

      <Sheet visible={detail !== null} onClose={() => setDetailId(null)} title={detail?.name ?? ''}>
        {detail ? (
          <>
            <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
              <Chip label={detail.type_label} compact tone="arcane" />
              {detail.mp_cost ? <Chip label={detail.mp_cost} compact tone="primary" /> : null}
              {detail.source ? <Chip label={detail.source} compact /> : null}
              {detail.level_acquired ? (
                <Chip
                  label={rotuloDoNivel(detail.level_acquired, character.level) ?? ''}
                  compact
                  tone={nivelEhPlanejado(detail.level_acquired, character.level) ? 'gold' : 'neutral'}
                />
              ) : null}
            </View>

            {detail.requirements ? (
              <View style={{ gap: spacing.xs }}>
                <Text variant="caption" tone="secondary" uppercase>
                  Pré-requisitos
                </Text>
                <Text variant="small" tone="secondary">
                  {detail.requirements}
                </Text>
              </View>
            ) : null}

            {detail.effects.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <Text variant="caption" tone="secondary" uppercase>
                  Na ficha
                </Text>
                {detail.effects.map((efeito) => (
                  <PowerEffectRow
                    key={efeito.index}
                    effect={efeito}
                    canEdit={canEdit}
                    onToggle={() =>
                      toggleEffect.mutate({ powerId: detail.id, index: efeito.index, active: !efeito.active })
                    }
                    onSetValue={(value) =>
                      setEffectValue.mutate({ powerId: detail.id, index: efeito.index, value })
                    }
                    saving={setEffectValue.isPending}
                  />
                ))}
              </View>
            ) : null}

            <Text variant="body" tone="secondary">
              {detail.description || 'Sem descrição.'}
            </Text>

            <ShowcaseButton kind="power" characterId={characterId} resourceId={detail.id} />

            {canEdit ? (
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <Button
                  label="Editar"
                  variant="secondary"
                  style={{ flex: 1 }}
                  onPress={() => {
                    setEditing(detail);
                    setDetailId(null);
                    setFormOpen(true);
                  }}
                />
                <Button
                  label="Remover"
                  variant="danger"
                  style={{ flex: 1 }}
                  onPress={() => {
                    removePower.mutate(detail.id);
                    setDetailId(null);
                  }}
                />
              </View>
            ) : null}
          </>
        ) : null}
      </Sheet>

      <PowerForm
        key={editing?.id ?? 'novo'}
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        characterId={characterId}
        characterLevel={character.level}
        power={editing}
        onSaved={invalidate}
      />

      <PowerCatalogSheet
        visible={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        character={character}
        onImported={(added) =>
          setAviso(added === 1 ? 'Poder adicionado à ficha.' : `${added} poderes adicionados à ficha.`)
        }
      />

      {aviso ? <Toast message={aviso} tone="success" onDismiss={() => setAviso(null)} /> : null}
    </View>
  );
}

/**
 * Um bônus do poder, e o interruptor de quem depende de situação.
 *
 * Bônus permanente aparece aceso e sem botão — ele já está na conta e não há
 * o que decidir. Condicional é um chip que o jogador liga quando entra na
 * situação, com a frase do livro logo abaixo, para ele conferir se é o caso.
 *
 * E há o bônus que o livro não tem como calcular sozinho: "você soma seu
 * Carisma em seus pontos de vida iniciais" dá um número diferente em cada
 * ficha, e dobra quando o feiticeiro chega à herança superior. Esse vem com um
 * campo — o jogador responde uma vez, e daí em diante a ficha soma e mostra a
 * parcela com o nome do poder no detalhamento dos PV.
 */
function PowerEffectRow({
  effect,
  canEdit,
  onToggle,
  onSetValue,
  saving,
}: {
  effect: CharacterPowerEffect;
  canEdit: boolean;
  onToggle: () => void;
  onSetValue: (value: number | null) => void;
  saving: boolean;
}) {
  const ligavel = canEdit && effect.conditional && effect.applied;
  const perguntavel = effect.parametric && effect.applied;

  return (
    <View style={{ gap: spacing.xxs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Chip
          label={effect.text ?? ''}
          compact
          tone={effect.applied ? 'success' : 'neutral'}
          selected={powerEffectCounts(effect)}
          onPress={ligavel ? onToggle : undefined}
        />
        {effect.conditional && !effect.active ? (
          <Text variant="caption" tone="muted">
            {ligavel ? 'toque para ligar' : 'desligado'}
          </Text>
        ) : null}
        {!effect.applied ? (
          <Text variant="caption" tone="muted">
            some à mão
          </Text>
        ) : null}
        {perguntavel && effect.value === null ? (
          <Text variant="caption" tone="muted">
            {canEdit ? 'falta dizer quanto' : 'sem valor'}
          </Text>
        ) : null}
      </View>

      {effect.condition ? (
        <Text variant="caption" tone="secondary">
          {effect.condition}
        </Text>
      ) : null}

      {perguntavel && canEdit ? (
        <ValorDoEfeito effect={effect} onSave={onSetValue} saving={saving} />
      ) : null}

      {perguntavel && !canEdit && effect.hint ? (
        <Text variant="caption" tone="secondary">
          {effect.hint}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * O campo de "quanto este poder soma na minha ficha".
 *
 * Salva ao sair do campo, e não a cada tecla: quem digita "12" passaria por
 * "1", e a ficha piscaria um PV que ninguém pediu. Campo vazio devolve o
 * efeito ao estado de não respondido — é assim que o jogador tira o bônus da
 * conta sem remover o poder da ficha.
 */
function ValorDoEfeito({
  effect,
  onSave,
  saving,
}: {
  effect: CharacterPowerEffect;
  onSave: (value: number | null) => void;
  saving: boolean;
}) {
  const emTexto = (valor: number | null) => (valor === null ? '' : String(valor));
  const [rascunho, setRascunho] = useState(emTexto(effect.value));

  // O servidor manda: se o valor mudou por outro caminho, o campo acompanha.
  useEffect(() => {
    setRascunho(emTexto(effect.value));
  }, [effect.value]);

  const salvar = () => {
    const limpo = rascunho.trim();
    const valor = limpo === '' ? null : Number.parseInt(limpo, 10);

    if (valor !== null && Number.isNaN(valor)) {
      setRascunho(emTexto(effect.value));

      return;
    }

    if (valor !== effect.value) onSave(valor);
  };

  return (
    <Input
      label="Quanto soma"
      value={rascunho}
      onChangeText={setRascunho}
      onBlur={salvar}
      onSubmitEditing={salvar}
      returnKeyType="done"
      keyboardType="numbers-and-punctuation"
      editable={!saving}
      hint={effect.hint ?? 'Deixe vazio para tirar da conta sem remover o poder.'}
      containerStyle={{ maxWidth: 260 }}
    />
  );
}

function PowerForm({
  visible,
  onClose,
  characterId,
  characterLevel,
  power,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  characterId: number;
  characterLevel: number;
  power: CharacterPower | null;
  onSaved: () => void;
}) {
  const [name, setName] = useState(power?.name ?? '');
  const [type, setType] = useState<string>(power?.type ?? 'geral');
  const [source, setSource] = useState(power?.source ?? '');
  const [mpCost, setMpCost] = useState(power?.mp_cost ?? '');
  const [requirements, setRequirements] = useState(power?.requirements ?? '');
  const [description, setDescription] = useState(power?.description ?? '');
  const [nivel, setNivel] = useState<number | null>(power ? power.level_acquired : characterLevel);

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        level_acquired: nivel,
        type,
        source: source.trim() || undefined,
        mp_cost: mpCost.trim() || undefined,
        requirements: requirements.trim() || undefined,
        description: description.trim() || undefined,
      };

      return power
        ? charactersApi.updatePower(characterId, power.id, payload)
        : charactersApi.createPower(characterId, payload);
    },
    onSuccess: () => {
      onSaved();
      onClose();
    },
  });

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={power ? 'Editar poder' : 'Novo poder'}
      footer={
        <>
          <Button label="Cancelar" variant="ghost" onPress={onClose} style={{ flex: 1 }} />
          <Button label="Salvar" onPress={() => save.mutate()} loading={save.isPending} style={{ flex: 1 }} />
        </>
      }
    >
      <Input label="Nome" value={name} onChangeText={setName} placeholder="Golpe Poderoso" />
      <Select
        label="Tipo"
        value={type}
        options={POWER_TYPES.map((entry) => ({ value: entry.value, label: entry.label }))}
        onChange={(value) => setType(value ?? 'geral')}
        searchable={false}
      />
      <Input
        label="Fonte"
        value={source}
        onChangeText={setSource}
        placeholder="Bárbaro 2, Gladiador, Thwor…"
      />
      <NivelAdquiridoSelect value={nivel} onChange={setNivel} nivelAtual={characterLevel} />
      <Input label="Custo em PM" value={mpCost} onChangeText={setMpCost} placeholder="1 PM" />
      <Input label="Pré-requisitos" value={requirements} onChangeText={setRequirements} multiline />
      <Input label="Descrição" value={description} onChangeText={setDescription} multiline />
    </Sheet>
  );
}
