import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { charactersApi } from '@/api';
import type { DashboardCharacter, MasterDashboard, ReferenceCondition } from '@/api/types';
import { Button, Card, Chip, EmptyState, HelpNote, Icon, Input, Loading, Sheet, Text } from '@/components/ui';
import { ResponsiveGrid } from '@/components/layout';
import { CombatBuffPanel } from '@/components/combat/CombatBuffPanel';
import { campaignKeys } from '@/hooks/useCampaigns';
import { characterKeys } from '@/hooks/useCharacters';
import { useReference } from '@/hooks/useReference';
import { radius, spacing, stroke, useTheme, vitalColors } from '@/theme';
import { contemTermo, normalizar } from '@/utils/texto';

/** O que as linhas de temporários sabem escrever. */
type CampoTemporario = 'temp_hp' | 'temp_mp';

/**
 * A mesa inteira numa tela: condições, efeitos e pontos temporários.
 *
 * Existe porque o trabalho do mestre nessa hora é horizontal — "todo mundo
 * fica Abalado", "a Bênção acaba agora", "o descanso deu 9 PV temporários a
 * cada um" — e até aqui cada um desses gestos custava abrir a ficha de um
 * jogador, voltar, abrir a do seguinte. O painel da mesa já mostrava tudo
 * isso; o que faltava era poder mexer sem sair dele.
 *
 * Três coisas moram juntas de propósito:
 *  - o que vale para todos (efeito em grupo, temporários em grupo) fica no
 *    alto, fechado, porque é formulário e não se usa a cada minuto;
 *  - cada personagem tem a mesma linha, na mesma ordem, para o olho do mestre
 *    não ter de procurar: condições, depois temporários;
 *  - a folha de condições é uma só para a página inteira, e não uma por card
 *    — com sete personagens seriam sete listas de 35 condições montadas à toa.
 *
 * Os números chegam do `dashboard`, que o WebSocket já mantém em dia (ver
 * useCampaignChannel): aplicar algo aqui aparece no card do jogador, no palco
 * e na ficha dele sem ninguém recarregar nada.
 */
export function ConditionsControlPanel({
  campaignId,
  dashboard,
  editavel,
}: {
  campaignId: number;
  dashboard: MasterDashboard | undefined;
  editavel: boolean;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const reference = useReference();

  const [efeitosAbertos, setEfeitosAbertos] = useState(false);
  const [temporariosAbertos, setTemporariosAbertos] = useState(false);

  /** De quem é a folha de condições aberta agora. */
  const [alvo, setAlvo] = useState<DashboardCharacter | null>(null);
  const [busca, setBusca] = useState('');

  const personagens = dashboard?.characters ?? [];

  // O WebSocket já corrige o painel sozinho; estas invalidações são a rede de
  // baixo, para a tela continuar certa com o Reverb fora do ar.
  const invalidarMesa = () => {
    void queryClient.invalidateQueries({ queryKey: campaignKeys.dashboard(campaignId) });
    void queryClient.invalidateQueries({ queryKey: characterKeys.all });
  };

  const invalidarFicha = (characterId: number) => {
    void queryClient.invalidateQueries({ queryKey: characterKeys.detail(characterId) });
    void queryClient.invalidateQueries({ queryKey: characterKeys.conditions(characterId) });
  };

  const invalidar = (characterId: number) => {
    invalidarMesa();
    invalidarFicha(characterId);
  };

  const aplicarCondicao = useMutation({
    mutationFn: ({ characterId, conditionId }: { characterId: number; conditionId: number }) =>
      charactersApi.addCondition(characterId, { condition_id: conditionId }),
    onSuccess: (_resultado, variaveis) => invalidar(variaveis.characterId),
  });

  // Pela linha, e não pela condição do catálogo: é o único jeito de tirar o
  // efeito inventado na mesa, que nasce sem condição.
  const removerEfeito = useMutation({
    mutationFn: ({ characterId, entryId }: { characterId: number; entryId: number }) =>
      charactersApi.removeConditionEntry(characterId, entryId),
    onSuccess: (_resultado, variaveis) => invalidar(variaveis.characterId),
  });

  const limparCena = useMutation({
    mutationFn: (characterId: number) => charactersApi.clearConditions(characterId),
    onSuccess: (_resultado, characterId) => invalidar(characterId),
  });

  const ajustarTemporario = useMutation({
    mutationFn: ({
      characterId,
      campo,
      delta,
    }: {
      characterId: number;
      campo: CampoTemporario;
      delta: number;
    }) => charactersApi.updateVitals(characterId, { deltas: { [campo]: delta } }),
    onSuccess: (_resultado, variaveis) => invalidar(variaveis.characterId),
  });

  const definirTemporario = useMutation({
    mutationFn: ({
      characterId,
      campo,
      valor,
    }: {
      characterId: number;
      campo: CampoTemporario;
      valor: number;
    }) => charactersApi.updateVitals(characterId, { absolutes: { [campo]: valor } }),
    onSuccess: (_resultado, variaveis) => invalidar(variaveis.characterId),
  });

  /**
   * Temporários na mesa inteira.
   *
   * Uma chamada por ficha, e não uma rota de lote: cada uma passa pela
   * política da ficha e dispara o evento de tempo real daquele personagem,
   * que é o que faz o número aparecer no card do jogador. `allSettled` porque
   * uma ficha barrada não deve impedir as outras — o resultado diz em quantas
   * pegou.
   */
  const temporariosEmGrupo = useMutation({
    mutationFn: async ({ pv, pm }: { pv: number | null; pm: number | null }) => {
      const absolutes: Record<string, number> = {};
      if (pv !== null) absolutes.temp_hp = pv;
      if (pm !== null) absolutes.temp_mp = pm;

      const respostas = await Promise.allSettled(
        personagens.map((personagem) => charactersApi.updateVitals(personagem.id, { absolutes }))
      );

      return {
        total: respostas.length,
        ok: respostas.filter((r) => r.status === 'fulfilled').length,
      };
    },
    onSuccess: () => {
      // A mesa inteira muda de uma vez: um só pedido de atualização do painel,
      // e não um por ficha.
      invalidarMesa();
      for (const personagem of personagens) invalidarFicha(personagem.id);
    },
  });

  const catalogo = reference.data?.conditions ?? [];

  const filtradas = useMemo(() => {
    const termo = normalizar(busca.trim());

    return termo ? catalogo.filter((c) => contemTermo(c.name, termo)) : catalogo;
  }, [catalogo, busca]);

  // Um lugar só para o erro de qualquer gesto da página: eles são todos a
  // mesma coisa para quem olha ("não deu"), e espalhar a mensagem por card
  // faria o mestre procurar qual linha falhou.
  const erro = [aplicarCondicao, removerEfeito, limparCena, ajustarTemporario, definirTemporario].find(
    (mutacao) => mutacao.isError
  )?.error as Error | undefined;

  const totalDeEfeitos = personagens.reduce((soma, p) => soma + p.conditions.length, 0);
  const comTemporarios = personagens.filter((p) => p.hp.temp > 0 || p.mp.temp > 0).length;

  const abrirFolha = (personagem: DashboardCharacter) => {
    setAlvo(personagem);
    setBusca('');
  };

  // A folha mostra o estado de quem ela está editando, e não o do clique: as
  // condições mudam embaixo dela enquanto o mestre aplica uma atrás da outra.
  const alvoAtual = alvo ? (personagens.find((p) => p.id === alvo.id) ?? alvo) : null;
  const ativasNoAlvo = new Set((alvoAtual?.conditions ?? []).map((c) => c.key));

  if (personagens.length === 0) {
    return (
      <EmptyState
        icon="jogadores"
        title="Nenhum personagem na mesa"
        description="Os personagens aparecem aqui quando os jogadores os vincularem a esta campanha."
      />
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      <Card
        title="Condições e efeitos da mesa"
        subtitle={`${personagens.length} personagens · ${totalDeEfeitos} efeito(s) ativo(s) · ${comTemporarios} com pontos temporários`}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Button
            label={efeitosAbertos ? 'Fechar efeitos em grupo' : 'Efeitos em grupo'}
            variant="secondary"
            size="sm"
            icon={
              <Icon
                name={efeitosAbertos ? 'remover' : 'poderes'}
                size={14}
                color={efeitosAbertos ? colors.textMuted : colors.accentInk}
              />
            }
            onPress={() => setEfeitosAbertos((atual) => !atual)}
          />
          <Button
            label={temporariosAbertos ? 'Fechar temporários' : 'Temporários em grupo'}
            variant="secondary"
            size="sm"
            icon={
              <Icon
                name={temporariosAbertos ? 'remover' : 'vida'}
                size={14}
                color={temporariosAbertos ? colors.textMuted : colors.accentInk}
              />
            }
            onPress={() => setTemporariosAbertos((atual) => !atual)}
          />
        </View>

        {erro ? (
          <Text variant="small" tone="danger">
            Não deu: {erro.message}
          </Text>
        ) : null}

        {editavel ? null : (
          <HelpNote>
            Você está vendo os efeitos da mesa, mas não pode alterá-los: ligue "mestre altera PV dos
            jogadores" nas configurações da campanha para mexer nas fichas alheias.
          </HelpNote>
        )}
      </Card>

      {temporariosAbertos && editavel ? (
        <TemporariosEmGrupo
          quantidade={personagens.length}
          pendente={temporariosEmGrupo.isPending}
          resultado={temporariosEmGrupo.data ?? null}
          erro={temporariosEmGrupo.error as Error | null}
          onAplicar={(pv, pm) => temporariosEmGrupo.mutate({ pv, pm })}
        />
      ) : null}

      {/* O painel de efeitos em grupo é o mesmo do combate: aplica condição do
          livro ou efeito inventado, em todos ou só nos escolhidos. */}
      {efeitosAbertos ? <CombatBuffPanel campaignId={campaignId} /> : null}

      <ResponsiveGrid columns={{ phone: 1, tablet: 1, desktop: 2 }}>
        {personagens.map((personagem) => (
          <CardDoPersonagem
            key={personagem.id}
            personagem={personagem}
            editavel={editavel}
            onAdicionarCondicao={() => abrirFolha(personagem)}
            onRemoverEfeito={(entryId) => removerEfeito.mutate({ characterId: personagem.id, entryId })}
            onLimparCena={() => limparCena.mutate(personagem.id)}
            onAjustarTemporario={(campo, delta) =>
              ajustarTemporario.mutate({ characterId: personagem.id, campo, delta })
            }
            onDefinirTemporario={(campo, valor) =>
              definirTemporario.mutate({ characterId: personagem.id, campo, valor })
            }
          />
        ))}
      </ResponsiveGrid>

      <Sheet
        visible={alvoAtual !== null}
        onClose={() => setAlvo(null)}
        title={alvoAtual ? `Condição em ${alvoAtual.name}` : ''}
        subtitle="As 35 condições do livro"
      >
        <Input placeholder="Buscar condição..." value={busca} onChangeText={setBusca} autoCorrect={false} />

        {reference.isLoading ? (
          <Loading inline label="Carregando condições…" />
        ) : (
          <ScrollView style={{ maxHeight: 420 }} keyboardShouldPersistTaps="handled">
            {filtradas.map((condicao: ReferenceCondition) => {
              const jaAtiva = ativasNoAlvo.has(condicao.key);

              return (
                <Pressable
                  key={condicao.id}
                  onPress={() => {
                    if (alvoAtual) {
                      aplicarCondicao.mutate({ characterId: alvoAtual.id, conditionId: condicao.id });
                    }
                  }}
                  style={({ pressed }) => ({
                    paddingVertical: spacing.md,
                    paddingHorizontal: spacing.md,
                    borderRadius: radius.md,
                    backgroundColor: pressed ? colors.surfaceHover : 'transparent',
                    opacity: jaAtiva ? 0.5 : 1,
                    gap: 2,
                  })}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <Text variant="bodyStrong" style={{ flex: 1 }}>
                      {condicao.name}
                    </Text>
                    {jaAtiva ? <Chip label="ativa" compact tone="warning" /> : null}
                  </View>
                  <Text variant="small" tone="muted" numberOfLines={2}>
                    {condicao.description}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* A folha fica aberta depois de aplicar: na mesa raramente é uma
            condição só, e reabrir a cada uma custava dois toques por efeito. */}
        <Text variant="small" tone="muted">
          A folha continua aberta — aplique quantas precisar e feche no fim.
        </Text>
      </Sheet>
    </View>
  );
}

/**
 * Um personagem: o que ele tem agora e os dois gestos do mestre.
 *
 * O card repete a estrutura do `CharacterStatusCard` do painel ao lado (foto,
 * nome, PV/PM) para a tela não parecer outra mesa — o que muda é que aqui os
 * números têm botões.
 */
function CardDoPersonagem({
  personagem,
  editavel,
  onAdicionarCondicao,
  onRemoverEfeito,
  onLimparCena,
  onAjustarTemporario,
  onDefinirTemporario,
}: {
  personagem: DashboardCharacter;
  editavel: boolean;
  onAdicionarCondicao: () => void;
  onRemoverEfeito: (entryId: number) => void;
  onLimparCena: () => void;
  onAjustarTemporario: (campo: CampoTemporario, delta: number) => void;
  onDefinirTemporario: (campo: CampoTemporario, valor: number) => void;
}) {
  const { colors } = useTheme();
  const vitais = vitalColors(colors);

  const caido = personagem.status.is_down;

  return (
    <Card>
      <View style={{ gap: spacing.md }}>
        {/* Cabeçalho: quem é, e como está */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {personagem.avatar_url ? (
            <Image
              source={{ uri: personagem.avatar_url }}
              style={{ width: 36, height: 36, borderRadius: radius.sm }}
              contentFit="cover"
              accessibilityLabel={personagem.name}
            />
          ) : (
            <Icon name="personagens" size={28} color={colors.textSubtle} />
          )}

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {personagem.name}
            </Text>
            <Text variant="small" tone="muted" numberOfLines={1}>
              {personagem.player.nickname ?? personagem.player.name ?? 'sem jogador'} · {personagem.class_label}
            </Text>
          </View>

          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="small" tone={caido ? 'danger' : 'secondary'}>
              {personagem.hp.current}/{personagem.hp.max} PV
              {personagem.hp.temp > 0 ? ` +${personagem.hp.temp}` : ''}
            </Text>
            <Text variant="small" tone="muted">
              {personagem.mp.current}/{personagem.mp.max} PM
              {personagem.mp.temp > 0 ? ` +${personagem.mp.temp}` : ''}
            </Text>
          </View>
        </View>

        {/* Condições e efeitos */}
        <View style={{ gap: spacing.sm }}>
          <Text variant="caption" tone="secondary" uppercase>
            Condições e efeitos
          </Text>

          {personagem.conditions.length === 0 ? (
            <Text variant="small" tone="muted">
              Nada ativo.
            </Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {personagem.conditions.map((condicao) => (
                <Chip
                  key={condicao.id}
                  label={condicao.duration_note ? `${condicao.name} · ${condicao.duration_note}` : condicao.name}
                  tone={
                    condicao.is_buff && condicao.is_custom
                      ? 'success'
                      : condicao.is_incapacitating
                        ? 'danger'
                        : condicao.severity >= 3
                          ? 'warning'
                          : 'neutral'
                  }
                  // Pela linha, então o efeito inventado na mesa também sai.
                  onRemove={editavel ? () => onRemoverEfeito(condicao.id) : undefined}
                />
              ))}
            </View>
          )}

          {editavel ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                label="Condição"
                variant="secondary"
                size="sm"
                icon={<Icon name="adicionar" size={14} color={colors.accentInk} />}
                onPress={onAdicionarCondicao}
                style={{ flex: 1 }}
              />
              {personagem.conditions.length > 0 ? (
                <Button label="Fim de cena" variant="ghost" size="sm" onPress={onLimparCena} />
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Pontos temporários */}
        {editavel ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="caption" tone="secondary" uppercase>
              Pontos temporários
            </Text>

            <LinhaTemporario
              rotulo="Vida"
              icone="vida"
              cor={vitais.hp}
              valor={personagem.hp.temp}
              onAjustar={(delta) => onAjustarTemporario('temp_hp', delta)}
              onDefinir={(valor) => onDefinirTemporario('temp_hp', valor)}
            />

            <LinhaTemporario
              rotulo="Mana"
              icone="mana"
              cor={vitais.mp}
              valor={personagem.mp.temp}
              onAjustar={(delta) => onAjustarTemporario('temp_mp', delta)}
              onDefinir={(valor) => onDefinirTemporario('temp_mp', valor)}
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}

/**
 * Uma linha de temporários: quanto tem, −1/+1, um número exato e o zero.
 *
 * O campo é de envio, e não espelho do valor: a mesa inteira pode estar
 * mexendo nos mesmos números pelo WebSocket, e um input que tentasse refletir
 * o estado brigaria com o que o mestre está digitando.
 */
function LinhaTemporario({
  rotulo,
  icone,
  cor,
  valor,
  onAjustar,
  onDefinir,
}: {
  rotulo: string;
  icone: 'vida' | 'mana';
  cor: string;
  valor: number;
  onAjustar: (delta: number) => void;
  onDefinir: (valor: number) => void;
}) {
  const { colors } = useTheme();
  const [texto, setTexto] = useState('');

  const enviar = () => {
    const numero = Number.parseInt(texto, 10);
    if (Number.isFinite(numero) && numero >= 0) {
      onDefinir(numero);
      setTexto('');
    }
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <Icon name={icone} size={16} color={cor} />
      <Text variant="small" tone="secondary" style={{ width: 46 }}>
        {rotulo}
      </Text>

      <Text variant="numeric" style={{ width: 38, textAlign: 'center', color: valor > 0 ? cor : colors.textSubtle }}>
        {valor > 0 ? `+${valor}` : '—'}
      </Text>

      <BotaoMinimo rotulo="−" onPress={() => onAjustar(-1)} />
      <BotaoMinimo rotulo="+" onPress={() => onAjustar(1)} />

      <View
        style={{
          flex: 1,
          minWidth: 64,
          height: 34,
          borderRadius: radius.none,
          borderBottomWidth: stroke.seal,
          borderBottomColor: colors.border,
          justifyContent: 'center',
          paddingHorizontal: spacing.sm,
        }}
      >
        <TextInput
          value={texto}
          onChangeText={(valorDigitado) => setTexto(valorDigitado.replace(/[^0-9]/g, ''))}
          onSubmitEditing={enviar}
          onBlur={enviar}
          keyboardType="number-pad"
          returnKeyType="done"
          placeholder="definir"
          placeholderTextColor={colors.textSubtle}
          accessibilityLabel={`Definir ${rotulo.toLowerCase()} temporária`}
          style={{ color: colors.text, fontSize: 13, outlineStyle: 'none' } as never}
        />
      </View>

      <BotaoMinimo rotulo="0" onPress={() => onDefinir(0)} />
    </View>
  );
}

function BotaoMinimo({ rotulo, onPress }: { rotulo: string; onPress: () => void }) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.sm,
        borderWidth: stroke.hairline,
        borderColor: colors.border,
        backgroundColor: pressed ? colors.surfaceHover : colors.surfaceAlt,
      })}
    >
      <Text variant="smallStrong" tone="secondary">
        {rotulo}
      </Text>
    </Pressable>
  );
}

/**
 * Temporários na mesa inteira — o caso do descanso e da bênção coletiva.
 *
 * Os dois campos são independentes: em branco quer dizer "não mexe nisso", e
 * não "zera". Zerar é explícito, no botão ao lado, porque apagar os
 * temporários de todo mundo por engano é caro de desfazer.
 */
function TemporariosEmGrupo({
  quantidade,
  pendente,
  resultado,
  erro,
  onAplicar,
}: {
  quantidade: number;
  pendente: boolean;
  resultado: { total: number; ok: number } | null;
  erro: Error | null;
  onAplicar: (pv: number | null, pm: number | null) => void;
}) {
  const [pv, setPv] = useState('');
  const [pm, setPm] = useState('');

  const numero = (texto: string) => {
    const valor = Number.parseInt(texto, 10);

    return Number.isFinite(valor) && valor >= 0 ? valor : null;
  };

  const temAlgo = numero(pv) !== null || numero(pm) !== null;

  return (
    <Card title="Pontos temporários em grupo" subtitle={`Vale para os ${quantidade} personagens da mesa`}>
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text variant="caption" tone="secondary">
              Vida temporária
            </Text>
            <Input placeholder="—" keyboardType="number-pad" value={pv} onChangeText={setPv} />
          </View>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text variant="caption" tone="secondary">
              Mana temporária
            </Text>
            <Input placeholder="—" keyboardType="number-pad" value={pm} onChangeText={setPm} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            label="Aplicar em todos"
            disabled={!temAlgo}
            loading={pendente}
            onPress={() => {
              onAplicar(numero(pv), numero(pm));
              setPv('');
              setPm('');
            }}
            style={{ flex: 1 }}
          />
          <Button
            label="Zerar todos"
            variant="ghost"
            onPress={() => {
              onAplicar(0, 0);
              setPv('');
              setPm('');
            }}
          />
        </View>

        <Text variant="small" tone="muted">
          Campo em branco não mexe naquele valor. O descanso noturno zera os temporários sozinho (p. 106).
        </Text>

        {erro ? (
          <Text variant="small" tone="danger">
            Erro ao aplicar: {erro.message}
          </Text>
        ) : null}

        {resultado ? (
          <Text variant="small" tone={resultado.ok === resultado.total ? 'success' : 'danger'}>
            Aplicado em {resultado.ok} de {resultado.total} personagem(ns).
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
