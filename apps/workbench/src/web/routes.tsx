import { useEffect, useState } from 'react';
import {
  FileText,
  FlaskConical,
  Inbox,
  ListChecks,
  PlayCircle,
  Send,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type SectionId =
  'inbox' | 'templates' | 'fixtures' | 'scenarios' | 'runs' | 'chaos' | 'release';

export interface Section {
  id: SectionId;
  label: string;
  slice: string;
  description: string;
  icon: LucideIcon;
}

export const sections: Section[] = [
  {
    id: 'inbox',
    label: 'Inbox',
    slice: 'S3',
    description:
      'La bandeja por proyecto llega en S3. Mientras tanto, el workbench ya muestra el estado de Mailpit y el shell de navegación.',
    icon: Inbox,
  },
  {
    id: 'templates',
    label: 'Templates',
    slice: 'S4',
    description: 'El Template Lab con versiones, variables, preview y checks se entrega en S4.',
    icon: FileText,
  },
  {
    id: 'fixtures',
    label: 'Fixtures',
    slice: 'S5',
    description: 'Los fixtures .eml y basados en plantilla se entregan en S5.',
    icon: FlaskConical,
  },
  {
    id: 'scenarios',
    label: 'Scenarios',
    slice: 'S5',
    description: 'Los escenarios declarativos y su runner se entregan en S5.',
    icon: ListChecks,
  },
  {
    id: 'runs',
    label: 'Runs',
    slice: 'S5',
    description: 'Las corridas durables, su timeline y su reporte se entregan en S5.',
    icon: PlayCircle,
  },
  {
    id: 'chaos',
    label: 'Chaos',
    slice: 'S7',
    description: 'Los perfiles de caos con lease, snapshot y restauración se entregan en S7.',
    icon: Zap,
  },
  {
    id: 'release',
    label: 'Release',
    slice: 'S8',
    description: 'El release controlado con allowlist y auditoría se entrega en S8.',
    icon: Send,
  },
];

export function getSection(id: SectionId): Section {
  return sections.find((section) => section.id === id) ?? sections[0]!;
}

export function sectionFromHash(hash: string): SectionId {
  const id = hash.replace(/^#\/?/, '');
  return sections.some((section) => section.id === id) ? (id as SectionId) : 'inbox';
}

export function useHashSection(): [SectionId, (id: SectionId) => void] {
  const [section, setSection] = useState<SectionId>(() =>
    sectionFromHash(typeof window === 'undefined' ? '' : window.location.hash),
  );

  useEffect(() => {
    const onHashChange = () => setSection(sectionFromHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (id: SectionId) => {
    const next = `#/${id}`;
    if (window.location.hash !== next) {
      window.location.hash = next;
    } else {
      setSection(id);
    }
  };

  return [section, navigate];
}
