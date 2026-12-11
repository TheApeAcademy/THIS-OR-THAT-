import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCustomFeedsAction } from "@/lib/actions/customFeeds";
import { getFollowedTopicsAction } from "@/lib/actions/topics";
import { CustomFeedManager } from "@/components/CustomFeedManager";

export const dynamic = "force-dynamic";

export default async function FeedsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [feeds, followedTopics] = await Promise.all([getCustomFeedsAction(), getFollowedTopicsAction()]);

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-4">
      <div>
        <h1 className="page-title">My feeds</h1>
        <p className="mt-1.5 text-[14px] text-text-secondary">Mix topics and hashtags into your own tab on Home.</p>
      </div>
      <CustomFeedManager initialFeeds={feeds} followedTopics={followedTopics} />
    </div>
  );
}
