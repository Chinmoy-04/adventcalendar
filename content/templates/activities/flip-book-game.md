---
day: 1
id: day-01
status: draft
title: "[[Optional title]]"
game:
  # Flip book — a scrapbook shown as two-page spreads: a cover, 2 to 24 pages, and a sealed last page.
  # A page is one photo, or `items:` with 1–4 photos, notes ({ text }) and songs
  # ({ song: YouTube link, title, start? in seconds }), scattered like a real memory book.
  # Photos go in the media folder. caption and date are optional.
  type: flip-book
  title: "Our little book"
  cover:
    title: "[[Book title]]"
    subtitle: "[[Optional subtitle]]"
  # music: "[[song.mp3]]"          # optional; plays on repeat once the cover is opened
  pages:
    - file: "[[photo-1.jpg]]"
      alt: "[[What the photo shows]]"
      caption: "[[Caption]]"
      date: "[[When]]"
    - items:
        - file: "[[photo-2.jpg]]"
          alt: "[[What the photo shows]]"
          caption: "[[Caption]]"
        - text: "[[A little handwritten note]]"
        # - song: "[[https://youtu.be/...]]"
        #   title: "[[Song title]]"
  seal:
    title: "Sealed until now"
    message: "[[The message under the seal]]"
---
[[The message shown after the game.]]
