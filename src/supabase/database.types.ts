export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.15';
  };
  public: {
    Tables: {
      food_aliases: {
        Row: {
          created_at: string;
          display_name: string;
          is_beverage: boolean;
          name_normalized: string;
          usda_query: string;
        };
        Insert: {
          created_at?: string;
          display_name: string;
          is_beverage?: boolean;
          name_normalized: string;
          usda_query: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          is_beverage?: boolean;
          name_normalized?: string;
          usda_query?: string;
        };
        Relationships: [];
      };
      food_queries: {
        Row: {
          candidates: Json;
          expires_at: string;
          fdc_id: number | null;
          hit_count: number;
          query_normalized: string;
          resolved_at: string;
          score: number | null;
        };
        Insert: {
          candidates?: Json;
          expires_at: string;
          fdc_id?: number | null;
          hit_count?: number;
          query_normalized: string;
          resolved_at?: string;
          score?: number | null;
        };
        Update: {
          candidates?: Json;
          expires_at?: string;
          fdc_id?: number | null;
          hit_count?: number;
          query_normalized?: string;
          resolved_at?: string;
          score?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'food_queries_fdc_id_fkey';
            columns: ['fdc_id'];
            isOneToOne: false;
            referencedRelation: 'foods';
            referencedColumns: ['fdc_id'];
          },
        ];
      };
      foods: {
        Row: {
          calories: number | null;
          carbohydrates: number | null;
          data_type: string | null;
          description: string;
          fat: number | null;
          fdc_id: number;
          fetched_at: string;
          protein: number | null;
          raw: Json | null;
        };
        Insert: {
          calories?: number | null;
          carbohydrates?: number | null;
          data_type?: string | null;
          description: string;
          fat?: number | null;
          fdc_id: number;
          fetched_at?: string;
          protein?: number | null;
          raw?: Json | null;
        };
        Update: {
          calories?: number | null;
          carbohydrates?: number | null;
          data_type?: string | null;
          description?: string;
          fat?: number | null;
          fdc_id?: number;
          fetched_at?: string;
          protein?: number | null;
          raw?: Json | null;
        };
        Relationships: [];
      };
      meal_items: {
        Row: {
          calories: number;
          carbohydrates: number;
          confidence: number | null;
          created_at: string;
          fat: number;
          fdc_id: number | null;
          grams: number;
          id: string;
          meal_id: string;
          name: string;
          position: number;
          protein: number;
          usda_match: string | null;
          usda_query: string | null;
        };
        Insert: {
          calories: number;
          carbohydrates: number;
          confidence?: number | null;
          created_at?: string;
          fat: number;
          fdc_id?: number | null;
          grams: number;
          id?: string;
          meal_id: string;
          name?: string;
          position?: number;
          protein: number;
          usda_match?: string | null;
          usda_query?: string | null;
        };
        Update: {
          calories?: number;
          carbohydrates?: number;
          confidence?: number | null;
          created_at?: string;
          fat?: number;
          fdc_id?: number | null;
          grams?: number;
          id?: string;
          meal_id?: string;
          name?: string;
          position?: number;
          protein?: number;
          usda_match?: string | null;
          usda_query?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'meal_items_fdc_id_fkey';
            columns: ['fdc_id'];
            isOneToOne: false;
            referencedRelation: 'foods';
            referencedColumns: ['fdc_id'];
          },
          {
            foreignKeyName: 'meal_items_meal_id_fkey';
            columns: ['meal_id'];
            isOneToOne: false;
            referencedRelation: 'meals';
            referencedColumns: ['id'];
          },
        ];
      };
      meals: {
        Row: {
          calories: number;
          carbohydrates: number;
          created_at: string;
          eaten_at: string;
          fat: number;
          id: string;
          meal_type: string | null;
          model: string | null;
          protein: number;
          source: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          calories?: number;
          carbohydrates?: number;
          created_at?: string;
          eaten_at?: string;
          fat?: number;
          id?: string;
          meal_type?: string | null;
          model?: string | null;
          protein?: number;
          source?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          calories?: number;
          carbohydrates?: number;
          created_at?: string;
          eaten_at?: string;
          fat?: number;
          id?: string;
          meal_type?: string | null;
          model?: string | null;
          protein?: number;
          source?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'meals_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          carbs_goal: number;
          created_at: string;
          daily_calorie_goal: number;
          fat_goal: number;
          id: string;
          name: string;
          protein_goal: number;
          timezone: string;
          updated_at: string;
        };
        Insert: {
          carbs_goal?: number;
          created_at?: string;
          daily_calorie_goal?: number;
          fat_goal?: number;
          id: string;
          name?: string;
          protein_goal?: number;
          timezone?: string;
          updated_at?: string;
        };
        Update: {
          carbs_goal?: number;
          created_at?: string;
          daily_calorie_goal?: number;
          fat_goal?: number;
          id?: string;
          name?: string;
          protein_goal?: number;
          timezone?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      supplement_intakes: {
        Row: {
          created_at: string;
          id: string;
          scheduled_for: string;
          status: string;
          supplement_id: string;
          taken_at: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          scheduled_for: string;
          status?: string;
          supplement_id: string;
          taken_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          scheduled_for?: string;
          status?: string;
          supplement_id?: string;
          taken_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'supplement_intakes_supplement_id_fkey';
            columns: ['supplement_id'];
            isOneToOne: false;
            referencedRelation: 'supplements';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'supplement_intakes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      supplements: {
        Row: {
          created_at: string;
          dose: number | null;
          dose_unit: string | null;
          id: string;
          is_active: boolean;
          name: string;
          notes: string | null;
          schedule_days: number[];
          schedule_times: string[];
          updated_at: string;
          user_id: string;
          with_meal: boolean;
        };
        Insert: {
          created_at?: string;
          dose?: number | null;
          dose_unit?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          notes?: string | null;
          schedule_days?: number[];
          schedule_times?: string[];
          updated_at?: string;
          user_id: string;
          with_meal?: boolean;
        };
        Update: {
          created_at?: string;
          dose?: number | null;
          dose_unit?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          notes?: string | null;
          schedule_days?: number[];
          schedule_times?: string[];
          updated_at?: string;
          user_id?: string;
          with_meal?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'supplements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      daily_totals: {
        Args: { p_day: string; p_user: string };
        Returns: {
          calories: number;
          carbohydrates: number;
          fat: number;
          meals_count: number;
          protein: number;
        }[];
      };
      increment_query_hit: { Args: { p_query: string }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
