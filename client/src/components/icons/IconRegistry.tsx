import { AnalyticsIcon, type AnalyticsIconProps } from './AnalyticsIcon.tsx';
import { ApprovalIcon, type ApprovalIconProps } from './ApprovalIcon.tsx';
import { DatabaseIcon } from './DatabaseIcon.tsx';
import { FinanceIcon } from './FinanceIcon.tsx';
import { GearIcon, type GearIconProps } from './GearIcon.tsx';
import { MonitorIcon, type MonitorIconProps } from './MonitorIcon.tsx';
import { PersonIcon, type IsoIconProps, type PersonIconProps } from './PersonIcon.tsx';
import { ServerIcon } from './ServerIcon.tsx';
import {
  TaskCubeIcon,
  type TaskCubeIconProps,
  type TaskCubeSymbol,
} from './TaskCubeIcon.tsx';

export type GraphIconName =
  | 'person'
  | 'gear'
  | 'server'
  | 'database'
  | 'monitor'
  | 'taskCube'
  | 'finance'
  | 'analytics'
  | 'approval';

export interface RegistryIconProps extends IsoIconProps {
  name: GraphIconName;
  personVariant?: PersonIconProps['variant'];
  spinDeg?: GearIconProps['spinDeg'];
  pulse?: MonitorIconProps['pulse'];
  highlighted?: TaskCubeIconProps['highlighted'];
  cubeSymbol?: TaskCubeIconProps['symbol'];
  phase?: AnalyticsIconProps['phase'];
  approvalStatus?: ApprovalIconProps['status'];
}

export const ISO_ICON_CATALOG: Array<{
  name: GraphIconName;
  label: string;
  category: string;
}> = [
  { name: 'person', label: 'Operator / Domain Bust', category: 'Employee / Person' },
  { name: 'gear', label: 'Mechanical Gear Pair', category: 'Gear / Process' },
  { name: 'server', label: 'Server Cabinet', category: 'Server / Context' },
  { name: 'database', label: 'Stacked Database Drum', category: 'Database' },
  { name: 'monitor', label: 'Yellow Telemetry Monitor', category: 'Monitor / Signals' },
  { name: 'taskCube', label: 'Isometric Task Cube', category: 'Cube / Task' },
  { name: 'finance', label: 'Stacked Gold Coins', category: 'Finance' },
  { name: 'analytics', label: 'Isometric Analytics Board', category: 'Analytics' },
  { name: 'approval', label: 'Approval & Check Badge', category: 'Decision / Approval' },
];

export function IconRegistry({
  name,
  size = 44,
  accentColor = '#F5C542',
  className,
  personVariant = 'single',
  spinDeg = 0,
  pulse = 0,
  highlighted = false,
  cubeSymbol = 'database',
  phase = 0,
  approvalStatus = 'approved',
}: RegistryIconProps) {
  switch (name) {
    case 'person':
      return (
        <PersonIcon
          size={size}
          accentColor={accentColor}
          variant={personVariant}
          className={className}
        />
      );
    case 'gear':
      return (
        <GearIcon
          size={size}
          accentColor={accentColor}
          spinDeg={spinDeg}
          className={className}
        />
      );
    case 'server':
      return (
        <ServerIcon size={size} accentColor={accentColor} className={className} />
      );
    case 'database':
      return (
        <DatabaseIcon size={size} accentColor={accentColor} className={className} />
      );
    case 'monitor':
      return (
        <MonitorIcon
          size={size}
          accentColor={accentColor}
          pulse={pulse}
          className={className}
        />
      );
    case 'taskCube':
      return (
        <TaskCubeIcon
          size={size}
          accentColor={accentColor}
          highlighted={highlighted}
          symbol={cubeSymbol}
          className={className}
        />
      );
    case 'finance':
      return (
        <FinanceIcon size={size} accentColor={accentColor} className={className} />
      );
    case 'analytics':
      return (
        <AnalyticsIcon
          size={size}
          accentColor={accentColor}
          phase={phase}
          className={className}
        />
      );
    case 'approval':
      return (
        <ApprovalIcon
          size={size}
          accentColor={accentColor}
          status={approvalStatus}
          className={className}
        />
      );
  }
}

export {
  AnalyticsIcon,
  ApprovalIcon,
  DatabaseIcon,
  FinanceIcon,
  GearIcon,
  MonitorIcon,
  PersonIcon,
  ServerIcon,
  TaskCubeIcon,
  type AnalyticsIconProps,
  type ApprovalIconProps,
  type GearIconProps,
  type IsoIconProps,
  type MonitorIconProps,
  type PersonIconProps,
  type TaskCubeIconProps,
  type TaskCubeSymbol,
};
