# BanG Dream! — Find Your Band: prototype handoff

이 패키지는 완성된 웹사이트가 아니라 GPT Work에 제공할 구현용 원본 데이터와 검증된 추천 로직이다. `WORK_PROMPT.md`의 명세에 따라 UI를 구현한다.

- `data/model.json`: 15개 지표, 척도, 가중치, 예외 기준.
- `data/questions.json`: 최신 24개 질문과 정·역방향 매핑.
- `data/bands.json`: v0.3의 12개 밴드 성향 프로필(180개 수치), 결과 문구 및 임시 테마.
- `src/scoring.mjs`: 브라우저 호환 순수 JS 계산 모듈.
- `tests/scoring.test.mjs`: Node 내장 테스트 (외부 의존성 없음).

## 테스트
Node.js 18 이상에서 패키지 루트로 이동한 뒤 `node --test tests/scoring.test.mjs` 실행. 제작 시 Node 22.16.0으로 9개 테스트 통과 확인. 브라우저 UI는 아직 구현·검증하지 않았다.

## API
`recommend(answers, questions, bands, model)`은 `profile`, `responseDifferences`, `rows`, `areaWinners`, `effectiveWeights`, `neutral`, `nearTop`을 반환한다. answers는 `Q01`~`Q24`의 키를 모두 포함하는 객체다. 답변 값은 정수 1~5, 음악에서 '잘 모르겠다'는 명시적 null. 미응답은 키를 누락하거나 undefined로 유지하고 결과 계산 전 검증한다. `rankBands(profile, bands, model)`은 디버그용으로 직접 성향 벡터를 비교한다. 순위는 원점수로 계산한다.

결과 설명 및 색상은 팬 프로젝트용 임시 창작/해석이다. 밴드 프로필은 실제 팬에 대한 심리학적 검증이 이루어진 값이 아니다. 공식 이미지 및 음원은 포함하지 않았다.
