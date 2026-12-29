import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import type { BattleMapToken, CombatEntry } from '@/api/types';
import { Button, Chip, Icon, Text } from '@/components/ui';
import { radius, spacing, stroke, useTheme, type VisualStyle } from '@/theme';
import { formatarDistancia } from './geometry';

/**
 * O tabuleiro, montado de um jeito por estilo visual.
 *
 * A tela do tabuleiro entrega as peças prontas — o mapa, a barra de
 * ferramentas, a lista de peças do mestre, a fila de iniciativa — e aqui só se
 * decide onde cada uma mora. Nenhuma regra de jogo passa por este arquivo: o
 * que o jogador pode mover e o que o mestre enxerga continua decidido na tela
 * e no servidor, e por isso o mesmo arranjo serve aos dois papéis (o jogador
 * simplesmente não recebe a lista de peças).
 *
 * - **Obsidiana — o mapa é a tela.** Mapa de borda a borda, ferramentas
 *   flutuando no alto e um painel lateral com abas (Iniciativa, Peças).
 * - **Pergaminho — a mesa arrumada.** Título de livro, ferramentas em linha no
 *   alto, mapa emoldurado e a iniciativa fixa na margem direita.
 * - **Ardósia — três painéis.** Iniciativa à esquerda, mapa no centro e, à
 *   direita, o inspetor da peça selecionada; rodapé com o estado da mesa.
 * - **Vitral — janelas.** Mapa de fundo e janelas flutuantes que abrem e
 *   fecham (Peças, Iniciativa), com as ferramentas numa cápsula no rodapé.
 *
 * Só entra em tela larga. No celular e no estilo de sempre, a tela usa o
 * arranjo original.
 */
export type BoardLayoutProps = {
  estilo: Exclude<VisualStyle, 'atual'>;
  nome: string;
  estado: 'active' | 'preparing' | 'paused' | string | null | undefined;
  ehMestre: boolean;
  temMapa: boolean;
  onTV: () => void;
  onPalco: () => void;

  /** As peças da tela, já montadas. `null` quando não se aplicam. */
  mapa: React.ReactNode;
  barra: React.ReactNode;
  pecas: React.ReactNode;
  fila: React.ReactNode;
  faixa: React.ReactNode;
  /** Cartões que a tela posiciona sobre o mapa (efeitos, ficha do NPC). */
  sobreOMapa: React.ReactNode;

  /** Para o inspetor da Ardósia. */
  selecionada: BattleMapToken | null;
  entrada: CombatEntry | null;
  celula: string | null;
  onCondicoes: (() => void) | null;
  onFicha: (() => void) | null;
  onEsconder: (() => void) | null;
  onRemover: (() => void) | null;
};

/**
 * A largura mínima de cada arranjo. Os dois que acoplam colunas dos dois lados
 * do mapa (Pergaminho e Ardósia) precisam de um notebook inteiro: numa janela
 * menor o mapa viraria uma tira, e a tela usa o arranjo de sempre. Os outros
 * dois flutuam os painéis sobre o mapa e cabem desde que a casca da campanha
 * cabe.
 */
const LARGURA_MINIMA: Record<BoardLayoutProps['estilo'], number> = {
  obsidiana: 1000,
  pergaminho: 1240,
  ardosia: 1240,
  vitral: 1000,
};

export function cabeOArranjoDoEstilo(estilo: BoardLayoutProps['estilo'], largura: number): boolean {
  return largura >= LARGURA_MINIMA[estilo];
}

export function BoardLayout(props: BoardLayoutProps) {
  if (props.estilo === 'obsidiana') return <MapaETela {...props} />;
  if (props.estilo === 'pergaminho') return <MesaArrumada {...props} />;
  if (props.estilo === 'ardosia') return <TresPaineis {...props} />;

  return <Janelas {...props} />;
}

function Estado({ estado }: { estado: BoardLayoutProps['estado'] }) {
  if (estado === 'active') return <Chip label="Em combate" tone="danger" compact />;
  if (estado === 'preparing') return <Chip label="Preparando" tone="warning" compact />;
  if (estado === 'paused') return <Chip label="Pausado" tone="neutral" compact />;

  return null;
}

function Atalhos({
  ehMestre,
  temMapa,
  onTV,
  onPalco,
}: Pick<BoardLayoutProps, 'ehMestre' | 'temMapa' | 'onTV' | 'onPalco'>) {
  return (
    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
      {temMapa ? <Button label="TV" variant="ghost" size="sm" onPress={onTV} /> : null}
      {ehMestre ? <Button label="Palco" variant="ghost" size="sm" onPress={onPalco} /> : null}
    </View>
  );
}

function SemCombate() {
  return (
    <Text variant="small" tone="muted" style={{ padding: spacing.md }}>
      Sem combate agora. Quando a iniciativa for rolada, a ordem aparece aqui.
    </Text>
  );
}

/* ------------------------------------------------------------- Obsidiana */

function MapaETela(p: BoardLayoutProps) {
  const { colors, elevation } = useTheme();
  const [aba, setAba] = useState<'fila' | 'pecas'>('fila');
  const abas = [
    { id: 'fila' as const, rotulo: 'Iniciativa' },
    ...(p.pecas ? [{ id: 'pecas' as const, rotulo: 'Peças' }] : []),
  ];
  const aberta = aba === 'pecas' && !p.pecas ? 'fila' : aba;

  // O jogador fora de combate não tem o que ler ao lado: o painel some e o
  // mapa fica com a tela inteira. Ele volta sozinho quando a iniciativa rola.
  const comPainel = Boolean(p.pecas || p.fila);

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.bg }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {p.mapa}
        {p.sobreOMapa}

        <View
          style={[
            {
              position: 'absolute',
              top: spacing.md,
              left: spacing.md,
              zIndex: 60,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingVertical: spacing.xs,
              paddingHorizontal: spacing.md,
              borderRadius: radius.xl,
              borderWidth: stroke.hairline,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            },
            elevation.floating,
          ]}
        >
          <Text variant="heading" numberOfLines={1} style={{ maxWidth: 260, fontSize: 18, lineHeight: 24 }}>
            {p.nome}
          </Text>
          <Estado estado={p.estado} />
          <Atalhos {...p} />
        </View>

        {/* As ferramentas descem do alto e a faixa da peça sobe do rodapé: as
            duas ficam sobre o mapa, e o mapa não perde uma linha de altura. */}
        {p.barra ? (
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: spacing.md,
              zIndex: 60,
              alignItems: 'center',
            }}
          >
            <View
              style={[
                {
                  maxWidth: '92%',
                  overflow: 'hidden',
                  borderRadius: radius.xl,
                  borderWidth: stroke.hairline,
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                },
                elevation.floating,
              ]}
            >
              {p.faixa}
              {p.barra}
            </View>
          </View>
        ) : null}
      </View>

      {comPainel ? (
        <View
          style={{
            width: 348,
            borderLeftWidth: stroke.hairline,
            borderLeftColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          {abas.length > 1 ? (
            <View
              accessibilityRole="tablist"
              style={{
                flexDirection: 'row',
                gap: spacing.xxs,
                margin: spacing.md,
                padding: spacing.xxs,
                borderRadius: radius.lg,
                backgroundColor: colors.bg,
              }}
            >
              {abas.map((item) => {
                const ativa = item.id === aberta;

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setAba(item.id)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: ativa }}
                    style={{
                      flex: 1,
                      minHeight: 44,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: radius.md,
                      backgroundColor: ativa ? colors.surfaceHover : 'transparent',
                    }}
                  >
                    <Text variant="smallStrong" tone={ativa ? 'default' : 'secondary'}>
                      {item.rotulo}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text variant="caption" tone="gold" style={{ padding: spacing.md }}>
              Iniciativa
            </Text>
          )}

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ alignItems: 'center', paddingBottom: spacing.lg }}
          >
            {aberta === 'fila' ? (p.fila ?? <SemCombate />) : p.pecas}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------ Pergaminho */

function MesaArrumada(p: BoardLayoutProps) {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: spacing.md,
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.lg,
          paddingBottom: spacing.sm,
        }}
      >
        <View style={{ gap: spacing.xxs, flexShrink: 1 }}>
          <Text variant="small" tone="secondary">
            Tabuleiro
          </Text>
          <Text variant="title" numberOfLines={1}>
            {p.nome}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Estado estado={p.estado} />
          <Atalhos {...p} />
        </View>
      </View>

      {p.barra ? (
        <View
          style={{
            borderTopWidth: stroke.seal,
            borderTopColor: colors.text,
            borderBottomWidth: stroke.hairline,
            borderBottomColor: colors.border,
          }}
        >
          {p.faixa}
          {p.barra}
        </View>
      ) : null}

      <View style={{ flex: 1, flexDirection: 'row', minHeight: 0 }}>
        {p.pecas}
        <View style={{ flex: 1, minWidth: 0, padding: spacing.lg }}>
          <View
            style={{
              flex: 1,
              overflow: 'hidden',
              borderWidth: stroke.hairline,
              borderColor: colors.borderStrong,
              borderRadius: radius.md,
            }}
          >
            {p.mapa}
            {p.sobreOMapa}
          </View>
        </View>
        <ScrollView
          style={{
            flexGrow: 0,
            flexShrink: 0,
            width: 356,
            borderLeftWidth: stroke.hairline,
            borderLeftColor: colors.border,
            backgroundColor: colors.surface,
          }}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md, alignItems: 'center' }}
        >
          <Text variant="heading" style={{ alignSelf: 'flex-start' }}>
            Ordem de iniciativa
          </Text>
          {p.fila ?? <SemCombate />}
        </ScrollView>
      </View>
    </View>
  );
}

/* --------------------------------------------------------------- Ardósia */

function TresPaineis(p: BoardLayoutProps) {
  const { colors } = useTheme();

  const Rotulo = ({ children }: { children: string }) => (
    <Text
      variant="caption"
      tone="muted"
      style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}
    >
      {children}
    </Text>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, flexDirection: 'row', minHeight: 0 }}>
        <View
          style={{
            width: 340,
            borderRightWidth: stroke.hairline,
            borderRightColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <Rotulo>Iniciativa</Rotulo>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ alignItems: 'center', paddingBottom: spacing.md }}
          >
            {p.fila ?? <SemCombate />}
          </ScrollView>
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          {p.barra ? (
            <View style={{ borderBottomWidth: stroke.hairline, borderBottomColor: colors.border }}>
              {p.barra}
            </View>
          ) : null}
          <View style={{ flex: 1, minHeight: 0 }}>
            {p.mapa}
            {p.sobreOMapa}
          </View>
        </View>

        <View
          style={{
            width: 312,
            borderLeftWidth: stroke.hairline,
            borderLeftColor: colors.border,
            backgroundColor: colors.surface,
          }}
        >
          <Rotulo>Peça selecionada</Rotulo>
          <Inspetor {...p} />
          {p.pecas ? (
            <View
              style={{
                flex: 1,
                minHeight: 0,
                borderTopWidth: stroke.hairline,
                borderTopColor: colors.border,
              }}
            >
              {p.pecas}
            </View>
          ) : null}
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingVertical: spacing.xxs,
          paddingHorizontal: spacing.md,
          borderTopWidth: stroke.hairline,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
        }}
      >
        <Text variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
          {p.nome}
        </Text>
        <Estado estado={p.estado} />
        <View style={{ flex: 1 }} />
        <Text variant="small" tone="muted">
          {p.ehMestre ? 'Espaço passa o turno · arraste para mover' : 'Arraste a sua peça para mover'}
        </Text>
        <Atalhos {...p} />
      </View>
    </View>
  );
}

function Inspetor(p: BoardLayoutProps) {
  const { colors } = useTheme();
  const peca = p.selecionada;

  if (!peca) {
    return (
      <Text variant="small" tone="muted" style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
        Toque numa peça do mapa para ver os dados dela aqui.
      </Text>
    );
  }

  const linhas: [string, string][] = [
    ['Posição', p.celula ?? '—'],
    ['Tamanho', `${peca.size}×${peca.size}`],
  ];
  // O servidor só manda o deslocamento que este leitor pode saber (o da
  // criatura do acervo vai só ao mestre); sem número, a linha não aparece.
  if (peca.displacement) linhas.push(['Deslocamento', formatarDistancia(peca.displacement)]);
  if (p.ehMestre) linhas.push(['Visível para a mesa', peca.visible ? 'Sim' : 'Não']);

  // A mesma regra da fila de iniciativa (CombatSidebar): PV, PM e Defesa dos
  // personagens ficam à vista da mesa; das criaturas, só o mestre lê números.
  const podeVerVitais = p.entrada !== null && (p.ehMestre || !p.entrada.is_npc);

  const vitais: [string, string][] =
    p.entrada && podeVerVitais
      ? [
          ['PV', `${p.entrada.current_hp}/${p.entrada.max_hp}`],
          ['PM', p.entrada.max_mp ? `${p.entrada.current_mp ?? 0}/${p.entrada.max_mp}` : '—'],
          ['Defesa', p.entrada.defense != null ? String(p.entrada.defense) : '—'],
        ]
      : [];

  return (
    <View style={{ gap: spacing.md, paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
      <Text variant="heading" numberOfLines={2}>
        {peca.name}
      </Text>

      {vitais.length > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            borderWidth: stroke.hairline,
            borderColor: colors.border,
            borderRadius: radius.md,
            overflow: 'hidden',
          }}
        >
          {vitais.map(([rotulo, valor], indice) => (
            <View
              key={rotulo}
              style={{
                flex: 1,
                gap: 2,
                padding: spacing.sm,
                borderLeftWidth: indice === 0 ? 0 : stroke.hairline,
                borderLeftColor: colors.border,
                backgroundColor: colors.bg,
              }}
            >
              <Text variant="caption" tone="muted">
                {rotulo}
              </Text>
              <Text variant="numeric" style={{ fontSize: 17, lineHeight: 22 }}>
                {valor}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View>
        {linhas.map(([rotulo, valor]) => (
          <View
            key={rotulo}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              gap: spacing.md,
              paddingVertical: spacing.xs + 2,
              borderBottomWidth: stroke.hairline,
              borderBottomColor: colors.border,
            }}
          >
            <Text variant="small" tone="secondary">
              {rotulo}
            </Text>
            <Text variant="small">{valor}</Text>
          </View>
        ))}
      </View>

      {p.entrada && p.entrada.conditions.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xxs }}>
          {p.entrada.conditions.map((condicao) => (
            <Chip key={condicao.key} label={condicao.name ?? condicao.key} compact tone="warning" />
          ))}
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {p.onFicha ? <Button label="Abrir ficha" variant="secondary" size="sm" onPress={p.onFicha} /> : null}
        {p.onCondicoes ? (
          <Button label="Condições" variant="secondary" size="sm" onPress={p.onCondicoes} />
        ) : null}
        {p.onEsconder ? (
          <Button
            label={peca.visible ? 'Esconder' : 'Mostrar'}
            variant="ghost"
            size="sm"
            onPress={p.onEsconder}
          />
        ) : null}
        {p.onRemover ? (
          <Button label="Tirar do mapa" variant="ghost" size="sm" onPress={p.onRemover} />
        ) : null}
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- Vitral */

function Janelas(p: BoardLayoutProps) {
  const { colors, elevation } = useTheme();
  const { width } = useWindowDimensions();

  // Numa janela estreita as duas janelas abertas cobririam o mapa: a de peças
  // começa fechada, a um toque de abrir.
  const [abertas, setAbertas] = useState({ pecas: width >= 1240, fila: true });

  const janelas = [
    ...(p.pecas ? [{ id: 'pecas' as const, rotulo: 'Peças', icone: 'jogadores' as const }] : []),
    { id: 'fila' as const, rotulo: 'Iniciativa', icone: 'combate' as const },
  ];

  const moldura = [
    {
      overflow: 'hidden' as const,
      borderRadius: radius.xl,
      borderWidth: stroke.hairline,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    elevation.floating,
  ];

  const Janela = ({
    id,
    titulo,
    lado,
    children,
  }: {
    id: 'pecas' | 'fila';
    titulo: string;
    lado: 'left' | 'right';
    children: React.ReactNode;
  }) => (
    // A janela tem a altura do que mostra, até um teto: esticada até o rodapé,
    // uma fila de quatro nomes cobria o mapa com uma placa vazia.
    <View
      style={[
        {
          position: 'absolute',
          top: lado === 'right' ? 104 : 76,
          maxHeight: '76%',
          [lado]: spacing.lg,
          zIndex: 70,
        },
        moldura,
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: spacing.md,
          borderBottomWidth: stroke.hairline,
          borderBottomColor: colors.border,
        }}
      >
        <Text variant="heading" style={{ fontSize: 19, lineHeight: 24 }}>
          {titulo}
        </Text>
        <Pressable
          onPress={() => setAbertas((atual) => ({ ...atual, [id]: false }))}
          accessibilityRole="button"
          accessibilityLabel={`Fechar a janela ${titulo}`}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="remover" size={18} color={colors.textMuted} />
        </Pressable>
      </View>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ alignItems: 'center' }}>
        {children}
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {p.mapa}
      {p.sobreOMapa}

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: spacing.md,
          left: spacing.lg,
          right: 68,
          zIndex: 60,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.md,
        }}
      >
        <View
          style={[
            {
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              paddingVertical: spacing.xs,
              paddingHorizontal: spacing.lg,
              flexShrink: 1,
            },
            moldura,
          ]}
        >
          <Text variant="heading" numberOfLines={1}>
            {p.nome}
          </Text>
          <Estado estado={p.estado} />
        </View>

        <View
          style={[
            { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, padding: spacing.xxs },
            moldura,
          ]}
        >
          {janelas.map((janela) => {
            const aberta = abertas[janela.id];

            return (
              <Pressable
                key={janela.id}
                onPress={() => setAbertas((atual) => ({ ...atual, [janela.id]: !atual[janela.id] }))}
                accessibilityRole="switch"
                accessibilityState={{ checked: aberta }}
                accessibilityLabel={`Janela ${janela.rotulo}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.xs,
                  minHeight: 40,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.lg,
                  backgroundColor: aberta ? colors.primaryFill : 'transparent',
                }}
              >
                <Icon name={janela.icone} size={18} color={aberta ? colors.primaryInk : colors.textMuted} />
                <Text variant="smallStrong" tone={aberta ? 'primary' : 'secondary'}>
                  {janela.rotulo}
                </Text>
              </Pressable>
            );
          })}
          <Atalhos {...p} />
        </View>
      </View>

      {p.pecas && abertas.pecas ? (
        <Janela id="pecas" titulo="Peças" lado="left">
          {p.pecas}
        </Janela>
      ) : null}

      {abertas.fila ? (
        <Janela id="fila" titulo="Iniciativa" lado="right">
          {p.fila ?? (
            <View style={{ width: 300 }}>
              <SemCombate />
            </View>
          )}
        </Janela>
      ) : null}

      {p.barra ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: spacing.md,
            zIndex: 80,
            alignItems: 'center',
          }}
        >
          <View style={[{ maxWidth: '70%' }, moldura]}>
            {p.faixa}
            {p.barra}
          </View>
        </View>
      ) : null}
    </View>
  );
}
