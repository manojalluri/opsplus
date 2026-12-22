export const SEVERITIES = ['SEV1', 'SEV2', 'SEV3'];

export const STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'];

/** Which statuses an incident may move to from its current status. */
export const TRANSITIONS = {
  investigating: ['identified', 'monitoring', 'resolved'],
  identified: ['investigating', 'monitoring', 'resolved'],
  monitoring: ['investigating', 'identified', 'resolved'],
  resolved: ['investigating'], // reopening
};

export const canTransition = (from, to) => TRANSITIONS[from]?.includes(to) ?? false;
