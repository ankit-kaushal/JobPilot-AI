export interface CandidateFacts {
  name: string;
  specialization?: string;
  headline?: string;
  summary?: string;
  yearsOfExperience?: number;
  noticePeriod?: string;
  workAuthorization?: string;
  needsSponsorship?: string;
  willingToRelocate?: string;
  location?: string;
  preferredLocations?: string[];
  skills: string[];
  education?: Array<{ institution: string; degree: string; field?: string }>;
  workExperience: Array<{
    company: string;
    title: string;
    startDate?: string;
    endDate?: string;
    summary?: string;
  }>;
}

export interface JobFacts {
  title: string;
  company: string;
  location?: string;
  workMode?: string;
  description: string;
}
