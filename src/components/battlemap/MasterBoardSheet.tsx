import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Button, Divider, Icon, Input, SegmentedControl, Sheet, Text } from '@/components/ui';
import { useCampaignCharacters } from '@/hooks/useCampaigns';
import { useStageItems } from '@/hooks/useStage';
import { useReference } from '@/hooks/useReference';
import { formDeImagem, prepararImagemParaUpload } from '@/utils/imagem';
import { mensagemDoEnvio } from '@/utils/arquivo';
import { radius, spacing, useTheme } from '@/theme';
import type { BattleMapState } from '@/api/types';
import type { useBattleMapControls } from '@/hooks/useBattleMap';
import { nomeDaForma } from './geometry';
import { formatarPixels } from './alinhamento';

type Props = {
  visible: boolean;
  onClose: () => void;
  campaignId: number;
  battleMap: BattleMapState;
  controles: ReturnType<typeof useBattleMapControls>;
  /** Abre a tela de alinhar a grade à imagem de fundo. */
  onAlinhar: () => void;
};

type Aba = 'mapa' | 'pecas';

/**
 * O painel do mestre.
 *
 * Junta num lugar só o que se faz *entre* os lances: montar o mapa, trazer o
 * grupo, pôr os inimigos. Fica fora do tabuleiro porque durante a luta a tela
 * inteira é o mapa — abrir isto é um gesto deliberado, não algo em que se
 * esbarra ao arrastar uma peça.
 */
export function MasterBoardSheet({ visible, onClose, campaignId, battleMap, controles, onAlinhar }: Props) {
  const { colors } = useTheme();
  const [aba, setAba] = useState<Aba>('mapa');

  return (
    <Sheet visible={visible} onClose={onClose} title="Tabuleiro" subtitle="Controles do mestre">
      <SegmentedControl
        segments={[
          { value: 'mapa', label: 'Mapa' },
          { value: 'pecas', label: 'Peças', badge: battleMap.tokens?.length ?? 0 },
        ]}
        value={aba}
        onChange={setAba}
      />

      <View style={{ height: spacing.md }} />

      {aba === 'mapa' ? (
        <AbaDoMapa battleMap={battleMap} controles={controles} onAlinhar={onAlinhar} />
      ) : (
        <AbaDasPecas campaignId={campaignId} battleMap={battleMap} controles={controles} />
      )}
    </Sheet>
  );
}

/** As cores oferecidas para as linhas: as que se leem sobre mapa claro e escuro. */
const CORES_DA_GRADE: { valor: string | null; rotulo: string }[] = [
  { valor: null, rotulo: 'Padrão do tema' },
  { valor: '#000000', rotulo: 'Preto' },
  { valor: '#FFFFFF', rotulo: 'Branco' },
  { valor: '#E0B040', rotulo: 'Dourado' },
  { valor: '#D03030', rotulo: 'Vermelho' },
  { valor: '#3080E0', rotulo: 'Azul' },
  { valor: '#40B060', rotulo: 'Verde' },
  { valor: '#E040C0', rotulo: 'Magenta' },
];

const INTENSIDADES = [
  { value: '0.35', label: 'Suave' },
  { value: '0.6', label: 'Média' },
  { value: '1', label: 'Forte' },
];

/**
 * A cor das linhas do tabuleiro.
 *
 * Grava direto, sem passar pelo "Salvar o mapa": é uma escolha de olho, que se
 * faz olhando o mapa mudar, e vale para a mesa inteira — TV e jogadores veem a
 * mesma grade que o mestre.
 */
function CorDaGrade({
  battleMap,
  controles,
}: {
  battleMap: BattleMapState;
  controles: Props['controles'];
}) {
  const { colors } = useTheme();

  const cor = battleMap.grid?.color ?? null;
  const opacidade = battleMap.grid?.opacity ?? 0.6;

  // A intensidade gravada pode não ser uma das três; acende a mais próxima.
  const intensidade = INTENSIDADES.reduce((perto, opcao) =>
    Math.abs(Number(opcao.value) - opacidade) < Math.abs(Number(perto.value) - opacidade) ? opcao : perto
  ).value;

  const gravar = (grid_config: { color?: string | null; opacity?: number }) =>
    controles.salvarMapa.mutate({ name: battleMap.name ?? 'Tabuleiro', grid_config });

  return (
    <View>
      <Text variant="small" tone="muted">
        Linhas da grade
      </Text>
      <View style={{ height: spacing.xs }} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {CORES_DA_GRADE.map((opcao) => {
          const escolhida = opcao.valor === cor;

          return (
            <Pressable
              key={opcao.rotulo}
              onPress={() => gravar({ color: opcao.valor })}
              accessibilityRole="button"
              accessibilityLabel={`Linhas da grade: ${opcao.rotulo}`}
              accessibilityState={{ selected: escolhida }}
              style={{
                width: 34,
                height: 34,
                borderRadius: radius.sm,
                borderWidth: escolhida ? 3 : 1,
                borderColor: escolhida ? colors.primary : colors.border,
                backgroundColor: opcao.valor ?? colors.surfaceAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {opcao.valor === null && <Icon name="configuracoes" size={16} color={colors.textMuted} />}
            </Pressable>
          );
        })}
      </View>

      {cor !== null && (
        <>
          <View style={{ height: spacing.sm }} />
          <SegmentedControl
            segments={INTENSIDADES}
            value={intensidade}
            onChange={(valor) => gravar({ opacity: Number(valor) })}
          />
        </>
      )}
    </View>
  );
}

function AbaDoMapa({
  battleMap,
  controles,
  onAlinhar,
}: {
  battleMap: BattleMapState;
  controles: Props['controles'];
  onAlinhar: () => void;
}) {
  const { colors } = useTheme();

  const [nome, setNome] = useState(battleMap.name ?? 'Novo tabuleiro');
  const [largura, setLargura] = useState(String(battleMap.grid?.width ?? 20));
  const [altura, setAltura] = useState(String(battleMap.grid?.height ?? 15));
  const [erro, setErro] = useState<string | null>(null);
  const [erroFundo, setErroFundo] = useState<string | null>(null);

  /**
   * As caixas acompanham o tabuleiro quando ele muda por fora.
   *
   * Elas nasciam com o valor do primeiro render e ficavam paradas ali. Subir
   * uma imagem de fundo reencaixa a altura na proporção da imagem — e como o
   * botão que sobe a imagem está neste mesmo painel, o campo "Altura" ficava
   * mostrando o número velho. O toque seguinte em "Salvar o mapa" mandava esse
   * número velho de volta e desfazia o encaixe, deixando a grade do aplicativo
   * fora da grade desenhada no mapa. O mesmo valia para o que chega pelo
   * WebSocket com o painel aberto.
   */
  useEffect(() => {
    setLargura(String(battleMap.grid?.width ?? 20));
    setAltura(String(battleMap.grid?.height ?? 15));
  }, [battleMap.grid?.width, battleMap.grid?.height]);

  useEffect(() => {
    setNome(battleMap.name ?? 'Novo tabuleiro');
  }, [battleMap.name]);

  const salvar = () => {
    const l = Number(largura);
    const a = Number(altura);

    if (!Number.isFinite(l) || !Number.isFinite(a) || l < 5 || a < 5 || l > 400 || a > 400) {
      setErro('A grade vai de 5 a 400 quadrados em cada lado.');

      return;
    }

    setErro(null);
    controles.salvarMapa.mutate({
      name: nome.trim() || 'Tabuleiro',
      width_squares: Math.round(l),
      height_squares: Math.round(a),
      state: battleMap.state === 'ended' || battleMap.state === null ? 'preparing' : battleMap.state,
    });
  };

  /**
   * O erro do envio precisa aparecer aqui.
   *
   * Sem isto a falha morria calada: o botão parava de girar e o mapa continuava
   * o mesmo, sem uma linha dizendo por quê — e a causa costuma ser algo que só
   * o servidor sabe (o tamanho que ele aceita, o formato). Quem escolheu a
   * imagem ficava sem saber se tinha de tentar de novo ou trocar de arquivo.
   */
  const escolherFundo = async () => {
    try {
      const resultado = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });

      if (resultado.canceled || !resultado.assets[0]) return;

      setErroFundo(null);

      const imagem = await prepararImagemParaUpload(resultado.assets[0], 'mapa');

      controles.enviarFundo.mutate(await formDeImagem('image', imagem), {
        // A imagem nova chega esticada sobre a grade, e quase nunca é isso que
        // o desenho pede. Ir direto para o alinhamento poupa o mestre de
        // descobrir o desencontro já com o grupo em cima do mapa; "Cancelar"
        // ali mantém a imagem esticada.
        onSuccess: () => {
          setErroFundo(null);
          onAlinhar();
        },
        onError: (falha) => setErroFundo(mensagemDoEnvio(falha, 'Não foi possível enviar a imagem.')),
      });
    } catch (falha) {
      setErroFundo(mensagemDoEnvio(falha, 'Não foi possível enviar a imagem.'));
    }
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <Input label="Nome" value={nome} onChangeText={setNome} placeholder="Cripta de Tannah-Toh" />

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Input label="Largura" value={largura} onChangeText={setLargura} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <Input
            label="Altura"
            value={altura}
            onChangeText={setAltura}
            keyboardType="number-pad"
            error={erro ?? undefined}
          />
        </View>
      </View>

      <Text variant="caption" tone="muted">
        Em quadrados de 1,5 m. {largura || '?'} × {altura || '?'} quadrados ={' '}
        {(Number(largura) || 0) * 1.5} × {(Number(altura) || 0) * 1.5} m.
      </Text>

      <View style={{ height: spacing.md }} />

      {battleMap.background_url && (
        <Image
          source={{ uri: battleMap.background_url }}
          style={{ width: '100%', height: 120, borderRadius: radius.md }}
          contentFit="cover"
        />
      )}

      <View style={{ height: spacing.sm }} />

      <Button
        variant="secondary"
        onPress={escolherFundo}
        loading={controles.enviarFundo.isPending}
        label={battleMap.background_url ? 'Trocar a imagem de fundo' : 'Escolher imagem de fundo'}
      />

      {erroFundo && (
        <>
          <View style={{ height: spacing.xs }} />
          <Text variant="small" tone="danger">
            {erroFundo}
          </Text>
        </>
      )}

      {battleMap.background_url && (
        <>
          <View style={{ height: spacing.sm }} />
          <Button
            variant={battleMap.grid?.image ? 'secondary' : 'gold'}
            onPress={onAlinhar}
            label="Alinhar a grade à imagem"
          />
          <Text variant="caption" tone="muted" center style={{ marginTop: spacing.xxs }}>
            {battleMap.grid?.image
              ? `Alinhada: 1 quadrado = ${formatarPixels(battleMap.grid.image.square_width)} da imagem.`
              : 'A imagem está esticada sobre a grade. Alinhe para os corredores caírem nos quadrados.'}
          </Text>
        </>
      )}

      <View style={{ height: spacing.sm }} />

      <Button label="Salvar o mapa" onPress={salvar} loading={controles.salvarMapa.isPending} />

      <Divider />

      <CorDaGrade battleMap={battleMap} controles={controles} />

      <Divider />

      <Text variant="small" tone="muted">
        Estado do tabuleiro
      </Text>
      <View style={{ height: spacing.xs }} />
      <SegmentedControl
        segments={[
          { value: 'preparing', label: 'Preparando' },
          { value: 'active', label: 'Em combate' },
          { value: 'paused', label: 'Pausado' },
        ]}
        value={battleMap.state === 'ended' || !battleMap.state ? 'preparing' : battleMap.state}
        onChange={(estado) =>
          controles.salvarMapa.mutate({
            name: battleMap.name ?? 'Tabuleiro',
            state: estado as 'preparing' | 'active' | 'paused',
          })
        }
      />

      <Divider />

      {battleMap.fog_regions.length > 0 && (
        <>
          <Button
            variant="secondary"
            label={`Revelar tudo (${battleMap.fog_regions.length} área${battleMap.fog_regions.length > 1 ? 's' : ''} coberta${battleMap.fog_regions.length > 1 ? 's' : ''})`}
            onPress={() => controles.salvarNevoa.mutate([])}
            loading={controles.salvarNevoa.isPending}
          />
          <View style={{ height: spacing.sm }} />
        </>
      )}

      {battleMap.area_effects.length > 0 && (
        <>
          <Text variant="small" tone="muted">
            Áreas marcadas
          </Text>
          <View style={{ height: spacing.xs }} />
          {battleMap.area_effects.map((efeito) => (
            <Pressable
              key={efeito.id}
              onPress={() => controles.removerArea.mutate(efeito.id)}
              style={[styles.linha, { borderColor: colors.border }]}
            >
              <Text variant="small" style={{ flex: 1 }}>
                {efeito.label ?? nomeDaForma(efeito.shape)} — {efeito.x}, {efeito.y}
              </Text>
              <Icon name="excluir" size={16} color={colors.danger} />
            </Pressable>
          ))}
          <View style={{ height: spacing.sm }} />
        </>
      )}

      <Button
        variant="secondary"
        label="Guardar o tabuleiro"
        onPress={() => controles.guardarTabuleiro.mutate()}
        loading={controles.guardarTabuleiro.isPending}
      />
      <Text variant="caption" tone="muted" center style={{ marginTop: spacing.xxs }}>
        O mapa fica salvo; só sai da tela da mesa.
      </Text>
    </ScrollView>
  );
}

function AbaDasPecas({
  campaignId,
  battleMap,
  controles,
}: {
  campaignId: number;
  battleMap: BattleMapState;
  controles: Props['controles'];
}) {
  const { colors } = useTheme();
  const acervo = useStageItems(campaignId, { kind: 'npc' });
  const fichas = useCampaignCharacters(campaignId);

  const jaNoMapa = new Set(
    battleMap.tokens.filter((t) => t.entity_type === 'stage_item').map((t) => t.entity_id)
  );

  const fichasNoMapa = new Set(
    battleMap.tokens.filter((t) => t.entity_type === 'player_character').map((t) => t.entity_id)
  );

  const foraDoMapa = fichas.data?.filter((ficha) => !fichasNoMapa.has(ficha.id)) ?? [];

  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      <Button
        label="Trazer o grupo para o mapa"
        onPress={() => controles.adicionarGrupo.mutate()}
        loading={controles.adicionarGrupo.isPending}
        disabled={foraDoMapa.length === 0}
      />
      <Text variant="caption" tone="muted" center style={{ marginTop: spacing.xxs }}>
        {foraDoMapa.length === 0
          ? 'Todas as fichas da mesa já estão no tabuleiro.'
          : `Põe de uma vez as ${foraDoMapa.length} ficha${foraDoMapa.length > 1 ? 's' : ''} que faltam.`}
      </Text>

      <Divider />

      {/*
        As fichas, uma a uma.

        O botão acima traz o grupo inteiro, e é o gesto de começar um combate.
        Este é o outro caso, que era o que faltava: o ladino que chega à sala
        depois dos outros, o personagem que voltou do subterrâneo, a ficha que
        o mestre tirou do mapa e quer devolver. Trazer o grupo de novo não
        resolvia — quem já está no tabuleiro é ignorado, e então nada acontece.
      */}
      <Text variant="small" tone="muted">
        Fichas da mesa
      </Text>
      <View style={{ height: spacing.xs }} />

      {fichas.data?.length ? (
        fichas.data.map((ficha) => {
          const noMapa = fichasNoMapa.has(ficha.id);

          return (
            <Pressable
              key={ficha.id}
              disabled={noMapa}
              onPress={() =>
                controles.adicionarToken.mutate({
                  entity_type: 'player_character',
                  entity_id: ficha.id,
                  position_x: 0,
                  position_y: 0,
                  size: 1,
                })
              }
              accessibilityRole="button"
              accessibilityLabel={
                noMapa ? `${ficha.name} já está no tabuleiro` : `Pôr ${ficha.name} no tabuleiro`
              }
              style={[styles.linha, { borderColor: colors.border, opacity: noMapa ? 0.5 : 1 }]}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: radius.sm,
                  overflow: 'hidden',
                  backgroundColor: colors.surfaceAlt,
                }}
              >
                {ficha.avatar_url ? (
                  <Image
                    source={{ uri: ficha.avatar_url }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                  />
                ) : null}
              </View>

              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="small" numberOfLines={1}>
                  {ficha.name}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {ficha.class_label ? `${ficha.class_label} · ` : ''}
                  {ficha.hp.current}/{ficha.hp.max} PV
                  {ficha.mp.max > 0 ? ` · ${ficha.mp.current}/${ficha.mp.max} PM` : ''}
                </Text>
              </View>

              {noMapa ? (
                <Text variant="caption" tone="muted">
                  no mapa
                </Text>
              ) : (
                <Icon name="adicionarCirculo" size={18} color={colors.primary} />
              )}
            </Pressable>
          );
        })
      ) : (
        <Text variant="caption" tone="muted">
          {fichas.isLoading
            ? 'Lendo as fichas da mesa…'
            : 'Nenhuma ficha vinculada a esta campanha ainda.'}
        </Text>
      )}

      <Divider />

      <Text variant="small" tone="muted">
        Do acervo
      </Text>
      <View style={{ height: spacing.xs }} />

      {acervo.data?.length ? (
        acervo.data.map((peca) => (
          <Pressable
            key={peca.id}
            onPress={() =>
              controles.adicionarToken.mutate({
                entity_type: 'stage_item',
                entity_id: peca.id,
                position_x: 0,
                position_y: 0,
                size: 1,
              })
            }
            style={[styles.linha, { borderColor: colors.border }]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="small" numberOfLines={1}>
                {peca.title}
              </Text>
              {peca.subtitle && (
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {peca.subtitle}
                </Text>
              )}
            </View>
            {jaNoMapa.has(peca.id) && (
              <Text variant="caption" tone="muted">
                no mapa
              </Text>
            )}
            <Icon name="adicionarCirculo" size={18} color={colors.primary} />
          </Pressable>
        ))
      ) : (
        <Text variant="caption" tone="muted">
          {acervo.isLoading
            ? 'Abrindo o acervo…'
            : 'Nenhum NPC no acervo desta campanha. Cadastre um em Acervo para trazê-lo ao mapa.'}
        </Text>
      )}

      <Divider />

      <Button
        variant="secondary"
        label="Marcador sem ficha"
        onPress={() =>
          controles.adicionarToken.mutate({
            entity_type: 'generic',
            position_x: 0,
            position_y: 0,
            label: 'Marcador',
            size: 1,
          })
        }
        loading={controles.adicionarToken.isPending}
      />
      <Text variant="caption" tone="muted" center style={{ marginTop: spacing.xxs }}>
        Para o que não tem ficha: um barril, uma armadilha, o corpo caído.
      </Text>

      <ObjetosDeCenario controles={controles} />
    </ScrollView>
  );
}

/**
 * Objetos prontos para sinalizar o mapa: um toque põe a peça no primeiro
 * quadrado livre, e dali o mestre a arrasta para onde quiser.
 */
function ObjetosDeCenario({ controles }: { controles: Props['controles'] }) {
  const { colors } = useTheme();
  const objetos = useReference().data?.map_props ?? [];
  const [busca, setBusca] = useState('');

  if (objetos.length === 0) return null;

  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const visiveis = termo
    ? objetos.filter((o) => o.name.toLocaleLowerCase('pt-BR').includes(termo))
    : objetos;
  const grupos = [...new Set(visiveis.map((o) => o.group))];

  return (
    <View style={{ marginTop: spacing.lg, gap: spacing.sm }}>
      <Divider />
      <Text variant="caption" tone="secondary" uppercase>
        Objetos do cenário
      </Text>
      <Input placeholder="Buscar (baú, porta, fogueira…)" value={busca} onChangeText={setBusca} />
      {grupos.map((grupo) => (
        <View key={grupo} style={{ gap: spacing.xs }}>
          <Text variant="caption" tone="muted">
            {grupo}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {visiveis
              .filter((o) => o.group === grupo)
              .map((o) => (
                <Pressable
                  key={o.key}
                  accessibilityLabel={`Pôr ${o.name} no mapa`}
                  disabled={controles.adicionarToken.isPending}
                  onPress={() =>
                    controles.adicionarToken.mutate({
                      entity_type: 'prop',
                      prop_key: o.key,
                      position_x: 0,
                      position_y: 0,
                    })
                  }
                  style={({ pressed }) => ({
                    width: 72,
                    alignItems: 'center',
                    padding: spacing.xs,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: pressed ? colors.surfaceHover : colors.surface,
                  })}
                >
                  <Image source={{ uri: o.image_url }} style={{ width: 40, height: 40 }} contentFit="contain" />
                  <Text variant="caption" numberOfLines={1}>
                    {o.name}
                  </Text>
                </Pressable>
              ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
