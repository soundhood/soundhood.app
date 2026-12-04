# Putting the site online

Plain steps for the owner. No code. Do them in this order; each part says what you should see at the end.
Menu names are from Netlify's and GitHub's own help pages (read on 4 December 2026). If a name has changed,
look for the closest one.

You need: a login at Netlify, in the team the site should belong to, the GitHub account that may manage the **soundhood**
organisation, and the login where the domain soundhood.app was bought.

## 1. Add the project to Netlify

1. Open Netlify, choose your team, and open **Projects**.
2. Open **Add new project** and choose **Import an existing project**.
3. Choose **GitHub**. If GitHub asks who may be read, pick the **soundhood** organisation and only the
   repository **soundhood.app**. If you see no such repository, the GitHub account you used may not manage the
   organisation: use the one that does.
4. Choose **soundhood.app**. The branch is `main`. The other settings come from the file `netlify.toml` in the
   repository, and that file wins over anything typed here: build command `npm run build`, folder `dist`. Change
   nothing and add nothing.
5. Press **Deploy site** (it may also be called **Publish**).

You should see **Published** after a minute or two, and an address ending in `.netlify.app`. Open it: the site
is there. If it says **Failed**, open the deploy, copy its log and send it to the team.

## 2. Connect soundhood.app

The domain's settings are at GoDaddy (its name servers end in `domaincontrol.com`), and the domain shows a parking
page today. Your mail's settings are in the same place, so change **only the two records below**. Do not change the
name servers: that would stop the mail.

1. In Netlify: **Domain management**, **Add domain**, **Add a domain you already own**. Type `soundhood.app`, press
   **Verify**, then **Add domain**. Netlify adds `www.soundhood.app` by itself. If it offers to take over the
   domain's DNS (Netlify DNS), say no.
2. Press **Pending DNS verification** next to each name. Netlify shows which records it wants. Use what it shows;
   at the time of writing that is:
   - for `soundhood.app`: an **A** record, name `@`, value `75.2.60.5`;
   - for `www`: a **CNAME** record, name `www`, value the address ending in `.netlify.app` from part 1.
3. At GoDaddy: open the domain, **DNS**. Delete the two old **A** records with the name `@` (the parking page) and any
   forwarding, and add the new one. There is already a **CNAME** record named `www`: change its value.
4. Leave everything else: the two **MX** records (Proton), the **TXT** records, `_dmarc`, and the three records whose
   names end in `_domainkey`. They are your mail.
5. Back in Netlify, make `soundhood.app` the **primary domain**, so `www` leads to it.

You should see the site at `soundhood.app` within a few hours. Netlify says it can take a full day, and up to two.
Then send a mail to hello@soundhood.app once more: it must still arrive.

## 3. HTTPS

1. Nothing to press: Netlify gets the certificate by itself once part 2 works. You see it under **Domain
   management**, **HTTPS**.
2. Check it. Open PowerShell and paste:

```powershell
curl.exe -sI https://soundhood.app
```

You should see `200` in the first line, and a line that begins with `content-security-policy` and one that
begins with `strict-transport-security`. If one of the two is missing, send the output to the team.

About `strict-transport-security`: it tells browsers to use only HTTPS for soundhood.app **and every name under
it**, for two years. So anything you ever put on a name such as `shop.soundhood.app` needs HTTPS too. All `.app`
addresses need HTTPS in browsers anyway. You do not have to sign up on hstspreload.org.

## 4. Mail for hello@soundhood.app

Done by the owner on 4 December 2026, with Proton: mail arrives, and the MX, SPF, DKIM and DMARC records are public.
Nothing to do here but not to delete them in part 2.

## 5. The build hook: a new release updates the site

The site reads the latest release only while it is built. This makes GitHub ask Netlify for a new build each
time you publish one.

1. In Netlify, open the project, **Project configuration**, **Developer settings**, **Continuous deployment**,
   **Build hooks** and press **Add build hook**. Name: `release published`. Branch: `main`. Save.
2. Copy the address it shows (it begins with `https://api.netlify.com/build_hooks/`). Anyone who has it can
   start a build, so keep it to yourself.
3. On GitHub, open the **app's** repository, `soundhood/soundhood` (not the website's): **Settings**, **Secrets
   and variables**, **Actions**, **New repository secret**. Name: `SITE_DEPLOY_HOOK`. Secret: the address. Save.
4. The branch `site/hooks` in the app's repository holds the part that calls it. It must be merged **before the
   tag of a release is made**: GitHub takes this part from the tagged version. Ask the team to merge it.

You can test the hook from Netlify alone: **Deploys**, **Trigger deploy** does the same by hand.

## 6. Publish the first release

1. The team merges `site/hooks` and the app's current branch into the app's `main`, and pushes it. Until then
   GitHub shows version 0.2.1.
2. The team makes the tag `v0.3.10` and pushes it. GitHub then builds the Windows and Linux files and makes a
   **draft** release. This takes up to an hour. The Linux files have never come out of this workflow in a
   release, so look whether they are there.
3. On GitHub, open **Releases** and the draft. Add the signed Android file with **Attach binaries**, if you want
   it in. Any name ending in `.apk` is found, except one with `debug` or `unsigned` in it.
4. Press **Publish release**.

You should see a new deploy in Netlify within a minute, and the buttons on soundhood.app/download when it is
done. A file that is not in the release has no button.

If you add a file to a release later, GitHub does not tell Netlify: press **Trigger deploy** in Netlify.

## 7. After each release

GitHub sometimes does not answer while the site is built. Then the Download page uses a saved copy of the last
release. To refresh that copy, open PowerShell in the website's folder and paste, one line at a time:

```powershell
npm run release:fallback
```

```powershell
git commit -am "The latest release, saved" ; git push
```

## If something goes wrong

- **The new version of the site is bad.** Netlify, **Deploys**, open the last good one, press **Publish
  deploy**. It is back at once. The next push or release puts a newer one on top; **Lock to stop auto
  publishing** prevents that until you unlock it.
- **The Download page says the installer is not published, but it is.** Press **Trigger deploy**. If it stays,
  send the deploy's log to the team.
- **A supporter wants to be named.** Add a line to `src/data/supporters.json` on GitHub (the pencil button), for
  example `[{ "name": "A name", "url": "https://their.page", "since": "2026-12" }]`, and commit. Only names whose
  owner asked.
