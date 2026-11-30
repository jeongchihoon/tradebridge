# TradeBridge — Codex 진입 지침

개발 규칙의 원본은 [CLAUDE.md](CLAUDE.md)다. 작업을 시작하거나 재개할 때 끝까지 읽고 따른다. 이 파일과 충돌하면 CLAUDE.md를 우선한다. 사용자의 최신 명시적 요구사항은 공유 기록에도 반영한다.

## 시작과 재개

1. [CLAUDE.md](CLAUDE.md)를 읽는다.
2. 공통 메모리 `.agent-memory/`의 README.md(운영 규칙) → PROJECT_MEMORY.md(현재 요청, 담당 표시, 다음 작업, 보호할 변경)를 확인한다. 브랜치와 무관한 단일 기준이다. 로컬 진입 파일 `AGENTS.override.md`가 있으면 그것을 우선 따른다.
3. `.agent-memory/WORK_LOG.md`의 최근 항목과 관련 결정·실패·검사 기록을 읽는다.
4. CLAUDE.md §9에 따라 Git status·diff·최근 커밋·stash와 관련 코드를 대조한다. 이전 대화가 이어지는 세션에서도 이 절차를 적용한다.

중요한 변경의 착수·결정·검사·방향 전환마다 메모리와 작업 기록을 갱신한다. 작업 종료까지 미루지 않는다. Claude Code와 Codex는 같은 파일을 사용하며, 개별 에이전트의 대화 기억만으로 상태를 확정하지 않는다.

## 환경과 검증

- 터미널 명령 앞에 `export PATH=$HOME/.local/node/bin:$PATH`를 둔다. Node 24.22.3을 사용한다.
- 비밀 키와 테스트 비밀번호는 로컬 `.env.local`에 있다. 커밋하거나 공유 기록에 복사하지 않는다.
- 변경 후 `npm run check`를 통과시킨다. UI 흐름 변경 시 `APP_MODE=demo npx playwright test`도 실행한다.
- 기능별 실행 검증 범위는 [README §7](README.md#7-현재-구현-및-검증-상태-2026-11-30)과 [docs/ROADMAP.md](docs/ROADMAP.md), 현재 작업의 결과는 `.agent-memory/WORK_LOG.md`에 남긴다. 커밋 메시지 끝에 `Agent: Codex` 트레일러를 붙인다.
- 기존 미커밋 코드와 stash를 보호하고, 변경 의도를 이해한 뒤 수정한다. push는 사용자가 요청할 때만 한다.

세부 구조, UI·API·DB·보안·테스트·공동 개발 규칙은 CLAUDE.md를 따른다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
