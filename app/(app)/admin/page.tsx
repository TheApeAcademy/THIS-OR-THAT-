import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminReportList, type AdminReportRow } from "@/components/AdminReportList";
import { AdminTabs } from "@/components/AdminTabs";
import { AdminMetrics } from "@/components/AdminMetrics";
import { AdminAuditLog } from "@/components/AdminAuditLog";
import { AdminVerifyUser } from "@/components/AdminVerifyUser";
import { AdminFeatureFlags } from "@/components/AdminFeatureFlags";
import { getAdminMetricsAction, getAdminAuditLogAction, getFeatureFlagsAction } from "@/lib/actions/admin";

export const dynamic = "force-dynamic";

interface ReportRow {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  created_at: string;
  reporter_id: string;
  profiles: { username: string } | null;
}

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: me } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!me?.is_admin) redirect("/home");

  const { data: reports } = await supabase
    .from("reports")
    .select("id, target_type, target_id, reason, details, created_at, reporter_id, profiles!reports_reporter_id_fkey(username)")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(50)
    .returns<ReportRow[]>();

  const list = reports ?? [];
  const commentIds = list.filter((r) => r.target_type === "comment").map((r) => r.target_id);
  const comparisonIds = list.filter((r) => r.target_type === "comparison").map((r) => r.target_id);
  const profileIds = list.filter((r) => r.target_type === "profile").map((r) => r.target_id);
  const optionIds = list.filter((r) => r.target_type === "option").map((r) => r.target_id);
  const { data: reportedOptions } = optionIds.length
    ? await supabase
        .from("comparison_options")
        .select("id, label, media_url, media_removed_at, comparison_id, comparisons!comparison_options_comparison_id_fkey(prompt)")
        .in("id", optionIds)
    : { data: [] };
  const optionMap = new Map((reportedOptions ?? []).map((o) => [o.id, o]));
  const { data: clipAuthors } = reportedOptions?.length
    ? await supabase.rpc("admin_comparison_authors", { p_ids: reportedOptions.map((o) => o.comparison_id) })
    : { data: [] as { comparison_id: string; author_id: string; author_username: string }[] };
  const clipAuthorMap = new Map((clipAuthors ?? []).map((a) => [a.comparison_id, a]));

  const [{ data: comments }, { data: comparisons }, { data: profiles }, { data: comparisonAuthors }] = await Promise.all([
    commentIds.length
      ? // Moderators see through masks: admin_get_comments returns the real author.
        supabase.rpc("admin_get_comments", { p_ids: commentIds })
      : Promise.resolve({
          data: [] as { id: string; body: string; status: string; user_id: string; username: string | null; is_anonymous: boolean }[],
        }),
    comparisonIds.length
      ? supabase
          .from("comparisons")
          .select("id, prompt, status, creator_id, comparison_options!comparison_options_comparison_id_fkey(side, label)")
          .in("id", comparisonIds)
      : Promise.resolve({
          data: [] as {
            id: string;
            prompt: string | null;
            status: string;
            creator_id: string | null;
            comparison_options: { side: string; label: string }[];
          }[],
        }),
    profileIds.length
      ? supabase.from("profiles").select("id, username, suspended_at").in("id", profileIds)
      : Promise.resolve({ data: [] as { id: string; username: string; suspended_at: string | null }[] }),
    // Moderators see through anonymous debates too.
    comparisonIds.length
      ? supabase.rpc("admin_comparison_authors", { p_ids: comparisonIds })
      : Promise.resolve({ data: [] as { comparison_id: string; author_id: string; author_username: string }[] }),
  ]);
  const authorMap = new Map((comparisonAuthors ?? []).map((a) => [a.comparison_id, a]));

  const commentMap = new Map((comments ?? []).map((c) => [c.id, c]));
  const comparisonMap = new Map((comparisons ?? []).map((c) => [c.id, c]));
  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const rows: AdminReportRow[] = list.map((r) => {
    const base = {
      id: r.id,
      reason: r.reason,
      details: r.details,
      createdAt: r.created_at,
      reporterUsername: r.profiles?.username ?? "unknown",
    };

    if (r.target_type === "comment") {
      const c = commentMap.get(r.target_id);
      return {
        ...base,
        targetType: "comment" as const,
        targetId: r.target_id,
        preview: c?.body ?? "(comment not found)",
        authorUsername: c?.username ? `${c.username}${c.is_anonymous ? " (masked)" : ""}` : null,
        authorId: c?.user_id ?? null,
        alreadyRemoved: c?.status === "removed",
      };
    }

    if (r.target_type === "comparison") {
      const c = comparisonMap.get(r.target_id);
      const labels = [...(c?.comparison_options ?? [])]
        .sort((x, y) => x.side.localeCompare(y.side))
        .map((o) => o.label)
        .join(" vs ");
      return {
        ...base,
        targetType: "comparison" as const,
        targetId: r.target_id,
        preview: c ? `${labels}${c.prompt ? ` - ${c.prompt}` : ""}` : "(comparison not found)",
        authorUsername: authorMap.get(r.target_id)?.author_username ?? null,
        authorId: authorMap.get(r.target_id)?.author_id ?? c?.creator_id ?? null,
        alreadyRemoved: c?.status === "removed",
      };
    }

    if (r.target_type === "option") {
      const o = optionMap.get(r.target_id);
      const author = o ? clipAuthorMap.get(o.comparison_id) : undefined;
      return {
        ...base,
        targetType: "option" as const,
        targetId: r.target_id,
        preview: o ? `Clip: ${o.label}${o.comparisons?.prompt ? ` - ${o.comparisons.prompt}` : ""}` : "(clip not found)",
        mediaUrl: o?.media_url ?? null,
        authorUsername: author?.author_username ?? null,
        authorId: author?.author_id ?? null,
        alreadyRemoved: !!o?.media_removed_at,
      };
    }

    if (r.target_type === "app") {
      return {
        ...base,
        targetType: "app" as const,
        targetId: r.target_id,
        preview: "Problem with the app",
        authorUsername: null,
        authorId: null,
        alreadyRemoved: false,
      };
    }

    const p = profileMap.get(r.target_id);
    return {
      ...base,
      targetType: "profile" as const,
      targetId: r.target_id,
      preview: p ? `@${p.username}` : "(profile not found)",
      authorUsername: p?.username ?? null,
      authorId: p?.id ?? null,
      alreadyRemoved: false,
      alreadySuspended: !!p?.suspended_at,
    };
  });

  const [{ daily, summary }, auditActions, featureFlags, { data: errorEvents }] = await Promise.all([
    getAdminMetricsAction(),
    getAdminAuditLogAction(),
    getFeatureFlagsAction(),
    supabase
      .from("error_events")
      .select("id, created_at, source, message, path, context")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-4">
      <h1 className="page-title">Admin</h1>
      <AdminTabs
        reports={
          <div className="space-y-3">
            <p className="text-sm text-text-secondary">
              {rows.length} open {rows.length === 1 ? "report" : "reports"}.
            </p>
            <AdminReportList reports={rows} />
          </div>
        }
        metrics={<AdminMetrics daily={daily} summary={summary} />}
        audit={<AdminAuditLog actions={auditActions} />}
        verify={<AdminVerifyUser />}
        flags={<AdminFeatureFlags flags={featureFlags} />}
        errors={
          <div className="space-y-2">
            <p className="text-sm text-text-secondary">
              Last {errorEvents?.length ?? 0} errors (server + client, kept 30 days).
            </p>
            {(errorEvents ?? []).map((e) => (
              <div key={e.id} className="rounded-xl border border-border bg-surface-raised p-3 text-xs">
                <div className="flex justify-between text-text-secondary">
                  <span className="font-semibold uppercase">{e.source}</span>
                  <span>{new Date(e.created_at).toLocaleString("en")}</span>
                </div>
                <p className="mt-1 break-words font-mono text-text-primary">{e.message}</p>
                {e.path && <p className="mt-1 text-text-secondary">{e.path}</p>}
                {e.context && <p className="mt-0.5 break-words text-text-secondary/80">{e.context}</p>}
              </div>
            ))}
          </div>
        }
      />
    </div>
  );
}
