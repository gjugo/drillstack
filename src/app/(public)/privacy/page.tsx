import type { Metadata } from "next";

import { invitationDays } from "@/config/settings";

import { Contact, LegalPage, Part } from "../_legal/legal-page";

export const metadata: Metadata = { title: "Privacy" };

/** Says what the app really does. Whoever changes what is stored, or adds a service, changes this page too. */
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy">
      <Part title="Who is responsible">
        <Contact />
      </Part>
      <Part title="What we store">
        <p>
          <strong>Guests:</strong> the name we made up for you, your choices, your answers, points and finished tutorials, and the notes, times and
          ticks of your design practices.
        </p>
        <p>
          <strong>With an account:</strong> also your e-mail address, your nickname if you join the leaderboard, and what you report about
          questions. If you sign in with Google, also your name, the address of your picture and your number there.
        </p>
        <p>
          <strong>If you were invited:</strong> your e-mail address, which the admin entered so that you can create an account.
        </p>
        <p>
          <strong>Everybody:</strong> for each sign-in the network address and the name of the browser. To limit misuse we count requests per
          network and per person; these counters hold no readable address.
        </p>
      </Part>
      <Part title="Ask a question">
        <p>
          The app puts your question and the text of the page together as a prompt, in your browser. We do not receive or store your question. It
          goes only where you paste it, and there the rules of that service apply.
        </p>
      </Part>
      <Part title="Why">
        <p>
          To give you the app you asked for: it chooses your next questions from your earlier answers (Article 6(1)(b) GDPR). Network
          addresses, counters and the check for bots protect the app from misuse, which is our legitimate interest (Article 6(1)(f)). So is
          letting only invited people create an account at first. There is no advertising and no tracking, and we do not sell data.
        </p>
      </Part>
      <Part title="Who sees it">
        <p>
          The admin of the app sees a list of guests and accounts: the name, the e-mail address of an account, when somebody started, and when
          they were last active. It shows how much the app is used and whether something is wrong, which is our legitimate interest too. Other
          users see nothing of you unless you join the leaderboard.
        </p>
        <p>
          When you create an account, the admin also gets an e-mail with your address. It is not deleted together with your account; ask us if
          you want that too.
        </p>
      </Part>
      <Part title="Cookies">
        <p>One cookie keeps you signed in. It is needed for the app to work. Your choice of light or dark stays in your browser.</p>
      </Part>
      <Part title="Who works for us">
        <ul className="list-disc pl-5">
          <li>Vercel runs the app, in Frankfurt</li>
          <li>Neon keeps the database, in Frankfurt</li>
          <li>Resend sends the e-mails: the sign-in links, and the message to the admin about a new account</li>
          <li>Cloudflare Turnstile checks that a person starts as a guest or asks for a link. It sees your network address and details of your browser</li>
          <li>Google, only if you sign in with it</li>
        </ul>
        <p>These companies are based in the USA, so data can be processed there too.</p>
      </Part>
      <Part title="How long">
        <p>
          A guest account ends after 7 days without a visit. We delete it the next time somebody starts as a guest. Accounts stay until you
          delete them.
        </p>
        <p>
          An invitation is deleted when you create your account. Otherwise it ends after {invitationDays} days, and we delete it the next time
          somebody asks for a sign-in link. Ask us if you want it gone sooner.
        </p>
      </Part>
      <Part title="Your rights">
        <p>
          In the settings you can download everything the app stores about you and delete it, also as a guest. You can also ask us for access,
          correction, deletion or a limit on the use of your data, object to it, and complain to the data protection authority of your country.
        </p>
      </Part>
    </LegalPage>
  );
}
