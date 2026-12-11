import type { Metadata } from "next";

export const metadata: Metadata = { title: "Community Guidelines · This or That" };

export default function GuidelinesPage() {
  return (
    <>
      <h1>Community <em>Guidelines</em></h1>
      <p>
        This or That is where people say what they actually think. Disagreeing is the point. Being cruel isn&apos;t.
        These rules apply everywhere: debates, comments, cards, groups and profiles. They apply just the same when
        you&apos;re masked.
      </p>

      <h2>Do</h2>
      <ul>
        <li>Pick a side and back it up. Strong takes are welcome.</li>
        <li>Argue with the idea, not the person.</li>
        <li>Use masks to be honest, not to be nasty.</li>
        <li>Report things that cross the line instead of piling on.</li>
      </ul>

      <h2>Don&apos;t</h2>
      <ul>
        <li><strong>Harass or bully</strong> anyone, including targeting someone across debates or through Compare.</li>
        <li><strong>Hate:</strong> attacks on people for race, ethnicity, religion, nationality, gender, sexual orientation, disability or similar.</li>
        <li><strong>Threats or violence</strong>, or encouraging anyone to hurt themselves or others.</li>
        <li><strong>Sexual content</strong> of any kind involving minors (zero tolerance, reported to authorities), and no explicit sexual content at all.</li>
        <li><strong>Dox or unmask:</strong> posting someone&apos;s private info, or trying to work out who&apos;s behind a mask and outing them.</li>
        <li><strong>Impersonate</strong> people or brands, or fake a verified badge.</li>
        <li><strong>Game the votes:</strong> multiple accounts, bots, vote-for-vote rings, or paid engagement.</li>
        <li><strong>Spam:</strong> repetitive posts, scams, or links that aren&apos;t part of a real debate.</li>
        <li><strong>Illegal stuff:</strong> selling drugs or weapons, piracy, fraud.</li>
        <li><strong>Graphic gore</strong> or shock images.</li>
      </ul>

      <h2>Debates</h2>
      <ul>
        <li>Make the options real choices. No questions with only one possible answer, unless it&apos;s a trivia question with a fact behind it.</li>
        <li>Trivia answers and fun facts should be true. Back them up if anyone asks.</li>
        <li>Don&apos;t build a debate to pile onto a private person (&quot;Is [name from my school] ugly?&quot;).</li>
      </ul>

      <h2>If something&apos;s wrong</h2>
      <ul>
        <li>Tap <strong>Report</strong> on any debate, comment or card. Reports are confidential.</li>
        <li><strong>Block</strong> someone and you won&apos;t see each other&apos;s comments, even masked ones. <strong>Hide</strong> or <strong>Mute</strong> for lighter touch.</li>
        <li>If someone is in danger, contact local emergency services first.</li>
      </ul>

      <h2>What happens when rules are broken</h2>
      <p>
        Depending on how serious it is, we remove the content, limit what the account can do, or suspend or ban it.
        Masked comments are moderated exactly like named ones, because moderators can see who wrote them. Serious
        harm, like threats or anything involving minors, can be reported to the authorities.
      </p>
    </>
  );
}
