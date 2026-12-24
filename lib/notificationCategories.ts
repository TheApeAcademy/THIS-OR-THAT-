// Not in the action file: a "use server" file that exports anything but async
// functions breaks every server action on the pages that load it.
export const NOTIFICATION_CATEGORIES = [
  { key: "likes", label: "Likes", types: ["like_comparison", "like_card"] },
  { key: "comments", label: "Comments & replies", types: ["comment_comparison", "comment_card", "reply_comment"] },
  { key: "follows", label: "New followers", types: ["follow"] },
  { key: "mentions", label: "Mentions", types: ["mention"] },
  { key: "card_views", label: "Card views", types: ["card_view"] },
  { key: "debate_results", label: "Debate results", types: ["debate_result", "debate_result_creator", "prediction_settle", "poll_live"] },
  {
    key: "duels",
    label: "Duels",
    types: ["duel_challenge_received", "duel_challenge_accepted", "duel_challenge_declined"],
  },
] as const;

export type NotificationCategoryKey = (typeof NOTIFICATION_CATEGORIES)[number]["key"];
