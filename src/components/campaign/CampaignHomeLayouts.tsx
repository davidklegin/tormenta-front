import { Pressable, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import type { CharacterSummary } from '@/api/types';
import { Text } from '@/components/ui';
import { CharacterCard } from '@/components/character/CharacterCard';
import { severityFor } from '@/rules';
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
 * A página da campanha, montada de um jeito por estilo visual.
 *
 * Os blocos são os de sempre — próxima sessão, palco, tabuleiro, cofre,
 * anotações, membros — e chegam prontos da tela, com as mesmas regras de quem
 * vê o quê. Aqui só se decide a ordem de leitura:
 *
 * - **Obsidiana — a sala de comando.** A sessão ao vivo (tabuleiro, palco e
 *   agenda) numa faixa no alto; embaixo, o grupo em destaque e uma coluna
 *   estreita com o que se consulta de vez em quando.
 * - **Pergaminho — a página do livro.** As anotações são o texto principal e
 *   os personagens, uma lista de verbetes; a sessão vai para a margem.
 * - **Ardósia — três colunas.** Gente e cofre à esquerda, a tabela do grupo no
 *   centro, a sessão à direita: tudo à vista, sem rolar.
 * - **Vitral — o mosaico.** O grupo em medalhões com anel de vida no alto, e os
 *   blocos em ladrilhos de tamanhos diferentes, o tabuleiro maior que os outros.
 *
 * Só entra dentro da casca da campanha (tela larga, estilo novo). No celular e
 * no estilo de sempre, a página segue em coluna única.
 */
export type CampaignHomeLayoutProps = {
  estilo: Exclude<VisualStyle, 'atual'>;
  nome: string;
  descricao: string | null;
  /** O convite a quem chegou pelo catálogo; `null` para quem já é da mesa. */
  visitante: React.ReactNode;
  sessao: React.ReactNode;
  /** Palco, tabuleiro e cofre são de quem senta à mesa: `null` para o visitante. */
  palco: React.ReactNode;
  tabuleiro: React.ReactNode;
  cofre: React.ReactNode;
  notas: React.ReactNode;
  membros: React.ReactNode;
  personagens: CharacterSummary[];
  onPersonagem: (personagem: CharacterSummary) => void;
};

export function CampaignHomeLayout(props: CampaignHomeLayoutProps) {
  if (props.estilo === 'obsidiana') return <SalaDeComando {...props} />;
  if (props.estilo === 'pergaminho') return <PaginaDoLivro {...props} />;
  if (props.estilo === 'ardosia') return <TresColunas {...props} />;

  return <Mosaico {...props} />;
}

const SEM_PERSONAGENS = 'Nenhum personagem vinculado ainda. Os jogadores vinculam os seus pela ficha.';

/** Os blocos que existem para este leitor, cada um numa célula de mesma largura. */
function Faixa({ blocos, pesos }: { blocos: React.ReactNode[]; pesos?: number[] }) {
  const presentes = blocos
    .map((bloco, indice) => ({ bloco, peso: pesos?.[indice] ?? 1 }))
    .filter((item) => item.bloco);

  if (presentes.length === 0) return null;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', gap: spacing.md }}>
      {presentes.map((item, indice) => (
        <View key={indice} style={{ flex: item.peso, minWidth: 0 }}>
          {item.bloco}
        </View>
      ))}
    </View>
  );
}

const linhaDoPersonagem = (personagem: CharacterSummary) =>
  [personagem.race?.name, personagem.class_label, `nível ${personagem.level}`].filter(Boolean).join(' · ');

const rotuloDeAcesso = (personagem: CharacterSummary) =>
  `Abrir ficha de ${personagem.name}, ${personagem.hp.current} de ${personagem.hp.max} PV`;

function Retrato({
  personagem,
  tamanho,
  redondo = false,
}: {
  personagem: CharacterSummary;
  tamanho: number;
  redondo?: boolean;
}) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        width: tamanho,
        height: tamanho,
        borderRadius: redondo ? tamanho / 2 : radius.sm,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceAlt,
      }}
    >
      {personagem.avatar_url ? (
        <Image
          source={{ uri: personagem.avatar_url }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
      ) : (
        <Text variant="smallStrong" tone="muted">
          {personagem.name.charAt(0).toUpperCase()}
        </Text>
      )}
    </View>
  );
}

/* ------------------------------------------------------------- Obsidiana */

function SalaDeComando(p: CampaignHomeLayoutProps) {
  return (
    <View style={{ width: '100%', maxWidth: 1480, alignSelf: 'center', gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Text variant="caption" tone="gold">
          Campanha
        </Text>
        <Text variant="display">{p.nome}</Text>
        {p.descricao ? (
          <Text variant="body" tone="secondary" style={{ maxWidth: 760 }}>
            {p.descricao}
          </Text>
        ) : null}
      </View>

      {p.visitante}

      <Faixa blocos={[p.tabuleiro, p.palco, p.sessao]} pesos={[1.3, 1, 1]} />

      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg }}>
        <View style={{ flex: 1, minWidth: 0, gap: spacing.md }}>
          <Text variant="heading">O grupo</Text>
          {p.personagens.length === 0 ? (
            <Text variant="small" tone="muted">
              {SEM_PERSONAGENS}
            </Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
              {p.personagens.map((personagem) => (
                <View key={personagem.id} style={{ flexBasis: 300, flexGrow: 1, maxWidth: '100%' }}>
                  <CharacterCard character={personagem} onPress={() => p.onPersonagem(personagem)} />
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={{ width: 380, gap: spacing.md }}>
          {p.notas}
          {p.cofre}
          {p.membros}
        </View>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------ Pergaminho */

function PaginaDoLivro(p: CampaignHomeLayoutProps) {
  const { colors } = useTheme();

  return (
    <View style={{ width: '100%', maxWidth: 1180, alignSelf: 'center', gap: spacing.lg }}>
      <View
        style={{
          gap: spacing.xs,
          paddingBottom: spacing.md,
          borderBottomWidth: stroke.seal,
          borderBottomColor: colors.text,
        }}
      >
        <Text variant="small" tone="secondary">
          Campanha
        </Text>
        <Text variant="display">{p.nome}</Text>
        {p.descricao ? (
          <Text variant="body" tone="secondary" style={{ maxWidth: 680, fontSize: 18, lineHeight: 28 }}>
            {p.descricao}
          </Text>
        ) : null}
      </View>

      {p.visitante}

      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xl }}>
        <View style={{ flex: 1, minWidth: 0, gap: spacing.xl }}>
          {p.notas}

          <View>
            <Text variant="title" style={{ marginBottom: spacing.sm }}>
              Personagens
            </Text>
            {p.personagens.length === 0 ? (
              <Text variant="small" tone="muted">
                {SEM_PERSONAGENS}
              </Text>
            ) : (
              p.personagens.map((personagem) => (
                <Pressable
                  key={personagem.id}
                  onPress={() => p.onPersonagem(personagem)}
                  accessibilityRole="button"
                  accessibilityLabel={rotuloDeAcesso(personagem)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                    flexDirection: 'row',
                    alignItems: 'baseline',
                    gap: spacing.md,
                    minHeight: 48,
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.xs,
                    borderTopWidth: stroke.hairline,
                    borderTopColor: colors.border,
                    backgroundColor: pressed || hovered ? colors.surfaceHover : 'transparent',
                  })}
                >
                  <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {personagem.name}
                  </Text>
                  <Text variant="small" tone="secondary" numberOfLines={1} style={{ flex: 1 }}>
                    {linhaDoPersonagem(personagem)}
                  </Text>
                  <Text variant="small" tone="secondary">
                    PV {personagem.hp.current}/{personagem.hp.max}
                  </Text>
                </Pressable>
              ))
            )}
          </View>
        </View>

        <View
          style={{
            width: 340,
            gap: spacing.md,
            paddingLeft: spacing.xl,
            borderLeftWidth: stroke.hairline,
            borderLeftColor: colors.border,
          }}
        >
          <Text variant="heading">Nesta mesa</Text>
          {p.sessao}
          {p.tabuleiro}
          {p.palco}
          {p.cofre}
          {p.membros}
        </View>
      </View>
    </View>
  );
}

/* --------------------------------------------------------------- Ardósia */

function TresColunas(p: CampaignHomeLayoutProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();

  // Numa janela menor que um notebook as três colunas espremeriam a tabela do
  // meio: a da esquerda desce para baixo da direita, e ficam duas.
  const estreita = width < 1240;
  const vitais = vitalColors(colors);
  const gravidade = severityColors(colors);

  const Barra = ({
    atual,
    maximo,
    cor,
    trilha,
  }: {
    atual: number;
    maximo: number;
    cor: string;
    trilha: string;
  }) => (
    <View style={{ flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: trilha }}>
      <View
        style={{
          width: `${maximo > 0 ? Math.max(0, Math.min(1, atual / maximo)) * 100 : 0}%`,
          height: '100%',
          borderRadius: radius.pill,
          backgroundColor: cor,
        }}
      />
    </View>
  );

  return (
    <View style={{ width: '100%', gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.md }}>
        <Text variant="heading" numberOfLines={1} style={{ flexShrink: 0 }}>
          {p.nome}
        </Text>
        {p.descricao ? (
          <Text variant="small" tone="muted" numberOfLines={1} style={{ flex: 1 }}>
            {p.descricao}
          </Text>
        ) : null}
      </View>

      {p.visitante}

      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        {estreita ? null : (
          <View style={{ width: 320, gap: spacing.md }}>
            {p.membros}
            {p.cofre}
          </View>
        )}

        <View style={{ flex: 1, minWidth: 0, gap: spacing.md }}>
          <View
            style={{
              borderWidth: stroke.hairline,
              borderColor: colors.border,
              borderRadius: radius.lg,
              overflow: 'hidden',
              backgroundColor: colors.surface,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.md,
                borderBottomWidth: stroke.hairline,
                borderBottomColor: colors.border,
                backgroundColor: colors.surfaceAlt,
              }}
            >
              <Text variant="caption" tone="muted" style={{ flex: 1 }}>
                Personagem
              </Text>
              <Text variant="caption" tone="muted" style={{ width: 150 }}>
                PV
              </Text>
              <Text variant="caption" tone="muted" style={{ width: 130 }}>
                PM
              </Text>
            </View>

            {p.personagens.length === 0 ? (
              <Text variant="small" tone="muted" style={{ padding: spacing.md }}>
                {SEM_PERSONAGENS}
              </Text>
            ) : (
              p.personagens.map((personagem) => {
                const severidade = severityFor(personagem.hp.current + personagem.hp.temp, personagem.hp.max);

                return (
                  <Pressable
                    key={personagem.id}
                    onPress={() => p.onPersonagem(personagem)}
                    accessibilityRole="button"
                    accessibilityLabel={rotuloDeAcesso(personagem)}
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      minHeight: 44,
                      paddingHorizontal: spacing.md,
                      borderBottomWidth: stroke.hairline,
                      borderBottomColor: colors.border,
                      borderLeftWidth: stroke.seal,
                      borderLeftColor: severidade === 'ok' ? 'transparent' : gravidade[severidade],
                      backgroundColor: pressed || hovered ? colors.surfaceHover : 'transparent',
                    })}
                  >
                    <View
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: spacing.sm,
                        minWidth: 0,
                      }}
                    >
                      <Retrato personagem={personagem} tamanho={28} />
                      <Text
                        variant="smallStrong"
                        numberOfLines={1}
                        style={{ flexShrink: 0, maxWidth: '50%' }}
                      >
                        {personagem.name}
                      </Text>
                      <Text variant="small" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {linhaDoPersonagem(personagem)}
                      </Text>
                    </View>
                    <View style={{ width: 150, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <Barra
                        atual={personagem.hp.current}
                        maximo={personagem.hp.max}
                        cor={vitais.hp}
                        trilha={colors.hpTrack}
                      />
                      <Text
                        variant="numeric"
                        style={{ fontSize: 13, lineHeight: 18, width: 56, textAlign: 'right' }}
                      >
                        {personagem.hp.current}/{personagem.hp.max}
                      </Text>
                    </View>
                    <View style={{ width: 130, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <Barra
                        atual={personagem.mp.current}
                        maximo={personagem.mp.max}
                        cor={vitais.mp}
                        trilha={colors.mpTrack}
                      />
                      <Text
                        variant="numeric"
                        style={{ fontSize: 13, lineHeight: 18, width: 48, textAlign: 'right' }}
                      >
                        {personagem.mp.current}/{personagem.mp.max}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>

          {p.notas}
        </View>

        <View style={{ width: estreita ? 320 : 340, gap: spacing.md }}>
          {p.sessao}
          {p.tabuleiro}
          {p.palco}
          {estreita ? p.membros : null}
          {estreita ? p.cofre : null}
        </View>
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- Vitral */

const MEDALHAO = 84;
const ARO = 5;

function Mosaico(p: CampaignHomeLayoutProps) {
  const { colors } = useTheme();
  const vitais = vitalColors(colors);

  return (
    <View style={{ width: '100%', maxWidth: 1400, alignSelf: 'center', gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.xs }}>
        <Text variant="display" center>
          {p.nome}
        </Text>
        {p.descricao ? (
          <Text variant="body" tone="secondary" center style={{ maxWidth: 720 }}>
            {p.descricao}
          </Text>
        ) : null}
      </View>

      {p.personagens.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md }}>
          {p.personagens.map((personagem) => {
            const pv =
              personagem.hp.max > 0
                ? Math.max(0, Math.min(1, personagem.hp.current / personagem.hp.max)) * 100
                : 0;
            const severidade = severityFor(personagem.hp.current + personagem.hp.temp, personagem.hp.max);
            const corDoAro = severidade === 'ok' ? vitais.hp : colors.warning;

            return (
              <Pressable
                key={personagem.id}
                onPress={() => p.onPersonagem(personagem)}
                accessibilityRole="button"
                accessibilityLabel={rotuloDeAcesso(personagem)}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                  width: 112,
                  alignItems: 'center',
                  gap: spacing.xxs,
                  paddingVertical: spacing.xs,
                  borderRadius: radius.lg,
                  backgroundColor: pressed || hovered ? colors.surfaceHover : 'transparent',
                })}
              >
                {/* O aro é um gradiente cônico (só a web desenha); no nativo
                    sobra o disco da trilha, e o número abaixo diz o resto. */}
                <View
                  style={[
                    {
                      width: MEDALHAO,
                      height: MEDALHAO,
                      borderRadius: MEDALHAO / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.hpTrack,
                    },
                    gradient(`conic-gradient(${corDoAro} ${pv}%, ${colors.hpTrack} 0)`),
                  ]}
                >
                  <View
                    style={{
                      width: MEDALHAO - ARO * 2,
                      height: MEDALHAO - ARO * 2,
                      borderRadius: MEDALHAO / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.bg,
                    }}
                  >
                    <Retrato personagem={personagem} tamanho={MEDALHAO - ARO * 2 - 6} redondo />
                  </View>
                </View>
                <Text variant="smallStrong" numberOfLines={1} center style={{ maxWidth: 108 }}>
                  {personagem.name}
                </Text>
                <Text variant="small" tone="secondary">
                  {personagem.hp.current}/{personagem.hp.max} PV
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text variant="small" tone="muted" center>
          {SEM_PERSONAGENS}
        </Text>
      )}

      {p.visitante}

      <Faixa blocos={[p.tabuleiro, p.palco]} pesos={[1.7, 1]} />
      <Faixa blocos={[p.sessao, p.cofre, p.membros]} />
      {p.notas}
    </View>
  );
}
