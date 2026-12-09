# Evaluating FlowBeat v1.8 for High-Frequency Scheduling

- Source Type: Secondary Source (Community benchmark write-up)
- URL: https://sched-bench.example.net/2026/11/flowbeat-1-8-notes
- Published: 2026-11-18

## Field Notes

- Very low memory footprint (~140 MB RSS per node at 100k pending timers).
- Embedded Raft requires careful disk IOPS provisioning; slow EBS gp2 volumes caused spurious leader elections during snapshot compaction.
