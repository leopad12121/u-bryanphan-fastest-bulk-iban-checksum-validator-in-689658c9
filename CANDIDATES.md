# Design notes for the IBAN validator

Brief in short: fastest bulk IBAN checksum validation in Node,
one verdict per input line, measured on the kit's public examples
where the practice file runs to roughly 95,000 lines.

Variants benchmarked:
- Per-character reduction: a byte loop that takes the remainder
  modulo 97 at every character. Practice best about 206ms, and
  all three public examples matched the reference byte for byte.
- Deferred reduction: only reduce once the accumulator grows past
  twenty million (still int32-safe), with the held-back first
  four characters inlined and verdicts written as byte literals.
  Practice best about 220ms, also byte-identical everywhere.

An interleaved re-benchmark, fifteen runs of each on the practice
file, put the per-character version at 191ms minimum and 202ms
median against 185ms and 202ms for the deferred one: a wash on
medians, with the simpler loop ahead in-process (roughly 42-48ms
a run against 42-50ms over thirty runs). The per-character
version shipped as the measured-best, simpler design, and was
re-verified byte-identical on all three examples afterwards.

Edge note: non-ASCII bytes fail the pattern check and can never
serve as a leading letter, matching the brief; any length
overcount on such lines is moot because the pattern already
failed.
