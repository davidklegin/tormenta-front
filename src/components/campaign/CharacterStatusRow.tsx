import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';
import { Chip, Text } from '@/components/ui';
import type { DashboardCharacter } from '@/api/types';
import { radius, severityColors, spacing, stroke, useTheme, vitalColors } from '@/theme';

/**
 * O personagem numa linha, para o escudo do mestre no notebook.
 *
 * O card cheio (`CharacterStatusCard`) tem 210px de altura: num notebook,
 * cabiam três de vinte e um, e "quem está caindo?" virava rolagem. A linha
 * guarda o que o mestre lê de relance — cara, nome, PV, PM e condições — em
 * ~56px, e o resto (jogador, recursos) fica na ficha, a um clique.
 */
export function CharacterStatusRow({
  character,
  onPress,
}: {
  character: DashboardCharacter;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const vitais = vitalColors(colors);

  const severity = character.status.severity;
  const accent = severityColors(colors)[severity];
  const isDown = character.status.is_down;
  const condicoes = character.conditions;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${character.name}, ${character.hp.current} de ${character.hp.max} PV, ${character.mp.current} de ${character.mp.max} PM`}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.xs + 2,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.md,
        borderWidth: stroke.hairline,
        borderColor: severity === 'ok' ? colors.border : accent,
        borderLeftWidth: stroke.plate,
        borderLeftColor: accent,
        backgroundColor: isDown ? colors.dangerFill : pressed || hovered ? colors.surfaceHover : colors.surface,
      })}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.sm,
          backgroundColor: colors.surfaceAlt,
          borderWidth: stroke.hairline,
          borderColor: isDown ? colors.danger : colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          opacity: character.status.is_dead ? 0.5 : 1,
        }}
      >
        {character.avatar_url ? (
          <Image source={{ uri: character.avatar_url }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
        ) : (
          <Text variant="smallStrong" tone="muted">
            {character.name.charAt(0).toUpperCase()}
          </Text>
        )}
      </View>

      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm }}>
          <Text variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {character.name}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1} style={{ flexShrink: 2, fontSize: 10 }}>
            Nv {character.level} · {character.class_label || character.race || '—'}
          </Text>
        </View>

        {isDown ? (
          <Text variant="caption" tone="danger" numberOfLines={1}>
            {character.status.is_dead ? 'Morto' : `Sangrando · morre em ${character.status.death_threshold} PV`}
          </Text>
        ) : condicoes.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: spacing.xxs, overflow: 'hidden' }}>
            {condicoes.slice(0, 3).map((condicao) => (
              <Chip
                key={condicao.id}
                label={condicao.name}
                compact
                tone={condicao.is_incapacitating ? 'danger' : 'warning'}
              />
            ))}
            {condicoes.length > 3 ? <Chip label={`+${condicoes.length - 3}`} compact /> : null}
          </View>
        ) : (
          <Text variant="caption" tone="muted" numberOfLines={1} style={{ fontSize: 10 }}>
            {character.player.name ?? '—'}
          </Text>
        )}
      </View>

      <View style={{ width: 132, gap: 3 }}>
        <Barra
          rotulo="PV"
          atual={character.hp.current}
          maximo={character.hp.max}
          temp={character.hp.temp}
          cor={vitais.hp}
          trilho={vitais.hpTrack}
          corDoNumero={severity === 'ok' ? colors.text : accent}
        />
        <Barra
          rotulo="PM"
          atual={character.mp.current}
          maximo={character.mp.max}
          temp={character.mp.temp}
          cor={vitais.mp}
          trilho={vitais.mpTrack}
          corDoNumero={colors.text}
        />
      </View>
    </Pressable>
  );
}

function Barra({
  rotulo,
  atual,
  maximo,
  temp,
  cor,
  trilho,
  corDoNumero,
}: {
  rotulo: string;
  atual: number;
  maximo: number;
  temp: number;
  cor: string;
  trilho: string;
  corDoNumero: string;
}) {
  const fracao = maximo > 0 ? Math.max(0, Math.min(1, atual / maximo)) : 0;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <Text variant="caption" tone="muted" style={{ width: 18, fontSize: 10 }}>
        {rotulo}
      </Text>
      <View style={{ flex: 1, height: 5, borderRadius: radius.sm, backgroundColor: trilho, overflow: 'hidden' }}>
        <View style={{ width: `${fracao * 100}%`, height: '100%', backgroundColor: cor }} />
      </View>
      <Text
        variant="smallStrong"
        style={{ color: corDoNumero, fontSize: 12, lineHeight: 15, minWidth: 42, textAlign: 'right', fontVariant: ['tabular-nums'] }}
      >
        {atual}/{maximo}
        {temp > 0 ? `+${temp}` : ''}
      </Text>
    </View>
  );
}
