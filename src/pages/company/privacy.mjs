// Copy is the legal text from the old site (commit 6348ab6), word for word. Change it only with a new date.
import { prose } from '../../sections.mjs';

const BODY = `
<p>This policy explains what personal data MagpieReply collects, why, and what you can do about it. It covers this website and MagpieReply Cloud. If you self-host MagpieReply, you control that data and this policy does not apply to it.</p>
<h2>Two kinds of data</h2>
<ul>
<li><strong>Account data:</strong> details about you and your team, such as names, emails and billing details. We decide how this is used.</li>
<li><strong>Customer data:</strong> the conversations, contacts and files your team puts into MagpieReply. You decide how this is used, and we handle it only on your instructions to run the service.</li>
</ul>
<h2>What we collect</h2>
<ul>
<li>Details you give us when you sign up, contact us or ask for a demo</li>
<li>Billing details, handled by our payment provider</li>
<li>Basic usage data, such as pages visited and features used, to keep the service working and improve it</li>
<li>Customer data your team adds or receives through connected channels</li>
</ul>
<h2>How the AI agent uses data</h2>
<ul>
<li>To write a reply, the agent sends the conversation, the matching help articles and allowed app lookups to Claude, an AI model made by Anthropic.</li>
<li>We don't use your conversations to train AI models.</li>
<li>Personal details are masked in the logs and traces we keep about agent replies.</li>
<li>The agent looks up data in connected apps only for the verified customer in the conversation.</li>
</ul>
<h2>Who we share data with</h2>
<p>We share data only with service providers that help us run MagpieReply, such as hosting, database, email, payments and AI model providers. They may use it only to provide their service to us. We don't sell personal data.</p>
<h2>How long we keep it</h2>
<p>We keep account data while your account is open. Customer data stays until you delete it or close your account. After an account closes, we delete its data within 30 days, unless the law requires us to keep it longer.</p>
<h2>Security</h2>
<p>We keep each team's data separate, store app sign-in keys encrypted and limit who on our team can reach production systems. Read more on our <a href="/security/">security page</a>.</p>
<h2>Your choices</h2>
<ul>
<li>Ask for a copy of your personal data</li>
<li>Ask us to correct or delete it</li>
<li>Object to or limit how we use it</li>
</ul>
<p>Email <a href="mailto:privacy@magpiereply.com">privacy@magpiereply.com</a> and we'll reply within 30 days. If your request is about customer data held by a team that uses MagpieReply, contact that team first.</p>
<h2>Cookies</h2>
<p>This website uses only the cookies it needs to work. The app uses cookies to keep you signed in.</p>
<h2>Changes</h2>
<p>If we make a material change, we'll update the date at the top and email account owners.</p>
`;

export default {
  path: '/privacy/',
  title: 'Privacy policy',
  description: 'What personal data MagpieReply collects, why, and what you can do about it.',
  sections: [
    prose({ title: 'Privacy policy', updated: 'Last updated November 7, 2026', html: BODY }),
  ],
};
