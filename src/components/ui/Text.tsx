import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { typography, useTheme, type Palette, type StyleDefinition } from '@/theme';

type Variant = keyof typeof typography;
type Tone =
  | 'default'
  | 'secondary'
  | 'muted'
  | 'primary'
  | 'arcane'
  | 'gold'
  | 'success'
  | 'warning'
  | 'danger'
  | 'inverse';

/**
 * Cada tom aponta para a tinta da família, e não para a cor pura.
 *
 * A diferença aparece no tema claro: o ouro da identidade (#B8860B) é lindo
 * como ornamento e ilegível como texto sobre pergaminho — 3.0 de contraste. O
 * tom `gold` usa então o ouro queimado, que dá 6.0 e continua sendo ouro.
 */
function toneColors(palette: Palette): Record<Tone, string> {
  return {
    default: palette.text,
    secondary: palette.textMuted,
    muted: palette.textSubtle,
    primary: palette.primaryInk,
    arcane: palette.infoInk,
    gold: palette.accentInk,
    success: palette.successInk,
    warning: palette.warningInk,
    danger: palette.dangerInk,
    inverse: palette.onPrimary,
  };
}

const DE_TITULO: ReadonlySet<Variant> = new Set<Variant>(['display', 'title', 'heading']);
const DE_NUMERO: ReadonlySet<Variant> = new Set<Variant>(['numeric', 'numericLarge']);

/**
 * A letra do estilo visual, por cima da escala tipográfica.
 *
 * É o único ponto em que a família muda: a escala (`typography`) continua
 * sendo a do tema de origem, e cada estilo só diz que fonte veste cada papel.
 * No estilo `atual` não há o que sobrepor, e o texto sai exatamente como
 * sempre saiu.
 *
 * Os títulos calmos desfazem a caixa alta e o negrito da escala: aquilo existe
 * para uma fonte só conseguir fazer hierarquia, e numa serifada de display
 * vira grito.
 */
function letraDoEstilo(variant: Variant, estilo: StyleDefinition): TextStyle | null {
  if (!estilo.fontes) return null;

  if (DE_TITULO.has(variant)) {
    return estilo.tituloCalmo
      ? { fontFamily: estilo.fontes.display, fontWeight: '400', textTransform: 'none', letterSpacing: 0 }
      : { fontFamily: estilo.fontes.display, textTransform: 'none', letterSpacing: -0.2 };
  }

  if (DE_NUMERO.has(variant)) return { fontFamily: estilo.fontes.numeros };

  return { fontFamily: estilo.fontes.corpo };
}

export type TextProps = RNTextProps & {
  variant?: Variant;
  tone?: Tone;
  center?: boolean;
  uppercase?: boolean;
};

/**
 * Texto do app.
 *
 * Centraliza tipografia e cor para que nenhuma tela precise repetir tokens —
 * e para que ajustar a legibilidade signifique mexer em um lugar só.
 *
 * As variantes de display (`display`, `title`, `heading`, `caption`) já vêm em
 * caixa alta pela própria escala tipográfica; a prop `uppercase` continua
 * existindo para forçar o mesmo nas variantes de corpo.
 */
export function Text({ variant = 'body', tone = 'default', center, uppercase, style, ...props }: TextProps) {
  const { colors, styleDef } = useTheme();
  const base = typography[variant] as TextStyle;
  const letra = letraDoEstilo(variant, styleDef);

  return (
    <RNText
      {...props}
      style={[
        base,
        letra,
        { color: toneColors(colors)[tone] },
        center && { textAlign: 'center' },
        uppercase && { textTransform: 'uppercase' },
        style,
      ]}
    />
  );
}
