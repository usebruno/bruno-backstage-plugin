export function describeRefs(refs: string[]): string {
  const quoted = refs.map(ref => `\`${ref}\``);
  if (quoted.length <= 1) {
    return quoted[0] ?? '';
  }
  return `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1]}`;
}
