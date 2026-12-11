export type Group = { name: string; paths: string[] };

/** Only update the drop target. The same file can belong to several groups. */
export function addReferences(groups: Group[], index: number, incoming: string[]): Group[] {
  return groups.map((group, i) => {
    if (i !== index) return group;
    const paths = new Map(group.paths.map(path => [path.toLowerCase(), path]));
    for (const path of incoming) paths.set(path.toLowerCase(), path);
    return { ...group, paths: [...paths.values()] };
  });
}
