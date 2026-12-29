import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { campaignsApi } from '@/api';
import type { CampaignNote, NoteAttachment, NoteCategory } from '@/api/types';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  Loading,
  Screen,
  SegmentedControl,
  Select,
  Sheet,
  Text,
} from '@/components/ui';
import { CampaignChrome, PageHeader } from '@/components/layout';
import { NoteReader } from '@/components/campaign/NoteReader';
import {
  AttachmentStrip,
  NoteAttachments,
  buildAttachmentForm,
  type PendingAttachment,
} from '@/components/files';
import { campaignKeys, useCampaign, useCampaignNoteMutations, useCampaignNotes } from '@/hooks/useCampaigns';
import { useCampaignChannel } from '@/realtime/useCampaignChannel';
import { NOTE_CATEGORY_LABELS } from '@/rules';
import { radius, spacing, useTheme } from '@/theme';

const CATEGORIES = Object.entries(NOTE_CATEGORY_LABELS) as [NoteCategory, string][];

/**
 * Anotações compartilhadas da campanha (briefing §18).
 *
 * Todos os membros veem as mesmas notas; o mestre pode marcar uma como privada.
 * Mudanças feitas por outros aparecem sozinhas, pelo canal da campanha.
 */
/**
 * A rota só embrulha a tela na casca da campanha, que no estilo padrão e no
 * celular devolve o conteúdo intacto (ver `CampaignChrome`).
 */
export default function CampaignNotesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <CampaignChrome campaignId={Number(id)} ativa="anotacoes">
      <CampaignNotesConteudo />
    </CampaignChrome>
  );
}

function CampaignNotesConteudo() {
  const { colors } = useTheme();

  const params = useLocalSearchParams<{ id: string }>();
  const campaignId = Number(params.id);

  const campaign = useCampaign(campaignId);
  const [category, setCategory] = useState<string>('todas');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CampaignNote | null>(null);
  const [lendo, setLendo] = useState<CampaignNote | null>(null);

  const notes = useCampaignNotes(campaignId, {
    q: query || undefined,
    category: category === 'todas' ? undefined : (category as NoteCategory),
  });

  const { remove, reveal } = useCampaignNoteMutations(campaignId);

  const isMaster = campaign.data?.is_master ?? false;
  // Visitante de mesa pública lê as anotações, mas não escreve nelas nem
  // assina o canal da sessão — o servidor recusaria os dois.
  const isMember = campaign.data?.is_member ?? false;

  // Notas criadas ou editadas por outros membros chegam sem recarregar a tela.
  useCampaignChannel(campaignId, isMember);

  return (
    <Screen>
      <PageHeader
        title="Anotações da campanha"
        subtitle={campaign.data?.name}
        back
        actions={
          isMember ? (
            <Button
              label="Nova anotação"
              size="sm"
              onPress={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            />
          ) : undefined
        }
      />

      <Input placeholder="Buscar…" value={query} onChangeText={setQuery} autoCorrect={false} />

      <SegmentedControl
        scrollable
        value={category}
        onChange={setCategory}
        segments={[
          { value: 'todas', label: 'Todas' },
          ...CATEGORIES.map(([value, label]) => ({ value, label })),
        ]}
      />

      {notes.isLoading ? (
        <Loading inline label="Carregando anotações…" />
      ) : (notes.data?.data ?? []).length === 0 ? (
        <EmptyState
          icon="anotacoes"
          title="Nenhuma anotação"
          description={
            isMember
              ? 'Registre NPCs, lugares, missões e pistas para toda a mesa consultar.'
              : 'Esta mesa ainda não publicou anotações. Participe da campanha para escrever nela.'
          }
          actionLabel={isMember ? 'Criar a primeira' : undefined}
          onAction={
            isMember
              ? () => {
                  setEditing(null);
                  setFormOpen(true);
                }
              : undefined
          }
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {(notes.data?.data ?? []).map((note) => (
            <Pressable
              key={note.id}
              onPress={() => {
                // Ler não é editar: o jogador abre a anotação do mestre em
                // modo leitura em vez de esbarrar num toque que não faz nada.
                if (!note.can_edit) {
                  setLendo(note);

                  return;
                }

                setEditing(note);
                setFormOpen(true);
              }}
              style={({ pressed }) => ({
                backgroundColor: pressed ? colors.surfaceHover : colors.surface,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: note.visibility === 'master_only' ? colors.accentInk : colors.border,
                padding: spacing.lg,
                gap: spacing.xs,
              })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                  {note.title}
                </Text>
                <Chip label={note.category_label} compact />
                {note.visibility === 'master_only' ? <Chip label="Mestre" compact tone="gold" /> : null}
                {!note.body_revealed ? <Chip label="Não revelado" compact tone="arcane" /> : null}
              </View>

              {note.attachments && note.attachments.length > 0 ? (
                <AttachmentStrip attachments={note.attachments} />
              ) : null}

              {note.body ? (
                <Text variant="small" tone="secondary" numberOfLines={3}>
                  {note.body}
                </Text>
              ) : note.body_hidden ? (
                /* O nome e o retrato ficam acima, à vista: o que este aviso
                   substitui é só o que a mesa ainda não descobriu sobre a
                   pessoa. */
                <Text variant="small" tone="muted" style={{ fontStyle: 'italic' }}>
                  O mestre ainda não revelou a descrição.
                </Text>
              ) : null}

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="caption" tone="muted">
                  {note.author?.name ?? '—'} · {formatDate(note.updated_at)}
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  {/* Só aparece onde há texto a liberar — numa anotação sem
                      corpo o botão não teria o que revelar. */}
                  {isMaster && (note.body || note.body_hidden) ? (
                    <Pressable
                      onPress={() => reveal.mutate({ id: note.id, revealed: !note.body_revealed })}
                      hitSlop={8}
                      accessibilityLabel={
                        note.body_revealed
                          ? 'Ocultar a descrição da mesa'
                          : 'Revelar a descrição para a mesa'
                      }
                    >
                      <Text variant="small" tone={note.body_revealed ? 'muted' : 'arcane'}>
                        {note.body_revealed ? 'ocultar descrição' : 'revelar descrição'}
                      </Text>
                    </Pressable>
                  ) : null}

                  {note.can_edit ? (
                    <Pressable
                      onPress={() => remove.mutate(note.id)}
                      hitSlop={8}
                      accessibilityLabel="Excluir anotação"
                    >
                      <Text variant="small" tone="muted">
                        excluir
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      )}

      <NoteReader
        /* A versão recém-carregada, e não a que abriu o painel: um anexo que
           chegou pelo tempo real precisa aparecer aqui dentro. */
        note={lendo ? ((notes.data?.data ?? []).find((nota) => nota.id === lendo.id) ?? lendo) : null}
        visible={lendo !== null}
        onClose={() => setLendo(null)}
      />

      <NoteForm
        key={editing?.id ?? `nova-${category}`}
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        campaignId={campaignId}
        /* A versão recém-carregada, e não a que abriu o formulário: anexar um
           arquivo recarrega a lista, e é dali que sai o que o visualizador
           mostra. */
        note={editing ? ((notes.data?.data ?? []).find((nota) => nota.id === editing.id) ?? editing) : null}
        isMaster={isMaster}
        /* Criando com um filtro ativo, a categoria já vem escolhida — quem
           está em "Missões" quase sempre quer criar uma missão. */
        defaultCategory={category === 'todas' ? 'outros' : (category as NoteCategory)}
      />
    </Screen>
  );
}

function NoteForm({
  visible,
  onClose,
  campaignId,
  note,
  isMaster,
  defaultCategory = 'outros',
}: {
  visible: boolean;
  onClose: () => void;
  campaignId: number;
  note: CampaignNote | null;
  isMaster: boolean;
  defaultCategory?: NoteCategory;
}) {
  const { colors } = useTheme();

  const { create, update } = useCampaignNoteMutations(campaignId);
  const queryClient = useQueryClient();

  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [category, setCategory] = useState<NoteCategory>(note?.category ?? defaultCategory);
  const [masterOnly, setMasterOnly] = useState(note?.visibility === 'master_only');

  // Arquivos escolhidos antes de a anotação existir — sobem depois do create.
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);

  // Se o create passou mas um upload falhou, a anotação já existe: um segundo
  // "Salvar" precisa editá-la e retentar as imagens, nunca criar outra.
  const criada = useRef<CampaignNote | null>(null);
  const [salvando, setSalvando] = useState(false);

  const alvo = note ?? criada.current;

  const invalidarNotas = () =>
    void queryClient.invalidateQueries({ queryKey: campaignKeys.notes(campaignId) });

  /** Sair descarta o que ainda não subiu — e desfaz o vínculo com o que foi criado. */
  function fechar() {
    criada.current = null;
    setPending([]);
    setAttachmentError(null);
    onClose();
  }

  async function handleSave() {
    setSalvando(true);

    try {
      await salvar();
    } finally {
      setSalvando(false);
    }
  }

  async function salvar() {
    const payload = {
      title: title.trim(),
      body: body.trim(),
      category,
      visibility: masterOnly && isMaster ? 'master_only' : 'campaign',
    };

    const salva = alvo
      ? await update.mutateAsync({ id: alvo.id, ...payload })
      : await create.mutateAsync(payload);

    if (!note) criada.current = salva;

    if (pending.length > 0) {
      const restantes: PendingAttachment[] = [];
      const enviados: NoteAttachment[] = [];

      for (const arquivo of pending) {
        try {
          enviados.push(
            await campaignsApi.addNoteAttachment(campaignId, salva.id, await buildAttachmentForm(arquivo))
          );
        } catch {
          restantes.push(arquivo);
        }
      }

      // A nota que acabou de nascer não conhece os anexos dela: sem isto, um
      // envio parcial esconderia da tira o que já subiu.
      if (criada.current) {
        criada.current = {
          ...criada.current,
          attachments: [...(criada.current.attachments ?? []), ...enviados],
        };
      }

      setPending(restantes);
      invalidarNotas();

      if (restantes.length > 0) {
        setAttachmentError(
          'A anotação foi salva, mas não conseguimos enviar todos os arquivos. Tente salvar de novo.'
        );

        return;
      }
    }

    fechar();
  }

  return (
    <Sheet
      visible={visible}
      onClose={fechar}
      title={note ? 'Editar anotação' : 'Nova anotação'}
      footer={
        <>
          <Button label="Cancelar" variant="ghost" onPress={fechar} style={{ flex: 1 }} />
          <Button
            label="Salvar"
            onPress={handleSave}
            loading={salvando || create.isPending || update.isPending}
            style={{ flex: 1 }}
          />
        </>
      }
    >
      <Input label="Título" value={title} onChangeText={setTitle} placeholder="A taverna do Porco Sortudo" />

      <Select
        label="Categoria"
        value={category}
        options={CATEGORIES.map(([value, label]) => ({ value, label }))}
        onChange={(value) => setCategory((value as NoteCategory) ?? 'outros')}
        searchable={false}
      />

      <Input label="Texto" value={body} onChangeText={setBody} multiline />

      <View style={{ gap: spacing.sm }}>
        <Text variant="smallStrong" tone="secondary">
          Arquivos
        </Text>

        {/* Sem anotação salva ainda (NPC sendo cadastrado), as escolhas ficam
            em espera e sobem junto com o "Salvar". */}
        <NoteAttachments
          attachments={alvo?.attachments ?? []}
          editable={alvo ? alvo.can_edit : true}
          onUpload={alvo ? (form) => campaignsApi.addNoteAttachment(campaignId, alvo.id, form) : undefined}
          onRemove={
            alvo ? (anexo) => campaignsApi.removeNoteAttachment(campaignId, alvo.id, anexo.id) : undefined
          }
          onChanged={invalidarNotas}
          pending={pending}
          onPendingChange={setPending}
        />

        {attachmentError ? (
          <Text variant="small" tone="danger">
            {attachmentError}
          </Text>
        ) : null}
      </View>

      {isMaster ? (
        <Pressable
          onPress={() => setMasterOnly((value) => !value)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: masterOnly }}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: radius.sm,
              borderWidth: 1.5,
              borderColor: masterOnly ? colors.accentInk : colors.borderStrong,
              backgroundColor: masterOnly ? colors.accentInk : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {masterOnly ? (
              <Text variant="caption" style={{ color: colors.onPrimary }}>
                ✓
              </Text>
            ) : null}
          </View>
          <Text variant="body">Visível apenas para o mestre</Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

function formatDate(value: string | null): string {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
