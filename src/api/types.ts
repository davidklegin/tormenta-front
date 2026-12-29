/**
 * Tipos do contrato da API.
 *
 * Espelham os API Resources do Laravel (app/Http/Resources). Quando um Resource
 * mudar no backend, este arquivo é o lugar correspondente a atualizar.
 */

export type AttributeKey = 'for' | 'des' | 'con' | 'int' | 'sab' | 'car';
export type CampaignRole = 'master' | 'player';
export type Severity = 'ok' | 'warning' | 'critical' | 'down';

export type Envelope<T> = { data: T };
export type Paginated<T> = {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

// ---------------------------------------------------------------- usuário

export type User = {
  id: number;
  name: string;
  nickname: string | null;
  email?: string;
  /**
   * Permissão MASTER da plataforma: acesso a todas as campanhas e fichas.
   *
   * Só vem preenchida para o próprio usuário (como o e-mail). Não confundir
   * com `Campaign.is_master`, que é o papel de mestre daquela mesa.
   */
  is_master?: boolean;
  bio: string | null;
  avatar_url: string | null;
  created_at: string | null;
};

export type AuthResponse = { token: string; user: User };

// -------------------------------------------------------------- campanhas

export type CampaignVisibility = 'public' | 'private';

/** Qual lista de campanhas pedir: as minhas, o catálogo aberto, ou as duas. */
export type CampaignScope = 'mine' | 'public' | 'all';

/** 'mine' são as minhas fichas; 'all' é a base inteira (a leitura é aberta). */
export type CharacterScope = 'mine' | 'all';

export type Campaign = {
  id: number;
  name: string;
  description: string | null;
  cover_url: string | null;
  status: 'active' | 'paused' | 'archived';
  status_label: string;
  /** Pública: qualquer usuário acha a mesa no catálogo, lê e entra sem código. */
  visibility: CampaignVisibility;
  visibility_label: string;
  invite_code?: string;
  settings?: Record<string, unknown> | null;
  master?: User;
  my_role: CampaignRole | null;
  is_master: boolean;
  is_member: boolean;
  /** Mesa pública da qual ainda não participo — vale o botão "Participar". */
  can_join: boolean;
  members?: CampaignMember[];
  members_count?: number;
  characters_count?: number;
  characters?: CharacterSummary[];
  created_at: string | null;
  updated_at: string | null;
};

export type CampaignMember = {
  id: number;
  campaign_id: number;
  user?: User;
  role: CampaignRole;
  role_label: string;
  status: 'invited' | 'active' | 'removed';
  joined_at: string | null;
};

export type NoteCategory =
  'npcs' | 'lugares' | 'missoes' | 'pistas' | 'itens' | 'organizacoes' | 'sessoes' | 'outros';

/**
 * Como o app deve exibir um anexo. Vem decidido do servidor: o MIME type é
 * mentiroso o suficiente para não valer a pena reinterpretar de novo aqui.
 */
export type AttachmentKind = 'image' | 'pdf' | 'video' | 'audio' | 'text' | 'archive' | 'document' | 'other';

/** Arquivo anexado a uma anotação — imagem, PDF, planilha, áudio da sessão. */
export type NoteAttachment = {
  id: number;
  url: string;
  name: string;
  mime_type: string | null;
  kind: AttachmentKind;
  kind_label: string;
  caption: string | null;
  size_bytes: number | null;
  sort_order: number;
};

export type CampaignNote = {
  id: number;
  campaign_id: number;
  title: string;
  body: string | null;
  attachments?: NoteAttachment[];
  category: NoteCategory;
  category_label: string;
  visibility: 'campaign' | 'master_only';
  /** O mestre já liberou a descrição para a mesa? Só ele muda isto. */
  body_revealed: boolean;
  /** Há descrição, mas este leitor ainda não pode lê-la — `body` vem nulo. */
  body_hidden: boolean;
  pinned: boolean;
  author?: User;
  can_edit: boolean;
  created_at: string | null;
  updated_at: string | null;
};

// ------------------------------------------------------------ personagens

export type Vitals = { current: number; max: number; temp: number };

export type CharacterSummary = {
  id: number;
  name: string;
  avatar_url: string | null;
  race: { id: number; name: string } | null;
  class_label: string;
  level: number;
  campaign: { id: number; name: string } | null;
  /** Na reserva: só o dono e o mestre enxergam (CharacterPolicy::view). */
  is_reserve: boolean;
  player: { id: number; name: string } | null;
  hp: Vitals;
  mp: Vitals;
  is_owner: boolean;
  updated_at: string | null;
};

/** Um valor derivado e a explicação de como ele foi obtido. */
export type Calculation = {
  total: number;
  calculated?: number;
  overridden?: boolean;
  breakdown: { label: string; value: number }[];
};

export type CharacterAttribute = {
  key: AttributeKey;
  label: string;
  abbreviation: string;
  base: number;
  racial: number;
  bonus: number;
  temp: number;
  /** O que os itens equipados somam (o cinto de Força +1). */
  items?: number;
  total: number;
};

export type CharacterSkill = {
  id: number;
  skill_id: number;
  key: string;
  name: string;
  specialization: string | null;
  only_trained: boolean;
  armor_penalty_applies: boolean;
  trained: boolean;
  usable: boolean;
  attribute: AttributeKey;
  other_bonus: number;
  manual_total: number | null;
  total: number;
  calculated: number;
  overridden: boolean;
  breakdown: { label: string; value: number }[];
};

export type CharacterAttack = {
  id: number;
  name: string;
  item_id: number | null;
  /** A arma do inventário de onde sai o golpe — e cujos bônus "só com este item" valem aqui. */
  character_item_id: number | null;
  attack_type: 'corpo_a_corpo' | 'arremesso' | 'disparo';
  attack_type_label: string;
  skill_key: string;
  damage_type: string;
  damage_type_label: string;
  range_category: string;
  critical_range: number;
  critical_multiplier: number;
  attack_bonus_other?: number;
  damage_bonus_other?: number;
  notes: string | null;
  computed: {
    attack_bonus: number;
    attack_breakdown: { label: string; value: number }[];
    attack_overridden: boolean;
    damage: string;
    damage_breakdown: { label: string; value: string }[];
    damage_overridden: boolean;
    critical: string;
    range_meters: number | null;
  };
};

export type CharacterItem = {
  id: number;
  item_id: number | null;
  name: string;
  category: 'arma' | 'armadura' | 'escudo' | 'municao' | 'consumivel' | 'geral';
  category_label: string;
  quantity: number;
  slots: number;
  total_slots: number;
  equipped: boolean;
  description: string | null;
  price: number | null;
  defense_bonus: number | null;
  armor_penalty: number | null;
  armor_weight: string | null;
  /** Bônus do item; somam na ficha só enquanto ele está equipado. */
  effects: ItemEffect[];
};

/** O que um bônus de item soma na ficha. */
export type ItemEffectTarget =
  | 'attribute'
  | 'skill'
  | 'defense'
  | 'hp'
  | 'mp'
  | 'displacement'
  | 'damage_reduction'
  | 'attack'
  | 'damage'
  | 'spell_damage'
  | 'spell_dc'
  | 'note';

/** Ataque e dano: todos os ataques, corpo a corpo, à distância ou só os deste item. */
export type ItemEffectScope = 'all' | 'melee' | 'ranged' | 'this';

/**
 * Um bônus de item, no formato que a Forja e o inventário gravam.
 *
 * `dice` só no dano ("+1d6 de fogo"); `keys` diz qual atributo ou perícia;
 * `types` limita a RD a alguns tipos de dano; `text` é o efeito que não é
 * número ("respira debaixo d'água").
 */
export type ItemEffect = {
  target: ItemEffectTarget;
  value?: number;
  dice?: string;
  keys?: string[];
  scope?: ItemEffectScope;
  types?: string[];
  damage_type?: string;
  text?: string;
};

/** Item criado na Forja. */
export type ForgeItem = {
  id: number;
  key: string;
  name: string;
  category: CharacterItem['category'];
  category_label: string;
  description: string | null;
  price: number | null;
  slots: number;
  damage: string | null;
  damage_type: string | null;
  critical_range: number | null;
  critical_multiplier: number | null;
  attack_type: string | null;
  range_category: string | null;
  defense_bonus: number | null;
  armor_penalty: number | null;
  armor_weight: string | null;
  effects: ItemEffect[];
  creator: { id: number; name: string } | null;
  /** Só o autor e o MASTER mexem no item. */
  can_edit: boolean;
  updated_at: string | null;
};

export type CharacterPower = {
  id: number;
  power_id: number | null;
  name: string;
  /** Nível em que pegou ou vai pegar (acima do atual = planejado); nulo se não informado. */
  level_acquired: number | null;
  type: 'classe' | 'geral' | 'racial' | 'origem' | 'concedido' | 'tormenta' | 'outro';
  type_label: string;
  source: string | null;
  requirements: string | null;
  mp_cost: string | null;
  description: string | null;
  /** Bônus que o poder soma na ficha; vazio para poder digitado à mão. */
  effects: CharacterPowerEffect[];
};

/**
 * Um bônus do poder já somado (ou pronto para somar) na ficha.
 *
 * Bônus permanente ("Você recebe +2 na Defesa e Reflexos") nasce ligado. O que
 * depende de situação nasce desligado, com a condição escrita: o +5 na Defesa
 * do Combate Defensivo custa −2 em todos os ataques e dura um turno, então
 * quem decide quando ele vale é o jogador.
 *
 * E há o bônus que só o personagem responde (`parametric`): quantos PV a
 * linhagem dracônica soma é o Carisma daquele feiticeiro. Esse chega com
 * `value` nulo até o jogador preencher.
 */
export type CharacterPowerEffect = {
  /** Posição no poder — é por ela que o efeito é ligado e desligado. */
  index: number;
  target: PowerEffectTarget;
  /** null enquanto o efeito parametrizável não foi respondido. */
  value: number | null;
  text: string | null;
  conditional: boolean;
  condition: string | null;
  /** O número é do personagem, não do livro — a ficha pergunta quanto é. */
  parametric: boolean;
  /** Onde o livro diz para buscar o número, quando `parametric`. */
  hint: string | null;
  active: boolean;
  /** false quando a ficha ainda não soma esse alvo; o jogador soma à mão. */
  applied: boolean;
};

export type PowerEffectTarget =
  | 'skill'
  | 'defense'
  | 'hp'
  | 'mp'
  | 'displacement'
  | 'damage_reduction'
  | 'attribute';

/** O mesmo bônus visto do catálogo, antes de entrar em qualquer ficha. */
export type CatalogPowerEffect = {
  target: PowerEffectTarget;
  keys?: string[];
  /** null no efeito parametrizável: o número sai da ficha, não do livro. */
  value: number | null;
  text: string;
  conditional?: boolean;
  condition?: string;
  parametric?: boolean;
  hint?: string;
};

/** Poder na biblioteca — o resumo que a lista de escolha exibe. */
export type CatalogPower = {
  id: number;
  key: string;
  name: string;
  type: CharacterPower['type'];
  type_label: string;
  /** Grupo da wiki: Combate, Destino, Escola de Combate, Concedido, Raça… */
  subtype: string | null;
  /** Publicação de origem: Tormenta 20, Dragão Brasil, Ruff Ghanor… */
  source: string | null;
  /** Divindades que concedem o poder — vazio nos que não são concedidos. */
  deities: string[];
  /** Raças que podem escolher o poder; "Várias" quando não há raça fixa. */
  races: string[];
  requirements: string | null;
  mp_cost: string | null;
  /** O que este poder somaria na ficha, se escolhido. */
  effects: CatalogPowerEffect[];
};

/** Ficha completa do poder na biblioteca. */
export type CatalogPowerDetail = CatalogPower & {
  description: string;
};

export type PowerSearch = {
  q?: string;
  type?: CharacterPower['type'];
  subtype?: string;
  source?: string;
  deity?: string;
  race?: string;
  page?: number;
  per_page?: number;
};

export type PowerCatalogFilters = {
  types: { value: CharacterPower['type']; label: string }[];
  subtypes: { value: string; label: string; total: number }[];
  sources: string[];
  total: number;
};

/** Magia na biblioteca — o resumo que a lista do grimório exibe. */
export type CatalogSpell = {
  id: number;
  key: string;
  name: string;
  tradition: SpellTradition;
  circle: number;
  school: string;
  school_label: string;
  header: string;
  execution: string | null;
  range_text: string | null;
  /** Alvo, Área ou Efeito — o livro traz só um dos três por magia. */
  target_label: string | null;
  mp_cost: number;
  /** Publicação de origem: Edição Jogo do Ano, Deuses de Arton, Dragão Brasil… */
  source: string | null;
};

/** Ficha completa da magia na biblioteca. */
export type CatalogSpellDetail = CatalogSpell & {
  target: string | null;
  area: string | null;
  effect: string | null;
  duration: string | null;
  resistance: string | null;
  description: string;
  enhancements: SpellEnhancement[];
};

export type SpellSearch = {
  q?: string;
  circle?: number;
  tradition?: SpellTradition;
  school?: string;
  source?: string;
  page?: number;
  per_page?: number;
};

export type SpellCatalogFilters = {
  traditions: { value: SpellTradition; label: string }[];
  schools: { value: string; label: string; abbreviation: string }[];
  sources: string[];
  total: number;
};

/**
 * Magias universais valem para conjuradores arcanos e divinos (livro base,
 * p. 170), por isso são um tipo próprio e não uma variação dos outros dois.
 */
export type SpellTradition = 'arcana' | 'divina' | 'universal';

export type SpellEnhancement = {
  cost: string;
  text: string;
  /** Custo em PM já isolado do rótulo; 0 para aprimoramentos como "Truque". */
  mp?: number;
  /** Restrição do aprimoramento, quando existe: "Apenas Devotos de Marah". */
  requirement?: string | null;
};

export type CharacterSpell = {
  id: number;
  spell_id: number | null;
  name: string;
  /** Nível em que aprendeu ou vai aprender (acima do atual = planejado); nulo se não informado. */
  level_acquired: number | null;
  tradition: SpellTradition;
  circle: number;
  school: string | null;
  school_label: string | null;
  header: string;
  execution: string | null;
  range_text: string | null;
  target: string | null;
  area: string | null;
  effect: string | null;
  duration: string | null;
  resistance: string | null;
  mp_cost: number;
  description: string | null;
  enhancements: SpellEnhancement[];
  is_favorite: boolean;
};

export type CharacterClassAbility = {
  id: number;
  name: string;
  game_class_id: number | null;
  game_class_name?: string | null;
  level_acquired: number;
  mp_cost: string | null;
  description: string | null;
};

export type CharacterCondition = {
  id: number;
  condition_id: number | null;
  key: string | null;
  name: string;
  description?: string | null;
  is_custom: boolean;
  is_buff: boolean;
  effect_type: string | null;
  severity: number;
  is_incapacitating: boolean;
  modifiers: {
    attack?: number;
    damage?: number;
    defense?: number;
    fortitude?: number;
    reflex?: number;
    will?: number;
    skills?: number;
    initiative?: number;
  };
  value: number | null;
  duration_note: string | null;
  notes?: string | null;
  applied_at?: string | null;
  applied_by?: string | null;
};

/** Resultado de aplicar um buff coletivo. */
export type CombatBuffApplied = {
  character_id: number;
  character_name: string;
  effect: CharacterCondition;
};

export type CombatBuffResult = {
  message: string;
  data: CombatBuffApplied[];
};

/** Onde um efeito incide. Sem escopo, vale para todas as perícias. */
export type EffectScope =
  | { scope: 'all'; keys?: never }
  | { scope: 'skills'; keys: string[] }
  | { scope: 'attribute'; keys: AttributeKey[] };

export type CharacterResource = {
  id: number;
  name: string;
  kind: 'buff' | 'debuff' | 'recurso';
  kind_label?: string;
  current_value: number | null;
  max_value: number | null;
  expires_note: string | null;
  description?: string | null;
  /** Bônus (ou penalidade) somado aos testes de perícia alcançados. */
  skill_bonus?: number | null;
  applies_to?: EffectScope | null;
  is_active?: boolean;
  affects_skills?: boolean;
};

export type CharacterNote = {
  id: number;
  title: string;
  body: string | null;
  pinned: boolean;
  attachments?: NoteAttachment[];
  created_at: string | null;
  updated_at: string | null;
};

export type Character = {
  id: number;
  name: string;
  avatar_url: string | null;
  version: number;
  player?: User;
  campaign: { id: number; name: string } | null;
  /** Na reserva: só o dono e o mestre enxergam. Vincular a uma campanha tira dela. */
  is_reserve: boolean;
  race: { id: number; key: string | null; name: string; variant?: string | null } | null;
  racial_attribute_choices: AttributeKey[] | null;
  origin: { id: number; key: string | null; name: string } | null;
  deity: { id: number; key: string | null; name: string } | null;
  level: number;
  experience: number;
  progression: {
    tier: string;
    xp_current_level: number;
    xp_next_level: number | null;
    xp_to_next_level: number | null;
    half_level: number;
    training_bonus: number;
  };
  classes: {
    id: number;
    game_class_id: number;
    key: string | null;
    name: string | null;
    level: number;
    is_primary: boolean;
  }[];
  class_label: string;
  attributes: CharacterAttribute[];
  size: { value: string; label: string; stealth_modifier: number; maneuver_modifier: number };
  displacement: { base: number; effective: number };
  hp: Vitals & {
    calculation: Calculation;
    is_down: boolean;
    is_dead: boolean;
    death_threshold: number;
  };
  mp: Vitals & { calculation: Calculation };
  /**
   * Atributo-chave da ficha, somado uma vez aos PM totais.
   *
   * `selected` é a escolha do jogador; quando nula, `value` traz o herdado da
   * classe primária e `inherited` fica verdadeiro.
   */
  key_attribute: {
    value: AttributeKey | null;
    label: string | null;
    abbreviation: string | null;
    selected: AttributeKey | null;
    inherited: boolean;
    suggested: AttributeKey[];
  };
  defense: Calculation & { attribute: AttributeKey; other_bonus: number };
  /**
   * RD: `declared` é o que a ficha guarda, `total` inclui os poderes.
   *
   * `typed` são as reduções que valem só contra alguns tipos de dano — o
   * chassi de pedra do golem reduz corte, fogo e perfuração em 5. Ficam fora
   * do total porque o total sai de todo golpe.
   */
  damage_reduction: {
    total: number;
    declared: number;
    breakdown: { label: string; value: number }[];
    typed: { label: string; value: number; types: string[] }[];
  };
  armor_penalty: number;
  /** Marcado, armadura e escudo param de penalizar (a sobrecarga continua). */
  ignores_armor_penalty: boolean;
  /**
   * As duas metades da armadura pesada (p. 152), dispensadas em separado.
   *
   * `wearing` diz se há armadura pesada equipada agora — sem ela as duas
   * chaves não têm o que dispensar. Elas andam separadas porque as
   * habilidades do livro também andam: os chassis de golem devolvem o passo,
   * Armadura Brilhante devolve o atributo na Defesa.
   */
  heavy_armor: {
    wearing: boolean;
    keeps_defense_attribute: boolean;
    keeps_displacement: boolean;
  };
  carry: {
    limit: number;
    used: number;
    hard_limit: number;
    overloaded: boolean;
    over_hard_limit: boolean;
    money_slots: number;
  };
  money_tibar: number;
  proficiencies: string | null;
  spellcasting: {
    total: number | null;
    calculated: number | null;
    attribute: AttributeKey | null;
    overridden: boolean;
    breakdown: { label: string; value: number }[];
  };
  /**
   * A CD do indicador ao lado da Defesa: a de magia para quem conjura (com o
   * que os itens equipados somam), a do atributo-chave para os demais.
   */
  ability_dc: {
    total: number | null;
    calculated: number | null;
    attribute: AttributeKey | null;
    overridden: boolean;
    breakdown: { label: string; value: number }[];
    source: 'spell' | 'key_attribute' | null;
  };
  /** O que os itens equipados somam no dano das magias. */
  spell_damage: {
    value: number;
    dice: string[];
    /** "+1d6+2", ou null quando nenhum item soma nada. */
    label: string | null;
    breakdown: { label: string; value: number; dice: string | null }[];
  };
  skills: CharacterSkill[];
  attacks: CharacterAttack[];
  items: CharacterItem[];
  powers: CharacterPower[];
  spells: CharacterSpell[];
  class_abilities: CharacterClassAbility[];
  conditions: CharacterCondition[];
  resources: CharacterResource[];
  background: {
    story: string | null;
    personality: string | null;
    appearance: string | null;
    goals: string | null;
    allies: string | null;
    enemies: string | null;
    organizations: string | null;
    notes: string | null;
  };
  permissions: {
    can_update: boolean;
    can_delete: boolean;
    can_update_vitals: boolean;
    can_view_private_notes: boolean;
  };
  created_at: string | null;
  updated_at: string | null;
};

// -------------------------------------------------- subir de nível

/** Antes e depois de um número que o nível novo mexe. */
export type LevelUpChange<T> = { before: T; after: T };

/**
 * O que um nível novo numa classe traz — calculado no servidor com a mesma
 * conta da ficha (LevelUpService), para a prévia não prometer o que a ficha
 * não entrega.
 */
export type LevelUpPreview = {
  class: {
    id: number;
    key: string;
    name: string;
    level_before: number;
    level_after: number;
    /** Multiclasse: o 1º nível nesta classe. */
    is_new: boolean;
    book_page: number | null;
  };
  level: LevelUpChange<number>;
  hp: LevelUpChange<number> & { gain: number; overridden: boolean };
  mp: LevelUpChange<number> & { gain: number; overridden: boolean };
  half_level: LevelUpChange<number>;
  training_bonus: LevelUpChange<number>;
  tier: LevelUpChange<string>;
  /** Este nível traz um poder da classe (ou um poder geral no lugar). */
  power_slot: boolean;
  spells: {
    tradition: SpellTradition;
    max_circle: number;
    /** O círculo que abre neste nível, se abrir. */
    new_circle: number | null;
    /** Quantas magias o nível ensina. */
    learns: number;
    /** São as magias iniciais da classe (1º nível nela). */
    initial: boolean;
    /** Bardo e druida: só das três escolas escolhidas. */
    limited_schools: boolean;
  } | null;
  experience: { current: number; required: number };
};

export type LevelUpResult = {
  level: number;
  class_label: string;
  hp: { current: number; max: number };
  mp: { current: number; max: number };
  version: number;
};

// -------------------------------------------------- painel do mestre

export type DashboardCharacter = {
  id: number;
  name: string;
  avatar_url: string | null;
  player: { id: number | null; name: string | null; nickname: string | null };
  race: string | null;
  class_label: string;
  level: number;
  hp: Vitals & { ratio: number };
  mp: Vitals & { ratio: number };
  status: {
    is_down: boolean;
    is_dead: boolean;
    death_threshold: number;
    severity: Severity;
  };
  conditions: CharacterCondition[];
  resources: CharacterResource[];
  updated_at: string | null;
};

export type MasterDashboard = {
  campaign: {
    id: number;
    name: string;
    channel: string;
    master_can_edit_vitals: boolean;
  };
  characters: DashboardCharacter[];
  generated_at: string;
};

// ------------------------------------------------------------- catálogos

export type ReferenceSkill = {
  id: number;
  key: string;
  name: string;
  attribute: AttributeKey;
  only_trained: boolean;
  armor_penalty: boolean;
  allows_specialization: boolean;
  book_page: number | null;
};

export type ReferenceCondition = {
  id: number;
  key: string;
  name: string;
  description: string;
  effect_type: string;
  effect_type_label: string;
  escalates_to_id: number | null;
  severity: number;
  is_incapacitating: boolean;
};

/**
 * Uma escolha dentro de um passo de construção — e, quando ela mesma abre
 * outra escolha, as filhas ('Afinidade Elemental' → água, fogo, vegetação).
 *
 * Os campos numéricos só aparecem em quem os concede: o tamanho Minúsculo do
 * duende traz size, displacement e Força –1; um presente qualquer, nenhum.
 */
export type RaceBuildOption = {
  name: string;
  text?: string;
  choose?: number;
  options?: RaceBuildOption[];
  size?: string;
  displacement?: number;
  attribute_modifiers?: Partial<Record<AttributeKey, number>>;
  free_choices?: number;
  free_choice_bonus?: number;
};

/**
 * Passo de construção de uma raça montável (duende, p. 32 de Heróis de Arton).
 *
 * `choose` é quantas opções o passo pede (três presentes entre doze);
 * `grants_free_choices`, quantos atributos livres ele concede (os dois +1 do
 * passo de dons); `entries`, itens sem nome próprio — a lista de tabus.
 */
export type RaceBuildStep = {
  key: string;
  name: string;
  text?: string;
  choose?: number;
  grants_free_choices?: number;
  options?: RaceBuildOption[];
  entries?: string[];
};

/**
 * Habilidade de raça, do jeito que o catálogo a guarda.
 *
 * `effects` é o que a ficha soma sozinha (o +2 na Defesa do chassi de ferro);
 * o resto é texto que o jogador lê — imunidades, a fonte de energia do golem,
 * a maravilha mecânica do mashin —, e é justamente o que não vira número em
 * lugar nenhum.
 */
export type RaceAbility = {
  name: string;
  text?: string;
  /** O chassi dourado vem de Deuses e Heróis, não de Ameaças de Arton. */
  source?: string;
  creature_type?: string;
  choose?: number;
  options?: RaceBuildOption[];
  effects?: {
    target: string;
    value?: number;
    per_level?: number;
    keys?: string[];
    /** RD que só vale contra alguns tipos de dano (golem de pedra). */
    types?: string[];
  }[];
};

export type ReferenceRace = {
  id: number;
  key: string;
  name: string;
  attribute_modifiers: Partial<Record<AttributeKey, number>> | null;
  /** O que a linha de modificadores não diz: no golem, que ela já é o total. */
  attribute_note: string | null;
  free_choices: number;
  free_choice_bonus: number;
  /** Os +1 não podem empilhar no mesmo atributo (humano, duende). */
  distinct_choices: boolean;
  excluded_attributes: AttributeKey[] | null;
  /**
   * A escolha que muda os modificadores por inteiro: a herança do suraggel ou
   * o tamanho do golem, que também manda no `size` da ficha. Os modificadores
   * da variante são o total, não uma parcela a somar.
   */
  variants: Record<
    string,
    { name: string; attribute_modifiers: Partial<Record<AttributeKey, number>>; size?: string }
  > | null;
  /** Que pergunta o seletor de variante faz; null vale "Herança". */
  variant_label: string | null;
  /** Só raças montáveis: null para quem tem ficha fixa. */
  build_steps: RaceBuildStep[] | null;
  abilities: RaceAbility[] | null;
  creature_type: string | null;
  /** Golem: recebe um poder geral no lugar da origem. */
  skips_origin: boolean;
  default_size: string;
  /** Tamanho e deslocamento do duende saem do passo 2, não da ficha. */
  size_by_choice: boolean;
  default_displacement: number;
  displacement_by_choice: boolean;
  is_common: boolean;
  description: string | null;
};

export type ReferenceClass = {
  id: number;
  key: string;
  name: string;
  short_description: string | null;
  base_hp: number;
  hp_per_level: number;
  mp_per_level: number;
  key_attributes: AttributeKey[] | null;
  fixed_skills: string[] | null;
  extra_skills: number;
  proficiencies: string[] | null;
  spell_tradition: string | null;
  spell_attribute: AttributeKey | null;
};

export type ReferenceOrigin = {
  id: number;
  key: string;
  name: string;
  skills: string[] | null;
  powers: string[] | null;
  unique_power_name: string | null;
  /** Origens regionais têm um benefício fixo em vez da lista de escolher dois. */
  description: string | null;
  items: string | null;
};

export type ReferenceDeity = {
  id: number;
  key: string;
  name: string;
  title: string | null;
  energy: string | null;
  granted_powers: string[] | null;
};

export type ReferenceItem = {
  id: number;
  key: string;
  name: string;
  category: CharacterItem['category'];
  /** Grupo dos alquímicos e esotéricos: preparado, catalisador, veneno… */
  subtype: string | null;
  /** A publicação — desempata itens homônimos de livros diferentes. */
  source: string | null;
  description: string | null;
  price: number | null;
  slots: number;
  proficiency: string | null;
  grip: string | null;
  attack_type: string | null;
  damage: string | null;
  critical_range: number | null;
  critical_multiplier: number | null;
  damage_type: string | null;
  range_category: string | null;
  armor_weight: string | null;
  defense_bonus: number | null;
  armor_penalty: number | null;
  /** Bônus que o item da Forja copia para a ficha. */
  effects: ItemEffect[];
  /** Criado na Forja, e não do livro. */
  is_homebrew: boolean;
  creator_name: string | null;
};

export type ReferenceData = {
  attributes: { value: AttributeKey; label: string; abbreviation: string }[];
  sizes: {
    value: string;
    label: string;
    stealth_modifier: number;
    maneuver_modifier: number;
    space: number;
  }[];
  damage_types: { value: string; label: string; abbreviation: string }[];
  power_types: { value: string; label: string }[];
  item_categories: { value: string; label: string }[];
  note_categories: { value: NoteCategory; label: string }[];
  spell_schools: { value: string; label: string; abbreviation: string }[];
  spell_circle_costs: Record<string, number>;
  xp_table: Record<string, number>;
  map_props?: MapProp[];
  skills: ReferenceSkill[];
  conditions: ReferenceCondition[];
  races: ReferenceRace[];
  classes: ReferenceClass[];
  origins: ReferenceOrigin[];
  deities: ReferenceDeity[];
  items: ReferenceItem[];
};

// ------------------------------------------------ eventos de tempo real

export type VitalsUpdatedEvent = {
  character_id: number;
  hp: Vitals;
  mp: Vitals;
  is_down: boolean;
  updated_at: string | null;
};

export type ConditionsUpdatedEvent = {
  character_id: number;
  conditions: CharacterCondition[];
};

export type ResourcesUpdatedEvent = {
  character_id: number;
  resources: CharacterResource[];
};

export type SummaryUpdatedEvent = {
  character_id: number;
  name: string;
  avatar_url: string | null;
  level: number;
  class_label: string;
};

// ------------------------------------------------------------- calendário

export type SessionStatus = 'scheduled' | 'done' | 'canceled';

/**
 * Uma sessão marcada no calendário da mesa.
 *
 * `starts_at` vem sempre com fuso (ISO 8601 com offset): o app mostra no
 * horário de quem está olhando, e uma data sem offset seria lida como local em
 * cada aparelho — a sessão das 20h apareceria em três horários diferentes numa
 * mesa com gente em fusos distintos.
 */
export type CampaignSession = {
  id: number;
  campaign_id: number;
  title: string;
  starts_at: string;
  duration_minutes: number | null;
  location: string | null;
  notes: string | null;
  status: SessionStatus;
  status_label: string;
  created_by?: { id: number; name: string; nickname: string | null };
  can_edit: boolean;
  created_at: string | null;
};

// ------------------------------------------------------ ordem de iniciativa

/**
 * Uma linha da ordem de iniciativa.
 *
 * Metade dos combatentes não é ficha: o goblin nº 3 entra com nome e número, e
 * `is_npc` diz qual é qual. `user_id` existe para o app saber, sem consultar
 * nada, que aquela vez é do jogador que está olhando a tela.
 */
/** Condição aplicada a um participante do combate. */
export type CombatModifierKey =
  | 'attack'
  | 'damage'
  | 'defense'
  | 'fortitude'
  | 'reflex'
  | 'will'
  | 'skills'
  | 'initiative';

export type CombatCondition = {
  id: string;
  key: string;
  /** Só nos efeitos inventados no painel de efeitos em grupo, que não têm verbete no catálogo. */
  name?: string | null;
  /** Efeito inventado: o que ele faz, para quem não tem ficha onde ler. */
  description?: string | null;
  /** Números do efeito em grupo (attack, damage, defense, fortitude, reflex, will, skills, initiative). */
  mods?: Partial<Record<CombatModifierKey, number>> | null;
  /** Veio do painel de efeitos em grupo: também mora nas fichas dos alvos. */
  group?: boolean;
  duration: number | null;
  applied_at_round: number;
  applied_by_entry_id: string | null;
  notes: string | null;
};

export type CombatEntry = {
  id: string;
  name: string;
  initiative: number;
  character_id: number | null;
  stage_item_id: number | null;
  user_id: number | null;
  avatar_url: string | null;
  is_npc: boolean;
  current_hp: number;
  max_hp: number;
  current_mp: number | null;
  max_mp: number | null;
  temp_hp: number;
  /** Defesa calculada da ficha; só nos personagens. */
  defense?: number | null;
  conditions: CombatCondition[];
};

/**
 * Uma aplicação de dano já feita, guardada para poder ser desfeita.
 *
 * Traz o PV de ANTES, e não só o valor aplicado: dano que bateu no piso ou
 * cura que bateu no teto não voltariam certo por aritmética invertida.
 */
export type CombatDamageLogEntry = {
  id: string;
  entry_id: string;
  entry_name: string;
  amount: number;
  hp_before: number;
  temp_before: number;
  round: number;
  at: string;
};

export type CombatState = {
  active: boolean;
  round: number;
  turn_index: number;
  entries: CombatEntry[];
  current: CombatEntry | null;
  next: CombatEntry | null;
  damage_log: CombatDamageLogEntry[];
  updated_at: string | null;
};

/** Chegada de um aviso de turno pelo canal pessoal do usuário. */
export type CombatTurnEvent = {
  /** 'current' é a vez agora; 'next', o aviso de que ela vem em seguida. */
  kind: 'current' | 'next';
  round: number;
  campaign: { id: number; name: string };
  entry: CombatEntry;
  at: string;
};

// ------------------------------------------------- acervo e palco da mesa

/** O que uma peça do acervo é — muda o filtro da tela e o desenho do cartaz. */
export type StageItemKind = 'npc' | 'place' | 'image' | 'handout' | 'text';

/** Linha de ficha de uma peça: "ND 3", "PV 25", "Autor: irmão Tulio". */
export type StageFact = { label: string; value: string };

/**
 * Peça do acervo do mestre.
 *
 * Só o MASTER recebe este objeto — inclusive `secret_notes`, que existe
 * justamente para não ir ao palco.
 */
/**
 * Pasta do acervo do mestre. A lista vem plana; a árvore sai do `parent_id`.
 * `items_count` conta só as peças diretamente dentro dela.
 */
export type StageFolder = {
  id: number;
  campaign_id: number;
  parent_id: number | null;
  name: string;
  sort_order: number;
  items_count: number;
};

export type StageItem = {
  id: number;
  campaign_id: number;
  /** Pasta do acervo em que a peça está — null na raiz. */
  folder_id: number | null;
  kind: StageItemKind;
  kind_label: string;
  title: string;
  subtitle: string | null;
  body: string | null;
  secret_notes: string | null;
  facts: StageFact[];
  /** Anotação da campanha criada a partir desta peça — null enquanto não foi enviada. */
  published_note_id: number | null;
  attachments?: NoteAttachment[];
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
};

/**
 * O cartaz: o formato único de tudo que vai ao palco.
 *
 * Vem montado do servidor, venha de onde vier — acervo, biblioteca de magias
 * ou ficha de um jogador. A tela de exibição desenha isto e nada mais, então
 * uma fonte nova no controle não pede tela nova na TV.
 */
export type StagePoster = {
  kind: StageItemKind | 'spell' | 'power' | 'item' | 'class_ability';
  kind_label: string;
  title: string;
  subtitle: string | null;
  body: string | null;
  facts: StageFact[];
  tags: string[];
  image_url: string | null;
  gallery: { id: number; url: string; caption: string | null }[];
  file: {
    id: number;
    url: string;
    name: string;
    kind: AttachmentKind;
    kind_label: string;
    mime_type: string | null;
    size_bytes: number | null;
  } | null;
  /** Só nas magias — os aprimoramentos, no formato da ficha. */
  enhancements?: { cost: string; text: string }[];
};

/** O que está no palco da mesa agora. `poster` nulo é a cortina fechada. */
export type StageState = {
  live: boolean;
  poster: StagePoster | null;
  /**
   * A imagem do cartaz ocupa a tela inteira do palco.
   *
   * É estado do palco, e não de cada aparelho: quem liga é o mestre, e a TV da
   * sala e o celular de cada jogador entram e saem juntos. O servidor devolve
   * `false` quando o cartaz no ar não tem imagem, então a tela não precisa
   * checar as duas coisas.
   */
  image_fullscreen: boolean;
  /** O cartaz aberto num modal por cima do tabuleiro. */
  on_board: boolean;
  source: { type: string; id: number | null } | null;
  shown_by: { id: number; name: string; nickname: string | null } | null;
  shown_at: string | null;
};

/** O que a mesa de controle manda exibir — sempre a referência, nunca o conteúdo. */
export type StageSource =
  | { source: 'stage_item'; id: number }
  | { source: 'attachment'; id: number }
  | { source: 'text'; body: string; title?: string }
  | { source: 'catalog_spell'; id: number }
  | { source: 'catalog_power'; id: number }
  | { source: 'catalog_item'; id: number }
  | { source: 'sheet'; kind: ShowcaseKind; character_id: number; id: number };

/** O que o PUT /stage recebe: a fonte e, a partir do tabuleiro, `on_board`. */
export type StageShowPayload = StageSource & { on_board?: boolean };

// ------------------------------------------------------ exibir aos outros

/** Os quatro tipos de item da ficha que podem ser apontados aos outros. */
export type ShowcaseKind = 'power' | 'spell' | 'item' | 'class_ability';

/**
 * O conteúdo exibido, no mesmo formato da ficha.
 *
 * A união é discriminada por `kind`: dentro do modal, checar `kind === 'spell'`
 * já estreita `payload` para `CharacterSpell`, e o TypeScript cobra o caso que
 * faltar quando um quinto tipo aparecer.
 */
export type ShowcaseContent =
  | { kind: 'power'; payload: CharacterPower }
  | { kind: 'spell'; payload: CharacterSpell }
  | { kind: 'item'; payload: CharacterItem }
  | { kind: 'class_ability'; payload: CharacterClassAbility };

/** Chegada de um "Exibir aos outros" pelo canal da plataforma. */
export type ShowcaseEvent = ShowcaseContent & {
  /** Único por exibição — é a chave do aviso e evita repetir o mesmo duas vezes. */
  id: string;
  kind_label: string;
  title: string;
  actor: {
    id: number;
    name: string;
    nickname: string | null;
    avatar_url: string | null;
  };
  character: {
    id: number;
    name: string;
    avatar_url: string | null;
  };
  shared_at: string;
};

// --------------------------------------------------- tabuleiro virtual

/**
 * De onde a peça no tabuleiro tira nome e retrato.
 *
 * `stage_item` é o acervo do mestre — o bestiário que a campanha realmente
 * tem, já com o NPC cadastrado, o retrato e a ficha. `creature` fica para
 * quando existir um catálogo de criaturas da plataforma; `generic` é o
 * marcador sem ficha: um barril, uma armadilha, o corpo caído.
 */
export type TokenEntityType = 'player_character' | 'stage_item' | 'creature' | 'generic' | 'prop';

/** Objeto de cenário pronto (baú, porta, fogueira…) — `/reference/bootstrap`. */
export type MapProp = {
  key: string;
  name: string;
  group: string;
  size: number;
  image_url: string;
};

/** Um efeito ativo numa peça do tabuleiro, como o pop-up da peça o mostra. */
export type TokenEffect = {
  id: string;
  name: string;
  description?: string | null;
  is_buff?: boolean;
  mods?: Partial<Record<CombatModifierKey, number>> | null;
  /** "1 dia", "3 rodadas"… — texto livre. */
  duration?: string | null;
};

export type BattleMapToken = {
  id: number;
  entity_type: TokenEntityType;
  entity_id: number | null;
  position: { x: number; y: number };
  size: number;
  name: string;
  image_url: string | null;
  conditions: string[];
  /** Efeitos ativos da ficha (só personagem); os da criatura vêm da ordem do combate. */
  effects?: TokenEffect[];
  visible: boolean;
  /**
   * Metros andados com uma ação de movimento — o que a leitura do arrasto
   * compara ("6 m de 9 m"). Da ficha, para personagem; do bloco de números
   * do acervo, para criatura, e só na visão do mestre. Null quando não há de
   * onde tirar.
   */
  displacement: number | null;
};

export type AreaEffectShape = 'circle' | 'cone' | 'line' | 'cube';

export type AreaEffect = {
  id: string;
  shape: AreaEffectShape;
  x: number;
  y: number;
  radius?: number;
  length?: number;
  width?: number;
  direction?: number;
  color?: string;
  opacity?: number;
  label?: string;
  /** Presa a esta peça: anda com ela, e some quando ela sai do mapa. */
  token_id?: number;
  /** Rodadas que faltam. Ausente: a área fica até o mestre apagá-la. */
  duration?: number;
  /** Quem age quando a área perde uma rodada — quem a marcou. Do servidor. */
  applied_by_entry_id?: string;
  applied_by_name?: string | null;
};

export type FogRegion = {
  points: { x: number; y: number }[];
};

export type BattleMapGrid = {
  width: number;
  height: number;
  scale: number;
  offset_x: number;
  offset_y: number;
  /** Cor das linhas, `#RRGGBB`. Nula: a do tema. */
  color?: string | null;
  /** Opacidade das linhas, de 0,05 a 1. Nula: a padrão. */
  opacity?: number | null;
  /** Tamanho da imagem de fundo em pixels, quando o servidor conseguiu ler. */
  image_width?: number | null;
  image_height?: number | null;
  /** Onde a imagem cai sobre a grade. Nulo: esticada para cobri-la. */
  image?: BattleMapImageAlignment | null;
};

/**
 * A imagem de fundo presa à grade, em pixels da imagem original.
 *
 * `square_*` é quantos pixels da imagem cabem num quadrado; `origin_*` é o
 * ponto da imagem onde fica o canto de cima à esquerda do quadrado A1 — pode
 * ser negativo ou fracionário.
 */
export type BattleMapImageAlignment = {
  width: number;
  height: number;
  square_width: number;
  square_height: number;
  origin_x: number;
  origin_y: number;
};

export type BattleMapState = {
  id: number | null;
  name: string | null;
  background_url: string | null;
  grid: BattleMapGrid | null;
  fog_regions: FogRegion[];
  area_effects: AreaEffect[];
  tokens: BattleMapToken[];
  state: 'preparing' | 'active' | 'paused' | 'ended' | null;
  /**
   * Este payload é a visão do mestre?
   *
   * Vem do servidor porque é lá que o corte acontece: o jogador nunca recebe
   * o token escondido nem a criatura sob a névoa. A tela usa isto para saber
   * se pode oferecer os controles de mestre, não para decidir o que desenhar
   * — o que chegou já é tudo o que aquela pessoa pode ver.
   */
  is_master_view: boolean;
  updated_at: string | null;
};

/** Uma entrada (positiva) ou saída (negativa) do cofre do grupo, em T$. */
export type CampaignTreasuryEntry = {
  id: number;
  /** Decimal em texto, como o Laravel o serializa: "150.50", "-25.00". */
  amount: string;
  description: string | null;
  user: { id: number; name: string } | null;
  created_at: string | null;
  can_delete: boolean;
};

/** O cofre do grupo: o saldo é a soma de todas as movimentações. */
export type CampaignTreasury = {
  balance: string;
  entries: CampaignTreasuryEntry[];
};
