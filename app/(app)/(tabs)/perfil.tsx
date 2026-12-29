import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ApiError, authApi } from '@/api';
import { Button, Card, Chip, Icon, Input, Screen, Text } from '@/components/ui';
import { PushNotificationButton } from '@/components/ui/PushNotificationButton';
import { PageHeader } from '@/components/layout';
import { closeRealtime } from '@/realtime/useCampaignChannel';
import { useAuthStore } from '@/store/auth';
import { useVitalsStore } from '@/store/vitals';
import { palettes, radius, spacing, stroke, styleOrder, useTheme, visualStyles } from '@/theme';

/** Perfil do jogador e configurações da conta (briefing §1). */
export default function ProfileScreen() {
  const user = useAuthStore((state) => state.user);
  const apiUrl = useAuthStore((state) => state.apiUrl);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);

  const [name, setName] = useState(user?.name ?? '');
  const [nickname, setNickname] = useState(user?.nickname ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  async function handleSaveProfile() {
    setSavingProfile(true);
    setProfileError(null);
    setProfileMessage(null);

    try {
      const updated = await authApi.updateProfile({
        name: name.trim(),
        nickname: nickname.trim() || undefined,
        bio: bio.trim() || undefined,
      });
      setUser(updated);
      setProfileMessage('Perfil atualizado.');
    } catch (error) {
      setProfileError(error instanceof ApiError ? error.message : 'Não foi possível salvar.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword() {
    if (password !== confirmation) {
      setPasswordError('As senhas não conferem.');

      return;
    }

    setSavingPassword(true);
    setPasswordError(null);
    setPasswordMessage(null);

    try {
      await authApi.updatePassword({
        current_password: currentPassword,
        password,
        password_confirmation: confirmation,
      });
      setPasswordMessage('Senha alterada. As outras sessões foram encerradas.');
      setCurrentPassword('');
      setPassword('');
      setConfirmation('');
    } catch (error) {
      setPasswordError(
        error instanceof ApiError
          ? (error.fieldError('current_password') ?? error.fieldError('password') ?? error.message)
          : 'Não foi possível alterar a senha.'
      );
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleLogout() {
    closeRealtime();
    await logout();
    router.replace('/(auth)/login');
  }

  return (
    <Screen insideTabs contentStyle={{ maxWidth: 720 }}>
      <PageHeader
        title="Perfil"
        subtitle={user?.email ?? undefined}
        actions={user?.is_master ? <Chip label="MASTER" tone="gold" /> : undefined}
      />

      {/* A permissão MASTER é global e silenciosa: sem este aviso, o usuário
          veria botões de mestre em mesas alheias sem entender por quê. */}
      {user?.is_master ? (
        <Card title="Permissão MASTER">
          <Text variant="small" tone="secondary">
            Sua conta administra a plataforma inteira: você abre, edita e exclui qualquer campanha e
            qualquer ficha, enxerga o Painel do Mestre e as anotações privadas de todas as mesas.
          </Text>
        </Card>
      ) : null}

      <PushNotificationButton />

      <AparenciaCard />

      <VitalsMarkerCard />

      <Card title="Seus dados">
        <View style={{ gap: spacing.md }}>
          <Input label="Nome" value={name} onChangeText={setName} />
          <Input
            label="Apelido"
            value={nickname}
            onChangeText={setNickname}
            hint="Como aparece para os colegas de mesa."
          />
          <Input label="Sobre você" value={bio} onChangeText={setBio} multiline />

          {profileMessage ? (
            <Text variant="small" tone="success">
              {profileMessage}
            </Text>
          ) : null}
          {profileError ? (
            <Text variant="small" tone="danger">
              {profileError}
            </Text>
          ) : null}

          <Button label="Salvar alterações" onPress={handleSaveProfile} loading={savingProfile} />
        </View>
      </Card>

      <Card title="Alterar senha">
        <View style={{ gap: spacing.md }}>
          <Input
            label="Senha atual"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
          />
          <Input label="Nova senha" value={password} onChangeText={setPassword} secureTextEntry />
          <Input
            label="Confirmar nova senha"
            value={confirmation}
            onChangeText={setConfirmation}
            secureTextEntry
          />

          {passwordMessage ? (
            <Text variant="small" tone="success">
              {passwordMessage}
            </Text>
          ) : null}
          {passwordError ? (
            <Text variant="small" tone="danger">
              {passwordError}
            </Text>
          ) : null}

          <Button
            label="Alterar senha"
            variant="secondary"
            onPress={handleChangePassword}
            loading={savingPassword}
          />
        </View>
      </Card>

      <Card title="Servidor" subtitle="Endereço da API usada por este aplicativo">
        <View style={{ gap: spacing.md }}>
          <Text variant="small" tone="secondary" numberOfLines={2}>
            {apiUrl}
          </Text>
          <Text variant="small" tone="muted">
            Trocar o servidor encerra a sessão atual, já que o token pertence ao servidor anterior.
          </Text>
          <Button
            label="Alterar servidor"
            variant="secondary"
            onPress={() => router.push('/(auth)/servidor')}
          />
        </View>
      </Card>

      <Button label="Sair da conta" variant="danger" onPress={handleLogout} fullWidth />
    </Screen>
  );
}

/**
 * O interruptor do marcador de vida e mana.
 *
 * A pastilha se oculta pelo próprio painel dela — o que a deixaria sem porta de
 * volta, já que uma vez oculta não há o que tocar na tela. Este é o único lugar
 * onde ela pode ser chamada de novo, e por isso a explicação vem junto.
 */
function VitalsMarkerCard() {
  const oculto = useVitalsStore((estado) => estado.oculto);
  const ocultar = useVitalsStore((estado) => estado.ocultar);
  const mostrar = useVitalsStore((estado) => estado.mostrar);

  return (
    <Card title="Marcador de vida e mana">
      <View style={{ gap: spacing.md }}>
        <Text variant="small" tone="secondary">
          A pastilha flutuante mostra PV e PM do seu personagem em qualquer tela do app. Toque nela para
          aplicar dano, cura ou gasto de mana; arraste para escolher onde ela fica.
        </Text>

        <Button
          label={oculto ? 'Mostrar marcador' : 'Ocultar marcador'}
          variant="secondary"
          onPress={oculto ? mostrar : ocultar}
        />
      </View>
    </Card>
  );
}

/**
 * O seletor de estilo visual.
 *
 * Cinco opções: o aplicativo de sempre (padrão) e os quatro estilos novos.
 * Cada linha traz uma amostra das cores do próprio estilo — fundo, cartão,
 * cor principal e destaque —, porque o nome sozinho não diz como ele é. A
 * troca vale na hora e fica guardada neste aparelho, como o tema claro/escuro:
 * o notebook do mestre e o celular podem ter estilos diferentes.
 */
function AparenciaCard() {
  const { colors, style, setStyle, preference, setPreference } = useTheme();

  return (
    <Card title="Aparência" subtitle="O visual do aplicativo neste aparelho">
      <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
        {styleOrder.map((id) => {
          const estilo = visualStyles[id];
          const ativo = id === style;
          // O estilo de sempre não tem paleta fixa: a amostra mostra a clara.
          const amostra = palettes[estilo.tema ?? 'light'];

          return (
            <Pressable
              key={id}
              onPress={() => setStyle(id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: ativo }}
              accessibilityLabel={`${estilo.nome}. ${estilo.resumo}`}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.lg,
                borderWidth: ativo ? stroke.seal : stroke.hairline,
                borderColor: ativo ? colors.primary : colors.border,
                backgroundColor: pressed ? colors.surfaceHover : ativo ? colors.primaryFill : 'transparent',
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  width: 72,
                  height: 44,
                  borderRadius: radius.md,
                  overflow: 'hidden',
                  borderWidth: stroke.hairline,
                  borderColor: colors.borderStrong,
                }}
              >
                <View style={{ flex: 2, backgroundColor: amostra.bg }} />
                <View style={{ flex: 2, backgroundColor: amostra.surfaceAlt }} />
                <View style={{ flex: 1, backgroundColor: amostra.primary }} />
                <View style={{ flex: 1, backgroundColor: amostra.accent }} />
              </View>

              <View style={{ flex: 1, minWidth: 0, gap: spacing.xxs }}>
                <Text variant="bodyStrong">
                  {estilo.nome}
                  {id === 'atual' ? ' (padrão)' : ''}
                </Text>
                <Text variant="small" tone="secondary">
                  {estilo.resumo}
                </Text>
              </View>

              {ativo ? <Icon name="confirmar" size={22} color={colors.primaryInk} /> : null}
            </Pressable>
          );
        })}

        {style === 'atual' ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
            <Text variant="small" tone="secondary">
              Claro ou escuro
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {(
                [
                  ['system', 'Seguir o aparelho'],
                  ['light', 'Pergaminho'],
                  ['dark', 'Tempestade Rubra'],
                ] as const
              ).map(([valor, rotulo]) => (
                <Chip
                  key={valor}
                  label={rotulo}
                  tone="primary"
                  selected={preference === valor}
                  onPress={() => setPreference(valor)}
                />
              ))}
            </View>
          </View>
        ) : (
          <Text variant="small" tone="muted">
            No computador, este estilo também muda a navegação dentro da campanha. Para voltar ao visual de
            sempre, escolha Atual.
          </Text>
        )}
      </View>
    </Card>
  );
}
