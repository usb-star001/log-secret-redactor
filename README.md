# log-secret-redactor

[![make.fun · u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/usb-star001/log-secret-redactor/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/usb-star001/log-secret-redactor/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Entry for the make.fun bounty "Fastest Log Secret Redactor: Mask PII & Keys": replace every API key, email address and card number in a log, in the brief's order, leaving every other byte untouched. `main.ts` (Node 22, standard library only) reads the one file in `/input` and writes the sanitized log to `/output`.

## Design

All work happens on the latin1 view of the input bytes. Every pattern names only ASCII, and the bytes of a multi-byte UTF-8 character are all >= 0x80 — never in a pattern's class and never a word character — so matches on the latin1 view are exactly the matches on the decoded text, with no UTF-8 decode/encode cost.

- Keys and cards use their patterns directly (`replace` with the brief's regexes).
- Emails use a directed scan instead of the email pattern: the pattern backtracks badly on real logs (its local-part class matches most of a line, so every failed start retries the whole run), while the scan anchors on `@`, skips an `@` with no possible local part, validates the domain with a sticky pattern (whose backtracking picks the same split the email pattern picks), and takes the maximal local-class run before the `@`.

## Audit

Correctness, all byte-exact against an independent reference built from the brief's three regexes in order:

- Kit examples: 4/4 byte-exact (local grade 100/100, reproduced byte for byte on a second run).
- Hand-written suite: 43/43 cases (public sample, keys at 11/12 suffix characters, keys inside words and inside emails, second `@`, emails followed by cards, cards with every gap mix, five-group cards, 15/17-digit runs, CRLF, no trailing newline, non-ASCII next to matches, multi-byte characters across 64 KiB and 1 MiB offsets, a 20,000-line generated log).
- Fuzz: 60/60 seeded process-level cases byte-exact; running twice on the same input gives byte-identical output; 20,000 in-process equivalence strings (alphabet heavy in `@`, dots and digits) with 0 mismatches against the regex chain.

Speed, local interleaved cold runs (fresh process per run, CPU net of a do-nothing entry, trimmed mean of 9), against the naive baseline of the brief's three `replace` calls on UTF-8 text (make.fun's reference algorithm):

- Total over 6 logs (1.1–2.0 MB each): 183 ms vs baseline 291 ms (0.63x).
- On the kit's 1.8 MB practice log: 29 ms vs baseline 109 ms (0.27x).

Live board at build time: ranks 1–8 read cpu_us 0 (under the sandbox's 10 ms tick), rank 9 reads 2,300 µs; dev cpu_us is provisional and the final heat re-times on the hidden tests, so the local gate used was beating the reference algorithm above.

Program size: 3,164 bytes. Repository well under the 1 MiB cap.

## Run it

```sh
node main.ts
```

Reads `/input/<id>.in`, writes `/output/<id>.out` (or `MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` when set).
