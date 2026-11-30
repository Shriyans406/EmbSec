// Every page of the dashboard. `need` is the least role that sees it in the menu.
import Agents from './Agents'
import Approvals from './Approvals'
import Audit from './Audit'
import Device from './Device'
import Firmware from './Firmware'
import Fuzz from './Fuzz'
import Jobs from './Jobs'
import Knowledge from './Knowledge'
import Overview from './Overview'
import Profiling from './Profiling'
import Reports from './Reports'
import Tests from './Tests'
import { Optimisations, Pipelines, Remediations } from './workflows'

export const PAGES = [
  { path: 'overview', label: 'Overview', icon: 'overview', category: 'Operations', desc: 'System pulse & health telemetry', component: Overview },
  { path: 'device', label: 'Device', icon: 'device', category: 'Operations', desc: 'Board connectivity & hardware console', component: Device },
  { path: 'approvals', label: 'Approvals', icon: 'approvals', category: 'Operations', desc: 'Operator gates for firmware deployment', component: Approvals },
  { path: 'jobs', label: 'Jobs', icon: 'jobs', category: 'Operations', desc: 'Background execution queues & logs', component: Jobs },

  { path: 'agents', label: 'Agents', icon: 'agents', category: 'Autonomous Agents', desc: 'Autonomous engineer team & specialists', component: Agents },
  { path: 'pipelines', label: 'Pipelines', icon: 'pipelines', category: 'Autonomous Agents', desc: 'Requirement-to-deployment workflows', component: Pipelines },
  { path: 'remediations', label: 'Remediation', icon: 'remediations', category: 'Autonomous Agents', desc: 'Root-cause analysis & vulnerability patches', component: Remediations },
  { path: 'optimisations', label: 'Optimisation', icon: 'optimisations', category: 'Autonomous Agents', desc: 'Automated speed & memory optimization', component: Optimisations },

  { path: 'firmware', label: 'Firmware', icon: 'firmware', category: 'Embedded Engineering', desc: 'Build engine, sources & memory map', component: Firmware },
  { path: 'tests', label: 'Tests', icon: 'tests', category: 'Embedded Engineering', desc: 'On-device regression suites & test runs', component: Tests },
  { path: 'fuzz', label: 'Fuzzing', icon: 'fuzz', category: 'Embedded Engineering', desc: 'Automated vulnerability & fault discovery', component: Fuzz },
  { path: 'profiling', label: 'Profiling', icon: 'profiling', category: 'Embedded Engineering', desc: 'Hardware timing & cycle benchmark trends', component: Profiling },

  { path: 'knowledge', label: 'Knowledge', icon: 'knowledge', category: 'Intelligence & Compliance', desc: 'Institutional memory & past bug registry', component: Knowledge },
  { path: 'reports', label: 'Reports', icon: 'reports', category: 'Intelligence & Compliance', desc: 'Compliance artifacts, replays & summaries', component: Reports },
  { path: 'audit', label: 'Audit Log', icon: 'audit', category: 'Intelligence & Compliance', desc: 'Cryptographically hashed immutable ledger', component: Audit, need: 'operator' },
]

export const NAV_CATEGORIES = [
  { id: 'Operations', label: 'Operations' },
  { id: 'Autonomous Agents', label: 'Autonomous Agents' },
  { id: 'Embedded Engineering', label: 'Embedded Engineering' },
  { id: 'Intelligence & Compliance', label: 'Intelligence & Governance' },
]
