# Resources menu plan

Design: `docs/superpowers/specs/2027-01-01-resources-menu-design.md`. Everything is in `website/`.

- [x] **API list.** Match each operation in `swagger/swagger.json` to `config/routes.rb` and its controller. Leave out the ones with no route, and the Super Admin ones. Check: no endpoint on the page is missing from the routes.
- [x] **Updates.** `src/updates.mjs` holds the entries. The What's new page and the menu's strip both read it. Check: each date matches the day the work landed on main, and the commit is in the live site's version.
- [x] **Menu and footer.** Lists in `src/layout.mjs`, three equal columns in `assets/base.css`. Check: hover, tap, Enter, Escape, and widths from 320 to 1440.
- [x] **Pages.** `src/pages/resources/`, with code blocks and the reference's layout in `assets/docs.css` and `assets/docs.js`, so other pages don't load them.
- [x] **Sitemap and README.**
- [x] **Checks.** Full build, `--releases` build, every internal link, console errors and sideways scrolling on a desktop and a phone, then a look at each screenshot.
