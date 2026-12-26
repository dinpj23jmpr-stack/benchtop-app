# Getting a link for iPhone (and for anyone, anywhere)

Safari only offers *Add to Home Screen* for a page on the web, so the app folder has to sit
on a host first. `Benchtop-website.zip` is that folder, packed and ready to drop.

Any of these gives you an `https://…` link. Nothing is installed on your computer, and the
whole thing is free.

## 1. Netlify Drop — about a minute, no account to start

1. Open **https://app.netlify.com/drop** on a computer.
2. Drag **`Benchtop-website.zip`** onto the page (don't unzip it).
3. It gives you a link like `https://cheerful-pie-1a2b3c.netlify.app` straight away.
4. Make a free account when it offers, or the site is deleted after a while. With an account
   you can also rename it to something like `benchtop-lab.netlify.app`.

## 2. Cloudflare Pages — permanent, free, needs a free account

**https://pages.cloudflare.com** → *Create* → *Upload assets* → drop the zip → *Deploy*.
You get `https://benchtop.pages.dev`.

## 3. GitHub Pages — best if you want to keep editing it

1. Make a repository (it can be private only on a paid plan, so public is simplest).
2. Upload the contents of the zip to it.
3. *Settings* → *Pages* → Source: *Deploy from a branch* → `main` / `root` → *Save*.
4. A minute later: `https://<your-name>.github.io/<repo>/`

I can do this part for you if you connect GitHub to this session — just ask.

---

## Then, on the iPhone

1. Open the link **in Safari** (Chrome and Firefox on iOS cannot add to the Home Screen).
2. Tap the **Share** button at the bottom — a square with an arrow pointing up.
3. Scroll down and tap **Add to Home Screen**, then **Add**.

Benchtop then has its own icon, opens with no browser bars, and works with no signal — it
keeps a copy of itself on the phone. The same link works on Android (Chrome: ⋮ → *Install app*)
and on any computer.

The **Install app** button inside the app shows these steps for whatever device it is opened on.

## A note on the link you send

Anyone with the link can open the app. It holds no data of yours: everything a person types
stays in their own browser. If you would rather not have a public link at all, send
`Benchtop.html` instead — one file, works offline, nothing hosted.
