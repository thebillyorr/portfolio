export type Project = {
  name: string;
  summary: string;
  href: string;
};

export const projects: Project[] = [
  {
    name: 'SquareUp',
    summary: 'A shared ledger for group expenses — no accounts, just the link.',
    href: 'https://squareup.thebillyorr.com',
  },
  {
    name: 'Bootleg MP3',
    summary: 'A minimalist archive player for soundtracks.',
    href: 'https://mp3.thebillyorr.com',
  },
];
