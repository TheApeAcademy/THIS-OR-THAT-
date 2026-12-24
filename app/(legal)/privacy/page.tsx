import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy Policy · This or That" };

export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy <em>Policy</em></h1>
      <p>
        This or That is built around one idea: you should be able to say what you really think. That only works if
        you can trust what happens to your data, so here it is in plain words.
      </p>

      <h2>The short version</h2>
      <ul>
        <li>We never sell your data.</li>
        <li>
          <strong>Masked comments</strong> don&apos;t show who you are to other users. Each debate gives you a
          different mask, so your masked comments can&apos;t be linked together.
        </li>
        <li>
          <strong>Private picks</strong> still count in the results but never appear on your card or in Compare.
          With <strong>Anonymous mode</strong> on, all of your comments are masked and all of your picks are private.
        </li>
        <li>
          Anonymous to other users doesn&apos;t mean anonymous to us. A small number of moderators can see who wrote
          a masked comment, and only to deal with reports and keep people safe.
        </li>
        <li>You can download everything we hold about you, or delete your account, from your profile settings.</li>
      </ul>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account:</strong> your email, username, a securely hashed password (or your sign-in provider), and
          your birthdate (used to check you&apos;re 13 or older, and for your zodiac sign if you turn that on).
        </li>
        <li>
          <strong>Profile (optional):</strong> display name, bio, photos and avatar, social links, and your answers to
          profile questions.
        </li>
        <li>
          <strong>What you do:</strong> debates you post, votes, comments, reactions, likes, saves, reposts, follows,
          groups, Play answers and streaks.
        </li>
        <li>
          <strong>Security:</strong> a sign-in history with device type and a one-way hash of your IP address, plus
          passkeys and two-factor settings if you set them up.
        </li>
        <li>
          <strong>Usage:</strong> view counts, shared-link visits, and basic technical logs we need to run the
          service and fix bugs.
        </li>
        <li>
          <strong>Payments:</strong> if you buy Pro, our payment provider handles your card details. We only see the
          transaction status.
        </li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To run the app: show debates, count votes, build your card, results, Compare and leaderboards.</li>
        <li>To personalise your feed based on what you vote on and follow.</li>
        <li>To keep the community safe: rate limits, blocks, reports and moderation.</li>
        <li>
          To power optional AI features (your AI bio, AI opinions on debates, question suggestions). The text those
          features need is sent to our AI provider to generate a response. When someone taps Translate on a debate, a
          comment or a group post, its text is sent too, and we keep the translation until the original is deleted.
        </li>
        <li>To send the emails and notifications you&apos;ve allowed.</li>
      </ul>

      <h2>Who else processes it</h2>
      <p>We use a small set of providers to run the service. Each one only gets what it needs:</p>
      <ul>
        <li>Supabase: database, sign-in and file storage.</li>
        <li>Vercel: hosting the app.</li>
        <li>Google (Gemini): the optional AI features.</li>
        <li>Flutterwave: Pro payments.</li>
        <li>Pexels and Unsplash: stock image search when you create a debate (they get your search words only).</li>
        <li>Avaturn and DiceBear: avatar creation, if you use those tools.</li>
      </ul>
      <p>
        We share data with authorities only when the law requires it, or to protect someone from serious harm.
      </p>

      <h2>What other people can see</h2>
      <ul>
        <li>Your username, profile and card, depending on your settings (you can require a follow to view your card).</li>
        <li>Your non-private picks on your card and in Compare. Private picks never appear there.</li>
        <li>Your comments with your name, unless they&apos;re masked.</li>
        <li>Debates you post show you as the creator, unless you post them anonymously.</li>
      </ul>

      <h2>Your choices and rights</h2>
      <ul>
        <li><strong>Download your data:</strong> Profile → Download my data.</li>
        <li>
          <strong>Delete your account:</strong> Profile → Delete my account. Your account and everything tied to it is
          deleted permanently.
        </li>
        <li><strong>Deactivate:</strong> hide your account without deleting it, and come back any time.</li>
        <li>Turn on Anonymous mode, make individual picks private, and control notifications and discoverability.</li>
        <li>
          Depending on where you live, you may have extra rights, like correcting your data or objecting to how
          it&apos;s used. Contact us and we&apos;ll help.
        </li>
      </ul>

      <h2>Kids</h2>
      <p>
        This or That is for people 13 and older. If someone enters a birthdate under 13 at sign-up, we delete the
        account straight away. If you think a child under 13 has an account, report it and we&apos;ll remove it.
      </p>

      <h2>Keeping it safe</h2>
      <p>
        Data is encrypted in transit, access is locked down per user at the database level, and masked authors are
        hidden by the database itself, not just in the app. No system is perfect, but we treat your data like it
        matters.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is active. When you delete your account, we remove it from our live
        systems. Backups roll off on their normal schedule.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this policy in a way that matters, we&apos;ll tell you in the app before it takes effect. See
        also our <Link href="/terms">Terms</Link> and <Link href="/guidelines">Community Guidelines</Link>.
      </p>
    </>
  );
}
