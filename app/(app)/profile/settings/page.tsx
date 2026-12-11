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
import { ThemeSettings } from "@/components/ThemeSettings";
import { NotificationSettings } from "@/components/NotificationSettings";
import { ProfileActionRow } from "@/components/ProfileActionRow";
import { TwoFactorSettings } from "@/components/TwoFactorSettings";
import { PasskeySettings } from "@/components/PasskeySettings";
import { LoginHistory } from "@/components/LoginHistory";
import { DiscoverabilitySettings } from "@/components/DiscoverabilitySettings";
import { MutedWordsSettings } from "@/components/MutedWordsSettings";
import { Button } from "@/components/ui/Button";
import { UsersIcon, EyeIcon, IdCardIcon, UserIcon, ShieldIcon, LockIcon, SunMoonIcon, BellIcon } from "@/components/ui/icons";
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
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "username, is_admin, bio, social_links, ai_bio, birthdate, show_play_score, show_streak, show_dna, show_avatar_3d, show_zodiac, show_bio, card_requires_follow, muted_notification_types, discoverable_by_email, discoverable_by_phone, suggest_to_others, hide_sensitive_content, deactivated_at, data_consent, is_pro, pro_expires_at, anonymous_mode"
      )
      .eq("id", user.id)
      .single(),
    supabase.from("cards").select("theme").eq("user_id", user.id).maybeSingle(),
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
  ]);

  const has2fa = (mfaFactors?.totp ?? []).some((f) => f.status === "verified");
  const initialAnswers = Object.fromEntries((answerRows ?? []).map((a) => [a.question_key, a.answer]));

  return (
    <div className="mx-auto max-w-md space-y-6 px-4 pb-6 pt-1">
      <h1 className="page-title">Settings</h1>
      <div className="divide-y divide-border overflow-hidden rounded-[20px] bg-surface-raised">
        <ProfileActionRow
          icon={<IdCardIcon size={18} />}
          label="Card settings"
          content={
            <EditCardForm
              initialBio={profile?.bio ?? ""}
              initialSocialLinks={(profile?.social_links as SocialLinks) ?? {}}
              initialBirthdate={profile?.birthdate ?? ""}
              initialTheme={card?.theme ?? "blue"}
              versions={cardVersions}
              isPro={isProActive(profile)}
              userId={user.id}
              userEmail={user.email ?? ""}
            />
          }
        />
        <ProfileActionRow
          icon={<UserIcon size={18} />}
          label="Personal details"
          content={
            <PersonalDetailsFlow
              initialAnswers={initialAnswers}
              initialAiBio={profile?.ai_bio ?? null}
            />
          }
        />
        <ProfileActionRow
          icon={<span className="text-sm font-semibold">@</span>}
          label="Change username"
          content={<UsernameSettings currentUsername={profile?.username ?? ""} />}
        />
        <ProfileActionRow
          icon={<EyeIcon size={18} />}
          label="Card visibility"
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
        <ProfileActionRow
          icon={<UsersIcon size={18} />}
          label="Connections"
          href="/profile/connections"
          trailing={
            !!unreadConnections && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-accent-contrast">
                {unreadConnections}
              </span>
            )
          }
        />
        <ProfileActionRow
          icon={<span className="text-sm">⚔️</span>}
          label="Groups"
          href="/groups"
        />
        <ProfileActionRow
          icon={<span className="text-sm">🔖</span>}
          label="Saved"
          href="/saved"
        />
        <ProfileActionRow
          icon={<span className="text-sm">📌</span>}
          label="My Feeds"
          href="/feeds"
        />
        <ProfileActionRow
          icon={<BellIcon size={18} />}
          label="Notifications"
          content={<NotificationSettings initialMutedTypes={profile?.muted_notification_types ?? []} />}
        />
        <ProfileActionRow
          icon={<ShieldIcon size={18} />}
          label="Privacy"
          content={<PrivacySettings
              initialCardRequiresFollow={profile?.card_requires_follow ?? false}
              initialAnonymousMode={profile?.anonymous_mode ?? false}
            />}
        />
        <ProfileActionRow
          icon={<LockIcon size={18} />}
          label="Account"
          content={
            <AccountSettings
              currentEmail={user.email ?? ""}
              initialDeactivated={!!profile?.deactivated_at}
            />
          }
        />
        <ProfileActionRow
          icon={<span className="text-sm">🔐</span>}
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
          icon={<EyeIcon size={18} />}
          label="Discoverability & muted words"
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
        <ProfileActionRow
          icon={<span className="text-sm">🗂️</span>}
          label="Data & privacy"
          content={<DataConsentSettings initialTier={(profile?.data_consent as DataConsentTier) ?? "personalized"} />}
        />
        <ProfileActionRow icon={<SunMoonIcon size={18} />} label="App theme" content={<ThemeSettings />} />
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
