import {
  Cpu,
  Code2,
  Cog,
  Network,
  Zap,
  Building2,
  Folder,
  BookOpen,
  FlaskConical,
} from 'lucide-react';

export function DepartmentIcon({
  icon,
  className = 'h-5 w-5',
}: {
  icon?: string;
  className?: string;
}) {
  switch (icon) {
    case 'cpu':
      return <Cpu className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'cog':
      return <Cog className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'flask':
      return <FlaskConical className={className} />;
    default:
      return <Folder className={className} />;
  }
}

export const DEPARTMENT_ICON_OPTIONS = [
  { value: 'folder', label: 'General' },
  { value: 'cpu', label: 'AI / Hardware' },
  { value: 'code', label: 'Software / CS' },
  { value: 'network', label: 'IT / Networks' },
  { value: 'cog', label: 'Mechanical' },
  { value: 'zap', label: 'Electrical' },
  { value: 'building', label: 'Civil' },
  { value: 'book', label: 'Literature / Core' },
  { value: 'flask', label: 'Science / Lab' },
];
