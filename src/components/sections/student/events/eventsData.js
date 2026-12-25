import ircsLogo from '../../../../assets/IRCS.png';
import nssLogo from '../../../../assets/NSS.png';
import rotaryCertImg from '../../../../assets/gallery/blood-donation-rotary-2025.jpg';
import ammaCertImg from '../../../../assets/gallery/blood-donation-amma-2026.jpg';
import igniteBannerImg from '../../../../assets/events/ignite-banner.png';
import btbBannerImg from '../../../../assets/events/beyond-the-books-banner.png';

const igniteGalleryModules = import.meta.glob(
  '../../../../assets/gallery/ignite/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' }
);

const btbGalleryModules = import.meta.glob(
  '../../../../assets/gallery/beyond-the-books/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true, import: 'default' }
);

const IGNITE_PHOTO_ORDER = [
  {
    file: 'ignite-principal-permission.jpg',
    alt: 'IGNITE 2026 Principal approval and event poster presentation',
  },
  {
    file: 'ignite-orientation-audience.jpg',
    alt: 'IGNITE 2026 student orientation session',
  },
  {
    file: 'ignite-workshop-session.jpg',
    alt: 'IGNITE 2026 pre-hackathon workshop session',
  },
  {
    file: 'ignite-faculty-dignitaries.jpg',
    alt: 'IGNITE 2026 inauguration with faculty and dignitaries',
  },
  {
    file: 'ignite-hackathon-development-floor.jpg',
    alt: 'IGNITE 2026 hackathon development floor in progress',
  },
  {
    file: 'ignite-hackathon-sprint-hall.jpg',
    alt: 'IGNITE 2026 full hackathon sprint hall',
  },
  {
    file: 'ignite-team-collaboration.jpg',
    alt: 'IGNITE 2026 participant teams collaborating on prototypes',
  },
  {
    file: 'ignite-organizing-team.jpg',
    alt: 'IGNITE 2026 student organizing team group photo',
  },
];

const BTB_PHOTO_ORDER = [
  {
    file: 'beyond-the-books-principal-permission.jpg',
    alt: 'Beyond the Books workshop brochure launch with the Principal',
  },
  {
    file: 'beyond-the-books-workshop-session.jpg',
    alt: 'Beyond the Books workshop classroom session with students',
  },
  {
    file: 'beyond-the-books-hands-on-lab.jpg',
    alt: 'Beyond the Books hands-on lab session with participating students',
  },
  {
    file: 'beyond-the-books-organizing-team.jpg',
    alt: 'Beyond the Books 21-member organizing team with workshop banner',
  },
];

function formatFilenameAsAlt(filename) {
  return filename
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildGalleryPhotos(modules, preferredOrder) {
  const byFilename = new Map();
  for (const [path, image] of Object.entries(modules)) {
    const filename = path.split('/').pop();
    if (filename && image) {
      byFilename.set(filename, image);
    }
  }

  const photos = [];
  const added = new Set();

  for (const item of preferredOrder) {
    const image = byFilename.get(item.file);
    if (image) {
      photos.push({ id: item.file, image, alt: item.alt });
      added.add(item.file);
    }
  }

  const remainingFiles = Array.from(byFilename.keys())
    .filter((name) => !added.has(name))
    .sort();

  for (const filename of remainingFiles) {
    photos.push({
      id: filename,
      image: byFilename.get(filename),
      alt: formatFilenameAsAlt(filename),
    });
  }

  return photos;
}

export const organizedEvents = [
  {
    id: 'ignite-2026',
    badge: 'Organizer & Technical Architect',
    date: 'August 2026',
    banner: igniteBannerImg,
    bannerGradient: 'linear-gradient(135deg, rgba(0, 240, 255, 0.16), rgba(0, 100, 255, 0.22))',
    bannerAccent: '#00f0ff',
    title: 'IGNITE 2026',
    tagline: 'Think. Build. Transform. — 100% Student-Driven Hackathon',
    summary:
      'Coordinated IGNITE 2026 alongside a 27-member organizing team, contributing end-to-end across planning, event operations, participant management, workshops, execution, evaluation, and final results. Led the development of the results platform.',
    metrics: [
      { value: '47', label: 'Total Teams' },
      { value: '219', label: 'Total Participants' },
      { value: '27', label: 'Coordinators Team' },
    ],
    actions: [
      {
        type: 'link',
        variant: 'primary',
        href: 'https://ignite26.vercel.app/',
        label: 'Event Portal',
        icon: 'external',
      },
      {
        type: 'link',
        variant: 'secondary',
        href: 'https://github.com/gowtham2thrive/IGNITE-2026',
        label: 'Event Archive',
        icon: 'github',
      },
      {
        type: 'link',
        variant: 'ghost',
        href: 'https://youtu.be/1aPcckXVDqM',
        label: 'Watch Event Video',
        icon: 'youtube',
      },
    ],
    galleryLabel: 'IGNITE 2026 event photos',
    photos: buildGalleryPhotos(igniteGalleryModules, IGNITE_PHOTO_ORDER),
  },
  {
    id: 'beyond-the-books-2026',
    badge: 'Event Lead & Organizer',
    date: 'December 2026',
    banner: btbBannerImg,
    bannerGradient: 'linear-gradient(135deg, rgba(0, 240, 255, 0.14), rgba(255, 125, 0, 0.2))',
    bannerAccent: '#ffaa00',
    title: 'Beyond the Books',
    tagline: 'A Step Towards New Possibilities · How Hackathons Work',
    summary:
      'Led the Beyond the Books workshop alongside a 21-member organizing team, guiding 89 participating students through how hackathons work—from problem framing and team collaboration to practical build sprints.',
    metrics: [
      { value: '89', label: 'Student Participants' },
      { value: '21', label: 'Organizing Team' },
    ],
    actions: [
      {
        type: 'link',
        variant: 'primary',
        href: 'https://unstop.com/o/9JC6nrd?lb=usevOE5l&utm_medium=Share&utm_source=workshops&utm_campaign=Gowthkon81268',
        label: 'Event Portal',
        icon: 'external',
      },
      {
        type: 'link',
        variant: 'secondary',
        href: 'https://drive.google.com/drive/folders/1FhFQ8_6bZ8K3FVIpfMMFnsGrcoz0t090?usp=sharing',
        label: 'Event Archive',
        icon: 'folder',
      },
    ],
    galleryLabel: 'Beyond the Books workshop photos',
    photos: buildGalleryPhotos(btbGalleryModules, BTB_PHOTO_ORDER),
  },
];

export const bloodDonationCertificates = [
  {
    id: 'rotary-2025',
    image: rotaryCertImg,
    alt: 'Rotary Blood Centre Blood Donation Certificate (15 Aug 2025)',
  },
  {
    id: 'amma-2026',
    image: ammaCertImg,
    alt: 'Amma Blood Centre Certificate of Appreciation (31 Jul 2026)',
  },
];

export const volunteeringList = [
  {
    role: 'Volunteer',
    organization: 'Indian Red Cross Society (IRCS)',
    period: 'Sep 2025 — Present',
    cause: 'Health',
    description:
      'Regular voluntary blood donor and dedicated youth volunteer with my college Red Cross unit, actively supporting humanitarian health drives and blood donation camps.',
    logo: ircsLogo,
    badgeColor: '#ff5c5c',
    certificates: bloodDonationCertificates,
    certificatesLabel: 'Blood Donation certificates',
    donorStats: [
      { value: '700 ml', label: 'Donated', variant: 'primary', icon: 'drop' },
      { value: '2x', label: 'Voluntary Donor', icon: 'dot' },
      { value: 'A+ve', label: 'Group', variant: 'group', labelFirst: true },
    ],
  },
  {
    role: 'Volunteer',
    organization: 'National Service Scheme (NSS)',
    period: 'Aug 2026 — Present',
    cause: 'Social Services',
    description:
      'Active volunteer contributing to community welfare drives, youth empowerment initiatives, campus cleanliness, and social awareness campaigns.',
    logo: nssLogo,
    badgeColor: '#00f0ff',
  },
];
