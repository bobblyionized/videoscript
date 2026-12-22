/**
 * How long this process has worked on something, in milliseconds of its own
 * processor time. A clock counts whatever else the machine is doing as well,
 * and a limit that is held against a clock fails on a busy one.
 */
export function workedOn(work: () => void): number {
  const before = process.cpuUsage();
  work();
  const { user, system } = process.cpuUsage(before);
  return (user + system) / 1000;
}
