/** Who a birth profile is about, seen from the customer (the API's values). */
const LABELS: Record<string, string> = {
  self: 'You', spouse: 'Spouse', partner: 'Partner', child: 'Child', father: 'Father', mother: 'Mother', sibling: 'Brother / sister',
  grandfather: 'Grandpa', grandmother: 'Grandma', friend: 'Friend', other: 'Other',
};
export const RELATIONSHIPS = Object.entries(LABELS);
export const relationshipLabel = (value: string) => LABELS[value] ?? value;
