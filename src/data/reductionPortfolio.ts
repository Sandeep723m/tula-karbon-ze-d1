export type ProjectStatusId = 'in-progress' | 'completed' | 'in-review' | 'on-hold';

export interface ProjectStatusDatum {
  id: ProjectStatusId;
  name: string;
  count: number;
  tonnage: number;
  color: string;
}

export const projectStatusData: ProjectStatusDatum[] = [
  { id: 'in-progress', name: 'In Progress', count: 23, tonnage: 21400, color: '#FF7925' },
  { id: 'completed', name: 'Completed', count: 13, tonnage: 11200, color: '#F5C728' },
  { id: 'in-review', name: 'In Review', count: 3, tonnage: 3100, color: '#A45CE9' },
  { id: 'on-hold', name: 'On Hold', count: 3, tonnage: 1800, color: '#A7A8B8' }
];

const yearlyProjects: Record<number, readonly [number, number][]> = {
  2024: [[21, 20000], [17, 14900], [4, 3500], [3, 1700]],
  2025: [[19, 17800], [23, 21200], [4, 3800], [2, 1200]],
  2026: [[20, 18600], [28, 26100], [5, 4200], [2, 1300]],
};

export function demoPortfolioForYear(year: number) {
  const entries = yearlyProjects[year];
  if (!entries) return projectStatusData;
  return projectStatusData.map((status, index) => {
    const [count, tonnage] = entries[index];
    return { ...status, count, tonnage };
  });
}
