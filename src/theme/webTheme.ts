import { Platform } from 'react-native';
import type { Palette, ThemeName } from './palettes';

/**
 * Ponte com o documento HTML, na web.
 *
 * O aplicativo não escreve as cores aqui: quem define `--bg`, `--primary` e
 * companhia é `public/theme.css`, que o gerador escreve a partir do mesmo
 * `palettes.data.json` que alimenta o React Native. Este módulo só troca o
 * atributo `data-theme` no `<html>` — é a chave que faz o CSS inteiro virar de
 * uma vez, incluindo o fundo da página, o grão de papel e o anel de foco, que
 * são coisas que o React Native não alcança.
 *
 * No Android e no iOS todas as funções daqui não fazem nada.
 */
export const THEME_STORAGE_KEY = 'tormenta20.theme';

/** Estilo visual escolhido no Perfil (`styles.ts`). Guardado ao lado do tema. */
export const STYLE_STORAGE_KEY = 'tormenta20.style';

const naWeb = Platform.OS === 'web';

/** Aplica o tema ao documento. Idempotente; seguro chamar a cada render. */
export function applyDocumentTheme(theme: ThemeName, palette: Palette): void {
  if (!naWeb || typeof document === 'undefined') return;

  const raiz = document.documentElement;

  if (raiz.getAttribute('data-theme') !== theme) {
    raiz.setAttribute('data-theme', theme);
  }

  // Diz ao navegador em que esquema pintar barra de rolagem, seletor de data e
  // os demais controles nativos, que o CSS da página não alcança.
  raiz.style.colorScheme = palette.scheme;

  // Barra do sistema quando o app está instalado na tela de início.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', palette.bg);
}

/**
 * Carrega as fontes de um estilo visual, na web.
 *
 * O tema de origem usa Arial e não pede nada à rede; só quem escolhe um dos
 * estilos novos paga esta requisição. Uma folha por estilo, criada uma vez —
 * voltar a um estilo já visitado não baixa nada de novo. Enquanto a fonte não
 * chega (ou sem rede), o texto sai na pilha de reserva declarada no estilo.
 */
export function carregarFontesDoEstilo(id: string, href: string | null): void {
  if (!naWeb || typeof document === 'undefined' || !href) return;

  const marca = `fontes-${id}`;
  if (document.getElementById(marca)) return;

  const folha = document.createElement('link');
  folha.id = marca;
  folha.rel = 'stylesheet';
  folha.href = href;
  document.head.appendChild(folha);
}

/**
 * Lê a preferência salva de forma síncrona, antes do primeiro render.
 *
 * Síncrona de propósito: é isso que permite o primeiro quadro já sair no tema
 * certo. O `localStorage` pode lançar em janela anônima ou com cookies
 * bloqueados, então a falha vira "sem preferência" em vez de derrubar o app.
 */
export function readStoredThemeSync(chave: string = THEME_STORAGE_KEY): string | null {
  if (!naWeb || typeof window === 'undefined') return null;

  try {
    return window.localStorage.getItem(chave);
  } catch {
    return null;
  }
}

/** Grava a preferência. Silencia falha de armazenamento pelo mesmo motivo. */
export function writeStoredThemeSync(value: string, chave: string = THEME_STORAGE_KEY): void {
  if (!naWeb || typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(chave, value);
  } catch {
    // Sem persistência disponível: o tema vale para esta aba e pronto.
  }
}
