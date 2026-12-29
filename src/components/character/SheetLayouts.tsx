import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Character } from '@/api/types';
import { BackButton, Button, Chip, Icon, ProgressBar, Text } from '@/components/ui';
import { SHEET_TABS, signed } from '@/rules';
import { radius, spacing, stroke, useTheme, vitalColors, type VisualStyle } from '@/theme';
import { AttributeGrid } from './AttributeGrid';
import { CharacterStats, rotuloDaCd } from './CharacterHeader';

/**
 * A ficha do personagem, montada de um jeito por estilo visual.
 *
 * O conteúdo de cada aba é o mesmo de sempre e chega pronto (`children`); o
 * que muda é a moldura em volta dele — onde ficam o retrato, os números que se
 * consultam o tempo todo e a troca de aba:
 *
 * - **Obsidiana — o retrato fixo.** Uma coluna à esquerda com o personagem
 *   (retrato, vida, atributos, Defesa) que não rola; as abas correm no alto e
 *   só o conteúdo rola. Os números da luta ficam sempre à vista.
 * - **Pergaminho — a página do livro.** Cabeçalho de capítulo, um sumário na
 *   margem esquerda no lugar das abas e o texto ao lado; a página rola inteira.
 * - **Ardósia — a barra de estado.** Todos os números numa linha densa no
 *   alto (PV, PM, Defesa, CD, atributos) e as abas numa lista lateral.
 * - **Vitral — a doca.** O personagem num cartão largo no alto e as abas numa
 *   cápsula flutuante no rodapé, com o conteúdo rolando por baixo.
 *
 * Só entra em tela larga. No celular e no estilo de sempre vale a moldura
 * original (`SheetScreen`).
 */
export type SheetLayoutProps = {
  estilo: Exclude<VisualStyle, 'atual'>;
  character: Character;
  /** A chave da aba aberta (`SHEET_TABS[n].key`). */
  aba: string;
  /** Subir de nível; `null` para quem não é dono ou já está no 20º. */
  onSubir: (() => void) | null;
  children: React.ReactNode;
};

/** A largura a partir da qual a ficha troca de moldura. */
export const LARGURA_DA_FICHA_POR_ESTILO = 1200;

export function SheetLayout(props: SheetLayoutProps) {
  if (props.estilo === 'obsidiana') return <RetratoFixo {...props} />;
  if (props.estilo === 'pergaminho') return <PaginaDoLivro {...props} />;
  if (props.estilo === 'ardosia') return <BarraDeEstado {...props} />;

  return <Doca {...props} />;
}

type Aba = (typeof SHEET_TABS)[number];

const abaAberta = (chave: string): Aba => SHEET_TABS.find((tab) => tab.key === chave) ?? SHEET_TABS[0];

/** Cada aba é uma rota: trocar de aba é trocar de endereço, como na moldura original. */
function irPara(characterId: number, chave: string) {
  const sufixo = chave === 'index' ? '' : `/${chave}`;
  router.replace(`/(app)/personagens/${characterId}${sufixo}` as never);
}

const editar = (characterId: number) => router.push(`/(app)/personagens/${characterId}/editar`);

const linhaDeIdentidade = (character: Character) =>
  [character.race?.name, character.class_label, character.origin?.name, `nível ${character.level}`]
    .filter(Boolean)
    .join(' · ');

function Retrato({
  character,
  tamanho,
  redondo = false,
}: {
  character: Character;
  tamanho: number;
  redondo?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: redondo ? tamanho / 2 : radius.lg,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: stroke.hairline,
        borderColor: colors.borderStrong,
        backgroundColor: colors.surfaceAlt,
      }}
    >
      {character.avatar_url ? (
        <Image
          source={{ uri: character.avatar_url }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={150}
        />
      ) : (
        <Text variant="title" tone="muted">
          {character.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

function Selos({ character }: { character: Character }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      <Chip label={character.progression.tier} tone="neutral" compact />
      {character.campaign ? <Chip label={character.campaign.name} tone="neutral" compact /> : null}
      {character.is_reserve ? <Chip label="Na reserva" tone="arcane" compact /> : null}
    </View>
  );
}

function Acoes({
  character,
  onSubir,
  empilhadas = false,
}: {
  character: Character;
  onSubir: (() => void) | null;
  empilhadas?: boolean;
}) {
  if (!character.permissions.can_update && !onSubir) return null;

  return (
    <View style={{ flexDirection: empilhadas ? 'column' : 'row', gap: spacing.xs }}>
      {onSubir ? (
        <Button
          label={`Subir para o ${character.level + 1}º nível`}
          variant="gold"
          size="sm"
          onPress={onSubir}
        />
      ) : null}
      {character.permissions.can_update ? (
        <Button label="Editar" variant="secondary" size="sm" onPress={() => editar(character.id)} />
      ) : null}
    </View>
  );
}

/** PV e PM de relance. Só leitura: quem mexe na vida é a aba Combate. */
function Vitais({ character }: { character: Character }) {
  const { colors } = useTheme();
  const cores = vitalColors(colors);

  const linhas = [
    { rotulo: 'PV', vital: character.hp, cor: cores.hp, trilha: colors.hpTrack },
    { rotulo: 'PM', vital: character.mp, cor: cores.mp, trilha: colors.mpTrack },
  ];

  return (
    <View style={{ gap: spacing.sm }}>
      {linhas.map((linha) => (
        <View key={linha.rotulo} style={{ gap: spacing.xxs }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text variant="caption" tone="secondary">
              {linha.rotulo}
            </Text>
            <Text variant="numeric" style={{ fontSize: 15, lineHeight: 20 }}>
              {linha.vital.current}/{linha.vital.max}
              {linha.vital.temp > 0 ? ` +${linha.vital.temp}` : ''}
            </Text>
          </View>
          <ProgressBar
            value={linha.vital.current}
            max={linha.vital.max}
            temp={linha.vital.temp}
            color={linha.cor}
            trackColor={linha.trilha}
            height={6}
          />
        </View>
      ))}
    </View>
  );
}

/** O miolo da aba, com a mesma folga e o mesmo espaçamento da moldura original. */
function Miolo({ children, largura }: { children: React.ReactNode; largura?: number }) {
  return (
    <View style={{ width: '100%', maxWidth: largura, alignSelf: 'center', gap: spacing.space4 }}>
      {children}
    </View>
  );
}

/* ------------------------------------------------------------- Obsidiana */

function RetratoFixo({ character, aba, onSubir, children }: SheetLayoutProps) {
  const { colors } = useTheme();
  const aberta = abaAberta(aba);

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.bg }}>
      <ScrollView
        style={{
          flexGrow: 0,
          flexShrink: 0,
          width: 368,
          borderRightWidth: stroke.hairline,
          borderRightColor: colors.border,
          backgroundColor: colors.surface,
        }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        showsVerticalScrollIndicator={false}
      >
        <BackButton label="Meus personagens" />

        <View style={{ alignItems: 'center', gap: spacing.sm }}>
          <Retrato character={character} tamanho={148} />
          <Text variant="title" center numberOfLines={2}>
            {character.name}
          </Text>
          <Text variant="small" tone="secondary" center>
            {linhaDeIdentidade(character)}
          </Text>
          <Selos character={character} />
        </View>

        {/* As ações ficam junto do nome: no fim da coluna elas cairiam abaixo
            da dobra na tela de um notebook. */}
        <Acoes character={character} onSubir={onSubir} empilhadas />
        <Vitais character={character} />
        <CharacterStats character={character} />
        <AttributeGrid attributes={character.attributes} />
      </ScrollView>

      <View style={{ flex: 1, minWidth: 0 }}>
        {/* As oito abas cabem numa linha a partir de 1200px; a rolagem é a
            rede de segurança para uma letra mais larga ou um zoom do navegador. */}
        <View
          style={{
            borderBottomWidth: stroke.hairline,
            borderBottomColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: spacing.md }}
          >
            <View accessibilityRole="tablist" style={{ flexDirection: 'row' }}>
              {SHEET_TABS.map((tab) => {
                const ativa = tab.key === aberta.key;

                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => irPara(character.id, tab.key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: ativa }}
                    accessibilityLabel={`${tab.label}. ${tab.hint}`}
                    style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.xs,
                      minHeight: 52,
                      paddingHorizontal: spacing.sm,
                      borderBottomWidth: stroke.seal,
                      borderBottomColor: ativa ? colors.primary : 'transparent',
                      backgroundColor: hovered && !ativa ? colors.surfaceHover : 'transparent',
                    })}
                  >
                    <Icon name={tab.icon} size={18} color={ativa ? colors.primaryInk : colors.textMuted} />
                    <Text variant="smallStrong" tone={ativa ? 'default' : 'secondary'}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.space7 }}
          keyboardShouldPersistTaps="handled"
        >
          <Miolo largura={1040}>
            <Text variant="small" tone="muted">
              {aberta.hint}
            </Text>
            {children}
          </Miolo>
        </ScrollView>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------ Pergaminho */

function PaginaDoLivro({ character, aba, onSubir, children }: SheetLayoutProps) {
  const { colors } = useTheme();
  const aberta = abaAberta(aba);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.space7 }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ width: '100%', maxWidth: 1240, alignSelf: 'center', gap: spacing.lg }}>
        <BackButton label="Meus personagens" />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: spacing.lg,
            paddingBottom: spacing.md,
            borderBottomWidth: stroke.seal,
            borderBottomColor: colors.text,
          }}
        >
          <Retrato character={character} tamanho={104} />
          <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
            <Text variant="small" tone="secondary">
              {linhaDeIdentidade(character)}
            </Text>
            <Text variant="display" numberOfLines={1}>
              {character.name}
            </Text>
            <Selos character={character} />
          </View>
          <Acoes character={character} onSubir={onSubir} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xl }}>
          <AttributeGrid attributes={character.attributes} />
          <View style={{ flex: 1, minWidth: 320 }}>
            <CharacterStats character={character} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xl }}>
          <View accessibilityRole="tablist" style={{ width: 224 }}>
            <Text variant="caption" tone="secondary" style={{ marginBottom: spacing.sm }}>
              Sumário
            </Text>
            {SHEET_TABS.map((tab) => {
              const ativa = tab.key === aberta.key;

              return (
                <Pressable
                  key={tab.key}
                  onPress={() => irPara(character.id, tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: ativa }}
                  accessibilityLabel={`${tab.label}. ${tab.hint}`}
                  style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
                    minHeight: 44,
                    justifyContent: 'center',
                    gap: 2,
                    paddingVertical: spacing.xs,
                    paddingLeft: spacing.md,
                    borderLeftWidth: stroke.seal,
                    borderLeftColor: ativa ? colors.primary : colors.border,
                    backgroundColor: hovered && !ativa ? colors.surfaceHover : 'transparent',
                  })}
                >
                  <Text variant={ativa ? 'bodyStrong' : 'body'} tone={ativa ? 'primary' : 'default'}>
                    {tab.label}
                  </Text>
                  {ativa ? (
                    <Text variant="small" tone="secondary">
                      {tab.hint}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <View style={{ flex: 1, minWidth: 0, gap: spacing.space4 }}>
            <Text variant="title">{aberta.label}</Text>
            {children}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

/* --------------------------------------------------------------- Ardósia */

function BarraDeEstado({ character, aba, onSubir, children }: SheetLayoutProps) {
  const { colors } = useTheme();
  const cores = vitalColors(colors);
  const aberta = abaAberta(aba);

  const Celula = ({ rotulo, valor, cor }: { rotulo: string; valor: string; cor?: string }) => (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
        borderLeftWidth: stroke.hairline,
        borderLeftColor: colors.border,
      }}
    >
      <Text variant="caption" tone="muted">
        {rotulo}
      </Text>
      <Text variant="numeric" style={{ fontSize: 15, lineHeight: 22, color: cor ?? colors.text }}>
        {valor}
      </Text>
    </View>
  );

  const Medidor = ({
    rotulo,
    atual,
    maximo,
    temp,
    cor,
    trilha,
  }: {
    rotulo: string;
    atual: number;
    maximo: number;
    temp: number;
    cor: string;
    trilha: string;
  }) => (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        borderLeftWidth: stroke.hairline,
        borderLeftColor: colors.border,
      }}
    >
      <Text variant="caption" tone="muted">
        {rotulo}
      </Text>
      <View style={{ width: 96 }}>
        <ProgressBar value={atual} max={maximo} temp={temp} color={cor} trackColor={trilha} height={5} />
      </View>
      <Text variant="numeric" style={{ fontSize: 15, lineHeight: 22 }}>
        {atual}/{maximo}
        {temp > 0 ? ` +${temp}` : ''}
      </Text>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.xs,
          paddingHorizontal: spacing.md,
          borderBottomWidth: stroke.hairline,
          borderBottomColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <BackButton label="Meus personagens" />
        <Retrato character={character} tamanho={36} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {character.name}
          </Text>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {linhaDeIdentidade(character)}
          </Text>
        </View>
        <Acoes character={character} onSubir={onSubir} />
      </View>

      {/* A barra de estado: os números que toda rolagem pede, numa linha só. */}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          rowGap: spacing.xs,
          paddingVertical: spacing.sm,
          borderBottomWidth: stroke.hairline,
          borderBottomColor: colors.border,
          backgroundColor: colors.surfaceAlt,
        }}
      >
        <Medidor
          rotulo="PV"
          atual={character.hp.current}
          maximo={character.hp.max}
          temp={character.hp.temp}
          cor={cores.hp}
          trilha={colors.hpTrack}
        />
        <Medidor
          rotulo="PM"
          atual={character.mp.current}
          maximo={character.mp.max}
          temp={character.mp.temp}
          cor={cores.mp}
          trilha={colors.mpTrack}
        />
        <Celula rotulo="Defesa" valor={String(character.defense.total)} cor={colors.primaryInk} />
        {character.ability_dc.total !== null ? (
          <Celula rotulo={rotuloDaCd(character)} valor={String(character.ability_dc.total)} />
        ) : null}
        <Celula rotulo="Desl." valor={`${character.displacement.effective}m`} />
        {character.attributes.map((atributo) => (
          <Celula
            key={atributo.key}
            rotulo={atributo.abbreviation}
            valor={signed(atributo.total)}
            cor={atributo.temp !== 0 ? colors.infoInk : undefined}
          />
        ))}
      </View>

      <View style={{ flex: 1, flexDirection: 'row', minHeight: 0 }}>
        <View
          accessibilityRole="tablist"
          style={{
            width: 216,
            paddingVertical: spacing.sm,
            borderRightWidth: stroke.hairline,
            borderRightColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          {SHEET_TABS.map((tab) => {
            const ativa = tab.key === aberta.key;

            return (
              <Pressable
                key={tab.key}
                onPress={() => irPara(character.id, tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
                accessibilityLabel={`${tab.label}. ${tab.hint}`}
                style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  minHeight: 44,
                  paddingHorizontal: spacing.md,
                  borderLeftWidth: stroke.seal,
                  borderLeftColor: ativa ? colors.primary : 'transparent',
                  backgroundColor: ativa ? colors.primaryFill : hovered ? colors.surfaceHover : 'transparent',
                })}
              >
                <Icon name={tab.icon} size={18} color={ativa ? colors.primaryInk : colors.textMuted} />
                <Text variant="smallStrong" tone={ativa ? 'primary' : 'secondary'}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.space7 }}
          keyboardShouldPersistTaps="handled"
        >
          <Miolo>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.md }}>
              <Text variant="heading">{aberta.label}</Text>
              <Text variant="small" tone="muted">
                {aberta.hint}
              </Text>
            </View>
            {children}
          </Miolo>
        </ScrollView>
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- Vitral */

function Doca({ character, aba, onSubir, children }: SheetLayoutProps) {
  const { colors, elevation } = useTheme();
  const aberta = abaAberta(aba);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 132 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: '100%', maxWidth: 1280, alignSelf: 'center', gap: spacing.lg }}>
          <BackButton label="Meus personagens" />

          <View
            style={[
              {
                flexDirection: 'row',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: spacing.xl,
                padding: spacing.lg,
                borderRadius: radius.xl,
                borderWidth: stroke.hairline,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
              elevation.card,
            ]}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.lg,
                flexGrow: 1,
                flexShrink: 1,
                flexBasis: 360,
                minWidth: 0,
              }}
            >
              <Retrato character={character} tamanho={120} redondo />
              <View style={{ flex: 1, minWidth: 0, gap: spacing.sm }}>
                <View style={{ gap: spacing.xxs }}>
                  <Text variant="title" numberOfLines={1}>
                    {character.name}
                  </Text>
                  <Text variant="small" tone="secondary" numberOfLines={2}>
                    {linhaDeIdentidade(character)}
                  </Text>
                </View>
                <Selos character={character} />
                <View style={{ maxWidth: 320 }}>
                  <Vitais character={character} />
                </View>
                <Acoes character={character} onSubir={onSubir} />
              </View>
            </View>

            {/* Largura para os seis losangos numa linha só; a faixa de números
                embaixo acompanha. */}
            <View style={{ width: 620, maxWidth: '100%', gap: spacing.md }}>
              <AttributeGrid attributes={character.attributes} />
              <CharacterStats character={character} />
            </View>
          </View>

          <View style={{ gap: spacing.xxs }}>
            <Text variant="title">{aberta.label}</Text>
            <Text variant="small" tone="muted">
              {aberta.hint}
            </Text>
          </View>

          <Miolo>{children}</Miolo>
        </View>
      </ScrollView>

      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: spacing.lg, alignItems: 'center' }}
      >
        <View
          accessibilityRole="tablist"
          style={[
            {
              flexDirection: 'row',
              gap: spacing.xxs,
              padding: spacing.xs,
              borderRadius: radius.xl,
              borderWidth: stroke.hairline,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            },
            elevation.floating,
          ]}
        >
          {SHEET_TABS.map((tab) => {
            const ativa = tab.key === aberta.key;

            return (
              <Pressable
                key={tab.key}
                onPress={() => irPara(character.id, tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
                accessibilityLabel={`${tab.label}. ${tab.hint}`}
                style={({ hovered }: { pressed: boolean; hovered?: boolean }) => ({
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  minWidth: 88,
                  minHeight: 56,
                  paddingHorizontal: spacing.sm,
                  borderRadius: radius.lg,
                  backgroundColor: ativa ? colors.primaryFill : hovered ? colors.surfaceHover : 'transparent',
                })}
              >
                <Icon name={tab.icon} size={20} color={ativa ? colors.primaryInk : colors.textMuted} />
                <Text variant="small" tone={ativa ? 'primary' : 'secondary'}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
