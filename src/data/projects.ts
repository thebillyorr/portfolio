export type ProjectLink = {
  label: string;
  href: string;
};

export type Project = {
  name: string;
  href: string;
  description: string;
  links?: ProjectLink[];
};

export const projects: Project[] = [
  {
    name: 'Steamed',
    href: 'https://apps.apple.com/us/app/steamed-chinese/id6757653453',
    description:
      'An app for learning Chinese by reading. Stories and everyday situations, kept on the device. It works offline and does not collect data.',
    links: [
      {
        label: 'Notes on Chinese word segmentation',
        href: 'https://medium.com/@thebillyorr/chinese-word-segmentation-an-nlp-nightmare-eb67192ffa4b',
      },
    ],
  },
  {
    name: 'MP3',
    href: 'https://mp3.thebillyorr.com',
    description: 'A music player.',
  },
  {
    name: 'SquareUp',
    href: 'https://squareup.thebillyorr.com',
    description: 'A way to split expenses.',
  },
];
