import type { Metadata } from "next";

import { TextLink } from "@/components/text";
import { site } from "@/config/site";

import { Contact, LegalPage, Part } from "../_legal/legal-page";

export const metadata: Metadata = { title: "Terms" };

/** Promises only what the app really does. Whoever changes the rules for guests, accounts or content changes this page too. */
export default function TermsPage() {
  return (
    <LegalPage title="Terms">
      <p>Last changed on 26 December 2026.</p>
      <Part title="Who runs the app">
        <Contact />
      </Part>
      <Part title="What these terms cover">
        <p>
          {site.name} is an app for practising software development. It is free. These terms apply when you start as a guest or create an
          account. If you do not agree with them, please do not use the app.
        </p>
      </Part>
      <Part title="Guests and accounts">
        <p>
          <strong>Guests</strong> use the app in one browser, with one of everything a day. After 7 days without a visit the progress is gone,
          and we cannot bring it back.
        </p>
        <p>
          <strong>An account</strong> belongs to one person and one e-mail address. Keep your sign-in links to yourself. At times new accounts
          need an invitation.
        </p>
        <p>You must be at least 16 years old.</p>
      </Part>
      <Part title="What you learn here">
        <p>
          Most of the content is written with the help of AI. It can be wrong or out of date, so check it before you rely on it at work. It is
          no professional advice, and we do not promise that you pass an interview or an exam. If you have an account, you can report a
          question that is wrong.
        </p>
      </Part>
      <Part title="Fair use">
        <p>Please do not:</p>
        <ul className="list-disc pl-5">
          <li>collect answers or points with scripts, or use several accounts to climb the leaderboard</li>
          <li>choose a nickname that insults somebody or pretends to be somebody else</li>
          <li>copy the content in bulk or publish it elsewhere</li>
          <li>attack the app, get around its limits or look at the data of other people</li>
        </ul>
        <p>If you find a security problem, tell us in private at the address above.</p>
      </Part>
      <Part title="Rights to the content">
        <p>
          You may use the questions, tutorials and examples for your own learning, and the code examples in your own projects too. All other
          rights stay with us or with the people who hold them. What you write in a report we may use to improve the app.
        </p>
      </Part>
      <Part title="When something does not work">
        <p>
          We run the app with care, but it can be down, change or lose data. We may also end it. If we do, we say so in the app beforehand
          where we can, so that you have time to download your data.
        </p>
        <p>
          We are liable without limit for damage we cause on purpose or by gross negligence, for harm to life, body or health, and wherever the
          law does not allow a limit. Apart from that, and as far as the law allows, we are not liable for damage from using a free app.
        </p>
      </Part>
      <Part title="How it ends">
        <p>You can stop at any time and delete your account in the settings.</p>
        <p>
          We can close an account that breaks these terms. Unless it is urgent, we write to you first. You can answer and ask us to look at it
          again.
        </p>
      </Part>
      <Part title="Changes to these terms">
        <p>
          The date at the top shows the last change. We tell people with an account about important changes before they apply. If you do not
          agree, you can delete your account.
        </p>
      </Part>
      <Part title="Which law applies">
        <p>
          Croatian law applies. If you are a consumer, you also keep the protection of the law of the country you live in, and you can go to
          the courts there.
        </p>
      </Part>
      <Part title="Your data">
        <p>
          What we store about you, why and for how long is on the page about <TextLink href="/privacy">privacy</TextLink>.
        </p>
      </Part>
    </LegalPage>
  );
}
