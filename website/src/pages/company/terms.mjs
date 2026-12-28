// Copy is the legal text from the old site (commit 6348ab6), word for word. Change it only with a new date.
import { prose } from '../../sections.mjs';

const BODY = `
<p>These terms cover your use of MagpieReply Cloud, the hosted version of MagpieReply. By creating an account or using the service, you agree to them. If you use MagpieReply on behalf of a company, you agree for that company.</p>
<p>The open source code in our GitHub repository is covered by the MIT license, not by these terms.</p>
<h2>Your account</h2>
<ul>
<li>Give us accurate details when you sign up and keep them up to date.</li>
<li>Keep your sign-in details safe. You are responsible for what happens under your account.</li>
<li>Tell us right away at <a href="mailto:security@magpiereply.com">security@magpiereply.com</a> if you think someone used your account without permission.</li>
</ul>
<h2>Your data</h2>
<p>You own the conversations, contacts, articles and files you put into MagpieReply. We use them only to run the service for you, as set out in our <a href="/privacy/">privacy policy</a>. You can export or delete your data at any time.</p>
<h2>The AI agent</h2>
<p>The AI agent writes replies and can take actions in apps you connect. You choose what it may do on its own, what a customer must confirm and what a person on your team must approve. AI can make mistakes, so review its settings, test it before turning on Auto mode and keep approvals on for anything that moves money or changes an account.</p>
<p>You are responsible for the replies and actions you allow the agent to send or take in your name.</p>
<h2>Acceptable use</h2>
<p>Don't use MagpieReply to:</p>
<ul>
<li>send spam or messages people did not agree to receive</li>
<li>break the law or the rules of a channel you connect, such as WhatsApp or Instagram</li>
<li>upload malware or try to break into the service or other accounts</li>
<li>harass people or share content that harms others</li>
</ul>
<p>We may suspend an account that breaks these rules. Where we can, we'll tell you first and give you a chance to fix it.</p>
<h2>Plans and payment</h2>
<ul>
<li>Paid plans are billed ahead, monthly or yearly. Prices are on the <a href="/pricing/">pricing page</a>.</li>
<li>Your plan comes with credits each month, used by AI conversations and voice agent calls. If you run out, the AI agent passes new conversations to your team and the voice agent only takes messages or puts callers through, until the next month starts, you buy more credits or you move to a bigger plan. Unused monthly credits don't carry over.</li>
<li>We never add charges on our own. Extra credits are only bought by an administrator on your account. They're used after your monthly credits and carry over while your account is open.</li>
<li>You can cancel at any time. A monthly plan stops at the end of the month. A yearly plan runs to the end of its term.</li>
<li>If we change prices, we'll tell you at least 30 days before the change reaches your bill.</li>
</ul>
<h2>Service and support</h2>
<p>We work hard to keep MagpieReply running and to fix problems fast. During early access some features may change or be removed. We'll give notice before we remove anything you rely on.</p>
<h2>Connected apps</h2>
<p>When you connect an app such as Stripe or Shopify, your use of that app is covered by its own terms. We are not responsible for apps we don't run.</p>
<h2>Limits on liability</h2>
<p>The service is provided as is. To the extent the law allows, we are not liable for indirect or lost-profit damages, and our total liability is limited to what you paid us in the 12 months before the claim.</p>
<h2>Ending the agreement</h2>
<p>You can close your account at any time. We can end these terms if you seriously break them. After an account closes, we delete its data within 30 days, unless the law requires us to keep it longer.</p>
<h2>Changes to these terms</h2>
<p>If we make a material change, we'll email account owners before it takes effect. The date at the top shows the latest version.</p>
<h2>Contact</h2>
<p>Questions about these terms: <a href="mailto:hello@magpiereply.com">hello@magpiereply.com</a>.</p>
`;

export default {
  path: '/terms/',
  title: 'Terms of service',
  description: 'The terms for using MagpieReply Cloud.',
  sections: [
    prose({ title: 'Terms of service', updated: 'Last updated December 27, 2026', html: BODY }),
  ],
};
