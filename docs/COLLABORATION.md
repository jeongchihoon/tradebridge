# Collaboration (2인 개발)

## Claude Code와 Codex를 번갈아 사용하는 경우

사용자가 에이전트를 직접 전환한다. 공통 규칙은 [CLAUDE.md](../CLAUDE.md) §9, 현재 맥락과 진행·결정 이력은 로컬 공통 메모리 `.agent-memory/`(PROJECT_MEMORY.md·WORK_LOG.md, 브랜치와 무관한 worktree)를 사용한다. Codex의 [AGENTS.md](../AGENTS.md)도 같은 원본에 연결된다.

새 작업과 세션 재개 때 공유 기록을 읽고 Git status·diff·staged diff·stash와 실제 코드를 대조한다. 중요한 구현·결정·실패·검사·사용자 요구 변경 직후 기록을 갱신한다. 현재 브랜치와 미커밋 작업을 보존하며 상대 에이전트의 의도를 이해한 뒤 변경한다. 아래 팀 브랜치 절차의 pull·rebase·충돌 해결은 시작 시 자동으로 실행하는 절차가 아니다. 기존 미커밋 변경과 stash의 내용을 먼저 확인한다.

## 1. 역할 분담 (담당자 배정은 미정)

| 영역 | 개발자 A — 플랫폼 | 개발자 B — 미팅·AI |
|---|---|---|
| 폴더 | `features/{auth,companies,buyers,products,marketplace,matching,deals,rewards,notifications,admin,dashboard}`, `components/*` | `features/{video,translation,glossary,summaries,meetings/post-meeting}`, `lib/{openai,livekit}`, `app/api/{livekit,translation}` |
| 서비스 | `lib/services/{catalog,deals,requests,admin}.ts` | `lib/services/room.ts`, `meetings.ts`(공동) |
| 테스트 | matching, services | verify, segmenter, extraction |

**공유 계약 파일** (변경 시 별도 작은 PR → 양측 리뷰 → 먼저 머지):
`src/types/domain.ts`, `src/lib/api/operations.ts`, `src/lib/validation/schemas.ts`, `src/lib/services/context.ts`, `supabase/migrations/*`, `messages/*.json`, `src/config/*`

## 2. 브랜치 전략
- `main`: 항상 배포 가능. 직접 push 금지 (GitHub Branch protection: PR + CI 통과 + 1 리뷰).
- 기능 브랜치: `feature/platform`, `feature/ai-translation`, `feature/matching`, `feature/meeting`, `feature/trade-management`, 버그 `fix/<bug-name>`, 문서 `docs/<topic>`.
- 작게 자주: 브랜치 수명 2–3일 이내 권장. 매일 `git pull --rebase origin main`.
- 커밋: Conventional Commits (`feat(matching): add channel weight`, `fix(room): stop tracks on unmount`).

## 3. GitHub 업로드 절차 (최초 1회)
1. GitHub에서 **Private** 저장소 생성 (README/gitignore 추가하지 않음)
2. 로컬에서:
   ```bash
   git remote add origin git@github.com:<org>/tradebridge.git
   ```
   ```bash
   git push -u origin main
   ```
3. Settings → Branches → `main` 보호 규칙: Require PR, Require status checks (`CI / check`), Require 1 approval
4. Settings → Secrets: CI는 키가 필요 없습니다 (DEMO 모드로 빌드·테스트).
5. 팀원 초대 → 팀원은 `git clone` 후 `nvm use && npm ci`.

## 4. PR 규칙
- 템플릿(`.github/pull_request_template.md`)의 체크리스트 작성.
- CI(typecheck, lint, unit, build, e2e)가 통과해야 머지.
- 공유 계약 파일 변경, 마이그레이션 추가, `data-testid`/op 이름 변경은 PR 설명에 명시.
- 스크린샷: UI 변경 시 데스크톱·모바일 각 1장.

## 5. 충돌 해결
- 먼저 `git fetch && git rebase origin/main`. 충돌 파일 열어 양쪽 의도 확인 후 수정 → `npm run check` → `git rebase --continue`.
- `package-lock.json` 충돌: 해당 파일을 main 버전으로 되돌린 뒤 `npm install`로 재생성.
- 마이그레이션 충돌: 파일을 합치지 말고 **타임스탬프가 늦은 쪽 파일명을 새 시각으로 변경**하여 순서를 보장.
- `messages/*.json` 충돌: 키 단위로 양쪽 모두 유지 (JSON 유효성은 `npm run build`가 확인).
- 판단이 어려우면 PR 코멘트로 상대에게 확인 후 진행.

## 6. IntelliJ IDEA 실행 및 협업
1. **Node 버전 통일**: 두 사람 모두 Node **24.22.3** (`.nvmrc`), npm 11. `nvm install && nvm use`.
2. IntelliJ IDEA Ultimate → *Open* → 프로젝트 폴더. Settings → Languages & Frameworks → **Node.js**: Node interpreter를 nvm의 24.22.3으로, Package manager = npm.
3. **TypeScript**: Settings → Languages & Frameworks → TypeScript → "Use TypeScript from node_modules" (5.9.3).
4. **ESLint**: Settings → … → JavaScript → Code Quality Tools → ESLint → *Automatic ESLint configuration* + "Run eslint --fix on save" (선택).
5. **Tailwind**: Tailwind CSS 플러그인 활성화 (v4 CSS 설정 자동 인식).
6. **Run configurations**: 저장소의 `.idea/runConfigurations/`에 `dev`, `test`, `e2e`, `check`가 포함되어 있어 우측 상단 실행 목록에 바로 나타납니다. (그 외 `.idea/` 파일은 `.gitignore` 처리)
7. **환경변수**: `.env.local`은 각자 로컬에만. 절대 커밋/공유 채팅에 붙여넣지 않기 (공유는 비밀번호 관리자 사용).
8. **Code With Me** 등 실시간 협업을 쓰더라도, 변경은 반드시 각자의 브랜치에서 커밋·PR로 남깁니다.
9. Vitest: `tests/*.test.ts` 파일 옆 ▶ 아이콘으로 개별 실행 가능 (Vitest 플러그인 내장).
