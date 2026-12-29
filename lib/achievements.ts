export type AchievementImage = { src: string; width: number; height: number; alt: string };

export type Achievement = {
  slug: string;
  title: string;
  result: string;
  event: string;
  date?: string;
  project?: string;
  image?: AchievementImage;
  /** Second photograph filed under the same award. */
  extra?: AchievementImage;
};

export const achievements: Achievement[] = [
  {
    slug: "embers-project-expo-2026",
    title: "Project Expo",
    result: "First Prize",
    event: "Embers'26",
    date: "25 November 2026",
    project: "PulseTrack",
    image: { src: "/images/achievements/embers-26-project-expo.webp", width: 1280, height: 960, alt: "Embers'26 certificate for First Prize in Project Expo, project PulseTrack" },
  },
  {
    slug: "icest-2026",
    title: "International Conference on Digital Renaissance",
    result: "First Best Paper Award",
    event: "ICEST-26",
    date: "6-7 May 2026",
    project: "PulseSafe",
    image: { src: "/images/achievements/icest-26-best-paper.webp", width: 1062, height: 755, alt: "ICEST-26 certificate for the First Best Paper Award for the PulseSafe paper" },
  },
  {
    slug: "nirmaan-2026",
    title: "Project Expo",
    result: "Second Prize",
    event: "Nirmaan-26",
    date: "21 December 2026",
    project: "PulseTrack",
    image: { src: "/images/achievements/nirmaan-26-second-prize.webp", width: 960, height: 1280, alt: "Nirmaan-26 Second Prize trophy and certificate for PulseTrack, held over grass" },
  },
  {
    slug: "sih-2026-college",
    title: "Smart India Hackathon 2026, college-level round",
    result: "First Prize",
    event: "Smart India Hackathon 2026, college-level round",
    date: "22 August 2026",
    project: "PulseSafe",
    image: { src: "/images/achievements/sih-2026-certificate.webp", width: 960, height: 1280, alt: "Smart India Hackathon 2026 college-level certificate and First Place trophy for PulseSafe" },
    extra: { src: "/images/achievements/sih-2026-team.webp", width: 1280, height: 960, alt: "Team on stage with trophies and a certificate at the college-level Smart India Hackathon 2026 round" },
  },
  {
    slug: "freqfusion-2025",
    title: "FreqFusion 2025",
    result: "1st place",
    event: "FreqFusion 2025",
    project: "PulseSafe",
  },
  {
    slug: "embers-paper-2026",
    title: "Embers Paper Presentation 2026",
    result: "2nd place",
    event: "Embers Paper Presentation 2026",
    project: "PulseTrack",
  },
  {
    slug: "hacksummit-2024",
    title: "Hacksummit 2024",
    result: "1st consolation",
    event: "Hacksummit 2024",
    project: "Skincare assistant",
  },
];
