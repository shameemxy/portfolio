import type { ProjectSlug, Shot } from "./projects";

/** Sizes and alt text for the files in public/images/projects. The first two are the primary pair. */
export const shots: Record<ProjectSlug, Shot[]> = {
  dermaai: [
    { src: "/images/projects/dermaai/01-hero-main.webp", width: 2000, height: 1250, alt: "DermaAI landing page with the headline \"Read the label before your skin does\" beside a sample ingredient check", caption: "Landing page" },
    { src: "/images/projects/dermaai/05-demo.webp", width: 2000, height: 1250, alt: "DermaAI guided demo with five fictional sample products checked against one skin profile", caption: "Guided demo, opens with no login" },
    { src: "/images/projects/dermaai/02-hero-secondary.webp", width: 2000, height: 1250, alt: "DermaAI result for a cleanser showing its ingredient list and a compatibility score of 94", caption: "A result with its ingredient list" },
    { src: "/images/projects/dermaai/03-scanner.webp", width: 2000, height: 1250, alt: "DermaAI home screen with the day's checks and a form for pasting an ingredient list", caption: "Home screen" },
    { src: "/images/projects/dermaai/04-history.webp", width: 2000, height: 1250, alt: "DermaAI scan history listing eight checked products next to a product scored 33", caption: "Scan history" },
    { src: "/images/projects/dermaai/06-mobile.webp", width: 780, height: 1688, alt: "DermaAI home screen on a phone", caption: "On a phone" },
  ],
  icelog: [
    { src: "/images/projects/icelog/01-hero-main.webp", width: 2000, height: 1250, alt: "Icelog today view with calories, protein, water, sleep, movement and weight tiles", caption: "Today" },
    { src: "/images/projects/icelog/02-hero-secondary.webp", width: 2000, height: 1250, alt: "Icelog food page estimating calories for a typed meal beside the meals logged today", caption: "Estimating a typed meal" },
    { src: "/images/projects/icelog/03-trends.webp", width: 2000, height: 1250, alt: "Icelog trends page with 14-day charts for calories, protein, sleep, water, movement and weight", caption: "Two weeks of trends" },
    { src: "/images/projects/icelog/04-meal-history.webp", width: 2000, height: 1250, alt: "Icelog meal history with a 14-day calorie chart and a dated list of meals", caption: "Meal history" },
    { src: "/images/projects/icelog/05-goals.webp", width: 2000, height: 646, alt: "Icelog settings with sliders for daily calorie, protein and water goals and a sample profile", caption: "Daily goals" },
    { src: "/images/projects/icelog/06-mobile.webp", width: 780, height: 1688, alt: "Icelog today view on a phone with a calorie dial", caption: "On a phone" },
  ],
  pulsetrack: [
    { src: "/images/projects/pulsetrack/01-countdown.webp", width: 786, height: 932, alt: "PulseTrack \"Anomaly Detected\" card counting down before an emergency alert, with an abort button", caption: "Countdown after an impact" },
    { src: "/images/projects/pulsetrack/02-protection.webp", width: 589, height: 1174, alt: "PulseTrack protection screen with motion and audio monitoring and a hold-for-SOS button", caption: "Protection running" },
    { src: "/images/projects/pulsetrack/03-timeline.webp", width: 751, height: 886, alt: "PulseTrack incident timeline from detection to delivery and audio upload, with coordinates covered", caption: "Incident timeline" },
  ],
  civictrack: [
    { src: "/images/projects/civictrack/01-hero-main.webp", width: 2000, height: 1250, alt: "CivicTrack demo city portal home page with a flooded street report and open complaints by priority", caption: "Demo city portal" },
    { src: "/images/projects/civictrack/05-file-complaint.webp", width: 2000, height: 1250, alt: "CivicTrack complaint form with a pothole photo and the priority the written rules assigned", caption: "Filing a complaint, with the rule-based priority" },
    { src: "/images/projects/civictrack/02-hero-secondary.webp", width: 2000, height: 1250, alt: "CivicTrack city overview table of complaint load across five departments", caption: "City overview" },
    { src: "/images/projects/civictrack/03-complaint-detail.webp", width: 2000, height: 1250, alt: "CivicTrack complaint about a fallen live wire with its priority rules and progress timeline", caption: "One complaint and its rules" },
    { src: "/images/projects/civictrack/04-dispatch-board.webp", width: 2000, height: 1250, alt: "CivicTrack water department board with complaints in submitted, assigned, in progress and resolved columns", caption: "Department board" },
    { src: "/images/projects/civictrack/06-mobile.webp", width: 780, height: 1688, alt: "CivicTrack flooded street complaint on a phone", caption: "On a phone" },
  ],
  phishreflex: [
    { src: "/images/projects/phishreflex/02-hero-secondary.webp", width: 2000, height: 1250, alt: "PhishReflex inbox explaining four red flags in a reported phishing test email", caption: "Red flags, shown after you answer" },
    { src: "/images/projects/phishreflex/01-hero-main.webp", width: 2000, height: 1250, alt: "PhishReflex security dashboard charting who reported or clicked each phishing test", caption: "Security dashboard" },
    { src: "/images/projects/phishreflex/03-campaigns.webp", width: 2000, height: 1250, alt: "PhishReflex campaign results broken down by department and person", caption: "Campaign results" },
    { src: "/images/projects/phishreflex/04-training.webp", width: 2000, height: 1250, alt: "PhishReflex practice inbox with a fake executive invoice email and its red flags", caption: "Practice inbox" },
    { src: "/images/projects/phishreflex/05-scorecard.webp", width: 2000, height: 1250, alt: "PhishReflex leaderboard and one person's score history", caption: "Scorecard" },
    { src: "/images/projects/phishreflex/06-mobile.webp", width: 780, height: 1688, alt: "PhishReflex caught phishing email on a phone", caption: "On a phone" },
  ],
  classtrack: [
    { src: "/images/projects/classtrack/01-hero-main.webp", width: 2000, height: 1250, alt: "ClassTrack school overview with attendance, class averages and students below 90 percent attendance", caption: "School overview" },
    { src: "/images/projects/classtrack/03-gradebook.webp", width: 2000, height: 1250, alt: "ClassTrack marks table for Grade 10 A midterm exams", caption: "Gradebook" },
    { src: "/images/projects/classtrack/02-hero-secondary.webp", width: 2000, height: 1250, alt: "ClassTrack teacher overview with a weekly timetable and a class attendance register", caption: "Teacher overview" },
    { src: "/images/projects/classtrack/04-student.webp", width: 2000, height: 1250, alt: "ClassTrack student view with attendance, midterm marks and homework", caption: "Student view" },
    { src: "/images/projects/classtrack/05-parent.webp", width: 2000, height: 1250, alt: "ClassTrack parent view showing a child's attendance, marks and homework", caption: "Parent view" },
    { src: "/images/projects/classtrack/06-mobile.webp", width: 780, height: 1688, alt: "ClassTrack attendance register on a phone", caption: "On a phone" },
  ],
  "beary-ai": [
    { src: "/images/projects/beary-ai/01-intro.webp", width: 2000, height: 1250, alt: "Beary AI introductory site with the headline \"Give the Beary voice a place in history\" over a coastal courtyard house", caption: "Introductory site" },
    { src: "/images/projects/beary-ai/02-lexicon.webp", width: 2000, height: 1178, alt: "Beary AI lexicon preview with a card for the word umma, meaning mother, beside a list of Beary words in Latin and Kannada script", caption: "Lexicon preview" },
  ],
};
