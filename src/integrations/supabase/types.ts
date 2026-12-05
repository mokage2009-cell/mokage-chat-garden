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
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      chat_messages: {
        Row: {
          body: string
          call_duration_sec: number | null
          call_status: string | null
          call_type: string | null
          context: string
          created_at: string
          id: string
          media_type: string | null
          media_url: string | null
          scope_id: string
          sender_login_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          call_duration_sec?: number | null
          call_status?: string | null
          call_type?: string | null
          context: string
          created_at?: string
          id?: string
          media_type?: string | null
          media_url?: string | null
          scope_id: string
          sender_login_id: string
        }
        Update: {
          body?: string
          call_duration_sec?: number | null
          call_status?: string | null
          call_type?: string | null
          context?: string
          created_at?: string
          id?: string
          media_type?: string | null
          media_url?: string | null
          scope_id?: string
          sender_login_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_sender_login_id_fkey"
            columns: ["sender_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
      communities: {
        Row: {
          avatar_image_url: string | null
          created_at: string
          description: string
          dissolved_at: string | null
          header_image_url: string | null
          id: string
          join_mode: string
          name: string
          owner_login_id: string
          owner_message: string
        }
        ComputedFields: never
        Insert: {
          avatar_image_url?: string | null
          created_at?: string
          description?: string
          dissolved_at?: string | null
          header_image_url?: string | null
          id?: string
          join_mode?: string
          name: string
          owner_login_id: string
          owner_message?: string
        }
        Update: {
          avatar_image_url?: string | null
          created_at?: string
          description?: string
          dissolved_at?: string | null
          header_image_url?: string | null
          id?: string
          join_mode?: string
          name?: string
          owner_login_id?: string
          owner_message?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_owner_login_id_fkey"
            columns: ["owner_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
      community_chat_rooms: {
        Row: {
          community_id: string
          created_at: string
          deleted_at: string | null
          id: string
          last_message_at: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          last_message_at?: string | null
          name: string
        }
        Update: {
          community_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          last_message_at?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_chat_rooms_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_memberships: {
        Row: {
          applicant_login_id: string
          community_id: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          applicant_login_id: string
          community_id: string
          created_at?: string
          id?: string
          role?: string
        }
        Update: {
          applicant_login_id?: string
          community_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_memberships_applicant_login_id_fkey"
            columns: ["applicant_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
          {
            foreignKeyName: "community_memberships_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      deleted_user_ids: {
        Row: {
          deleted_at: string
          login_id: string
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string
          login_id: string
        }
        Update: {
          deleted_at?: string
          login_id?: string
        }
        Relationships: []
      }
      feature_reads: {
        Row: {
          feature: string
          seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          feature: string
          seen_at?: string
          user_id: string
        }
        Update: {
          feature?: string
          seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      friend_posts: {
        Row: {
          author_login_id: string
          created_at: string
          id: string
          message: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_login_id: string
          created_at?: string
          id?: string
          message?: string
          title: string
        }
        Update: {
          author_login_id?: string
          created_at?: string
          id?: string
          message?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_posts_author_login_id_fkey"
            columns: ["author_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
      friend_requests: {
        Row: {
          applicant_login_id: string
          conversation_scope_id: string | null
          created_at: string
          id: string
          post_id: string | null
          status: string
          target_login_id: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_login_id: string
          conversation_scope_id?: string | null
          created_at?: string
          id?: string
          post_id?: string | null
          status?: string
          target_login_id?: string | null
        }
        Update: {
          applicant_login_id?: string
          conversation_scope_id?: string | null
          created_at?: string
          id?: string
          post_id?: string | null
          status?: string
          target_login_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "friend_requests_applicant_login_id_fkey"
            columns: ["applicant_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
          {
            foreignKeyName: "friend_requests_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "friend_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_target_login_id_fkey"
            columns: ["target_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
      gallery_items: {
        Row: {
          batch_id: string
          created_at: string
          id: string
          kind: string
          sender_login_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          id?: string
          kind: string
          sender_login_id: string
          url: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          id?: string
          kind?: string
          sender_login_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "gallery_items_sender_login_id_fkey"
            columns: ["sender_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
      guest_members: {
        Row: {
          active: boolean
          banned_until: string | null
          guest_id: string
          last_seen: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          banned_until?: string | null
          guest_id: string
          last_seen?: string
          room_id: string
        }
        Update: {
          active?: boolean
          banned_until?: string | null
          guest_id?: string
          last_seen?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_members_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guest_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "guest_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_messages: {
        Row: {
          body: string
          created_at: string
          guest_id: string
          id: number
          media: NonNullable<Json>
          room_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          guest_id: string
          id?: never
          media?: NonNullable<Json>
          room_id: string
        }
        Update: {
          body?: string
          created_at?: string
          guest_id?: string
          id?: never
          media?: NonNullable<Json>
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_messages_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guest_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "guest_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_rooms: {
        Row: {
          allowed: string[]
          capacity: number | null
          created_at: string
          description: string
          id: string
          name: string
          owner_id: string
          password_hash: string | null
        }
        ComputedFields: never
        Insert: {
          allowed?: string[]
          capacity?: number | null
          created_at?: string
          description?: string
          id?: string
          name: string
          owner_id: string
          password_hash?: string | null
        }
        Update: {
          allowed?: string[]
          capacity?: number | null
          created_at?: string
          description?: string
          id?: string
          name?: string
          owner_id?: string
          password_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_rooms_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "guest_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_sessions: {
        Row: {
          age: number | null
          avatar_path: string | null
          created_at: string
          display_name: string
          header_path: string | null
          id: string
          last_seen: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          avatar_path?: string | null
          created_at?: string
          display_name?: string
          header_path?: string | null
          id?: string
          last_seen?: string
          token_hash: string
        }
        Update: {
          age?: number | null
          avatar_path?: string | null
          created_at?: string
          display_name?: string
          header_path?: string | null
          id?: string
          last_seen?: string
          token_hash?: string
        }
        Relationships: []
      }
      guest_uploads: {
        Row: {
          created_at: string
          guest_id: string
          kind: string
          mime: string
          path: string
          room_id: string | null
          size_bytes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guest_id: string
          kind: string
          mime: string
          path: string
          room_id?: string | null
          size_bytes: number
        }
        Update: {
          created_at?: string
          guest_id?: string
          kind?: string
          mime?: string
          path?: string
          room_id?: string | null
          size_bytes?: number
        }
        Relationships: [
          {
            foreignKeyName: "guest_uploads_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guest_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_uploads_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "guest_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      image_requests: {
        Row: {
          created_at: string
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          actor_login_id: string | null
          body: string
          created_at: string
          id: string
          is_read: boolean
          recipient_login_id: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_login_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          recipient_login_id: string
          title: string
          type: string
        }
        Update: {
          actor_login_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          recipient_login_id?: string
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_login_id_fkey"
            columns: ["actor_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
          {
            foreignKeyName: "notifications_recipient_login_id_fkey"
            columns: ["recipient_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_number: number
          age: number | null
          avatar_image_url: string | null
          bio: string
          display_name: string
          gender: string
          header_image_url: string | null
          hobbies: string[]
          login_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_number: number
          age?: number | null
          avatar_image_url?: string | null
          bio?: string
          display_name: string
          gender?: string
          header_image_url?: string | null
          hobbies?: string[]
          login_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_number?: number
          age?: number | null
          avatar_image_url?: string | null
          bio?: string
          display_name?: string
          gender?: string
          header_image_url?: string | null
          hobbies?: string[]
          login_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      timeline_posts: {
        Row: {
          author_login_id: string
          community_ids: string[]
          created_at: string
          id: string
          media: NonNullable<Json>
          message: string
          title: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_login_id: string
          community_ids?: string[]
          created_at?: string
          id?: string
          media?: NonNullable<Json>
          message?: string
          title: string
          visibility?: string
        }
        Update: {
          author_login_id?: string
          community_ids?: string[]
          created_at?: string
          id?: string
          media?: NonNullable<Json>
          message?: string
          title?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "timeline_posts_author_login_id_fkey"
            columns: ["author_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
      user_feedback: {
        Row: {
          created_at: string
          id: string
          message: string
          sender_login_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          sender_login_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          sender_login_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_feedback_sender_login_id_fkey"
            columns: ["sender_login_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["login_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_community_member: {
        Args: { p_actor_login_id: string; p_membership_id: string }
        Returns: undefined
      }
      are_friends: { Args: { a: string; b: string }; Returns: boolean }
      can_access_chat: {
        Args: { p_context: string; p_scope: string }
        Returns: boolean
      }
      can_receive_chat_topic: { Args: { p_topic: string }; Returns: boolean }
      create_community_chat_room: {
        Args: {
          p_actor_login_id: string
          p_community_id: string
          p_name: string
        }
        Returns: string
      }
      current_login_id: { Args: Record<PropertyKey, never>; Returns: string }
      delete_community_chat_room: {
        Args: { p_actor_login_id: string; p_room_id: string }
        Returns: undefined
      }
      dissolve_community: {
        Args: { p_actor_login_id: string; p_community_id: string }
        Returns: undefined
      }
      feature_badges: { Args: { p_open?: string }; Returns: Json }
      guest_chat: {
        Args: { p_action: string; p_payload?: Json; p_token: string }
        Returns: Json
      }
      guest_room_public: { Args: { p_id: string }; Returns: Json }
      image_quota: { Args: Record<PropertyKey, never>; Returns: number }
      is_app_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member_of_any: {
        Args: { p_ids: string[]; p_login: string }
        Returns: boolean
      }
      leave_community: { Args: { p_community_id: string }; Returns: undefined }
      reject_community_member: {
        Args: { p_actor_login_id: string; p_membership_id: string }
        Returns: undefined
      }
      remove_friend: { Args: { p_other_login_id: string }; Returns: undefined }
      reserve_image_generation: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      update_community_join_mode: {
        Args: {
          p_actor_login_id: string
          p_community_id: string
          p_join_mode: string
        }
        Returns: undefined
      }
      update_community_owner_profile: {
        Args: {
          p_actor_login_id: string
          p_avatar_image_url: string
          p_community_id: string
          p_header_image_url: string
          p_name: string
          p_owner_message: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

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
    Enums: {},
  },
} as const
