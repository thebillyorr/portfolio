export type Project = {
  name: string;
  summary: string;
  href: string;
};

export const projects: Project[] = [
  {
    name: 'SquareUp',
    summary: 'A way to split expenses.',
    href: 'https://squareup.thebillyorr.com',
  },
  {
    name: 'MP3',
    summary: 'A music player.',
    href: 'https://mp3.thebillyorr.com',
  },
];
