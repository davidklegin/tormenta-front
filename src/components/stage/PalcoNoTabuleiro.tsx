import { Pressable, ScrollView, View } from 'react-native';
import { Icon, Sheet, Text } from '@/components/ui';
import { useStage, useStageControls } from '@/hooks/useStage';
import { radius, spacing, stroke, useTheme } from '@/theme';
import { StageControl } from './StageControl';
import { StagePosterView } from './StagePosterView';

/**
 * O palco por cima do tabuleiro.
 *
 * Pedido de 2026-11-29: o mestre compartilha a tela do tabuleiro na TV e não
 * tinha como mostrar uma imagem ou um texto do palco sem trocar de tela. Com
 * `on_board` ligado (estado do palco, igual à tela cheia), o cartaz abre num
 * modal de 95% da tela em todo tabuleiro aberto — o do mestre, o da TV e o de
 * cada jogador. Só o mestre fecha.
 */
export function PalcoNoTabuleiro({ campaignId, ehMestre }: { campaignId: number; ehMestre: boolean }) {
  const { colors } = useTheme();
  const stage = useStage(campaignId);
  const { tabuleiro } = useStageControls(campaignId);

  const poster = stage.data?.poster ?? null;
  if (!stage.data?.on_board || !poster) return null;

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 200,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(0,0,0,0.6)',
      }}
    >
      <View
        style={{
          width: '95%',
          height: '95%',
          borderRadius: radius.lg,
          borderWidth: stroke.hairline,
          borderColor: colors.border,
          backgroundColor: colors.bg,
          overflow: 'hidden',
        }}
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: spacing.lg }}>
          <StagePosterView poster={poster} modo="palco" />
        </ScrollView>

        {ehMestre ? (
          <Pressable
            onPress={() => tabuleiro.mutate(false)}
            accessibilityRole="button"
            accessibilityLabel="Tirar o palco do tabuleiro"
            hitSlop={12}
            style={{
              position: 'absolute',
              top: spacing.sm,
              right: spacing.sm,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xxs,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              borderRadius: radius.lg,
              backgroundColor: colors.surface,
              borderWidth: stroke.hairline,
              borderColor: colors.border,
            }}
          >
            <Icon name="voltar" size={16} color={colors.textMuted} />
            <Text variant="caption" tone="muted">
              {tabuleiro.isPending ? 'Fechando…' : 'Voltar ao tabuleiro'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/**
 * A mesa de controle aberta a partir do tabuleiro: o que o mestre exibir aqui
 * já vai com `on_board`, e o modal aparece por cima do mapa na hora.
 */
export function EscolherDoPalco({
  campaignId,
  visible,
  onClose,
}: {
  campaignId: number;
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Mostrar no tabuleiro"
      subtitle="Escolha uma peça do acervo, um arquivo ou digite um texto. Aparece por cima do mapa para a mesa toda."
    >
      <StageControl campaignId={campaignId} noTabuleiro onExibido={onClose} />
    </Sheet>
  );
}
