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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          earned_at: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          earned_at?: string
          type: string
          user_id: string
        }
        Update: {
          earned_at?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "achievements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_actions: {
        Row: {
          action_type: string
          admin_id: string
          created_at: string
          id: string
          reason: string | null
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          admin_id: string
          created_at?: string
          id?: string
          reason?: string | null
          target_id: string
          target_type: string
        }
        Update: {
          action_type?: string
          admin_id?: string
          created_at?: string
          id?: string
          reason?: string | null
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmark_collections: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmark_collections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bracket_contenders: {
        Row: {
          bracket_id: string
          image_url: string | null
          label: string
          seed: number
        }
        ComputedFields: never
        Insert: {
          bracket_id: string
          image_url?: string | null
          label: string
          seed: number
        }
        Update: {
          bracket_id?: string
          image_url?: string | null
          label?: string
          seed?: number
        }
        Relationships: [
          {
            foreignKeyName: "bracket_contenders_bracket_id_fkey"
            columns: ["bracket_id"]
            isOneToOne: false
            referencedRelation: "brackets"
            referencedColumns: ["id"]
          },
        ]
      }
      brackets: {
        Row: {
          category_id: string | null
          champion_seed: number | null
          created_at: string
          creator_id: string
          current_round: number
          finished_at: string | null
          id: string
          round_hours: number
          size: number
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          champion_seed?: number | null
          created_at?: string
          creator_id: string
          current_round?: number
          finished_at?: string | null
          id?: string
          round_hours: number
          size: number
          status?: string
          title: string
        }
        Update: {
          category_id?: string | null
          champion_seed?: number | null
          created_at?: string
          creator_id?: string
          current_round?: number
          finished_at?: string | null
          id?: string
          round_hours?: number
          size?: number
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "brackets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brackets_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      card_access_rules: {
        Row: {
          blocked: boolean
          created_at: string
          id: string
          owner_id: string
          show_avatar_3d: boolean | null
          show_bio: boolean | null
          show_dna: boolean | null
          show_play_score: boolean | null
          show_streak: boolean | null
          show_zodiac: boolean | null
          updated_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          created_at?: string
          id?: string
          owner_id: string
          show_avatar_3d?: boolean | null
          show_bio?: boolean | null
          show_dna?: boolean | null
          show_play_score?: boolean | null
          show_streak?: boolean | null
          show_zodiac?: boolean | null
          updated_at?: string
          viewer_id: string
        }
        Update: {
          blocked?: boolean
          created_at?: string
          id?: string
          owner_id?: string
          show_avatar_3d?: boolean | null
          show_bio?: boolean | null
          show_dna?: boolean | null
          show_play_score?: boolean | null
          show_streak?: boolean | null
          show_zodiac?: boolean | null
          updated_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_access_rules_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_access_rules_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      card_comments: {
        Row: {
          body: string
          card_id: string
          created_at: string
          id: string
          moderation_removed_at: string | null
          parent_comment_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          card_id: string
          created_at?: string
          id?: string
          moderation_removed_at?: string | null
          parent_comment_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          body?: string
          card_id?: string
          created_at?: string
          id?: string
          moderation_removed_at?: string | null
          parent_comment_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_comments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "card_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      card_likes: {
        Row: {
          card_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          card_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_likes_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      card_versions: {
        Row: {
          card_id: string
          created_at: string
          id: string
          snapshot: NonNullable<Json>
          theme: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          id?: string
          snapshot: NonNullable<Json>
          theme: string
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
          snapshot?: NonNullable<Json>
          theme?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_versions_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      card_views: {
        Row: {
          card_id: string
          created_at: string
          id: string
          owner_id: string
          viewer_id: string | null
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          id?: string
          owner_id: string
          viewer_id?: string | null
        }
        Update: {
          card_id?: string
          created_at?: string
          id?: string
          owner_id?: string
          viewer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_views_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_views_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_views_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          ai_summary: string | null
          ai_summary_generated_at: string | null
          comment_count: number
          created_at: string
          id: string
          like_count: number
          share_slug: string
          snapshot: Json | null
          theme: string
          share_dna: boolean
          style: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          ai_summary_generated_at?: string | null
          comment_count?: number
          created_at?: string
          id?: string
          like_count?: number
          share_slug?: string
          snapshot?: Json | null
          theme?: string
          share_dna?: boolean
          style?: string
          user_id: string
        }
        Update: {
          ai_summary?: string | null
          ai_summary_generated_at?: string | null
          comment_count?: number
          created_at?: string
          id?: string
          like_count?: number
          share_slug?: string
          snapshot?: Json | null
          theme?: string
          share_dna?: boolean
          style?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          emoji: string | null
          id: string
          is_active: boolean
          label: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          emoji?: string | null
          id?: string
          is_active?: boolean
          label: string
          slug: string
          sort_order?: number
        }
        Update: {
          emoji?: string | null
          id?: string
          is_active?: boolean
          label?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      category_feed_prefs: {
        Row: {
          category_id: string
          updated_at: string
          user_id: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          category_id: string
          updated_at?: string
          user_id: string
          weight?: number
        }
        Update: {
          category_id?: string
          updated_at?: string
          user_id?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "category_feed_prefs_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_feed_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          type: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          anon_handle: string | null
          author_id: string | null
          body: string
          comparison_id: string
          convincing_count: number
          created_at: string
          edited_at: string | null
          funny_count: number
          helpful_count: number
          id: string
          is_anonymous: boolean
          like_count: number
          moderation_removed_at: string | null
          option_id: string
          parent_comment_id: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anon_handle?: string | null
          author_id?: string | null
          body: string
          comparison_id: string
          convincing_count?: number
          created_at?: string
          edited_at?: string | null
          funny_count?: number
          helpful_count?: number
          id?: string
          is_anonymous?: boolean
          like_count?: number
          moderation_removed_at?: string | null
          option_id: string
          parent_comment_id?: string | null
          status?: string
          user_id: string
        }
        Update: {
          anon_handle?: string | null
          author_id?: string | null
          body?: string
          comparison_id?: string
          convincing_count?: number
          created_at?: string
          edited_at?: string | null
          funny_count?: number
          helpful_count?: number
          id?: string
          is_anonymous?: boolean
          like_count?: number
          moderation_removed_at?: string | null
          option_id?: string
          parent_comment_id?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comparison_drafts: {
        Row: {
          category_id: string | null
          created_at: string
          creator_id: string
          id: string
          options: NonNullable<Json>
          prompt: string | null
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          creator_id: string
          id?: string
          options?: NonNullable<Json>
          prompt?: string | null
          updated_at?: string
          visibility?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          creator_id?: string
          id?: string
          options?: NonNullable<Json>
          prompt?: string | null
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "comparison_drafts_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparison_drafts_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comparison_hashtags: {
        Row: {
          comparison_id: string
          hashtag_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          hashtag_id: string
        }
        Update: {
          comparison_id?: string
          hashtag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comparison_hashtags_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparison_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
        ]
      }
      comparison_likes: {
        Row: {
          comparison_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comparison_likes_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparison_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comparison_options: {
        Row: {
          media_removed_at: string | null
          match_outcome: string | null
          claimed_by: string | null
          comparison_id: string
          group_id: string | null
          id: string
          image_checked_at: string | null
          image_credit: string | null
          image_source: string | null
          image_url: string | null
          label: string
          media_type: string | null
          media_url: string | null
          side: string
          statement: string | null
          vote_count: number
        }
        ComputedFields: never
        Insert: {
          media_removed_at?: string | null
          match_outcome?: string | null
          claimed_by?: string | null
          comparison_id: string
          group_id?: string | null
          id?: string
          image_checked_at?: string | null
          image_credit?: string | null
          image_source?: string | null
          image_url?: string | null
          label: string
          media_type?: string | null
          media_url?: string | null
          side: string
          statement?: string | null
          vote_count?: number
        }
        Update: {
          media_removed_at?: string | null
          match_outcome?: string | null
          claimed_by?: string | null
          comparison_id?: string
          group_id?: string | null
          id?: string
          image_checked_at?: string | null
          image_credit?: string | null
          image_source?: string | null
          image_url?: string | null
          label?: string
          media_type?: string | null
          media_url?: string | null
          side?: string
          statement?: string | null
          vote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "comparison_options_claimed_by_fkey"
            columns: ["claimed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparison_options_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparison_options_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      comparison_reposts: {
        Row: {
          comparison_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comparison_reposts_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparison_reposts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comparison_topics: {
        Row: {
          comparison_id: string
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          topic_id: string
        }
        Update: {
          comparison_id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comparison_topics_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparison_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      comparisons: {
        Row: {
          match_id: string | null
          ai_opinion: string | null
          ai_opinion_generated_at: string | null
          angle: string | null
          angle_key: string
          bracket_id: string | null
          caption: string | null
          category_id: string | null
          comment_count: number
          comments_locked: boolean
          correct_side: string | null
          created_at: string
          creator_id: string | null
          expires_at: string | null
          final_result_notified_at: string | null
          fun_fact: string | null
          heat: number
          id: string
          is_anonymous: boolean
          is_onboarding: boolean
          is_sponsored: boolean
          like_count: number
          opens_at: string | null
          parent_id: string | null
          pinned_at: string | null
          poll_layout: string
          post_type: string
          prompt: string | null
          rematch_of_id: string | null
          repost_count: number
          result_void: boolean
          sensitive_content: boolean
          settled_at: string | null
          sponsor_label: string | null
          status: string
          subject: string | null
          topic_key: string | null
          trending_since: string | null
          type_meta: NonNullable<Json>
          verified_at: string | null
          view_count: number
          visibility: string
          vote_count: number
        }
        ComputedFields: never
        Insert: {
          match_id?: string | null
          ai_opinion?: string | null
          ai_opinion_generated_at?: string | null
          angle?: string | null
          angle_key?: string
          bracket_id?: string | null
          caption?: string | null
          category_id?: string | null
          comment_count?: number
          comments_locked?: boolean
          correct_side?: string | null
          created_at?: string
          creator_id?: string | null
          expires_at?: string | null
          final_result_notified_at?: string | null
          fun_fact?: string | null
          heat?: number
          id?: string
          is_anonymous?: boolean
          is_onboarding?: boolean
          is_sponsored?: boolean
          like_count?: number
          opens_at?: string | null
          parent_id?: string | null
          pinned_at?: string | null
          poll_layout?: string
          post_type?: string
          prompt?: string | null
          rematch_of_id?: string | null
          repost_count?: number
          result_void?: boolean
          sensitive_content?: boolean
          settled_at?: string | null
          sponsor_label?: string | null
          status?: string
          subject?: string | null
          topic_key?: string | null
          trending_since?: string | null
          type_meta?: NonNullable<Json>
          verified_at?: string | null
          view_count?: number
          visibility?: string
          vote_count?: number
        }
        Update: {
          match_id?: string | null
          ai_opinion?: string | null
          ai_opinion_generated_at?: string | null
          angle?: string | null
          angle_key?: string
          bracket_id?: string | null
          caption?: string | null
          category_id?: string | null
          comment_count?: number
          comments_locked?: boolean
          correct_side?: string | null
          created_at?: string
          creator_id?: string | null
          expires_at?: string | null
          final_result_notified_at?: string | null
          fun_fact?: string | null
          heat?: number
          id?: string
          is_anonymous?: boolean
          is_onboarding?: boolean
          is_sponsored?: boolean
          like_count?: number
          opens_at?: string | null
          parent_id?: string | null
          pinned_at?: string | null
          poll_layout?: string
          post_type?: string
          prompt?: string | null
          rematch_of_id?: string | null
          repost_count?: number
          result_void?: boolean
          sensitive_content?: boolean
          settled_at?: string | null
          sponsor_label?: string | null
          status?: string
          subject?: string | null
          topic_key?: string | null
          trending_since?: string | null
          type_meta?: NonNullable<Json>
          verified_at?: string | null
          view_count?: number
          visibility?: string
          vote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "comparisons_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "sports_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparisons_bracket_id_fkey"
            columns: ["bracket_id"]
            isOneToOne: false
            referencedRelation: "brackets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparisons_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparisons_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparisons_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comparisons_rematch_of_id_fkey"
            columns: ["rematch_of_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
        ]
      }
      crowd_calls: {
        Row: {
          comparison_id: string
          created_at: string
          option_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          option_id: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          option_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crowd_calls_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crowd_calls_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_feed_topics: {
        Row: {
          custom_feed_id: string
          topic_id: string
        }
        ComputedFields: never
        Insert: {
          custom_feed_id: string
          topic_id: string
        }
        Update: {
          custom_feed_id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_feed_topics_custom_feed_id_fkey"
            columns: ["custom_feed_id"]
            isOneToOne: false
            referencedRelation: "custom_feeds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "custom_feed_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_feeds: {
        Row: {
          created_at: string
          id: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_feeds_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      duel_challenges: {
        Row: {
          category_id: string | null
          challenger_id: string
          challenger_label: string
          challenger_statement: string | null
          comparison_id: string | null
          created_at: string
          id: string
          prompt: string | null
          responded_at: string | null
          status: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          challenger_id: string
          challenger_label: string
          challenger_statement?: string | null
          comparison_id?: string | null
          created_at?: string
          id?: string
          prompt?: string | null
          responded_at?: string | null
          status?: string
          target_user_id?: string | null
        }
        Update: {
          category_id?: string | null
          challenger_id?: string
          challenger_label?: string
          challenger_statement?: string | null
          comparison_id?: string | null
          created_at?: string
          id?: string
          prompt?: string | null
          responded_at?: string | null
          status?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "duel_challenges_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duel_challenges_challenger_id_fkey"
            columns: ["challenger_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duel_challenges_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duel_challenges_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      error_events: {
        Row: {
          context: string | null
          created_at: string
          digest: string | null
          id: number
          message: string
          path: string | null
          source: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          context?: string | null
          created_at?: string
          digest?: string | null
          id?: never
          message: string
          path?: string | null
          source: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          context?: string | null
          created_at?: string
          digest?: string | null
          id?: never
          message?: string
          path?: string | null
          source?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "error_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          created_at: string
          description: string | null
          enabled_for: string[]
          enabled_pct: number
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          enabled_for?: string[]
          enabled_pct?: number
          key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          enabled_for?: string[]
          enabled_pct?: number
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      feed_dismissals: {
        Row: {
          comparison_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_dismissals_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_dismissals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_followee_id_fkey"
            columns: ["followee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          group_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_post_comments: {
        Row: {
          body: string
          created_at: string
          id: string
          parent_comment_id: string | null
          post_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          post_id: string
          status?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          parent_comment_id?: string | null
          post_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_post_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "group_post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "group_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_post_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "group_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_posts: {
        Row: {
          body: string
          comment_count: number
          created_at: string
          group_id: string
          id: string
          like_count: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          comment_count?: number
          created_at?: string
          group_id: string
          id?: string
          like_count?: number
          status?: string
          user_id: string
        }
        Update: {
          body?: string
          comment_count?: number
          created_at?: string
          group_id?: string
          id?: string
          like_count?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          avatar_url: string | null
          created_at: string
          created_by: string | null
          debate_losses: number
          debate_wins: number
          description: string | null
          id: string
          member_count: number
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string | null
          debate_losses?: number
          debate_wins?: number
          description?: string | null
          id?: string
          member_count?: number
          name: string
          slug: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string | null
          debate_losses?: number
          debate_wins?: number
          description?: string | null
          id?: string
          member_count?: number
          name?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hashtags: {
        Row: {
          created_at: string
          id: string
          tag: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tag: string
          use_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          tag?: string
          use_count?: number
        }
        Relationships: []
      }
      image_cache: {
        Row: {
          created_at: string
          credit: string | null
          key: string
          source: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit?: string | null
          key: string
          source?: string | null
          url?: string | null
        }
        Update: {
          created_at?: string
          credit?: string | null
          key?: string
          source?: string | null
          url?: string | null
        }
        Relationships: []
      }
      link_visits: {
        Row: {
          comparison_id: string
          created_at: string
          id: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          id?: string
          source?: string | null
        }
        Update: {
          comparison_id?: string
          created_at?: string
          id?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "link_visits_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
        ]
      }
      mfa_backup_codes: {
        Row: {
          code_hash: string
          created_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mfa_backup_codes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      muted_words: {
        Row: {
          created_at: string
          id: string
          phrase: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phrase: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          phrase?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "muted_words_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mutes: {
        Row: {
          created_at: string
          muted_id: string
          muter_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          muted_id: string
          muter_id: string
        }
        Update: {
          created_at?: string
          muted_id?: string
          muter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mutes_muted_id_fkey"
            columns: ["muted_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mutes_muter_id_fkey"
            columns: ["muter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          read_at: string | null
          recipient_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          read_at?: string | null
          recipient_id: string
          type: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          read_at?: string | null
          recipient_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      passkey_credentials: {
        Row: {
          counter: number
          created_at: string
          credential_id: string
          device_label: string | null
          id: string
          last_used_at: string | null
          public_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          counter?: number
          created_at?: string
          credential_id: string
          device_label?: string | null
          id?: string
          last_used_at?: string | null
          public_key: string
          user_id: string
        }
        Update: {
          counter?: number
          created_at?: string
          credential_id?: string
          device_label?: string | null
          id?: string
          last_used_at?: string | null
          public_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "passkey_credentials_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_cents: number
          created_at: string
          currency: string
          id: string
          kind: string
          reference: string
          status: string
          user_id: string
          wardrobe_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          currency: string
          id?: string
          kind: string
          reference: string
          status?: string
          user_id: string
          wardrobe_item_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          reference?: string
          status?: string
          user_id?: string
          wardrobe_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_wardrobe_item_id_fkey"
            columns: ["wardrobe_item_id"]
            isOneToOne: false
            referencedRelation: "wardrobe_items"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_wiki_tried: {
        Row: {
          comparison_id: string
          tried_at: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          tried_at?: string
        }
        Update: {
          comparison_id?: string
          tried_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "photo_wiki_tried_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: true
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
        ]
      }
      play_answers: {
        Row: {
          comparison_id: string
          correct: boolean | null
          created_at: string
          id: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          correct?: boolean | null
          created_at?: string
          id?: string
          subject: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          correct?: boolean | null
          created_at?: string
          id?: string
          subject?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_answers_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "play_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      play_stats: {
        Row: {
          correct: number
          subject: string
          total: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          correct?: number
          subject: string
          total?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          correct?: number
          subject?: string
          total?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "play_stats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_matches: {
        Row: {
          away_logo: string | null
          away_name: string
          away_score: number | null
          country: string | null
          has_draw: boolean
          home_logo: string | null
          home_name: string
          home_score: number | null
          id: string
          kickoff_at: string
          league: string | null
          provider: string
          provider_ref: string
          sport: string
          status: string
          updated_at: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          away_logo?: string | null
          away_name: string
          away_score?: number | null
          country?: string | null
          has_draw?: boolean
          home_logo?: string | null
          home_name: string
          home_score?: number | null
          id?: string
          kickoff_at: string
          league?: string | null
          provider?: string
          provider_ref: string
          sport: string
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Update: {
          away_logo?: string | null
          away_name?: string
          away_score?: number | null
          country?: string | null
          has_draw?: boolean
          home_logo?: string | null
          home_name?: string
          home_score?: number | null
          id?: string
          kickoff_at?: string
          league?: string | null
          provider?: string
          provider_ref?: string
          sport?: string
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Relationships: []
      }
      duo_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          test_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          test_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          test_id?: string
          user_id?: string
        }
        Relationships: []
      }
      duo_pack_items: {
        Row: {
          comparison_id: string
          pack: string
          position: number
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          pack: string
          position: number
        }
        Update: {
          comparison_id?: string
          pack?: string
          position?: number
        }
        Relationships: []
      }
      duo_packs: {
        Row: {
          hot: boolean
          name: string
          slug: string
          sort: number
          sub: string
        }
        ComputedFields: never
        Insert: {
          hot?: boolean
          name: string
          slug: string
          sort?: number
          sub: string
        }
        Update: {
          hot?: boolean
          name?: string
          slug?: string
          sort?: number
          sub?: string
        }
        Relationships: []
      }
      duo_tests: {
        Row: {
          code: string
          comparison_ids: string[]
          created_at: string
          creator_id: string
          expires_at: string
          id: string
          pack: string
          partner_id: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string
          comparison_ids: string[]
          created_at?: string
          creator_id: string
          expires_at?: string
          id?: string
          pack: string
          partner_id?: string | null
        }
        Update: {
          code?: string
          comparison_ids?: string[]
          created_at?: string
          creator_id?: string
          expires_at?: string
          id?: string
          pack?: string
          partner_id?: string | null
        }
        Relationships: []
      }
      prediction_reports: {
        Row: {
          comparison_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prediction_reports_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prediction_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      predictions: {
        Row: {
          comparison_id: string
          correct: boolean | null
          created_at: string
          id: string
          predicted_option_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          correct?: boolean | null
          created_at?: string
          id?: string
          predicted_option_id: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          correct?: boolean | null
          created_at?: string
          id?: string
          predicted_option_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "predictions_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "predictions_predicted_option_id_fkey"
            columns: ["predicted_option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "predictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      preference_dna: {
        Row: {
          breakdown: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          breakdown?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          breakdown?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preference_dna_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      preference_dna_history: {
        Row: {
          breakdown: NonNullable<Json>
          captured_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          breakdown: NonNullable<Json>
          captured_at?: string
          id?: string
          user_id: string
        }
        Update: {
          breakdown?: NonNullable<Json>
          captured_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "preference_dna_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      preference_signals: {
        Row: {
          category_id: string | null
          label: string
          label_key: string
          opportunities: number
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          label: string
          label_key: string
          opportunities?: number
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          category_id?: string | null
          label?: string
          label_key?: string
          opportunities?: number
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: [
          {
            foreignKeyName: "preference_signals_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preference_signals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_answers: {
        Row: {
          answer: string
          question_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          question_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answer?: string
          question_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_answers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          clip_takedowns: number
          clips_paused_until: string | null
          age_verified_at: string | null
          ai_bio: string | null
          ai_bio_generated_at: string | null
          anonymous_mode: boolean
          avatar_fullbody_url: string | null
          avatar_meta: NonNullable<Json>
          avatar_model_url: string | null
          avatar_renderer: string | null
          avatar_upgrade_prompt_dismissed_at: string | null
          avatar_upgraded_at: string | null
          avatar_url: string | null
          best_call_streak: number
          bio: string | null
          birthdate: string | null
          call_streak: number
          calls_correct: number
          calls_total: number
          card_requires_follow: boolean
          card_visibility: string
          compatibility_visibility: string
          country: string | null
          created_at: string
          current_streak: number
          data_consent: string
          deactivated_at: string | null
          deletion_requested_at: string | null
          discoverable_by_email: boolean
          discoverable_by_phone: boolean
          display_name: string | null
          follower_count: number
          following_count: number
          hide_sensitive_content: boolean
          id: string
          is_admin: boolean
          is_pro: boolean
          is_seed_account: boolean
          last_active_date: string | null
          longest_streak: number
          muted_notification_types: string[]
          onboarding_completed_at: string | null
          play_best_streak: number
          play_streak: number
          predict_best_streak: number
          predict_correct: number
          predict_points: number
          predict_streak: number
          predict_total: number
          preference_visibility: string
          pro_expires_at: string | null
          profile_photo_url: string | null
          reputation: number
          show_avatar_3d: boolean
          show_bio: boolean
          show_dna: boolean
          show_play_score: boolean
          show_streak: boolean
          show_zodiac: boolean
          zodiac_sign: string | null
          social_links: NonNullable<Json>
          social_links_visibility: string
          streak_freezes: number
          suggest_to_others: boolean
          suspended_at: string | null
          terms_accepted_at: string | null
          tour_completed_at: string | null
          username: string
          verification_type: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          clip_takedowns?: number
          clips_paused_until?: string | null
          age_verified_at?: string | null
          ai_bio?: string | null
          ai_bio_generated_at?: string | null
          anonymous_mode?: boolean
          avatar_fullbody_url?: string | null
          avatar_meta?: NonNullable<Json>
          avatar_model_url?: string | null
          avatar_renderer?: string | null
          avatar_upgrade_prompt_dismissed_at?: string | null
          avatar_upgraded_at?: string | null
          avatar_url?: string | null
          best_call_streak?: number
          bio?: string | null
          birthdate?: string | null
          call_streak?: number
          calls_correct?: number
          calls_total?: number
          card_requires_follow?: boolean
          card_visibility?: string
          compatibility_visibility?: string
          country?: string | null
          created_at?: string
          current_streak?: number
          data_consent?: string
          deactivated_at?: string | null
          deletion_requested_at?: string | null
          discoverable_by_email?: boolean
          discoverable_by_phone?: boolean
          display_name?: string | null
          follower_count?: number
          following_count?: number
          hide_sensitive_content?: boolean
          id: string
          is_admin?: boolean
          is_pro?: boolean
          is_seed_account?: boolean
          last_active_date?: string | null
          longest_streak?: number
          muted_notification_types?: string[]
          onboarding_completed_at?: string | null
          play_best_streak?: number
          play_streak?: number
          predict_best_streak?: number
          predict_correct?: number
          predict_points?: number
          predict_streak?: number
          predict_total?: number
          preference_visibility?: string
          pro_expires_at?: string | null
          profile_photo_url?: string | null
          reputation?: number
          show_avatar_3d?: boolean
          show_bio?: boolean
          show_dna?: boolean
          show_play_score?: boolean
          show_streak?: boolean
          show_zodiac?: boolean
          social_links?: NonNullable<Json>
          social_links_visibility?: string
          streak_freezes?: number
          suggest_to_others?: boolean
          suspended_at?: string | null
          terms_accepted_at?: string | null
          tour_completed_at?: string | null
          username: string
          verification_type?: string
          verified_at?: string | null
        }
        Update: {
          clip_takedowns?: number
          clips_paused_until?: string | null
          age_verified_at?: string | null
          ai_bio?: string | null
          ai_bio_generated_at?: string | null
          anonymous_mode?: boolean
          avatar_fullbody_url?: string | null
          avatar_meta?: NonNullable<Json>
          avatar_model_url?: string | null
          avatar_renderer?: string | null
          avatar_upgrade_prompt_dismissed_at?: string | null
          avatar_upgraded_at?: string | null
          avatar_url?: string | null
          best_call_streak?: number
          bio?: string | null
          birthdate?: string | null
          call_streak?: number
          calls_correct?: number
          calls_total?: number
          card_requires_follow?: boolean
          card_visibility?: string
          compatibility_visibility?: string
          country?: string | null
          created_at?: string
          current_streak?: number
          data_consent?: string
          deactivated_at?: string | null
          deletion_requested_at?: string | null
          discoverable_by_email?: boolean
          discoverable_by_phone?: boolean
          display_name?: string | null
          follower_count?: number
          following_count?: number
          hide_sensitive_content?: boolean
          id?: string
          is_admin?: boolean
          is_pro?: boolean
          is_seed_account?: boolean
          last_active_date?: string | null
          longest_streak?: number
          muted_notification_types?: string[]
          onboarding_completed_at?: string | null
          play_best_streak?: number
          play_streak?: number
          predict_best_streak?: number
          predict_correct?: number
          predict_points?: number
          predict_streak?: number
          predict_total?: number
          preference_visibility?: string
          pro_expires_at?: string | null
          profile_photo_url?: string | null
          reputation?: number
          show_avatar_3d?: boolean
          show_bio?: boolean
          show_dna?: boolean
          show_play_score?: boolean
          show_streak?: boolean
          show_zodiac?: boolean
          social_links?: NonNullable<Json>
          social_links_visibility?: string
          streak_freezes?: number
          suggest_to_others?: boolean
          suspended_at?: string | null
          terms_accepted_at?: string | null
          tour_completed_at?: string | null
          username?: string
          verification_type?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_sent_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_sent_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_sent_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recently_viewed: {
        Row: {
          comparison_id: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          comparison_id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recently_viewed_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recently_viewed_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      result_reveals: {
        Row: {
          called_option_id: string | null
          comparison_id: string
          created_at: string
          id: string
          kind: string
          my_option_id: string | null
          my_pct: number | null
          points: number | null
          seen_at: string | null
          streak: number | null
          total_votes: number
          user_id: string
          winner_option_id: string | null
          winner_pct: number | null
        }
        ComputedFields: never
        Insert: {
          called_option_id?: string | null
          comparison_id: string
          created_at?: string
          id?: string
          kind: string
          my_option_id?: string | null
          my_pct?: number | null
          points?: number | null
          seen_at?: string | null
          streak?: number | null
          total_votes?: number
          user_id: string
          winner_option_id?: string | null
          winner_pct?: number | null
        }
        Update: {
          called_option_id?: string | null
          comparison_id?: string
          created_at?: string
          id?: string
          kind?: string
          my_option_id?: string | null
          my_pct?: number | null
          points?: number | null
          seen_at?: string | null
          streak?: number | null
          total_votes?: number
          user_id?: string
          winner_option_id?: string | null
          winner_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "result_reveals_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_comparisons: {
        Row: {
          collection_id: string | null
          comparison_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id?: string | null
          comparison_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          collection_id?: string | null
          comparison_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_comparisons_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "bookmark_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_comparisons_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_comparisons_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      search_history: {
        Row: {
          created_at: string
          id: string
          query: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          query: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          query?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "search_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tier_votes: {
        Row: {
          comparison_id: string
          created_at: string
          option_id: string
          tier: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          option_id: string
          tier: number
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          option_id?: string
          tier?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tier_votes_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tier_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tier_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      topic_follows: {
        Row: {
          created_at: string
          topic_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          topic_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          topic_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "topic_follows_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "topic_follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      topics: {
        Row: {
          category_id: string | null
          created_at: string
          follower_count: number
          id: string
          label: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          follower_count?: number
          id?: string
          label: string
          slug: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          follower_count?: number
          id?: string
          label?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "topics_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      user_outfit: {
        Row: {
          item_id: string | null
          slot: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          item_id?: string | null
          slot: string
          updated_at?: string
          user_id: string
        }
        Update: {
          item_id?: string | null
          slot?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_outfit_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "wardrobe_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_outfit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          created_at: string
          device_label: string | null
          id: string
          ip_hash: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_label?: string | null
          id?: string
          ip_hash?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_label?: string | null
          id?: string
          ip_hash?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_wardrobe: {
        Row: {
          acquired_at: string
          item_id: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          item_id: string
          source: string
          user_id: string
        }
        Update: {
          acquired_at?: string
          item_id?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_wardrobe_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "wardrobe_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_wardrobe_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vote_changes: {
        Row: {
          changed_at: string
          comparison_id: string
          from_option_id: string
          id: string
          reason: string | null
          to_option_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          comparison_id: string
          from_option_id: string
          id?: string
          reason?: string | null
          to_option_id: string
          user_id: string
        }
        Update: {
          changed_at?: string
          comparison_id?: string
          from_option_id?: string
          id?: string
          reason?: string | null
          to_option_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vote_changes_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vote_changes_from_option_id_fkey"
            columns: ["from_option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vote_changes_to_option_id_fkey"
            columns: ["to_option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vote_changes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vote_rankings: {
        Row: {
          comparison_id: string
          created_at: string
          option_id: string
          rank: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          option_id: string
          rank: number
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          option_id?: string
          rank?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vote_rankings_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vote_rankings_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vote_rankings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      votes: {
        Row: {
          comparison_id: string
          created_at: string
          id: string
          is_private: boolean
          option_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comparison_id: string
          created_at?: string
          id?: string
          is_private?: boolean
          option_id: string
          user_id: string
        }
        Update: {
          comparison_id?: string
          created_at?: string
          id?: string
          is_private?: boolean
          option_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "votes_comparison_id_fkey"
            columns: ["comparison_id"]
            isOneToOne: false
            referencedRelation: "comparisons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "comparison_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wardrobe_items: {
        Row: {
          asset_url: string
          created_at: string
          drop_expires_at: string | null
          id: string
          name: string
          price_cents: number | null
          slot: string
          z_index: number
        }
        ComputedFields: never
        Insert: {
          asset_url: string
          created_at?: string
          drop_expires_at?: string | null
          id?: string
          name: string
          price_cents?: number | null
          slot: string
          z_index?: number
        }
        Update: {
          asset_url?: string
          created_at?: string
          drop_expires_at?: string | null
          id?: string
          name?: string
          price_cents?: number | null
          slot?: string
          z_index?: number
        }
        Relationships: []
      }
      webauthn_challenges: {
        Row: {
          challenge: string
          created_at: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          challenge: string
          created_at?: string
          id?: string
          user_id?: string | null
        }
        Update: {
          challenge?: string
          created_at?: string
          id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webauthn_challenges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_comparison_authors: {
        Args: { p_ids: string[] }
        Returns: {
          author_id: string
          author_username: string
          comparison_id: string
        }[]
      }
      admin_get_comments: {
        Args: { p_ids: string[] }
        Returns: {
          body: string
          id: string
          is_anonymous: boolean
          status: string
          user_id: string
          username: string
        }[]
      }
      anon_handle: {
        Args: { p_comparison_id: string; p_user_id: string }
        Returns: string
      }
      bump_play_streak: {
        Args: { p_correct: boolean; p_user_id: string }
        Returns: undefined
      }
      bump_streak: { Args: { p_user_id: string }; Returns: undefined }
      change_vote: {
        Args: {
          p_comparison_id: string
          p_option_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      comment_author_is_blocked: {
        Args: { p_comment_id: string; p_viewer: string }
        Returns: boolean
      }
      compare_dna: { Args: { user_a: string; user_b: string }; Returns: Json }
      compare_users: { Args: { user_a: string; user_b: string }; Returns: Json }
      confirm_age: { Args: { p_birthdate: string }; Returns: boolean }
      create_bracket: {
        Args: {
          p_category_id: string
          p_images: string[]
          p_labels: string[]
          p_round_hours: number
          p_shuffle: boolean
          p_size: number
          p_title: string
        }
        Returns: string
      }
      current_user_is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      edit_comparison: {
        Args: { p_comparison_id: string; p_labels: Json; p_prompt: string }
        Returns: undefined
      }
      find_similar_comparisons: {
        Args: { p_limit?: number; p_prompt: string }
        Returns: {
          id: string
          prompt: string
          similarity: number
        }[]
      }
      find_topic_conflict: {
        Args: {
          p_angle?: string
          p_is_quiz?: boolean
          p_labels: string[]
          p_post_type?: string
          p_prompt?: string
        }
        Returns: Json
      }
      get_admin_daily_stats: {
        Args: { p_days?: number }
        Returns: {
          active_users: number
          comments: number
          comparisons_created: number
          day: string
          new_signups: number
          votes: number
        }[]
      }
      get_admin_summary_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          dau: number
          mau: number
          total_comparisons: number
          total_users: number
          total_votes: number
          wau: number
        }[]
      }
      get_comments: {
        Args: { p_comparison_ids: string[]; p_top_per_comparison?: number }
        Returns: {
          anon_handle: string
          author_avatar_url: string
          author_id: string
          author_username: string
          body: string
          comparison_id: string
          convincing_count: number
          created_at: string
          edited_at: string
          funny_count: number
          helpful_count: number
          id: string
          is_anonymous: boolean
          is_mine: boolean
          like_count: number
          option_id: string
          parent_comment_id: string
        }[]
      }
      get_comparison_insights: {
        Args: { p_comparison_id: string }
        Returns: {
          day: string
          votes: number
        }[]
      }
      get_custom_feed_comparisons: {
        Args: { p_custom_feed_id: string; p_limit?: number }
        Returns: {
          comparison_id: string
        }[]
      }
      get_daily_featured_comparison: {
        Args: { p_min_votes?: number }
        Returns: string
      }
      get_dna_percentiles: {
        Args: { p_user_id: string }
        Returns: {
          percentile: number
          sample_size: number
          slug: string
        }[]
      }
      get_duel_record: {
        Args: { p_user_a: string; p_user_b: string }
        Returns: {
          ties: number
          wins_a: number
          wins_b: number
        }[]
      }
      get_feed_order: {
        Args: { p_exclude?: string[]; p_limit?: number; p_user_id?: string }
        Returns: {
          comparison_id: string
        }[]
      }
      get_global_pulse: {
        Args: { p_comparison_id: string }
        Returns: {
          country: string
          option_id: string
          votes: number
        }[]
      }
      get_leaderboard: {
        Args: {
          p_country?: string
          p_friends_of?: string
          p_limit?: number
          p_subject?: string
        }
        Returns: {
          avatar_url: string
          correct: number
          display_name: string
          profile_photo_url: string
          total: number
          user_id: string
          username: string
        }[]
      }
      get_most_divisive_comparisons: {
        Args: { p_limit?: number }
        Returns: {
          comparison_id: string
        }[]
      }
      get_my_birthdate: { Args: never; Returns: string }
      get_my_anonymous_comparison_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_my_comments: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          comparison_id: string
          created_at: string
          id: string
          is_anonymous: boolean
        }[]
      }
      get_onboarding_deck: {
        Args: { p_category_ids: string[]; p_per_category?: number }
        Returns: {
          comparison_id: string
        }[]
      }
      get_onboarding_stats: {
        Args: { p_user_id: string }
        Returns: {
          preferences_discovered: number
          votes_cast: number
        }[]
      }
      get_play_queue: {
        Args: { p_limit?: number; p_mode: string; p_subject?: string }
        Returns: {
          comparison_id: string
        }[]
      }
      get_push_config: {
        Args: Record<PropertyKey, never>
        Returns: {
          secret: string
          vapid_private: string
          vapid_public: string
          vapid_subject: string
        }[]
      }
      get_ranked_ballots: {
        Args: { p_comparison_id: string }
        Returns: {
          option_id: string
          rank: number
          voter_seq: number
        }[]
      }
      get_recent_reposts_from_followed: {
        Args: { p_limit?: number; p_user_id: string }
        Returns: {
          comparison_id: string
          reposted_at: string
          reposter_username: string
        }[]
      }
      get_trending_comparisons: {
        Args: { p_category_id?: string; p_limit?: number }
        Returns: {
          comparison_id: string
        }[]
      }
      get_trivia_subject_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          n: number
          subject: string
        }[]
      }
      get_user_rank: {
        Args: { p_subject?: string; p_user_id: string }
        Returns: {
          avatar_url: string
          correct: number
          display_name: string
          profile_photo_url: string
          rank_position: number
          total: number
          user_id: string
          username: string
        }[]
      }
      get_vote_change_count: {
        Args: { p_comparison_id: string }
        Returns: number
      }
      increment_comparison_view: {
        Args: { p_comparison_id: string }
        Returns: undefined
      }
      is_blocked: { Args: { p_a: string; p_b: string }; Returns: boolean }
      log_error_event: {
        Args: {
          p_context?: string
          p_digest?: string
          p_message: string
          p_path?: string
          p_source: string
          p_user_agent?: string
        }
        Returns: undefined
      }
      mark_reveals_seen: { Args: { p_ids: string[] }; Returns: undefined }
      my_comparison_ids: { Args: { p_ids: string[] }; Returns: string[] }
      normalize_topic_text: { Args: { p: string }; Returns: string }
      owns_comparison: { Args: { p_comparison_id: string }; Returns: boolean }
      photo_queue: { Args: { p_limit?: number }; Returns: string[] }
      post_scheduled_now: { Args: { p_id: string }; Returns: undefined }
      prediction_leaderboard: {
        Args: { p_limit?: number }
        Returns: {
          accuracy: number
          avatar_url: string
          points: number
          streak: number
          total: number
          user_id: string
          username: string
        }[]
      }
      admin_take_down_clip: { Args: { p_option_id: string }; Returns: undefined }
      duo_answer: { Args: { p_comparison: string; p_option: string; p_test: string }; Returns: undefined }
      duo_create: { Args: { p_ids?: string[]; p_pack: string }; Returns: string }
      duo_invite: {
        Args: { p_code: string }
        Returns: {
          creator_avatar: string | null
          creator_username: string
          expired: boolean
          has_partner: boolean
          is_member: boolean
          pack: string
          pack_name: string
          test_id: string
        }[]
      }
      duo_join: { Args: { p_code: string }; Returns: string }
      duo_nudge: { Args: { p_test: string }; Returns: undefined }
      duo_state: { Args: { p_test: string }; Returns: Json }
      feature_on: { Args: { p_key: string }; Returns: boolean }
      search_sports_matches: {
        Args: { p_limit?: number; p_mode?: string; p_q: string }
        Returns: Database["public"]["Tables"]["sports_matches"]["Row"][]
      }
      prediction_report_count: { Args: { p_id: string }; Returns: number }
      recent_comment_count: { Args: { p_user_id: string }; Returns: number }
      recent_comparison_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      record_play_answer: {
        Args: { p_comparison_id: string; p_correct: boolean; p_subject: string }
        Returns: undefined
      }
      record_prediction: {
        Args: { p_comparison_id: string; p_predicted_option_id: string }
        Returns: boolean
      }
      record_recently_viewed: {
        Args: { p_comparison_id: string }
        Returns: undefined
      }
      cancel_scheduled: { Args: { p_id: string }; Returns: undefined }
      reschedule_comparison: {
        Args: { p_expires_at: string; p_id: string; p_opens_at: string }
        Returns: undefined
      }
      respond_to_duel_challenge: {
        Args: {
          p_accept: boolean
          p_challenge_id: string
          p_option_label?: string
          p_statement?: string
        }
        Returns: string
      }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_user_agent?: string
        }
        Returns: undefined
      }
      set_anonymous_mode: { Args: { p_on: boolean }; Returns: undefined }
      set_last_vote_change_reason: {
        Args: { p_comparison_id: string; p_reason: string }
        Returns: undefined
      }
      set_vote_privacy: {
        Args: { p_comparison_id: string; p_private: boolean }
        Returns: undefined
      }
      settle_prediction: {
        Args: { p_id: string; p_option_id: string }
        Returns: undefined
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      submit_ranked_vote: {
        Args: { p_comparison_id: string; p_ranked_option_ids: string[] }
        Returns: undefined
      }
      submit_tier_list: {
        Args: { p_id: string; p_option_ids: string[]; p_tiers: number[] }
        Returns: string
      }
      sweep_expired_comparisons: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      tier_list_results: {
        Args: { p_id: string }
        Returns: {
          avg_tier: number
          lists: number
          my_tier: number
          option_id: string
        }[]
      }
      topic_key_for: {
        Args: {
          p_is_quiz?: boolean
          p_labels: string[]
          p_post_type?: string
          p_prompt?: string
        }
        Returns: string
      }
      wiki_photo_queue: { Args: { p_limit?: number }; Returns: string[] }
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
