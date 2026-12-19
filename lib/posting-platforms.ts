export type PostingPlatform = {
  name: string;
  mark: string;
  color: string;
  reason: string;
  url: `https://${string}`;
};

const platforms: readonly PostingPlatform[] = [
  {name:'LinkedIn',mark:'in',color:'blue',reason:'Professional hiring across functions and seniority levels.',url:'https://www.linkedin.com/talent/post-a-job'},
  {name:'Naukri',mark:'N',color:'blue',reason:'India-focused job postings across industries.',url:'https://recruit.naukri.com/'},
  {name:'Internshala',mark:'IS',color:'blue',reason:'Internships and early-career hiring in India.',url:'https://internshala.com/hire-talent/'},
  {name:'Indeed',mark:'I',color:'violet',reason:'General job listings across industries and markets.',url:'https://employers.indeed.com/'},
  {name:'Wellfound',mark:'W',color:'violet',reason:'Startup and growth-stage hiring.',url:'https://wellfound.com/recruit/all-features/post-a-job'},
  {name:'Hirist',mark:'H',color:'green',reason:'Technology and product hiring in India.',url:'https://recruit.hirist.tech/'},
];
const dribbble: PostingPlatform = {name:'Dribbble',mark:'D',color:'pink',reason:'Design and creative roles.',url:'https://dribbble.com/hiring'};

export function postingPlatforms(description: string): readonly PostingPlatform[] {
  return /\b(design|designer|figma|ui\/ux)\b/i.test(description) ? [...platforms, dribbble] : platforms;
}
