# Portfolio

A static personal site. The page is a short introduction and a list of projects. Writing is Markdown.

## Run

```bash
npm install
npm run dev
```

## Add a post

Create a file in `src/content/blogs`, for example `src/content/blogs/first-note.md`.

```md
---
title: First note
description: One sentence about the piece.
date: 2026-11-12
---

The essay goes here.
```

The date is a calendar day, `YYYY-MM-DD`. The file name becomes the URL: `/blogs/first-note`.

## Add a project

Edit the list in `src/data/projects.ts`. The home page reads that list. Projects stay on their own addresses. This site only links to them.
