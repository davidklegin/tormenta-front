import { useEffect, useState } from 'react';
import { Platform, Pressable, RefreshControl, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Button,
  ErrorState,
  Icon,
  Loading,
  Screen,
  SegmentedControl,
  Text,
  type IconName,
} from '@/components/ui';
import {
  CampaignChrome,
  PageHeader,
  useCampaignChromeSection,
  useInCampaignChrome,
  type CampaignSection,
} from '@/components/layout';
import { ConditionsControlPanel } from '@/components/campaign/ConditionsControlPanel';
import { MasterDashboardPanel } from '@/components/campaign/MasterDashboardPanel';
import { RealtimeIndicator } from '@/components/campaign/RealtimeIndicator';
import { StageControl, abrirPalco } from '@/components/stage';
import { useMasterDashboard } from '@/hooks/useCampaigns';
import { useStage } from '@/hooks/useStage';
import { useCampaignChannel } from '@/realtime/useCampaignChannel';
import { useAuthStore } from '@/store/auth';
import { radius, spacing, stroke, useTheme } from '@/theme';

type Aba = 'painel' | 'condicoes' | 'mesa';

/**
 * A partir desta largura a tela vira o "escudo do mestre": altura fixa, sem
 * rolagem da página, e cada região rolando dentro de si.
 *
 * É a largura de um notebook. Com a página rolando inteira, o mestre perdia o
 * lugar das coisas a cada rolada — o "no ar agora" saía da tela justo quando
 * ele escolhia a próxima peça, e a iniciativa subia para fora quando ele
 * descia até o personagem ferido. Com as regiões fixas, cada coisa mora sempre
 * no mesmo canto, e a mão aprende o caminho.
 */
const LARGURA_DO_ESCUDO = 1000;

const ABAS: { value: Aba; titulo: string; dica: string; icone: IconName; tecla: string }[] = [
  {
    value: 'painel',
    titulo: 'Painel da mesa',
    dica: 'Jogadores, PV e combate',
    icone: 'jogadores',
    tecla: '1',
  },
  { value: 'mesa', titulo: 'Mesa de controle', dica: 'O que vai para a TV', icone: 'palco', tecla: '2' },
  {
    value: 'condicoes',
    titulo: 'Condições',
    dica: 'Efeitos e temporários da mesa',
    icone: 'condicao',
    tecla: '3',
  },
];

/**
 * A tela do mestre durante a sessão.
 *
 * Uma tela só, com abas, porque é uma tela só na prática: o mestre passa a
 * noite alternando entre "como estão os jogadores" (PV, condições, iniciativa)
 * e "o que eles estão vendo" (o palco). As teclas 1 e 2 alternam as abas no
 * notebook, e o que está no ar aparece na barra nas duas — sem ele, o mestre
 * trocava de aba só para conferir se a TV ainda mostrava o mapa.
 *
 * A terceira aba, Condições, é o painel pelo avesso: lá os números são
 * mostrados, aqui eles têm botões. Ficou separada porque é a tela do "entre
 * as cenas" — aplicar bênção, limpar o que a cena deixou, distribuir
 * temporários —, e enchê-la de controles atrapalharia a leitura de relance
 * que o painel precisa ter no meio do combate.
 *
 * `?aba=mesa` abre direto na mesa de controle e `?aba=condicoes` na de
 * efeitos, para os atalhos que vêm da tela da campanha caírem no lugar certo.
 * `?aba=combate` é o endereço antigo da aba de iniciativa e cai no painel, que
 * é onde ela passou a morar.
 */
export default function MasterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <CampaignChrome campaignId={Number(id)} ativa="painel">
      <MasterConteudo />
    </CampaignChrome>
  );
}

function MasterConteudo() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const escudo = width >= LARGURA_DO_ESCUDO;

  const params = useLocalSearchParams<{ id: string; aba?: string }>();
  const campaignId = Number(params.id);

  const isPlatformMaster = useAuthStore((estado) => estado.user?.is_master ?? false);

  const dashboard = useMasterDashboard(campaignId);

  // Mexer em ficha alheia é do MASTER da plataforma ou do mestre de uma mesa
  // que ligou "mestre altera PV dos jogadores" — a mesma regra da
  // CharacterPolicy::updateVitals, que é quem vai barrar de verdade.
  const podeEditarFichas = isPlatformMaster || (dashboard.data?.campaign.master_can_edit_vitals ?? false);

  const abaPedida: Aba = params.aba === 'mesa' ? 'mesa' : params.aba === 'condicoes' ? 'condicoes' : 'painel';
  const [aba, setAba] = useState<Aba>(abaPedida === 'mesa' && !isPlatformMaster ? 'painel' : abaPedida);

  // O endereço pode mudar com a tela já aberta — a casca da campanha troca
  // `?aba=` sem desmontar nada —, e o estado inicial sozinho não veria.
  useEffect(() => {
    setAba(abaPedida === 'mesa' && !isPlatformMaster ? 'painel' : abaPedida);
  }, [abaPedida, isPlatformMaster]);

  // As três abas são três itens da casca: ela mostra qual está aberta e
  // troca por aqui, sem navegar.
  useCampaignChromeSection(
    aba === 'mesa' ? 'mesa' : aba === 'condicoes' ? 'condicoes' : 'painel',
    (destino: CampaignSection) => {
      if (destino === 'painel' || destino === 'condicoes') {
        setAba(destino);

        return true;
      }
      if (destino === 'mesa' && isPlatformMaster) {
        setAba('mesa');

        return true;
      }

      return false;
    }
  );

  // Assina o canal privado da campanha: daqui em diante as mudanças de PV, PM,
  // condições e do palco chegam sozinhas, valha qual aba estiver aberta.
  useCampaignChannel(campaignId, true);

  // 1 e 2 trocam de aba no teclado do notebook. Ignora quem está digitando:
  // o "1" da iniciativa não pode mudar a tela no meio do formulário.
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const aoTeclar = (evento: KeyboardEvent) => {
      const alvo = evento.target as HTMLElement | null;
      const digitando =
        alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.isContentEditable);
      if (digitando || evento.ctrlKey || evento.metaKey || evento.altKey) return;

      if (evento.key === '1') setAba('painel');
      if (evento.key === '2' && isPlatformMaster) setAba('mesa');
      if (evento.key === '3') setAba('condicoes');
    };

    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [isPlatformMaster]);

  if (dashboard.isLoading) {
    return (
      <Screen>
        <Loading label="Abrindo o Painel do Mestre…" />
      </Screen>
    );
  }

  if (dashboard.isError) {
    return (
      <Screen>
        <PageHeader title="Painel do Mestre" back />
        <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />
      </Screen>
    );
  }

  // A aba de efeitos aparece para quem lê o painel: sem permissão ela abre
  // em modo de leitura e explica como ligar a edição.
  const abas = ABAS.filter((item) => item.value !== 'mesa' || isPlatformMaster);

  const conteudo =
    aba === 'mesa' && isPlatformMaster ? (
      <StageControl campaignId={campaignId} escudo={escudo} />
    ) : aba === 'condicoes' ? (
      <ConditionsControlPanel
        campaignId={campaignId}
        dashboard={dashboard.data}
        editavel={podeEditarFichas}
      />
    ) : (
      <MasterDashboardPanel campaignId={campaignId} dashboard={dashboard.data} escudo={escudo} />
    );

  if (escudo) {
    return (
      <Screen scroll={false} constrained={false} contentStyle={{ gap: spacing.md, paddingTop: spacing.md }}>
        <BarraDoEscudo
          campaignId={campaignId}
          nomeDaCampanha={dashboard.data?.campaign.name}
          abas={abas}
          aba={aba}
          onAba={setAba}
          comAbas={isPlatformMaster}
        />
        <View style={{ flex: 1, minHeight: 0 }}>{conteudo}</View>
      </Screen>
    );
  }

  return (
    <Screen
      constrained={false}
      refreshControl={
        <RefreshControl
          refreshing={dashboard.isRefetching}
          onRefresh={() => void dashboard.refetch()}
          tintColor={colors.primary}
        />
      }
    >
      <PageHeader
        title="Painel do Mestre"
        subtitle={dashboard.data?.campaign.name}
        back
        backLabel="Campanhas"
        actions={
          <>
            <RealtimeIndicator />
            {isPlatformMaster ? (
              <Button
                label="Abrir palco"
                variant="gold"
                size="sm"
                icon={<Icon name="mestre" size={16} color={colors.accentInk} />}
                onPress={() => abrirPalco(campaignId)}
              />
            ) : null}
            <Button
              label="Campanha"
              variant="secondary"
              size="sm"
              onPress={() => router.push(`/(app)/campanhas/${campaignId}`)}
            />
          </>
        }
      />

      {/* As abas só aparecem para quem tem mais de uma: o mestre de mesa comum
          sem permissão vê o painel e mais nada, e um controle de uma opção só
          seria enfeite. */}
      {abas.length > 1 ? (
        <SegmentedControl
          value={aba}
          onChange={(valor) => setAba(valor as Aba)}
          segments={abas.map((item) => ({ value: item.value, label: item.titulo }))}
        />
      ) : null}

      {conteudo}
    </Screen>
  );
}

/**
 * A barra do escudo: tudo o que a tela tem de navegação, numa linha só.
 *
 * Substitui o cabeçalho de página (título de 36px, filete, abas largas), que
 * comia um terço da altura do notebook antes do primeiro personagem aparecer.
 */
function BarraDoEscudo({
  campaignId,
  nomeDaCampanha,
  abas,
  aba,
  onAba,
  comAbas,
}: {
  campaignId: number;
  nomeDaCampanha?: string;
  abas: typeof ABAS;
  aba: Aba;
  onAba: (aba: Aba) => void;
  comAbas: boolean;
}) {
  const { colors } = useTheme();
  // Dentro da casca da campanha (estilos novos, no computador) voltar, abas,
  // anotações e "Campanha" já estão na navegação dela: repetir aqui era ruído.
  const naCasca = useInCampaignChrome();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        backgroundColor: colors.surface,
        borderWidth: stroke.hairline,
        borderColor: colors.border,
        borderBottomWidth: stroke.seal,
        borderBottomColor: colors.accent,
        borderRadius: radius.lg,
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm,
      }}
    >
      {naCasca ? null : (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(app)/(tabs)/campanhas'))}
          accessibilityRole="button"
          accessibilityLabel="Voltar para Campanhas"
          style={({ pressed }) => ({
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: pressed ? colors.surfaceHover : 'transparent',
          })}
        >
          <Icon name="voltar" size={20} color={colors.textMuted} />
        </Pressable>
      )}

      <View style={{ minWidth: 0, flexShrink: 1, maxWidth: 240, paddingLeft: naCasca ? spacing.sm : 0 }}>
        <Text variant="caption" tone="gold">
          Escudo do mestre
        </Text>
        <Text variant="smallStrong" numberOfLines={1}>
          {nomeDaCampanha ?? 'Campanha'}
        </Text>
      </View>

      {abas.length > 1 && !naCasca ? (
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: 'row',
            gap: spacing.xxs,
            marginLeft: spacing.sm,
            backgroundColor: colors.surfaceAlt,
            borderRadius: radius.lg,
            padding: spacing.xxs,
          }}
        >
          {abas.map((item) => {
            const ativa = item.value === aba;
            return (
              <Pressable
                key={item.value}
                onPress={() => onAba(item.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
                accessibilityLabel={`${item.titulo} (tecla ${item.tecla})`}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  paddingVertical: spacing.xs + 2,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: ativa ? colors.primary : pressed ? colors.surfaceHover : 'transparent',
                })}
              >
                <Icon name={item.icone} size={18} color={ativa ? colors.onPrimary : colors.textMuted} />
                <View>
                  <Text
                    variant="smallStrong"
                    style={{ color: ativa ? colors.onPrimary : colors.text, lineHeight: 18 }}
                  >
                    {item.titulo}
                  </Text>
                  <Text
                    variant="caption"
                    style={{
                      color: ativa ? colors.onPrimary : colors.textSubtle,
                      fontSize: 10,
                      lineHeight: 13,
                      opacity: ativa ? 0.85 : 1,
                    }}
                  >
                    {item.dica}
                  </Text>
                </View>
                <View
                  style={{
                    borderWidth: stroke.hairline,
                    borderColor: ativa ? colors.onPrimary : colors.border,
                    borderRadius: radius.sm,
                    paddingHorizontal: 5,
                    opacity: 0.7,
                  }}
                >
                  <Text
                    variant="caption"
                    style={{ color: ativa ? colors.onPrimary : colors.textSubtle, fontSize: 10 }}
                  >
                    {item.tecla}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={{ flex: 1 }} />

      {comAbas ? <NoArNaBarra campaignId={campaignId} onIr={() => onAba('mesa')} /> : null}

      <RealtimeIndicator />

      {comAbas ? (
        <Button
          label="Abrir palco"
          variant="gold"
          size="sm"
          icon={<Icon name="palco" size={16} color={colors.accentInk} />}
          onPress={() => abrirPalco(campaignId)}
        />
      ) : null}
      {naCasca ? null : (
        <>
          <Pressable
            onPress={() => router.push(`/(app)/campanhas/${campaignId}/anotacoes`)}
            accessibilityRole="button"
            accessibilityLabel="Anotações da campanha"
            style={({ pressed }) => ({
              padding: spacing.sm,
              borderRadius: radius.md,
              backgroundColor: pressed ? colors.surfaceHover : 'transparent',
            })}
          >
            <Icon name="anotacoes" size={20} color={colors.textMuted} />
          </Pressable>
          <Button
            label="Campanha"
            variant="secondary"
            size="sm"
            onPress={() => router.push(`/(app)/campanhas/${campaignId}`)}
          />
        </>
      )}
    </View>
  );
}

/**
 * O que a TV mostra, visível das duas abas.
 *
 * Verde e com o nome quando há algo no ar; apagado quando a cortina está
 * fechada. Tocar leva à mesa de controle, onde se tira da tela.
 */
function NoArNaBarra({ campaignId, onIr }: { campaignId: number; onIr: () => void }) {
  const { colors } = useTheme();
  const stage = useStage(campaignId);
  const poster = stage.data?.poster ?? null;

  return (
    <Pressable
      onPress={onIr}
      accessibilityRole="button"
      accessibilityLabel={
        poster ? `No ar: ${poster.title}. Abrir a mesa de controle` : 'Nada no ar. Abrir a mesa de controle'
      }
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        maxWidth: 220,
        flexShrink: 1,
        paddingVertical: spacing.xs + 2,
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        borderWidth: stroke.hairline,
        borderColor: poster ? colors.success : colors.border,
        backgroundColor: pressed ? colors.surfaceHover : poster ? colors.successFill : 'transparent',
      })}
    >
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: radius.pill,
          backgroundColor: poster ? colors.success : colors.textSubtle,
        }}
      />
      <Text variant="caption" tone={poster ? 'success' : 'muted'}>
        {poster ? 'No ar' : 'Cortina fechada'}
      </Text>
      {poster ? (
        <Text variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
          {poster.title}
        </Text>
      ) : null}
    </Pressable>
  );
}
