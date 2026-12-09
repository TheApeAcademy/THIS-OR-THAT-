import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Terms of Service · This or That" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p>
        These terms are the deal between you and This or That (&quot;we&quot;, &quot;us&quot;) when you use the app
        and website. By creating an account or using the service, you agree to them, along with our{" "}
        <Link href="/privacy">Privacy Policy</Link> and <Link href="/guidelines">Community Guidelines</Link>.
      </p>

      <h2>1. Who can use This or That</h2>
      <ul>
        <li>You must be at least 13. If the law where you live sets a higher age for using services like this, you must meet that age or have a parent or guardian&apos;s permission.</li>
        <li>You must give us a real birthdate, and you can only have an account if we haven&apos;t banned you before.</li>
        <li>You&apos;re responsible for your account and for keeping your password safe.</li>
      </ul>

      <h2>2. Your content</h2>
      <ul>
        <li>You own what you post: debates, comments, images, and everything else.</li>
        <li>
          You give us a worldwide, non-exclusive, royalty-free licence to host, show, share and adapt it so the service
          works. That covers showing your content in feeds, results, share cards and link previews, including on other
          platforms when someone shares it. The licence ends when you delete the content or your account, except where
          others have already reshared it or we must keep it by law.
        </li>
        <li>Only post things you have the right to post. Don&apos;t upload other people&apos;s photos or copyrighted work without permission.</li>
        <li>Votes count toward public results. Making a pick private or deleting your account removes it from your card and Compare, but results stay aggregated.</li>
      </ul>

      <h2>3. Anonymity</h2>
      <p>
        You can mask your comments, keep picks private, or turn on Anonymous mode. That hides who you are from other
        users. It doesn&apos;t hide you from us. Moderators can see who wrote a masked comment so they can act on
        reports, and we&apos;ll give that information to authorities when the law requires it. Masking is for honesty,
        not for getting away with abuse.
      </p>

      <h2>4. The rules</h2>
      <p>
        Follow the <Link href="/guidelines">Community Guidelines</Link>. In short: no harassment, hate, threats, sexual
        content, doxxing, spam, vote manipulation, impersonation, or anything illegal. Don&apos;t try to break, scrape,
        overload or reverse-engineer the service, unmask other people, or get around a block or ban.
      </p>

      <h2>5. Moderation</h2>
      <p>
        We can remove content, limit features, or suspend or delete accounts that break these terms or put people at
        risk, with or without notice. If you think we got it wrong, contact us and we&apos;ll take another look.
      </p>

      <h2>6. Verification and badges</h2>
      <p>
        Badges (verified accounts, trending or verified debates, and others) are handed out by us or by automatic
        rules. They aren&apos;t endorsements, and we can change or remove them.
      </p>

      <h2>7. Pro and payments</h2>
      <ul>
        <li>Pro features are paid through our payment provider. Prices are shown before you pay.</li>
        <li>Unless the law requires otherwise or we say so at purchase, payments are non-refundable.</li>
        <li>We may change Pro features or prices. Changes don&apos;t affect a period you&apos;ve already paid for.</li>
      </ul>

      <h2>8. AI features</h2>
      <p>
        Some features use AI to write bios, opinions or suggestions. AI can be wrong or odd. Don&apos;t treat it as
        fact or advice.
      </p>

      <h2>9. Ending things</h2>
      <p>
        You can delete your account at any time from your profile settings. We can end or suspend access if you break
        these terms. Sections that by their nature should survive (like content licences already exercised,
        disclaimers and limits of liability) do.
      </p>

      <h2>10. Disclaimers</h2>
      <p>
        The service is provided &quot;as is&quot;. We work hard to keep it running and accurate, but we don&apos;t
        promise it will always be available, error-free, or that results reflect any wider population. Debates and
        comments are other users&apos; opinions, not ours.
      </p>

      <h2>11. Limits of liability</h2>
      <p>
        To the extent the law allows, we&apos;re not liable for indirect or consequential losses, or for content
        posted by other users. Where we are liable, our total liability is limited to the greater of what you paid us
        in the last 12 months or USD 50. Nothing here limits liability that can&apos;t be limited by law.
      </p>

      <h2>12. Changes</h2>
      <p>
        We may update these terms. If a change matters, we&apos;ll tell you in the app before it takes effect. If you
        keep using the service after that, you accept the new terms.
      </p>
    </>
  );
}
