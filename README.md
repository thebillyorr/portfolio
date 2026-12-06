# Portfolio

A static personal site. The home page is a short introduction. Writing is Markdown. Projects link out to their own addresses.

## Run

```bash
npm install
npm run dev
```

## Add a post

Create a file in `src/content/blog`, for example `src/content/blog/first-note.md`.

```md
---
title: First note
description: One sentence about the piece.
date: 2026-11-12
medium: https://medium.com/@thebillyorr/example
---

The essay goes here.
```

The date is a calendar day, `YYYY-MM-DD`. The file name becomes the URL: `/blog/first-note`. `medium` is optional. When it is set, the post shows a link beside the date.

## Add a project

Edit the list in `src/data/projects.ts`. A project on this site is a name, a sentence or two, and the address where it actually lives.
