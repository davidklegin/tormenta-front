import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { Tooltip } from '@/components/ui/Tooltip';
import { useCampaign } from '@/hooks/useCampaigns';
import { useAuthStore } from '@/store/auth';
import { hitSize, radius, spacing, stroke, useTheme, type CampaignNav } from '@/theme';

/**
 * A casca da campanha: a navegação entre as áreas de uma mesa, no computador.
 *
 * Cada estilo visual (`theme/styles.ts`) desenha esta navegação de um jeito —
 * trilho de ícones, menu com nomes, abas no topo ou doca no rodapé —, e todos
 * resolvem a mesma queixa: do tabuleiro para o calendário eram três telas de
 * volta e duas de ida. Com a casca, toda área da campanha fica a um clique de
 * qualquer outra.
 *
 * ## Quando ela não existe
 *
 * No estilo `atual` e em tela estreita este componente devolve os filhos sem
 * tocar em nada: a árvore é a mesma de antes de ele existir. É o que garante
 * que quem não escolheu um estilo novo não percebe a mudança, e que o celular
 * continua com a navegação que já tinha (voltar, e os atalhos da tela da
 * campanha).
 *
 * ## Por que é um componente em volta da tela, e não um layout de rota
 *
 * Um `_layout.tsx` em `campanhas/[id]` mudaria a pilha de navegação para todo
 * mundo, inclusive para o estilo padrão, e as telas viradas para a mesa (palco
 * e tabuleiro da TV) teriam de ser excluídas por nome de rota. Embrulhando só
 * as telas que são do mestre e dos jogadores, o padrão fica intocado.
 */
export type CampaignSection =
  | 'campanha'
  | 'painel'
  | 'mesa'
  | 'condicoes'
  | 'tabuleiro'
  | 'calendario'
  | 'anotacoes';

type Item = { id: CampaignSection; rotulo: string; curto: string; icone: IconName; rota: string };

/** A partir daqui há largura para a casca sem espremer a tela. */
const LARGURA_DA_CASCA = 1000;
/** O menu com nomes custa 232px; abaixo disto ele vira as abas do topo. */
const LARGURA_DO_MENU = 1280;

type Ponte = {
  /** A tela informa qual das suas áreas internas está aberta (as abas do painel). */
  informar: (secao: CampaignSection | null) => void;
  /** A tela oferece trocar de área sem navegar. Devolve `true` se resolveu. */
  registrar: (aoEscolher: ((secao: CampaignSection) => boolean) | null) => void;
};

const PonteDaCasca = createContext<Ponte | null>(null);

/**
 * Para telas com áreas internas — o painel do mestre, cujas abas são três
 * itens da casca. A tela diz qual está aberta e se oferece para trocar sem
 * sair da rota. Fora da casca não faz nada.
 */
export function useCampaignChromeSection(
  secao: CampaignSection,
  aoEscolher: (secao: CampaignSection) => boolean
): void {
  const ponte = useContext(PonteDaCasca);
  const escolher = useRef(aoEscolher);
  escolher.current = aoEscolher;

  useEffect(() => {
    ponte?.informar(secao);
  }, [ponte, secao]);

  useEffect(() => {
    if (!ponte) return;
    ponte.registrar((destino) => escolher.current(destino));

    return () => ponte.registrar(null);
  }, [ponte]);
}

/** A tela está dentro da casca? Serve para ela calar a navegação que a casca já dá. */
export function useInCampaignChrome(): boolean {
  return useContext(PonteDaCasca) !== null;
}

export type CampaignChromeProps = {
  campaignId: number;
  /** A área que esta tela representa. */
  ativa: CampaignSection;
  children: React.ReactNode;
};

export function CampaignChrome({ campaignId, ativa, children }: CampaignChromeProps) {
  const { styleDef } = useTheme();
  const { width } = useWindowDimensions();

  const pedida = styleDef.navegacao;
  const forma: CampaignNav =
    pedida === 'nenhuma' || width < LARGURA_DA_CASCA
      ? 'nenhuma'
      : pedida === 'menu' && width < LARGURA_DO_MENU
        ? 'barra'
        : pedida;

  if (forma === 'nenhuma') return <>{children}</>;

  return (
    <Casca campaignId={campaignId} ativa={ativa} forma={forma}>
      {children}
    </Casca>
  );
}

function Casca({
  campaignId,
  ativa,
  forma,
  children,
}: CampaignChromeProps & { forma: Exclude<CampaignNav, 'nenhuma'> }) {
  const { colors } = useTheme();
  const campanha = useCampaign(campaignId);
  const mestreDaPlataforma = useAuthStore((estado) => estado.user?.is_master ?? false);
  const mestreDaMesa = campanha.data?.is_master ?? false;

  const [interna, setInterna] = useState<CampaignSection | null>(null);
  const aoEscolher = useRef<((secao: CampaignSection) => boolean) | null>(null);

  const ponte = useMemo<Ponte>(
    () => ({
      informar: setInterna,
      registrar: (funcao) => {
        aoEscolher.current = funcao;
      },
    }),
    []
  );

  const base = `/(app)/campanhas/${campaignId}`;

  // As mesmas regras das telas: o painel é de quem mestra a mesa (ou a
  // plataforma), e a mesa de controle só do MASTER da plataforma. Esconder
  // aqui é cortesia — quem barra de verdade é a policy, no servidor.
  const itens = useMemo<Item[]>(() => {
    const todos: (Item & { visivel: boolean })[] = [
      { id: 'campanha', rotulo: 'Campanha', curto: 'Campanha', icone: 'campanhas', rota: base, visivel: true },
      {
        id: 'painel',
        rotulo: 'Painel da mesa',
        curto: 'Painel',
        icone: 'jogadores',
        rota: `${base}/painel`,
        visivel: mestreDaMesa || mestreDaPlataforma,
      },
      {
        id: 'mesa',
        rotulo: 'Mesa de controle',
        curto: 'Palco',
        icone: 'palco',
        rota: `${base}/painel?aba=mesa`,
        visivel: mestreDaPlataforma,
      },
      {
        id: 'condicoes',
        rotulo: 'Condições',
        curto: 'Condições',
        icone: 'condicao',
        rota: `${base}/painel?aba=condicoes`,
        visivel: mestreDaMesa || mestreDaPlataforma,
      },
      { id: 'tabuleiro', rotulo: 'Tabuleiro', curto: 'Tabuleiro', icone: 'mapa', rota: `${base}/tabuleiro`, visivel: true },
      { id: 'calendario', rotulo: 'Calendário', curto: 'Calendário', icone: 'calendario', rota: `${base}/calendario`, visivel: true },
      { id: 'anotacoes', rotulo: 'Anotações', curto: 'Anotações', icone: 'anotacoes', rota: `${base}/anotacoes`, visivel: true },
    ];

    return todos.filter((item) => item.visivel);
  }, [base, mestreDaMesa, mestreDaPlataforma]);

  const aberta = interna ?? ativa;

  const ir = useCallback(
    (item: Item) => {
      if (item.id === aberta) return;
      // A tela resolve sozinha quando o destino é uma área dela mesma.
      if (aoEscolher.current?.(item.id)) return;

      // Da página da campanha se empilha, para o "voltar" cair nela; entre as
      // áreas se troca, senão dez cliques na casca viram dez "voltar".
      if (ativa === 'campanha') router.push(item.rota as never);
      else router.replace(item.rota as never);
    },
    [aberta, ativa]
  );

  const sair = useCallback(() => router.replace('/(app)/(tabs)/campanhas'), []);

  const nome = campanha.data?.name ?? 'Campanha';
  const nav = { itens, aberta, ir, sair, nome };

  const conteudo = <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}>{children}</View>;

  return (
    <PonteDaCasca.Provider value={ponte}>
      <View
        style={{
          flex: 1,
          flexDirection: forma === 'trilho' || forma === 'menu' ? 'row' : 'column',
          backgroundColor: colors.bg,
        }}
      >
        {forma === 'trilho' ? <Trilho {...nav} /> : null}
        {forma === 'menu' ? <Menu {...nav} /> : null}
        {forma === 'barra' ? <Barra {...nav} /> : null}
        {conteudo}
        {forma === 'doca' ? <Doca {...nav} /> : null}
      </View>
    </PonteDaCasca.Provider>
  );
}

type NavProps = {
  itens: Item[];
  aberta: CampaignSection;
  ir: (item: Item) => void;
  sair: () => void;
  nome: string;
};

/** Trilho de ícones à esquerda: o mapa fica com a largura quase toda. */
function Trilho({ itens, aberta, ir, sair }: NavProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        width: 68,
        alignItems: 'center',
        gap: spacing.xs,
        paddingVertical: spacing.md,
        backgroundColor: colors.surface,
        borderRightWidth: stroke.hairline,
        borderRightColor: colors.border,
        zIndex: 2,
      }}
    >
      <BotaoDeIcone rotulo="Todas as campanhas" icone="voltar" ativo={false} onPress={sair} />
      <View style={{ height: stroke.hairline, alignSelf: 'stretch', marginHorizontal: spacing.md, marginVertical: spacing.xs, backgroundColor: colors.border }} />
      {itens.map((item) => (
        <BotaoDeIcone
          key={item.id}
          rotulo={item.rotulo}
          icone={item.icone}
          ativo={item.id === aberta}
          onPress={() => ir(item)}
        />
      ))}
    </View>
  );
}

function BotaoDeIcone({
  rotulo,
  icone,
  ativo,
  onPress,
}: {
  rotulo: string;
  icone: IconName;
  ativo: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Tooltip content={rotulo} placement="bottom">
      <Pressable
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: ativo }}
        accessibilityLabel={rotulo}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
          width: 48,
          height: 48,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.lg,
          backgroundColor: ativo ? colors.primaryFill : pressed || hovered ? colors.surfaceHover : 'transparent',
        })}
      >
        <Icon name={icone} size={22} color={ativo ? colors.primaryInk : colors.textMuted} />
      </Pressable>
    </Tooltip>
  );
}

/** Menu com o nome de cada área: o mais fácil de aprender. */
function Menu({ itens, aberta, ir, sair, nome }: NavProps) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        width: 232,
        gap: spacing.lg,
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.md,
        backgroundColor: colors.surface,
        borderRightWidth: stroke.hairline,
        borderRightColor: colors.border,
        zIndex: 2,
      }}
    >
      <View style={{ gap: spacing.xxs, paddingHorizontal: spacing.md }}>
        <Text variant="caption" tone="muted">
          Campanha
        </Text>
        <Text variant="heading" numberOfLines={3}>
          {nome}
        </Text>
      </View>

      <View accessibilityRole="tablist" style={{ gap: spacing.xxs }}>
        {itens.map((item) => {
          const ativo = item.id === aberta;

          return (
            <Pressable
              key={item.id}
              onPress={() => ir(item)}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativo }}
              accessibilityLabel={item.rotulo}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                minHeight: hitSize.min,
                paddingHorizontal: spacing.md,
                borderRadius: radius.lg,
                backgroundColor: ativo ? colors.primaryFill : pressed || hovered ? colors.surfaceHover : 'transparent',
              })}
            >
              <Icon name={item.icone} size={20} color={ativo ? colors.primaryInk : colors.textMuted} />
              <Text variant={ativo ? 'smallStrong' : 'small'} tone={ativo ? 'primary' : 'default'}>
                {item.rotulo}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flex: 1 }} />

      <Pressable
        onPress={sair}
        accessibilityRole="button"
        accessibilityLabel="Voltar para todas as campanhas"
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          minHeight: hitSize.min,
          paddingHorizontal: spacing.md,
          borderRadius: radius.lg,
          backgroundColor: pressed || hovered ? colors.surfaceHover : 'transparent',
        })}
      >
        <Icon name="voltar" size={20} color={colors.textMuted} />
        <Text variant="small" tone="secondary">
          Todas as campanhas
        </Text>
      </Pressable>
    </View>
  );
}

/** Abas de texto no topo: uma linha fina, e o resto é da tela. */
function Barra({ itens, aberta, ir, sair, nome }: NavProps) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.xxs,
        paddingHorizontal: spacing.md,
        backgroundColor: colors.surface,
        borderBottomWidth: stroke.hairline,
        borderBottomColor: colors.border,
        zIndex: 2,
      }}
    >
      <Pressable
        onPress={sair}
        accessibilityRole="button"
        accessibilityLabel="Voltar para todas as campanhas"
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
          width: hitSize.min,
          height: hitSize.min,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radius.md,
          backgroundColor: pressed || hovered ? colors.surfaceHover : 'transparent',
        })}
      >
        <Icon name="voltar" size={20} color={colors.textMuted} />
      </Pressable>

      <Text variant="smallStrong" numberOfLines={1} style={{ maxWidth: 220, flexShrink: 1 }}>
        {nome}
      </Text>

      <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xxs, marginLeft: spacing.sm, flex: 1 }}>
        {itens.map((item) => {
          const ativo = item.id === aberta;

          return (
            <Pressable
              key={item.id}
              onPress={() => ir(item)}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativo }}
              accessibilityLabel={item.rotulo}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                minHeight: hitSize.min,
                justifyContent: 'center',
                paddingHorizontal: spacing.md,
                borderRadius: radius.md,
                borderBottomWidth: stroke.seal,
                borderBottomColor: ativo ? colors.primary : 'transparent',
                backgroundColor: ativo || pressed || hovered ? colors.surfaceHover : 'transparent',
              })}
            >
              <Text variant={ativo ? 'smallStrong' : 'small'} tone={ativo ? 'default' : 'secondary'}>
                {item.rotulo}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Doca no rodapé: ícone e nome, centrada, como uma prateleira de janelas. */
function Doca({ itens, aberta, ir, sair }: NavProps) {
  const { colors, elevation } = useTheme();

  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.md, zIndex: 2 }}>
      <View
        accessibilityRole="tablist"
        style={[
          {
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: spacing.xxs,
            padding: spacing.xs,
            borderRadius: radius.xl + 6,
            borderWidth: stroke.hairline,
            borderColor: colors.border,
            backgroundColor: colors.surface,
          },
          elevation.floating,
        ]}
      >
        <ItemDaDoca rotulo="Campanhas" icone="voltar" ativo={false} onPress={sair} />
        {itens.map((item) => (
          <ItemDaDoca
            key={item.id}
            rotulo={item.curto}
            icone={item.icone}
            ativo={item.id === aberta}
            onPress={() => ir(item)}
          />
        ))}
      </View>
    </View>
  );
}

function ItemDaDoca({
  rotulo,
  icone,
  ativo,
  onPress,
}: {
  rotulo: string;
  icone: IconName;
  ativo: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={rotulo}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        width: 84,
        height: 56,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xxs,
        borderRadius: radius.xl,
        backgroundColor: pressed || hovered ? colors.surfaceHover : 'transparent',
      })}
    >
      <Icon name={icone} size={22} color={ativo ? colors.primaryInk : colors.textMuted} />
      <Text variant="small" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, color: ativo ? colors.text : colors.textMuted }}>
        {rotulo}
      </Text>
      <View
        style={{
          position: 'absolute',
          bottom: 3,
          width: 14,
          height: 3,
          borderRadius: radius.pill,
          backgroundColor: ativo ? colors.primary : 'transparent',
        }}
      />
    </Pressable>
  );
}
