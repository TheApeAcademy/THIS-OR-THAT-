import { SignOutButton } from "@/components/SignOutButton";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isProActive } from "@/lib/entitlements";
import { EditCardForm } from "@/components/EditCardForm";
import { PersonalDetailsFlow } from "@/components/PersonalDetailsFlow";
import { SettingsToggles } from "@/components/SettingsToggles";
import { UsernameSettings } from "@/components/UsernameSettings";
import { PrivacySettings } from "@/components/PrivacySettings";
import { AccountSettings } from "@/components/AccountSettings";
import { LanguageSettings } from "@/components/LanguageSettings";
import { ThemeSettings } from "@/components/ThemeSettings";
import { NotificationSettings } from "@/components/NotificationSettings";
import { ProfileActionRow } from "@/components/ProfileActionRow";
import { TwoFactorSettings } from "@/components/TwoFactorSettings";
import { ReportProblem } from "@/components/ReportProblem";
import { PasskeySettings } from "@/components/PasskeySettings";
import { LoginHistory } from "@/components/LoginHistory";
import { DiscoverabilitySettings } from "@/components/DiscoverabilitySettings";
import { MutedWordsSettings } from "@/components/MutedWordsSettings";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import type { SocialLinks } from "@/lib/actions/profile";
import { getLoginHistoryAction, getMutedWordsAction } from "@/lib/actions/security";
import { getPasskeysAction } from "@/lib/actions/passkeys";
import { getCardVersionsAction } from "@/lib/actions/card";
import { DataConsentSettings } from "@/components/DataConsentSettings";
import type { DataConsentTier } from "@/lib/actions/dataConsent";

export const dynamic = "force-dynamic";

// Profile DNA.dc.html: "DNA leads. The settings rows move to their own
// Settings screen behind the gear."
export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [
    { data: profile },
    { data: card },
    { data: answerRows },
    { count: unreadConnections },
    { data: mfaFactors },
    passkeys,
    loginHistory,
    mutedWords,
    cardVersions,
    { data: birthdate },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "username, profile_photo_url, avatar_url, is_admin, bio, social_links, ai_bio, show_play_score, show_streak, show_dna, show_avatar_3d, show_zodiac, show_bio, card_requires_follow, muted_notification_types, discoverable_by_email, discoverable_by_phone, suggest_to_others, hide_sensitive_content, deactivated_at, data_consent, is_pro, pro_expires_at, anonymous_mode"
      )
      .eq("id", user.id)
      .single(),
    supabase.from("cards").select("theme, style").eq("user_id", user.id).maybeSingle(),
    supabase.from("profile_answers").select("question_key, answer").eq("user_id", user.id),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .eq("type", "card_view")
      .is("read_at", null),
    supabase.auth.mfa.listFactors(),
    getPasskeysAction(),
    getLoginHistoryAction(),
    getMutedWordsAction(),
    getCardVersionsAction(),
    supabase.rpc("get_my_birthdate"),
  ]);

  const has2fa = (mfaFactors?.totp ?? []).some((f) => f.status === "verified");
  const initialAnswers = Object.fromEntries((answerRows ?? []).map((a) => [a.question_key, a.answer]));

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 pb-6 pt-1">
      <h1 className="page-title">Settings</h1>
      <div className="flex items-center gap-3 rounded-[18px] bg-surface px-4 py-3.5">
        <Avatar name={profile?.username ?? "?"} src={profile?.profile_photo_url ?? profile?.avatar_url ?? null} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-text-primary">{profile?.username}</p>
          <p className="truncate text-[12px] text-text-secondary">{user.email}</p>
        </div>
        {!isProActive(profile) && (
          <span className="rounded-full bg-accent-fill px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-white">Go Pro</span>
        )}
      </div>
      <div>
      <p className="section-label mb-1.5 px-1">Your card</p>
      <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-surface">
        <ProfileActionRow
          label="Card & bio"
          value={(card?.theme ?? "blue").replace(/^./, (c: string) => c.toUpperCase())}
          content={
            <EditCardForm
              initialBio={profile?.bio ?? ""}
              initialSocialLinks={(profile?.social_links as SocialLinks) ?? {}}
              initialBirthdate={birthdate ?? ""}
              initialTheme={card?.theme ?? "blue"}
              initialStyle={card?.style ?? "split"}
              versions={cardVersions}
              isPro={isProActive(profile)}
              userId={user.id}
              userEmail={user.email ?? ""}
            />
          }
        />
        <ProfileActionRow
          label="Personal details"
          content={
            <PersonalDetailsFlow
              initialAnswers={initialAnswers}
              initialAiBio={profile?.ai_bio ?? null}
            />
          }
        />
        <ProfileActionRow
          label="Username"
          value={profile?.username ? `@${profile.username}` : undefined}
          content={<UsernameSettings currentUsername={profile?.username ?? ""} />}
        />
        <ProfileActionRow
          label="What your card shows"
          content={
            <SettingsToggles
              initialShowPlayScore={profile?.show_play_score ?? true}
              initialShowStreak={profile?.show_streak ?? true}
              initialShowDna={profile?.show_dna ?? true}
              initialShowAvatar3d={profile?.show_avatar_3d ?? true}
              initialShowZodiac={profile?.show_zodiac ?? true}
              initialShowBio={profile?.show_bio ?? true}
            />
          }
        />
      </div>
      <p className="section-label mb-1.5 mt-5 px-1">Social</p>
      <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-surface">
        <ProfileActionRow
          label="Connections"
          href="/profile/connections"
          value={unreadConnections ? <span className="text-accent">{unreadConnections} new</span> : undefined}
        />
        <ProfileActionRow
          label="Groups"
          href="/groups"
        />
        <ProfileActionRow
          label="Saved"
          href="/saved"
        />
        <ProfileActionRow
          label="My feeds"
          href="/feeds"
        />
      </div>
      <p className="section-label mb-1.5 mt-5 px-1">Preferences</p>
      <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-surface">
        <ProfileActionRow
          label="Notifications"
          content={<NotificationSettings initialMutedTypes={profile?.muted_notification_types ?? []} />}
        />
        <ProfileActionRow
          label="Muted words & discovery"
          content={
            <div className="space-y-3">
              <DiscoverabilitySettings
                initial={{
                  discoverableByEmail: profile?.discoverable_by_email ?? true,
                  discoverableByPhone: profile?.discoverable_by_phone ?? true,
                  suggestToOthers: profile?.suggest_to_others ?? true,
                  hideSensitiveContent: profile?.hide_sensitive_content ?? true,
                }}
              />
              <MutedWordsSettings initialWords={mutedWords} />
            </div>
          }
        />
        <ProfileActionRow label="Theme" content={<ThemeSettings />} />
        <ProfileActionRow label="Translate to" content={<LanguageSettings />} />
      </div>
      <p className="section-label mb-1.5 mt-5 px-1">Privacy &amp; security</p>
      <div className="divide-y divide-border overflow-hidden rounded-[18px] bg-surface">
        <ProfileActionRow
          label="Privacy"
          content={<PrivacySettings
              initialCardRequiresFollow={profile?.card_requires_follow ?? false}
              initialAnonymousMode={profile?.anonymous_mode ?? false}
            />}
        />
        <ProfileActionRow
          label="Security"
          content={
            <div className="space-y-3">
              <TwoFactorSettings initialEnabled={has2fa} />
              <PasskeySettings initialPasskeys={passkeys} />
              <LoginHistory initialHistory={loginHistory} />
            </div>
          }
        />
        <ProfileActionRow
          label="Data & personalisation"
          content={<DataConsentSettings initialTier={(profile?.data_consent as DataConsentTier) ?? "personalized"} />}
        />
        <ProfileActionRow label="Report a problem" content={<ReportProblem />} />
        <ProfileActionRow
          label="Account"
          content={
            <AccountSettings
              currentEmail={user.email ?? ""}
              initialDeactivated={!!profile?.deactivated_at}
            />
          }
        />
      </div>
      </div>

      {profile?.is_admin && (
        <Link href="/admin">
          <Button variant="secondary" className="w-full">
            Admin panel
          </Button>
        </Link>
      )}

      <SignOutButton />

      <nav className="flex justify-center gap-4 pb-2 text-xs font-medium text-text-secondary">
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/guidelines">Guidelines</Link>
      </nav>
    </div>
  );
}
