import { useRef } from 'react';
import useScrollReveal from '../../../../hooks/useScrollReveal';
import unstopLogo from '../../../../assets/UNSTOP.png';
import awsLogo from '../../../../assets/AWS.png';
import awsCredlyBadge from '../../../../assets/aws-sbg-credly-badge.png';
import ExperienceCard from './ExperienceCard';
import './ExperienceStudent.css';

const experiences = [
  {
    id: 'aws',
    role: 'SBG Core Team Member',
    company: 'Amazon Web Services (AWS)',
    period: 'Dec 2026 — Present',
    logo: awsLogo,
    summary:
      'Serving as an AWS Student Builder Group (SBG) Core Team Member representing Amazon Web Services at Avanthi Institute. Fostering campus cloud and AI adoption through peer learning, technical workshops, and hands-on AWS initiatives.',
    highlights: [
      'Promoting AWS cloud computing, AI tools, and developer learning resources across campus student communities.',
      'Facilitating peer-led cloud workshops, study sessions, and collaborative builder activities.',
      'Connecting students with AWS community programs, technical challenges, and cloud learning pathways.',
    ],
    tags: [
      'Cloud Computing',
      'AWS',
      'Campus Leadership',
      'Community Building',
      'Technical Workshops',
    ],
    awardBadge: 'Campus Ambassador',
    credentialBadge: {
      image: awsCredlyBadge,
      url: 'https://www.credly.com/badges/c39c06bf-2258-4911-a275-716afddb15b0/linked_in_profile',
    },
  },
  {
    id: 'unstop',
    role: 'Campus Champions',
    company: 'Unstop',
    period: 'Sep 2026 — Present',
    logo: unstopLogo,
    summary:
      'Serving as the official student ambassador and campus champion representing Unstop at Avanthi Institute. Driving campus engagement across national hackathons, coding contests, and student opportunities.',
    highlights: [
      'Spearheading awareness for national hackathons, technical challenges, and hiring assessments powered by Unstop.',
      'Serving as the primary point of contact between Unstop and college departments to maximize student reach.',
      'Organizing student workshops, peer coding drives, and campus engagement sessions.',
    ],
    tags: [
      'Campus Leadership',
      'Community Building',
      'Technical Competitions',
      'Hackathons',
      'Student Engagement',
    ],
    awardBadge: 'Campus Ambassador',
  },
];

export default function ExperienceStudent() {
  const sectionRef = useRef(null);
  useScrollReveal(sectionRef);

  return (
    <section className="portfolio-section experience-section" id="experience" ref={sectionRef}>
      <div className="portfolio-section-inner">
        {/* Section Heading */}
        <div className="scroll-reveal">
          <span className="section-label">Professional & Leadership</span>
          <h2 className="section-heading">Work Experience</h2>
        </div>

        {/* Experience Cards / Timeline */}
        <div className="experience-list scroll-reveal">
          {experiences.map((exp, i) => (
            <ExperienceCard key={exp.id} exp={exp} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
