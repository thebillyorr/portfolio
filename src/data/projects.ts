export type Project = {
  name: string;
  summary: string;
  href: string;
};

export const projects: Project[] = [
  {
    name: 'Steamed',
    summary:
      'An app for learning Chinese by reading. Stories and everyday situations stay on the device. It works offline and does not collect data.',
    href: 'https://apps.apple.com/us/app/steamed-chinese/id6757653453',
  },
  {
    name: 'MP3',
    summary: 'A music player.',
    href: 'https://mp3.onblank.space',
  },
  {
    name: 'SquareUp',
    summary: 'A way to split expenses.',
    href: 'https://squareup.thebillyorr.com',
  },
];
