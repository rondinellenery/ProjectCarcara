export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __SchemaVersion: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          summary?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          summary?: string | null
        }
        Relationships: []
      }
      content_drafts: {
        Row: {
          body: string
          id: string
          image_alt: string
          image_path: string | null
          kind: string
          sort_order: number
          step: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          id?: string
          image_alt?: string
          image_path?: string | null
          kind: string
          sort_order?: number
          step?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          id?: string
          image_alt?: string
          image_path?: string | null
          kind?: string
          sort_order?: number
          step?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      maintenances: {
        Row: {
          created_at: string
          expected_return_at: string | null
          id: string
          kind: string
          reason: string
          responsible: string
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_return_at?: string | null
          id?: string
          kind?: string
          reason?: string
          responsible?: string
          starts_at: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expected_return_at?: string | null
          id?: string
          kind?: string
          reason?: string
          responsible?: string
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      news: {
        Row: {
          image_path?: string | null
          image_alt?: string
          event_at?: string | null
          author_id: string | null
          body: string
          category: string
          created_at: string
          excerpt: string
          id: string
          pinned: boolean
          published: boolean
          published_at: string | null
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body?: string
          category?: string
          created_at?: string
          excerpt?: string
          id?: string
          pinned?: boolean
          published?: boolean
          published_at?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          category?: string
          created_at?: string
          excerpt?: string
          id?: string
          pinned?: boolean
          published?: boolean
          published_at?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      portal_content: {
        Row: {
          body: string
          id: string
          image_alt: string
          image_path: string | null
          kind: string
          sort_order: number
          step: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          id: string
          image_alt?: string
          image_path?: string | null
          kind: string
          sort_order?: number
          step?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          id?: string
          image_alt?: string
          image_path?: string | null
          kind?: string
          sort_order?: number
          step?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "portal_content_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "content_drafts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          character_name: string | null
          created_at: string
          id: string
          nickname: string
          preparation_checklist: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          character_name?: string | null
          created_at?: string
          id: string
          nickname?: string
          preparation_checklist?: string[]
          updated_at?: string
        }
        Update: {
          character_name?: string | null
          created_at?: string
          id?: string
          nickname?: string
          preparation_checklist?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      server_mods: {
        Row: {
          active: boolean
          created_at: string
          description: string
          id: string
          image_alt: string
          image_path: string | null
          name: string
          sort_order: number
          updated_at: string
          workshop_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          image_alt?: string
          image_path?: string | null
          name: string
          sort_order?: number
          updated_at?: string
          workshop_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string
          id?: string
          image_alt?: string
          image_path?: string | null
          name?: string
          sort_order?: number
          updated_at?: string
          workshop_id?: string
        }
        Relationships: []
      }
      server_settings: {
        Row: {
          alert_active: boolean
          alert_message: string | null
          build: string
          closing_time: string
          discord_url: string | null
          game: string
          id: boolean
          max_players: number
          opening_time: string
          server_address: string | null
          public_join_password?: string | null
          server_name: string
          steam_port: number
          timezone: string
          udp_port: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_active?: boolean
          alert_message?: string | null
          build?: string
          closing_time?: string
          discord_url?: string | null
          game?: string
          id?: boolean
          max_players?: number
          opening_time?: string
          server_address?: string | null
          public_join_password?: string | null
          server_name?: string
          steam_port?: number
          timezone?: string
          udp_port?: number
          updated_at?: string
        }
        Update: {
          alert_active?: boolean
          alert_message?: string | null
          build?: string
          closing_time?: string
          discord_url?: string | null
          game?: string
          id?: boolean
          max_players?: number
          opening_time?: string
          server_address?: string | null
          public_join_password?: string | null
          server_name?: string
          steam_port?: number
          timezone?: string
          udp_port?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      publish_content: {
        Args: { draft_id: string; make_public: boolean }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "owner" | "admin" | "moderator" | "organizer" | "player"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__SchemaVersion">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["owner", "admin", "moderator", "organizer", "player"],
    },
  },
} as const

