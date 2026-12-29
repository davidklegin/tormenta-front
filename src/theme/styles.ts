import { Platform } from 'react-native';
import type { ThemeName } from './palettes';
import type { Radius } from './tokens';

/**
 * Estilos visuais.
 *
 * Um estilo é mais do que uma paleta: junta cores, letra, cantos e a forma da
 * navegação da campanha no computador. O usuário escolhe no Perfil, e a
 * escolha fica guardada no aparelho, como o tema claro/escuro.
 *
 * `atual` é o aplicativo como sempre foi — Pergaminho e Tempestade Rubra,
 * Arial, cantos retos — e é o padrão: quem nunca abriu o seletor não vê
 * diferença nenhuma. Os outros quatro nasceram como protótipos lado a lado, e
 * os nomes daqui são os mesmos de lá.
 *
 * ## O que cada campo decide
 *
 * - `tema`: a paleta. `null` deixa valer a alternância claro/escuro; um nome
 *   fixa a paleta, e o selo de sol e lua some, porque não teria o que trocar.
 * - `fontes`: famílias por papel, já com a pilha de reserva. Chegam ao texto
 *   por um ponto só, `components/ui/Text.tsx`.
 * - `tituloCalmo`: os títulos do tema de origem são caixa alta em negrito, que
 *   é como uma fonte só consegue fazer hierarquia. Com uma serifada de display
 *   isso vira grito; aqui eles voltam à caixa normal e ao peso regular.
 * - `cantos`: os raios (ver `aplicarForma` em tokens.ts).
 * - `navegacao`: como a casca da campanha se desenha em tela larga
 *   (`components/layout/CampaignChrome.tsx`).
 */
export type VisualStyle = 'atual' | 'obsidiana' | 'pergaminho' | 'ardosia' | 'vitral';

export type CampaignNav = 'nenhuma' | 'trilho' | 'menu' | 'barra' | 'doca';

export type StyleFonts = { display: string; corpo: string; numeros: string };

export type StyleDefinition = {
  id: VisualStyle;
  nome: string;
  resumo: string;
  tema: ThemeName | null;
  fontes: StyleFonts | null;
  /** Folha do Google Fonts com as famílias do estilo. Só a web carrega. */
  folhaDeFontes: string | null;
  tituloCalmo: boolean;
  cantos: Partial<Radius> | null;
  navegacao: CampaignNav;
};

/**
 * No celular nativo não há folha de fontes para baixar: o estilo cai na
 * serifada ou na sem serifa do sistema, que preserva o caráter (título com
 * serifa, interface sem) sem embarcar arquivo no APK.
 */
const pilha = (web: string, nativo: 'serif' | 'sans-serif' | 'monospace') =>
  Platform.OS === 'web' ? web : nativo === 'sans-serif' ? 'System' : nativo;

const GOOGLE = 'https://fonts.googleapis.com/css2?';

export const visualStyles: Record<VisualStyle, StyleDefinition> = {
  atual: {
    id: 'atual',
    nome: 'Atual',
    resumo: 'O aplicativo como sempre foi: Pergaminho de dia, Tempestade Rubra de noite.',
    tema: null,
    fontes: null,
    folhaDeFontes: null,
    tituloCalmo: false,
    cantos: null,
    navegacao: 'nenhuma',
  },
  obsidiana: {
    id: 'obsidiana',
    nome: 'Obsidiana',
    resumo: 'Escuro e sóbrio. No computador, um trilho de ícones leva a qualquer área da campanha.',
    tema: 'obsidiana',
    fontes: {
      display: pilha("Marcellus, Georgia, 'Times New Roman', serif", 'serif'),
      corpo: pilha('Inter, Arial, Helvetica, sans-serif', 'sans-serif'),
      numeros: pilha('Inter, Arial, Helvetica, sans-serif', 'sans-serif'),
    },
    folhaDeFontes: `${GOOGLE}family=Marcellus&family=Inter:wght@400;500;600;700&display=swap`,
    tituloCalmo: true,
    cantos: { sm: 6, md: 10, lg: 12, xl: 14 },
    navegacao: 'trilho',
  },
  pergaminho: {
    id: 'pergaminho',
    nome: 'Pergaminho',
    resumo: 'Claro, com títulos de livro. No computador, um menu com o nome de cada área.',
    tema: 'light',
    fontes: {
      display: pilha("Newsreader, Georgia, 'Times New Roman', serif", 'serif'),
      corpo: pilha("'Public Sans', Arial, Helvetica, sans-serif", 'sans-serif'),
      numeros: pilha("Newsreader, Georgia, 'Times New Roman', serif", 'serif'),
    },
    folhaDeFontes: `${GOOGLE}family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,700&family=Public+Sans:wght@400;500;600;700&display=swap`,
    tituloCalmo: true,
    cantos: { sm: 4, md: 6, lg: 8, xl: 8 },
    navegacao: 'menu',
  },
  ardosia: {
    id: 'ardosia',
    nome: 'Ardósia',
    resumo: 'Grafite denso, números em letra de máquina. No computador, as áreas viram abas no topo.',
    tema: 'ardosia',
    fontes: {
      display: pilha('Geist, Arial, Helvetica, sans-serif', 'sans-serif'),
      corpo: pilha('Geist, Arial, Helvetica, sans-serif', 'sans-serif'),
      numeros: pilha("'Geist Mono', 'Courier New', monospace", 'monospace'),
    },
    folhaDeFontes: `${GOOGLE}family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;700&display=swap`,
    tituloCalmo: false,
    cantos: { sm: 4, md: 6, lg: 8, xl: 8 },
    navegacao: 'barra',
  },
  vitral: {
    id: 'vitral',
    nome: 'Vitral',
    resumo: 'Azul-noite com cantos largos. No computador, uma doca no rodapé troca de área.',
    tema: 'vitral',
    fontes: {
      display: pilha("'Instrument Serif', Georgia, 'Times New Roman', serif", 'serif'),
      corpo: pilha('Manrope, Arial, Helvetica, sans-serif', 'sans-serif'),
      numeros: pilha('Manrope, Arial, Helvetica, sans-serif', 'sans-serif'),
    },
    folhaDeFontes: `${GOOGLE}family=Instrument+Serif&family=Manrope:wght@400;500;600;700&display=swap`,
    tituloCalmo: true,
    cantos: { sm: 8, md: 12, lg: 16, xl: 18 },
    navegacao: 'doca',
  },
};

/** Ordem em que o seletor do Perfil lista os estilos. */
export const styleOrder: VisualStyle[] = ['atual', 'obsidiana', 'pergaminho', 'ardosia', 'vitral'];

export function normalizarEstilo(valor: string | null | undefined): VisualStyle | null {
  return valor && valor in visualStyles ? (valor as VisualStyle) : null;
}
