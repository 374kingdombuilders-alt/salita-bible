# Salita Bible

**Read the Bible in the versions your church uses, and take notes on your Pastor's sermon in the same app.**

*Salita* is Tagalog for "Word". The app is made for Filipino churchgoers: the interface is in English or Filipino, and it includes the Tagalog *Ang Dating Biblia*.

## Download

Get the latest APK from the [**Releases page**](../../releases/latest). Open it on your Android phone (Android 8.0+) and allow "Install unknown apps" if asked.

## Features

### Bible
- **21 readable versions**: NKJV, NLT, ESV, KJV, NASB, AMP, MSG, CSB, NET, CEB, GNT, CEV, ERV, RSV, LSB, MEV, BSB, WEB, ASV, YLT, and **Ang Dating Biblia (Tagalog)**
- **NIV**: opens the passage in the YouVersion app or website (see the note below)
- **Compare** a verse across your chosen versions side by side
- **Highlight** in 4 colors, **bookmark**, **copy** and **share** verses
- **Search** the whole Bible, or type a reference like `Juan 3:16` or `1 Cor 13:4-7` to jump straight to it
- **Offline Bibles**: download a version once (2–10 MB) to read and search it without internet
- Light, sepia and dark themes; adjustable text size; option to start each verse on a new line
- Swipe left or right to change chapters

### Sermon Notes
- Fields for title, date, pastor or speaker, church or service, series and main scripture. The pastor and church you used last are filled in automatically.
- Notes, **Application / Takeaway** and **Prayer** sections
- **Insert verse**: type a reference, pick a version, and the verse text goes into your notes
- **Point** button for quick bullet points
- **Automatic verse detection**: references typed anywhere in a note become tappable chips that show the passage
- From the Bible reader, select verses and tap **Note** to add them to a new or existing sermon note
- Search notes, share a note as text, and **back up and restore** all notes and highlights as a JSON file

## A note on the NIV

Biblica, the NIV's publisher, doesn't allow NIV text in free third-party apps, and no free Bible API serves it. So when you pick NIV, Salita opens the same passage in YouVersion, which is licensed to show it. Every other version listed above is shown inside the app.

## Where the text comes from

- [bolls.life](https://bolls.life): English translations, including the chapter API, search, and full-translation downloads for offline use
- [getbible.net](https://getbible.net): Ang Dating Biblia (1905, public domain)

Each chapter is saved on the phone the first time it's read. The translations remain the property of their publishers. Sermon notes are stored only on the phone. Use **More → Backup** to keep a copy.

## Tech

- Plain HTML, CSS and JavaScript with no build step, in [`www/`](www)
- [Capacitor 9](https://capacitorjs.com) wraps it as a native Android app
- Plugins: `@capacitor/app` (back button), `@capacitor/share`, `@capacitor/filesystem` (backups)
- APKs are built and signed by [GitHub Actions](.github/workflows/build-apk.yml) on every push to `main`

### Run locally

```bash
npm install          # also copies the Capacitor browser builds into www/vendor
npm run serve        # http://localhost:8080
```

### Regenerate icons

```bash
npm run icons        # python scripts/make_icons.py + @capacitor/assets
```
