/** The made-up person and jobs behind the public demo. */
import { randomUUID } from 'node:crypto';

import type { MasterCareerProfileInput } from '@repo/types';

import type { CreateManualJobDto } from '../jobs/create-manual-job.dto';

export const SAMPLE_PERSON = {
  fullName: 'Asha Rao',
  headline: 'Backend Engineer',
  location: 'Pune, India',
  email: 'asha@example.com',
};

export function sampleProfile(): MasterCareerProfileInput {
  const skill = (
    name: string,
    category: string,
    proficiency: 'working' | 'advanced',
  ) => ({ id: randomUUID(), name, category, proficiency });
  return {
    identity: SAMPLE_PERSON,
    experiences: [
      {
        id: randomUUID(),
        company: 'Fourth Coffee',
        title: 'Software Engineer',
        location: 'Pune, India',
        startDate: '2024-07',
        current: true,
        bullets: [
          'Built the order service that handles 40,000 orders a day with Python and PostgreSQL.',
          'Cut average response time from 480 ms to 120 ms by adding caching and fixing slow queries.',
          'Moved nightly reports to a queue, so they no longer delay customer requests.',
        ],
        technologies: ['Python', 'PostgreSQL', 'Redis', 'Docker'],
      },
      {
        id: randomUUID(),
        company: 'Wide World Importers',
        title: 'Software Engineering Intern',
        location: 'Remote',
        startDate: '2024-01',
        endDate: '2024-06',
        bullets: [
          'Added automated tests to the shipping API and raised coverage from 35% to 78%.',
          'Wrote a tool that finds duplicate addresses before labels are printed.',
        ],
        technologies: ['TypeScript', 'Node.js'],
      },
    ],
    projects: [
      {
        id: randomUUID(),
        name: 'Trainspot',
        description: 'Live train delays for daily commuters',
        bullets: [
          'Collects delay data every minute and sends an alert when a saved train is late.',
        ],
        technologies: ['Python', 'FastAPI', 'PostgreSQL'],
      },
    ],
    education: [
      {
        id: randomUUID(),
        institution: 'City Engineering College',
        degree: 'B.Tech',
        fieldOfStudy: 'Computer Science',
        startDate: '2020',
        endDate: '2024',
      },
    ],
    skills: [
      skill('Python', 'Languages', 'advanced'),
      skill('TypeScript', 'Languages', 'working'),
      skill('SQL', 'Languages', 'advanced'),
      skill('PostgreSQL', 'Data', 'advanced'),
      skill('Redis', 'Data', 'working'),
      skill('FastAPI', 'Frameworks', 'advanced'),
      skill('Node.js', 'Frameworks', 'working'),
      skill('Docker', 'Tools', 'working'),
    ],
  };
}

/** `save` puts the job on the person's saved list. */
export const SAMPLE_JOBS: (CreateManualJobDto & { save?: boolean })[] = [
  {
    title: 'Backend Engineer, Payments',
    company: 'Adatum',
    location: 'Bengaluru, India',
    isRemote: true,
    save: true,
    description:
      'We are looking for a Backend Engineer to build the services behind our payments product. You will design APIs in Python with FastAPI, model data in PostgreSQL and use Redis for caching. Requirements: 2+ years of experience, Python, PostgreSQL, Redis, Docker. Nice to have: Kubernetes, Kafka.',
  },
  {
    title: 'Platform Engineer',
    company: 'Proseware',
    location: 'Pune, India',
    save: true,
    description:
      'Join the platform team that keeps our services running. You will work with Docker, Kubernetes and Terraform, and automate deployments with Python. Requirements: Python, Docker, Kubernetes, AWS, SQL. Nice to have: Go, Prometheus.',
  },
  {
    title: 'Full Stack Engineer',
    company: 'Lucerne Publishing',
    location: 'Remote',
    isRemote: true,
    description:
      'Help readers find their next book. You will build features across a React and TypeScript front end and a Node.js API with PostgreSQL. Requirements: TypeScript, React, Node.js, PostgreSQL. Nice to have: Next.js, GraphQL.',
  },
  {
    title: 'Data Engineer',
    company: 'Alpine Ski House',
    location: 'Hyderabad, India',
    description:
      'Build the pipelines our analysts rely on. You will write Python and SQL, schedule jobs with Airflow and keep the warehouse reliable. Requirements: Python, SQL, Airflow, Spark, AWS. Nice to have: dbt, Kafka.',
  },
];
