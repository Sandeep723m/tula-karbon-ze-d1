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
