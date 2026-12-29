import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { DashboardCharacter } from '@/api/types';
import { Chip, EmptyState, Text } from '@/components/ui';
import { CharacterStatusRow } from '@/components/campaign/CharacterStatusRow';
import { CombatControl } from '@/components/combat';
import {
  gradient,
  radius,
  severityColors,
  spacing,
  stroke,
  useTheme,
  vitalColors,
  type VisualStyle,
} from '@/theme';

/**
 * O painel da mesa, montado de um jeito por estilo visual.
 *
 * Os dados e as ações são os mesmos do painel de sempre — quem está na mesa,
 * PV, PM, condições e a iniciativa (`CombatControl`). O que muda é a pergunta
 * que a tela responde primeiro:
 *
 * - **Obsidiana — o combate no centro.** A iniciativa ocupa a área grande e o
 *   grupo vira uma coluna estreita de linhas: é a tela de quem está no meio da
 *   luta e só confere o PV de relance.
 * - **Pergaminho — a folha da mesa.** Cada personagem é um verbete com o PV em
 *   algarismo grande, como numa ficha impressa; o combate fica na margem.
 * - **Ardósia — a planilha.** Uma linha por personagem, colunas alinhadas, e
 *   o cabeçalho ordena: é a que mais mostra de uma vez.
 * - **Vitral — os mostradores.** Um anel de vida por personagem, com o retrato
 *   dentro: lê-se a saúde do grupo pela forma, sem ler número.
 *
 * Só entra em tela larga; no celular e no estilo de sempre vale o
 * `MasterDashboardPanel` original.
 */
export type SortMode = 'name' | 'hp' | 'conditions';

export type DashboardLayoutProps = {
  estilo: Exclude<VisualStyle, 'atual'>;
  campaignId: number;
  characters: DashboardCharacter[];
  summary: { total: number; down: number; critical: number; conditions: number };
  sort: SortMode;
  onSort: (sort: SortMode) => void;
  onOpen: (character: DashboardCharacter) => void;
};

export function MasterDashboardLayout(props: DashboardLayoutProps) {
  if (props.estilo === 'obsidiana') return <CombateNoCentro {...props} />;
  if (props.estilo === 'pergaminho') return <FolhaDaMesa {...props} />;
  if (props.estilo === 'ardosia') return <Planilha {...props} />;

  return <Mostradores {...props} />;
}

const ORDENS: { value: SortMode; label: string }[] = [
  { value: 'hp', label: 'Mais feridos' },
  { value: 'name', label: 'Nome' },
  { value: 'conditions', label: 'Condições' },
];

function Ordenar({ sort, onSort }: Pick<DashboardLayoutProps, 'sort' | 'onSort'>) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {ORDENS.map((ordem) => (
        <Chip
          key={ordem.value}
          label={ordem.label}
          compact
          tone="primary"
          selected={sort === ordem.value}
          onPress={() => onSort(ordem.value)}
        />
      ))}
    </View>
  );
}

function resumoEmFrase(summary: DashboardLayoutProps['summary']): string {
  const partes = [`${summary.total} na mesa`];
  if (summary.down > 0) partes.push(`${summary.down} ${summary.down === 1 ? 'caído' : 'caídos'}`);
  if (summary.critical > 0) partes.push(`${summary.critical} com PV crítico`);
  if (summary.conditions > 0)
    partes.push(`${summary.conditions} ${summary.conditions === 1 ? 'condição ativa' : 'condições ativas'}`);

  return partes.join(' · ');
}

function Condicoes({ character }: { character: DashboardCharacter }) {
  if (character.conditions.length === 0) return null;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xxs }}>
      {character.conditions.map((condition) => (
        <Chip
          key={condition.id}
          label={condition.name}
          compact
          tone={condition.is_incapacitating ? 'danger' : 'warning'}
        />
      ))}
    </View>
  );
}

/**
 * Quem está sob condição, ao lado da iniciativa — a lista que o escudo de
 * sempre também mostra ali: na vez de alguém, é a primeira coisa que o mestre
 * confere.
 */
function CondicoesAtivas({ characters, summary }: Pick<DashboardLayoutProps, 'characters' | 'summary'>) {
  const { colors } = useTheme();
  const comCondicao = characters.filter((character) => character.conditions.length > 0);

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="caption" tone="secondary">
        Condições ativas · {summary.conditions}
      </Text>
      {comCondicao.length === 0 ? (
        <Text variant="small" tone="muted">
          Ninguém sob efeito de condição.
        </Text>
      ) : (
        comCondicao.map((character) => (
          <View
            key={character.id}
            style={{
              gap: spacing.xs,
              paddingBottom: spacing.sm,
              borderBottomWidth: stroke.hairline,
              borderBottomColor: colors.border,
            }}
          >
            <Text variant="smallStrong" numberOfLines={1}>
              {character.name}
            </Text>
            <Condicoes character={character} />
          </View>
        ))
      )}
    </View>
  );
}

/** A mesa sem ninguém: o mesmo aviso do painel de sempre, com o caminho de volta. */
function MesaVazia({ campaignId }: { campaignId: number }) {
  return (
    <EmptyState
      icon="personagens"
      title="Nenhum personagem na mesa"
      description="Os personagens aparecem aqui quando os jogadores os vincularem a esta campanha."
      actionLabel="Ver campanha"
      onAction={() => router.push(`/(app)/campanhas/${campaignId}`)}
    />
  );
}

function Retrato({
  character,
  tamanho,
  redondo = false,
}: {
  character: DashboardCharacter;
  tamanho: number;
  redondo?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: redondo ? tamanho / 2 : radius.md,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceAlt,
        opacity: character.status.is_dead ? 0.5 : 1,
      }}
    >
      {character.avatar_url ? (
        <Image
          source={{ uri: character.avatar_url }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
      ) : (
        <Text variant="smallStrong" tone="muted">
          {character.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

const rotuloDeAcesso = (c: DashboardCharacter) =>
  `${c.name}, ${c.hp.current} de ${c.hp.max} PV, ${c.mp.current} de ${c.mp.max} PM`;

/* ------------------------------------------------------------- Obsidiana */

function CombateNoCentro({ campaignId, characters, summary, sort, onSort, onOpen }: DashboardLayoutProps) {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: spacing.md, minHeight: 0 }}>
      <ScrollView
        style={{
          flex: 1,
          borderRadius: radius.xl,
          borderWidth: stroke.hairline,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        }}
        contentContainerStyle={{ padding: spacing.xl, gap: spacing.lg }}
      >
        <View style={{ gap: spacing.xxs }}>
          <Text variant="caption" tone="gold">
            Combate
          </Text>
          <Text variant="title">A vez de quem</Text>
        </View>
        <CombatControl campaignId={campaignId} />
        <CondicoesAtivas characters={characters} summary={summary} />
      </ScrollView>

      <View style={{ width: 380, minHeight: 0, gap: spacing.sm }}>
        <View style={{ gap: spacing.xs }}>
          <Text variant="heading">O grupo</Text>
          <Text variant="small" tone="secondary">
            {resumoEmFrase(summary)}
          </Text>
          <Ordenar sort={sort} onSort={onSort} />
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ gap: spacing.xs, paddingBottom: spacing.lg }}
        >
          {characters.length === 0 ? <MesaVazia campaignId={campaignId} /> : null}
          {characters.map((character) => (
            <CharacterStatusRow key={character.id} character={character} onPress={() => onOpen(character)} />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------ Pergaminho */

function FolhaDaMesa({ campaignId, characters, summary, sort, onSort, onOpen }: DashboardLayoutProps) {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: spacing.xl, minHeight: 0 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xl }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: spacing.md,
          }}
        >
          <View style={{ gap: spacing.xxs }}>
            <Text variant="small" tone="secondary">
              {resumoEmFrase(summary)}
            </Text>
            <Text variant="display">Painel da mesa</Text>
          </View>
          <Ordenar sort={sort} onSort={onSort} />
        </View>

        {characters.length === 0 ? <MesaVazia campaignId={campaignId} /> : null}

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            borderTopWidth: stroke.seal,
            borderTopColor: colors.text,
          }}
        >
          {characters.map((character) => {
            const grave = character.status.severity !== 'ok';
            const cor = grave ? colors.primaryInk : colors.text;

            return (
              <Pressable
                key={character.id}
                onPress={() => onOpen(character)}
                accessibilityRole="button"
                accessibilityLabel={rotuloDeAcesso(character)}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                  flexBasis: 210,
                  flexGrow: 1,
                  maxWidth: '100%',
                  gap: spacing.sm,
                  paddingVertical: spacing.lg,
                  paddingHorizontal: spacing.md,
                  borderBottomWidth: stroke.hairline,
                  borderBottomColor: colors.border,
                  backgroundColor: pressed || hovered ? colors.surfaceHover : 'transparent',
                })}
              >
                <View style={{ gap: 2 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {character.name}
                  </Text>
                  <Text variant="small" tone="secondary" numberOfLines={1}>
                    {[character.race, `nível ${character.level}`].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs }}>
                  <Text
                    variant="numericLarge"
                    style={{ color: cor, fontWeight: '400', fontSize: 44, lineHeight: 46 }}
                  >
                    {character.hp.current}
                  </Text>
                  <Text variant="small" tone="secondary">
                    / {character.hp.max} PV
                  </Text>
                </View>
                <View style={{ height: 3, backgroundColor: colors.hpTrack }}>
                  <View
                    style={{
                      width: `${Math.max(0, Math.min(1, character.hp.ratio)) * 100}%`,
                      height: '100%',
                      backgroundColor: cor,
                    }}
                  />
                </View>
                <Text variant="small" tone="secondary">
                  PM {character.mp.current}/{character.mp.max}
                  {character.status.is_down ? ' · caído' : ''}
                </Text>
                <Condicoes character={character} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <ScrollView
        style={{
          flexGrow: 0,
          flexShrink: 0,
          width: 380,
          borderLeftWidth: stroke.hairline,
          borderLeftColor: colors.border,
        }}
        contentContainerStyle={{ gap: spacing.md, paddingLeft: spacing.xl, paddingBottom: spacing.xl }}
      >
        <Text variant="heading">Ordem de iniciativa</Text>
        <CombatControl campaignId={campaignId} />
        <CondicoesAtivas characters={characters} summary={summary} />
      </ScrollView>
    </View>
  );
}

/* --------------------------------------------------------------- Ardósia */

function Planilha({ campaignId, characters, summary, sort, onSort, onOpen }: DashboardLayoutProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const vitais = vitalColors(colors);
  const gravidade = severityColors(colors);

  // Numa janela menor que um notebook a coluna do jogador sai e as barras
  // encurtam: o nome do personagem é a última coisa que pode ser cortada.
  const estreita = width < 1240;
  const larguraPv = estreita ? 136 : 170;
  const larguraPm = estreita ? 118 : 150;

  const Coluna = ({
    rotulo,
    ordem,
    largura,
    flex,
  }: {
    rotulo: string;
    ordem?: SortMode;
    largura?: number;
    flex?: number;
  }) => (
    <Pressable
      disabled={!ordem}
      onPress={() => ordem && onSort(ordem)}
      accessibilityRole={ordem ? 'button' : undefined}
      accessibilityLabel={ordem ? `Ordenar por ${rotulo}` : undefined}
      style={{ width: largura, flex, paddingVertical: spacing.sm }}
    >
      <Text variant="caption" tone={ordem && sort === ordem ? 'primary' : 'muted'}>
        {rotulo}
        {ordem && sort === ordem ? ' ↓' : ''}
      </Text>
    </Pressable>
  );

  const Barra = ({ razao, cor, trilha }: { razao: number; cor: string; trilha: string }) => (
    <View style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: trilha }}>
      <View
        style={{
          width: `${Math.max(0, Math.min(1, razao)) * 100}%`,
          height: '100%',
          borderRadius: radius.pill,
          backgroundColor: cor,
        }}
      />
    </View>
  );

  return (
    <View
      style={{
        flex: 1,
        flexDirection: 'row',
        minHeight: 0,
        borderWidth: stroke.hairline,
        borderColor: colors.border,
        borderRadius: radius.lg,
        overflow: 'hidden',
      }}
    >
      <View style={{ flex: 1, minHeight: 0, backgroundColor: colors.surface }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            paddingHorizontal: spacing.md,
            borderBottomWidth: stroke.hairline,
            borderBottomColor: colors.border,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          <Coluna rotulo="Personagem" ordem="name" flex={3} />
          {estreita ? null : <Coluna rotulo="Jogador" flex={2} />}
          <Coluna rotulo="PV" ordem="hp" largura={larguraPv} />
          <Coluna rotulo="PM" largura={larguraPm} />
          <Coluna rotulo="Condições" ordem="conditions" flex={3} />
        </View>
        <ScrollView style={{ flex: 1 }}>
          {characters.length === 0 ? <MesaVazia campaignId={campaignId} /> : null}
          {characters.map((character) => (
            <Pressable
              key={character.id}
              onPress={() => onOpen(character)}
              accessibilityRole="button"
              accessibilityLabel={rotuloDeAcesso(character)}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                minHeight: 44,
                paddingHorizontal: spacing.md,
                borderBottomWidth: stroke.hairline,
                borderBottomColor: colors.border,
                borderLeftWidth: stroke.seal,
                borderLeftColor:
                  character.status.severity === 'ok' ? 'transparent' : gravidade[character.status.severity],
                backgroundColor: character.status.is_down
                  ? colors.dangerFill
                  : pressed || hovered
                    ? colors.surfaceHover
                    : 'transparent',
              })}
            >
              <View
                style={{ flex: 3, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 0 }}
              >
                <Retrato character={character} tamanho={28} />
                <Text variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {character.name}
                </Text>
                <Text variant="small" tone="muted" numberOfLines={1}>
                  nv {character.level}
                </Text>
              </View>
              {estreita ? null : (
                <Text variant="small" tone="secondary" numberOfLines={1} style={{ flex: 2 }}>
                  {character.player.nickname ?? character.player.name ?? '—'}
                </Text>
              )}
              <View style={{ width: larguraPv, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Barra razao={character.hp.ratio} cor={vitais.hp} trilha={colors.hpTrack} />
                <Text
                  variant="numeric"
                  style={{ fontSize: 13, lineHeight: 18, width: 58, textAlign: 'right' }}
                >
                  {character.hp.current}/{character.hp.max}
                </Text>
              </View>
              <View style={{ width: larguraPm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Barra razao={character.mp.ratio} cor={vitais.mp} trilha={colors.mpTrack} />
                <Text
                  variant="numeric"
                  style={{ fontSize: 13, lineHeight: 18, width: 50, textAlign: 'right' }}
                >
                  {character.mp.current}/{character.mp.max}
                </Text>
              </View>
              <View style={{ flex: 3, minWidth: 0 }}>
                <Condicoes character={character} />
              </View>
            </Pressable>
          ))}
        </ScrollView>
        <View
          style={{
            paddingVertical: spacing.xs,
            paddingHorizontal: spacing.md,
            borderTopWidth: stroke.hairline,
            borderTopColor: colors.border,
          }}
        >
          <Text variant="small" tone="muted">
            {resumoEmFrase(summary)} · clique no cabeçalho para ordenar
          </Text>
        </View>
      </View>

      <ScrollView
        style={{
          flexGrow: 0,
          flexShrink: 0,
          width: estreita ? 352 : 400,
          borderLeftWidth: stroke.hairline,
          borderLeftColor: colors.border,
          backgroundColor: colors.bg,
        }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
      >
        <Text variant="caption" tone="muted">
          Iniciativa
        </Text>
        <CombatControl campaignId={campaignId} />
        <CondicoesAtivas characters={characters} summary={summary} />
      </ScrollView>
    </View>
  );
}

/* ---------------------------------------------------------------- Vitral */

const ANEL = 108;
const ESPESSURA = 7;

function Mostradores({ campaignId, characters, summary, sort, onSort, onOpen }: DashboardLayoutProps) {
  const { colors, elevation } = useTheme();
  const vitais = vitalColors(colors);

  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: spacing.lg, minHeight: 0 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.xl }}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: spacing.md,
          }}
        >
          <View style={{ gap: spacing.xxs }}>
            <Text variant="title">O grupo</Text>
            <Text variant="small" tone="secondary">
              {resumoEmFrase(summary)}
            </Text>
          </View>
          <Ordenar sort={sort} onSort={onSort} />
        </View>

        {characters.length === 0 ? <MesaVazia campaignId={campaignId} /> : null}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          {characters.map((character) => {
            const pv = Math.max(0, Math.min(1, character.hp.ratio)) * 100;
            const pm = Math.max(0, Math.min(1, character.mp.ratio)) * 100;
            const corDoAnel = character.status.severity === 'ok' ? vitais.hp : colors.warning;

            return (
              <Pressable
                key={character.id}
                onPress={() => onOpen(character)}
                accessibilityRole="button"
                accessibilityLabel={rotuloDeAcesso(character)}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  {
                    width: 176,
                    alignItems: 'center',
                    gap: spacing.sm,
                    padding: spacing.md,
                    borderRadius: radius.xl,
                    borderWidth: stroke.hairline,
                    borderColor: character.status.is_down ? colors.danger : colors.border,
                    backgroundColor: pressed || hovered ? colors.surfaceHover : colors.surface,
                  },
                  elevation.card,
                ]}
              >
                {/* O anel é um gradiente cônico (só a web desenha); no nativo
                    sobra o disco da trilha, e os números abaixo dizem o resto. */}
                <View
                  style={[
                    {
                      width: ANEL,
                      height: ANEL,
                      borderRadius: ANEL / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.hpTrack,
                    },
                    gradient(`conic-gradient(${corDoAnel} ${pv}%, ${colors.hpTrack} 0)`),
                  ]}
                >
                  <View
                    style={{
                      width: ANEL - ESPESSURA * 2,
                      height: ANEL - ESPESSURA * 2,
                      borderRadius: ANEL / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.surface,
                    }}
                  >
                    <Retrato character={character} tamanho={ANEL - ESPESSURA * 2 - 8} redondo />
                  </View>
                </View>

                <Text variant="bodyStrong" numberOfLines={1} center>
                  {character.name}
                </Text>
                <Text variant="numeric" style={{ fontSize: 15, lineHeight: 20 }}>
                  {character.hp.current}/{character.hp.max} PV
                </Text>
                <View
                  style={{
                    alignSelf: 'stretch',
                    height: 4,
                    borderRadius: radius.pill,
                    backgroundColor: colors.mpTrack,
                  }}
                >
                  <View
                    style={{
                      width: `${pm}%`,
                      height: '100%',
                      borderRadius: radius.pill,
                      backgroundColor: vitais.mp,
                    }}
                  />
                </View>
                <Text variant="small" tone="secondary">
                  PM {character.mp.current}/{character.mp.max}
                </Text>
                <Condicoes character={character} />
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <ScrollView
        style={[
          {
            flexGrow: 0,
            flexShrink: 0,
            width: 400,
            borderRadius: radius.xl,
            borderWidth: stroke.hairline,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          },
          elevation.floating,
        ]}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      >
        <Text variant="heading">Iniciativa</Text>
        <CombatControl campaignId={campaignId} />
        <CondicoesAtivas characters={characters} summary={summary} />
      </ScrollView>
    </View>
  );
}
