// Auto-generated types from Supabase — regenerate with:
//   npx supabase gen types typescript --project-id <ID> > src/lib/types/database.types.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type TipoEvento =
  | "RECEBIMENTO"
  | "ENTREGA"
  | "DEVOLUCAO_ORIGEM"
  | "RETORNO"
  | "CONFERENCIA"
  | "ENTREGA_IMPORTACAO";

// Dados da encomenda exibidos na Entrega e no PDF (função encomendas_por_codigos)
export interface EncomendaResumo {
  codigo: string;
  encomenda_id: string;
  nr_entrega: string | null;
  nota_fiscal: string | null;
  nome_pessoa: string | null;
  endereco: string | null;
  bairro: string | null;
  prazo_final: string | null;
  prazo_texto: string | null;
  volumes: number | null;
  vol_nr: number | null;
  romaneio: string | null;
  data_romaneio: string | null;
  placa: string | null;
  remetente: string | null;
  pedido: string | null;
  cep: string | null;
  ponto_referencia: string | null;
}

// Linha do painel de entregas pendentes da tela inicial (painel_entregas_pendentes)
export interface PainelPendenciaLinha {
  dia: string; // YYYY-MM-DD (prazo; vencido/ausente = hoje)
  atrasada: boolean;
  transportadora_id: string;
  transportadora: string;
  encomenda_id: string;
  nr_entrega: string | null;
  nota_fiscal: string | null;
  volumes: number | null;
  vol_nr: number | null;
  nome_pessoa: string | null;
  endereco: string | null;
  bairro: string | null;
  prazo_final: string | null;
  prazo_texto: string | null;
  motorista: string | null;
  rota: string | null;
  disponibilizado_em: string | null;
}

export type StatusOperacao = "EM_ANDAMENTO" | "FINALIZADA";

export interface LinhaExport {
  romaneio: string | null;
  data_romaneio: string | null;
  tipo_encomenda: string;
  tipo_evento: string;
  operacao: string;
  rota: string;
  colaborador: string;
  data_hora: string;
  motorista: string | null;
  codigo: string;
  nr_entrega: string | null;
  placa: string | null;
  status: "OK" | "Override aplicado";
  motivo: string | null;
  duplicado: boolean;
}

export interface DashboardBipagensExport {
  total: number;
  truncado: boolean;
  linhas: LinhaExport[];
}

export interface RankingItem {
  total: number;
  dias_trabalhados: number;
  media_dia: number;
}

export interface DashboardKpis {
  total: number;
  por_dia: { dia: string; total: number }[];
  por_transportadora: { transportadora: string; total: number }[];
  // total = entregas − retornos do motorista
  por_motorista: ({ motorista: string; unicos: number; duplicados: number; retornos: number } & RankingItem)[];
  ranking_colaboradores: ({ colaborador: string } & RankingItem)[];
  por_tipo_evento: { tipo_evento: TipoEvento; total: number }[];
  por_dia_transportadora: { dia: string; transportadora: string; total: number }[];
  heatmap_galpao_tipo: { galpao: string; tipo_evento: TipoEvento; total: number }[];
  por_rota_treemap: { galpao: string; rota: string; total: number; insucesso: number }[];
  funil: {
    recebido: number;
    bipado: number;
    em_rota: number;
    entregue: number;
  };
  sankey_fluxo: {
    recebido: number;
    entregue: number;
    devolvido: number;
    retornado: number;
    em_aberto: number;
  };
  recebimento_total: number;
  entrega_total: number;
  entrega_duplicados_total: number;
  retorno_total: number;
  entrega_liquida_total: number; // Entrega − Retorno
  overrides_aplicados: number;
}

// Entregas de Importação no Dashboard (função dashboard_entregas_importadas)
export interface DashboardImportacao {
  total: number;
  por_dia: { dia: string; total: number }[];
  por_motorista: ({ nome: string } & RankingItem)[];
}

type FiltrosImportacaoArgs = {
  p_data_inicio: string;
  p_data_fim: string;
  p_galpao_ids?: string[] | null;
  p_transportadora_ids?: string[] | null;
  p_operacao_ids?: string[] | null;
  p_colaborador_ids?: string[] | null;
  p_motorista_ids?: string[] | null;
};

export interface Database {
  public: {
    Tables: {
      cidades: {
        Row: {
          id: string;
          nome: string;
          uf: string;
          ativo: boolean;
          criada_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["cidades"]["Row"], "id" | "criada_em">;
        Update: Partial<Database["public"]["Tables"]["cidades"]["Insert"]>;
        Relationships: [];
      };
      galpoes: {
        Row: {
          id: string;
          cidade_id: string;
          nome: string;
          endereco: string | null;
          ativo: boolean;
          criado_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["galpoes"]["Row"], "id" | "criado_em">;
        Update: Partial<Database["public"]["Tables"]["galpoes"]["Insert"]>;
        Relationships: [];
      };
      bairros: {
        Row: {
          id: string;
          cidade_id: string;
          nome: string;
          ativo: boolean;
          criado_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["bairros"]["Row"], "id" | "criado_em">;
        Update: Partial<Database["public"]["Tables"]["bairros"]["Insert"]>;
        Relationships: [];
      };
      transportadoras: {
        Row: {
          id: string;
          nome: string;
          regex_validacao: string | null;
          ativo: boolean;
          criado_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["transportadoras"]["Row"], "id" | "criado_em">;
        Update: Partial<Database["public"]["Tables"]["transportadoras"]["Insert"]>;
        Relationships: [];
      };
      colaboradores: {
        Row: {
          id: string;
          galpao_id: string;
          user_id: string;
          nome: string;
          cpf: string | null;
          email: string;
          papel: "admin" | "gerente" | "colaborador";
          ativo: boolean;
          criado_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["colaboradores"]["Row"], "id" | "criado_em">;
        Update: Partial<Database["public"]["Tables"]["colaboradores"]["Insert"]>;
        Relationships: [];
      };
      motoristas: {
        Row: {
          id: string;
          galpao_id: string;
          nome: string;
          cpf: string | null;
          cnh: string | null;
          placa: string | null;
          telefone: string | null;
          ativo: boolean;
          criado_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["motoristas"]["Row"], "id" | "criado_em">;
        Update: Partial<Database["public"]["Tables"]["motoristas"]["Insert"]>;
        Relationships: [];
      };
      advertencias: {
        Row: {
          id: string;
          motorista_id: string;
          galpao_id: string;
          colaborador_id: string;
          motivo: string;
          data_vigencia: string;
          local: string | null;
          criado_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["advertencias"]["Row"], "id" | "criado_em">;
        Update: Partial<Database["public"]["Tables"]["advertencias"]["Insert"]>;
        Relationships: [];
      };
      rotas: {
        Row: {
          id: string;
          galpao_id: string;
          nome: string;
          ativa: boolean;
          eh_recebimento: boolean;
          criada_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["rotas"]["Row"], "id" | "criada_em" | "eh_recebimento"> & {
          eh_recebimento?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["rotas"]["Insert"]>;
        Relationships: [];
      };
      rota_bairros: {
        Row: {
          rota_id: string;
          bairro_id: string;
          ordem: number;
        };
        Insert: Database["public"]["Tables"]["rota_bairros"]["Row"];
        Update: Partial<Database["public"]["Tables"]["rota_bairros"]["Row"]>;
        Relationships: [];
      };
      operacoes: {
        Row: {
          id: string;
          galpao_id: string;
          transportadora_id: string;
          tipo_evento: TipoEvento;
          data: string;
          colaborador_id: string;
          status: StatusOperacao;
          iniciada_em: string;
          finalizada_em: string | null;
          ativa: boolean;
        };
        Insert: Omit<
          Database["public"]["Tables"]["operacoes"]["Row"],
          "id" | "status" | "iniciada_em" | "ativa"
        > & { ativa?: boolean };
        Update: Partial<Omit<Database["public"]["Tables"]["operacoes"]["Row"], "id" | "iniciada_em">>;
        Relationships: [];
      };
      bipagens: {
        Row: {
          id: string;
          operacao_id: string;
          rota_id: string;
          motorista_id: string | null;
          transportadora_id: string;
          codigo: string;
          tipo_evento: TipoEvento;
          colaborador_id: string;
          bipado_em: string;
          override_aplicado: boolean;
          sincronizado_em: string | null;
          ciclo_fechado: boolean;
          motivo: string | null;
          duplicado: boolean;
          encomenda_id: string | null;
          chave_encomenda: string | null;
        };
        Insert: Omit<
          Database["public"]["Tables"]["bipagens"]["Row"],
          | "id"
          | "bipado_em"
          | "override_aplicado"
          | "ciclo_fechado"
          | "motivo"
          | "duplicado"
          | "encomenda_id"
          | "chave_encomenda"
        > & {
          bipado_em?: string;
          override_aplicado?: boolean;
          ciclo_fechado?: boolean;
          motivo?: string | null;
          duplicado?: boolean;
          encomenda_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["bipagens"]["Insert"]>;
        Relationships: [];
      };
      manifestos: {
        Row: {
          id: string;
          operacao_id: string;
          nome_arquivo: string;
          total_itens: number;
          encontradas: number;
          faltantes: number;
          extras: number;
          importado_em: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["manifestos"]["Row"],
          "id" | "importado_em" | "encontradas" | "faltantes" | "extras"
        > & {
          encontradas?: number;
          faltantes?: number;
          extras?: number;
        };
        Update: Partial<Database["public"]["Tables"]["manifestos"]["Insert"]>;
        Relationships: [];
      };
      manifesto_itens: {
        Row: {
          id: string;
          manifesto_id: string;
          codigo: string;
          descricao: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["manifesto_itens"]["Row"], "id">;
        Update: Partial<Database["public"]["Tables"]["manifesto_itens"]["Insert"]>;
        Relationships: [];
      };
      encomendas: {
        Row: {
          id: string;
          manifesto_id: string;
          operacao_id: string;
          galpao_id: string;
          transportadora_id: string;
          data_importacao: string;
          importado_em: string;
          romaneio: string | null;
          data_romaneio: string | null;
          motorista: string | null;
          placa: string | null;
          remetente: string | null;
          nr_entrega: string | null;
          nome_pessoa: string | null;
          telefone: string | null;
          prazo_texto: string | null;
          prazo_final: string | null;
          situacao: string | null;
          dias_ate_prazo: number | null;
          cep: string | null;
          endereco: string | null;
          ponto_referencia: string | null;
          bairro: string | null;
          cidade_uf: string | null;
          regiao: string | null;
          nome_regiao: string | null;
          nota_fiscal: string | null;
          volumes: number | null;
          vol_nr: number | null;
          pedido: string | null;
          busca: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["encomendas"]["Row"],
          "id" | "data_importacao" | "importado_em" | "busca"
        > & {
          data_importacao?: string;
          importado_em?: string;
        };
        Update: Partial<Database["public"]["Tables"]["encomendas"]["Insert"]>;
        Relationships: [];
      };
      // Entregas de Importação: só consulta, sem vínculo com bipagens/encomendas
      entregas_importadas: {
        Row: {
          id: string;
          operacao_id: string;
          galpao_id: string;
          transportadora_id: string;
          nome_arquivo: string;
          importado_em: string;
          romaneio: string | null;
          data_romaneio: string | null;
          motorista: string | null;
          motorista_login: string | null;
          placa: string | null;
          remetente: string | null;
          nr_entrega: string;
          nome_pessoa: string | null;
          telefone: string | null;
          prazo_texto: string | null;
          prazo_final: string | null;
          situacao: string | null;
          dias_ate_prazo: number | null;
          cep: string | null;
          endereco: string | null;
          ponto_referencia: string | null;
          bairro: string | null;
          cidade_uf: string | null;
          regiao: string | null;
          nome_regiao: string | null;
          nota_fiscal: string | null;
          volumes: number | null;
          vol_nr: number | null;
          pedido: string | null;
          chave: string;
          busca_remessa: string;
          busca_destinatario: string;
          busca_motorista: string;
          busca: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["entregas_importadas"]["Row"],
          | "id"
          | "importado_em"
          | "chave"
          | "busca_remessa"
          | "busca_destinatario"
          | "busca_motorista"
          | "busca"
        >;
        Update: never;
        Relationships: [];
      };
      configuracoes: {
        Row: {
          chave: string;
          valor: string;
          atualizado_em: string;
          atualizado_por: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["configuracoes"]["Row"], "atualizado_em">;
        Update: Partial<Database["public"]["Tables"]["configuracoes"]["Insert"]>;
        Relationships: [];
      };
      auditoria: {
        Row: {
          id: string;
          tipo: string;
          descricao: string;
          usuario_id: string | null;
          dados: Json | null;
          criado_em: string;
        };
        Insert: Omit<Database["public"]["Tables"]["auditoria"]["Row"], "id" | "criado_em">;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      tentar_override: {
        Args: {
          senha_tentativa: string;
          p_codigo: string;
          p_operacao_id: string;
          p_rota_id: string;
        };
        Returns: boolean;
      };
      encomendas_por_codigos: {
        Args: { p_transportadora_id: string; p_codigos: string[] };
        Returns: EncomendaResumo[];
      };
      painel_entregas_pendentes: {
        Args: { p_hoje?: string };
        Returns: PainelPendenciaLinha[];
      };
      contar_entregas_importadas: {
        Args: { p_operacao_ids: string[] };
        Returns: { operacao_id: string; total: number }[];
      };
      entregas_importadas_filtradas: {
        Args: FiltrosImportacaoArgs;
        Returns: Database["public"]["Tables"]["entregas_importadas"]["Row"][];
      };
      dashboard_entregas_importadas: {
        Args: FiltrosImportacaoArgs;
        Returns: DashboardImportacao;
      };
      motoristas_entregas_importadas: {
        Args: Record<string, never>;
        Returns: { nome: string }[];
      };
      pesquisar_bipagens: {
        Args: { p_termo: string };
        Returns: Database["public"]["Tables"]["bipagens"]["Row"][];
      };
      desfazer_bipagem: {
        Args: { p_bipagem_id: string };
        Returns: undefined;
      };
      alterar_senha_override: {
        Args: { p_nova_senha: string };
        Returns: undefined;
      };
      home_entregas_chart: {
        Args: Record<string, never>;
        Returns: Array<{ periodo: string; transportadora: string; total: number }>;
      };
      dashboard_kpis: {
        Args: {
          p_data_inicio: string;
          p_data_fim: string;
          p_galpao_ids?: string[] | null;
          p_transportadora_ids?: string[] | null;
          p_tipos_evento?: TipoEvento[] | null;
          p_operacao_ids?: string[] | null;
          p_rota_ids?: string[] | null;
          p_colaborador_ids?: string[] | null;
          p_motorista_ids?: string[] | null;
        };
        Returns: DashboardKpis;
      };
      dashboard_bipagens_export: {
        Args: {
          p_data_inicio: string;
          p_data_fim: string;
          p_galpao_ids?: string[] | null;
          p_transportadora_ids?: string[] | null;
          p_tipos_evento?: TipoEvento[] | null;
          p_operacao_ids?: string[] | null;
          p_rota_ids?: string[] | null;
          p_colaborador_ids?: string[] | null;
          p_motorista_ids?: string[] | null;
        };
        Returns: DashboardBipagensExport;
      };
    };
    Enums: {
      tipo_evento: TipoEvento;
      status_operacao: StatusOperacao;
    };
  };
}
