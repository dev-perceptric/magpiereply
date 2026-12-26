---
title: How to Add an AI Chatbot to Your Website (Any Platform)
desc: Add an AI chatbot to your website step by step, with where to paste the code in Shopify, WordPress, Webflow, Wix and Tag Manager, and fixes if it won't show.
keyword: how to add an ai chatbot to your website
kind: guide
topic: 50
group: Set up an AI agent
published: 2026-12-28T13:05-05:00
checked: 2026-12-26
---
Adding an AI chatbot to your website comes down to copying a few lines of code and pasting them in the right box. If you can edit your site's settings, you can do it.

The catch is finding the box. Every website builder hides it somewhere different and calls it something else: custom code, tracking code, header and footer scripts. This guide shows you where it is on the common platforms, what to set up before you paste anything, and what to check when the chat bubble refuses to appear.

::answer
To add an AI chatbot to your website, sign up for a chatbot tool, connect the pages it should answer from, and copy its install code. Paste that code just before the closing `</body>` tag, or in your website builder's custom code box, so it loads on every page. Then open your site in a private window and send a test message.

- **Shopify:** Online Store, Themes, Edit code, theme.liquid
- **WordPress:** a header and footer plugin, such as WPCode
- **Webflow:** Site settings, Custom code, Footer code
- **Wix:** Settings, Custom code
- **Anything with Tag Manager:** a Custom HTML tag on All Pages
::end

## Before You Paste the Code

The code turns the chat on for real visitors. So get these ready first, while nobody can see it.

1. **Pick the tool.** If you haven't yet, we compared the options in [best AI chatbots for websites](/blog/best-ai-chatbots-for-websites/).
2. **Give it something to answer from.** Your website address, help articles, a price list. Without this it's a very polite stranger. Here's [how to train it on your website](/blog/how-to-train-an-ai-chatbot-on-your-website/).
3. **Ask it ten questions** in the tool's own preview.
4. **Decide who gets the chats it can't answer,** and what visitors see when that person is asleep.
5. **Check you can edit your site.** On some builders, custom code needs a paid plan. If an agency runs your site, you may not have access at all, in which case skip to the message below and send it to them.

## Step 1. Copy the Install Code

Every chat tool gives you a snippet. It looks roughly like this:

```html
<script>
  (function (d, t) {
    var g = d.createElement(t), s = d.getElementsByTagName(t)[0];
    g.src = "https://chat-tool.example/sdk.js";
    g.async = true;
    s.parentNode.insertBefore(g, s);
    g.onload = function () {
      window.chatTool.run({ websiteToken: "YOUR_TOKEN" });
    };
  })(document, "script");
</script>
```

You don't need to understand it. In short: it loads the chat from the tool's server, and the token tells the server which account it belongs to. The word `async` is a good sign. It means the rest of your page doesn't wait for the chat to load.

Copy the whole thing, from `<script>` to `</script>`. One missing bracket at the end is enough to stop it working.

## Step 2. Paste It in the Right Place

You want the code on every page, close to the bottom. If your tool gives its own instructions for your platform, follow those, since menus move around.

### Shopify

1. Go to Online Store, then Themes.
2. Open the menu next to your live theme and choose Edit code.
3. Open `theme.liquid`.
4. Scroll to the bottom, find `</body>`, and paste the code on the line above it.
5. Save.

Duplicate the theme first, so you have a copy to go back to. If you switch themes later, you'll need to paste the code again, because it lives inside the theme. Some chat tools also have a Shopify app, which avoids this.

### WordPress

1. Install a header and footer plugin, such as WPCode.
2. Open its Header and Footer page.
3. Paste the code in the Footer box and save.
4. If you use a caching plugin, clear the cache.

You can also edit `footer.php` directly. I wouldn't, because a theme update can wipe it.

### Webflow

1. Open Site settings, then Custom code.
2. Paste the code in the Footer code box and save.
3. Publish the site. Saving alone changes nothing for visitors.

### Wix

1. Open Settings, then Custom code.
2. Add the code, apply it to all pages, and place it at the end of the body.
3. Choose Apply, then publish.

### Google Tag Manager

1. Create a new tag and choose Custom HTML.
2. Paste the code.
3. Set the trigger to All Pages.
4. Save, then press Submit. People forget Submit.

This is handy if you can't touch the website but do have access to Tag Manager. One warning: some ad blockers and cookie banners block Tag Manager, and your chat would go with it.

### A hand-coded site

Find the file every page shares, usually a layout, base template or footer include. Paste the code just above `</body>` and deploy.

### If someone else runs your website

::copy Message for your developer or agency
Hi [name],

Could you add our new website chat? The code is below. It should go just before the closing </body> tag, on every page except [checkout, or any page you want to leave out].

[paste the code]

It loads asynchronously, so it shouldn't slow the page down. If we have a content security policy, please allow the script's domain.

Could you let me know when it's live, so I can test it? Thanks!
::end

## Step 3. Set Up How the Chat Looks and Greets

Before you tell anyone, change the defaults. "Hi there! How can I help you today?" is on a million websites, and visitors have learned to ignore it.

Say you run a bike repair shop. A greeting that names what people can ask gets better questions:

::copy Greeting for a bike repair shop
Hi! I'm the shop's AI assistant. Ask me about repair prices, turnaround times or whether we fix your kind of bike. If I can't help, Marta or Joe will.
::end

It says it's AI, it says what it knows, and it says there are people behind it. In the EU, telling people they're talking to AI is [reported to be required since August 2026](https://www.regulation-ai.eu/en/transparency-obligations/) in most cases, so you may as well do it properly.

Then go through the rest:

- **Color and corner.** Match your brand, and keep the bubble away from other floating buttons.
- **A form before the chat?** Asking for a name and email gets you leads, and it also scares off people with a quick question. For the bike shop, I'd leave it off and let the bot ask for a phone number only when someone needs a callback.
- **Hours.** Set when your team is around, and what the message says when it isn't.
- **No sudden pop-ups.** A chat window that opens by itself on a phone covers the page. Let people click.

## Step 4. Test It Like a Visitor

Open your website in a private window, on your computer and then on your phone. Go through this list:

::checklist Chatbot launch test
- The bubble shows on the homepage, a product page and the contact page
- It opens, closes and stays readable on a phone
- It doesn't cover the cart button, the cookie banner or the menu
- An easy question gets a correct answer
- A question you don't cover gets "I'm not sure" and a way to reach a person
- "Can I talk to someone?" works on the first try
- The conversation shows up in your team's inbox
- Your reply from the inbox arrives in the chat
::end

The last two get skipped all the time. The bot works, everybody's happy, and two weeks later someone finds 14 people waiting in an inbox nobody opened.

## If the Chatbot Doesn't Show Up

Try these in order. The first three are the usual ones.

1. **You're looking at an old copy.** Clear your site's cache and open a private window.
2. **It isn't published.** Webflow, Wix and Tag Manager all have a separate publish step.
3. **Part of the code is missing.** Copy and paste it again.
4. **An ad blocker is hiding it.** Turn yours off and reload. Some of your visitors have one too, so keep an email address on your contact page.
5. **The cookie banner is holding it back.** Many banners stop scripts until people accept. Look for the chat in the banner's settings and choose its category.
6. **The tool only allows certain domains.** If it asks for your website address, check that you entered the right one, with or without www.
7. **A security policy blocks it.** Right-click the page, choose Inspect and open the Console tab. If you see "Content Security Policy", your developer needs to allow the chat tool's domain.
8. **There are two chats.** If the old tool's code is still on the site, the two bubbles can sit on top of each other. Remove the old one.

## Which Pages Should Have the Chatbot?

All of them is the easy answer, and it's fine for most small sites. There are a few exceptions.

I'd take it off the last step of a checkout, where you don't want to give people something else to click. If your bot isn't great yet, start it on two or three pages, such as pricing and FAQ. You'll get fewer conversations and you can read every one.

And watch where people start chats. If the bike shop gets 30 a week from its "Services" page and they all ask how long a tune-up takes, put the answer on the page. A question that never has to be asked beats one a bot answers well.

## Add Magpie to Your Website

With MagpieReply, our own tool, you go to Channels, choose Website chat and enter your address. It gives you the code and asks what your site is built with, then shows the steps for Shopify, WordPress, Webflow, Wix or Tag Manager. Once the code is in, open your site and the screen tells you it found the chat. There's also a button that emails the code to your developer.

The last step asks who sends the replies. Off means your team answers. Draft means Magpie writes and your team sends, which is where I'd start. Auto lets Magpie send the replies that pass its checks, after it has passed a test on replies your team sent from its drafts.

It's in early access, and it has limits. The bike shop couldn't let customers book a repair slot in the chat, because Magpie doesn't make bookings. It'd answer the price question and pass the rest to Marta or Joe.

::magpie Put Magpie on your site | One snippet, your colors, and your team approves each reply until you're ready. | /ai-agent/ | See the AI agent

## Conclusion

The install is ten minutes on a good day and an hour if a cookie banner gets involved. What visitors notice is everything around it: a greeting that says what the bot knows, answers from your own pages, and a person who picks up when it's stuck.

Paste the code, send yourself a message from your phone, and reply to it from the inbox. If that round trip works, you're live.

## FAQ

### Can I add an AI chatbot to my website for free?
Yes. tawk.to has free live chat, with a free AI tier for sites with low chat volume. Several other tools have a free trial of one to four weeks. Free AI allowances tend to be small, so check the limit before you put it on a busy page.

### Do I need to know how to code to add a chatbot?
No. You copy a snippet and paste it into a box. The only hard part is finding the box, and the steps above cover the common builders.

### Will a chatbot slow down my website?
A little code always loads, but most chat widgets load in the background after your page appears. If you're worried, run a speed test before and after, and remove any old chat scripts while you're at it.

### Can I put the same chatbot on two websites?
Usually, but think about whether you should. If the two sites sell different things, give each its own bot and its own content, or it'll mix them up. Some tools charge per bot or per website.

### Can I use ChatGPT as a chatbot on my website?
You can't paste chatgpt.com into a page. You'd use OpenAI's API and build the chat window, the search over your content and the handoff yourself, or pick a tool that has already done that. For most small businesses the second option is far less work.

## Related Posts

- [Best AI Chatbots for Websites](/blog/best-ai-chatbots-for-websites/)
- [How to Train an AI Chatbot on Your Website](/blog/how-to-train-an-ai-chatbot-on-your-website/)
- [How to Test an AI Chatbot Before It Goes Live](/blog/how-to-test-an-ai-chatbot-before-it-goes-live/)
- [Best AI Live Chat Software](/blog/best-ai-live-chat-software/)
- [How to Capture Leads From Website Chat](/blog/how-to-capture-leads-from-website-chat/)
